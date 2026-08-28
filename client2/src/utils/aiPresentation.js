export const classifyAiError = (error, online = typeof navigator === 'undefined' ? true : navigator.onLine) => {
  const status = error?.response?.status;
  const data = error?.response?.data || {};
  if (!online) {
    return { type: 'unavailable', message: 'AI is unavailable while you are offline. Your draft is still here.' };
  }
  if (status === 429 || (status === 403 && data.upgradeRequired)) {
    return {
      type: 'quota',
      message: data.error || 'Your AI usage limit has been reached.',
      used: data.used,
      limit: data.limit,
      retryAfter: data.retryAfter,
    };
  }
  if (status === 403) {
    return { type: 'privacy', message: data.error || 'AI access is not available for this account.' };
  }
  return { type: 'unavailable', message: 'AI is temporarily unavailable. Nothing in your notes or book was changed.' };
};

export const insufficientContextState = (minimum) => ({
  type: 'insufficient',
  message: `There is not enough source context yet. Select or write at least ${minimum} characters and try again.`,
});

export const describeAiSource = ({ book, currentPage, currentLocator, noteLength } = {}) => {
  if (book?.title && currentPage) return `${book.title} · page ${currentPage}`;
  if (book?.title && currentLocator?.chapter) return `${book.title} · ${currentLocator.chapter}`;
  if (book?.title && currentLocator?.percent != null) return `${book.title} · ${currentLocator.percent}% position`;
  if (book?.title) return `${book.title} · current reading view`;
  if (Number(noteLength) > 0) return `Current note draft · ${noteLength} characters`;
  return 'Context unavailable';
};

export const formatSummaryDraft = (summary = {}) => {
  let content = String(summary.summary || '').trim();
  if (summary.keyPoints?.length) content += `\n\nKey points\n${summary.keyPoints.map((point) => `• ${point}`).join('\n')}`;
  if (summary.themes?.length) content += `\n\nThemes\n${summary.themes.join(', ')}`;
  if (summary.questions?.length) content += `\n\nQuestions to revisit\n${summary.questions.map((question) => `• ${question}`).join('\n')}`;
  return content.trim();
};
