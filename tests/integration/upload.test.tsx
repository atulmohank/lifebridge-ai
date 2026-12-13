import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';

afterEach(() => vi.restoreAllMocks());

function fileInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[type="file"][accept^="audio"]');
  if (!input) throw new Error('audio input missing');
  return input;
}

describe('audio upload', () => {
  it('is a visible, keyboard-operable button that opens the file picker', async () => {
    const user = userEvent.setup();
    render(<App />);
    const upload = screen.getByRole('button', { name: 'Upload audio file' });
    const open = vi.spyOn(fileInput(), 'click');

    upload.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(open).toHaveBeenCalledTimes(2);
    // The hidden input is not a separate tab stop.
    expect(fileInput().tabIndex).toBe(-1);
  });

  it('announces an invalid file, ties the error to the button, and clears it on a valid one', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<App />);
    const upload = screen.getByRole('button', { name: 'Upload audio file' });

    await user.upload(fileInput(), new File(['x'], 'notes.txt', { type: 'text/plain' }));
    const alert = await screen.findByRole('alert');
    expect(upload).toHaveAttribute('aria-describedby', alert.id);

    await user.upload(fileInput(), new File(['abc'], 'note.mp3', { type: 'audio/mpeg' }));
    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(upload).not.toHaveAttribute('aria-describedby');
  });
});
