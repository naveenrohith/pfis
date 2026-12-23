import { CheckCircle2, CircleSlash2, Repeat2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { formatCurrency, formatDate } from '@/lib/format';
import type {
  SubscriptionReviewAction,
  SubscriptionReviewItem,
  SubscriptionReviewLifecycle,
} from '@/lib/types';
import { useRecordSubscriptionReviewAction, useSubscriptionReview } from './queries';

const lifecycleCopy: Record<
  SubscriptionReviewLifecycle,
  { label: string; meaning: string; variant: 'info' | 'success' | 'warning' | 'outline' }
> = {
  candidate: {
    label: 'Candidate',
    meaning: 'PFIS has a signal, but needs stronger rhythm evidence before planning around it.',
    variant: 'info',
  },
  mature: {
    label: 'Mature',
    meaning: 'The stream repeats with enough evidence to expect the next charge.',
    variant: 'success',
  },
  missed: {
    label: 'Possibly missed',
    meaning: 'The usual window has passed, so confirm whether the stream still exists.',
    variant: 'warning',
  },
  inactive: {
    label: 'Inactive',
    meaning: 'Several expected cycles appear absent; review before treating it as ongoing.',
    variant: 'outline',
  },
};

const withheldReasonCopy: Record<string, string> = {
  cadence_not_regular: 'PFIS has not found a regular cadence yet.',
  insufficient_occurrences: 'PFIS needs at least three observations before dating the next charge.',
  cadence_confidence_below_mature_threshold: 'The cadence is not reliable enough to show a date.',
  payment_past_expected_grace: 'The expected window has already passed.',
  stream_inactive_after_multiple_missed_cycles: 'The stream appears inactive after missed cycles.',
};

const actions: Array<{
  action: SubscriptionReviewAction;
  label: string;
  icon: typeof CheckCircle2;
  variant: 'primary' | 'outline' | 'secondary';
}> = [
  { action: 'confirm', label: 'Confirm', icon: CheckCircle2, variant: 'primary' },
  { action: 'mark_not_recurring', label: 'Not recurring', icon: CircleSlash2, variant: 'outline' },
  { action: 'cancelled', label: 'Cancelled', icon: XCircle, variant: 'secondary' },
];

export function SubscriptionsReviewPanel() {
  const review = useSubscriptionReview();
  const recordAction = useRecordSubscriptionReviewAction();
  const { notify } = useToast();

  const items = review.data?.items ?? [];

  function act(item: SubscriptionReviewItem, action: SubscriptionReviewAction) {
    recordAction.mutate(
      { streamKey: item.stream_key, action },
      {
        onSuccess: () => notify(`${item.merchant} review saved.`, 'success'),
        onError: (error) =>
          notify(
            error instanceof Error
              ? error.message
              : 'The subscription review decision could not be saved.',
            'error',
          ),
      },
    );
  }

  return (
    <section aria-labelledby="subscriptions-review-title" className="grid gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="subscriptions-review-title" className="text-base font-semibold">
          Recurring charges
        </h2>
        {review.data && items.length > 0 ? (
          <span className="text-sm tabular-nums text-muted-foreground">
            {items.length} to confirm
          </span>
        ) : null}
      </div>

      {review.isLoading ? (
        <Skeleton className="h-24" role="status" aria-label="Loading recurring charges" />
      ) : null}

      {review.isError ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/25 p-4"
          role="alert"
        >
          <p className="text-sm">Recurring charges could not load.</p>
          <Button size="sm" variant="outline" onClick={() => void review.refetch()}>
            Retry
          </Button>
        </div>
      ) : null}

      {!review.isLoading && !review.isError && items.length === 0 ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <Repeat2 aria-hidden="true" className="h-4 w-4" />
          <p>No subscriptions need review</p>
          {review.data?.excluded_count ? (
            <p>{`${review.data.excluded_count} stream${review.data.excluded_count === 1 ? '' : 's'} already dismissed or cancelled.`}</p>
          ) : null}
        </div>
      ) : null}

      {items.length > 0 ? (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {items.map((item) => (
              <SubscriptionReviewRow
                key={item.stream_key}
                item={item}
                onAction={act}
                pending={recordAction.isPending}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {recordAction.isError ? (
        <p className="text-sm text-danger" role="status">
          The last decision was not saved.
        </p>
      ) : null}
    </section>
  );
}

function SubscriptionReviewRow({
  item,
  onAction,
  pending,
}: {
  item: SubscriptionReviewItem;
  onAction: (item: SubscriptionReviewItem, action: SubscriptionReviewAction) => void;
  pending: boolean;
}) {
  const lifecycle = lifecycleCopy[item.lifecycle_status];
  const nextExpected = item.next_expected
    ? formatDate(item.next_expected)
    : reasonLabel(item.next_expected_null_reason);

  return (
    <article className="grid min-w-0 gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto] lg:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 truncate text-sm font-semibold">{item.merchant}</h3>
          <Badge variant={lifecycle.variant}>{lifecycle.label}</Badge>
          {item.user_action === 'confirm' ? <Badge variant="success">Confirmed</Badge> : null}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{lifecycle.meaning}</p>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        <Fact label="Typical" value={formatCurrency(item.typical_amount, item.currency)} emphasis />
        <Fact label="Cadence" value={item.cadence ?? 'Irregular'} />
        <Fact label="Amount" value={item.amount_change_detected ? 'Changed' : 'Stable'} />
        <Fact label="Last seen" value={formatDate(item.last_seen)} />
        <Fact label="Next" value={nextExpected} wrap />
        <Fact label="Evidence" value={`${item.evidence_transaction_ids.length} entries`} />
      </dl>

      <div
        className="flex flex-wrap gap-2 lg:justify-end"
        role="group"
        aria-label={`Review ${item.merchant} subscription stream`}
      >
        {actions.map(({ action, label, icon: Icon, variant }) => (
          <Button
            key={action}
            size="sm"
            variant={item.user_action === action ? 'secondary' : variant}
            disabled={pending}
            aria-pressed={item.user_action === action}
            onClick={() => onAction(item, action)}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </Button>
        ))}
      </div>
    </article>
  );
}

function Fact({
  label,
  value,
  emphasis = false,
  wrap = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
  wrap?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={`mt-0.5 ${wrap ? 'text-xs leading-5' : 'truncate'} ${
          emphasis ? 'font-semibold tabular-nums' : ''
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
function reasonLabel(reason?: string | null): string {
  if (!reason) return 'Date withheld';
  return withheldReasonCopy[reason] ?? reason.replaceAll('_', ' ');
}
