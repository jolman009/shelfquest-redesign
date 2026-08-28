import API from '../config/api';

const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

export const getTodayQuest = async () => {
  const response = await API.get('/api/quests/today', { params: { timezone: browserTimeZone() } });
  return response.data?.assignment || response.data;
};

export const rerollQuest = async (assignmentId) => {
  const response = await API.post(`/api/quests/${assignmentId}/reroll`);
  return response.data?.assignment || response.data;
};

export const recordQuestAttempt = async (assignmentId, responseText) => {
  const response = await API.post(`/api/quests/${assignmentId}/attempt`, { response: responseText });
  return response.data?.assignment || response.data;
};

export const requestQuestGuide = async (payload) => {
  const response = await API.post('/ai/quest-guide', payload);
  return response.data;
};
