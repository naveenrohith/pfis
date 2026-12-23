import type { CardOverview } from '@/lib/types';
import { CardStatementProjectionPanel } from './CardStatementProjectionPanel';

export function CardNowView({ card }: { card: CardOverview }) {
  return (
    <CardStatementProjectionPanel
      projection={card.next_statement_projection}
      currency={card.currency}
      targetPct={card.utilization_target_pct}
      compact
    />
  );
}
