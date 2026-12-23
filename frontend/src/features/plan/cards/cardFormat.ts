import type { CardOverview, CardStatementLine } from '@/lib/types';

const eventLabels: Record<CardStatementLine['card_event'], string> = {
  purchase: 'Purchase',
  payment: 'Card payment',
  refund: 'Refund',
  cashback: 'Cashback',
  fee: 'Fee',
  tax: 'Tax',
  interest: 'Interest',
  reversal: 'Reversal',
};

export const outcomeLabels: Record<CardStatementLine['review_outcome'], string> = {
  matched: 'Matched',
  newly_imported: 'Imported',
  ignored_by_rule: 'Ignored',
  needs_review: 'Review',
};

export function statementEventLabel(line: CardStatementLine): string {
  if (line.component_kind && line.component_kind !== 'ordinary') {
    return line.component_kind
      .replace(/^emi_/, 'EMI ')
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (value) => value.toUpperCase());
  }
  return eventLabels[line.card_event];
}

export function balanceStatusLabel(card: CardOverview): string {
  if (card.observed_source === 'connector') {
    if (card.coverage_status === 'fresh' && card.coverage_complete) {
      return 'Provider-observed · fresh';
    }
    if (card.coverage_status === 'overdue') {
      return 'Provider refresh is overdue';
    }
    return 'Provider observation needs review';
  }
  switch (card.balance_status) {
    case 'estimated':
      return 'Estimated from settled activity';
    case 'observed':
      return 'Confirmed balance';
    case 'needs_review':
      return 'Estimate needs review';
    case 'stale':
      return 'Balance needs updating';
    case 'incomplete':
      return 'History is incomplete';
    default:
      return 'Confirm the balance';
  }
}
