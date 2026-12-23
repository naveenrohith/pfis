import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WhyItChangedPanel } from './WhyItChangedPanel';

const { scrollTo, workspace } = vi.hoisted(() => ({
  scrollTo: vi.fn(),
  workspace: {
    sufficiency: 'high' as 'low' | 'medium' | 'high',
    insights: [] as Array<{ title: string; description: string; severity: string }>,
  },
}));

vi.mock('@/app/DashboardUiContext', () => ({
  useDashboardUi: () => ({ scrollTo }),
}));

vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1', currency: 'INR' } }),
}));

vi.mock('@/features/workspace/queries', () => ({
  useWorkspaceSnapshot: () => ({
    isLoading: false,
    isError: false,
    data: {
      snapshot: { transaction_count: 2 },
      financial_health: {
        recurring_burden: 12,
        data_sufficiency: workspace.sufficiency,
        data_confidence: 40,
      },
      insights: workspace.insights,
    },
  }),
}));

describe('WhyItChangedPanel', () => {
  beforeEach(() => {
    scrollTo.mockClear();
    workspace.sufficiency = 'high';
    workspace.insights = [];
  });

  it('does not claim there is no unusual movement when the period has low evidence', () => {
    workspace.sufficiency = 'low';
    render(<WhyItChangedPanel />);

    expect(screen.getByText('Too little activity to call a trend yet.')).toBeInTheDocument();
    expect(screen.queryByText('No unusual movement this month.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review activity' }));
    expect(scrollTo).toHaveBeenCalledWith('transactions');
  });

  it('anchors the guidance hash and lists at most two observed changes', () => {
    workspace.insights = [
      { title: 'Dining up', description: 'More than usual.', severity: 'warning' },
      { title: 'Fuel down', description: 'Less than usual.', severity: 'success' },
      { title: 'Third', description: 'Hidden.', severity: 'info' },
    ];
    const { container } = render(<WhyItChangedPanel />);

    expect(container.querySelector('#guidance')).not.toBeNull();
    expect(screen.getByText('Dining up')).toBeInTheDocument();
    expect(screen.getByText('Fuel down')).toBeInTheDocument();
    expect(screen.queryByText('Third')).not.toBeInTheDocument();
  });
});
