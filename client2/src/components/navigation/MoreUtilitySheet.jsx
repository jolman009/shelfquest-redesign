import React from 'react';
import {
  CircleHelp,
  Compass,
  Crown,
  GraduationCap,
  LogOut,
  MessageSquareText,
  Moon,
  Settings,
  Sun,
  UserRound,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useEntitlements } from '../../contexts/EntitlementsContext';
import { useMaterial3Theme } from '../../contexts/Material3ThemeContext';
import useRedesignFlags from '../../hooks/useRedesignFlags';
import BottomSheet from '../BottomSheet';
import { MD3MenuDivider, MD3MenuItem } from '../Material3';

const MoreUtilitySheet = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { actualTheme, toggleTheme } = useMaterial3Theme();
  const { isPremium, openPremiumModal } = useEntitlements();
  const redesignFlags = useRedesignFlags();

  const go = (path) => {
    onClose?.();
    navigate(path);
  };

  const handleLogout = async () => {
    onClose?.();
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <BottomSheet isOpen={open} onClose={onClose} title="Account and more" height="large" className="phase2-more-sheet">
      <div className="phase2-more-sheet__account">
        <span className="phase2-more-sheet__avatar" aria-hidden="true">{user?.name?.[0]?.toUpperCase() || 'R'}</span>
        <div>
          <strong>{user?.name || 'Reader'}</strong>
          <span>{user?.email || ''}</span>
        </div>
      </div>

      <div role="menu" aria-label="Account and utility options">
        <MD3MenuItem icon={<UserRound size={20} aria-hidden="true" />} onClick={() => go('/profile')}>Profile</MD3MenuItem>
        <MD3MenuItem icon={<Settings size={20} aria-hidden="true" />} onClick={() => go('/settings')}>Settings</MD3MenuItem>
        {redesignFlags.quest_guide_v1 && (
          <MD3MenuItem icon={<Compass size={20} aria-hidden="true" />} onClick={() => go('/guide')}>ShelfQuest Guide</MD3MenuItem>
        )}
        <MD3MenuItem
          icon={actualTheme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          onClick={toggleTheme}
        >
          {actualTheme === 'dark' ? 'Light mode' : 'Dark mode'}
        </MD3MenuItem>
        {!isPremium && (
          <MD3MenuItem icon={<Crown size={20} aria-hidden="true" />} onClick={() => { onClose?.(); openPremiumModal(); }}>
            Go Premium
          </MD3MenuItem>
        )}
        <MD3MenuDivider />
        <MD3MenuItem icon={<CircleHelp size={20} aria-hidden="true" />} onClick={() => go('/help')}>Help and FAQ</MD3MenuItem>
        <MD3MenuItem icon={<MessageSquareText size={20} aria-hidden="true" />} onClick={() => go('/feedback')}>Send feedback</MD3MenuItem>
        <MD3MenuItem
          icon={<GraduationCap size={20} aria-hidden="true" />}
          onClick={() => {
            window.dispatchEvent(new CustomEvent('showTutorial'));
            onClose?.();
          }}
        >
          Tutorial
        </MD3MenuItem>
        <MD3MenuDivider />
        <MD3MenuItem
          icon={<LogOut size={20} aria-hidden="true" />}
          className="md3-menu-item--destructive"
          data-testid="logout-button"
          onClick={handleLogout}
        >
          Sign out
        </MD3MenuItem>
      </div>
    </BottomSheet>
  );
};

export default MoreUtilitySheet;
