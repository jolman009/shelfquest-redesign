// ===============================================
// ENHANCED APP.JSX - PRESERVES ALL YOUR EXISTING FEATURES
// Adds routing while keeping everything you built
// ===============================================
import React, { Suspense, lazy, useEffect } from 'react';
import { initWebVitals } from './utils/webVitals';
import { initOfflineReading } from './utils/offlineInit';
// Temporarily disabled dev monitors
// import PerformanceMonitor from './components/PerformanceMonitor';
// import CacheMonitor from './components/CacheMonitor';

// Modern responsive design tokens (Material Design 3)
import './styles/responsive-tokens.css';
import './styles/foundations.css';

// Import enhanced UX components
import { LoadingSpinner, NetworkStatus } from './components/ui/LoadingStates';
import ErrorBoundary, {
  LibraryErrorBoundary,
  ReaderErrorBoundary,
  UploadErrorBoundary,
  NotesErrorBoundary
} from './components/ui/ErrorBoundary';
import { useNetworkStatus } from './hooks/useNetworkStatus';

// PWA Components
import { InstallPrompt } from './components/PWA';
import OfflineIndicator from './components/OfflineIndicator';

// Sentry testing (development only)
// import SentryTestButton from './components/SentryTestButton.jsx';

// Import performance testing for development
if (process.env.NODE_ENV === 'development') {
  import('./utils/performanceTest');
  import('./utils/integrationTest');
  import('./utils/browserCompatibilityTest');
  import('./utils/mobileResponsivenessTest');
  import('./utils/authTestUtils'); // Auth testing utilities
}
import './styles/md3-unified-colors.css';
import './styles/md3-components.css';
import './styles/library-md3.css';
import './App.css';
import './styles/phase2.css';
import './styles/phase3.css';
import './styles/phase4.css';
import './styles/phase45.css';
import './styles/accessibility.css'; // WCAG AA compliance styles
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { EntitlementsProvider } from './contexts/EntitlementsContext';
import './styles/dashboard-dark-mode-fix.css';
import './styles/themes.css'; // Theme system with 6 unlockable themes
import './styles/sq-design-tokens.css'; // --sq-* bridge for engagement surfaces (additive, theme-aware)
import { loadThemePreference, applyTheme, getDefaultTheme } from './utils/themeUtils';

// Material3 imports - Direct imports from Material3 barrel
import { Material3ThemeProvider, MD3SnackbarProvider } from './components/Material3';

import AppLayout from './components/AppLayout';
import ReadingSessionTimer from './components/ReadingSessionTimer';
import SetupWizardWrapper from './components/onboarding/SetupWizardWrapper';

// Smart conditional provider loading
import ConditionalProviders from './components/providers/ConditionalProviders';
import CookieConsent from './components/legal/CookieConsent';
import NoteSyncListener from './components/NoteSyncListener';
import PremiumModal from './components/premium/PremiumModal';
import AnalyticsRouteObserver from './components/analytics/AnalyticsRouteObserver';
import CompatibilityRedirect from './components/routing/CompatibilityRedirect';
import useRedesignFlags from './hooks/useRedesignFlags';

// Import only critical auth pages directly
import NewLandingPage from './pages/NewLandingPage';
// 🔄 Updated: Import the new MD3 Login and SignUp pages
import LoginV2 from './pages/LoginV2';
import SignUpV2 from './pages/SignUpV2';
import ResetPassword from './components/ResetPassword';
import RequestPasswordReset from './pages/RequestPasswordReset';

// Lazy load all other pages for better performance
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const LibraryPage2026 = lazy(() => import('./pages/LibraryPage2026'));
const ReadingDestinationPage = lazy(() => import('./pages/ReadingDestinationPage'));

