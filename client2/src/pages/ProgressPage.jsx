import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpenText,
  Check,
  ChevronRight,
  Clock3,
  Goal,
  Medal,
  NotebookPen,
  Palette,
  Plus,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useGamification } from '../contexts/GamificationContext';
import { useReadingSession } from '../contexts/ReadingSessionContext';
import { ACHIEVEMENTS } from '../data/achievements';
import useMotivationStyle from '../hooks/useMotivationStyle';
import analyticsService from '../services/analytics';
import { allowsMilestoneMotion, allowsRewardPrompts, MOTIVATION_STYLES } from '../utils/motivationPreferences';
import { buildWeeklyActivity, getReadingTier, goalProgress, selectCurrentGoal } from '../utils/progressInsights';

const VIEWS = Object.freeze([
  { id: 'overview', label: 'Overview' },
  { id: 'goals', label: 'Goals' },
  { id: 'achievements', label: 'Achievements' },
]);

const MOTIVATION_OPTIONS = Object.freeze([
  { id: MOTIVATION_STYLES.CALM, label: 'Calm', description: 'Quiet milestones, no continuous reward motion.' },
  { id: MOTIVATION_STYLES.STANDARD, label: 'Standard', description: 'Milestone acknowledgements and reward details.' },
  { id: MOTIVATION_STYLES.OFF, label: 'Off', description: 'Goals and reading statistics only.' },
]);

const goalUnit = (goal) => {
  const type = String(goal?.type || goal?.goal_type || '').toLowerCase();
  if (type.includes('time') || type.includes('minute') || type === 'daily') return 'min';
  if (type.includes('page')) return 'pages';
  if (type.includes('note')) return 'notes';
  return 'books';
};

const ProgressMeter = ({ value, label }) => (
  <div className="phase4-progress-meter" role="progressbar" aria-label={label} aria-valuemin="0" aria-valuemax="100" aria-valuenow={value}>
    <span style={{ width: `${value}%` }} />
  </div>
);

const CurrentGoal = ({ goal, onOpenGoals }) => {
  if (!goal) {
    return (
      <section className="phase4-current-goal phase4-current-goal--empty" aria-labelledby="current-goal-title">
        <div className="phase4-section-mark"><Target size={23} /></div>
        <div>
          <p className="phase4-eyebrow">Current goal</p>
          <h2 id="current-goal-title">Choose a reading focus</h2>
          <p>Set a goal you can return to without changing how your reading statistics are measured.</p>
          <button type="button" className="phase4-text-action" onClick={onOpenGoals}>Set a goal <ChevronRight size={17} /></button>
        </div>
      </section>
    );
  }
  const progress = goalProgress(goal);
  return (
    <section className="phase4-current-goal" aria-labelledby="current-goal-title" data-testid="current-goal">
      <div className="phase4-current-goal__heading">
        <div>
          <p className="phase4-eyebrow">Current goal</p>
          <h2 id="current-goal-title">{goal.title || 'Reading goal'}</h2>
          <p>{goal.description || 'Your active reading target.'}</p>
        </div>
        <strong>{progress.percentage}%</strong>
      </div>
      <ProgressMeter value={progress.percentage} label={`${goal.title || 'Current goal'} progress`} />
      <div className="phase4-current-goal__foot">
        <span>{progress.current} of {progress.target} {goalUnit(goal)}</span>
        <button type="button" className="phase4-text-action" onClick={onOpenGoals}>View goals <ChevronRight size={17} /></button>
      </div>
    </section>
  );
};

