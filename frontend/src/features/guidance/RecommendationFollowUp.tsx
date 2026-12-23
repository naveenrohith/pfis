import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  CircleDot,
  ClipboardCheck,
  RefreshCw,
  Scale,
  TriangleAlert,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Disclosure } from '@/components/ui/Disclosure';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthContext';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import type {
  RecommendationDecision,
  RecommendationOutcome,
  RecommendationOutcomeKind,
} from '@/lib/types';

const decisionKey = (userId: string) => ['guidance', 'decisions', userId] as const;
const outcomeKey = (userId: string) => ['guidance', 'outcomes', userId] as const;

const OUTCOME_OPTIONS: Array<{ value: RecommendationOutcomeKind; label: string }> = [
  { value: 'helped', label: 'It helped' },
  { value: 'no_change', label: 'No clear change' },
  { value: 'worse', label: 'It got worse' },
  { value: 'not_completed', label: 'Not completed' },
];

const OUTCOME_LABELS: Record<RecommendationOutcomeKind, string> = {
  helped: 'Helped',
  no_change: 'No clear change',
  worse: 'Got worse',
  not_completed: 'Not completed',
};

function formatMeasurement(value: number, unit?: string | null) {
  const formatted = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
  if (unit === 'percentage_points') return `${formatted} percentage points`;
  if (unit === 'records') return `${formatted} ${Math.abs(value) === 1 ? 'record' : 'records'}`;
  return unit ? `${formatted} ${unit}` : formatted;
}

function measuredChange(outcome: RecommendationOutcome) {
  if (outcome.automatic_impact_value == null) return null;
  const direction =
    outcome.automatic_impact_value > 0
      ? 'improvement'
      : outcome.automatic_impact_value < 0
        ? 'decline'
        : 'change';
  return `${formatMeasurement(Math.abs(outcome.automatic_impact_value), outcome.metric_unit)} measured ${direction}`;
}

function FollowUpErrorState({
  title,
  description,
  retryLabel,
  onRetry,
}: {
  title: string;
  description: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <section
      className="rounded-xl border border-l-2 border-border border-l-warning bg-card p-4"
      role="alert"
      aria-labelledby="action-follow-up-error-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="action-follow-up-error-title" className="text-sm font-semibold">
            {title}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw aria-hidden="true" className="h-4 w-4" /> {retryLabel}
        </Button>
      </div>
    </section>
  );
}

