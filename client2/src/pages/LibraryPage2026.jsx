import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookCheck,
  BookOpenText,
  Filter,
  LibraryBig,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useReadingSession } from '../contexts/ReadingSessionContext';
import API from '../config/api';
import analyticsService from '../services/analytics';
import { trackResumeSelected } from '../services/readingJourney';
import { MD3Button, MD3Menu, MD3MenuDivider, MD3MenuItem, MD3TextField } from '../components/Material3';
import BottomSheet from '../components/BottomSheet';
import BookCard from '../components/ui/BookCard';
import { ErrorState, SkeletonGrid } from '../components/ui/StateKit';
import EnhancedCollectionsPage from './subpages/EnhancedCollectionsPage';
import MD3UploadPage from './MD3UploadPage';
import RecommendationsPage from './RecommendationsPage';

const getBookStatus = (book) => {
  if (book.completed || book.status === 'completed') return 'completed';
  if (book.is_reading || book.status === 'reading' || book.status === 'paused') return 'reading';
  return 'to-read';
};

const getFileType = (book) => {
  const value = `${book.format || ''} ${book.file_type || ''} ${book.filename || ''}`.toLowerCase();
  if (value.includes('epub')) return 'epub';
  if (value.includes('pdf')) return 'pdf';
  return 'other';
};

const getLanguage = (book) => (book.language || 'Unknown').trim() || 'Unknown';

