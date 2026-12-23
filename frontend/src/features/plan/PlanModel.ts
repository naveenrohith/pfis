import { viewForSection, workspaceDefinition } from '@/app/workspaceNavigation';

/** Plan views come from the shared navigation model; retired views resolve via aliases. */
export const PLAN_VIEWS = workspaceDefinition('plan').sections;

export type PlanView = 'cash-plan' | 'budgets' | 'networth' | 'cards' | 'obligations';

export function planViewFromSection(section: string): PlanView {
  const view = viewForSection(section);
  return PLAN_VIEWS.some((planView) => planView.id === view) ? (view as PlanView) : 'cash-plan';
}
