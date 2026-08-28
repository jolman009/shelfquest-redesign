-- =====================================================
-- ShelfQuest Consolidated Migration 017
-- Phase 4.5: Verified quests and private, opt-in AI memory
-- =====================================================

CREATE TABLE IF NOT EXISTS quest_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id UUID REFERENCES books(id) ON DELETE SET NULL,
    local_date DATE NOT NULL,
    timezone VARCHAR(100) NOT NULL DEFAULT 'UTC',
    quest_type VARCHAR(30) NOT NULL CHECK (quest_type IN ('onboarding', 'focus', 'reflect', 'recall', 'connect', 'goal')),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    target_value INTEGER NOT NULL DEFAULT 1 CHECK (target_value > 0),
    target_unit VARCHAR(30) NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0),
    verification_type VARCHAR(50) NOT NULL,
    reward_points INTEGER NOT NULL DEFAULT 0 CHECK (reward_points >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'skipped')),
    reroll_count INTEGER NOT NULL DEFAULT 0 CHECK (reroll_count BETWEEN 0 AND 1),
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    reward_claimed BOOLEAN NOT NULL DEFAULT false,
    controlled_metadata JSONB NOT NULL DEFAULT '{}',
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, local_date)
);

CREATE INDEX IF NOT EXISTS idx_quest_assignments_user_date
    ON quest_assignments(user_id, local_date DESC);
CREATE INDEX IF NOT EXISTS idx_quest_assignments_book
    ON quest_assignments(user_id, book_id, local_date DESC)
    WHERE book_id IS NOT NULL;

ALTER TABLE quest_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "quest_assignments_select_own" ON quest_assignments;
CREATE POLICY "quest_assignments_select_own" ON quest_assignments
    FOR SELECT USING (auth.uid() = user_id OR auth.jwt() ->> 'role' = 'service_role');
DROP POLICY IF EXISTS "quest_assignments_service_role_all" ON quest_assignments;
CREATE POLICY "quest_assignments_service_role_all" ON quest_assignments
    FOR ALL USING (auth.jwt() ->> 'role' = 'service_role')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role');

-- A quest reward may be inserted once even if clients retry or race.
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_actions_unique_quest_reward
    ON user_actions(user_id, action, ((data->>'quest_assignment_id')))
    WHERE action = 'quest_completed' AND data ? 'quest_assignment_id';

CREATE OR REPLACE FUNCTION award_quest_completion(
    p_user_id UUID,
    p_assignment_id UUID,
    p_progress INTEGER
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_assignment quest_assignments%ROWTYPE;
    v_awarded INTEGER := 0;
    v_ledger_rows INTEGER := 0;
BEGIN
    -- This RPC is intentionally server-only. Database privileges below are the
    -- primary boundary; the JWT check is defense in depth for accidental grants.
    IF COALESCE(auth.jwt() ->> 'role', '') <> 'service_role' THEN
        RAISE EXCEPTION 'Quest completion may only be awarded by the service role';
    END IF;

    SELECT * INTO v_assignment
    FROM quest_assignments
    WHERE id = p_assignment_id AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quest assignment not found';
    END IF;

    IF v_assignment.reward_claimed THEN
        RETURN jsonb_build_object(
            'awardedPoints', 0,
            'alreadyAwarded', true,
            'status', v_assignment.status
        );
    END IF;

    IF GREATEST(COALESCE(p_progress, 0), v_assignment.progress) < v_assignment.target_value THEN
        RAISE EXCEPTION 'Quest verification incomplete';
    END IF;

    v_awarded := v_assignment.reward_points;

    UPDATE quest_assignments
    SET progress = GREATEST(COALESCE(p_progress, 0), progress),
        status = 'completed',
        reward_claimed = true,
        completed_at = COALESCE(completed_at, NOW()),
        updated_at = NOW()
    WHERE id = p_assignment_id;

    IF v_awarded > 0 THEN
        INSERT INTO user_actions (user_id, action, points, data, book_id)
        VALUES (
            p_user_id,
            'quest_completed',
            v_awarded,
            jsonb_build_object(
                'quest_assignment_id', p_assignment_id::TEXT,
                'quest_type', v_assignment.quest_type
            ),
            v_assignment.book_id
        )
        ON CONFLICT DO NOTHING;

        GET DIAGNOSTICS v_ledger_rows = ROW_COUNT;

        IF v_ledger_rows = 1 THEN
            INSERT INTO user_stats (user_id, total_points, last_activity_at)
            VALUES (p_user_id, v_awarded, NOW())
            ON CONFLICT (user_id) DO UPDATE
            SET total_points = COALESCE(user_stats.total_points, 0) + v_awarded,
                last_activity_at = NOW(),
                updated_at = NOW();
        ELSE
            v_awarded := 0;
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'awardedPoints', v_awarded,
        'alreadyAwarded', false,
        'status', 'completed'
    );
