import { useState } from 'react';
import { Brain, CalendarClock, Store, Trash2, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Skeleton';
import {
  useDeleteLearnedMerchantRule,
  useLearnedMerchantRules,
  useMerchants,
} from '@/features/workspace/queries';
import { useAuth } from '@/features/auth/AuthContext';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { useToast } from '@/components/ui/Toast';
import { formatCurrency } from '@/lib/format';
import type { MerchantSummary } from '@/lib/types';
import { Dialog } from '@/components/ui/Dialog';

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function MerchantIntelligenceSection() {
  const { user } = useAuth();
  const merchants = useMerchants();
  const rules = useLearnedMerchantRules();
  const deleteRule = useDeleteLearnedMerchantRule();
  const { notify } = useToast();
  const { setExplorerSearch, scrollTo } = useDashboardUi();
  const currency = user?.currency ?? 'INR';
  const top = merchants.data ?? [];
  const [pendingRule, setPendingRule] = useState<{ id: string; descriptor: string } | null>(null);

  const forgetRule = (ruleId: string, descriptor: string) => {
    setPendingRule({ id: ruleId, descriptor });
  };

  const confirmForget = async () => {
    if (!pendingRule) return;
    try {
      await deleteRule.mutateAsync(pendingRule.id);
      setPendingRule(null);
      notify('Learned merchant mapping removed', 'success');
    } catch (error) {
      notify((error as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-8">
      {merchants.isLoading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading merchants">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      ) : top.length === 0 ? (
        <EmptyState
          icon={<Store />}
          title="No merchants yet"
          description="Merchants appear after debit transactions are available."
        />
      ) : (
        <section aria-labelledby="merchant-patterns-title" className="space-y-4">
          <div>
            <h2 id="merchant-patterns-title" className="text-lg font-semibold tracking-tight">
              Merchants this month
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Recurring needs a real cadence. Similar purchases alone aren’t subscriptions.
            </p>
          </div>
          <ol className="divide-y divide-border rounded-xl border border-border bg-card">
            {top.slice(0, 10).map((merchant) => {
              const status = statusLabel(merchant);
              return (
                <li
                  key={`${merchant.merchant_key}-${merchant.category_id ?? 'none'}`}
                  className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-medium">{merchant.name}</span>
                        {status ? (
                          <Badge variant={statusVariant(merchant)} className="shrink-0">
                            {status}
                          </Badge>
                        ) : null}
                      </p>
                      <p className="money-value shrink-0 font-semibold">
                        {formatCurrency(merchant.total_spend, currency)}
                      </p>
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
                      <span>{merchant.category || 'Uncategorized'}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {merchant.transaction_count}{' '}
                        {merchant.transaction_count === 1 ? 'transaction' : 'transactions'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>avg {formatCurrency(merchant.avg_spend, currency)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {merchant.recurrence_cadence ? (
                          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {merchant.recurrence_cadence
                          ? `${merchant.recurrence_cadence}, next ${formatExpectedDate(merchant.next_expected_date)}`
                          : formatMonthChange(merchant.month_change_pct)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 sm:justify-end">
                    {status ? (
                      <span className="text-sm tabular-nums text-muted-foreground">
                        <span className="sr-only">
                          Cadence confidence {Math.round(merchant.recurrence_confidence * 100)}%
                        </span>
                        <span aria-hidden="true">
                          {Math.round(merchant.recurrence_confidence * 100)}% sure
                        </span>
                      </span>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`View ${merchant.name} transactions`}
                      onClick={() => {
                        setExplorerSearch(merchant.name);
                        scrollTo('transactions');
                      }}
                    >
                      Transactions
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <section aria-labelledby="learned-rules-title" className="space-y-3">
        <div>
          <h2 id="learned-rules-title" className="flex items-center gap-2 font-semibold">
            <Brain className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            Learned from your corrections
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Private to you. Forget any mapping at any time.
          </p>
        </div>

        {rules.isLoading ? (
          <Skeleton className="h-16" />
        ) : rules.data?.length ? (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {rules.data.map((rule) => (
              <li
                key={rule.id}
                className="grid min-w-0 gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {rule.raw_descriptor} <span className="text-muted-foreground">→</span>{' '}
                    {rule.normalized_name}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {Math.round(rule.confidence * 100)}% confidence
                  </p>
                </div>
                <time className="text-sm text-muted-foreground" dateTime={rule.updated_at}>
                  {DATE_FORMAT.format(new Date(rule.updated_at))}
                </time>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Forget learned mapping for ${rule.raw_descriptor}`}
                  disabled={deleteRule.isPending}
                  onClick={() => void forgetRule(rule.id, rule.raw_descriptor)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            None yet. Correct a merchant in Activity and it appears here.
          </p>
        )}
      </section>

      <Dialog
        open={Boolean(pendingRule)}
        onClose={() => {
          if (!deleteRule.isPending) setPendingRule(null);
        }}
        title="Forget this learned mapping?"
        description="Future imports will stop using this exact correction. Existing transactions keep their current values."
      >
        <div className="rounded-lg border border-border p-4 text-sm">
          <p className="font-medium">{pendingRule?.descriptor}</p>
          <p className="mt-1 text-muted-foreground">Ledger evidence isn’t deleted.</p>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            onClick={() => setPendingRule(null)}
            disabled={deleteRule.isPending}
          >
            Keep mapping
          </Button>
          <Button
            variant="danger"
            onClick={() => void confirmForget()}
            disabled={deleteRule.isPending}
          >
            {deleteRule.isPending ? 'Forgetting…' : 'Forget mapping'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function statusVariant(merchant: MerchantSummary): 'success' | 'warning' | 'outline' {
  if (merchant.recurrence_status === 'mature') return 'success';
  if (merchant.recurrence_status === 'early' || merchant.recurrence_status === 'missed') {
    return 'warning';
  }
  return 'outline';
}

function statusLabel(merchant: MerchantSummary): string | null {
  if (merchant.recurrence_status === 'mature') return 'Recurring';
  if (merchant.recurrence_status === 'early') return 'Early signal';
  if (merchant.recurrence_status === 'missed') return 'Possibly missed';
  return null;
}

function formatExpectedDate(value?: string | null): string {
  return value ? DATE_FORMAT.format(new Date(`${value}T00:00:00`)) : 'Not enough evidence';
}

function formatMonthChange(value?: number | null): string {
  if (value == null) return 'No prior month';
  return `${value > 0 ? '+' : ''}${value}% vs last month`;
}