const LibraryPage2026 = () => {
  const navigate = useNavigate();
  const { user, makeAuthenticatedApiCall } = useAuth();
  const { activeSession, startReadingSession, stopReadingSession } = useReadingSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const [books, setBooks] = useState([]);
  const [notesCount, setNotesCount] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [sortBy, setSortBy] = useState('recent');
  const [languages, setLanguages] = useState([]);
  const [fileTypes, setFileTypes] = useState([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuBook, setMenuBook] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const searchTimerRef = useRef(null);

  const panel = searchParams.get('panel');
  const requestedView = searchParams.get('view');
  const view = ['collections', 'recommended'].includes(requestedView) ? requestedView : 'books';

  const loadLibrary = useCallback(async () => {
    try {
      setLoading(true);
      const [booksResponse, notesResponse] = await Promise.all([
        makeAuthenticatedApiCall('/books?limit=200&offset=0'),
        makeAuthenticatedApiCall('/notes').catch(() => []),
      ]);
      const items = booksResponse?.items || [];
      const notes = notesResponse?.notes || notesResponse || [];
      const counts = {};
      if (Array.isArray(notes)) {
        notes.forEach((note) => { counts[note.book_id] = (counts[note.book_id] || 0) + 1; });
      }
      setBooks(items);
      setNotesCount(counts);
      setError(null);
    } catch (loadError) {
      console.error('Failed to load Phase 2 Library:', loadError);
      setError('Your library could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [makeAuthenticatedApiCall]);

  useEffect(() => { loadLibrary(); }, [loadLibrary, user]);

  useEffect(() => {
    const refresh = () => {
      loadLibrary();
      const next = new URLSearchParams(window.location.search);
      next.delete('panel');
      setSearchParams(next, { replace: true });
    };
    window.addEventListener('bookUploaded', refresh);
    window.addEventListener('bookUpdated', loadLibrary);
    return () => {
      window.removeEventListener('bookUploaded', refresh);
      window.removeEventListener('bookUpdated', loadLibrary);
    };
  }, [loadLibrary, setSearchParams]);

  useEffect(() => {
    const nextStatus = searchParams.get('status') || 'all';
    if (nextStatus !== statusFilter) setStatusFilter(nextStatus);
  }, [searchParams, statusFilter]);

  const availableLanguages = useMemo(() => [...new Set(books.map(getLanguage))].sort(), [books]);
  const availableFileTypes = useMemo(() => [...new Set(books.map(getFileType))].sort(), [books]);
  const activeFilterCount = languages.length + fileTypes.length + (statusFilter === 'all' ? 0 : 1);

  const filteredBooks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return books.filter((book) => {
      const statusMatch = statusFilter === 'all' || getBookStatus(book) === statusFilter;
      const languageMatch = languages.length === 0 || languages.includes(getLanguage(book));
      const fileTypeMatch = fileTypes.length === 0 || fileTypes.includes(getFileType(book));
      const searchMatch = !query || `${book.title || ''} ${book.author || ''}`.toLowerCase().includes(query);
      return statusMatch && languageMatch && fileTypeMatch && searchMatch;
    });
  }, [books, fileTypes, languages, search, statusFilter]);

  const sortedBooks = useMemo(() => [...filteredBooks].sort((a, b) => {
    if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
    if (sortBy === 'author') return (a.author || '').localeCompare(b.author || '');
    if (sortBy === 'progress') return (Number(b.progress) || 0) - (Number(a.progress) || 0);
    return new Date(b.last_opened || b.created_at || 0) - new Date(a.last_opened || a.created_at || 0);
  }), [filteredBooks, sortBy]);

  useEffect(() => {
    window.clearTimeout(searchTimerRef.current);
    if (search.trim().length < 2) return undefined;
    searchTimerRef.current = window.setTimeout(() => {
      analyticsService.trackEvent('book_search_used', {
        category: 'core_funnel',
        source: 'library_toolbar',
        query_length: search.trim().length,
        result_count: filteredBooks.length,
      });
    }, 500);
    return () => window.clearTimeout(searchTimerRef.current);
  }, [filteredBooks.length, search]);

  const setView = (nextView) => {
    const next = new URLSearchParams(searchParams);
    next.delete('panel');
    if (nextView === 'books') next.delete('view');
    else next.set('view', nextView);
    setSearchParams(next);
  };

  const openUpload = () => {
    const next = new URLSearchParams(searchParams);
    next.set('panel', 'upload');
    setSearchParams(next);
    analyticsService.trackEvent('navigation_selected', {
      category: 'core_funnel', source: 'library_primary_action', destination: 'library', route_template: '/library?panel=upload',
    });
  };

  const closeUpload = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('panel');
    setSearchParams(next);
  };

  const applyStatus = (status) => {
    setStatusFilter(status);
    const next = new URLSearchParams(searchParams);
    if (status === 'all') next.delete('status');
    else next.set('status', status);
    setSearchParams(next, { replace: true });
    analyticsService.trackEvent('book_filter_applied', {
      category: 'core_funnel', source: 'library_toolbar', filter_type: status, active_filter_count: languages.length + fileTypes.length + (status === 'all' ? 0 : 1),
    });
  };

  const toggleFilter = (type, value) => {
    const setter = type === 'language' ? setLanguages : setFileTypes;
    setter((current) => {
      const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
      analyticsService.trackEvent('book_filter_applied', {
        category: 'core_funnel', source: 'library_filter_sheet', filter_type: type, active_filter_count: next.length + (statusFilter === 'all' ? 0 : 1),
      });
      return next;
    });
  };

  const clearFilters = () => {
    setSearch('');
    setLanguages([]);
    setFileTypes([]);
    applyStatus('all');
  };

  const openBook = (book, source = 'library_grid') => {
    const isResume = Boolean(book.is_reading || Number(book.progress) > 0 || String(activeSession?.book?.id) === String(book.id));
    analyticsService.trackEvent('book_open_selected', {
      category: 'core_funnel', source, book_format: book.format || 'unknown', result_count: sortedBooks.length,
    });
    if (isResume) {
      trackResumeSelected({ source, bookFormat: book.format || 'unknown', hasActiveBook: Boolean(activeSession?.book?.id) });
    }
    navigate(`/reading/${book.id}`);
  };

  const updateBook = async (book, changes) => {
    await API.patch(`/books/${book.id}`, changes);
    setBooks((current) => current.map((item) => (item.id === book.id ? { ...item, ...changes } : item)));
    setMenuBook(null);
    setMenuAnchor(null);
  };

  const beginReading = async (book) => {
    await startReadingSession(book);
    trackResumeSelected({ source: 'library_book_menu', bookFormat: book.format || 'unknown', hasActiveBook: true });
    navigate(`/reading/${book.id}`);
    setMenuBook(null);
    setMenuAnchor(null);
  };

  const markCompleted = async (book) => {
    if (String(activeSession?.book?.id) === String(book.id)) await stopReadingSession();
    await updateBook(book, { status: 'completed', is_reading: false, completed: true, progress: 100, completed_at: new Date().toISOString() });
  };

  const renderBooks = () => {
    if (loading) return <SkeletonGrid of="book" count={8} />;
    if (error) return <ErrorState title="Couldn't load your library" body={error} onRetry={loadLibrary} />;

    if (books.length === 0) {
      return (
        <section className="phase2-library-empty" data-testid="empty-library-onboarding" aria-labelledby="empty-library-title">
          <div className="phase2-library-empty__mark"><LibraryBig size={48} /></div>
          <p className="phase2-eyebrow">Your first shelf</p>
          <h2 id="empty-library-title">Add a book. Start where you are.</h2>
          <p>Upload a PDF or EPUB, then ShelfQuest will keep your reading place and notes together.</p>
          <ol>
            <li><span>1</span><strong>Add a book</strong><small>PDF or EPUB</small></li>
            <li><span>2</span><strong>Open the reader</strong><small>Your place is saved</small></li>
            <li><span>3</span><strong>Capture notes</strong><small>Linked to the source</small></li>
          </ol>
          <MD3Button size="large" leadingIcon={<Plus size={20} />} onClick={openUpload}>Add your first book</MD3Button>
        </section>
      );
    }

    if (sortedBooks.length === 0) {
      return (
        <section className="phase2-library-no-results">
          <Search size={36} />
          <h2>No books match</h2>
          <p>Clear the current search and filters to see your full library.</p>
          <MD3Button variant="outlined" leadingIcon={<RotateCcw size={18} />} onClick={clearFilters}>Clear filters</MD3Button>
        </section>
      );
    }

    return (
      <>
        <p className="phase2-library__result-count" aria-live="polite">{sortedBooks.length} {sortedBooks.length === 1 ? 'book' : 'books'}</p>
        <div className="phase2-library-grid">
          {sortedBooks.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              status={getBookStatus(book)}
              notesCount={notesCount[book.id] || 0}
              active={String(activeSession?.book?.id) === String(book.id)}
              onOpen={() => openBook(book)}
              onMenu={(event) => { setMenuBook(book); setMenuAnchor(event.currentTarget); }}
              testId={`book-${book.id}`}
            />
          ))}
        </div>
      </>
    );
  };

  return (
    <div className="phase2-workspace phase2-library" data-testid="phase2-library">
      <header className="phase2-page-heading phase2-library__heading">
        <div>
          <p className="phase2-eyebrow">Your books</p>
          <h1>Library</h1>
          <p>Find a book, pick up where you stopped, or add something new.</p>
        </div>
        <MD3Button leadingIcon={<Plus size={19} />} onClick={openUpload} data-testid="library-add-book">Add book</MD3Button>
      </header>

      <nav className="phase2-library-tabs" aria-label="Library views">
        <MD3Button variant={view === 'books' && !panel ? 'tonal' : 'text'} onClick={() => setView('books')}>Books</MD3Button>
        <MD3Button variant={view === 'collections' && !panel ? 'tonal' : 'text'} onClick={() => setView('collections')}>Collections</MD3Button>
        <MD3Button variant={view === 'recommended' && !panel ? 'tonal' : 'text'} leadingIcon={<Sparkles size={17} />} onClick={() => setView('recommended')}>For you</MD3Button>
      </nav>

      {panel === 'upload' ? (
        <section className="phase2-library-subview" data-testid="library-upload-panel" aria-labelledby="library-upload-title">
          <div className="phase2-section-heading">
            <div><p className="phase2-eyebrow">Library</p><h2 id="library-upload-title">Add a book</h2></div>
            <MD3Button variant="text" onClick={closeUpload}>Back to books</MD3Button>
          </div>
          <MD3UploadPage embedded analyticsSource="library_upload_panel" />
        </section>
      ) : view === 'collections' ? (
        <section className="phase2-library-subview" data-testid="library-collections-view">
          <EnhancedCollectionsPage
            books={books}
            user={user}
            embedded
            className="phase2-embedded-collections"
          />
        </section>
      ) : view === 'recommended' ? (
        <section className="phase2-library-subview" data-testid="library-recommendations-view">
          <RecommendationsPage embedded />
        </section>
      ) : (
        <section className="phase2-library__books" aria-label="Books">
          <div className="phase2-library-toolbar">
            <MD3TextField
              label="Search your library"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              leadingIcon={<Search size={19} aria-hidden="true" />}
              fullWidth
              data-testid="search-input"
            />
            <label className="phase2-library-sort">
              <span>Sort by</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="recent">Recently opened</option>
                <option value="title">Title</option>
                <option value="author">Author</option>
                <option value="progress">Progress</option>
              </select>
            </label>
            <MD3Button variant="outlined" leadingIcon={<Filter size={18} />} onClick={() => setFiltersOpen(true)}>
              Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
            </MD3Button>
          </div>

          <div className="phase2-library-status-filters" role="group" aria-label="Reading status">
            {[
              ['all', 'All'], ['reading', 'Reading'], ['to-read', 'To read'], ['completed', 'Completed'],
            ].map(([key, label]) => (
              <MD3Button key={key} size="small" variant={statusFilter === key ? 'tonal' : 'text'} onClick={() => applyStatus(key)} aria-pressed={statusFilter === key}>
                {label}
              </MD3Button>
            ))}
          </div>

          {renderBooks()}
        </section>
      )}

      <BottomSheet isOpen={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filter books" height="large" className="phase2-filter-sheet">
        <fieldset className="phase2-filter-group">
          <legend>Format</legend>
          {availableFileTypes.map((type) => (
            <label key={type} className="phase2-filter-option">
              <input type="checkbox" checked={fileTypes.includes(type)} onChange={() => toggleFilter('format', type)} />
              <span>{type === 'other' ? 'Other' : type.toUpperCase()}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="phase2-filter-group">
          <legend>Language</legend>
          {availableLanguages.map((language) => (
            <label key={language} className="phase2-filter-option">
              <input type="checkbox" checked={languages.includes(language)} onChange={() => toggleFilter('language', language)} />
              <span>{language}</span>
            </label>
          ))}
        </fieldset>
        <div className="phase2-filter-sheet__actions">
          <MD3Button variant="text" onClick={clearFilters}>Clear all</MD3Button>
          <MD3Button onClick={() => setFiltersOpen(false)}>Show {sortedBooks.length} books</MD3Button>
        </div>
      </BottomSheet>

      <MD3Menu
        open={Boolean(menuBook)}
        onClose={() => { setMenuBook(null); setMenuAnchor(null); }}
        anchorEl={menuAnchor}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        aria-label="Book actions"
      >
        {menuBook && (
          <>
            <MD3MenuItem icon={<BookOpenText size={19} />} onClick={() => openBook(menuBook, 'library_book_menu')}>Open book</MD3MenuItem>
            <MD3MenuItem icon={<BookOpenText size={19} />} onClick={() => beginReading(menuBook)}>Start reading session</MD3MenuItem>
            <MD3MenuDivider />
            <MD3MenuItem icon={<BookCheck size={19} />} onClick={() => markCompleted(menuBook)}>Mark completed</MD3MenuItem>
          </>
        )}
      </MD3Menu>
    </div>
  );
};

export default LibraryPage2026;
