import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, CloudOff, Compass, LoaderCircle, Maximize2, Minimize2, NotebookPen, Save, Sparkles, Tags, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import useNotesEditor from '../hooks/useNotesEditor';
import { describeReaderLocation } from '../utils/readerWorkspace';
import SummaryPanel from './SummaryPanel';

const SNAP_STATES = Object.freeze({ PEEK: 'peek', HALF: 'half', FULL: 'full' });

const statusIcon = {
  idle: CloudOff,
  saving: LoaderCircle,
  'saved-local': CloudOff,
  syncing: LoaderCircle,
  synced: Check,
  failed: CloudOff,
};

const ReaderNotesWorkspace = ({
  isOpen,
  onClose,
  book,
  currentPage,
  currentLocator,
  initialContent,
  initialContentKey,
  triggerRef,
  extractText,
  aiEnabled = false,
  guideEnabled = false,
}) => {
  const navigate = useNavigate();
  const [snapState, setSnapState] = useState(SNAP_STATES.HALF);
  const [activePanel, setActivePanel] = useState('note');
  const panelRef = useRef(null);
  const textareaRef = useRef(null);
  const location = book?.format === 'pdf'
    ? { format: 'pdf', page: currentPage || 1 }
    : { format: 'epub', ...currentLocator };

  const editor = useNotesEditor({
    book,
    title: book ? `Note — ${book.title}` : 'Reading note',
    initialContent,
    initialContentKey,
    currentPage,
    currentLocator,
    onSaveSuccess: () => setSnapState(SNAP_STATES.PEEK),
  });
  const StatusIcon = statusIcon[editor.saveState] || CloudOff;

  useEffect(() => {
    if (!isOpen) return undefined;
    textareaRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        triggerRef?.current?.focus({ preventScroll: true });
        return;
      }

      if (event.key !== 'Tab' || !window.matchMedia('(max-width: 1079px)').matches) return;
      const focusable = panelRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href]'
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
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
  }, [isOpen, onClose, triggerRef]);

  const closeWorkspace = () => {
    onClose();
    window.requestAnimationFrame(() => triggerRef?.current?.focus({ preventScroll: true }));
  };

  const cycleUp = () => setSnapState((state) => state === SNAP_STATES.PEEK ? SNAP_STATES.HALF : SNAP_STATES.FULL);
  const cycleDown = () => setSnapState((state) => state === SNAP_STATES.FULL ? SNAP_STATES.HALF : SNAP_STATES.PEEK);

  const openGuide = async () => {
    const text = initialContent?.trim() || await extractText?.();
    navigate(`/guide?mode=reflect&book=${encodeURIComponent(book?.id || '')}`, {
      state: {
        guideContext: {
          bookId: book?.id || null,
          text: String(text || '').slice(0, 6000),
          locator: describeReaderLocation(location),
        },
      },
    });
  };

  return (
    <aside
      id="phase3-reader-notes"
      ref={panelRef}
      className={`phase3-notes-workspace is-${snapState} ${isOpen ? 'is-open' : ''}`}
      aria-label="Reading notes"
      aria-hidden={!isOpen}
      inert={isOpen ? undefined : ''}
      data-testid="reader-notes-workspace"
    >
      <header className="phase3-notes-header">
        <div className="phase3-notes-heading">
          <NotebookPen size={19} aria-hidden="true" />
          <div>
            <h2>Reading note</h2>
            <p>{book?.title || 'Current book'}</p>
          </div>
        </div>
        <div className="phase3-sheet-controls" aria-label="Note sheet size">
          <button type="button" onClick={cycleDown} disabled={snapState === SNAP_STATES.PEEK} aria-label="Reduce note sheet">
            {snapState === SNAP_STATES.FULL ? <Minimize2 size={18} /> : <ChevronDown size={18} />}
          </button>
          <button type="button" onClick={cycleUp} disabled={snapState === SNAP_STATES.FULL} aria-label="Expand note sheet">
            {snapState === SNAP_STATES.PEEK ? <ChevronUp size={18} /> : <Maximize2 size={18} />}
          </button>
          <button type="button" onClick={closeWorkspace} aria-label="Close notes">
            <X size={20} />
          </button>
        </div>
      </header>

      <div className="phase3-source-context" aria-label="Automatically linked source">
        <span>{describeReaderLocation(location)}</span>
        {guideEnabled ? (
          <button type="button" className="phase3-guide-link" onClick={openGuide}><Compass size={15} /> Open in Guide</button>
        ) : <span>Linked automatically</span>}
      </div>

      {aiEnabled && (
        <div className="phase3-workspace-tabs" role="tablist" aria-label="Note workspace">
          <button type="button" role="tab" aria-selected={activePanel === 'note'} className={activePanel === 'note' ? 'is-active' : ''} onClick={() => setActivePanel('note')}><NotebookPen size={16} /> Note</button>
          <button type="button" role="tab" aria-selected={activePanel === 'ai'} className={activePanel === 'ai' ? 'is-active' : ''} onClick={() => setActivePanel('ai')}><Sparkles size={16} /> AI summary</button>
        </div>
      )}

      {activePanel === 'note' ? <form className="phase3-note-form" onSubmit={(event) => { event.preventDefault(); editor.handleSave(); }}>
        <label htmlFor="phase3-note-content">Note</label>
        <textarea
          ref={textareaRef}
          id="phase3-note-content"
          value={editor.content}
          onChange={(event) => editor.setContent(event.target.value)}
          placeholder="Capture the thought while the passage is fresh…"
          rows={8}
        />

        <label htmlFor="phase3-note-tags"><Tags size={15} aria-hidden="true" /> Tags</label>
        <input
          id="phase3-note-tags"
          value={editor.tagInput}
          onChange={(event) => editor.setTagInput(event.target.value)}
          placeholder="theme, character, revisit"
        />

        <div className="phase3-template-row" aria-label="Note templates">
          {editor.templates.slice(0, 4).map((template) => (
            <button type="button" key={template.id} onClick={() => editor.insertTemplate(template)}>
              {template.label}
            </button>
          ))}
        </div>

        <footer className="phase3-note-actions">
          <div className={`phase3-sync-status is-${editor.saveState}`} role="status" aria-live="polite">
            <StatusIcon size={16} className={['saving', 'syncing'].includes(editor.saveState) ? 'is-spinning' : ''} aria-hidden="true" />
            <span>{editor.saveLabel}</span>
          </div>
          <button className="phase3-save-button" type="submit" disabled={editor.isSaving || !editor.content.trim()}>
            <Save size={18} aria-hidden="true" />
            {editor.isSaving ? 'Saving…' : 'Save note'}
          </button>
        </footer>
      </form> : (
        <div className="phase3-ai-panel">
          <SummaryPanel
            book={book}
            currentPage={currentPage}
            currentLocator={currentLocator}
            extractText={extractText}
            onSaveAsNote={(content, tags) => {
              editor.setContent(content);
              editor.setTagInput(tags.join(', '));
              setActivePanel('note');
            }}
          />
        </div>
      )}
    </aside>
  );
};

export default ReaderNotesWorkspace;