export function RecommendationFollowUp() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const decisions = useQuery({
    queryKey: decisionKey(user?.id ?? 'signed-out'),
    queryFn: () => api.guidanceDecisions(user!.id),
    enabled: Boolean(user),
  });
  const outcomes = useQuery({
    queryKey: outcomeKey(user?.id ?? 'signed-out'),
    queryFn: () => api.guidanceOutcomes(user!.id),
    enabled: Boolean(user),
  });
  const recordOutcome = useMutation({
    mutationFn: ({
      decisionId,
      outcome,
    }: {
      decisionId: string;
      outcome: RecommendationOutcomeKind;
    }) => {
      if (!user) throw new Error('Sign in to review an outcome');
      return api.recordGuidanceOutcome(user.id, decisionId, outcome);
    },
    onSuccess: async () => {
      if (user) await queryClient.invalidateQueries({ queryKey: outcomeKey(user.id) });
      notify('Outcome recorded', 'success');
    },
    onError: (error) => notify((error as Error).message, 'error'),
  });

  const accepted = (decisions.data ?? []).filter(
    (decision: RecommendationDecision) => decision.state === 'accepted',
  );
  if (!user) return null;
  if (decisions.isError) {
    return (
      <FollowUpErrorState
        title="Action history is unavailable"
        description="PFIS couldn’t load which actions you accepted. Retry to check the history before continuing."
        retryLabel="Retry action history"
        onRetry={() => void decisions.refetch()}
      />
    );
  }
  if (decisions.isLoading || outcomes.isLoading) return null;
  if (accepted.length === 0) return null;
  if (outcomes.isError) {
    return (
      <FollowUpErrorState
        title="Outcome history is unavailable"
        description="PFIS couldn’t verify whether you already recorded a final response. No response choices are shown until the history loads."
        retryLabel="Retry outcome history"
        onRetry={() => void outcomes.refetch()}
      />
    );
  }

  const outcomesByDecision = new Map(
    (outcomes.data ?? []).map((outcome: RecommendationOutcome) => [outcome.decision_id, outcome]),
  );

  const pendingCount = accepted.filter((decision) => !outcomesByDecision.has(decision.id)).length;

  return (
    <section className="border-y border-border" aria-labelledby="action-follow-up-title">
      <div className="flex flex-wrap items-start justify-between gap-3 py-4">
        <div>
          <h2
            id="action-follow-up-title"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <ClipboardCheck aria-hidden="true" className="h-4 w-4 text-primary" /> Action follow-up
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review accepted guidance once. Your answer stays beside its measured baseline.
          </p>
        </div>
        <Badge variant="outline">
          {pendingCount ? `${pendingCount} to review` : 'Evidence log'}
        </Badge>
      </div>

      <div className="divide-y divide-border">
        {accepted.map((decision: RecommendationDecision) => {
          const outcome = outcomesByDecision.get(decision.id);
          const automaticChange = outcome ? measuredChange(outcome) : null;
          return (
            <Disclosure
              key={decision.id}
              className="py-1"
              summary={
                <span className="block min-w-0">
                  <span className="block break-words text-sm font-medium">
                    {decision.title ?? 'Accepted action'}
                  </span>
                  {decision.expected_impact ? (
                    <span className="mt-0.5 block break-words text-sm font-normal text-muted-foreground">
                      {decision.expected_impact}
                    </span>
                  ) : null}
                </span>
              }
              meta={
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 text-sm',
                    outcome ? 'text-success' : 'text-warning',
                  )}
                >
                  {outcome ? (
                    <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <CircleDot aria-hidden="true" className="h-4 w-4" />
                  )}
                  {outcome ? OUTCOME_LABELS[outcome.outcome] : 'Needs review'}
                </span>
              }
            >
              <div className="grid gap-3 pb-2">
                {decision.smallest_action ? (
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Smallest feasible step:</span>{' '}
                    {decision.smallest_action}
                  </p>
                ) : null}
                {decision.resolution ? (
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {decision.resolution.label}:
                    </span>{' '}
                    {decision.resolution.next_step}
                  </p>
                ) : null}
                {(decision.conflicts ?? []).slice(0, 2).map((conflict) => (
                  <p
                    key={conflict.code}
                    className="flex items-start gap-2 text-sm text-muted-foreground"
                  >
                    <TriangleAlert
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                    />
                    <span>
                      <span className="font-medium text-foreground">{conflict.title}:</span>{' '}
                      {conflict.description}
                    </span>
                  </p>
                ))}
                {decision.baseline_metric_value != null ? (
                  <p className="flex items-center gap-1.5 text-sm tabular-nums text-muted-foreground">
                    <Scale aria-hidden="true" className="h-4 w-4" /> Baseline:{' '}
                    {formatMeasurement(
                      decision.baseline_metric_value,
                      decision.baseline_metric_unit,
                    )}
                  </p>
                ) : null}
                {outcome ? (
                  <p className="border-l-2 border-primary pl-3 text-sm text-muted-foreground">
                    {automaticChange ??
                      'PFIS recorded your response; no comparable metric was available.'}
                  </p>
                ) : (
                  <div className="border-t border-border pt-3">
                    <p className="text-sm font-medium">What happened after you used this action?</p>
                    <div
                      role="group"
                      className="mt-2 flex flex-wrap gap-2"
                      aria-label={`Outcome for ${decision.title ?? 'accepted action'}`}
                    >
                      {OUTCOME_OPTIONS.map((option) => (
                        <Button
                          key={option.value}
                          variant="outline"
                          size="sm"
                          disabled={recordOutcome.isPending}
                          onClick={() =>
                            recordOutcome.mutate({ decisionId: decision.id, outcome: option.value })
                          }
                        >
                          {option.label}
                        </Button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      This response is final so the outcome history remains trustworthy.
                    </p>
                  </div>
                )}
              </div>
            </Disclosure>
          );
        })}
      </div>
    </section>
  );
}
