export const NOTE_SYNC_EVENT = 'shelfquest:note-sync-state';

export const NOTE_SAVE_STATES = Object.freeze({
  IDLE: 'idle',
  SAVING: 'saving',
  SAVED_LOCAL: 'saved-local',
  SYNCING: 'syncing',
  SYNCED: 'synced',
  FAILED: 'failed',
});

export const NOTE_SAVE_LABELS = Object.freeze({
  idle: 'Not saved yet',
  saving: 'Saving…',
  'saved-local': 'Saved on this device',
  syncing: 'Syncing',
  synced: 'Synced',
  failed: 'Sync failed',
});
