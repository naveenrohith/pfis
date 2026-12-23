import { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Money } from '@/components/system/Money';
import { Section } from '@/components/system/PageHeader';
import { Stat, StatGroup } from '@/components/system/Stat';
import { Button } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { useAuth } from '@/features/auth/AuthContext';
import { useWorkspace } from '@/features/workspace/WorkspaceContext';
import {
  queryKeys,
  useCashPlan,
  useFinancialHorizon,
  useWorkspaceSnapshot,
} from '@/features/workspace/queries';
import { useSync } from '@/features/workspace/SyncContext';
import { api } from '@/lib/api';
import { formatCurrency, formatDate, formatTime } from '@/lib/format';
import type { RecommendationDecision } from '@/lib/types';
import { cn } from '@/lib/utils';
import { NextThirtyDays } from './NextThirtyDays';
import {
  ActionHistory,
  RecommendedAction,
  type NoActionCopy,
  type RecommendationState,
} from './RecommendedAction';
import { SafeToSpendSummary } from './SafeToSpendSummary';
import { TodayStatusNotices } from './TodayStatusNotices';
import { buildTodayBriefCopy } from './todayCopy';
import { deriveTodayState, type TodayFinancialState } from './todayState';

/**
 * Today answers "am I okay this month, and what should I do?" on one page:
 * Safe to spend, one recommended action, what is due next, and two month signals.
 * Explanations live in Insights › Drivers; action history is collapsed below.
 */
