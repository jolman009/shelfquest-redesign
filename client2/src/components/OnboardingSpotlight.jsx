// src/components/OnboardingSpotlight.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MD3Button, MD3Checkbox, MD3Dialog, MD3DialogActions } from './Material3';
import monitoring from '../services/monitoring';

const actionsRow = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 12,
  marginTop: 16,
};

const OnboardingSpotlight = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [autoDismissed, setAutoDismissed] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem('onboarding_spotlight_dismissed') === 'true') {
        setAutoDismissed(true);
        onClose?.();
        return;
      }
    } catch {
      // Silently ignore localStorage errors
    }
    if (isOpen) {
      monitoring.trackFeature('onboarding_spotlight', 'shown');
    }
  }, [onClose, isOpen]);

  if (!isOpen || autoDismissed) return null;

  const handleClose = () => {
    monitoring.trackFeature('onboarding_spotlight', 'dismissed');
    if (dontShowAgain) {
      try { localStorage.setItem('onboarding_spotlight_dismissed', 'true'); } catch {
        // Silently ignore localStorage errors
      }
    }
    onClose?.();
  };

  const go = (path) => {
    monitoring.trackFeature('onboarding_spotlight', 'action_clicked', { path });
    try { localStorage.setItem('onboarding_spotlight_dismissed', 'true'); } catch {
      // Silently ignore localStorage errors
    }
    navigate(path);
    onClose?.();
  };

  return (
    <MD3Dialog
      open={isOpen && !autoDismissed}
      onClose={handleClose}
      title="Welcome to ShelfQuest"
      descriptionId="onboarding-spotlight-description"
      maxWidth="md"
    >
      <p id="onboarding-spotlight-description" className="md-body-medium text-on-surface-variant">
        Quick actions to get started, or open the full guide.
      </p>
      <div style={actionsRow}>
        <MD3Button onClick={() => go('/upload')}>Upload a Book</MD3Button>
        <MD3Button variant="outlined" onClick={() => go('/onboarding')}>Open Onboarding Guide</MD3Button>
        <MD3Button variant="text" onClick={() => go('/library')}>Go to Library</MD3Button>
      </div>
      <MD3Checkbox
        label="Don’t show again"
        checked={dontShowAgain}
        onChange={(e) => setDontShowAgain(e.target.checked)}
      />
      <MD3DialogActions>
        <MD3Button variant="text" onClick={handleClose}>Dismiss</MD3Button>
      </MD3DialogActions>
    </MD3Dialog>
  );
};

export default OnboardingSpotlight;
