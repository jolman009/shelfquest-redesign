import { useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getRedesignFlags } from '../config/redesignFlags';

const useRedesignFlags = () => {
  const { user } = useAuth();
  const subjectKey = user?.id || 'anonymous';

  return useMemo(() => getRedesignFlags({ subjectKey }), [subjectKey]);
};

export default useRedesignFlags;
