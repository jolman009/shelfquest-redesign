import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { BookOpenText, ChartNoAxesCombined, Home, LibraryBig, NotebookPen } from 'lucide-react';
import { useReadingSession } from '../../contexts/ReadingSessionContext';
import analyticsService from '../../services/analytics';
import { trackResumeSelected } from '../../services/readingJourney';
import { getReadingDestination } from '../../utils/readingResume';

const Phase2MobileNavigation = () => {
  const { pathname } = useLocation();
  const { activeSession } = useReadingSession();
  const destinations = [
    { key: 'home', label: 'Home', path: '/home', Icon: Home },
    { key: 'library', label: 'Library', path: '/library', Icon: LibraryBig },
    { key: 'reading', label: 'Reading', path: getReadingDestination(activeSession), Icon: BookOpenText },
    { key: 'notes', label: 'Notes', path: '/notes', Icon: NotebookPen },
    { key: 'progress', label: 'Progress', path: '/progress', Icon: ChartNoAxesCombined },
  ];

  const isActive = (key) => {
    if (key === 'home') return pathname === '/home' || pathname === '/dashboard';
    if (key === 'reading') return pathname.startsWith('/reading') || pathname.startsWith('/read/');
    return pathname === `/${key}` || pathname.startsWith(`/${key}/`);
  };

  const trackDestination = (destination) => {
    analyticsService.trackEvent('navigation_selected', {
      category: 'core_funnel',
      source: 'mobile_bar',
      destination: destination.key,
      route_template: destination.key === 'reading' ? '/reading' : destination.path,
      has_active_book: Boolean(activeSession?.book?.id),
    });
    if (destination.key === 'reading' && activeSession?.book?.id) {
      trackResumeSelected({
        source: 'mobile_navigation',
        bookFormat: activeSession.book.format || 'unknown',
      });
    }
  };

  return (
    <nav className="phase2-mobile-nav" aria-label="Primary">
      {destinations.map((destination) => {
        const active = isActive(destination.key);
        const Icon = destination.Icon;
        return (
          <NavLink
            key={destination.key}
            to={destination.path}
            className={`phase2-mobile-nav__destination ${active ? 'is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => trackDestination(destination)}
          >
            <span className="phase2-mobile-nav__indicator"><Icon size={22} strokeWidth={active ? 2.5 : 2} /></span>
            <span>{destination.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
};

export default Phase2MobileNavigation;