END;
$$;

-- PostgreSQL grants function execution to PUBLIC by default. Keep completion
-- unreachable from browser/anon/authenticated Supabase clients.
REVOKE ALL ON FUNCTION award_quest_completion(UUID, UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION award_quest_completion(UUID, UUID, INTEGER) TO service_role;

-- AI memory is disabled until the reader explicitly opts in.
ALTER TABLE user_preferences
    ADD COLUMN IF NOT EXISTS ai_memory_enabled BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS ai_memory_consented_at TIMESTAMPTZ;

ALTER TABLE books
    ADD COLUMN IF NOT EXISTS ai_memory_enabled BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE rag_chunks
    ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS book_id UUID REFERENCES books(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS source_type VARCHAR(30) NOT NULL DEFAULT 'app',
    ADD COLUMN IF NOT EXISTS source_id UUID,
    ADD COLUMN IF NOT EXISTS locator JSONB,
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_rag_chunks_private_owner
    ON rag_chunks(user_id, book_id)
    WHERE user_id IS NOT NULL AND deleted_at IS NULL;

ALTER TABLE rag_chunks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "rag_chunks_select_scoped" ON rag_chunks;
CREATE POLICY "rag_chunks_select_scoped" ON rag_chunks
    FOR SELECT USING (
        (source_type = 'app' AND user_id IS NULL)
        OR auth.uid() = user_id
        OR auth.jwt() ->> 'role' = 'service_role'
    );
DROP POLICY IF EXISTS "rag_chunks_service_role_all" ON rag_chunks;
CREATE POLICY "rag_chunks_service_role_all" ON rag_chunks
    FOR ALL USING (auth.jwt() ->> 'role' = 'service_role')
    WITH CHECK (auth.jwt() ->> 'role' = 'service_role');

-- Private retrieval always receives the authenticated user id. Shared app-help
-- chunks remain available, while another reader's chunks can never match.
CREATE OR REPLACE FUNCTION rag_search_user(
    p_user_id UUID,
    p_query_embedding vector(1536),
    p_match_count INT DEFAULT 6,
    p_route TEXT DEFAULT NULL,
    p_tags TEXT[] DEFAULT NULL
) RETURNS TABLE (
    id UUID,
    content TEXT,
    metadata JSONB,
    score FLOAT4,
    content_sha TEXT,
    source_type VARCHAR,
    source_id UUID,
    book_id UUID,
    locator JSONB
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
    SELECT rc.id,
           rc.content,
           rc.metadata,
           CAST(1 - (rc.embedding <=> p_query_embedding) AS FLOAT4) AS score,
           rc.content_sha,
           rc.source_type,
           rc.source_id,
           rc.book_id,
           rc.locator
    FROM rag_chunks rc
    WHERE rc.deleted_at IS NULL
      AND ((rc.source_type = 'app' AND rc.user_id IS NULL) OR rc.user_id = p_user_id)
      AND (
          p_route IS NULL
          OR (rc.metadata ? 'routeHints' AND EXISTS (
              SELECT 1 FROM jsonb_array_elements_text(rc.metadata->'routeHints') AS r(h)
              WHERE r.h = p_route
          ))
          OR (rc.metadata ? 'route' AND rc.metadata->>'route' = p_route)
      )
      AND (
          p_tags IS NULL
          OR (rc.metadata ? 'tags' AND EXISTS (
              SELECT 1 FROM jsonb_array_elements_text(rc.metadata->'tags') AS t(tag)
              WHERE t.tag = ANY(p_tags)
          ))
      )
    ORDER BY rc.embedding <=> p_query_embedding ASC
    LIMIT LEAST(COALESCE(p_match_count, 6), 20);
$$;

-- =====================================================
-- Migration 017 Complete
-- =====================================================
