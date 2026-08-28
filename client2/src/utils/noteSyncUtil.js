// src/utils/noteSyncUtil.js
// Utility for syncing pending notes saved locally when auth/network was unavailable

import API from '../config/api';
import { NOTE_SAVE_STATES, NOTE_SYNC_EVENT } from './noteSyncState';

const announceSyncState = (state, detail = {}) => {
  window.dispatchEvent(new CustomEvent(NOTE_SYNC_EVENT, { detail: { state, ...detail } }));
};

/**
 * Sync pending notes from localStorage to backend
 * Called after successful login or when network is restored
 * @returns {Object} { synced: number, failed: number, errors: Array }
 */
export const syncPendingNotes = async () => {
  try {
    const pendingNotes = JSON.parse(localStorage.getItem('pendingNotes') || '[]');

    if (pendingNotes.length === 0) {
      console.warn('📝 No pending notes to sync');
      return { synced: 0, failed: 0, errors: [] };
    }

    console.warn(`📝 Syncing ${pendingNotes.length} pending notes...`);
    announceSyncState(NOTE_SAVE_STATES.SYNCING);

    const results = {
      synced: 0,
      failed: 0,
      errors: []
    };

    // Sync each note
    for (const pendingNote of pendingNotes) {
      try {
        // Remove our tracking fields before sending to API
        const { timestamp, status: _status, ...noteData } = pendingNote;

        const response = await API.post('/notes', noteData, {
          timeout: 10000
        });

        console.warn(`✅ Synced note from ${timestamp}:`, response.data.id);
        announceSyncState(NOTE_SAVE_STATES.SYNCED, { bookId: noteData.book_id || null });
        results.synced++;
      } catch (error) {
        console.error(`❌ Failed to sync note:`, error);
        results.failed++;
        results.errors.push({
          note: pendingNote,
          error: error.message
        });
        announceSyncState(NOTE_SAVE_STATES.FAILED, { bookId: pendingNote.book_id || null });
      }
    }

    // Clear successfully synced notes
    if (results.synced > 0) {
      if (results.failed === 0) {
        // All synced - clear all
        localStorage.removeItem('pendingNotes');
        console.warn(`✅ All ${results.synced} pending notes synced successfully`);
      } else {
        // Some failed - keep only the failed ones
        const failedNotes = results.errors.map(e => e.note);
        localStorage.setItem('pendingNotes', JSON.stringify(failedNotes));
        console.warn(`⚠️ ${results.synced} synced, ${results.failed} failed`);
      }
    }

    return results;
  } catch (error) {
    console.error('❌ Error during note sync:', error);
    announceSyncState(NOTE_SAVE_STATES.FAILED);
    return {
      synced: 0,
      failed: 0,
      errors: [{ error: error.message }]
    };
  }
};

/**
 * Get count of pending notes
 * @returns {number} Number of pending notes
 */
export const getPendingNotesCount = () => {
  try {
    const pendingNotes = JSON.parse(localStorage.getItem('pendingNotes') || '[]');
    return pendingNotes.length;
  } catch (error) {
    console.error('Error reading pending notes:', error);
    return 0;
  }
};

/**
 * Clear all pending notes (use with caution)
 */
export const clearPendingNotes = () => {
  localStorage.removeItem('pendingNotes');
  console.warn('🗑️ Cleared all pending notes');
};
