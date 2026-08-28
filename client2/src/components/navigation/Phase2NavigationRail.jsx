import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BookOpenText,
  ChartNoAxesCombined,
  Ellipsis,
  Home,
  LibraryBig,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useReadingSession } from '../../contexts/ReadingSessionContext';
import analyticsService from '../../services/analytics';
import { trackResumeSelected } from '../../services/readingJourney';
import { getReadingDestination } from '../../utils/readingResume';
import IconButton from '../ui/IconButton';

const Phase2NavigationRail = ({ collapsed, onCollapseChange, onMore }) => {
  const { pathname } = useLocation();
  const { activeSession } = useReadingSession();
  const readingPath = getReadingDestination(activeSession);

  const destinations = [
    { key: 'home', label: 'Home', path: '/home', Icon: Home },
    { key: 'library', label: 'Library', path: '/library', Icon: LibraryBig },
    { key: 'reading', label: 'Reading', path: readingPath, Icon: BookOpenText },
    { key: 'notes', label: 'Notes', path: '/notes', Icon: NotebookPen },
    { key: 'progress', label: 'Progress', path: '/progress', Icon: ChartNoAxesCombined },
  ];

  const isDestinationActive = (key) => {
    if (key === 'home') return pathname === '/home' || pathname === '/dashboard';
    if (key === 'reading') return pathname.startsWith('/reading') || pathname.startsWith('/read/');
    return pathname === `/${key}` || pathname.startsWith(`/${key}/`);
  };

  const trackDestination = (destination) => {
    analyticsService.trackEvent('navigation_selected', {
      category: 'core_funnel',
      source: collapsed ? 'desktop_rail_collapsed' : 'desktop_rail',
      destination: destination.key,
      route_template: destination.key === 'reading' ? '/reading' : destination.path,
      has_active_book: Boolean(activeSession?.book?.id),
    });

    if (destination.key === 'reading' && activeSession?.book?.id) {
      trackResumeSelected({
        source: 'desktop_navigation',
        bookFormat: activeSession.book.format || 'unknown',
      });
    }
  };

  return (
    <nav className={`phase2-rail ${collapsed ? 'phase2-rail--collapsed' : ''}`} aria-label="Primary">
      <div className="phase2-rail__brand-row">
        <NavLink to="/home" className="phase2-rail__brand" aria-label="ShelfQuest Home">
          <img src="/ShelfQuest_logo_v3.png" alt="" width="40" height="40" />
          {!collapsed && <span>ShelfQuest</span>}
        </NavLink>
        <IconButton
          label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          className="phase2-rail__collapse"
          onClick={() => onCollapseChange?.(!collapsed)}
        >
          {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        </IconButton>
      </div>

      <div className="phase2-rail__destinations">
        {destinations.map((destination) => {
          const active = isDestinationActive(destination.key);
          const Icon = destination.Icon;
          return (
            <NavLink
              key={destination.key}
              to={destination.path}
              className={`phase2-rail__destination ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => trackDestination(destination)}
            >
              <span className="phase2-rail__icon"><Icon size={22} strokeWidth={active ? 2.4 : 2} /></span>
              {!collapsed && <span>{destination.label}</span>}
            </NavLink>
          );
        })}
      </div>

      <button type="button" className="phase2-rail__destination phase2-rail__more" onClick={onMore}>
        <span className="phase2-rail__icon"><Ellipsis size={22} /></span>
        {!collapsed && <span>More</span>}
      </button>
    </nav>
  );
};

export default Phase2NavigationRail;
