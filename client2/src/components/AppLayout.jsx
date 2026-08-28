import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import PremiumNavigation from './navigation/PremiumNavigation';
import MobileNavigation from './navigation/MobileNavigation';
import PremiumHeader from './navigation/PremiumHeader';
import { useMaterial3Theme } from '../contexts/Material3ThemeContext';
import { useEntitlements } from '../contexts/EntitlementsContext';
import GlobalSearch from './GlobalSearch';
import { useGlobalSearch } from '../hooks/useGlobalSearch';
import './AppLayout.css';
import MD3Footer from './MD3Footer';
import ChatGuide from './ChatGuide/ChatGuide';
import useRedesignFlags from '../hooks/useRedesignFlags';
import Phase2NavigationRail from './navigation/Phase2NavigationRail';
import Phase2MobileNavigation from './navigation/Phase2MobileNavigation';
import Phase2Header from './navigation/Phase2Header';
import MoreUtilitySheet from './navigation/MoreUtilitySheet';
import NavigationChangeNotice from './navigation/NavigationChangeNotice';
import useMotivationStyle from '../hooks/useMotivationStyle';

const AppLayout = () => {
  const { actualTheme } = useMaterial3Theme();
  useEntitlements();
  const { pathname } = useLocation();
  const redesignFlags = useRedesignFlags();
  const { motivationStyle } = useMotivationStyle();
  const { isOpen, openSearch, closeSearch, navigateToResult } = useGlobalSearch();
  const [navCollapsed, setNavCollapsed] = useState(false); // false = expanded = 280px
  const [moreOpen, setMoreOpen] = useState(false);

  const inReader = /^\/(?:read|reading)\/[^/]+$/.test(pathname);
  const phase2Shell = redesignFlags.shell_v2;

  const layoutClasses = [
    'premium-app-layout',
    actualTheme === 'dark' ? 'dark' : '',
    navCollapsed ? 'nav-collapsed' : 'nav-expanded',
    inReader ? 'reader-mode' : '',
    phase2Shell ? 'shell-v2' : 'shell-v1'
  ].filter(Boolean).join(' ');

  return (
    <div className={layoutClasses} data-motivation-style={motivationStyle}>
      <a href="#main" className="skip-link">Skip to main content</a>
      {!inReader && (
        <aside className="navigation-pane" data-collapsed={navCollapsed}>
          {phase2Shell ? (
            <Phase2NavigationRail
              collapsed={navCollapsed}
              onCollapseChange={setNavCollapsed}
              onMore={() => setMoreOpen(true)}
            />
          ) : (
            <PremiumNavigation
              isCollapsed={navCollapsed}
              onCollapseChange={setNavCollapsed}
            />
          )}
        </aside>
      )}

      <div className="content-area">
        {!inReader && (phase2Shell
          ? <Phase2Header onSearch={openSearch} onMore={() => setMoreOpen(true)} />
          : <PremiumHeader onSearch={openSearch} />)}
        {/* Premium inline CTA now lives in header; removing banner card */}

        <main id="main" className="page-content">
          <Outlet />
        </main>

        {/* App footer spans full content width */}
        {!inReader && !phase2Shell && <MD3Footer />}
      </div>

      {/* Mobile Bottom Navigation - Self-contained with viewport detection */}
      {!inReader && (phase2Shell ? <Phase2MobileNavigation /> : <MobileNavigation />)}

      {/* Global Search Components */}
      <GlobalSearch
        isOpen={isOpen}
        onClose={closeSearch}
        onNavigateToResult={navigateToResult}
      />

      {/* Footer moved inside content-area to avoid grid column clipping */}

      {/* Debug indicator - shows when service worker is disabled */}
      {import.meta.env.VITE_ENABLE_SERVICE_WORKER === 'false' && (
        <div style={{ position: 'fixed', bottom: 8, left: 8, fontSize: 12, opacity: 0.7, background: '#000', color: '#fff', padding: '4px 8px', borderRadius: 6 }}>
          SW disabled
        </div>
      )}

      {/* Feature-flagged in-app guide chatbot */}
      {!inReader && !phase2Shell && <ChatGuide />}

      {phase2Shell && (
        <>
          <MoreUtilitySheet open={moreOpen} onClose={() => setMoreOpen(false)} />
          <NavigationChangeNotice />
        </>
      )}
    </div>
  );
};

export default AppLayout;
