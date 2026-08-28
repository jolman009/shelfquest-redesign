export const MOTIVATION_STYLE_STORAGE_KEY = 'shelfquest_motivation_style';

export const MOTIVATION_STYLES = Object.freeze({
  CALM: 'calm',
  STANDARD: 'standard',
  OFF: 'off',
});

export const normalizeMotivationStyle = (value) => (
  Object.values(MOTIVATION_STYLES).includes(value) ? value : MOTIVATION_STYLES.CALM
);

export const readMotivationStyle = (storage = typeof window !== 'undefined' ? window.localStorage : null) => {
  if (!storage) return MOTIVATION_STYLES.CALM;
  try {
    return normalizeMotivationStyle(storage.getItem(MOTIVATION_STYLE_STORAGE_KEY));
  } catch {
    return MOTIVATION_STYLES.CALM;
  }
};

export const persistMotivationStyle = (value, storage = typeof window !== 'undefined' ? window.localStorage : null) => {
  const normalized = normalizeMotivationStyle(value);
  try {
    storage?.setItem(MOTIVATION_STYLE_STORAGE_KEY, normalized);
  } catch {
    // A blocked storage API should not prevent the preference from applying in memory.
  }
  return normalized;
};

export const allowsRewardPrompts = (style) => normalizeMotivationStyle(style) !== MOTIVATION_STYLES.OFF;
export const allowsMilestoneMotion = (style) => normalizeMotivationStyle(style) === MOTIVATION_STYLES.STANDARD;
