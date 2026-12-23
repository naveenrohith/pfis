import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceErrorBoundary } from './WorkspaceErrorBoundary';

function Broken(): never {
  throw new Error('Chart data was malformed');
}

describe('WorkspaceErrorBoundary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps the failure visible and reveals technical detail on request', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <WorkspaceErrorBoundary>
        <Broken />
      </WorkspaceErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('This workspace could not finish loading.');
    expect(screen.getByRole('button', { name: 'Reload workspace' })).toBeInTheDocument();
    expect(screen.queryByText('Chart data was malformed')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Technical detail' }));
    expect(screen.getByText('Chart data was malformed')).toBeInTheDocument();
  });
});
