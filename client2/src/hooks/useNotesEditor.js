// src/hooks/useNotesEditor.js
// Shared hook for notes editing functionality
// Used by NotesSidebar and BottomSheetNotes

import { useState, useEffect, useRef, useCallback } from 'react';
import API from '../config/api';
import { useSnackbar } from '../components/Material3';
import { useReadingSession } from '../contexts/ReadingSessionContext';
import { useGamification } from '../contexts/GamificationContext';
import analyticsService from '../services/analytics';
import { NOTE_SAVE_LABELS, NOTE_SAVE_STATES, NOTE_SYNC_EVENT } from '../utils/noteSyncState';

export { NOTE_SAVE_LABELS, NOTE_SAVE_STATES, NOTE_SYNC_EVENT } from '../utils/noteSyncState';

// ===== NOTE TEMPLATES =====
export const NOTE_TEMPLATES = [
  {
    id: 'quote',
    label: 'Quote',
    icon: '💬',
    description: 'Save a memorable quote or passage from the book',
    template: '> "[Your quote here]"\n\n— Author/Character',
  },
  {
    id: 'question',
    label: 'Question',
    icon: '❓',
    description: 'Record a question that arose while reading',
    template: '**Question:** \n\n**Answer:** ',
  },
  {
    id: 'summary',
    label: 'Summary',
    icon: '📌',
    description: 'Summarize key points from a chapter or section',
    template: '### Summary\n\n**Key Points:**\n- Point 1\n- Point 2\n- Point 3',
  },
  {
    id: 'insight',
    label: 'Insight',
    icon: '💡',
    description: 'Capture a personal insight or realization',
    template: '**Insight:** \n\n**Why it matters:** ',
  },
  {
    id: 'analysis',
    label: 'Analysis',
    icon: '🔍',
    description: 'Analyze themes, evidence, and interpretations',
    template: '**Analysis:**\n\n**Theme:** \n\n**Evidence:** \n\n**Interpretation:** ',
  },
];

/**
 * useNotesEditor - Shared hook for note-taking functionality
 *
 * Provides:
 * - Content and tag state management
 * - Voice-to-text recording
 * - Template insertion
 * - Save logic with offline fallback
 * - Gamification tracking
 *
 * @param {Object} options
 * @param {Object} options.book - Book object (optional)
 * @param {string} options.title - Note title
 * @param {string} options.initialContent - Initial content
 * @param {number} options.currentPage - Current page number (PDF)
 * @param {Object} options.currentLocator - Current locator (EPUB)
 * @param {Function} options.onSaveSuccess - Callback after successful save
 */
