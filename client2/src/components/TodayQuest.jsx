import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Compass, RefreshCw, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getTodayQuest, rerollQuest } from '../api/questApi';
import useMotivationStyle from '../hooks/useMotivationStyle';
import analyticsService from '../services/analytics';

const progressBucket = (percent) => {
  if (percent >= 100) return 'complete';
  if (percent >= 75) return '75_99';
  if (percent >= 25) return '25_74';
  return '0_24';
};

const TodayQuest = ({ stats }) => {
  const navigate = useNavigate();
  const { motivationStyle } = useMotivationStyle();
  const [quest, setQuest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rerolling, setRerolling] = useState(false);
  const [error, setError] = useState('');
  const impressedQuestId = useRef(null);

  const loadQuest = useCallback(async () => {
    if (motivationStyle === 'off') return;
    try {
      setLoading(true);
      const assignment = await getTodayQuest();
      setQuest(assignment);
      setError('');
    } catch {
      // A quest should never block the reading-first Home experience.
      setError('Today’s quest is taking a quiet pause.');
    } finally {
      setLoading(false);
    }
  }, [motivationStyle]);

  useEffect(() => {
    loadQuest();
  }, [loadQuest]);

  useEffect(() => {
    if (!quest?.id || impressedQuestId.current === quest.id) return;
    impressedQuestId.current = quest.id;
    analyticsService.trackEvent('quest_impression', {
      category: 'gamification',
      surface: 'home',
      quest_type: quest.type,
      progress_bucket: progressBucket(quest.progress?.percent || 0),
      motivation_mode: motivationStyle,
    });
    if (quest.status === 'completed') {
      analyticsService.trackEvent('quest_completed', {
        category: 'gamification',
        surface: 'home',
        quest_type: quest.type,
        points_earned: quest.awardedPoints || quest.rewardPoints || 0,
      });
    }
  }, [motivationStyle, quest]);

  if (motivationStyle === 'off' || (!loading && !quest)) return null;

  const handlePrimaryAction = () => {
    if (!quest?.cta?.route) return;
    analyticsService.trackEvent('quest_started', {
      category: 'gamification',
      source: 'home_quest',
      quest_type: quest.type,
      progress_bucket: progressBucket(quest.progress?.percent || 0),
    });
    navigate(quest.cta.route);
  };

  const handleReroll = async () => {
    if (!quest?.id || !quest.rerollsRemaining || rerolling) return;
    try {
      setRerolling(true);
      const nextQuest = await rerollQuest(quest.id);
      setQuest(nextQuest);
      setError('');
      analyticsService.trackEvent('quest_rerolled', {
        category: 'gamification',
        surface: 'home',
        quest_type: nextQuest.type,
        rerolls_remaining: nextQuest.rerollsRemaining,
      });
    } catch {
      setError('No alternate quest is available today.');
    } finally {
      setRerolling(false);
    }
  };

  if (loading) {
    return <div className="phase45-quest-strip phase45-quest-strip--loading" aria-label="Loading today’s quest" />;
  }

  const completed = quest.status === 'completed';
  const rewardText = quest.rewardPoints > 0 ? `+${quest.rewardPoints} points` : 'No bonus';

  return (
    <section
      className={`phase45-quest-strip is-${motivationStyle} ${completed ? 'is-complete' : ''}`}
      aria-labelledby="today-quest-title"
      data-testid="today-quest"
    >
      <div className="phase45-quest-strip__mark" aria-hidden="true">
        {completed ? <Check size={19} /> : <Compass size={20} />}
      </div>
      <div className="phase45-quest-strip__body">
        <div className="phase45-quest-strip__heading">
          <p>Today’s quest</p>
          <span className="phase45-quest-strip__context">
            {motivationStyle === 'standard' && stats?.level ? `Level ${stats.level} · ` : ''}
            {motivationStyle === 'standard' && stats?.readingStreak ? `${stats.readingStreak}-day streak · ` : ''}
            {rewardText}
          </span>
        </div>
        <h2 id="today-quest-title">{quest.title}</h2>
        <p className="phase45-quest-strip__description">{quest.description}</p>
        <div className="phase45-quest-strip__progress-line">
          <div
            className="phase45-quest-strip__progress"
            role="progressbar"
            aria-label={`${quest.title} progress`}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={quest.progress?.percent || 0}
          >
            <span style={{ width: `${quest.progress?.percent || 0}%` }} />
          </div>
          <span>{quest.progress?.value || 0} / {quest.target?.value || 1} {quest.target?.unit}</span>
        </div>
        {error && <p className="phase45-quest-strip__error" role="status">{error}</p>}
      </div>
      <div className="phase45-quest-strip__actions">
        {quest.rerollsRemaining > 0 && !completed && (
          <button type="button" className="phase45-quest-reroll" onClick={handleReroll} disabled={rerolling}>
            <RefreshCw size={15} className={rerolling ? 'is-spinning' : ''} aria-hidden="true" />
            Reroll
          </button>
        )}
        <button type="button" className="phase45-quest-cta" onClick={handlePrimaryAction} disabled={completed}>
          {completed ? <Check size={17} /> : quest.guideAvailable ? <Sparkles size={17} /> : null}
          {completed ? 'Complete' : quest.cta?.label || 'Open quest'}
          {!completed && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </div>
    </section>
  );
};

export default TodayQuest;

