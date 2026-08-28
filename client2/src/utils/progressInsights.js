const DAY_MS = 24 * 60 * 60 * 1000;

const validDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const localDateKey = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0'),
].join('-');

export const goalProgress = (goal = {}) => {
  const current = Number(goal.currentValue ?? goal.current ?? goal.progress_value ?? 0) || 0;
  const target = Number(goal.targetValue ?? goal.target ?? goal.target_value ?? 0) || 0;
  const percentage = target > 0 ? Math.min(100, Math.max(0, Math.round((current / target) * 100))) : 0;
  return { current, target, percentage };
};

export const selectCurrentGoal = (goals = []) => [...goals]
  .filter((goal) => !goal.is_completed && !goal.completed)
  .sort((left, right) => {
    const leftDate = validDate(left.deadline || left.end_date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const rightDate = validDate(right.deadline || right.end_date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    return leftDate - rightDate;
  })[0] || null;

export const buildWeeklyActivity = (sessions = [], notes = [], now = new Date()) => {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const start = new Date(end.getTime() - (6 * DAY_MS));
  start.setHours(0, 0, 0, 0);

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start.getTime() + (index * DAY_MS));
    return {
      key: localDateKey(date),
      label: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date),
      minutes: 0,
      sessions: 0,
    };
  });
  const dayByKey = new Map(days.map((day) => [day.key, day]));

  sessions.forEach((session) => {
    const date = validDate(session.startTime || session.start_time || session.created_at);
    if (!date || date < start || date > end) return;
    const day = dayByKey.get(localDateKey(date));
    if (!day) return;
    day.minutes += Math.max(0, Number(session.duration ?? session.duration_minutes ?? 0) || 0);
    day.sessions += 1;
  });

  const weeklyNotes = notes.filter((note) => {
    const date = validDate(note.created_at || note.updated_at || note.createdAt);
    return date && date >= start && date <= end;
  });
  const retainedNotes = weeklyNotes.filter((note) => (
    note.book_id || note.book?.id || note.page || note.position || note.source_url
  ));

  return {
    days,
    minutes: days.reduce((sum, day) => sum + day.minutes, 0),
    sessions: days.reduce((sum, day) => sum + day.sessions, 0),
    notes: weeklyNotes.length,
    retainedNotes: retainedNotes.length,
    activeDays: days.filter((day) => day.sessions > 0).length,
  };
};

export const getReadingTier = (points = 0) => {
  const safePoints = Math.max(0, Number(points) || 0);
  const tiers = [
    { name: 'Novice Reader', min: 0, next: 501 },
    { name: 'Bookworm', min: 501, next: 1501 },
    { name: 'Scholar', min: 1501, next: 3001 },
    { name: 'Sage', min: 3001, next: 5001 },
    { name: 'Literary Master', min: 5001, next: 10001 },
    { name: 'Legend', min: 10001, next: null },
  ];
  const tier = [...tiers].reverse().find((candidate) => safePoints >= candidate.min) || tiers[0];
  return {
    ...tier,
    points: safePoints,
    remaining: tier.next ? Math.max(0, tier.next - safePoints) : 0,
  };
};
