import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Compass, ExternalLink, FileText, NotebookPen, Plus, Scissors, Search, Sparkles, Trash2, X } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import API from '../config/api';
import { useClippings } from '../hooks/useClippings';
import analyticsService from '../services/analytics';
import { sourcePathForNote } from '../utils/readerWorkspace';
import NoteAiAssist from '../components/NoteAiAssist';
import useRedesignFlags from '../hooks/useRedesignFlags';

const FILTERS = [
  { id: 'all', label: 'All notes', Icon: NotebookPen },
  { id: 'linked', label: 'Book-linked', Icon: BookOpen },
  { id: 'clippings', label: 'Clippings', Icon: Scissors },
];

const formatDate = (value) => {
  if (!value) return '';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
};

const NotesPage2026 = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeFilter = FILTERS.some((filter) => filter.id === searchParams.get('filter'))
    ? searchParams.get('filter')
    : 'all';
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState({ title: '', content: '' });
  const [saving, setSaving] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const composerRef = useRef(null);
  const composerTriggerRef = useRef(null);
  const { clippings, loading: clippingsLoading, error: clippingsError } = useClippings();
  const redesignFlags = useRedesignFlags();

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await API.get('/notes', { timeout: 30000 });
      setNotes(Array.isArray(response.data) ? response.data : []);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not load notes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadNotes(); }, [loadNotes]);

  useEffect(() => {
    if (!composerOpen) return undefined;
    const focusable = () => composerRef.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled])');
    window.requestAnimationFrame(() => focusable()?.[0]?.focus());
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setComposerOpen(false);
        window.requestAnimationFrame(() => composerTriggerRef.current?.focus());
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [composerOpen]);

  const changeFilter = (filter) => {
    const next = new URLSearchParams(searchParams);
    if (filter === 'all') next.delete('filter');
    else next.set('filter', filter);
    setSearchParams(next, { replace: true });
    analyticsService.trackEvent('notes_hub_filter_changed', {
      category: 'navigation',
      source: 'notes_hub',
      filter_type: filter,
    });
  };

  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return notes.filter((note) => {
      if (activeFilter === 'linked' && !sourcePathForNote(note)) return false;
      if (!query) return true;
      return [note.title, note.content, note.book?.title, ...(note.tags || [])]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [activeFilter, notes, search]);

  const filteredClippings = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return clippings || [];
    return (clippings || []).filter((clipping) => [
      clipping.title,
      clipping.selected_text,
      clipping.site_name,
      ...(clipping.tags || []),
    ].filter(Boolean).some((value) => String(value).toLowerCase().includes(query)));
  }, [clippings, search]);

  const saveGeneralNote = async (event) => {
    event.preventDefault();
    if (!draft.content.trim() || saving) return;
    setSaving(true);
    try {
      const response = await API.post('/notes', {
        title: draft.title.trim() || draft.content.trim().slice(0, 48),
        content: draft.content.trim(),
        tags: [],
      });
      setNotes((current) => [response.data, ...current]);
      setDraft({ title: '', content: '' });
      setComposerOpen(false);
      analyticsService.trackEvent('note_synced', {
        category: 'core_funnel', source: 'notes_hub', sync_state: 'synced', has_source_link: false,
      });
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save note.');
    } finally {
      setSaving(false);
    }
  };

  const deleteNote = async (noteId) => {
    if (!window.confirm('Delete this note?')) return;
    try {
      await API.delete(`/notes/${noteId}`);
      setNotes((current) => current.filter((note) => note.id !== noteId));
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not delete note.');
    }
  };

  const openSource = (note) => {
    const path = sourcePathForNote(note);
    if (!path) return;
    analyticsService.trackEvent('note_source_opened', {
      category: 'core_funnel', source: 'notes_hub', has_source_link: true,
    });
    navigate(path);
  };

  const isBusy = activeFilter === 'clippings' ? clippingsLoading : loading;
  const visibleError = activeFilter === 'clippings' ? clippingsError : error;

  return (
    <main className="phase3-notes-hub">
      <header className="phase3-hub-header">
        <div>
          <p className="phase3-eyebrow">Your reading memory</p>
          <h1>Notes</h1>
          <p>Find an idea, then return to the exact place it came from.</p>
        </div>
        <button ref={composerTriggerRef} className="phase3-hub-primary" type="button" onClick={() => setComposerOpen(true)}>
          <Plus size={19} aria-hidden="true" /> New note
        </button>
      </header>

      <div className="phase3-hub-toolbar">
        <div className="phase3-filter-group" role="group" aria-label="Filter notes">
          {FILTERS.map(({ id, label, Icon }) => (
            <button key={id} type="button" className={activeFilter === id ? 'is-active' : ''} onClick={() => changeFilter(id)} aria-pressed={activeFilter === id}>
              <Icon size={17} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        <label className="phase3-hub-search">
          <span className="sr-only">Search {activeFilter === 'clippings' ? 'clippings' : 'notes'}</span>
          <Search size={18} aria-hidden="true" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your notes" />
        </label>
      </div>

      {visibleError && <div className="phase3-hub-alert" role="alert">{visibleError}</div>}

      {isBusy ? (
        <div className="phase3-hub-state" role="status">Loading your notes…</div>
      ) : activeFilter === 'clippings' ? (
        <section className="phase3-note-list" aria-label="Clippings">
          {filteredClippings.map((clipping) => (
            <article className="phase3-note-row" key={clipping.id}>
              <div className="phase3-note-row-icon"><Scissors size={18} /></div>
              <div className="phase3-note-row-content">
                <div className="phase3-note-row-meta"><span>{clipping.site_name || 'Web clipping'}</span><time>{formatDate(clipping.created_at)}</time></div>
                <h2>{clipping.title}</h2>
                <p>{clipping.selected_text || clipping.content || 'Saved web clipping'}</p>
              </div>
              <a className="phase3-source-button" href={clipping.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={17} aria-hidden="true" /> Open source
              </a>
            </article>
          ))}
          {!filteredClippings.length && <div className="phase3-hub-state">No clippings match this view.</div>}
        </section>
      ) : (
        <section className="phase3-note-list" aria-label="Notes">
          {filteredNotes.map((note) => {
            const sourcePath = sourcePathForNote(note);
            return (
              <article className="phase3-note-row" key={note.id}>
                <div className="phase3-note-row-icon"><FileText size={18} /></div>
                <div className="phase3-note-row-content">
                  <div className="phase3-note-row-meta"><span>{note.book?.title || 'General note'}</span><time>{formatDate(note.updated_at || note.created_at)}</time></div>
                  <h2>{note.title || 'Untitled note'}</h2>
                  <p>{note.content}</p>
                </div>
                <div className="phase3-note-row-actions">
                  {redesignFlags.quest_guide_v1 && note.book_id && (
                    <button className="phase3-source-button" type="button" onClick={() => navigate(`/guide?mode=reflect&book=${encodeURIComponent(note.book_id)}&notes=${encodeURIComponent(note.id)}`)}>
                      <Compass size={17} aria-hidden="true" /> Open in Guide
                    </button>
                  )}
                  {sourcePath && (
                    <button className="phase3-source-button" type="button" onClick={() => openSource(note)}>
                      <BookOpen size={17} aria-hidden="true" /> Open in reader
                    </button>
                  )}
                  <button className="phase3-icon-button" type="button" onClick={() => deleteNote(note.id)} aria-label={`Delete ${note.title || 'note'}`}>
                    <Trash2 size={18} />
                  </button>
                </div>
              </article>
            );
          })}
          {!filteredNotes.length && <div className="phase3-hub-state">No notes match this view.</div>}
        </section>
      )}

      {composerOpen && (
        <div className="phase3-composer-backdrop" role="presentation">
          <section ref={composerRef} className="phase3-composer" role="dialog" aria-modal="true" aria-labelledby="phase3-composer-title">
            <header><h2 id="phase3-composer-title">New note</h2><button type="button" onClick={() => { setComposerOpen(false); setAiOpen(false); }} aria-label="Close"><X size={20} /></button></header>
            <form onSubmit={saveGeneralNote}>
              <label htmlFor="phase3-general-title">Title</label>
              <input id="phase3-general-title" value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
              <label htmlFor="phase3-general-content">Note</label>
              <textarea id="phase3-general-content" required rows={8} value={draft.content} onChange={(event) => setDraft((current) => ({ ...current, content: event.target.value }))} />
              {redesignFlags.progress_ai_v2 && (
                <button className="phase3-ai-entry" type="button" aria-expanded={aiOpen} onClick={() => setAiOpen((open) => !open)}>
                  <Sparkles size={17} /> {aiOpen ? 'Hide AI assist' : 'Improve draft with AI'}
                </button>
              )}
              {aiOpen && redesignFlags.progress_ai_v2 && (
                <NoteAiAssist
                  noteText={draft.content}
                  onClose={() => setAiOpen(false)}
                  onUseDraft={(content) => { setDraft((current) => ({ ...current, content })); setAiOpen(false); }}
                />
              )}
              <button className="phase3-hub-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save note'}</button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};

export default NotesPage2026;
