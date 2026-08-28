import React, { useRef, useState } from 'react';
import { Bell, BellRing, Search } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import IconButton from '../ui/IconButton';
import NotificationPanel from '../notifications/NotificationPanel';

const getTitle = (pathname) => {
  if (pathname === '/home' || pathname === '/dashboard') return 'Home';
  if (pathname.startsWith('/library')) return 'Library';
  if (pathname.startsWith('/reading') || pathname.startsWith('/read/')) return 'Reading';
  if (pathname.startsWith('/notes')) return 'Notes';
  if (pathname.startsWith('/progress')) return 'Progress';
  return 'ShelfQuest';
};

const getInitials = (name = '') => name
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((word) => word[0]?.toUpperCase())
  .join('') || 'R';

const Phase2Header = ({ onSearch, onMore }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationButtonRef = useRef(null);

  return (
    <header className="phase2-header">
      <button type="button" className="phase2-header__brand" onClick={() => navigate('/home')} aria-label="ShelfQuest Home">
        <img src="/ShelfQuest_logo_v3.png" alt="" width="36" height="36" />
        <span className="phase2-header__wordmark">ShelfQuest</span>
      </button>

      <p className="phase2-header__title">{getTitle(pathname)}</p>

      <div className="phase2-header__actions">
        <IconButton label="Search" onClick={onSearch}><Search size={21} /></IconButton>
        <div className="phase2-header__notification">
          <IconButton
            ref={notificationButtonRef}
            label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            aria-expanded={notificationsOpen}
            onClick={() => setNotificationsOpen((open) => !open)}
          >
            {unreadCount > 0 ? <BellRing size={21} /> : <Bell size={21} />}
          </IconButton>
          {unreadCount > 0 && <span className="phase2-header__badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
          {notificationsOpen && (
            <NotificationPanel
              onClose={() => setNotificationsOpen(false)}
              returnFocusRef={notificationButtonRef}
            />
          )}
        </div>
        <button type="button" className="phase2-header__account" onClick={onMore} aria-label="Account and more" data-testid="user-menu">
          <span>{getInitials(user?.name)}</span>
        </button>
      </div>
    </header>
  );
};

export default Phase2Header;
