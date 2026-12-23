import { Suspense } from 'react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { WorkspaceHeader } from '@/components/system/WorkspaceHeader';
import { useFinancialHorizon } from '@/features/workspace/queries';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { formatCurrency, formatDate, formatHorizonLowPointReason } from '@/lib/format';
import type { FinancialHorizonResponse } from '@/lib/types';
import { TemporalEvidencePanel } from './TemporalEvidencePanel';
import { PLAN_VIEWS, planViewFromSection } from './PlanModel';

const AnalyticsSection = lazyWithRetry(
  () =>
    import('@/features/analytics/AnalyticsSection').then((module) => ({
      default: module.AnalyticsSection,
    })),
  'plan-analytics',
);
const BudgetsSection = lazyWithRetry(
  () =>
    import('@/features/budgets/BudgetsSection').then((module) => ({
      default: module.BudgetsSection,
    })),
  'plan-budgets',
);
const NetWorthSection = lazyWithRetry(
  () =>
    import('@/features/accounts/NetWorthSection').then((module) => ({
      default: module.NetWorthSection,
    })),
  'plan-position',
);
const FinancialPositionSection = lazyWithRetry(
  () =>
    import('@/features/plan/FinancialPositionSection').then((module) => ({
      default: module.FinancialPositionSection,
    })),
  'plan-financial-position',
);
const CardsSection = lazyWithRetry(
  () => import('@/features/plan/CardsSection').then((module) => ({ default: module.CardsSection })),
  'plan-cards',
);
const RoadmapExtensionsSection = lazyWithRetry(
  () =>
    import('@/features/plan/RoadmapExtensionsSection').then((module) => ({
      default: module.RoadmapExtensionsSection,
    })),
  'plan-roadmap-extensions',
);

export function PlanExperience() {
  const { activeSection } = useDashboardUi();
  const view = planViewFromSection(activeSection);
  return (
    <div id={view} className="scroll-mt-28 space-y-5">
      <WorkspaceHeader title="Plan" views={PLAN_VIEWS} />
      <Suspense fallback={<PlanSkeleton label={view} />}>
        {view === 'cash-plan' && (
          <>
            <FinancialPositionSection view="cash-plan" />
            <PlanningEquationDisclosure />
            <HorizonSummary />
          </>
        )}
        {view === 'networth' && <NetWorthSection embedded />}
        {view === 'cards' && (
          <>
            <h2 className="text-xl font-bold">Card accounts</h2>
            <CardsSection hideIntro />
          </>
        )}
        {view === 'liabilities' && <FinancialPositionSection view="liabilities" />}
        {view === 'analytics' && <AnalyticsSection embedded />}
        {view === 'budgets' && <BudgetsSection embedded />}
        {view === 'household' && <RoadmapExtensionsSection view="household" />}
        {view === 'obligations' && (
          <>
            <RoadmapExtensionsSection view="obligations" />
            <details className="border-t border-border">
              <summary className="focus-ring cursor-pointer py-4 text-sm font-bold">
                Review dated events and follow-ups
              </summary>
              <TemporalEvidencePanel />
            </details>
          </>
        )}
      </Suspense>
    </div>
  );
}

function HorizonSummary() {
  const { data, isLoading, isError } = useFinancialHorizon(30);
  if (isLoading) return <p role="status">Loading the 30-day outlook…</p>;
  if (isError || !data) return <p role="status">30-day outlook unavailable.</p>;
  const next = data.events[0];
  const low = data.lowest_projected_point;
  const risk = data.risk_signals[0];
  const stale = data.source_health.find((source) => source.status !== 'fresh');
  const currency = data.current_position.currency;
  return (
    <section className="space-y-3 border-t border-border py-4 text-sm">
      <h2 className="text-lg font-bold">30-day outlook · {horizonStatusLabel(data.status)}</h2>
      {risk && (
        <p>
          {risk.label} · {risk.detail}
        </p>
      )}
      {stale && (
        <p>
          {humanizeReason(stale.source)} · {humanizeReason(stale.status)}
        </p>
      )}
      {data.missing_evidence[0] && (
        <p>Missing information · {humanizeReason(data.missing_evidence[0])}</p>
      )}
      <dl className="grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-muted-foreground">Net position</dt>
          <dd className="font-bold">
            {formatCurrency(data.current_position.verified.net, currency)} verified
          </dd>
          <dd>{formatCurrency(data.current_position.provisional.net, currency)} provisional</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Next event</dt>
          <dd className="font-bold">
            {next ? next.label + ' · ' + formatDate(next.date) : 'No dated events found'}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Forecast low</dt>
          <dd className="font-bold">
            {low
              ? formatCurrency(low.expected_balance, currency) + ' · ' + formatDate(low.date)
              : formatHorizonLowPointReason(
                  data.lowest_projected_point_unavailable_reason,
                  'More information needed',
                )}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function PlanningEquationDisclosure() {
  return (
    <details className="border-t border-border/65 pt-4 text-sm">
      <summary className="focus-ring cursor-pointer rounded-md py-2 font-bold text-muted-foreground hover:text-foreground">
        How PFIS calculates safe to spend
      </summary>
      <div className="mt-3 flex flex-col gap-2 text-muted-foreground sm:flex-row sm:items-center sm:gap-3">
        <p className="font-extrabold text-foreground">
          Observed position − confirmed commitments − approved reserves = safe to spend
        </p>
        <p className="text-xs leading-5">Estimates stay labelled when evidence is incomplete.</p>
      </div>
    </details>
  );
}

function horizonStatusLabel(status: FinancialHorizonResponse['status']) {
  const labels: Record<FinancialHorizonResponse['status'], string> = {
    healthy: 'Clear',
    attention: 'Attention',
    deficit: 'Deficit',
    low_data: 'Evidence needed',
    stale: 'Stale evidence',
  };
  return labels[status];
}

function humanizeReason(reason: string) {
  return reason.replace(/[_-]+/g, ' ');
}

function PlanSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={`Loading ${label}`}
      className="h-80 animate-soft-pulse rounded-xl bg-muted"
    />
  );
}
