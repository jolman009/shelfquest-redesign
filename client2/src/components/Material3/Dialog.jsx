import React from 'react';
import MD3Dialog from './MD3Dialog';

// Material 3 Dialog
export const Dialog = ({ 
  open, 
  onClose, 
  title, 
  content, 
  actions 
}) => {
  return (
    <MD3Dialog open={open} onClose={onClose} title={title} actions={actions}>
      {content}
    </MD3Dialog>
  );
};

export default Dialog;
