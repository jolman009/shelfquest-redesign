import React, { useMemo, useState } from 'react';
import { Check, RotateCcw, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import API from '../config/api';
import analyticsService from '../services/analytics';
import { classifyAiError, describeAiSource, insufficientContextState } from '../utils/aiPresentation';

const NoteAiAssist = ({ noteText, onUseDraft, onClose }) => {
  const [output, setOutput] = useState('');
  const [initialOutput, setInitialOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const sourceLabel = useMemo(() => describeAiSource({ noteLength: noteText.trim().length }), [noteText]);

  const generate = async () => {
    if (noteText.trim().length < 20) {
      setError(insufficientContextState(20));
      return;
    }
    setLoading(true);
    setError(null);
    setFeedback(null);
    analyticsService.trackEvent('ai_action_started', { category: 'core_funnel', source: 'notes_hub', ai_action: 'enhance_note', context_type: 'note_draft' });
    try {
      const response = await API.post('/ai/enhance-note', { originalNote: noteText, bookContext: {} });
      const next = String(response.data?.enhanced || '').trim();
      if (!next) throw new Error('empty_ai_output');
      setOutput(next);
      setInitialOutput(next);
      analyticsService.trackEvent('ai_output_generated', { category: 'core_funnel', source: 'notes_hub', ai_action: 'enhance_note', context_type: 'note_draft', output_type: 'enhanced_note' });
    } catch (requestError) {
      setError(classifyAiError(requestError));
    } finally {
      setLoading(false);
    }
  };

  const submitFeedback = (value) => {
    setFeedback(value);
    analyticsService.trackEvent('ai_feedback_submitted', { category: 'core_funnel', source: 'notes_hub', ai_action: 'enhance_note', feedback_value: value });
  };

  const useDraft = () => {
    if (!output.trim()) return;
    const wasEdited = output !== initialOutput;
    onUseDraft(output);
    analyticsService.trackEvent(wasEdited ? 'ai_output_edited' : 'ai_output_saved', {
      category: 'core_funnel', source: 'notes_hub', ai_action: 'enhance_note', save_target: 'note_draft', was_edited: wasEdited,
    });
  };

  return (
    <section className="phase4-ai-review phase4-note-ai" aria-labelledby="phase4-note-ai-title">
      <header className="phase4-ai-review__header">
        <div><Sparkles size={18} /><span><strong id="phase4-note-ai-title">Improve this draft</strong><small>Optional AI assistance</small></span></div>
        <button type="button" aria-label="Close AI assist" onClick={onClose}><X size={19} /></button>
      </header>
      <div className={`phase4-ai-source ${sourceLabel === 'Context unavailable' ? 'is-unavailable' : ''}`}>
        <span>Source context</span><strong>{sourceLabel}</strong>
      </div>
      <p className="phase4-ai-privacy"><ShieldCheck size={17} /> Only this draft is sent for this request. AI cannot change a saved note unless you review and save the draft yourself.</p>

      {error && <div className={`phase4-ai-state is-${error.type}`} role="alert"><strong>{error.type === 'quota' ? 'AI limit reached' : error.type === 'insufficient' ? 'More context needed' : 'AI unavailable'}</strong><span>{error.message}</span>{error.limit != null && <small>{error.used} of {error.limit} requests used.</small>}</div>}
      {!output && !loading && <button className="phase4-ai-primary" type="button" onClick={generate}><Sparkles size={17} /> Generate suggestion</button>}
      {loading && <div className="phase4-ai-state" role="status"><span className="phase4-ai-spinner" /> Reviewing your draft…</div>}

      {output && (
        <div className="phase4-ai-output">
          <label htmlFor="phase4-note-ai-output">AI suggestion — edit before using</label>
          <textarea id="phase4-note-ai-output" rows={8} value={output} onChange={(event) => setOutput(event.target.value)} />
          <div className="phase4-ai-output__actions">
            <button type="button" onClick={() => { setOutput(''); setInitialOutput(''); setError(null); }}><X size={16} /> Reject</button>
            <button type="button" onClick={generate} disabled={loading}><RotateCcw size={16} /> Regenerate</button>
            <button className="is-primary" type="button" onClick={useDraft}><Check size={16} /> Use in draft</button>
          </div>
          <div className="phase4-ai-feedback" role="group" aria-label="Was this AI suggestion helpful?">
            <span>Helpful?</span>
            <button type="button" aria-label="Helpful" aria-pressed={feedback === 'helpful'} onClick={() => submitFeedback('helpful')}><ThumbsUp size={16} /></button>
            <button type="button" aria-label="Not helpful" aria-pressed={feedback === 'not_helpful'} onClick={() => submitFeedback('not_helpful')}><ThumbsDown size={16} /></button>
          </div>
        </div>
      )}
    </section>
  );
};

export default NoteAiAssist;
