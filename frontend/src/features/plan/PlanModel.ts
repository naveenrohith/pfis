export const PLAN_VIEWS = [
  { id: 'cash-plan', label: 'Safe to spend' },
  { id: 'networth', label: 'Accounts' },
  { id: 'cards', label: 'Cards' },
  { id: 'obligations', label: 'Commitments' },
  { id: 'analytics', label: 'Outlook' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'liabilities', label: 'Liabilities' },
  { id: 'household', label: 'Household' },
] as const;

export function planViewFromSection(section: string) {
  return PLAN_VIEWS.find((view) => view.id === section)?.id ?? 'cash-plan';
}
