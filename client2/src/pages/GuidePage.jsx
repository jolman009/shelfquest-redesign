import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpenText,
  Brain,
  Check,
  GitMerge,
  Lightbulb,
  Link2,
  LoaderCircle,
  MessageSquareText,
  RefreshCw,
  Save,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  getTodayQuest,
  recordQuestAttempt,
  requestQuestGuide,
} from '../api/questApi';
import API from '../config/api';
import analyticsService from '../services/analytics';

const MODES = Object.freeze([
  { id: 'recall', label: 'Recall', description: 'Say what stayed with you before looking back.', Icon: Brain },
  { id: 'reflect', label: 'Reflect', description: 'Develop one interpretation in your own words.', Icon: MessageSquareText },
  { id: 'connect', label: 'Connect', description: 'Relate two selected notes or passages.', Icon: GitMerge },
  { id: 'explain', label: 'Explain', description: 'Unpack a difficult idea using selected context.', Icon: Lightbulb },
]);

const modeIds = new Set(MODES.map((mode) => mode.id));
const locatorForNote = (note) => {
  if (note?.page != null) return `Page ${note.page}`;
  return note?.position || null;
};

const GuidePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const readerContext = location.state?.guideContext || null;
  const questId = searchParams.get('quest');
  const requestedMode = searchParams.get('mode');
  const queryBookId = searchParams.get('book');
  const queryNoteIds = searchParams.get('notes')?.split(',').filter(Boolean) || [];

  const [mode, setMode] = useState(modeIds.has(requestedMode) ? requestedMode : 'reflect');
  const [assignment, setAssignment] = useState(null);
  const [books, setBooks] = useState([]);
  const [notes, setNotes] = useState([]);
  const [selectedBookId, setSelectedBookId] = useState(readerContext?.bookId || queryBookId || '');
  const [selectedNoteIds, setSelectedNoteIds] = useState(queryNoteIds);
  const [passage, setPassage] = useState(readerContext?.text || '');
  const [locator, setLocator] = useState(readerContext?.locator || '');
  const [response, setResponse] = useState('');
  const [result, setResult] = useState(null);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const [bookResponse, noteResponse, todayAssignment] = await Promise.all([
          API.get('/books', { params: { limit: 200, offset: 0 } }),
          API.get('/notes', { timeout: 30000 }),
          questId ? getTodayQuest() : Promise.resolve(null),
        ]);
        if (!active) return;
        const nextBooks = bookResponse.data?.items || [];
        const nextNotes = Array.isArray(noteResponse.data) ? noteResponse.data : [];
        setBooks(nextBooks);
        setNotes(nextNotes);

        if (questId && todayAssignment?.id !== questId) {
          setError('This quest is no longer today’s active assignment. You can still use the Guide without a quest reward.');
        } else if (todayAssignment) {
          setAssignment(todayAssignment);
          if (modeIds.has(todayAssignment.type)) setMode(todayAssignment.type);
          setSelectedBookId((current) => current || todayAssignment.bookId || '');
          const sourceIds = todayAssignment.source?.ids || [];
          if (sourceIds.length) setSelectedNoteIds(sourceIds);
        }

        setSelectedBookId((current) => current || nextBooks.find((book) => book.is_reading)?.id || nextBooks[0]?.id || '');
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.error || 'The Guide could not load your reading context.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [questId]);

  const selectedBook = books.find((book) => book.id === selectedBookId) || null;
  const availableNotes = useMemo(() => notes.filter((note) => (
    note.content && (mode === 'connect' || !selectedBookId || note.book_id === selectedBookId)
  )).slice(0, 12), [mode, notes, selectedBookId]);
  const selectedNotes = selectedNoteIds
    .map((id) => notes.find((note) => note.id === id))
    .filter(Boolean);
  const contextCount = selectedNotes.length + (passage.trim() ? 1 : 0);
  const connectNeedsContext = mode === 'connect' && contextCount < 2;
  const completed = assignment?.status === 'completed';
  const activeAssignment = assignment?.type === mode ? assignment : null;

  const toggleNote = (noteId) => {
    setResult(null);
    setDraft('');
    setSaved(false);
    setSelectedNoteIds((current) => {
      if (current.includes(noteId)) return current.filter((id) => id !== noteId);
      const limit = mode === 'connect' ? 2 : 1;
      return [...current, noteId].slice(-limit);
    });
  };

  const buildExcerpts = () => {
    const noteExcerpts = selectedNotes.map((note) => ({
      text: note.content.slice(0, 6000),
      label: note.title || note.book?.title || 'Selected note',
      sourceType: 'note',
      sourceId: note.id,
      locator: locatorForNote(note),
    }));
    if (!passage.trim()) return noteExcerpts;
    return [...noteExcerpts, {
      text: passage.trim(),
      label: selectedBook?.title ? `Selected passage from ${selectedBook.title}` : 'Selected passage',
      sourceType: 'passage',
      locator: locator.trim() || null,
    }];
  };

  const generate = async () => {
    if (connectNeedsContext || generating) return;
    setGenerating(true);
    setError('');
    setSaved(false);
    analyticsService.trackEvent('guide_action_started', {
      category: 'ai',
      surface: 'guide',
      ai_mode: mode,
      context_status: contextCount ? 'available' : 'unavailable',
        quest_type: activeAssignment?.type,
    });
    try {
      const nextResult = await requestQuestGuide({
        assignmentId: activeAssignment?.id || null,
        mode,
        bookId: selectedBookId || null,
        locator: locator.trim() || null,
        excerpts: buildExcerpts(),
        response: response.trim(),
      });
      setResult(nextResult);
      setDraft(nextResult.draft || response.trim());
      if (activeAssignment?.type === 'recall' && response.trim().length >= 20) {
        const nextAssignment = await recordQuestAttempt(activeAssignment.id, response.trim());
        setAssignment(nextAssignment);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'The Guide could not respond. Your writing has not been changed.');
    } finally {
      setGenerating(false);
    }
  };

  const saveDraft = async () => {
    if (!draft.trim() || !selectedBookId || saving) return;
    setSaving(true);
    setError('');
    try {
      const pageMatch = locator.match(/page\s*(\d+)/i);
      const tags = ['guide-draft', `guide:${mode}`];
      if (activeAssignment?.type === 'connect') tags.push(`quest:connect:${activeAssignment.id}`);
      const payload = {
        title: `${MODES.find((item) => item.id === mode)?.label || 'Guide'} — ${selectedBook?.title || 'Reading note'}`,
        content: draft.trim(),
        book_id: selectedBookId,
        tags,
        ...(pageMatch
          ? { page_number: Number(pageMatch[1]) }
          : { epub_location: { position: locator.trim() || 'ShelfQuest Guide', guide_assignment_id: activeAssignment?.id || null } }),
      };
      await API.post('/notes', payload);
      setSaved(true);
      if (activeAssignment && ['reflect', 'connect'].includes(activeAssignment.type)) {
        setAssignment(await getTodayQuest());
      }
      analyticsService.trackEvent('ai_output_saved', {
        category: 'ai',
        surface: 'guide',
        ai_mode: mode,
        save_target: 'note_draft',
        has_source_link: true,
      });
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'The draft could not be saved. It remains editable here.');
    } finally {
      setSaving(false);
    }
  };

  const rejectResult = () => {
    setResult(null);
    setDraft('');
    setSaved(false);
  };

  if (loading) {
    return <main className="phase45-guide phase45-guide--loading" role="status"><LoaderCircle className="is-spinning" /> Loading ShelfQuest Guide…</main>;
  }

  return (
    <main className="phase45-guide" data-testid="shelfquest-guide">
      <header className="phase45-guide__header">
        <div>
          <p className="phase45-eyebrow">Source-grounded reading support</p>
          <h1>ShelfQuest Guide</h1>
          <p>Choose the context. Keep the final words.</p>
        </div>
        {assignment && (
          <div className={`phase45-guide__quest ${completed ? 'is-complete' : ''}`}>
            {completed ? <Check size={18} /> : <Sparkles size={18} />}
            <span><strong>{completed ? 'Quest complete' : 'Today’s quest'}</strong>{assignment.title}</span>
          </div>
        )}
      </header>

      <nav className="phase45-guide__modes" aria-label="Guide mode">
        {MODES.map(({ id, label, description, Icon }) => (
          <button
            key={id}
            type="button"
            className={mode === id ? 'is-active' : ''}
            aria-current={mode === id ? 'page' : undefined}
            onClick={() => { setMode(id); setResult(null); setDraft(''); setSelectedNoteIds([]); }}
          >
            <Icon size={20} aria-hidden="true" />
            <span><strong>{label}</strong><small>{description}</small></span>
          </button>
        ))}
      </nav>

      <div className="phase45-guide__workspace">
        <section className="phase45-guide__context" aria-labelledby="guide-context-title">
          <div className="phase45-guide__section-heading">
            <div><p className="phase45-eyebrow">Step 1</p><h2 id="guide-context-title">Choose context</h2></div>
            <span>{contextCount ? `${contextCount} source${contextCount === 1 ? '' : 's'}` : 'Context unavailable'}</span>
          </div>

          <label className="phase45-guide__field">
            <span>Book</span>
            <select value={selectedBookId} onChange={(event) => { setSelectedBookId(event.target.value); setSelectedNoteIds([]); }}>
              <option value="">No book selected</option>
              {books.map((book) => <option key={book.id} value={book.id}>{book.title}</option>)}
            </select>
          </label>

          <fieldset className="phase45-guide__notes">
            <legend>{mode === 'connect' ? 'Select up to two notes' : 'Select a note'}</legend>
            {availableNotes.length ? availableNotes.map((note) => (
              <button key={note.id} type="button" aria-pressed={selectedNoteIds.includes(note.id)} className={selectedNoteIds.includes(note.id) ? 'is-selected' : ''} onClick={() => toggleNote(note.id)}>
                <span className="phase45-guide__note-check" aria-hidden="true">{selectedNoteIds.includes(note.id) && <Check size={13} />}</span>
                <span><strong>{note.title || 'Untitled note'}</strong><small>{note.book?.title || 'Book-linked note'} · {locatorForNote(note) || 'Location unavailable'}</small></span>
              </button>
            )) : <p>No source-linked notes are available for this selection.</p>}
          </fieldset>

          <label className="phase45-guide__field">
            <span>Selected passage <small>optional</small></span>
            <textarea value={passage} onChange={(event) => setPassage(event.target.value)} rows={5} placeholder="Paste or send a passage from the Reader after an explicit action." />
          </label>
          <label className="phase45-guide__field">
            <span>Page, chapter, or position</span>
            <input value={locator} onChange={(event) => setLocator(event.target.value)} placeholder="Page 42 or Chapter 3" />
          </label>
          {connectNeedsContext && <p className="phase45-guide__notice"><Link2 size={16} /> Connect needs two selected sources.</p>}
        </section>

        <section className="phase45-guide__conversation" aria-labelledby="guide-response-title">
          <div className="phase45-guide__section-heading">
            <div><p className="phase45-eyebrow">Step 2</p><h2 id="guide-response-title">Think in your own words</h2></div>
          </div>

          {result?.prompt && <div className="phase45-guide__prompt"><Sparkles size={19} /><p>{result.prompt}</p></div>}

          <label className="phase45-guide__field">
            <span>Your response</span>
            <textarea value={response} onChange={(event) => setResponse(event.target.value)} rows={7} placeholder={result?.prompt || 'Create a source-grounded question, then write what you think.'} />
          </label>
          {assignment?.type === 'recall' && response.trim().length > 0 && response.trim().length < 20 && (
            <p className="phase45-guide__hint">Write at least 20 characters to record a genuine recall attempt.</p>
          )}
          <button className="phase45-guide__primary" type="button" disabled={generating || connectNeedsContext} onClick={generate}>
            {generating ? <LoaderCircle className="is-spinning" size={18} /> : <ArrowRight size={18} />}
            {generating ? 'Working with your context…' : response.trim() ? 'Get feedback' : 'Create question'}
          </button>

          {error && <p className="phase45-guide__error" role="alert">{error}</p>}

          {result && (
            <section className="phase45-guide__result" aria-label="Guide result">
              <div className="phase45-guide__result-meta">
                <span>{result.generatedStatus === 'generated' ? 'Generated guidance' : 'Safe fallback'}</span>
                <span>{result.contextStatus === 'available' ? 'Source context available' : 'Context unavailable'}</span>
              </div>
              {result.feedback && <div className="phase45-guide__feedback"><h3>Feedback</h3><p>{result.feedback}</p></div>}
              <label className="phase45-guide__field">
                <span>Editable draft</span>
                <textarea aria-label="Editable Guide draft" value={draft} onChange={(event) => setDraft(event.target.value)} rows={7} />
              </label>
              <p className="phase45-guide__ownership">Nothing is saved until you choose Save as note.</p>

              <div className="phase45-guide__result-actions">
                <button type="button" onClick={rejectResult}><X size={17} /> Reject</button>
                <button type="button" onClick={generate} disabled={generating}><RefreshCw size={17} /> Regenerate</button>
                <button type="button" className="is-primary" onClick={saveDraft} disabled={saving || !draft.trim() || !selectedBookId}>
                  {saved ? <Check size={17} /> : <Save size={17} />}{saved ? 'Saved as note' : saving ? 'Saving…' : 'Save as note'}
                </button>
              </div>

              <div className="phase45-guide__provenance">
                <h3>Sources</h3>
                {(result.provenance || []).map((source, index) => (
                  <div key={`${source.sourceId || source.type}-${index}`}>
                    <BookOpenText size={17} />
                    <span><strong>{source.bookTitle || source.label || 'Context unavailable'}</strong><small>{source.locator || source.label || 'Context unavailable'}</small></span>
                  </div>
                ))}
              </div>
              {result.limitations?.length > 0 && <ul className="phase45-guide__limitations">{result.limitations.map((item) => <li key={item}>{item}</li>)}</ul>}
              <div className="phase45-guide__helpfulness" aria-label="Rate this Guide output">
                <span>Was this helpful?</span>
                <button type="button" aria-label="Helpful" onClick={() => analyticsService.trackEvent('ai_feedback_submitted', { category: 'ai', surface: 'guide', ai_mode: mode, feedback_value: 'helpful' })}><ThumbsUp size={16} /></button>
                <button type="button" aria-label="Not helpful" onClick={() => analyticsService.trackEvent('ai_feedback_submitted', { category: 'ai', surface: 'guide', ai_mode: mode, feedback_value: 'not_helpful' })}><ThumbsDown size={16} /></button>
              </div>
            </section>
          )}
        </section>
      </div>

      <button type="button" className="phase45-guide__back" onClick={() => navigate(-1)}>Return to reading</button>
    </main>
  );
};

export default GuidePage;
