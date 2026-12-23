import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { WorkspaceHeader } from '@/components/system/WorkspaceHeader';
import { PLAN_VIEWS, planViewFromSection } from './PlanModel';

const scrollTo = vi.fn();
vi.mock('@/app/DashboardUiContext', () => ({
  useDashboardUi: () => ({ activeSection: 'cards', scrollTo }),
}));

describe('Plan navigation', () => {
  it('retains native links and pushes each destination into history', () => {
    render(<WorkspaceHeader title="Plan" views={PLAN_VIEWS} />);
    const ids = [
      'cash-plan',
      'networth',
      'cards',
      'obligations',
      'analytics',
      'budgets',
      'liabilities',
      'household',
    ];
    expect(screen.getAllByRole('link')).toHaveLength(ids.length);
    for (const id of ids) {
      expect(planViewFromSection(id)).toBe(id);
      const link = screen
        .getAllByRole('link')
        .find((link) => link.getAttribute('href') === '#' + id)!;
      expect(link.getAttribute('aria-current')).toBe(id === 'cards' ? 'page' : null);
      fireEvent.click(link);
      expect(scrollTo).toHaveBeenLastCalledWith(id, 'push');
    }
  });
  it('defaults to the cash plan', () => expect(planViewFromSection('overview')).toBe('cash-plan'));
});
