import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DashboardUiProvider, useDashboardUi } from './DashboardUiContext';
import { useGlobalShortcuts } from './useGlobalShortcuts';

function Harness() {
  useGlobalShortcuts();
  const { activeWorkspace, quickAddOpen, shortcutsOpen } = useDashboardUi();
  return (
    <>
      <input aria-label="Search field" />
      <span data-testid="workspace">{activeWorkspace}</span>
      <span data-testid="quick-add">{String(quickAddOpen)}</span>
      <span data-testid="shortcuts">{String(shortcutsOpen)}</span>
    </>
  );
}

function renderHarness() {
  Element.prototype.scrollIntoView = () => undefined;
  return render(
    <DashboardUiProvider>
      <Harness />
    </DashboardUiProvider>,
  );
}

describe('global keyboard shortcuts', () => {
  it('navigates with g followed by a destination key', () => {
    renderHarness();
    fireEvent.keyDown(document.body, { key: 'g' });
    fireEvent.keyDown(document.body, { key: 'p' });
    expect(screen.getByTestId('workspace')).toHaveTextContent('plan');
  });

  it('opens quick add and the shortcut help', () => {
    renderHarness();
    fireEvent.keyDown(document.body, { key: 'n' });
    fireEvent.keyDown(document.body, { key: '?' });
    expect(screen.getByTestId('quick-add')).toHaveTextContent('true');
    expect(screen.getByTestId('shortcuts')).toHaveTextContent('true');
  });

  it('ignores keys typed into form fields or with modifiers', () => {
    renderHarness();
    const input = screen.getByLabelText('Search field');
    fireEvent.keyDown(input, { key: 'n' });
    fireEvent.keyDown(document.body, { key: 'n', ctrlKey: true });
    expect(screen.getByTestId('quick-add')).toHaveTextContent('false');
  });
});
