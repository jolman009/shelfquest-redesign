import { describe, expect, it } from 'vitest';
import { PRIMARY_DESTINATIONS, getRouteCompatibility } from '../../config/routeCompatibility';
import { resolveRedesignFlag } from '../../config/redesignFlags';
import { sanitizeAnalyticsProperties } from '../../services/analyticsContract';
import { getReadingDestination, selectResumeBook } from '../readingResume';

describe('Phase 2 route, resume, flag, and privacy contracts', () => {
  it('defines the approved five destinations in order', () => {
    expect(PRIMARY_DESTINATIONS.map(({ key }) => key)).toEqual(['home', 'library', 'reading', 'notes', 'progress']);
  });

  it('prefers the active session and otherwise chooses the latest resumable library book', () => {
    const books = [
      { id: 'older', title: 'Older', is_reading: true, last_opened: '2026-01-01' },
      { id: 'newer', title: 'Newer', progress: 20, last_opened: '2026-02-01' },
    ];
    expect(selectResumeBook(null, books)?.id).toBe('newer');
    expect(selectResumeBook({ book: { id: 'older', title: 'Session title' } }, books)).toMatchObject({ id: 'older', title: 'Session title' });
    expect(getReadingDestination({ book: { id: 'older' } })).toBe('/reading/older');
    expect(getReadingDestination(null)).toBe('/reading');
  });

  it('documents every Phase 2 alias and canonical destination', () => {
    expect(getRouteCompatibility('/dashboard')).toMatchObject({ future: '/home', behavior: 'alias' });
    expect(getRouteCompatibility('/upload')).toMatchObject({ future: '/library?panel=upload' });
    expect(getRouteCompatibility('/collections')).toMatchObject({ future: '/library?view=collections' });
    expect(getRouteCompatibility('/read/123')).toMatchObject({ future: '/reading/:bookId' });
    expect(getRouteCompatibility('/reading/123')).toMatchObject({ behavior: 'canonical-preserve-query' });
  });

  it('enables Phase 2 by default but honors the global kill switch', () => {
    expect(resolveRedesignFlag('shell_v2', { env: {}, storage: null, allowOverrides: false })).toBe(true);
    expect(resolveRedesignFlag('home_library_v2', { env: {}, storage: null, allowOverrides: false })).toBe(true);
    expect(resolveRedesignFlag('shell_v2', { env: { VITE_UX_2026_KILL_SWITCH: 'on' }, storage: null, allowOverrides: false })).toBe(false);
  });

  it('drops private reading content from Phase 2 analytics payloads', () => {
    expect(sanitizeAnalyticsProperties({
      source: 'home_continue_reading',
      duration_ms: 1200,
      book_title: 'Private title',
      query: 'private search',
      filename: 'private.pdf',
    })).toEqual({ source: 'home_continue_reading', duration_ms: 1200 });
  });
});
