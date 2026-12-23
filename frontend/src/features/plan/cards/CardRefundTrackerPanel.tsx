import { CheckCircle2, RotateCcw } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/format';
import type { CardRefundTracker } from '@/lib/types';

const refundStatusCopy: Record<
  CardRefundTracker['status'],
  { label: string; tone: string; iconTone: string }
> = {
  clear: { label: 'No pending refunds', tone: 'text-success', iconTone: 'text-success' },
  pending: { label: 'Refunds in flight', tone: 'text-warning', iconTone: 'text-warning' },
  needs_review: { label: 'Review refund evidence', tone: 'text-danger', iconTone: 'text-danger' },
};

export function CardRefundTrackerPanel({
  tracker,
  currency,
}: {
  tracker: CardRefundTracker;
  currency: string;
}) {
  const copy = refundStatusCopy[tracker.status];
  const pendingDetail =
    tracker.pending_count > 0
      ? `${formatCurrency(tracker.pending_amount, currency)} across ${tracker.pending_count} pending refund${tracker.pending_count === 1 ? '' : 's'}${tracker.oldest_pending_date ? ` · oldest ${formatDate(tracker.oldest_pending_date)}` : ''}.`
      : 'No explicit pending refund lifecycle is present in the retained card ledger.';
  const reviewDetail =
    tracker.needs_review_count > 0
      ? `${tracker.needs_review_count} refund row${tracker.needs_review_count === 1 ? '' : 's'} need lifecycle review before PFIS treats the credit as settled.`
      : 'Posted totals are bounded to the latest 90 days and do not predict an unrecorded refund.';

  return (
    <section
      className="rounded-lg border border-border/65 bg-muted/30 p-4"
      aria-labelledby="refund-tracker-title"
    >
      <div className="flex items-start gap-3">
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-card ${copy.iconTone}`}
        >
          {tracker.status === 'clear' ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Refund lifecycle</p>
              <h3 id="refund-tracker-title" className="mt-1 text-base font-semibold">
                Refund tracker
              </h3>
            </div>
            <span className={`text-xs font-semibold ${copy.tone}`}>{copy.label}</span>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{pendingDetail}</p>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-md bg-card/75 p-3">
              <dt className="text-xs font-semibold text-muted-foreground">Pending credit</dt>
              <dd className="money-value mt-1 text-sm font-semibold">
                {tracker.pending_amount > 0
                  ? formatCurrency(tracker.pending_amount, currency)
                  : 'None identified'}
              </dd>
            </div>
            <div className="rounded-md bg-card/75 p-3">
              <dt className="text-xs font-semibold text-muted-foreground">Posted, last 90 days</dt>
              <dd className="money-value mt-1 text-sm font-semibold">
                {tracker.posted_amount_90d > 0
                  ? formatCurrency(tracker.posted_amount_90d, currency)
                  : 'None identified'}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            {reviewDetail} As of {formatDate(tracker.as_of)}.
          </p>
        </div>
      </div>
    </section>
  );
}