export function TodayExperience() {
  const { user } = useAuth();
  const { month, year } = useWorkspace();
  const { activeSection, scrollTo } = useDashboardUi();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const workspace = useWorkspaceSnapshot();
  const cashPlan = useCashPlan();
  const horizon = useFinancialHorizon(30);
  const decisions = useQuery({
    queryKey: ['guidance', 'decisions', user?.id ?? 'signed-out'],
    queryFn: () => api.guidanceDecisions(user!.id),
    enabled: Boolean(user),
  });
  const { running } = useSync();
  const [historyOpen, setHistoryOpen] = useState(activeSection === 'recommendations');

  useEffect(() => {
    if (activeSection === 'recommendations') setHistoryOpen(true);
  }, [activeSection]);

  const updateRecommendation = useMutation({
    mutationFn: ({
      recommendationId,
      state,
    }: {
      recommendationId: string;
      state: RecommendationState;
    }) => {
      if (!user) throw new Error('Sign in to update guidance');
      const snoozedUntil =
        state === 'snoozed'
          ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
          : undefined;
      const asOf = `${year}-${String(month).padStart(2, '0')}-01`;
      return api.setGuidanceState(user.id, recommendationId, state, snoozedUntil, asOf);
    },
    onSuccess: (_, variables) => {
      if (user) {
        queryClient.invalidateQueries({ queryKey: queryKeys.workspace(user.id, month, year) });
        queryClient.invalidateQueries({ queryKey: ['guidance', 'decisions', user.id] });
      }
      notify(
        variables.state === 'accepted'
          ? 'Action added to your decisions'
          : variables.state === 'snoozed'
            ? 'Guidance snoozed for 7 days'
            : 'Marked as not relevant',
        'success',
      );
    },
    onError: (error) => notify((error as Error).message, 'error'),
  });

  const todayState = deriveTodayState({
    data: workspace.data,
    workspaceLoading: workspace.isLoading,
    workspaceError: workspace.isError,
    cashPlanError: cashPlan.isError,
    decisionsError: decisions.isError,
    syncRunning: running,
    now: Date.now(),
  });

  if (todayState.kind === 'loading') return <TodaySkeleton />;

  if (todayState.kind === 'full-error') {
    return (
      <div data-today-state="full-error">
        <ErrorState
          title="The summary is temporarily unavailable"
          description="Your records are unchanged. PFIS is not showing figures rather than guessing."
          action={
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                aria-disabled={workspace.isFetching || undefined}
                onClick={() => {
                  if (!workspace.isFetching) void workspace.refetch();
                }}
              >
                <RefreshCw
                  aria-hidden="true"
                  className={cn('h-4 w-4', workspace.isFetching && 'motion-safe:animate-spin')}
                />
                {workspace.isFetching ? 'Retrying summary…' : 'Retry summary'}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => scrollTo('inbox')}>
                Open Settings <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const currency = user?.currency ?? 'INR';
  const data = workspace.data;
  const snapshot = data?.snapshot;
  const projection = data?.projection;
  const monthComparison = data?.month_comparison;
  const netCashFlow = snapshot?.net_cash_flow ?? 0;
  const spend = snapshot?.spend ?? 0;
  const transactionCount = snapshot?.transaction_count ?? 0;
  const previousNet = monthComparison
    ? monthComparison.previous_income - monthComparison.previous_spend
    : null;
  const netMovement = previousNet === null ? null : netCashFlow - previousNet;
  const financialState = todayState.financial;
  const lowData = financialState === 'low-data';

  const hiddenRecommendationIds = new Set(
    (decisions.data ?? [])
      .filter((decision: RecommendationDecision) => {
        if (['accepted', 'dismissed', 'not_relevant'].includes(decision.state)) return true;
        return (
          decision.state === 'snoozed' &&
          Boolean(decision.snoozed_until) &&
          new Date(decision.snoozed_until!).getTime() > Date.now()
        );
      })
      .map((decision: RecommendationDecision) => decision.recommendation_id),
  );
  const primaryAction =
    decisions.isError || decisions.isLoading
      ? undefined
      : data?.recommendations.find((item) => !hiddenRecommendationIds.has(item.id));

  const safeToSpendReviewNeeded =
    !cashPlan.isLoading &&
    !cashPlan.isError &&
    (cashPlan.data?.readiness !== 'ready' || cashPlan.data.flexible_money == null);
  const recoveryNeeded =
    lowData ||
    safeToSpendReviewNeeded ||
    todayState.stale !== null ||
    todayState.unavailable.length > 0;

  const { headline, summary } = buildTodayBriefCopy({
    transactionCount,
    netCashFlow,
    name: firstName(user?.name || user?.email || 'there'),
    currency,
    financialState,
  });

  const retryUnavailable = () => {
    if (todayState.unavailable.includes('summary')) void workspace.refetch();
    if (todayState.unavailable.includes('safe-to-spend')) void cashPlan.refetch();
    if (todayState.unavailable.includes('action-status')) void decisions.refetch();
  };
  const retryingUnavailable =
    (todayState.unavailable.includes('summary') && workspace.isFetching) ||
    (todayState.unavailable.includes('safe-to-spend') && cashPlan.isFetching) ||
    (todayState.unavailable.includes('action-status') && decisions.isFetching);

  const projectedNet = projection?.projected_net ?? netCashFlow;

  return (
    <div className="space-y-8" data-today-state={todayState.kind}>
      <TodayStatusNotices
        stale={todayState.stale}
        unavailable={todayState.unavailable}
        retrying={retryingUnavailable}
        onRetry={retryUnavailable}
        onOpenSources={() => scrollTo('inbox')}
      />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10">
        <div className="min-w-0 space-y-6">
          <SafeToSpendSummary
            plan={cashPlan.data}
            loading={cashPlan.isLoading}
            unavailable={cashPlan.isError}
            onOpenPlan={() => scrollTo('cash-plan')}
            reviewAction={
              safeToSpendReviewNeeded && !lowData ? (
                <Button type="button" onClick={() => scrollTo('cash-plan')}>
                  Review Safe to spend <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Button>
              ) : undefined
            }
          />
          {lowData ? (
            <Section id="today-limited-evidence" title="This brief has limited evidence">
              <p className="text-sm text-muted-foreground">
                Add activity to see trends and projections for this period.
              </p>
              <Button type="button" onClick={() => scrollTo('inbox')}>
                Connect or import activity <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Button>
            </Section>
          ) : null}
        </div>
        <NextThirtyDays
          horizon={horizon.data}
          loading={horizon.isLoading}
          error={horizon.isError}
          onRetry={() => void horizon.refetch()}
        />
      </div>

      {decisions.isError || primaryAction || !lowData ? (
        <RecommendedAction
          action={primaryAction}
          fallback={noActionCopy(financialState)}
          currency={currency}
          statusUnavailable={decisions.isError}
          showPrimaryButton={!recoveryNeeded}
          pending={updateRecommendation.isPending}
          onOpen={() => scrollTo(primaryAction?.target ?? 'insights')}
          onDecide={(state) => {
            if (primaryAction) {
              updateRecommendation.mutate({ recommendationId: primaryAction.id, state });
            }
          }}
          onRetryStatus={() => void decisions.refetch()}
        />
      ) : null}

      {transactionCount > 0 ? (
        <section
          aria-labelledby="today-month-title"
          className={cn(
            'rounded-xl border border-border p-5 sm:p-6',
            financialState === 'deficit' ? 'bg-muted/60' : 'bg-card',
          )}
        >
          <div className="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-10">
            <div className="min-w-0">
              <h2 id="today-month-title" className="text-balance text-lg font-semibold">
                {headline}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{summary}</p>
              <p className="mt-4 text-sm text-muted-foreground">Net cash flow this month</p>
              <Money
                value={netCashFlow}
                currency={currency}
                size="lg"
                tone={netCashFlow < 0 ? 'negative' : 'default'}
                className="mt-1 block"
              />
              <p className="mt-1 text-sm text-muted-foreground">
                {netMovement === null
                  ? `${transactionCount} tracked transactions`
                  : netMovement === 0
                    ? 'Unchanged from last month'
                    : `${formatCurrency(Math.abs(netMovement), currency)} ${
                        netMovement >= 0 ? 'higher' : 'lower'
                      } than last month`}
              </p>
            </div>
            <StatGroup aria-label="Month signals" className="content-start sm:grid-cols-2">
              <Stat
                label="Spent this month"
                value={<Money value={spend} currency={currency} size="lg" />}
                hint={formatComparison(monthComparison?.spend_change_pct)}
              />
              <Stat
                label="Projected month end"
                value={
                  lowData ? (
                    <span className="text-lg text-muted-foreground">Not projected</span>
                  ) : (
                    <Money
                      value={projectedNet}
                      currency={currency}
                      size="lg"
                      tone={projectedNet < 0 ? 'negative' : 'default'}
                    />
                  )
                }
                hint={
                  lowData
                    ? 'Needs more activity'
                    : projection
                      ? `At ${formatCurrency(projection.daily_spend_rate, currency)} per day`
                      : 'Projection is being prepared'
                }
              />
            </StatGroup>
          </div>
        </section>
      ) : null}

      <footer className="flex flex-col gap-2 border-t border-border pt-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p data-testid="brief-data-through">
          Activity through{' '}
          {projection?.data_through ? formatDate(projection.data_through) : 'the selected period'} ·{' '}
          {transactionCount} transactions
          {data?.sync_summary.last_synced_at
            ? ` · Synced ${formatTime(data.sync_summary.last_synced_at)}`
            : ''}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <button
            type="button"
            onClick={() => scrollTo('guidance')}
            className="focus-ring inline-flex min-h-9 items-center gap-1 rounded font-medium text-primary hover:underline"
          >
            Why it changed <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollTo('analytics')}
            className="focus-ring inline-flex min-h-9 items-center gap-1 rounded font-medium text-primary hover:underline"
          >
            Full outlook <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </footer>

      <ActionHistory
        decisions={decisions.data}
        loading={decisions.isLoading}
        error={decisions.isError}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        onRetry={() => void decisions.refetch()}
      />
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div
      className="space-y-8"
      role="status"
      aria-busy="true"
      aria-label="Loading financial brief"
      data-today-state="loading"
    >
      <div className="grid gap-8 lg:grid-cols-2">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
      <Skeleton className="h-28" />
      <Skeleton className="h-40" />
    </div>
  );
}

function noActionCopy(financialState: TodayFinancialState | null): NoActionCopy {
  if (financialState === 'deficit') {
    return {
      title: 'Find the largest driver of this shortfall',
      description: 'Spending is above income this month. Start with the biggest driver.',
    };
  }
  if (financialState === 'attention') {
    return {
      title: 'Review the pressure building this month',
      description: 'You are ahead so far, but one signal is moving the wrong way.',
    };
  }
  if (financialState === 'low-data') {
    return {
      title: 'Add activity before acting on this month',
      description: 'PFIS needs more transactions to recommend an action with confidence.',
    };
  }
  return {
    title: 'Explore the drivers behind this month',
    description: 'Nothing urgent. Keep your sources current and review the drivers when useful.',
  };
}

function firstName(value: string) {
  const local = value.includes('@') ? value.split('@')[0] : value;
  return local.trim().split(/\s+/)[0] || 'there';
}

function formatComparison(value?: number | null) {
  if (value === undefined || value === null) return 'No previous month yet';
  if (value === 0) return 'Unchanged from last month';
  return `${Math.abs(value).toFixed(0)}% ${value > 0 ? 'above' : 'below'} last month`;
}
