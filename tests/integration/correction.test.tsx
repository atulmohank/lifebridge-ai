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
    await user.click(within(option).getByRole('button', { name: /^Use this: / }));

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

describe('corrections edge cases', () => {
  it('keeps an edit made while the update is in flight marked as not yet applied', async () => {
    const api = mockApi({ ok: true, analysis: first });
    let release: ((response: Response) => void) | undefined;
    api.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const user = await startAnalysis();
    await screen.findByText(first.steps[0]?.text ?? '');

    const count = screen.getByLabelText('Number of people');
    await user.clear(count);
    await user.type(count, '4');
    await user.click(screen.getByRole('button', { name: 'Update my plan' }));

    // While waiting, the person changes the number again.
    await user.clear(screen.getByLabelText('Number of people'));
    await user.type(screen.getByLabelText('Number of people'), '6');
    const updated = makeAnalysis({
      fields: { ...first.fields, peopleCount: { value: '4', source: 'user' } },
      steps: [{ text: 'Call 112 and say 4 people are trapped.', source: 'user' }],
    });
    release?.(new Response(JSON.stringify({ ok: true, analysis: updated })));
    await screen.findByText('Call 112 and say 4 people are trapped.');

    expect(requestBody(api, 1)).toMatchObject({ corrections: { peopleCount: '4' } });
    expect(await screen.findAllByText('Outdated')).not.toHaveLength(0);
    expect(screen.getByLabelText('Number of people')).toHaveValue('6');
  });

  it('sends a cleared field as a confirmed unknown', async () => {
    const api = mockApi({ ok: true, analysis: first }, { ok: true, analysis: first });
    const user = await startAnalysis();
    await screen.findByText(first.steps[0]?.text ?? '');

    await user.clear(screen.getByLabelText('Who is affected'));
    await user.click(screen.getByRole('button', { name: 'Update my plan' }));
    await vi.waitFor(() => expect(api).toHaveBeenCalledTimes(2));
    expect(requestBody(api, 1)).toMatchObject({ corrections: { affected: '' } });
  });

  it('keeps an "other" contradiction resolved after re-analysis', async () => {
    const timeConflict = {
      field: 'other' as const,
      summary: 'The time differs',
      options: [
        { value: 'Just now', source: 'text' as const },
        { value: 'Yesterday evening', source: 'image' as const },
      ],
    };
    const withOther = makeAnalysis({ contradictions: [timeConflict] });
    const api = mockApi({ ok: true, analysis: withOther }, { ok: true, analysis: withOther });
    const user = await startAnalysis();
    await screen.findByText('The time differs');

    await user.click(screen.getByRole('button', { name: 'Use this: Just now' }));
    expect(screen.getByText('Resolved')).toBeInTheDocument();
    // The answer has not reached the model yet, so the plan is outdated.
    expect(screen.getAllByText('Outdated').length).toBeGreaterThan(0);

    const count = screen.getByLabelText('Number of people');
    await user.clear(count);
    await user.type(count, '2');
    await user.click(screen.getByRole('button', { name: 'Update my plan' }));
    await vi.waitFor(() => expect(screen.queryByText('Outdated')).not.toBeInTheDocument());
    expect(requestBody(api, 1)).toMatchObject({
      resolutions: [{ conflict: 'The time differs', choice: 'Just now' }],
    });
    expect(screen.getByText('Resolved')).toBeInTheDocument();
  });

  it('never shares the old location after a failed re-analysis', async () => {
    const old = makeAnalysis({
      report: {
        en: 'Fire at Sector 14 market, building behind it.',
        hi: 'Sector 14 market, building behind it पर आग।',
      },
    });
    mockApi(
      { ok: true, analysis: old },
      { ok: false, error: { code: 'rate_limited', retryable: true, message: 'busy' } },
    );
    const user = await startAnalysis();
    await screen.findByText(old.steps[0]?.text ?? '');
    const location = screen.getByLabelText('Location');
    await user.clear(location);
    await user.type(location, 'Sector 41 bus depot');
    await user.click(screen.getByRole('button', { name: 'Update my plan' }));
    expect(await screen.findByText(/Could not update the plan/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Prepare a message for responders' }));
    await user.click(screen.getByRole('button', { name: 'Review before sharing' }));
    const preview = screen.getByLabelText('Preview');
    expect(preview).toHaveTextContent('Location: Sector 41 bus depot');
    expect(preview).not.toHaveTextContent('Sector 14');
    await user.click(screen.getByRole('checkbox', { name: 'Leave out the exact location' }));
    expect(preview).toHaveTextContent('Location: [location withheld]');
    expect(preview).not.toHaveTextContent(/Sector (14|41)/);
  });
});
