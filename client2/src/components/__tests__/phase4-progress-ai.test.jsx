import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProgressPage from '../../pages/ProgressPage';
import SummaryPanel from '../SummaryPanel';

const addToNoteDraft = vi.fn();
const makeAuthenticatedApiCall = vi.fn().mockResolvedValue([]);
const trackAction = vi.fn();

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ makeAuthenticatedApiCall }),
}));

vi.mock('../../contexts/ReadingSessionContext', () => ({
  useReadingSession: () => ({
    getSessionHistory: () => [{ startTime: new Date().toISOString(), duration: 25 }],
  }),
}));

vi.mock('../../contexts/GamificationContext', () => ({
  useGamification: () => ({
    stats: { booksCompleted: 4, notesCreated: 12, pagesRead: 540, readingStreak: 3, totalPoints: 680 },
    goals: [{ id: 'goal-1', title: 'Read 120 minutes', description: 'Weekly reading time', type: 'time', current: 45, target: 120 }],
    achievements: [{ id: 'first_book' }],
    createGoal: vi.fn(),
    completeGoal: vi.fn(),
    clearRecentAchievement: vi.fn(),
    trackAction,
  }),
}));

vi.mock('../../services/analytics', () => ({ default: { trackEvent: vi.fn() } }));

vi.mock('../../api/summaryApi', () => ({
  fetchSummary: vi.fn().mockResolvedValue({
    summary: 'The passage considers how memory changes over time.',
    keyPoints: ['Memory is reconstructed'],
    themes: ['Memory'],
    questions: ['What remains reliable?'],
    cached: false,
  }),
}));

describe('Phase 4 progress and AI presentation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    makeAuthenticatedApiCall.mockResolvedValue([]);
  });

  it('makes the current goal and weekly activity immediately findable', async () => {
    render(<MemoryRouter><ProgressPage /></MemoryRouter>);
    expect(screen.getByTestId('current-goal')).toHaveTextContent('Read 120 minutes');
    expect(screen.getByTestId('weekly-activity')).toHaveTextContent('25 minutes read');
    await waitFor(() => expect(makeAuthenticatedApiCall).toHaveBeenCalledWith('/notes'));
  });

  it('keeps goals and core statistics when motivation is Off', async () => {
    render(<MemoryRouter><ProgressPage /></MemoryRouter>);
    await waitFor(() => expect(makeAuthenticatedApiCall).toHaveBeenCalledWith('/notes'));
    fireEvent.click(screen.getByRole('radio', { name: 'Off' }));
    expect(screen.getByTestId('current-goal')).toBeInTheDocument();
    expect(screen.getByTestId('weekly-activity')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Reading record' })).toBeInTheDocument();
    expect(screen.queryByText('Rewards and extras')).not.toBeInTheDocument();
  });

  it('shows provenance and requires an editable draft before adding AI output to notes', async () => {
    render(
      <SummaryPanel
        book={{ id: 'book-1', title: 'Beloved' }}
        currentPage={18}
        extractText={vi.fn().mockResolvedValue('A source passage long enough to provide specific and useful context for a summary.')}
        onSaveAsNote={addToNoteDraft}
      />
    );
    expect(screen.getByText('Beloved · page 18')).toBeInTheDocument();
    expect(screen.getByText(/never changed automatically/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Generate summary' }));
    const editor = await screen.findByLabelText(/AI draft/i);
    fireEvent.change(editor, { target: { value: 'A reader-edited summary.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to note draft' }));
    expect(addToNoteDraft).toHaveBeenCalledWith('A reader-edited summary.', ['ai-assisted', 'page:18']);
    expect(trackAction).toHaveBeenCalledWith('summary_saved_as_note', expect.any(Object));
  });
});