export const useNotesEditor = ({
  book = null,
  title = '',
  initialContent = '',
  initialContentKey = null,
  currentPage = null,
  currentLocator = null,
  onSaveSuccess = null,
} = {}) => {
  // ===== CONTEXTS =====
  const { activeSession } = useReadingSession();
  const { showSnackbar } = useSnackbar();
  const { trackAction } = useGamification();

  // ===== STATE =====
  const [content, setContent] = useState(initialContent);
  const [tagInput, setTagInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [isRichTextMode, setIsRichTextMode] = useState(false);
  const [saveState, setSaveState] = useState(NOTE_SAVE_STATES.IDLE);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const captureStartedAtRef = useRef(null);
  const lastInitialContentRef = useRef('');

  // When initialContent changes (e.g., text selection → Add to Notes), update the editor
  useEffect(() => {
    const contentIdentity = initialContentKey ?? initialContent;
    if (initialContent && contentIdentity !== lastInitialContentRef.current) {
      lastInitialContentRef.current = contentIdentity;
      setContent(prev => prev ? prev + '\n\n' + initialContent : initialContent);
      captureStartedAtRef.current = performance.now();
    }
  }, [initialContent, initialContentKey]);

  // Get book_id from either the passed book prop or activeSession
  const bookId = book?.id || activeSession?.book?.id || null;

  const draftKey = bookId ? `shelfquest_note_draft_v2:${bookId}` : 'shelfquest_note_draft_v2:general';

  useEffect(() => {
    if (initialContent || content) return;
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) || 'null');
      if (draft?.content) {
        setContent(draft.content);
        setTagInput(draft.tagInput || '');
        setSaveState(NOTE_SAVE_STATES.SAVED_LOCAL);
        setLastSavedAt(draft.savedAt || null);
      }
    } catch { /* Ignore malformed local drafts. */ }
  // Only restore when the note context changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  useEffect(() => {
    if (!content.trim()) return undefined;
    const timer = window.setTimeout(() => {
      try {
        const savedAt = new Date().toISOString();
        localStorage.setItem(draftKey, JSON.stringify({ content, tagInput, savedAt }));
        if (saveState === NOTE_SAVE_STATES.IDLE) setSaveState(NOTE_SAVE_STATES.SAVED_LOCAL);
        setLastSavedAt(savedAt);
      } catch { /* Server save remains available when storage is unavailable. */ }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [content, draftKey, saveState, tagInput]);

  useEffect(() => {
    const handleSyncState = (event) => {
      if (!event.detail?.bookId || event.detail.bookId === bookId) {
        setSaveState(event.detail?.state || NOTE_SAVE_STATES.IDLE);
      }
    };
    window.addEventListener(NOTE_SYNC_EVENT, handleSyncState);
    return () => window.removeEventListener(NOTE_SYNC_EVENT, handleSyncState);
  }, [bookId]);

  const beginCapture = useCallback((method = 'manual') => {
    if (captureStartedAtRef.current == null) {
      captureStartedAtRef.current = performance.now();
      analyticsService.trackEvent('note_capture_started', {
        category: 'core_funnel',
        source: 'reader_notes',
        capture_method: method,
        has_source_link: Boolean(bookId && (currentPage || currentLocator)),
      });
    }
  }, [bookId, currentLocator, currentPage]);

  const updateContent = useCallback((valueOrUpdater) => {
    beginCapture(initialContent ? 'selected_text' : 'manual');
    setSaveState(NOTE_SAVE_STATES.SAVED_LOCAL);
    setContent(valueOrUpdater);
  }, [beginCapture, initialContent]);

  const updateContentRef = useRef(updateContent);
  updateContentRef.current = updateContent;

  const recognitionRef = useRef(null);

  // ===== VOICE RECOGNITION SETUP =====
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event) => {
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript + ' ';
          }
        }

        if (finalTranscript) {
          updateContentRef.current((prev) => prev + finalTranscript);
        }
      };

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsRecording(false);
        showSnackbar({
          message: `Voice input error: ${event.error}`,
          variant: 'error'
        });
      };

      recognitionRef.current.onend = () => {
        setIsRecording(false);
      };
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [showSnackbar]);

  // ===== VOICE RECORDING TOGGLE =====
  const toggleVoiceRecording = useCallback(() => {
    if (!recognitionRef.current) {
      showSnackbar({
        message: 'Voice input not supported in this browser',
        variant: 'error'
      });
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    } else {
      recognitionRef.current.start();
      setIsRecording(true);
      showSnackbar({
        message: '🎤 Listening... Speak now',
        variant: 'info'
      });
    }
  }, [isRecording, showSnackbar]);

  // ===== TEMPLATE INSERTION =====
  const insertTemplate = useCallback((template) => {
    beginCapture('template');
    updateContent((prev) => {
      if (!prev.trim()) {
        return template.template;
      }
      return prev + '\n\n---\n\n' + template.template;
    });
    setShowTemplates(false);
    showSnackbar({
      message: `📝 ${template.label} template inserted`,
      variant: 'success'
    });
  }, [beginCapture, showSnackbar, updateContent]);

  // ===== SAVE LOGIC =====
  const handleSave = useCallback(async () => {
    try {
      if (!content.trim()) {
        showSnackbar({ message: 'Cannot save empty note', variant: 'warning' });
        return false;
      }

      if (isSaving) {
        return false;
      }

      setIsSaving(true);
      setSaveState(NOTE_SAVE_STATES.SYNCING);
      beginCapture(initialContent ? 'selected_text' : 'manual');

      // Determine location prefix and metadata based on file type
      let locationMetadata = {};
      let tags = [];

      if (currentPage) {
        locationMetadata.page_number = currentPage;
        tags.push(`page:${currentPage}`);
      } else if (currentLocator) {
        locationMetadata.epub_location = {
          cfi: currentLocator.cfi || currentLocator,
          percent: Number.isFinite(currentLocator.percent) ? currentLocator.percent : null,
        };
        tags.push('source:epub');
      }

      const userTags = tagInput
        .split(',')
        .map(t => t.trim())
        .filter(Boolean);
      const allTags = Array.from(new Set([...tags, ...userTags]));

      const noteData = {
        title: title || content.substring(0, 30),
        content: content.trim(),
        book_id: bookId,
        ...locationMetadata,
        tags: allTags
      };

      try {
        const response = await API.post('/notes', noteData, {
          timeout: 10000
        });

        const serverGamification = response.data?.gamification;
        const durationMs = captureStartedAtRef.current == null
          ? null
          : Math.max(0, Math.round(performance.now() - captureStartedAtRef.current));
        analyticsService.trackEvent('note_synced', {
          category: 'core_funnel',
          source: 'reader_notes',
          sync_state: 'synced',
          has_source_link: Boolean(bookId && (currentPage || currentLocator)),
          duration_ms: durationMs,
        });

        // Track gamification action (+15 points)
        if (trackAction) {
          try {
            await trackAction('note_created', {
              book_id: bookId,
              note_id: response.data.id,
              page: currentPage,
              timestamp: new Date().toISOString()
            }, { serverSnapshot: serverGamification });
          } catch (trackError) {
            console.warn('Failed to track gamification:', trackError);
          }
        }

        const snackbarMessage = serverGamification?.totalPoints != null
          ? `Note saved successfully! ⭐ Total points: ${serverGamification.totalPoints}`
          : 'Note saved successfully! ✓';

        showSnackbar({ message: snackbarMessage, variant: 'success' });

        // Clear fields on success
        setContent('');
        setTagInput('');
        localStorage.removeItem(draftKey);
        setSaveState(NOTE_SAVE_STATES.SYNCED);
        setLastSavedAt(new Date().toISOString());
        captureStartedAtRef.current = null;
        setIsSaving(false);

        // Call success callback if provided
        if (onSaveSuccess) {
          onSaveSuccess(response.data);
        }

        return true;
      } catch (error) {
        console.error('Failed to save note:', error);

        // Graceful degradation: Save locally if backend fails
        const isAuthError = error.response?.status === 401 || error.response?.status === 403;
        const isNetworkError = !error.response || error.code === 'ECONNABORTED';

        if (isAuthError || isNetworkError) {
          try {
            const localNotes = JSON.parse(localStorage.getItem('pendingNotes') || '[]');
            localNotes.push({
              ...noteData,
              timestamp: new Date().toISOString(),
              status: isAuthError ? 'pending_auth' : 'pending_network'
            });
            localStorage.setItem('pendingNotes', JSON.stringify(localNotes));
            analyticsService.trackEvent('note_saved_local', {
              category: 'core_funnel',
              source: 'reader_notes',
              save_target: 'local_queue',
              sync_state: isAuthError ? 'pending_auth' : 'pending_network',
              has_source_link: Boolean(bookId && (currentPage || currentLocator))
            });

            showSnackbar({
              message: isAuthError
                ? '⚠️ Session expired. Note saved locally - will sync after login ✓'
                : '⚠️ Network error. Note saved locally - will sync when online ✓',
              variant: 'warning'
            });

            setContent('');
            setTagInput('');
            localStorage.removeItem(draftKey);
            setSaveState(NOTE_SAVE_STATES.SAVED_LOCAL);
            setLastSavedAt(new Date().toISOString());
            captureStartedAtRef.current = null;
          } catch {
            analyticsService.trackEvent('note_save_failed', {
              category: 'core_funnel',
              source: 'reader_notes',
              error_code: 'local_queue_failed'
            });
            showSnackbar({
              message: '⚠️ Failed to save. Please copy your note before closing',
              variant: 'error'
            });
            setSaveState(NOTE_SAVE_STATES.FAILED);
          }
        } else {
          analyticsService.trackEvent('note_save_failed', {
            category: 'core_funnel',
            source: 'reader_notes',
            error_code: `http_${error.response?.status || 'unknown'}`
          });
          showSnackbar({
            message: `Failed to save note: ${error.response?.data?.error || error.message}`,
            variant: 'error'
          });
          setSaveState(NOTE_SAVE_STATES.FAILED);
        }

        setIsSaving(false);
        return false;
      }
    } catch (outerError) {
      console.error('Critical error in handleSave:', outerError);
      analyticsService.trackEvent('note_save_failed', {
        category: 'core_funnel',
        source: 'reader_notes',
        error_code: 'unexpected_client_error'
      });
      showSnackbar({
        message: '❌ An unexpected error occurred. Please try again.',
        variant: 'error'
      });
      setSaveState(NOTE_SAVE_STATES.FAILED);
      setIsSaving(false);
      return false;
    }
  }, [beginCapture, bookId, content, currentLocator, currentPage, draftKey, initialContent, isSaving, onSaveSuccess, showSnackbar, tagInput, title, trackAction]);

  // ===== CLEAR LOGIC =====
  const handleClear = useCallback(() => {
    if (window.confirm('Are you sure you want to clear this note?')) {
      setContent('');
      setTagInput('');
      localStorage.removeItem(draftKey);
      setSaveState(NOTE_SAVE_STATES.IDLE);
    }
  }, [draftKey]);

  // ===== TOGGLE TEMPLATES =====
  const toggleTemplates = useCallback(() => {
    setShowTemplates(prev => !prev);
  }, []);

  // ===== TOGGLE RICH TEXT MODE =====
  const toggleRichTextMode = useCallback(() => {
    setIsRichTextMode(prev => !prev);
  }, []);

  // ===== CHECK IF VOICE SUPPORTED =====
  const isVoiceSupported = Boolean(recognitionRef.current);

  return {
    // State
    content,
    setContent: updateContent,
    tagInput,
    setTagInput,
    isSaving,
    isRecording,
    showTemplates,
    isRichTextMode,
    bookId,
    saveState,
    saveLabel: NOTE_SAVE_LABELS[saveState],
    lastSavedAt,

    // Actions
    handleSave,
    handleClear,
    toggleVoiceRecording,
    insertTemplate,
    toggleTemplates,
    toggleRichTextMode,
    beginCapture,

    // Utils
    isVoiceSupported,
    templates: NOTE_TEMPLATES,
  };
};

export default useNotesEditor;
