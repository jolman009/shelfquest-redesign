import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GuidePage from '../../pages/GuidePage';
import CompatibilityRedirect from '../routing/CompatibilityRedirect';
import API from '../../config/api';
import { requestQuestGuide } from '../../api/questApi';

vi.mock('../../config/api', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

vi.mock('../../api/questApi', () => ({
  getTodayQuest: vi.fn(),
  recordQuestAttempt: vi.fn(),
  requestQuestGuide: vi.fn(),
}));

vi.mock('../../services/analytics', () => ({ default: { trackEvent: vi.fn() } }));

const LocationProbe = () => {
  const location = useLocation();
  return <div>{`${location.pathname}${location.search}${location.hash}`}</div>;
};

describe('Phase 4.5 Guide and quest UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    API.get.mockImplementation((url) => {
      if (url === '/books') return Promise.resolve({ data: { items: [{ id: 'book-1', title: 'Beloved', is_reading: true }] } });
      if (url === '/notes') return Promise.resolve({ data: [{ id: 'note-1', book_id: 'book-1', title: 'Memory', content: 'Memory changes as the speaker returns to this place.', page: 18, book: { title: 'Beloved' } }] });
      return Promise.resolve({ data: null });
    });
    API.post.mockResolvedValue({ data: { id: 'saved-note' } });
    requestQuestGuide.mockResolvedValue({
      prompt: 'What changes when the speaker returns?',
      feedback: 'Name one detail that supports your reading.',
      draft: 'A starting draft.',
      provenance: [{ type: 'note', sourceId: 'note-1', bookId: 'book-1', bookTitle: 'Beloved', locator: 'Page 18' }],
      contextStatus: 'available',
      generatedStatus: 'generated',
      limitations: ['Uses only the selected note.'],
    });
  });

  it('keeps Guide output editable and saves only after an explicit action', async () => {
    render(
      <MemoryRouter initialEntries={['/guide?mode=reflect&book=book-1&notes=note-1']}>
        <GuidePage />
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'ShelfQuest Guide' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create question' }));
    expect(await screen.findByText('What changes when the speaker returns?')).toBeInTheDocument();
    expect(API.post).not.toHaveBeenCalled();

    const editor = screen.getByLabelText('Editable Guide draft');
    fireEvent.change(editor, { target: { value: 'My revised reflection grounded in the note.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save as note' }));

    await waitFor(() => expect(API.post).toHaveBeenCalledWith('/notes', expect.objectContaining({
      content: 'My revised reflection grounded in the note.',
      book_id: 'book-1',
    })));
    expect(screen.getAllByText('Beloved')).toHaveLength(2);
    expect(screen.getByText('Page 18')).toBeInTheDocument();
  });

  it('preserves search and hash when redirecting /mentor to /guide', async () => {
    render(
      <MemoryRouter initialEntries={['/mentor?mode=recall#source']}>
        <Routes>
          <Route path="/mentor" element={<CompatibilityRedirect to="/guide" />} />
          <Route path="/guide" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('/guide?mode=recall#source')).toBeInTheDocument();
  });
});
