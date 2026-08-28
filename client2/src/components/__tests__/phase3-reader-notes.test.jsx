import React, { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReaderNotesWorkspace from '../ReaderNotesWorkspace';

const save = vi.fn();
const setContent = vi.fn();

vi.mock('../../hooks/useNotesEditor', () => ({
  default: () => ({
    content: 'A source-linked thought',
    setContent,
    tagInput: '',
    setTagInput: vi.fn(),
    isSaving: false,
    saveState: 'synced',
    saveLabel: 'Synced',
    handleSave: save,
    insertTemplate: vi.fn(),
    templates: [
      { id: 'quote', label: 'Quote' },
      { id: 'question', label: 'Question' },
      { id: 'summary', label: 'Summary' },
      { id: 'insight', label: 'Insight' },
    ],
  }),
}));

describe('Phase 3 reader notes workspace', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows automatic source context and a persistent sync state', () => {
    render(
      <ReaderNotesWorkspace
        isOpen
        onClose={vi.fn()}
        book={{ id: 'book-1', title: 'A Book', format: 'pdf' }}
        currentPage={12}
        triggerRef={createRef()}
      />
    );
    expect(screen.getByText('Page 12')).toBeInTheDocument();
    expect(screen.getByText('Linked automatically')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Synced');
  });

  it('offers keyboard-accessible peek, half, and full sheet transitions', () => {
    render(
      <ReaderNotesWorkspace
        isOpen
        onClose={vi.fn()}
        book={{ id: 'book-1', title: 'A Book', format: 'epub' }}
        currentLocator={{ cfi: 'epubcfi(/6/2)', percent: 42 }}
        triggerRef={createRef()}
      />
    );
    const workspace = screen.getByTestId('reader-notes-workspace');
    expect(workspace).toHaveClass('is-half');
    fireEvent.click(screen.getByRole('button', { name: 'Expand note sheet' }));
    expect(workspace).toHaveClass('is-full');
    fireEvent.click(screen.getByRole('button', { name: 'Reduce note sheet' }));
    expect(workspace).toHaveClass('is-half');
    fireEvent.click(screen.getByRole('button', { name: 'Reduce note sheet' }));
    expect(workspace).toHaveClass('is-peek');
  });

  it('supports Escape, restores the trigger, and saves without closing the reader', () => {
    const onClose = vi.fn();
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    const triggerRef = { current: trigger };
    render(
      <ReaderNotesWorkspace
        isOpen
        onClose={onClose}
        book={{ id: 'book-1', title: 'A Book', format: 'pdf' }}
        currentPage={3}
        triggerRef={triggerRef}
      />
    );
    fireEvent.submit(screen.getByRole('button', { name: 'Save note' }).closest('form'));
    expect(save).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});
