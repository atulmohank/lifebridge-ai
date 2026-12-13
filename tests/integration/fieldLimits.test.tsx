import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReviewPanel, type ReviewPanelProps } from '../../src/features/act/ReviewPanel';
import { FIELD_MAX_CHARS } from '../../shared/limits';
import { makeAnalysis } from '../fixtures';

function renderPanel(location: string): void {
  const base = makeAnalysis().fields;
  const props: ReviewPanelProps = {
    fields: { ...base, location: { value: location, source: 'user' } },
    missing: [],
    contradictions: [],
    resolved: [],
    outdated: true,
    reanalysisFailed: false,
    busy: false,
    onEdit: vi.fn(),
    onResolve: vi.fn(),
    onReanalyze: vi.fn(),
  };
  render(<ReviewPanel {...props} />);
}

describe('a fact longer than the API accepts', () => {
  it('is flagged for the person to shorten and blocks the update', () => {
    const long = 'a'.repeat(FIELD_MAX_CHARS.location + 1);
    renderPanel(long);
    const box = screen.getByRole('textbox', { name: 'Location' });
    expect(box).toHaveValue(long);
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAccessibleDescription(/shorten it to 200 characters/);
    expect(screen.getByRole('button', { name: 'Update my plan' })).toBeDisabled();
    expect(screen.getByText(/Shorten the marked answer/)).toBeInTheDocument();
  });

  it('at the limit is accepted as it is', () => {
    renderPanel('a'.repeat(FIELD_MAX_CHARS.location));
    expect(screen.getByRole('textbox', { name: 'Location' })).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('button', { name: 'Update my plan' })).toBeEnabled();
  });
});
