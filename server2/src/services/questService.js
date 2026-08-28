import { supabase } from '../config/supabaseClient.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const QUEST_TYPES = Object.freeze(['onboarding', 'focus', 'reflect', 'recall', 'connect', 'goal']);

export const normalizeTimeZone = (value) => {
  const candidate = typeof value === 'string' && value.length <= 100 ? value : 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return 'UTC';
  }
};

export const localDateKey = (value = new Date(), timeZone = 'UTC') => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: normalizeTimeZone(timeZone),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
};

const asNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;

export const isSourceLinkedNote = (note) => Boolean(
  note?.book_id && (
    note.page != null
    || note.position
    || (Array.isArray(note.tags) && note.tags.some((tag) => /^(page|chapter|position):/i.test(String(tag))))
  )
);

const activeBookFrom = (books = []) => [...books]
  .filter(Boolean)
  .sort((a, b) => {
    const aActive = a.is_reading || (asNumber(a.progress) > 0 && asNumber(a.progress) < 100);
    const bActive = b.is_reading || (asNumber(b.progress) > 0 && asNumber(b.progress) < 100);
    if (aActive !== bActive) return aActive ? -1 : 1;
    return new Date(b.last_opened || b.created_at || 0) - new Date(a.last_opened || a.created_at || 0);
  })[0] || null;

const goalProgressValues = (goal) => ({
  current: asNumber(goal?.current ?? goal?.current_value),
  target: Math.max(1, asNumber(goal?.target ?? goal?.target_value) || 1),
});

const goalUnit = (goal) => {
  const type = String(goal?.type || goal?.goal_type || '').toLowerCase();
  if (type.includes('time') || type.includes('minute') || type === 'daily') return 'minutes';
  if (type.includes('page')) return 'pages';
  if (type.includes('note')) return 'notes';
  return 'books';
};

const questDefinition = ({ type, book = null, goal = null, metadata = {} }) => {
  const bookLabel = book?.title || 'your current book';
  const definitions = {
    onboarding: {
      title: 'Begin your first quest',
      description: 'Add a book, then choose what you want to read.',
      targetValue: 1,
      targetUnit: 'book',
      verificationType: 'book_available',
      rewardPoints: 0,
      guideAvailable: false,
    },
    focus: {
      title: 'Read for 15 minutes',
      description: `Continue ${bookLabel} and give the next section your full attention.`,
      targetValue: 15,
      targetUnit: 'minutes',
      verificationType: 'reading_minutes',
      rewardPoints: 15,
      guideAvailable: false,
    },
    reflect: {
      title: 'Capture one idea',
      description: `After reading ${bookLabel}, save one source-linked reflection.`,
      targetValue: 1,
      targetUnit: 'note',
      verificationType: 'source_linked_note',
      rewardPoints: 10,
      guideAvailable: true,
    },
    recall: {
      title: 'Recall what stayed with you',
      description: `Answer one source-grounded question about ${bookLabel}.`,
      targetValue: 1,
      targetUnit: 'response',
      verificationType: 'guide_attempt',
      rewardPoints: 10,
      guideAvailable: true,
    },
    connect: {
      title: 'Connect two ideas',
      description: `Relate an idea in ${bookLabel} to another source-linked note.`,
      targetValue: 1,
      targetUnit: 'connection',
      verificationType: 'connection_note',
      rewardPoints: 15,
      guideAvailable: true,
    },
    goal: {
      title: goal?.title ? `Advance: ${goal.title}` : 'Advance your reading goal',
      description: goal?.description || 'Make one measurable step toward your current goal.',
      targetValue: 1,
      targetUnit: goalUnit(goal),
      verificationType: 'goal_progress',
      rewardPoints: 15,
      guideAvailable: false,
    },
  };
  return { type, book, goal, metadata, ...definitions[type] };
};

