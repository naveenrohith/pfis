import { ArrowRight } from 'lucide-react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { Panel, Section } from '@/components/system/PageHeader';
import { KeyValueList } from '@/components/system/Stat';
import { Button } from '@/components/ui/Button';
import { SectionSkeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/AuthContext';
import { useWorkspaceSnapshot } from '@/features/workspace/queries';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

const severityDot: Record<string, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

/**
 * "What changed" — the observed signals behind the Today brief.
 * Moved from Today (#guidance) so Today stays a single, short page.
 */
export function WhyItChangedPanel() {
  const { user } = useAuth();
  const { scrollTo } = useDashboardUi();
  const workspace = useWorkspaceSnapshot();

  if (workspace.isLoading) return <SectionSkeleton label="what changed" rows={2} />;
  if (workspace.isError || !workspace.data) return null;

  const data = workspace.data;
  const currency = user?.currency ?? 'INR';
  const health = data.financial_health;
  const projection = data.projection;
  const lowData =
    (data.snapshot?.transaction_count ?? 0) === 0 || health?.data_sufficiency === 'low';
  const evidence = (data.insights ?? []).slice(0, 2);
  const burden = health?.recurring_burden;

  return (
    <Section id="guidance" title="What changed">
      <Panel padded={false} className="divide-y divide-border">
        {lowData ? (
          <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <p className="text-sm text-muted-foreground">
              Too little activity to call a trend yet.
            </p>
            <Button variant="link" className="px-0" onClick={() => scrollTo('transactions')}>
              Review activity <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Button>
          </div>
        ) : evidence.length ? (
          <ul className="divide-y divide-border">
            {evidence.map((item, index) => (
              <li key={`${item.title}-${index}`} className="flex gap-3 p-4 sm:p-5">
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                    severityDot[item.severity] ?? 'bg-muted-foreground/50',
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{item.description}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted-foreground sm:p-5">
            No unusual movement this month.
          </p>
        )}
        <div className="px-4 sm:px-5">
          <KeyValueList
            aria-label="Supporting signals"
            items={[
              {
                key: 'burden',
                label: 'Recurring burden',
                value:
                  burden == null
                    ? '—'
                    : `${burden.toFixed(1)}%${
                        projection
                          ? ` · ${formatCurrency(projection.recurring_commitments, currency)}`
                          : ''
                      }`,
              },
              {
                key: 'confidence',
                label: 'Data confidence',
                value:
                  health?.data_confidence == null ? 'Not available' : `${health.data_confidence}%`,
              },
            ]}
          />
        </div>
      </Panel>
    </Section>
  );
}
