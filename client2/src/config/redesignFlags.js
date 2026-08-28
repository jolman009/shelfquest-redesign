export const REDESIGN_FLAGS = Object.freeze({
  shell_v2: { envKey: 'VITE_SHELL_V2', defaultValue: 'on', owner: 'Frontend Platform' },
  home_library_v2: { envKey: 'VITE_HOME_LIBRARY_V2', defaultValue: 'on', owner: 'Frontend Product' },
  reader_notes_v2: { envKey: 'VITE_READER_NOTES_V2', defaultValue: 'on', owner: 'Reader/Frontend' },
  progress_ai_v2: { envKey: 'VITE_PROGRESS_AI_V2', defaultValue: 'on', owner: 'Frontend + AI' },
  home_quest_v1: { envKey: 'VITE_HOME_QUEST_V1', defaultValue: 'on', owner: 'Frontend + Gamification' },
  quest_guide_v1: { envKey: 'VITE_QUEST_GUIDE_V1', defaultValue: 'on', owner: 'Frontend + AI' },
  library_memory_v1: { envKey: 'VITE_LIBRARY_MEMORY_V1', defaultValue: 'off', owner: 'AI + Privacy' }
});

export const REDESIGN_KILL_SWITCH = 'VITE_UX_2026_KILL_SWITCH';
export const FLAG_OVERRIDE_STORAGE_KEY = 'shelfquest_redesign_flag_overrides';

export const parseRollout = (value, fallback = 0) => {
  if (value === true || value === 'true' || value === 'on') return 100;
  if (value === false || value === 'false' || value === 'off' || value == null || value === '') return 0;
  const percentage = Number(value);
  return Number.isFinite(percentage) ? Math.min(100, Math.max(0, percentage)) : fallback;
};

// FNV-1a provides a deterministic, non-identifying cohort bucket. It is not
// used for security and the subject key is never emitted in analytics.
export const cohortBucket = (subjectKey, flagName) => {
  const input = `${flagName}:${subjectKey || 'anonymous'}`;
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
};

const readDevelopmentOverrides = (storage, allowOverrides) => {
  if (!allowOverrides || !storage) return {};
  try {
    return JSON.parse(storage.getItem(FLAG_OVERRIDE_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
};

export const resolveRedesignFlag = (flagName, {
  env = import.meta.env,
  subjectKey = 'anonymous',
  storage = typeof window !== 'undefined' ? window.localStorage : null,
  allowOverrides = Boolean(import.meta.env?.DEV)
} = {}) => {
  const definition = REDESIGN_FLAGS[flagName];
  if (!definition) return false;
  if (parseRollout(env?.[REDESIGN_KILL_SWITCH]) === 100) return false;

  const overrides = readDevelopmentOverrides(storage, allowOverrides);
  const configured = Object.prototype.hasOwnProperty.call(overrides, flagName)
    ? overrides[flagName]
    : env?.[definition.envKey] ?? definition.defaultValue;
  const percentage = parseRollout(configured);

  return percentage === 100 || (percentage > 0 && cohortBucket(subjectKey, flagName) < percentage);
};

export const getRedesignFlags = (options = {}) => Object.fromEntries(
  Object.keys(REDESIGN_FLAGS).map((flagName) => [flagName, resolveRedesignFlag(flagName, options)])
);