const RedesignAwareReadingSessionTimer = () => {
  const redesignFlags = useRedesignFlags();
  return redesignFlags.shell_v2 ? null : <ReadingSessionTimer />;
};
const ProgressPage = lazy(() => import('./pages/ProgressPage'));
const AchievementsPage = lazy(() => import('./pages/AchievementsPage'));
const GoalsPage = lazy(() => import('./pages/GoalsPage'));
const StreakPage = lazy(() => import('./pages/StreakPage'));
const JolmanPressPage = lazy(() => import('./pages/JolmanPressPage'));
const GamificationRulesPage = lazy(() => import('./pages/GamificationRulesPage'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'));
const LibraryPage = lazy(() => import('./pages/LibraryPage'));
const GuidePage = lazy(() => import('./pages/GuidePage'));
const OnboardingGuide = lazy(() => import('./pages/OnboardingGuide'));
const HelpViewer = lazy(() => import('./pages/HelpViewer'));
const HelpFAQPage = lazy(() => import('./pages/HelpFAQPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const DataExport = lazy(() => import('./components/DataExport'));
const PremiumPage = lazy(() =>
  import('./pages/PremiumPage').catch(err => {
    console.error('Failed to load PremiumPage:', err);
    return { default: () => <div>Error loading Premium. Please refresh.</div> };
  })
);

const UploadPageWrapper = lazy(() =>
  import('./components/wrappers/UploadPageWrapper').catch(err => {
    console.error('Failed to load UploadPageWrapper:', err);
    return { default: () => <div>Error loading Upload. Please refresh.</div> };
  })
);

const NotesPageWrapper = lazy(() =>
  import('./components/wrappers/NotesPageWrapper').catch(err => {
    console.error('Failed to load NotesPageWrapper:', err);
    return { default: () => <div>Error loading Notes. Please refresh.</div> };
  })
);

const ClippingsPageWrapper = lazy(() =>
  import('./components/wrappers/ClippingsPageWrapper').catch(err => {
    console.error('Failed to load ClippingsPageWrapper:', err);
    return { default: () => <div>Error loading Clippings. Please refresh.</div> };
  })
);

const RecommendationsPageWrapper = lazy(() =>
  import('./components/wrappers/RecommendationsPageWrapper').catch(err => {
    console.error('Failed to load RecommendationsPageWrapper:', err);
    return { default: () => <div>Error loading Recommendations. Please refresh.</div> };
  })
);

const PricingPage = lazy(() =>
  import('./pages/PricingPage').catch(err => {
    console.error('Failed to load PricingPage:', err);
    return { default: () => <div>Error loading Pricing. Please refresh.</div> };
  })
);

const ReadBookWrapper = lazy(() =>
  import('./components/wrappers/ReadBookWrapper').catch(err => {
    console.error('Failed to load ReadBookWrapper:', err);
    return { default: () => <div>Error loading Reader. Please refresh.</div> };
  })
);

const CollectionsPageWrapper = lazy(() =>
  import('./components/wrappers/CollectionsPageWrapper').catch(err => {
    console.error('Failed to load CollectionsPageWrapper:', err);
    return { default: () => <div>Error loading Collections. Please refresh.</div> };
  })
);

// Legal pages
const PrivacyPolicyPage = lazy(() =>
  import('./pages/legal/PrivacyPolicyPage').catch(err => {
    console.error('Failed to load PrivacyPolicyPage:', err);
    return { default: () => <div>Error loading Privacy Policy. Please refresh.</div> };
  })
);

const TermsOfServicePage = lazy(() =>
  import('./pages/legal/TermsOfServicePage').catch(err => {
    console.error('Failed to load TermsOfServicePage:', err);
    return { default: () => <div>Error loading Terms of Service. Please refresh.</div> };
  })
);

const CookiePolicyPage = lazy(() =>
  import('./pages/legal/CookiePolicyPage').catch(err => {
    console.error('Failed to load CookiePolicyPage:', err);
    return { default: () => <div>Error loading Cookie Policy. Please refresh.</div> };
  })
);

// Contact dialog (modal)
const ContactDialog = lazy(() =>
  import('./pages/ContactDialog').catch(err => {
    console.error('Failed to load ContactDialog:', err);
    return { default: () => <div>Error loading Contact. Please refresh.</div> };
  })
);

// Enhanced Loading Component (now using imported component)
const AppLoadingSpinner = ({ message = "Loading ShelfQuest..." }) => (
  <LoadingSpinner message={message} size="large" variant="primary" />
);

// Protected Layout Component with Outlet
const ProtectedAppLayout = () => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <AppLoadingSpinner message="Verifying authentication..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <AppLayout />;
};

// Main App Routes Handler
const AppRoutes = () => {
  const { user, loading, isAuthenticated } = useAuth();
  const redesignFlags = useRedesignFlags();
  const authenticatedHome = redesignFlags.home_library_v2 ? '/home' : '/dashboard';

  useEffect(() => {
    // Auth state monitoring - removed for production
  }, [user, loading, isAuthenticated]);

  if (loading) {
    return <AppLoadingSpinner message="Initializing ShelfQuest..." />;
  }

  return (
    <>
    <AnalyticsRouteObserver />
    <Routes>
      <Route path="/" element={isAuthenticated ? <Navigate to={authenticatedHome} replace /> : <NewLandingPage />} />
      {/* 🔄 Updated: Use SignUpV2 for both /signup and /register routes */}
      <Route path="/signup" element={isAuthenticated ? <Navigate to={authenticatedHome} replace /> : <SignUpV2 />} />
      {/* Alias /register to /signup for E2E test compatibility */}
      <Route path="/register" element={isAuthenticated ? <Navigate to={authenticatedHome} replace /> : <SignUpV2 />} />
      {/* 🔄 Updated: Route now points to LoginV2 */}
      <Route path="/login" element={isAuthenticated ? <Navigate to={authenticatedHome} replace /> : <LoginV2 />} />
      {/* Request a reset link (collects email) */}
      <Route path="/forgot-password" element={<RequestPasswordReset />} />
      {/* Set a new password using the token from the emailed link */}
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/update-password" element={<ResetPassword />} />
      <Route element={<ProtectedAppLayout />}>
        <Route path="/dashboard" element={redesignFlags.home_library_v2 ? (
          <CompatibilityRedirect to="/home" />
        ) : (
          <ErrorBoundary fallbackComponent="dashboard" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading your dashboard..." />}>
              <DashboardPage />
            </Suspense>
          </ErrorBoundary>
        )} />
        <Route path="/home" element={redesignFlags.home_library_v2 ? (
          <ErrorBoundary fallbackComponent="dashboard" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading Home..." />}>
              <HomePage />
            </Suspense>
          </ErrorBoundary>
        ) : <CompatibilityRedirect to="/dashboard" />} />
        <Route path="/progress" element={
          <ErrorBoundary fallbackComponent="progress" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading your progress..." />}>
              {redesignFlags.progress_ai_v2 ? <ProgressPage /> : <GoalsPage />}
            </Suspense>
          </ErrorBoundary>
        } />
        <Route path="/achievements" element={redesignFlags.progress_ai_v2 ? (
          <CompatibilityRedirect to="/progress?view=achievements" />
        ) : (
          <ErrorBoundary fallbackComponent="achievements" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading your achievements..." />}>
              <AchievementsPage />
            </Suspense>
          </ErrorBoundary>
        )} />
        <Route path="/goals" element={redesignFlags.progress_ai_v2 ? (
          <CompatibilityRedirect to="/progress?view=goals" />
        ) : (
          <ErrorBoundary fallbackComponent="goals" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading your goals..." />}>
              <GoalsPage />
            </Suspense>
          </ErrorBoundary>
        )} />
        <Route path="/streak" element={redesignFlags.progress_ai_v2 ? (
          <CompatibilityRedirect to="/progress?view=overview" />
        ) : (
          <ErrorBoundary fallbackComponent="streak" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading your streak..." />}>
              <StreakPage />
            </Suspense>
          </ErrorBoundary>
        )} />
        <Route path="/library" element={
          <LibraryErrorBoundary>
            <Suspense fallback={<AppLoadingSpinner message="Loading your library..." />}>
              {redesignFlags.home_library_v2 ? <LibraryPage2026 /> : <LibraryPage />}
            </Suspense>
          </LibraryErrorBoundary>
        } />
        <Route path="/profile" element={<CompatibilityRedirect to="/settings?section=profile" />} />
        <Route path="/settings" element={
          <ErrorBoundary fallbackComponent="settings" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading settings..." />}>
              <SettingsPage />
            </Suspense>
          </ErrorBoundary>
        } />
        <Route path="/settings/data-export" element={
          <ErrorBoundary fallbackComponent="data-export" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Preparing data export..." />}>
              <DataExport />
            </Suspense>
          </ErrorBoundary>
        } />
        <Route path="/onboarding" element={
          <ErrorBoundary fallbackComponent="dashboard" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading onboarding..." />}>
              <OnboardingGuide />
            </Suspense>
          </ErrorBoundary>
        } />
        <Route path="/upload" element={redesignFlags.home_library_v2 ? (
          <CompatibilityRedirect to="/library?panel=upload" />
        ) : (
          <UploadErrorBoundary>
            <Suspense fallback={<AppLoadingSpinner message="Preparing upload..." />}>
              <UploadPageWrapper />
            </Suspense>
          </UploadErrorBoundary>
        )} />
        <Route path="/help" element={
          <ErrorBoundary fallbackComponent="dashboard" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading help..." />}>
              <HelpFAQPage />
            </Suspense>
          </ErrorBoundary>
        } />
        <Route path="/help/viewer" element={
          <ErrorBoundary fallbackComponent="dashboard" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading help..." />}>
              <HelpViewer />
            </Suspense>
          </ErrorBoundary>
        } />
        <Route path="/feedback" element={
          <ErrorBoundary fallbackComponent="contact" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading feedback form..." />}>
              <ContactDialog />
            </Suspense>
          </ErrorBoundary>
        } />
        <Route path="/notes" element={
          <NotesErrorBoundary>
            <Suspense fallback={<AppLoadingSpinner message="Loading your notes..." />}>
              <NotesPageWrapper />
            </Suspense>
          </NotesErrorBoundary>
        } />
        <Route path="/clippings" element={redesignFlags.reader_notes_v2 ? (
          <CompatibilityRedirect to="/notes?filter=clippings" />
        ) : (
          <ErrorBoundary fallbackComponent="clippings" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading your clippings..." />}>
              <ClippingsPageWrapper />
            </Suspense>
          </ErrorBoundary>
        )} />
        <Route path="/recommendations" element={redesignFlags.home_library_v2 ? (
          <CompatibilityRedirect to="/library?view=recommended" />
        ) : (
          <ErrorBoundary fallbackComponent="recommendations" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Finding books for you..." />}>
              <RecommendationsPageWrapper />
            </Suspense>
          </ErrorBoundary>
        )} />
        <Route path="/gamification" element={redesignFlags.progress_ai_v2 ? (
          <CompatibilityRedirect to="/progress?view=achievements" />
        ) : (
          <ErrorBoundary fallbackComponent="gamification" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading gamification rules..." />}>
              <GamificationRulesPage />
            </Suspense>
          </ErrorBoundary>
        )} />
        <Route path="/read/:bookId" element={redesignFlags.shell_v2 ? (
          <CompatibilityRedirect to="/reading/:bookId" />
        ) : (
          <ReaderErrorBoundary>
            <Suspense fallback={<AppLoadingSpinner message="Preparing your reading session..." />}>
              <ReadBookWrapper />
            </Suspense>
          </ReaderErrorBoundary>
        )} />
        <Route path="/reading" element={redesignFlags.shell_v2 ? (
          <ErrorBoundary fallbackComponent="library" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Finding your active book..." />}>
              <ReadingDestinationPage />
            </Suspense>
          </ErrorBoundary>
        ) : <CompatibilityRedirect to="/library?status=reading" />} />
        <Route path="/reading/:bookId" element={
          <ReaderErrorBoundary>
            <Suspense fallback={<AppLoadingSpinner message="Preparing your reading session..." />}>
              <ReadBookWrapper />
            </Suspense>
          </ReaderErrorBoundary>
        } />
        <Route path="/guide" element={redesignFlags.quest_guide_v1 ? (
          <ErrorBoundary fallbackComponent="guide" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading ShelfQuest Guide..." />}>
              <GuidePage />
            </Suspense>
          </ErrorBoundary>
        ) : <CompatibilityRedirect to="/notes" />} />
        <Route path="/mentor" element={<CompatibilityRedirect to="/guide" />} />
        <Route path="/leaderboard" element={
          <ErrorBoundary fallbackComponent="leaderboard" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading leaderboard..." />}>
              <LeaderboardPage />
            </Suspense>
          </ErrorBoundary>
        } />
        <Route path="/collections" element={redesignFlags.home_library_v2 ? (
          <CompatibilityRedirect to="/library?view=collections" />
        ) : (
          <ErrorBoundary fallbackComponent="collections" variant="full">
            <Suspense fallback={<AppLoadingSpinner message="Loading your collections..." />}>
              <CollectionsPageWrapper />
            </Suspense>
          </ErrorBoundary>
        )} />
      </Route>

      {/* Public routes - contact opens as modal dialog */}
      <Route path="/contact" element={
        <ErrorBoundary fallbackComponent="contact" variant="full">
          <Suspense fallback={<AppLoadingSpinner message="Opening Contact…" />}>
            <ContactDialog />
          </Suspense>
        </ErrorBoundary>
      } />
      <Route path="/jolman-press" element={
        <ErrorBoundary fallbackComponent="jolman-press" variant="full">
          <Suspense fallback={<AppLoadingSpinner message="Loading Jolman Press..." />}>
            <JolmanPressPage />
          </Suspense>
        </ErrorBoundary>
      } />
      <Route path="/legal/privacy-policy" element={
        <ErrorBoundary fallbackComponent="privacy-policy" variant="full">
          <Suspense fallback={<AppLoadingSpinner message="Loading Privacy Policy..." />}>
            <PrivacyPolicyPage />
          </Suspense>
        </ErrorBoundary>
      } />

      <Route path="/legal/terms-of-service" element={
        <ErrorBoundary fallbackComponent="terms-of-service" variant="full">
          <Suspense fallback={<AppLoadingSpinner message="Loading Terms of Service..." />}>
            <TermsOfServicePage />
          </Suspense>
        </ErrorBoundary>
      } />

      <Route path="/legal/cookie-policy" element={
        <ErrorBoundary fallbackComponent="cookie-policy" variant="full">
          <Suspense fallback={<AppLoadingSpinner message="Loading Cookie Policy..." />}>
            <CookiePolicyPage />
          </Suspense>
        </ErrorBoundary>
      } />

      <Route path="/pricing" element={
        <ErrorBoundary fallbackComponent="pricing" variant="full">
          <Suspense fallback={<AppLoadingSpinner message="Loading Pricing..." />}>
            <PricingPage />
          </Suspense>
        </ErrorBoundary>
      } />

      <Route path="/premium" element={
        <ErrorBoundary fallbackComponent="premium" variant="full">
          <Suspense fallback={<AppLoadingSpinner message="Loading Premium..." />}>
            <PremiumPage />
          </Suspense>
        </ErrorBoundary>
      } />

      <Route path="*" element={<Navigate to={isAuthenticated ? authenticatedHome : "/"} replace />} />
    </Routes>
    </>
  );
};

// Main App Component
const App = () => {
  const { isOnline, isReconnecting } = useNetworkStatus();

  useEffect(() => {
    initWebVitals(); // ✅ keep web vitals monitoring

    // Initialize theme system early (before gamification context loads)
    const savedTheme = loadThemePreference();
    const themeToApply = savedTheme || getDefaultTheme().id;
    const currentMode = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(themeToApply, currentMode);

    // Initialize offline reading system
    initOfflineReading().then(result => {
      if (!result.success) {
        console.warn('⚠️ Offline reading initialization failed:', result.error);
      }
    }).catch(error => {
      console.error('❌ Failed to initialize offline reading:', error);
    });
  }, []);

  return (
    <div className="app">
      <MD3SnackbarProvider>
        <AuthProvider>
          <EntitlementsProvider>
            <Material3ThemeProvider defaultTheme="auto">
              {/* ConditionalProviders only loads gamification/sessions when authenticated */}
              <ConditionalProviders>
                <NetworkStatus isOnline={isOnline} isReconnecting={isReconnecting} />
                <NoteSyncListener />
                <AppRoutes />
                <RedesignAwareReadingSessionTimer />
                {/* Temporarily disabled dev monitors */}
                {/* <PerformanceMonitor /> */}
                {/* <CacheMonitor /> */}
                <SetupWizardWrapper />
                <CookieConsent />
                <PremiumModal />

                {/* PWA Components */}
                <OfflineIndicator />
                <InstallPrompt />

                {/* Sentry Test Button (Development Only) */}
                {/* <SentryTestButton /> */}
              </ConditionalProviders>
            </Material3ThemeProvider>
          </EntitlementsProvider>
        </AuthProvider>
      </MD3SnackbarProvider>
    </div>
  );
};

export default App;
// Test automated deployment