const WeeklyActivity = ({ activity }) => {
  const maxMinutes = Math.max(1, ...activity.days.map((day) => day.minutes));
  return (
    <section className="phase4-week" aria-labelledby="weekly-activity-title" data-testid="weekly-activity">
      <div className="phase4-section-heading">
        <div>
          <p className="phase4-eyebrow">Last 7 days</p>
          <h2 id="weekly-activity-title">Weekly activity</h2>
        </div>
        <span>{activity.activeDays} active {activity.activeDays === 1 ? 'day' : 'days'}</span>
      </div>
      <div className="phase4-week__summary" aria-label="Weekly reading and retention totals">
        <div><Clock3 size={20} /><span><strong>{activity.minutes}</strong> minutes read</span></div>
        <div><BookOpenText size={20} /><span><strong>{activity.sessions}</strong> sessions</span></div>
        <div><NotebookPen size={20} /><span><strong>{activity.retainedNotes}</strong> source-linked notes</span></div>
      </div>
      <div className="phase4-week__chart" role="img" aria-label={`Reading time by day. ${activity.minutes} minutes total.`}>
        {activity.days.map((day) => (
          <div className="phase4-week__day" key={day.key}>
            <span className="phase4-week__value">{day.minutes || ''}</span>
            <span className="phase4-week__track"><span style={{ height: `${Math.max(day.minutes ? 10 : 2, (day.minutes / maxMinutes) * 100)}%` }} /></span>
            <span>{day.label}</span>
          </div>
        ))}
      </div>
      <p className="phase4-insight">
        {activity.sessions === 0
          ? 'No reading sessions were recorded this week. Your long-term statistics are unchanged.'
          : activity.retainedNotes > 0
            ? `You captured ${activity.retainedNotes} source-linked ${activity.retainedNotes === 1 ? 'note' : 'notes'} across ${activity.sessions} reading ${activity.sessions === 1 ? 'session' : 'sessions'}.`
            : 'You have reading activity this week. Add a source-linked note when an idea is worth returning to.'}
      </p>
    </section>
  );
};

const GoalsView = ({ goals, createGoal, completeGoal }) => {
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState({ title: '', target: 120, type: 'time' });
  const submit = async (event) => {
    event.preventDefault();
    if (!draft.title.trim() || Number(draft.target) <= 0) return;
    await createGoal?.({
      title: draft.title.trim(),
      description: draft.type === 'time' ? 'Weekly reading time' : 'Reading target',
      type: draft.type,
      target: Number(draft.target),
      targetValue: Number(draft.target),
      reward: 0,
    });
    setDraft({ title: '', target: 120, type: 'time' });
    setFormOpen(false);
  };
  return (
    <section className="phase4-view" aria-labelledby="goals-view-title">
      <div className="phase4-section-heading phase4-view__heading">
        <div><p className="phase4-eyebrow">Reading intentions</p><h2 id="goals-view-title">Goals</h2></div>
        <button className="phase4-primary-action" type="button" onClick={() => setFormOpen((open) => !open)}><Plus size={18} /> New goal</button>
      </div>
      {formOpen && (
        <form className="phase4-goal-form" onSubmit={submit}>
          <div><label htmlFor="phase4-goal-title">Goal name</label><input id="phase4-goal-title" required value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Read with focus" /></div>
          <div><label htmlFor="phase4-goal-type">Measure</label><select id="phase4-goal-type" value={draft.type} onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value }))}>
            <option value="time">Minutes</option><option value="books">Books</option><option value="pages">Pages</option><option value="notes">Notes</option>
          </select></div>
          <div><label htmlFor="phase4-goal-target">Target</label><input id="phase4-goal-target" type="number" min="1" required value={draft.target} onChange={(event) => setDraft((current) => ({ ...current, target: event.target.value }))} /></div>
          <div className="phase4-goal-form__actions"><button type="button" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit">Create goal</button></div>
        </form>
      )}
      <div className="phase4-goal-list">
        {goals.map((goal) => {
          const progress = goalProgress(goal);
          const complete = goal.is_completed || goal.completed;
          return (
            <article key={goal.id} className={`phase4-goal-row ${complete ? 'is-complete' : ''}`}>
              <div className="phase4-goal-row__icon">{complete ? <Check size={20} /> : <Goal size={20} />}</div>
              <div className="phase4-goal-row__content">
                <div><h3>{goal.title || 'Reading goal'}</h3><span>{progress.current} / {progress.target} {goalUnit(goal)}</span></div>
                <ProgressMeter value={progress.percentage} label={`${goal.title || 'Goal'} progress`} />
              </div>
              {!complete && progress.percentage >= 100 && <button type="button" onClick={() => completeGoal?.(goal)}>Mark complete</button>}
            </article>
          );
        })}
        {!goals.length && <p className="phase4-empty-state">No goals yet. Create one to give your weekly reading a clear direction.</p>}
      </div>
    </section>
  );
};

