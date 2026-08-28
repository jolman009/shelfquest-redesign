import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpenText, Clock3, LibraryBig, NotebookPen, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useGamification } from '../contexts/GamificationContext';
import { useReadingSession } from '../contexts/ReadingSessionContext';
import { MD3Button } from '../components/Material3';
import BookCover from '../components/library/BookCover';
import TodayQuest from '../components/TodayQuest';
import { Skeleton } from '../components/ui/StateKit';
import useRedesignFlags from '../hooks/useRedesignFlags';
import analyticsService from '../services/analytics';
import { trackResumeSelected } from '../services/readingJourney';
import { selectResumeBook } from '../utils/readingResume';

const sortRecent = (books) => [...books].sort((a, b) => (
  new Date(b.last_opened || b.created_at || 0) - new Date(a.last_opened || a.created_at || 0)
));

const HomePage = () => {
  const navigate = useNavigate();
  const { user, makeAuthenticatedApiCall } = useAuth();
  const { stats } = useGamification();
  const { activeSession, getReadingStats } = useReadingSession();
  const redesignFlags = useRedesignFlags();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadBooks = useCallback(async () => {
    try {
      setLoading(true);
      const response = await makeAuthenticatedApiCall('/books?limit=200&offset=0');
      setBooks(response?.items || []);
      setError(false);
    } catch (loadError) {
      console.error('Failed to load Home library:', loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [makeAuthenticatedApiCall]);

  useEffect(() => {
    loadBooks();
    const refresh = () => loadBooks();
    window.addEventListener('bookUploaded', refresh);
    window.addEventListener('bookUpdated', refresh);
    return () => {
      window.removeEventListener('bookUploaded', refresh);
      window.removeEventListener('bookUpdated', refresh);
    };
  }, [loadBooks]);

  const resumeBook = useMemo(() => selectResumeBook(activeSession, books), [activeSession, books]);
  const recentBooks = useMemo(() => sortRecent(books).filter((book) => book.id !== resumeBook?.id).slice(0, 4), [books, resumeBook]);
  const readingStats = getReadingStats?.() || {};
  const progress = Math.max(0, Math.min(100, Number(resumeBook?.progress) || 0));

  const resume = () => {
    if (!resumeBook?.id) return;
    trackResumeSelected({
      source: 'home_continue_reading',
      bookFormat: resumeBook.format || 'unknown',
      hasActiveBook: Boolean(activeSession?.book?.id),
    });
    navigate(`/reading/${resumeBook.id}`);
  };

  const openBook = (book) => {
    analyticsService.trackEvent('book_open_selected', {
      category: 'core_funnel',
      source: 'home_recent',
      book_format: book.format || 'unknown',
      result_count: recentBooks.length,
    });
    navigate(`/reading/${book.id}`);
  };

  return (
    <div className="phase2-workspace phase2-home" data-testid="phase2-home">
      <header className="phase2-page-heading phase2-home__heading">
        <div>
          <p className="phase2-eyebrow">{new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date())}</p>
          <h1 data-testid="welcome-message">{user?.name ? `Welcome back, ${user.name.split(' ')[0]}` : 'Welcome back'}</h1>
        </div>
      </header>

      {loading ? (
        <section className="phase2-resume phase2-resume--loading" aria-label="Loading your current book">
          <Skeleton w="132px" h={190} />
          <div><Skeleton w="120px" h={16} /><Skeleton w="260px" h={34} /><Skeleton w="180px" h={18} /></div>
        </section>
      ) : resumeBook ? (
        <section className="phase2-resume" data-testid="continue-reading-module" aria-labelledby="continue-reading-title">
          <BookCover book={resumeBook} className="phase2-resume__cover" eager />
          <div className="phase2-resume__content">
            <p className="phase2-resume__label">Continue reading</p>
            <h2 id="continue-reading-title">{resumeBook.title}</h2>
            <p className="phase2-resume__author">{resumeBook.author || 'Unknown author'}</p>
            {progress > 0 && (
              <div
                className="phase2-resume__progress"
                role="progressbar"
                aria-label="Reading progress"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={progress}
              >
                <span style={{ width: `${progress}%` }} />
              </div>
            )}
            <div className="phase2-resume__meta">
              <span><BookOpenText size={16} /> {progress > 0 ? `${progress}% complete` : 'Ready to continue'}</span>
              {activeSession?.isPaused && <span>Session paused</span>}
            </div>
            <MD3Button size="large" leadingIcon={<BookOpenText size={20} />} onClick={resume} data-testid="resume-reading-cta">
              Resume reading
            </MD3Button>
          </div>
        </section>
      ) : (
        <section className="phase2-resume phase2-resume--empty" data-testid="choose-reading-module" aria-labelledby="choose-reading-title">
          <div className="phase2-resume__empty-mark"><LibraryBig size={42} /></div>
          <div className="phase2-resume__content">
            <p className="phase2-resume__label">Reading</p>
            <h2 id="choose-reading-title">{books.length ? 'Choose what to read next' : 'Build your reading shelf'}</h2>
            <p>{books.length ? 'Open your library and choose a book. It will stay one tap away here.' : 'Add a PDF or EPUB to start reading and capturing notes.'}</p>
            <MD3Button
              size="large"
              leadingIcon={books.length ? <LibraryBig size={20} /> : <Plus size={20} />}
              onClick={() => navigate(books.length ? '/library' : '/library?panel=upload')}
            >
              {books.length ? 'Choose a book' : 'Add your first book'}
            </MD3Button>
          </div>
        </section>
      )}

      {redesignFlags.home_quest_v1 && <TodayQuest stats={stats} />}

      {error && (
        <div className="phase2-inline-status" role="status">
          Your library could not be refreshed. <button type="button" onClick={loadBooks}>Try again</button>
        </div>
      )}

      <section className="phase2-home__section" aria-labelledby="recent-books-title">
        <div className="phase2-section-heading">
          <div>
            <p className="phase2-eyebrow">Your library</p>
            <h2 id="recent-books-title">Recently added</h2>
          </div>
          <MD3Button variant="text" trailingIcon={<ArrowRight size={18} />} onClick={() => navigate('/library')}>View library</MD3Button>
        </div>

        {recentBooks.length ? (
          <div className="phase2-book-strip">
            {recentBooks.map((book) => (
              <button type="button" className="phase2-book-strip__item" key={book.id} onClick={() => openBook(book)}>
                <BookCover book={book} />
                <span className="phase2-book-strip__copy">
                  <strong>{book.title}</strong>
                  <span>{book.author || 'Unknown author'}</span>
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : (
          <p className="phase2-muted">Your newest books will appear here.</p>
        )}
      </section>

      <section className="phase2-home__section phase2-reading-pulse" aria-labelledby="reading-pulse-title">
        <div className="phase2-section-heading">
          <div>
            <p className="phase2-eyebrow">Reading pulse</p>
            <h2 id="reading-pulse-title">Your activity at a glance</h2>
          </div>
        </div>
        <dl className="phase2-reading-pulse__stats">
          <div><Clock3 size={20} /><dt>Minutes read</dt><dd>{readingStats.totalMinutes || 0}</dd></div>
          <div><BookOpenText size={20} /><dt>Sessions</dt><dd>{readingStats.totalSessions || 0}</dd></div>
          <div><NotebookPen size={20} /><dt>Notes</dt><dd>{stats?.notesCreated || 0}</dd></div>
        </dl>
      </section>
    </div>
  );
};

export default HomePage;
