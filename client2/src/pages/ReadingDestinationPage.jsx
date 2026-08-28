import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpenText, LibraryBig, Plus } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useReadingSession } from '../contexts/ReadingSessionContext';
import { MD3Button } from '../components/Material3';
import BookCover from '../components/library/BookCover';
import { Skeleton } from '../components/ui/StateKit';
import { trackResumeSelected } from '../services/readingJourney';

const ReadingDestinationPage = () => {
  const navigate = useNavigate();
  const { makeAuthenticatedApiCall } = useAuth();
  const { activeSession, startReadingSession } = useReadingSession();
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
      console.error('Failed to load currently reading books:', loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [makeAuthenticatedApiCall]);

  useEffect(() => { loadBooks(); }, [loadBooks]);

  const currentlyReading = useMemo(() => books
    .filter((book) => book.is_reading && !book.completed)
    .sort((a, b) => new Date(b.last_opened || 0) - new Date(a.last_opened || 0)), [books]);

  if (activeSession?.book?.id) return <Navigate to={`/reading/${activeSession.book.id}`} replace />;

  const chooseBook = async (book) => {
    trackResumeSelected({
      source: 'reading_destination',
      bookFormat: book.format || 'unknown',
      hasActiveBook: false,
    });
    await startReadingSession(book);
    navigate(`/reading/${book.id}`);
  };

  return (
    <div className="phase2-workspace phase2-reading-destination" data-testid="reading-destination">
      <header className="phase2-page-heading">
        <div>
          <p className="phase2-eyebrow">Reading</p>
          <h1>Choose a book</h1>
          <p>Your active book will open directly from this destination next time.</p>
        </div>
        <MD3Button variant="outlined" leadingIcon={<LibraryBig size={18} />} onClick={() => navigate('/library?status=reading')}>Open Library</MD3Button>
      </header>

      {loading ? (
        <div className="phase2-reading-destination__list"><Skeleton w="100%" h={112} /><Skeleton w="100%" h={112} /></div>
      ) : error ? (
        <div className="phase2-inline-status" role="status">Currently Reading could not load. <button type="button" onClick={loadBooks}>Try again</button></div>
      ) : currentlyReading.length ? (
        <section aria-labelledby="currently-reading-title">
          <div className="phase2-section-heading"><h2 id="currently-reading-title">Currently reading</h2></div>
          <div className="phase2-reading-destination__list">
            {currentlyReading.map((book) => (
              <button type="button" key={book.id} className="phase2-reading-choice" onClick={() => chooseBook(book)}>
                <BookCover book={book} />
                <span><strong>{book.title}</strong><small>{book.author || 'Unknown author'}</small></span>
                <span className="phase2-reading-choice__action">Resume <ArrowRight size={18} /></span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="phase2-empty-reading" aria-labelledby="empty-reading-title">
          <BookOpenText size={44} />
          <h2 id="empty-reading-title">Nothing is active yet</h2>
          <p>Choose a book from your library, or add one if your shelf is empty.</p>
          <div>
            <MD3Button leadingIcon={<LibraryBig size={18} />} onClick={() => navigate('/library')}>Choose from Library</MD3Button>
            <MD3Button variant="outlined" leadingIcon={<Plus size={18} />} onClick={() => navigate('/library?panel=upload')}>Add a book</MD3Button>
          </div>
        </section>
      )}
    </div>
  );
};

export default ReadingDestinationPage;
