describe('Phase 4.5 quest selection', () => {
  let questModule;

  beforeAll(async () => {
    questModule = await import('../../src/services/questService.js');
  });

  it('uses the local calendar date in the requested IANA timezone', () => {
    const instant = new Date('2026-01-01T02:00:00.000Z');
    expect(questModule.localDateKey(instant, 'America/Chicago')).toBe('2025-12-31');
    expect(questModule.localDateKey(instant, 'UTC')).toBe('2026-01-01');
  });

  it('prioritizes focus before later eligible quest types when no reading occurred today', () => {
    const selected = questModule.selectQuest({
      books: [{ id: 'book-1', title: 'Beloved', is_reading: true }],
      sessions: [],
      notes: [{ id: 'note-1', book_id: 'book-1', page: 8, created_at: '2026-08-27T12:00:00Z' }],
      goals: [{ id: 'goal-1', title: 'Read more', current: 0, target: 5, is_active: true }],
      assignments: [],
      localDate: '2026-08-28',
      timeZone: 'America/Chicago',
    });
    expect(selected.type).toBe('focus');
    expect(selected.rewardPoints).toBe(15);
  });

  it('recognizes assignment insert races as unique violations', () => {
    expect(questModule.isUniqueViolation({ code: '23505' })).toBe(true);
    expect(questModule.isUniqueViolation({ code: '42501' })).toBe(false);
  });
});
