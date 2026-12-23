import { describe, expect, it } from 'vitest';
import { PLAN_VIEWS, planViewFromSection } from './PlanModel';

describe('Plan navigation model', () => {
  it('exposes five first-level views from the shared navigation source', () => {
    expect(PLAN_VIEWS.map((view) => view.id)).toEqual([
      'cash-plan',
      'budgets',
      'networth',
      'cards',
      'obligations',
    ]);
  });

  it.each([
    ['cash-plan', 'cash-plan'],
    ['analytics', 'cash-plan'],
    ['budgets', 'budgets'],
    ['networth', 'networth'],
    ['liabilities', 'networth'],
    ['cards', 'cards'],
    ['obligations', 'obligations'],
    ['household', 'obligations'],
    ['overview', 'cash-plan'],
  ])('resolves the %s hash to the %s view', (section, view) => {
    expect(planViewFromSection(section)).toBe(view);
  });
});
