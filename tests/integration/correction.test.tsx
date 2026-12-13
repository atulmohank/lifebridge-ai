import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeAnalysis } from '../fixtures';
import { mockApi, requestBody, startAnalysis } from './helpers';

afterEach(() => vi.unstubAllGlobals());

const first = makeAnalysis();
const corrected = makeAnalysis({
  fields: {
    ...first.fields,
    location: { value: 'Sector 41 bus depot', source: 'user' },
  },
  contradictions: [],
  generalArea: 'Sector 41',
  steps: [{ text: 'Call 112 and report the fire at Sector 41 bus depot.', source: 'user' }],
});

describe('correction and re-analysis', () => {
  it('marks the plan outdated on edit and re-analyses into a consistent hand-off', async () => {
    const api = mockApi({ ok: true, analysis: first }, { ok: true, analysis: corrected });
    const user = await startAnalysis();

    expect(await screen.findByText(first.steps[0]?.text ?? '')).toBeInTheDocument();
    expect(screen.getByText(/Your inputs disagree\. Choose/)).toBeInTheDocument();

    // Resolve the contradiction by picking the forwarded message's location.
    const option = screen.getByText('Sector 41 bus depot').closest('li');
    if (!option) throw new Error('option missing');
    await user.click(within(option).getByRole('button', { name: 'Use this' }));

    expect(screen.getAllByText('Outdated').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Location')).toHaveValue('Sector 41 bus depot');

    await user.click(screen.getByRole('button', { name: 'Update my plan' }));
    expect(await screen.findByText(corrected.steps[0]?.text ?? '')).toBeInTheDocument();
    expect(requestBody(api, 1)).toMatchObject({
      corrections: { location: 'Sector 41 bus depot' },
    });
    expect(screen.queryByText('Outdated')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Prepare a message for responders' }));
    expect(
      await screen.findByText(/I'm reporting an incident near Sector 41 bus depot\./),
    ).toBeInTheDocument();
    expect(screen.getByText(/Sector 41 bus depot के पास/)).toBeInTheDocument();
  });

  it('keeps the correction and flags old steps when re-analysis fails', async () => {
    mockApi(
      { ok: true, analysis: first },
      { ok: false, error: { code: 'rate_limited', retryable: true, message: 'busy' } },
    );
    const user = await startAnalysis();
    await screen.findByText(first.steps[0]?.text ?? '');

    const count = screen.getByLabelText('Number of people');
    await user.clear(count);
    await user.type(count, '5');
    await user.click(screen.getByRole('button', { name: 'Update my plan' }));

    expect(await screen.findByText(/Could not update the plan/)).toBeInTheDocument();
    expect(screen.getByLabelText('Number of people')).toHaveValue('5');
    expect(screen.getByText(first.steps[0]?.text ?? '')).toBeInTheDocument();
    expect(screen.getAllByText('Outdated').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Prepare a message for responders' }));
    expect(await screen.findByText(/Number of people affected: 5\./)).toBeInTheDocument();
  });
});
