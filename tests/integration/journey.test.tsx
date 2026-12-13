import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { makeAnalysis } from '../fixtures';
import { mockApi, startAnalysis } from './helpers';

afterEach(() => vi.unstubAllGlobals());

describe('describe screen', () => {
  it('asks for input instead of sending an empty request', async () => {
    const api = mockApi();
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Get my next step' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Add a few words');
    expect(api).not.toHaveBeenCalled();
  });

  it('always offers Call 112 and switches language', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('link', { name: /Call 112/ })).toHaveAttribute('href', 'tel:112');
    await user.click(screen.getByRole('button', { name: /^हिं\s*हिंदी$/ }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('क्या हो रहा है?');
    expect(document.documentElement.lang).toBe('hi');
  });

  it('loads a fictional example into the composer', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Road accident (English)' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Describe the situation')).toHaveDisplayValue(/Lotus Park/),
    );
    expect(screen.getByRole('checkbox', { name: 'I’m helping someone else' })).toBeChecked();
  });
});

describe('act screen', () => {
  it('shows urgency, the first step, the review panel and verified contacts', async () => {
    mockApi({ ok: true, analysis: makeAnalysis({ heard: 'Aag lagi hai' }) });
    await startAnalysis();
    expect(await screen.findByText('Urgency: Critical')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Do this now' })).toBeInTheDocument();
    expect(screen.getByText('Do not use the lift.')).toBeInTheDocument();
    expect(screen.getByText(/Aag lagi hai$/)).toBeInTheDocument();
    expect(screen.getAllByText('Unverified — confirm with authorities').length).toBeGreaterThan(1);
    expect(screen.getByText('From a forwarded message')).toBeInTheDocument();
    const contacts = screen.getByRole('region', { name: 'Verified emergency contacts' });
    expect(within(contacts).getByRole('link', { name: 'Call 112' })).toHaveAttribute(
      'href',
      'tel:112',
    );
  });

  it('falls back to 112, the original input and contacts when AI fails', async () => {
    const api = mockApi(
      { ok: false, error: { code: 'timeout', retryable: true, message: 'Took too long.' } },
      { ok: true, analysis: makeAnalysis() },
    );
    const user = await startAnalysis('Smoke in the stairwell');
    expect(await screen.findByText('We could not get an AI plan right now')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('The assistant took too long to answer.');
    expect(screen.getByText('Smoke in the stairwell')).toBeInTheDocument();
    expect(screen.getByText('Verified emergency contacts')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Urgency: Critical')).toBeInTheDocument();
    expect(api).toHaveBeenCalledTimes(2);
  });
});

describe('hand off', () => {
  it('reviews before sharing and removes identifying details', async () => {
    mockApi({ ok: true, analysis: makeAnalysis() });
    const user = await startAnalysis();
    const [markFirstDone] = await screen.findAllByRole('button', { name: 'Mark as done' });
    if (!markFirstDone) throw new Error('missing done toggle');
    await user.click(markFirstDone);
    expect(screen.getByRole('button', { name: /^Done at \d\d:\d\d$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Prepare a message for responders' }));
    expect(screen.getByRole('heading', { name: 'What to say on the call' })).toBeInTheDocument();
    const reportCard = screen.getByRole('region', { name: 'Report to share' });
    expect(within(reportCard).getByText(/Actions already taken/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Review before sharing' }));
    const sheet = screen.getByRole('dialog', { name: 'Review before sharing' });
    const preview = within(sheet).getByLabelText('Preview');
    expect(preview).toHaveTextContent('Asha');

    await user.click(within(sheet).getByRole('checkbox', { name: 'Leave out names' }));
    await user.click(within(sheet).getByRole('checkbox', { name: 'Leave out the exact location' }));
    expect(preview).not.toHaveTextContent('Asha');
    expect(preview).not.toHaveTextContent('building behind it');

    await user.click(within(sheet).getByRole('checkbox', { name: 'Add my callback number' }));
    await user.type(within(sheet).getByLabelText('Your callback number'), '98765 43210');
    expect(preview).toHaveTextContent('Callback number: 98765 43210');

    const whatsapp = within(sheet).getByRole('link', { name: 'Share to WhatsApp' });
    expect(whatsapp.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(whatsapp.getAttribute('href')).not.toContain('Asha');

    await user.click(within(sheet).getByRole('button', { name: 'Copy report' }));
    expect(await within(sheet).findByText('Report copied')).toBeInTheDocument();
    // The free-text summary is withheld under privacy, so the name must be absent everywhere.
    const copied = await navigator.clipboard.readText();
    expect(copied).not.toContain('Asha');
    expect(copied).toContain('Summary: left out to protect privacy');

    await user.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.getByText(/I am calling about myself\./)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'I’m helping someone else' }));
    expect(screen.getByText(/I am calling to help someone else\./)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to the plan' }));
    expect(screen.getByRole('heading', { name: 'Do this now' })).toBeInTheDocument();
  });

  it('does not carry a callback number into the next incident', async () => {
    mockApi({ ok: true, analysis: makeAnalysis() }, { ok: true, analysis: makeAnalysis() });
    const user = await startAnalysis('Incident A');
    await user.click(
      await screen.findByRole('button', { name: 'Prepare a message for responders' }),
    );
    await user.click(screen.getByRole('button', { name: 'Review before sharing' }));
    let sheet = screen.getByRole('dialog', { name: 'Review before sharing' });
    await user.click(within(sheet).getByRole('checkbox', { name: 'Add my callback number' }));
    await user.type(within(sheet).getByLabelText('Your callback number'), '98765 43210');

    // Copy, WhatsApp and print all carry the one reviewed report.
    const preview = within(sheet).getByLabelText('Preview');
    const reviewed = preview.textContent ?? '';
    expect(reviewed).toContain('Callback number: 98765 43210');
    const href = within(sheet)
      .getByRole('link', { name: 'Share to WhatsApp' })
      .getAttribute('href');
    expect(decodeURIComponent(href?.replace('https://wa.me/?text=', '') ?? '')).toBe(reviewed);
    expect(document.querySelector('pre.print-only')?.textContent).toBe(reviewed);
    await user.click(within(sheet).getByRole('button', { name: 'Copy report' }));
    expect(await navigator.clipboard.readText()).toBe(reviewed);

    await user.click(within(sheet).getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Start over' }));
    await user.type(screen.getByLabelText('Describe the situation'), 'Incident B');
    await user.click(screen.getByRole('button', { name: 'Get my next step' }));
    await user.click(
      await screen.findByRole('button', { name: 'Prepare a message for responders' }),
    );
    expect(document.querySelector('pre.print-only')?.textContent).not.toContain('98765');

    await user.click(screen.getByRole('button', { name: 'Review before sharing' }));
    sheet = screen.getByRole('dialog', { name: 'Review before sharing' });
    expect(
      within(sheet).getByRole('checkbox', { name: 'Add my callback number' }),
    ).not.toBeChecked();
    expect(within(sheet).getByLabelText('Preview')).not.toHaveTextContent('Callback number');
  });
});
