import { beforeEach, describe, expect, it, vi } from 'vitest';
import API from '../../config/api';
import { getTodayQuest, recordQuestAttempt, rerollQuest } from '../questApi';

vi.mock('../../config/api', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

describe('quest API contract', () => {
  beforeEach(() => vi.clearAllMocks());

  it('unwraps the server assignment envelope for Home', async () => {
    API.get.mockResolvedValue({ data: { assignment: { id: 'quest-1', title: 'Read for 15 minutes' } } });
    await expect(getTodayQuest()).resolves.toEqual({ id: 'quest-1', title: 'Read for 15 minutes' });
  });

  it('unwraps reroll and attempt responses', async () => {
    API.post
      .mockResolvedValueOnce({ data: { assignment: { id: 'quest-1', type: 'reflect' } } })
      .mockResolvedValueOnce({ data: { assignment: { id: 'quest-1', status: 'completed' } } });
    await expect(rerollQuest('quest-1')).resolves.toEqual(expect.objectContaining({ type: 'reflect' }));
    await expect(recordQuestAttempt('quest-1', 'A genuine response with enough detail.')).resolves.toEqual(expect.objectContaining({ status: 'completed' }));
  });
});
