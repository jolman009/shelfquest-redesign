import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { fetchSummary } from '../api/summaryApi';
import { useGamification } from '../contexts/GamificationContext';
import analyticsService from '../services/analytics';
import {
  classifyAiError,
  describeAiSource,
  formatSummaryDraft,
  insufficientContextState,
} from '../utils/aiPresentation';
import '../styles/summary-panel.css';

export default function SummaryPanel({ book, currentPage, currentLocator, onSaveAsNote, extractText }) {
  const { trackAction } = useGamification();
  const [summary, setSummary] = useState(null);
  const [draft, setDraft] = useState('');
  const [initialDraft, setInitialDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState('brief');
  const [feedback, setFeedback] = useState(null);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const sourceLabel = useMemo(() => describeAiSource({ book, currentPage, currentLocator }), [book, currentLocator, currentPage]);
  const contextType = currentPage ? 'page' : currentLocator?.chapter ? 'chapter' : book ? 'reading_view' : 'unavailable';

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const handleGenerate = useCallback(async (skipCache = false) => {
    if (!extractText) {
      setError(insufficientContextState(50));
      return;
    }
    if (!navigator.onLine) {
      setError(classifyAiError(null, false));
      return;
    }
    setLoading(true);
    setError(null);
    setFeedback(null);
    analyticsService.trackEvent('ai_action_started', {
      category: 'core_funnel', source: 'reader_notes', ai_action: 'summarize_content', context_type: contextType,
    });
    try {
      const text = await extractText();
      if (!text || text.trim().length < 50) {
        setError(insufficientContextState(50));
        return;
      }
      const result = await fetchSummary({
        text,
        bookId: book?.id,
        bookTitle: book?.title,
        chapterTitle: currentLocator?.chapter,
        pageRange: currentPage ? String(currentPage) : undefined,
        mode,
        skipCache,
      });
      const formatted = formatSummaryDraft(result);
      if (!formatted) throw new Error('empty_ai_output');
      setSummary(result);
      setDraft(formatted);
      setInitialDraft(formatted);
      analyticsService.trackEvent('ai_output_generated', {
        category: 'core_funnel', source: 'reader_notes', ai_action: 'summarize_content', context_type: contextType, output_type: 'reading_summary', status: result.cached ? 'cached' : 'generated',
      });
      if (!result.cached) {
        trackAction('ai_summary_generated', { bookId: book?.id, mode, page: currentPage, timestamp: new Date().toISOString() });
      }
    } catch (requestError) {
      setError(classifyAiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [book, contextType, currentLocator, currentPage, extractText, mode, trackAction]);

  const reject = () => {
    setSummary(null);
    setDraft('');
    setInitialDraft('');
    setError(null);
    analyticsService.trackEvent('ai_output_rejected', { category: 'core_funnel', source: 'reader_notes', ai_action: 'summarize_content', context_type: contextType });
  };

  const addToNoteDraft = () => {
    if (!draft.trim() || !onSaveAsNote) return;
    const wasEdited = draft !== initialDraft;
    const tags = ['ai-assisted'];
    if (currentPage) tags.push(`page:${currentPage}`);
    onSaveAsNote(draft, tags);
    analyticsService.trackEvent(wasEdited ? 'ai_output_edited' : 'ai_output_saved', {
      category: 'core_funnel', source: 'reader_notes', ai_action: 'summarize_content', context_type: contextType, save_target: 'note_draft', was_edited: wasEdited,
    });
    trackAction('summary_saved_as_note', { bookId: book?.id, page: currentPage, timestamp: new Date().toISOString() });
  };

  const submitFeedback = (value) => {
    setFeedback(value);
    analyticsService.trackEvent('ai_feedback_submitted', {
      category: 'core_funnel', source: 'reader_notes', ai_action: 'summarize_content', context_type: contextType, feedback_value: value,
    });
  };

  return (
    <section className="phase4-ai-review summary-panel" aria-labelledby="phase4-summary-title">
      <header className="phase4-ai-review__header">
        <div><Sparkles size={18} /><span><strong id="phase4-summary-title">Reading summary</strong><small>Optional AI assistance</small></span></div>
      </header>

      <div className={`phase4-ai-source ${sourceLabel === 'Context unavailable' ? 'is-unavailable' : ''}`}>
        <BookOpen size={17} />
        <span>Source context</span>
        <strong>{sourceLabel}</strong>
      </div>
      <p className="phase4-ai-privacy"><ShieldCheck size={17} /> The visible page or chapter text is sent for this request. Your book and notes are never changed automatically.</p>

      {!summary && !loading && (
        <div className="phase4-ai-start">
          <div className="phase4-ai-mode" role="radiogroup" aria-label="Summary detail">
            <button type="button" role="radio" aria-checked={mode === 'brief'} className={mode === 'brief' ? 'is-active' : ''} onClick={() => setMode('brief')}>Brief</button>
            <button type="button" role="radio" aria-checked={mode === 'detailed'} className={mode === 'detailed' ? 'is-active' : ''} onClick={() => setMode('detailed')}>Detailed</button>
          </div>
          <button className="phase4-ai-primary" type="button" onClick={() => handleGenerate(false)} disabled={!isOnline}><Sparkles size={17} /> {isOnline ? 'Generate summary' : 'Offline'}</button>
        </div>
      )}

      {error && (
        <div className={`phase4-ai-state is-${error.type}`} role="alert">
          <strong>{error.type === 'quota' ? 'AI limit reached' : error.type === 'privacy' ? 'AI access unavailable' : error.type === 'insufficient' ? 'More context needed' : 'AI unavailable'}</strong>
          <span>{error.message}</span>
          {error.limit != null && <small>{error.used} of {error.limit} requests used{error.retryAfter ? ` · Try again ${error.retryAfter}` : ''}.</small>}
        </div>
      )}

      {loading && <div className="phase4-ai-state" role="status"><span className="phase4-ai-spinner" /> Reading the selected context…</div>}

      {summary && !loading && (
        <div className="phase4-ai-output">
          {summary.cached && <span className="phase4-ai-cached">Previously generated</span>}
          <label htmlFor="phase4-summary-draft">AI draft — review and edit before adding to your note</label>
          <textarea id="phase4-summary-draft" rows={12} value={draft} onChange={(event) => setDraft(event.target.value)} />
          <p className="phase4-ai-guardrail">Adding this creates a note draft. You will still review and save the note separately.</p>
          <div className="phase4-ai-output__actions">
            <button type="button" onClick={reject}><X size={16} /> Reject</button>
            <button type="button" onClick={() => handleGenerate(true)}><RotateCcw size={16} /> Regenerate</button>
            {onSaveAsNote && <button className="is-primary" type="button" onClick={addToNoteDraft} disabled={!draft.trim()}><Check size={16} /> Add to note draft</button>}
          </div>
          <div className="phase4-ai-feedback" role="group" aria-label="Was this AI summary helpful?">
            <span>Was this helpful?</span>
            <button type="button" aria-label="Helpful" aria-pressed={feedback === 'helpful'} onClick={() => submitFeedback('helpful')}><ThumbsUp size={16} /></button>
            <button type="button" aria-label="Not helpful" aria-pressed={feedback === 'not_helpful'} onClick={() => submitFeedback('not_helpful')}><ThumbsDown size={16} /></button>
          </div>
        </div>
      )}
    </section>
  );
}