export const buildQuestCandidates = ({ books = [], sessions = [], notes = [], goals = [], assignments = [], localDate, timeZone = 'UTC' }) => {
  const book = activeBookFrom(books);
  if (!book) return [questDefinition({ type: 'onboarding' })];

  const todaySessions = sessions.filter((session) => (
    String(session.session_date || '').slice(0, 10) === localDate
    || localDateKey(session.created_at || session.end_time || session.start_time, timeZone) === localDate
  ));
  const sourceNotes = notes.filter(isSourceLinkedNote);
  const todaySourceNotes = sourceNotes.filter((note) => localDateKey(note.created_at, timeZone) === localDate);
  const recalledNoteIds = new Set(assignments
    .filter((assignment) => assignment.quest_type === 'recall' && assignment.status === 'completed')
    .map((assignment) => assignment.controlled_metadata?.source_note_id)
    .filter(Boolean));
  const recallNote = sourceNotes.find((note) => !recalledNoteIds.has(note.id));
  const distinctBooks = new Set(sourceNotes.map((note) => note.book_id).filter(Boolean));
  const currentGoal = goals.find((goal) => goal.is_active !== false && !goal.is_completed && goalProgressValues(goal).current < goalProgressValues(goal).target);
  const candidates = [];

  if (!todaySessions.length) candidates.push(questDefinition({ type: 'focus', book }));
  if (todaySessions.length && !todaySourceNotes.length) candidates.push(questDefinition({ type: 'reflect', book }));
  if (recallNote) candidates.push(questDefinition({
    type: 'recall',
    book: books.find((item) => item.id === recallNote.book_id) || book,
    metadata: { source_note_id: recallNote.id },
  }));
  if (sourceNotes.length >= 2 && distinctBooks.size >= 2) candidates.push(questDefinition({
    type: 'connect',
    book,
    metadata: { source_note_ids: sourceNotes.slice(0, 2).map((note) => note.id) },
  }));
  if (currentGoal) {
    const progress = goalProgressValues(currentGoal);
    candidates.push(questDefinition({
      type: 'goal',
      book,
      goal: currentGoal,
      metadata: { goal_id: currentGoal.id, baseline: progress.current },
    }));
  }
  if (!candidates.some((candidate) => candidate.type === 'focus')) candidates.push(questDefinition({ type: 'focus', book }));
  if (!candidates.some((candidate) => candidate.type === 'reflect')) candidates.push(questDefinition({ type: 'reflect', book }));
  return candidates;
};

export const selectQuest = (snapshot, { excludeType } = {}) => {
  const candidates = buildQuestCandidates(snapshot);
  return candidates.find((candidate) => candidate.type !== excludeType) || candidates[0];
};

const queryData = async (query, fallback = []) => {
  const { data, error } = await query;
  if (error) throw error;
  return data ?? fallback;
};

export const isUniqueViolation = (error) => error?.code === '23505';

