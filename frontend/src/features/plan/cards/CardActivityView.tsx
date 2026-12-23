import { AlertTriangle, CalendarDays, Copy, ReceiptText, RotateCcw } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/format';
import type { CardOverview, CardStatementLine } from '@/lib/types';
import { statementEventLabel } from './cardFormat';
import { OutcomeBadge } from './CardEvidenceRows';
import { CardRefundTrackerPanel } from './CardRefundTrackerPanel';

export function CardActivityView({
  card,
  statementLines,
  statementHistory,
}: {
  card: CardOverview;
  statementLines: CardStatementLine[];
  statementHistory: NonNullable<CardOverview['statement_history']>;
}) {
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-xl bg-card" aria-labelledby="statement-ledger">
        <div className="border-b border-border/65 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
              <ReceiptText className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="statement-ledger" className="text-lg font-semibold tracking-tight">
                Latest statement ledger
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Issuer rows with their ledger classification and reconciliation outcome.
              </p>
            </div>
          </div>
        </div>
        {statementLines.length ? (
          <>
            <ul className="divide-y divide-border/65 sm:hidden">
              {statementLines.map((line) => {
                const reducesLiability =
                  line.transaction_type === 'credit' || line.transaction_type === 'refund';
                return (
                  <li key={line.id} className="p-5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-muted-foreground">
                        {formatDate(line.transaction_date)}
                      </span>
                      <OutcomeBadge outcome={line.review_outcome} />
                    </div>
                    <p className="mt-3 break-words text-sm font-semibold leading-6">
                      {line.merchant_normalized || line.description}
                    </p>
                    {line.merchant_normalized &&
                    line.merchant_normalized.toLowerCase() !== line.description.toLowerCase() ? (
                      <p className="mt-1 break-words text-xs leading-5 text-muted-foreground">
                        Statement evidence: {line.description}
                      </p>
                    ) : null}
                    <div className="mt-2 flex items-baseline justify-between gap-4">
                      <span className="text-xs text-muted-foreground">
                        {statementEventLabel(line)}
                      </span>
                      <span
                        className={`money-value text-sm font-semibold ${
                          reducesLiability ? 'text-success' : ''
                        }`}
                      >
                        {reducesLiability ? '−' : '+'}
                        {formatCurrency(line.amount, card.currency)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border/65 text-xs text-muted-foreground">
                    <th scope="col" className="px-5 py-3 font-semibold sm:px-6">
                      Date
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Merchant / statement evidence
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Event
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Outcome
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold sm:px-6">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/65">
                  {statementLines.map((line) => {
                    const reducesLiability =
                      line.transaction_type === 'credit' || line.transaction_type === 'refund';
                    return (
                      <tr key={line.id} className="align-top hover:bg-muted/35">
                        <td className="whitespace-nowrap px-5 py-4 text-xs text-muted-foreground sm:px-6">
                          {formatDate(line.transaction_date)}
                        </td>
                        <td className="max-w-md px-3 py-4">
                          <span className="block font-semibold">
                            {line.merchant_normalized || line.description}
                          </span>
                          {line.merchant_normalized &&
                          line.merchant_normalized.toLowerCase() !==
                            line.description.toLowerCase() ? (
                            <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                              {line.description}
                            </span>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-xs text-muted-foreground">
                          {statementEventLabel(line)}
                        </td>
                        <td className="px-3 py-4">
                          <OutcomeBadge outcome={line.review_outcome} />
                        </td>
                        <td className="money-value whitespace-nowrap px-5 py-4 text-right font-semibold sm:px-6">
                          <span className={reducesLiability ? 'text-success' : undefined}>
                            {reducesLiability ? '−' : '+'}
                            {formatCurrency(line.amount, card.currency)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="p-6 text-sm text-muted-foreground">No statement ledger rows available.</p>
        )}
      </section>

      {statementHistory.length ? (
        <section className="rounded-xl bg-card p-5 sm:p-6" aria-labelledby="statement-history">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="statement-history" className="text-lg font-semibold tracking-tight">
                Statement history
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Verified monthly snapshots, newest first.
              </p>
            </div>
          </div>
          <div className="mt-4 divide-y divide-border/65">
            {statementHistory.map((statement) => (
              <div
                key={statement.id}
                className="grid gap-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-6"
              >
                <div>
                  <p className="font-semibold">{formatDate(statement.statement_date)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {statement.line_count} lines · {statement.needs_review_count} need review
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {statement.due_date ? `Due ${formatDate(statement.due_date)}` : 'No due date'}
                </p>
                <p className="money-value font-semibold">
                  {statement.total_due == null
                    ? '—'
                    : formatCurrency(statement.total_due, card.currency)}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-xl bg-card p-5 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Activity centre</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Deterministic checks from PFIS evidence. Review with your issuer; PFIS cannot block,
          reverse, or dispute card activity.
        </p>
        <div className="mt-5">
          <CardRefundTrackerPanel tracker={card.refund_tracker} currency={card.currency} />
        </div>
        {card.activity_signals.length ? (
          <ul className="mt-4 divide-y divide-border/65">
            {card.activity_signals.map((signal) => {
              const Icon =
                signal.signal_type === 'duplicate_candidate'
                  ? Copy
                  : signal.signal_type === 'pending_reversal'
                    ? RotateCcw
                    : AlertTriangle;
              return (
                <li key={signal.id} className="flex min-w-0 gap-3 py-4 first:pt-0 last:pb-0">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-warning/10 text-warning">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-semibold tracking-tight">{signal.title}</h3>
                      <span className="money-value text-sm">
                        {formatCurrency(signal.amount, card.currency)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      {signal.description}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {formatDate(signal.activity_date)} · {signal.basis}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 rounded-lg bg-muted/55 p-4 text-sm text-muted-foreground">
            No duplicate, high-value, or pending-reversal signals in the available evidence.
          </p>
        )}
      </section>
    </div>
  );
}
