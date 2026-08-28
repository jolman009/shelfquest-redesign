import { useCallback, useEffect, useState } from 'react';
import {
  MOTIVATION_STYLE_STORAGE_KEY,
  persistMotivationStyle,
  readMotivationStyle,
} from '../utils/motivationPreferences';

export const MOTIVATION_STYLE_CHANGE_EVENT = 'shelfquestMotivationStyleChanged';

const useMotivationStyle = () => {
  const [motivationStyle, setMotivationStyleState] = useState(() => readMotivationStyle());

  useEffect(() => {
    document.documentElement.dataset.motivation = motivationStyle;
  }, [motivationStyle]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === MOTIVATION_STYLE_STORAGE_KEY) setMotivationStyleState(readMotivationStyle());
    };
    const handleChange = (event) => setMotivationStyleState(event.detail);
    window.addEventListener('storage', handleStorage);
    window.addEventListener(MOTIVATION_STYLE_CHANGE_EVENT, handleChange);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(MOTIVATION_STYLE_CHANGE_EVENT, handleChange);
    };
  }, []);

  const setMotivationStyle = useCallback((value) => {
    const next = persistMotivationStyle(value);
    setMotivationStyleState(next);
    window.dispatchEvent(new CustomEvent(MOTIVATION_STYLE_CHANGE_EVENT, { detail: next }));
  }, []);

  return { motivationStyle, setMotivationStyle };
};

export default useMotivationStyle;