const loadSnapshot = async (userId, timeZone) => {
  const localDate = localDateKey(new Date(), timeZone);
  const recentDate = localDateKey(new Date(Date.now() - 14 * DAY_MS), timeZone);
  const [books, sessions, notes, goals, assignments] = await Promise.all([
    queryData(supabase.from('books').select('id,title,author,progress,is_reading,last_opened,status,created_at').eq('user_id', userId)),
    queryData(supabase.from('reading_sessions').select('id,book_id,duration,pages_read,session_date,created_at,end_time,start_time').eq('user_id', userId).gte('session_date', recentDate)),
    queryData(supabase.from('notes').select('id,book_id,page,position,tags,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(100)),
    queryData(supabase.from('user_goals').select('id,title,description,type,goal_type,target,target_value,current,current_value,is_active,is_completed').eq('user_id', userId)),
    queryData(supabase.from('quest_assignments').select('id,quest_type,status,controlled_metadata,local_date').eq('user_id', userId).gte('local_date', recentDate)),
  ]);
  return { userId, timeZone, localDate, books, sessions, notes, goals, assignments };
};

const assignmentInsert = (snapshot, quest) => ({
  user_id: snapshot.userId,
  book_id: quest.book?.id || null,
  local_date: snapshot.localDate,
  timezone: snapshot.timeZone,
  quest_type: quest.type,
  title: quest.title,
  description: quest.description,
  target_value: quest.targetValue,
  target_unit: quest.targetUnit,
  verification_type: quest.verificationType,
  reward_points: quest.rewardPoints,
  controlled_metadata: quest.metadata || {},
});

const progressFor = (assignment, snapshot) => {
  const assignedAt = new Date(assignment.assigned_at || 0);
  switch (assignment.verification_type) {
    case 'book_available':
      return snapshot.books.length > 0 ? 1 : 0;
    case 'reading_minutes':
      return snapshot.sessions
        .filter((session) => String(session.session_date || '').slice(0, 10) === assignment.local_date)
        .filter((session) => !assignment.book_id || session.book_id === assignment.book_id)
        .reduce((total, session) => total + asNumber(session.duration), 0);
    case 'source_linked_note':
      return snapshot.notes.filter((note) => (
        isSourceLinkedNote(note)
        && (!assignment.book_id || note.book_id === assignment.book_id)
        && new Date(note.created_at) >= assignedAt
      )).length;
    case 'connection_note':
      return snapshot.notes.filter((note) => (
        isSourceLinkedNote(note)
        && new Date(note.created_at) >= assignedAt
        && (note.tags || []).includes(`quest:connect:${assignment.id}`)
      )).length;
    case 'guide_attempt':
      return asNumber(assignment.attempt_count);
    case 'goal_progress': { const goal = snapshot.goals.find((item) => item.id === assignment.controlled_metadata?.goal_id);
      return Math.max(0, goalProgressValues(goal).current - asNumber(assignment.controlled_metadata?.baseline)); }
    default:
      return asNumber(assignment.progress);
  }
};

const awardIfComplete = async (assignment, progress) => {
  if (assignment.reward_claimed || progress < assignment.target_value) return { assignment, awardedPoints: 0 };
  const { data, error } = await supabase.rpc('award_quest_completion', {
    p_user_id: assignment.user_id,
    p_assignment_id: assignment.id,
    p_progress: progress,
  });
  if (error) throw error;
  return {
    assignment: { ...assignment, progress, status: 'completed', reward_claimed: true, completed_at: assignment.completed_at || new Date().toISOString() },
    awardedPoints: asNumber(data?.awardedPoints),
  };
};

const ctaFor = (assignment) => {
  if (assignment.quest_type === 'onboarding') return { kind: 'library', route: '/library?panel=upload', label: 'Add a book' };
  if (assignment.quest_type === 'focus') return { kind: 'reader', route: `/reading/${assignment.book_id}?quest=${assignment.id}`, label: 'Start reading' };
  if (assignment.quest_type === 'goal') return { kind: 'progress', route: '/progress?view=goals', label: 'View goal' };
  return { kind: 'guide', route: `/guide?quest=${assignment.id}&mode=${assignment.quest_type}`, label: 'Open Guide' };
};

export const presentAssignment = (assignment, awardedPoints = 0) => ({
  id: assignment.id,
  localDate: assignment.local_date,
  type: assignment.quest_type,
  status: assignment.status,
  title: assignment.title,
  description: assignment.description,
  bookId: assignment.book_id,
  target: { value: assignment.target_value, unit: assignment.target_unit },
  progress: {
    value: Math.min(asNumber(assignment.progress), assignment.target_value),
    percent: Math.min(100, Math.round((asNumber(assignment.progress) / assignment.target_value) * 100)),
  },
  rewardPoints: assignment.reward_points,
  awardedPoints,
  cta: ctaFor(assignment),
  guideAvailable: ['reflect', 'recall', 'connect'].includes(assignment.quest_type),
  rerollsRemaining: assignment.quest_type === 'onboarding' ? 0 : Math.max(0, 1 - asNumber(assignment.reroll_count)),
  source: assignment.controlled_metadata?.source_note_id || assignment.controlled_metadata?.source_note_ids
    ? { type: 'note', ids: assignment.controlled_metadata.source_note_ids || [assignment.controlled_metadata.source_note_id] }
    : assignment.book_id ? { type: 'book', bookId: assignment.book_id } : null,
});

class QuestService {
  async getToday(userId, requestedTimeZone) {
    const timeZone = normalizeTimeZone(requestedTimeZone);
    const snapshot = await loadSnapshot(userId, timeZone);
    let assignment = await queryData(
      supabase.from('quest_assignments').select('*').eq('user_id', userId).eq('local_date', snapshot.localDate).maybeSingle(),
      null
    );
    if (!assignment) {
      const quest = selectQuest(snapshot);
      try {
        assignment = await queryData(
          supabase.from('quest_assignments').insert(assignmentInsert(snapshot, quest)).select().single(),
          null
        );
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // Another tab/request won the unique user/date insert race. Reuse the
        // authoritative assignment instead of surfacing a transient 500.
        assignment = await queryData(
          supabase.from('quest_assignments').select('*').eq('user_id', userId).eq('local_date', snapshot.localDate).single(),
          null
        );
      }
    }
    if (!assignment) throw Object.assign(new Error('Today\'s quest could not be assigned'), { status: 503 });
    const progress = progressFor(assignment, snapshot);
    if (progress !== asNumber(assignment.progress) && !assignment.reward_claimed) {
      assignment = await queryData(
        supabase.from('quest_assignments').update({ progress, updated_at: new Date().toISOString() }).eq('id', assignment.id).eq('user_id', userId).select().single(),
        assignment
      );
    }
    const completion = await awardIfComplete(assignment, progress);
    return presentAssignment(completion.assignment, completion.awardedPoints);
  }

  async reroll(userId, assignmentId) {
    const assignment = await queryData(
      supabase.from('quest_assignments').select('*').eq('id', assignmentId).eq('user_id', userId).single(),
      null
    );
    if (!assignment) throw Object.assign(new Error('Quest not found'), { status: 404 });
    if (assignment.status !== 'active') throw Object.assign(new Error('Completed quests cannot be rerolled'), { status: 409 });
    if (assignment.reroll_count >= 1) throw Object.assign(new Error('Today\'s reroll has already been used'), { status: 409 });
    const snapshot = await loadSnapshot(userId, assignment.timezone);
    const quest = selectQuest(snapshot, { excludeType: assignment.quest_type });
    if (!quest || quest.type === assignment.quest_type) throw Object.assign(new Error('No alternate quest is available today'), { status: 409 });
    const next = await queryData(
      supabase.from('quest_assignments').update({
        ...assignmentInsert(snapshot, quest),
        progress: 0,
        reroll_count: 1,
        attempt_count: 0,
        updated_at: new Date().toISOString(),
      }).eq('id', assignment.id).eq('user_id', userId).select().single(),
      null
    );
    return presentAssignment(next);
  }

  async recordAttempt(userId, assignmentId, responseText) {
    if (typeof responseText !== 'string' || responseText.trim().length < 20) {
      throw Object.assign(new Error('Share at least 20 characters so the reflection represents genuine effort'), { status: 400 });
    }
    const assignment = await queryData(
      supabase.from('quest_assignments').select('*').eq('id', assignmentId).eq('user_id', userId).single(),
      null
    );
    if (!assignment) throw Object.assign(new Error('Quest not found'), { status: 404 });
    if (assignment.verification_type !== 'guide_attempt') {
      throw Object.assign(new Error('This quest is completed through its linked reading action'), { status: 409 });
    }
    if (assignment.reward_claimed) return presentAssignment(assignment);
    const attemptCount = asNumber(assignment.attempt_count) + 1;
    const updated = await queryData(
      supabase.from('quest_assignments').update({ attempt_count: attemptCount, progress: 1, updated_at: new Date().toISOString() }).eq('id', assignment.id).eq('user_id', userId).select().single(),
      null
    );
    const completion = await awardIfComplete(updated, 1);
    return presentAssignment(completion.assignment, completion.awardedPoints);
  }

  async getOwnedAssignment(userId, assignmentId) {
    if (!assignmentId) return null;
    return queryData(supabase.from('quest_assignments').select('*').eq('id', assignmentId).eq('user_id', userId).maybeSingle(), null);
  }

  async getOwnedBook(userId, bookId) {
    if (!bookId) return null;
    return queryData(
      supabase.from('books').select('id,title,author').eq('id', bookId).eq('user_id', userId).maybeSingle(),
      null
    );
  }

  async getOwnedNotes(userId, noteIds = []) {
    const ids = [...new Set((Array.isArray(noteIds) ? noteIds : []).filter(Boolean))].slice(0, 4);
    if (!ids.length) return [];
    return queryData(
      supabase.from('notes').select('id,book_id,title,content,page,position').eq('user_id', userId).in('id', ids),
      []
    );
  }

  async getOwnedBooks(userId, bookIds = []) {
    const ids = [...new Set((Array.isArray(bookIds) ? bookIds : []).filter(Boolean))].slice(0, 6);
    if (!ids.length) return [];
    return queryData(
      supabase.from('books').select('id,title,author').eq('user_id', userId).in('id', ids),
      []
    );
  }
}

export { QUEST_TYPES };
export default new QuestService();
