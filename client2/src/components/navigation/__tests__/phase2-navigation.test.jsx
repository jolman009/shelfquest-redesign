import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import Phase2NavigationRail from '../Phase2NavigationRail';
import Phase2MobileNavigation from '../Phase2MobileNavigation';
import BookCover from '../../library/BookCover';

const readingState = vi.hoisted(() => ({
  activeSession: {
    book: { id: 'book-42', title: 'A Private Book Title', format: 'epub' },
  },
}));

vi.mock('../../../contexts/ReadingSessionContext', () => ({
  useReadingSession: () => readingState,
}));

vi.mock('../../../services/analytics', () => ({
  default: { trackEvent: vi.fn() },
}));

vi.mock('../../../services/readingJourney', () => ({
  trackResumeSelected: vi.fn(),
}));

const severeViolations = (results) => results.violations.filter(
  ({ impact }) => impact === 'critical' || impact === 'serious'
);

describe('Phase 2 navigation contract', () => {
  it('renders exactly five primary destinations and resolves Reading to the active book', () => {
    render(
      <MemoryRouter initialEntries={['/notes']}>
        <Phase2NavigationRail collapsed={false} onCollapseChange={() => {}} onMore={() => {}} />
      </MemoryRouter>
    );

    const nav = screen.getByRole('navigation', { name: 'Primary' });
    for (const label of ['Home', 'Library', 'Reading', 'Notes', 'Progress']) {
      expect(within(nav).getByRole('link', { name: label })).toBeInTheDocument();
    }
    expect(within(nav).getByRole('link', { name: 'Reading' })).toHaveAttribute('href', '/reading/book-42');
    expect(within(nav).getByRole('button', { name: 'More' })).toBeInTheDocument();
  });

  it('keeps the compact navigation at five destinations', () => {
    render(
      <MemoryRouter initialEntries={['/library']}>
        <Phase2MobileNavigation />
      </MemoryRouter>
    );
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getAllByRole('link')).toHaveLength(5);
    expect(within(nav).getByRole('link', { name: 'Library' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Reading' })).toHaveAttribute('href', '/reading/book-42');
  });

  it('renders a designed missing-cover state without making it interactive', async () => {
    const { container } = render(<BookCover book={{ title: 'The Long Way Home', author: 'Reader' }} />);
    expect(screen.getByTestId('missing-book-cover')).toHaveTextContent('TL');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(severeViolations(results)).toEqual([]);
  });
});
