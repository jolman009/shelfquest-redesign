import analyticsService from './analytics';

const APP_OPENED_AT_KEY = 'sq_journey_app_opened_at';
const RESUME_SELECTED_AT_KEY = 'sq_journey_resume_selected_at';
const RESUME_SOURCE_KEY = 'sq_journey_resume_source';

const readTimestamp = (key) => {
  try {
    const value = Number(window.sessionStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
};

const writeSessionValue = (key, value) => {
  try {
    window.sessionStorage.setItem(key, String(value));
  } catch {
    // Journey measurement must never block reading.
  }
};

export const markAppOpenedForJourney = () => {
  writeSessionValue(APP_OPENED_AT_KEY, Date.now());
};

export const trackResumeSelected = ({
  source,
  bookFormat = 'unknown',
  hasActiveBook = true,
} = {}) => {
  const now = Date.now();
  const appOpenedAt = readTimestamp(APP_OPENED_AT_KEY);
  writeSessionValue(RESUME_SELECTED_AT_KEY, now);
  writeSessionValue(RESUME_SOURCE_KEY, source || 'unknown');

  analyticsService.trackEvent('resume_selected', {
    category: 'core_funnel',
    source: source || 'unknown',
    book_format: bookFormat || 'unknown',
    has_active_book: Boolean(hasActiveBook),
    duration_ms: appOpenedAt ? Math.max(0, now - appOpenedAt) : 0,
  });
};

export const trackReaderContentVisible = ({ bookFormat = 'unknown' } = {}) => {
  const now = Date.now();
  const appOpenedAt = readTimestamp(APP_OPENED_AT_KEY);
  const resumeSelectedAt = readTimestamp(RESUME_SELECTED_AT_KEY);
  let source = 'direct';

  try {
    source = window.sessionStorage.getItem(RESUME_SOURCE_KEY) || source;
  } catch {
    // Use the controlled fallback.
  }

  analyticsService.trackEvent('reader_content_visible', {
    category: 'core_funnel',
    source,
    book_format: bookFormat || 'unknown',
    duration_ms: appOpenedAt ? Math.max(0, now - appOpenedAt) : 0,
    duration_seconds: resumeSelectedAt ? Math.max(0, Math.round((now - resumeSelectedAt) / 1000)) : 0,
  });
};