const AchievementsView = ({ unlockedIds, motivationStyle }) => (
  <section className="phase4-view" aria-labelledby="achievements-view-title">
    <div className="phase4-section-heading phase4-view__heading">
      <div><p className="phase4-eyebrow">Reading record</p><h2 id="achievements-view-title">Achievements</h2></div>
      <span>{unlockedIds.size} of {ACHIEVEMENTS.length} earned</span>
    </div>
    <div className="phase4-achievement-list">
      {ACHIEVEMENTS.map((achievement) => {
        const unlocked = unlockedIds.has(achievement.id);
        return (
          <article className={`phase4-achievement-row ${unlocked ? 'is-unlocked' : ''}`} key={achievement.id}>
            <span className="phase4-achievement-row__icon"><span className="material-symbols-outlined" aria-hidden="true">{unlocked ? achievement.icon : 'lock'}</span></span>
            <div><h3>{achievement.secret && !unlocked ? 'Undisclosed milestone' : achievement.title}</h3><p>{achievement.secret && !unlocked ? 'This milestone will be revealed when it is reached.' : achievement.description}</p></div>
            <span>{unlocked ? 'Earned' : motivationStyle === MOTIVATION_STYLES.OFF ? 'Not earned' : `${achievement.points} pts`}</span>
          </article>
        );
      })}
    </div>
  </section>
);

const ProgressPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedView = searchParams.get('view');
  const activeView = VIEWS.some((view) => view.id === requestedView) ? requestedView : 'overview';
  const { makeAuthenticatedApiCall } = useAuth();
  const { getSessionHistory } = useReadingSession();
  const {
    stats = {}, goals = [], achievements = [], recentAchievement, clearRecentAchievement,
    createGoal, completeGoal,
  } = useGamification();
  const { motivationStyle, setMotivationStyle } = useMotivationStyle();
  const [notes, setNotes] = useState([]);

  useEffect(() => {
    let active = true;
    makeAuthenticatedApiCall('/notes')
      .then((data) => { if (active) setNotes(Array.isArray(data) ? data : data?.items || []); })
      .catch(() => { if (active) setNotes([]); });
    return () => { active = false; };
  }, [makeAuthenticatedApiCall]);

  const sessions = useMemo(() => getSessionHistory?.() || [], [getSessionHistory]);
  const activity = useMemo(() => buildWeeklyActivity(sessions, notes), [notes, sessions]);
  const currentGoal = useMemo(() => selectCurrentGoal(goals), [goals]);
  const unlockedIds = useMemo(() => new Set(achievements.map((achievement) => typeof achievement === 'string' ? achievement : achievement?.id).filter(Boolean)), [achievements]);
  const tier = useMemo(() => getReadingTier(stats.totalPoints), [stats.totalPoints]);

  const setView = useCallback((view) => {
    const next = new URLSearchParams(searchParams);
    if (view === 'overview') next.delete('view'); else next.set('view', view);
    setSearchParams(next, { replace: true });
    analyticsService.trackEvent('progress_view_changed', { category: 'navigation', source: 'progress', destination: view });
  }, [searchParams, setSearchParams]);

  const changeMotivation = (style) => {
    setMotivationStyle(style);
    analyticsService.trackEvent('motivation_style_changed', { category: 'settings', source: 'progress', status: style });
  };

  return (
    <main className="phase4-progress" data-motivation-style={motivationStyle} data-testid="phase4-progress">
      <header className="phase4-page-heading">
        <div><p className="phase4-eyebrow">Your reading practice</p><h1>Progress</h1><p>Reading activity, retained ideas, and goals—without the noise.</p></div>
        <div className="phase4-motivation-control">
          <span>Motivation</span>
          <div role="radiogroup" aria-label="Motivation style">
            {MOTIVATION_OPTIONS.map((option) => (
              <button key={option.id} type="button" role="radio" aria-checked={motivationStyle === option.id} className={motivationStyle === option.id ? 'is-active' : ''} onClick={() => changeMotivation(option.id)} title={option.description}>{option.label}</button>
            ))}
          </div>
        </div>
      </header>

      <nav className="phase4-progress-tabs" aria-label="Progress views">
        {VIEWS.map((view) => <button key={view.id} type="button" aria-current={activeView === view.id ? 'page' : undefined} className={activeView === view.id ? 'is-active' : ''} onClick={() => setView(view.id)}>{view.label}</button>)}
      </nav>

      {recentAchievement && allowsRewardPrompts(motivationStyle) && (
        <div className={`phase4-milestone ${allowsMilestoneMotion(motivationStyle) ? 'has-motion' : ''}`} role="status">
          <Award size={20} /><span><strong>Milestone reached:</strong> {recentAchievement.title || recentAchievement.name}</span><button type="button" aria-label="Dismiss milestone" onClick={clearRecentAchievement}>Dismiss</button>
        </div>
      )}

      {activeView === 'overview' && (
        <div className="phase4-overview">
          <CurrentGoal goal={currentGoal} onOpenGoals={() => setView('goals')} />
          <WeeklyActivity activity={activity} />
          <section className="phase4-reading-record" aria-labelledby="reading-record-title">
            <div className="phase4-section-heading"><div><p className="phase4-eyebrow">All time</p><h2 id="reading-record-title">Reading record</h2></div></div>
            <dl><div><dt>Books completed</dt><dd>{stats.booksCompleted || 0}</dd></div><div><dt>Notes captured</dt><dd>{stats.notesCreated || 0}</dd></div><div><dt>Pages read</dt><dd>{stats.pagesRead || 0}</dd></div><div><dt>Current streak</dt><dd>{stats.readingStreak || 0} days</dd></div></dl>
          </section>

          {motivationStyle !== MOTIVATION_STYLES.OFF && (
            <details className="phase4-rewards-details">
              <summary><span><Sparkles size={18} /> Rewards and extras</span><span>Secondary</span></summary>
              <div className="phase4-rewards-details__body">
                <div><Medal size={20} /><span><strong>{tier.name}</strong><small>{tier.next ? `${tier.remaining} points to the next tier` : 'Highest tier reached'}</small></span></div>
                <div><Trophy size={20} /><span><strong>{Number(stats.totalPoints || 0).toLocaleString()} points</strong><small>Existing point totals are unchanged</small></span></div>
                <button type="button" onClick={() => navigate('/settings')}><Palette size={20} /><span><strong>Reading themes</strong><small>Manage appearance</small></span><ChevronRight size={18} /></button>
                <button type="button" onClick={() => navigate('/leaderboard')}><Trophy size={20} /><span><strong>Leaderboard</strong><small>View existing rankings</small></span><ChevronRight size={18} /></button>
              </div>
            </details>
          )}
        </div>
      )}
      {activeView === 'goals' && <GoalsView goals={goals} createGoal={createGoal} completeGoal={completeGoal} />}
      {activeView === 'achievements' && <AchievementsView unlockedIds={unlockedIds} motivationStyle={motivationStyle} />}
    </main>
  );
};

export default ProgressPage;
