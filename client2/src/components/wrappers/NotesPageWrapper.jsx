import React from 'react';
import { Material3ThemeProvider } from '../../contexts/Material3ThemeContext';
import { MD3SnackbarProvider } from '../Material3';
import EnhancedNotesPage from '../../pages/EnhancedNotesPage';
import NotesPage2026 from '../../pages/NotesPage2026';
import useRedesignFlags from '../../hooks/useRedesignFlags';


const NotesPageWrapper = () => {
  const redesignFlags = useRedesignFlags();
  return (
    <Material3ThemeProvider defaultTheme="auto">
      <MD3SnackbarProvider>
        {redesignFlags.reader_notes_v2 ? <NotesPage2026 /> : <EnhancedNotesPage />}
      </MD3SnackbarProvider>
    </Material3ThemeProvider>
  );
};

export default NotesPageWrapper;
