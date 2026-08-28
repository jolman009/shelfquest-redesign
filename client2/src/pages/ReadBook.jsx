// src/pages/ReadBook.jsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useReadingSession } from "../contexts/ReadingSessionContext";
import { useSnackbar } from "../components/Material3";
import { useGamification } from "../contexts/GamificationContext";
import ReadestReader from "../components/ReadestReader";
import ThemeToggle from "../components/ThemeToggle";
import NotesSidebar from "../components/NotesSidebar";
import BottomSheetNotes from "../components/BottomSheetNotes";
import ReaderNotesWorkspace from "../components/ReaderNotesWorkspace";
import TTSControls from "../components/TTSControls";
import MD3Fab from "../components/Material3/MD3Fab";
import useTTS from "../hooks/useTTS";
import { extractPdfPageText } from "../utils/textExtractor";
import API from "../config/api";
import analyticsService from "../services/analytics";
import { trackReaderContentVisible } from "../services/readingJourney";
import useRedesignFlags from "../hooks/useRedesignFlags";
import { getInitialReaderPosition, normalizeReaderLocation, persistReaderPosition } from "../utils/readerWorkspace";
import { ArrowLeft, NotebookPen } from "lucide-react";
import "../styles/reader-redesign.css";

const ReadBook = () => {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();              // <-- for deep-link ?cfi=...

  // Get auth context (including token for file fetching)
  const { user, loading: authLoading, isAuthenticated, token } = useAuth();
  const { activeSession, hasActiveSession, stopReadingSession, startReadingSession } = useReadingSession();
  const { showSnackbar } = useSnackbar();
  const { trackAction } = useGamification();
  const redesignFlags = useRedesignFlags();
  const readerNotesV2 = redesignFlags.reader_notes_v2;
  const progressAiV2 = redesignFlags.progress_ai_v2;
  const [stopping, setStopping] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [book, setBook] = useState(null);
  const [currentPage, setCurrentPage] = useState(null);  // (PDF-only; iframe can't update)
  const [currentLocator, setCurrentLocator] = useState(null); // <-- EPUB location { cfi, percent? }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); // Notes sidebar state
  const [isMobile, setIsMobile] = useState(false); // Mobile detection for bottom sheet
  const [prefillContent, setPrefillContent] = useState(''); // Pre-fill notes from text selection
  const [prefillContentKey, setPrefillContentKey] = useState(0);
  const [pdfDocRef, setPdfDocRef] = useState(null); // PDF.js document for text extraction
  const [ttsContext, setTtsContext] = useState(null); // { pdfDocument, numPages } for TTS auto-advance
  const visibleBookRef = useRef(null);
  const ttsRef = useRef(null);
  const notesTriggerRef = useRef(null);
  const epubTextExtractorRef = useRef(null);
  const handleEpubTextExtractorReady = useCallback((extractor) => {
    epubTextExtractorRef.current = extractor;
  }, []);

  // ===== MOBILE DETECTION =====
  useEffect(() => {
    const updateMobileState = () => {
      setIsMobile(window.innerWidth < 1080);
    };

    updateMobileState();
    window.addEventListener('resize', updateMobileState);
    return () => window.removeEventListener('resize', updateMobileState);
  }, []);

  // --- fetch book (cancellable) ---
  const fetchBook = useCallback(async () => {
    if (!bookId) {
      setError("No book ID provided");
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);

      const controller = new AbortController();
      const res = await API.get(`/books/${bookId}`, {
        signal: controller.signal,
        timeout: 30000,
      });

      const bookData = res.data || null;

      // Client-side fallback: ensure format is set
      if (bookData && !bookData.format) {
        if (bookData.file_type?.includes('pdf')) {
          bookData.format = 'pdf';
        } else if (bookData.file_type?.includes('epub') || bookData.filename?.toLowerCase().endsWith('.epub')) {
          bookData.format = 'epub';
        } else if (bookData.filename) {
          const ext = bookData.filename.split('.').pop()?.toLowerCase();
          bookData.format = ext === 'pdf' ? 'pdf' : ext === 'epub' ? 'epub' : 'pdf';
        } else {
          bookData.format = 'pdf';
        }
      }

      // Validate file_url exists
      if (!bookData?.file_url) {
        console.error('❌ Book has no file_url!', bookData);
        setError('Book file is missing');
        setLoading(false);
        return;
      }

      setBook(bookData);
      setError(null);
    } catch (err) {
      if (err?.name !== "CanceledError" && err?.message !== "canceled") {
        setError(err?.response?.data?.error || "Failed to load book");
      }
    } finally {
      setLoading(false);
    }
  }, [bookId]);

  useEffect(() => {
    // Wait for auth to finish loading
    if (authLoading) {
      return;
    }

    // Auth gate - only after loading is complete
    if (!isAuthenticated || !user) {
      navigate("/login");
      return;
    }

    fetchBook().catch(err => {
      console.error('❌ fetchBook failed in useEffect:', err);
      setError(err.message);
      setLoading(false);
    });
  }, [authLoading, isAuthenticated, user, navigate, fetchBook]);

  const handleReaderContentReady = useCallback(() => {
    if (!book?.id || visibleBookRef.current === book.id) return;
    visibleBookRef.current = book.id;
    trackReaderContentVisible({ bookFormat: book.format || 'unknown' });
  }, [book]);

  // Track elapsed time for the top-bar Stop button badge (complements the floating timer)
  useEffect(() => {
    if (!activeSession) {
      setElapsedSec(0);
      return;
    }
    const compute = () => {
      const start = new Date(activeSession.startTime);
      const now = new Date();
      const current = Math.floor((now - start) / 1000);
      const total = (activeSession.accumulatedTime || 0) + (activeSession.isPaused ? 0 : current);
      setElapsedSec(Math.max(0, total));
    };
    compute();
    const id = setInterval(compute, 1000);
    return () => clearInterval(id);
  }, [activeSession]);

  // Fallback: if PDF viewer (iframe) doesn't emit page, default to 1 after book loads.
  // Only set for PDFs, not EPUBs (EPUBs use currentLocator instead)
  useEffect(() => {
    if (book && book.format === 'pdf' && currentPage == null) {
      const deepLinkedPage = Number.parseInt(searchParams.get('page'), 10);
      setCurrentPage(Number.isFinite(deepLinkedPage) && deepLinkedPage > 0 ? deepLinkedPage : 1);
    }
  }, [book, currentPage, searchParams]);

  // Memoized callbacks to prevent EPUB/PDF reader re-initialization on every render
  const handleLocationChange = useCallback((loc) => {
    setCurrentLocator(loc);
    persistReaderPosition(bookId, normalizeReaderLocation({ format: 'epub', locator: loc }));
  }, [bookId]);

  const handlePageChange = useCallback((p) => {
    setCurrentPage(p);
    persistReaderPosition(bookId, normalizeReaderLocation({ format: 'pdf', page: p }));
  }, [bookId]);

  const initialPosition = useMemo(() => book ? getInitialReaderPosition({
    bookId,
    format: book.format,
    searchParams,
  }) : null, [book, bookId, searchParams]);

  const persistCurrentPosition = useCallback(() => {
    if (!book) return;
    if (book.format === 'epub' && !currentLocator?.cfi) return;
    persistReaderPosition(bookId, normalizeReaderLocation({
      format: book.format,
      page: currentPage,
      locator: currentLocator,
    }));
  }, [book, bookId, currentLocator, currentPage]);

  const toggleNotes = useCallback(() => {
    persistCurrentPosition();
    setIsSidebarOpen((open) => !open);
    analyticsService.trackEvent(isSidebarOpen ? 'reader_notes_closed' : 'reader_notes_opened', {
      category: 'core_funnel',
      source: 'reader_toolbar',
      book_format: book?.format || 'unknown',
      has_source_link: Boolean(currentPage || currentLocator),
    });
  }, [book?.format, currentLocator, currentPage, isSidebarOpen, persistCurrentPosition]);

  // When user selects text and clicks "Add to Notes", open sidebar with pre-filled content
  const handleTextSelected = useCallback((text) => {
    const quoted = `> ${text.replace(/\n/g, '\n> ')}\n\n`;
    setPrefillContent(quoted);
    setPrefillContentKey((key) => key + 1);
    persistCurrentPosition();
    setIsSidebarOpen(true);
    analyticsService.trackEvent('note_capture_started', {
      category: 'core_funnel',
      source: 'reader',
      capture_method: 'selected_text',
      has_source_link: true
    });
  }, [persistCurrentPosition]);

  // === TTS ===
  const handleTTSPageFinished = useCallback(async () => {
    // Auto-advance: extract next page text and continue speaking
    if (!ttsContext?.pdfDocument) return;
    const nextPageNum = (currentPage || 1) + 1;
    if (nextPageNum > (ttsContext.numPages || Infinity)) {
      return; // End of document
    }
    // Advance the page
    setCurrentPage(nextPageNum);
    handlePageChange(nextPageNum);
    // Extract and speak next page
    const text = await extractPdfPageText(ttsContext.pdfDocument, nextPageNum);
    if (text) {
      // Small delay for page render
      setTimeout(() => ttsRef.current?.speak(text), 300);
    }
  }, [ttsContext, currentPage, handlePageChange]);

  const tts = useTTS({
    onPageFinished: handleTTSPageFinished,
  });

  useEffect(() => {
    ttsRef.current = tts;
  }, [tts]);

  // Gamification: track TTS session after 60 seconds of listening
  useEffect(() => {
    if (tts.listeningSeconds >= 60 && !tts.listeningTrackedRef.current) {
      tts.listeningTrackedRef.current = true;
      trackAction('tts_session', {
        bookId: book?.id,
        listeningSeconds: tts.listeningSeconds,
        timestamp: new Date().toISOString(),
      });
    }
  }, [tts.listeningSeconds, tts.listeningTrackedRef, trackAction, book?.id]);

  // Extract text function for AI summaries (passed to notes sidebar)
  const extractTextForSummary = useCallback(async () => {
    const doc = pdfDocRef || ttsContext?.pdfDocument;
    if (doc) return await extractPdfPageText(doc, currentPage || 1);
    return await epubTextExtractorRef.current?.() || '';
  }, [pdfDocRef, ttsContext, currentPage]);

  const handleTTSRequest = useCallback((request) => {
    if (!request) {
      tts.stop();
      return;
    }
    // Store context for auto-advance and text extraction
    if (request.pdfDocument) {
      setTtsContext({ pdfDocument: request.pdfDocument, numPages: request.numPages });
      setPdfDocRef(request.pdfDocument);
    }
    tts.speak(request.text);
  }, [tts]);

  const handleClose = async () => {
    if (hasActiveSession) {
      const ok = window.confirm('You have an active reading session. Do you want to stop it and leave the reader?');
      if (!ok) return;
      try {
        const result = await stopReadingSession();
        if (result?.success) {
          showSnackbar({ message: `Session saved (${result.duration} min)`, variant: 'success' });
        }
      } catch { /* empty */ }
    }
    navigate("/library");
  };

  // Optional deep-linking to EPUB location: /read/:bookId?cfi=epubcfi(...)
  const initialLocation = initialPosition?.format === 'epub' ? initialPosition.cfi : null;
  const initialPage = initialPosition?.format === 'pdf' ? initialPosition.page : 1;

  return (
    <>
      {/* Loading overlay */}
      {loading && (
        <div className="sq-reader-overlay">
          <div className="sq-reader-overlay-card">
            <div className="sq-reader-spinner" />
            <h3 className="sq-reader-overlay-title">Loading your book…</h3>
            <p className="sq-reader-overlay-meta">Book ID: {bookId}</p>
          </div>
        </div>
      )}

      {/* Error overlay */}
      {!loading && error && (
        <div className="sq-reader-overlay">
          <div className="sq-reader-overlay-card">
            <div className="sq-reader-overlay-medallion is-error">⚠️</div>
            <h3 className="sq-reader-overlay-title">Error Loading Book</h3>
            <p className="sq-reader-overlay-text">{error}</p>
            <p className="sq-reader-overlay-meta">Book ID: {bookId || "Not provided"}</p>
            <div className="sq-reader-overlay-actions">
              <button
                onClick={() => window.location.reload()}
                className="sq-reader-btn sq-reader-btn-primary"
              >
                Try Again
              </button>
              <button
                onClick={handleClose}
                className="sq-reader-btn sq-reader-btn-secondary"
              >
                Back to Library
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Book not found overlay */}
      {!loading && !error && !book && (
        <div className="sq-reader-overlay">
          <div className="sq-reader-overlay-card">
            <div className="sq-reader-overlay-medallion is-warn">📚</div>
            <h3 className="sq-reader-overlay-title">Book Not Found</h3>
            <p className="sq-reader-overlay-text">
              The requested book could not be found in your library.
            </p>
            <p className="sq-reader-overlay-meta">Book ID: {bookId}</p>
            <div className="sq-reader-overlay-actions">
              <button
                onClick={() => navigate("/upload")}
                className="sq-reader-btn sq-reader-btn-primary"
              >
                Upload a Book
              </button>
              <button
                onClick={handleClose}
                className="sq-reader-btn sq-reader-btn-secondary"
              >
                Back to Library
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File missing overlay */}
      {!loading && !error && book && !book.file_url && (
        <div className="sq-reader-overlay">
          <div className="sq-reader-overlay-card">
            <div className="sq-reader-overlay-medallion is-warn">📄</div>
            <h3 className="sq-reader-overlay-title">File Not Available</h3>
            <p className="sq-reader-overlay-text"><strong>{book?.title}</strong></p>
            <p className="sq-reader-overlay-meta">by {book?.author}</p>
            <p className="sq-reader-overlay-text">
              The book file is missing or was not uploaded properly.
            </p>
            <div className="sq-reader-overlay-actions">
              <button
                onClick={() => navigate("/upload")}
                className="sq-reader-btn sq-reader-btn-primary"
              >
                Upload File for This Book
              </button>
              <button
                onClick={handleClose}
                className="sq-reader-btn sq-reader-btn-secondary"
              >
                Back to Library
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success: show reader + floating components */}
      {!loading && !error && book?.file_url && (
        <>
          {/* Reader top bar */}
          <div className={`reader-topbar ${readerNotesV2 ? 'phase3-reader-topbar' : ''}`} role="navigation" aria-label="Reader toolbar">
            <div className="reader-topbar-left">
              <button
                type="button"
                className="reader-topbar-btn"
                onClick={handleClose}
                aria-label="Back to Library"
              >
                {readerNotesV2 ? <ArrowLeft size={20} aria-hidden="true" /> : <span className="reader-topbar-back">←</span>}
                <span className="reader-topbar-text">Library</span>
              </button>
              {readerNotesV2 && (
                <div className="phase3-reader-book-context">
                  <strong>{book.title}</strong>
                  <span>{book.author || 'Unknown author'}</span>
                </div>
              )}
            </div>

            {/* Format adapters inject consolidated page/progress/audio/appearance controls here. */}
            <div id={readerNotesV2 ? 'reader-controls-portal' : 'pdf-controls-portal'} className="reader-topbar-center" />

            <div className="reader-topbar-right" style={{ gap: 8, display: 'flex', alignItems: 'center' }}>
              {/* Resume when session exists but is paused */}
              {hasActiveSession && activeSession?.isPaused && (
                <button
                  type="button"
                  className="reader-topbar-btn"
                  onClick={async () => {
                    try { await startReadingSession(activeSession.book); } catch { /* empty */ }
                  }}
                  aria-label="Resume session"
                >
                  <span className="reader-topbar-text">Resume</span>
                </button>
              )}

              {hasActiveSession && !activeSession?.isPaused && (
                <button
                  type="button"
                  className="reader-topbar-btn"
                  disabled={stopping}
                  aria-disabled={stopping}
                  onClick={async () => {
                    if (stopping) return;
                    setStopping(true);
                    try {
                      const result = await stopReadingSession();
                      if (result?.success) {
                        showSnackbar({ message: `Session saved (${result.duration} min)`, variant: 'success' });
                      }
                    // eslint-disable-next-line no-unused-vars
                    } catch (e) {
                      showSnackbar({ message: 'Failed to stop session', variant: 'error' });
                    } finally {
                      setStopping(false);
                    }
                  }}
                  aria-label="Stop session"
                >
                  <span className="reader-topbar-text">{stopping ? 'Stopping…' : 'Stop Session'}</span>
                  <span className="reader-topbar-badge" aria-label="elapsed minutes">
                    {Math.floor(elapsedSec / 60)}m
                  </span>
                </button>
              )}
              {readerNotesV2 && (
                <button
                  ref={notesTriggerRef}
                  type="button"
                  className={`reader-topbar-btn phase3-notes-toggle ${isSidebarOpen ? 'is-active' : ''}`}
                  onClick={toggleNotes}
                  aria-label="Notes"
                  aria-expanded={isSidebarOpen}
                  aria-controls="phase3-reader-notes"
                >
                  <NotebookPen size={19} aria-hidden="true" />
                  <span className="reader-topbar-text">Notes</span>
                </button>
              )}
              <ThemeToggle ariaLabel="Toggle light/dark mode" />
            </div>
          </div>

          <ReadestReader
            book={book}
            token={token}
            onClose={handleClose}
            onLocationChange={handleLocationChange}  // EPUB - memoized to prevent re-init
            initialLocation={initialLocation}
            onPageChange={handlePageChange}          // PDF - memoized to prevent re-init
            initialPage={initialPage}
            onTextSelected={handleTextSelected}
            onTTSRequest={handleTTSRequest}
            ttsPlaying={tts.isPlaying}
            onPdfDocumentLoad={setPdfDocRef}
            onEpubTextExtractorReady={handleEpubTextExtractorReady}
            onContentReady={handleReaderContentReady}
          />

          {readerNotesV2 ? (
            <ReaderNotesWorkspace
              isOpen={isSidebarOpen}
              onClose={() => { persistCurrentPosition(); setIsSidebarOpen(false); }}
              book={book}
              currentPage={currentPage}
              currentLocator={currentLocator}
              initialContent={prefillContent}
              initialContentKey={prefillContentKey}
              triggerRef={notesTriggerRef}
              extractText={extractTextForSummary}
              aiEnabled={progressAiV2}
              guideEnabled={redesignFlags.quest_guide_v1}
            />
          ) : isMobile ? (
            <BottomSheetNotes
              isOpen={isSidebarOpen}
              onClose={() => setIsSidebarOpen(false)}
              title={`Note — ${book.title}`}
              book={book}
              currentPage={currentPage}
              currentLocator={currentLocator}
              initialContent={prefillContent}
              extractText={extractTextForSummary}
            />
          ) : (
            <NotesSidebar
              isOpen={isSidebarOpen}
              onClose={() => setIsSidebarOpen(false)}
              title={`Note — ${book.title}`}
              book={book}
              currentPage={currentPage}
              currentLocator={currentLocator}
              initialContent={prefillContent}
              extractText={extractTextForSummary}
            />
          )}

          {!readerNotesV2 && (
            <MD3Fab
              icon={isSidebarOpen ? '✕' : '📝'}
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              ariaLabel={isSidebarOpen ? "Close notes" : "Open notes"}
              variant="primary"
            />
          )}

          {/* TTS floating controls */}
          <TTSControls
            isPlaying={tts.isPlaying}
            isPaused={tts.isPaused}
            rate={tts.rate}
            voice={tts.voice}
            voices={tts.voices}
            autoAdvance={tts.autoAdvance}
            onPlay={() => {}} // Play is handled via reader TTS button
            onPause={tts.pause}
            onResume={tts.resume}
            onStop={tts.stop}
            onSetRate={tts.setRate}
            onSetVoice={tts.setVoice}
            onSetAutoAdvance={tts.setAutoAdvance}
          />

          {/* Timer handled globally by ReadingSessionTimer in App.jsx */}
        </>
      )}
    </>
  );
};

export default ReadBook;
