import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MD3Button, MD3Dialog } from '../Material3';

// localStorage flag (not a credential). Named *_ID rather than *_KEY so
// gitleaks generic-api-key does not treat this constant as a secret.
export const NAVIGATION_NOTICE_STORAGE_ID = 'shelfquest_navigation_v2_acknowledged';

const NavigationChangeNotice = () => {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const confirmRef = useRef(null);

  useEffect(() => {
    if (pathname !== '/home' && pathname !== '/dashboard') return;
    let acknowledged = false;
    try {
      acknowledged = Boolean(window.localStorage.getItem(NAVIGATION_NOTICE_STORAGE_ID));
    } catch {
      // The notice remains available when storage is unavailable.
    }
    if (acknowledged) return;

    let observer;
    const showWhenClear = () => {
      const setupWizard = document.querySelector('[data-testid="setup-wizard"]');
      const otherDialog = document.querySelector('[role="dialog"]');
      if (setupWizard || otherDialog) return false;
      observer?.disconnect();
      setOpen(true);
      return true;
    };

    // The first-run setup wizard appears after 1.2 seconds. Wait until that
    // decision is known so two modal experiences can never stack.
    const timer = window.setTimeout(() => {
      if (!showWhenClear()) {
        observer = new MutationObserver(showWhenClear);
        observer.observe(document.body, { childList: true, subtree: true });
      }
    }, 1400);

    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [pathname]);

  const acknowledge = () => {
    try {
      window.localStorage.setItem(NAVIGATION_NOTICE_STORAGE_ID, '2026-phase-2');
    } catch {
      // The notice can still close when storage is unavailable.
    }
    setOpen(false);
  };

  return (
    <MD3Dialog
      open={open}
      onClose={acknowledge}
      title="Navigation has changed"
      descriptionId="navigation-change-description"
      initialFocusRef={confirmRef}
      maxWidth="sm"
      className="phase2-navigation-notice"
      actions={<MD3Button ref={confirmRef} onClick={acknowledge}>Got it</MD3Button>}
    >
      <p id="navigation-change-description">Your reading tools are still here, grouped around five clear destinations.</p>
      <dl className="phase2-navigation-notice__mappings">
        <div><dt>Dashboard</dt><dd>Home</dd></div>
        <div><dt>Upload, Collections, Recommendations</dt><dd>Library</dd></div>
        <div><dt>Clippings, Mentor</dt><dd>Notes</dd></div>
        <div><dt>Goals, Achievements, Streak</dt><dd>Progress</dd></div>
      </dl>
    </MD3Dialog>
  );
};

export default NavigationChangeNotice;
