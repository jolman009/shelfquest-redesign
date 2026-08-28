import { beforeEach, describe, expect, it } from 'vitest';
import {
  getInitialReaderPosition,
  normalizeReaderLocation,
  persistReaderPosition,
  readStoredReaderPosition,
  sourcePathForNote,
} from '../readerWorkspace';
import { createAnalyticsEvent } from '../../services/analyticsContract';

describe('Phase 3 reader workspace contract', () => {
  let storage;

  beforeEach(() => {
    const values = new Map();
    storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
      clear: () => values.clear(),
    };
  });

  it('creates canonical source links for PDF and EPUB notes', () => {
    expect(sourcePathForNote({ book_id: 'pdf-book', page: 17 })).toBe('/reading/pdf-book?page=17');
    expect(sourcePathForNote({
      book_id: 'epub-book',
      position: JSON.stringify({ cfi: 'epubcfi(/6/4!/4/2)' }),
    })).toBe('/reading/epub-book?cfi=epubcfi%28%2F6%2F4%21%2F4%2F2%29');
    expect(sourcePathForNote({ content: 'General note' })).toBeNull();
  });

  it('prefers a deep link over stored position', () => {
    persistReaderPosition('book-1', { format: 'pdf', page: 9 }, storage);
    expect(getInitialReaderPosition({
      bookId: 'book-1',
      format: 'pdf',
      searchParams: new URLSearchParams('page=24'), storage,
    })).toMatchObject({ format: 'pdf', page: 24 });
  });

  it('restores every position in a 1,000-session deterministic matrix', () => {
    for (let index = 1; index <= 1000; index += 1) {
      const bookId = `book-${index}`;
      const position = index % 2 === 0
        ? normalizeReaderLocation({ format: 'pdf', page: index })
        : normalizeReaderLocation({ format: 'epub', locator: { cfi: `epubcfi(/6/${index})`, percent: index % 101 } });
      expect(persistReaderPosition(bookId, position, storage)).toBe(true);
      expect(readStoredReaderPosition(bookId, storage)).toMatchObject(position);
    }
  });

  it('normalizes invalid positions to safe reader defaults', () => {
    expect(normalizeReaderLocation({ format: 'pdf', page: -2 })).toEqual({ format: 'pdf', page: 1 });
    expect(normalizeReaderLocation({ format: 'epub', locator: { percent: 160 } })).toEqual({
      format: 'epub', cfi: null, percent: 100,
    });
  });

  it('keeps timing metadata while rejecting private note and source content', () => {
    const event = createAnalyticsEvent('note_synced', {
      category: 'core_funnel',
      duration_ms: 12345,
      capture_method: 'selected_text',
      has_source_link: true,
      content: 'private note body',
      text: 'private selected passage',
      book_title: 'private book title',
      page_url: 'https://private.example/reader',
    }, { pathname: '/reading/private-book-id' });
    expect(event).toMatchObject({
      event: 'note_synced',
      category: 'core_funnel',
      duration_ms: 12345,
      capture_method: 'selected_text',
      has_source_link: true,
      route_template: '/reading/:bookId',
    });
    expect(event).not.toHaveProperty('content');
    expect(event).not.toHaveProperty('text');
    expect(event).not.toHaveProperty('book_title');
    expect(event).not.toHaveProperty('page_url');
  });
});
