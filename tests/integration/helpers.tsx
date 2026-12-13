import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../../src/App';
import type { AnalyzeResponse } from '../../shared/schema';

export type FetchMock = ReturnType<typeof vi.fn<typeof fetch>>;

/** Queues API responses in order; records every request body. */
export function mockApi(...responses: AnalyzeResponse[]): FetchMock {
  const fetchMock = vi.fn<typeof fetch>();
  for (const body of responses) {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body)));
  }
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export function requestBody(fetchMock: FetchMock, call: number): Record<string, unknown> {
  const init = fetchMock.mock.calls[call]?.[1];
  const parsed: unknown = JSON.parse(typeof init?.body === 'string' ? init.body : '{}');
  return typeof parsed === 'object' && parsed !== null
    ? Object.fromEntries(Object.entries(parsed))
    : {};
}

/** Renders the app, types a description and asks for the next step. */
export async function startAnalysis(text = 'Aag lagi hai, 3 log fanse hain') {
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByLabelText('Describe the situation'), text);
  await user.click(screen.getByRole('button', { name: 'Get my next step' }));
  return user;
}
