const toTimestamp = (value) => {
  const timestamp = value ? new Date(value).getTime() : 0;
  return Number.isFinite(timestamp) ? timestamp : 0;
};

export const selectResumeBook = (activeSession, books = []) => {
  const activeBook = activeSession?.book;
  if (activeBook?.id) {
    const libraryBook = books.find((book) => String(book.id) === String(activeBook.id));
    return { ...(libraryBook || {}), ...activeBook };
  }

  return [...books]
    .filter((book) => book?.id && !book.completed && (book.is_reading || Number(book.progress) > 0))
    .sort((a, b) => toTimestamp(b.last_opened || b.updated_at) - toTimestamp(a.last_opened || a.updated_at))[0]
    || null;
};

export const getReadingDestination = (activeSession) => (
  activeSession?.book?.id ? `/reading/${activeSession.book.id}` : '/reading'
);
