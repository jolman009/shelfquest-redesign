import { beforeEach, describe, expect, it } from 'vitest';
import {
  allowsMilestoneMotion,
  allowsRewardPrompts,
  MOTIVATION_STYLES,
  persistMotivationStyle,
  readMotivationStyle,
} from '../motivationPreferences';
import { buildWeeklyActivity, goalProgress, selectCurrentGoal } from '../progressInsights';
import { classifyAiError, describeAiSource, formatSummaryDraft } from '../aiPresentation';

describe('Phase 4 progress and AI contracts', () => {
  beforeEach(() => localStorage.clear());

  it('defaults to Calm and reserves milestone motion for Standard', () => {
    const values = new Map();
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
    };
    expect(readMotivationStyle(storage)).toBe(MOTIVATION_STYLES.CALM);
    expect(allowsMilestoneMotion(MOTIVATION_STYLES.CALM)).toBe(false);
    expect(allowsMilestoneMotion(MOTIVATION_STYLES.STANDARD)).toBe(true);
    expect(allowsRewardPrompts(MOTIVATION_STYLES.OFF)).toBe(false);
    persistMotivationStyle(MOTIVATION_STYLES.OFF, storage);
    expect(readMotivationStyle(storage)).toBe(MOTIVATION_STYLES.OFF);
  });

  it('keeps weekly reading and retained-note facts independent of motivation style', () => {
    const now = new Date(2026, 7, 27, 12);
    const activity = buildWeeklyActivity([
      { startTime: new Date(2026, 7, 27, 8).toISOString(), duration: 24 },
      { startTime: new Date(2026, 7, 25, 18).toISOString(), duration: 36 },
      { startTime: new Date(2026, 7, 10, 18).toISOString(), duration: 99 },
    ], [
      { created_at: new Date(2026, 7, 26, 9).toISOString(), book_id: 'book-1', page: 12 },
      { created_at: new Date(2026, 7, 26, 10).toISOString() },
    ], now);
    expect(activity).toMatchObject({ minutes: 60, sessions: 2, activeDays: 2, notes: 2, retainedNotes: 1 });
  });

  it('selects an incomplete current goal and normalizes its progress', () => {
    const current = selectCurrentGoal([
      { id: 'complete', is_completed: true, target: 1, current: 1 },
      { id: 'later', deadline: '2026-09-10', target: 10, current: 2 },
      { id: 'next', deadline: '2026-09-01', targetValue: 120, currentValue: 30 },
    ]);
    expect(current.id).toBe('next');
    expect(goalProgress(current)).toEqual({ current: 30, target: 120, percentage: 25 });
  });

  it('gives every AI state truthful source and failure language', () => {
    expect(describeAiSource({ book: { title: 'Beloved' }, currentPage: 18 })).toBe('Beloved · page 18');
    expect(describeAiSource()).toBe('Context unavailable');
    expect(classifyAiError(null, false)).toMatchObject({ type: 'unavailable' });
    expect(classifyAiError({ response: { status: 403, data: { upgradeRequired: true, used: 5, limit: 5 } } }, true))
      .toMatchObject({ type: 'quota', used: 5, limit: 5 });
  });

  it('formats generated output into an editable draft', () => {
    expect(formatSummaryDraft({ summary: 'A concise idea.', keyPoints: ['One'], themes: ['Memory'] }))
      .toContain('Key points\n• One');
  });
});
