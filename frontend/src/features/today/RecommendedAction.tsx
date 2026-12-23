import { lazy, Suspense } from 'react';
import { ArrowRight, Check, Clock3, RefreshCw, Sparkles, X } from 'lucide-react';
import { Section } from '@/components/system/PageHeader';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { Disclosure } from '@/components/ui/Disclosure';
import { EmptyState, Skeleton } from '@/components/ui/Skeleton';
import { formatCurrency } from '@/lib/format';
import type {
  WorkspaceRecommendation as Recommendation,
  RecommendationConsequence,
  RecommendationDecision,
} from '@/lib/types';
import { cn } from '@/lib/utils';

const RecommendationFollowUp = lazy(() =>
  import('@/features/guidance/RecommendationFollowUp').then((module) => ({
    default: module.RecommendationFollowUp,
  })),
);

export type RecommendationState = 'accepted' | 'not_relevant' | 'snoozed';

export interface NoActionCopy {
  title: string;
  description: string;
}

/** One recommended action with inline accept / snooze / dismiss; evidence stays one click away. */
export function RecommendedAction({
  action,
  fallback,
  currency,
  statusUnavailable,
  showPrimaryButton,
  pending,
  onOpen,
  onDecide,
  onRetryStatus,
}: {
  action?: Recommendation;
  fallback: NoActionCopy;
  currency: string;
  statusUnavailable: boolean;
  /** When the page has no other primary action, the action label becomes the primary button. */
  showPrimaryButton: boolean;
  pending: boolean;
  onOpen: () => void;
  onDecide: (state: RecommendationState) => void;
  onRetryStatus: () => void;
}) {
  if (statusUnavailable) {
    return (
      <Callout
        tone="attention"
        role="alert"
        title="Action status is unavailable"
        action={
          <Button type="button" size="sm" variant="outline" onClick={onRetryStatus}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" /> Retry action status
          </Button>
        }
      >
        Retry before acting so PFIS does not repeat a handled recommendation.
      </Callout>
    );
  }

  const evidence = action ? evidenceLines(action, currency) : [];

  return (
    <section
      aria-labelledby="today-action-title"
      className="rounded-xl border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg',
            action ? 'bg-intelligence/10 text-intelligence' : 'bg-muted text-muted-foreground',
          )}
        >
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">
            {action ? 'Recommended next' : 'No urgent action'}
          </p>
          <h2 id="today-action-title" className="mt-0.5 text-base font-semibold sm:text-lg">
            {action?.title ?? fallback.title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {action?.description ?? fallback.description}
          </p>
          {action?.expected_impact ? (
            <p className="mt-1 text-sm text-foreground">{action.expected_impact}</p>
          ) : null}

          {action ? (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={showPrimaryButton ? 'primary' : 'outline'}
                onClick={onOpen}
                className="h-auto min-h-9 max-w-full whitespace-normal"
              >
                {action.action_label} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending || action.resolution?.status === 'blocked'}
                onClick={() => onDecide('accepted')}
              >
                <Check aria-hidden="true" className="h-4 w-4" /> Use this action
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={pending}
                aria-label={`Snooze ${action.title} for 7 days`}
                title="Snooze for 7 days"
                onClick={() => onDecide('snoozed')}
              >
                <Clock3 aria-hidden="true" className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={pending}
                aria-label={`Mark ${action.title} as not relevant`}
                title="Not relevant"
                onClick={() => onDecide('not_relevant')}
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          ) : null}

          {evidence.length ? (
            <Disclosure summary="Evidence and trade-offs" className="mt-3">
              <dl className="grid gap-2 text-sm">
                {evidence.map((line) => (
                  <div key={line.label} className="grid gap-0.5 sm:grid-cols-[11rem_1fr] sm:gap-3">
                    <dt
                      className={cn(
                        'font-medium',
                        line.warning ? 'text-warning' : 'text-foreground',
                      )}
                    >
                      {line.label}
                    </dt>
                    <dd className="text-muted-foreground">{line.value}</dd>
                  </div>
                ))}
              </dl>
            </Disclosure>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function evidenceLines(action: Recommendation, currency: string) {
  const lines: { label: string; value: string; warning?: boolean }[] = [];
  if (action.resolution) {
    lines.push({ label: action.resolution.label, value: action.resolution.next_step });
  }
  if (action.consequence) {
    lines.push({
      label: 'Bounded consequence',
      value: formatConsequence(action.consequence, currency),
    });
  }
  if (action.smallest_action) {
    lines.push({ label: 'Smallest step', value: action.smallest_action });
  }
  for (const conflict of (action.conflicts ?? []).slice(0, 2)) {
    lines.push({ label: conflict.title, value: conflict.description, warning: true });
  }
  if (action.goal_links?.length) {
    lines.push({
      label: 'Supports',
      value: action.goal_links.map((goal) => goal.label).join(', '),
    });
  }
  if (!lines.length && action.reason_codes?.length) {
    lines.push({
      label: 'Based on',
      value: `${action.reason_codes.length} signal${action.reason_codes.length === 1 ? '' : 's'}`,
    });
  }
  return lines;
}

function formatConsequence(consequence: RecommendationConsequence, currency: string) {
  const amount =
    consequence.low === consequence.high
      ? consequence.low.toLocaleString(undefined, { maximumFractionDigits: 2 })
      : `${consequence.low.toLocaleString(undefined, { maximumFractionDigits: 2 })}–${consequence.high.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  const value =
    consequence.unit === 'currency'
      ? `${formatCurrency(consequence.low, consequence.currency ?? currency)}${
          consequence.low === consequence.high
            ? ''
            : `–${formatCurrency(consequence.high, consequence.currency ?? currency)}`
        }`
      : consequence.unit === 'records'
        ? `${amount} record${consequence.high === 1 ? '' : 's'}`
        : `${amount} percentage points`;
  return `${value} · ${consequence.metric}`;
}

/** Accepted-action follow-up. Collapsed by default; `#recommendations` opens it. */
export function ActionHistory({
  decisions,
  loading,
  error,
  open,
  onOpenChange,
  onRetry,
}: {
  decisions?: RecommendationDecision[];
  loading: boolean;
  error: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRetry: () => void;
}) {
  const accepted = (decisions ?? []).filter((decision) => decision.state === 'accepted');
  return (
    <Section id="recommendations" title="Action history">
      <Disclosure
        variant="panel"
        open={open}
        onOpenChange={onOpenChange}
        summary="Accepted actions and their outcomes"
        meta={loading || error ? undefined : `${accepted.length}`}
      >
        {loading ? (
          <Skeleton className="h-24" />
        ) : error ? (
          <EmptyState
            title="Action history is unavailable"
            description="PFIS couldn’t check which accepted actions need follow-up."
            action={
              <Button type="button" variant="outline" onClick={onRetry}>
                <RefreshCw aria-hidden="true" className="h-4 w-4" /> Retry action history
              </Button>
            }
          />
        ) : accepted.length ? (
          <Suspense fallback={<Skeleton className="h-24" />}>
            <RecommendationFollowUp />
          </Suspense>
        ) : (
          <p className="text-sm text-muted-foreground">No action outcomes to review</p>
        )}
      </Disclosure>
    </Section>
  );
}
