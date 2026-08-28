const POSITION_KEY_PREFIX = 'shelfquest_reader_position_v2:';

const asPositiveInteger = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

export const normalizeReaderLocation = ({ format, page, locator } = {}) => {
  if (String(format).toLowerCase() === 'pdf') {
    return { format: 'pdf', page: asPositiveInteger(page) || 1 };
  }

  const cfi = typeof locator === 'string' ? locator : locator?.cfi;
  const percent = Number(typeof locator === 'object' ? locator?.percent : null);
  return {
    format: 'epub',
    cfi: cfi || null,
    percent: Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : null,
  };
};

export const sourcePathForNote = (note) => {
  const bookId = note?.book_id || note?.book?.id;
  if (!bookId) return null;

  const params = new URLSearchParams();
  const page = asPositiveInteger(note?.page ?? note?.page_number);
  if (page) params.set('page', String(page));

  if (!page && note?.position) {
    try {
      const position = typeof note.position === 'string' ? JSON.parse(note.position) : note.position;
      const cfi = typeof position === 'string' ? position : position?.cfi;
      if (cfi) params.set('cfi', cfi);
    } catch {
      if (String(note.position).startsWith('epubcfi(')) params.set('cfi', note.position);
    }
  }

  const query = params.toString();
  return `/reading/${bookId}${query ? `?${query}` : ''}`;
};

export const readStoredReaderPosition = (bookId, storage = globalThis.localStorage) => {
  if (!bookId || !storage) return null;
  try {
    const parsed = JSON.parse(storage.getItem(`${POSITION_KEY_PREFIX}${bookId}`) || 'null');
    if (!parsed || !['pdf', 'epub'].includes(parsed.format)) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const persistReaderPosition = (bookId, location, storage = globalThis.localStorage) => {
  if (!bookId || !storage || !location) return false;
  try {
    storage.setItem(`${POSITION_KEY_PREFIX}${bookId}`, JSON.stringify({
      ...location,
      savedAt: new Date().toISOString(),
    }));
    return true;
  } catch {
    return false;
  }
};

export const getInitialReaderPosition = ({ bookId, format, searchParams, storage = globalThis.localStorage }) => {
  const normalizedFormat = String(format).toLowerCase() === 'pdf' ? 'pdf' : 'epub';
  if (normalizedFormat === 'pdf') {
    const deepLinkedPage = asPositiveInteger(searchParams?.get?.('page'));
    if (deepLinkedPage) return { format: 'pdf', page: deepLinkedPage };
  } else {
    const deepLinkedCfi = searchParams?.get?.('cfi');
    if (deepLinkedCfi) return { format: 'epub', cfi: deepLinkedCfi, percent: null };
  }

  const stored = readStoredReaderPosition(bookId, storage);
  return stored?.format === normalizedFormat ? stored : normalizeReaderLocation({ format: normalizedFormat });
};

export const describeReaderLocation = (location) => {
  if (!location) return 'Current location';
  if (location.format === 'pdf') return `Page ${location.page || 1}`;
  if (Number.isFinite(location.percent)) return `${Math.round(location.percent)}% through book`;
  return 'Current EPUB location';
};

export const READER_POSITION_STORAGE_PREFIX = POSITION_KEY_PREFIX;
