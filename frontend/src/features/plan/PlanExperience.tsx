import { Suspense } from 'react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { Panel, Section } from '@/components/system/PageHeader';
import { KeyValueList } from '@/components/system/Stat';
import { Disclosure } from '@/components/ui/Disclosure';
import { SectionSkeleton } from '@/components/ui/Skeleton';
import { useFinancialHorizon } from '@/features/workspace/queries';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import {
  formatCurrency,
  formatDate,
  formatHorizonLowPointReason,
  formatHorizonStatus,
  humanizeCode,
} from '@/lib/format';
import { planViewFromSection } from './PlanModel';
import { TemporalEvidencePanel } from './TemporalEvidencePanel';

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
    <div id={view} className="space-y-8">
      <Suspense fallback={<SectionSkeleton label={view} />}>
        {view === 'cash-plan' && (
          <div className="max-w-3xl space-y-8">
            <FinancialPositionSection view="cash-plan" />
            <HorizonSummary />
            <Disclosure
              key={activeSection === 'analytics' ? 'forecast-open' : 'forecast'}
              id="analytics"
              variant="panel"
              summary="Forecast and scenarios"
              defaultOpen={activeSection === 'analytics'}
            >
              <Suspense fallback={<SectionSkeleton label="forecast" rows={3} />}>
                <AnalyticsSection embedded />
              </Suspense>
            </Disclosure>
          </div>
        )}
        {view === 'budgets' && <BudgetsSection embedded />}
        {view === 'networth' && (
          <>
            <NetWorthSection embedded />
            <div id="liabilities">
              <FinancialPositionSection view="liabilities" />
            </div>
          </>
        )}
        {view === 'cards' && <CardsSection hideIntro />}
        {view === 'obligations' && (
          <>
            <RoadmapExtensionsSection view="obligations" />
            <Disclosure
              key={activeSection === 'household' ? 'household-open' : 'household'}
              id="household"
              variant="panel"
              summary="Shared household"
              defaultOpen={activeSection === 'household'}
            >
              <Suspense fallback={<SectionSkeleton label="household" rows={3} />}>
                <RoadmapExtensionsSection view="household" />
              </Suspense>
            </Disclosure>
            <Disclosure variant="panel" summary="Dated events and follow-ups">
              <TemporalEvidencePanel />
            </Disclosure>
          </>
        )}
      </Suspense>
    </div>
  );
}

function HorizonSummary() {
  const { data, isLoading, isError } = useFinancialHorizon(30);
  if (isLoading) return <SectionSkeleton label="30-day outlook" rows={2} />;
  if (isError || !data) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        The 30-day outlook is unavailable right now.
      </p>
    );
  }
  const next = data.events[0];
  const low = data.lowest_projected_point;
  const risk = data.risk_signals[0];
  const stale = data.source_health.find((source) => source.status !== 'fresh');
  const currency = data.current_position.currency;
  const notes = [
    risk ? `${risk.label}: ${risk.detail}` : null,
    stale ? `${sentence(humanizeCode(stale.source))}: ${humanizeCode(stale.status)}` : null,
    data.missing_evidence[0] ? `Missing: ${humanizeCode(data.missing_evidence[0])}` : null,
  ].filter((note): note is string => Boolean(note));

  return (
    <Section title="Next 30 days" description={formatHorizonStatus(data.status)}>
      <Panel padded={false} className="px-4 sm:px-5">
        <KeyValueList
          aria-label="30-day outlook"
          items={[
            {
              key: 'net',
              label: 'Net position',
              value: (
                <>
                  {formatCurrency(data.current_position.verified.net, currency)}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {formatCurrency(data.current_position.provisional.net, currency)} incl.
                    provisional
                  </span>
                </>
              ),
            },
            {
              key: 'next',
              label: 'Next event',
              value: next ? `${next.label} · ${formatDate(next.date)}` : 'None scheduled',
            },
            {
              key: 'low',
              label: 'Forecast low',
              value: low
                ? `${formatCurrency(low.expected_balance, currency)} · ${formatDate(low.date)}`
                : formatHorizonLowPointReason(
                    data.lowest_projected_point_unavailable_reason,
                    'More information needed',
                  ),
            },
          ]}
        />
        {notes.length ? (
          <ul className="space-y-1 border-t border-border py-3 text-sm text-muted-foreground">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}
      </Panel>
    </Section>
  );
}

function sentence(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
