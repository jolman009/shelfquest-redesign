import React, { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import MD3Dialog from '../MD3Dialog';
import MD3TextField from '../MD3TextField';
import MD3Snackbar from '../MD3Snackbar';
import { MD3MenuItem } from '../MD3Menu';

const severeViolations = (results) => results.violations.filter(
  ({ impact }) => impact === 'critical' || impact === 'serious'
);

function DialogHarness() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open preferences</button>
      <MD3Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Reading preferences"
        descriptionId="reading-preferences-description"
      >
        <p id="reading-preferences-description">Choose how reading sessions behave.</p>
        <label htmlFor="session-name">Session name</label>
        <input id="session-name" />
        <button type="button" onClick={() => setOpen(false)}>Save preferences</button>
      </MD3Dialog>
    </>
  );
}

describe('Phase 1 primitive contract', () => {
  it('traps dialog focus, supports Escape, and restores the opener', async () => {
    render(<DialogHarness />);
    const opener = screen.getByRole('button', { name: 'Open preferences' });
    opener.focus();
    fireEvent.click(opener);

    const dialog = await screen.findByRole('dialog', { name: 'Reading preferences' });
    const input = screen.getByRole('textbox', { name: /session name/i });
    const save = screen.getByRole('button', { name: 'Save preferences' });
    await waitFor(() => expect(input).toHaveFocus());

    save.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(input).toHaveFocus();

    fireEvent.focus(input);
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(save).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('renders menu items as native buttons', () => {
    const onClick = vi.fn();
    render(<MD3MenuItem onClick={onClick}>Open book</MD3MenuItem>);
    const item = screen.getByRole('menuitem', { name: 'Open book' });
    expect(item.tagName).toBe('BUTTON');
    fireEvent.click(item);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('associates and announces field errors', () => {
    render(
      <MD3TextField
        label="Email"
        value="invalid"
        onChange={() => {}}
        error
        errorText="Enter a valid email address."
      />
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    const error = screen.getByRole('alert');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-errormessage', error.id);
    expect(input.getAttribute('aria-describedby')).toContain(error.id);
  });

  it('uses assertive alert semantics for error snackbars', async () => {
    render(<MD3Snackbar open variant="error" message="Upload failed" duration={0} />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('aria-live', 'assertive');
    expect(alert).toHaveAttribute('aria-atomic', 'true');
  });

  it('has no critical or serious axe violations in the dialog primitive', async () => {
    render(
      <MD3Dialog
        open
        onClose={() => {}}
        title="Confirm upload"
        descriptionId="confirm-upload-description"
      >
        <p id="confirm-upload-description">Confirm the selected file.</p>
        <button type="button">Confirm</button>
      </MD3Dialog>
    );
    const results = await axe(document.body, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(severeViolations(results)).toEqual([]);
  });
});
