import { Layers3 } from 'lucide-react';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Disclosure } from '@/components/ui/Disclosure';
import { EmptyState, Skeleton } from '@/components/ui/Skeleton';
import { ExplainAction } from '@/features/ai/ExplainAction';
import { useAuth } from '@/features/auth/AuthContext';
import { useCategoryIntelligence } from '@/features/workspace/queries';
import { useWorkspace } from '@/features/workspace/WorkspaceContext';
import { formatCurrency } from '@/lib/format';

export function CategoryIntelligenceSection() {
  const { user } = useAuth();
  const categories = useCategoryIntelligence();
  const { month, year } = useWorkspace();
  const { openCategorySpend } = useDashboardUi();
  const currency = user?.currency ?? 'INR';
  const items = categories.data?.categories ?? [];
  const active = items
    .filter((category) => category.total_spend > 0 || category.transaction_count > 0)
    .sort((a, b) => b.total_spend - a.total_spend);
  const idle = items.filter((category) => !active.includes(category));
  const largest = Math.max(...active.map((category) => category.total_spend), 1);
  const total = active.reduce((sum, category) => sum + category.total_spend, 0);

  if (categories.isLoading) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Loading categories">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-16" />
        ))}
      </div>
    );
  }

  if (active.length === 0) {
    return (
      <EmptyState
        icon={<Layers3 />}
        title="No category spending yet"
        description="Categories appear once categorized debit transactions exist."
      />
    );
  }

  return (
    <section aria-labelledby="category-ranking-title" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="category-ranking-title" className="text-lg font-semibold tracking-tight">
          Spending by category
        </h2>
        <p className="text-sm text-muted-foreground">
          {active.length} {active.length === 1 ? 'category' : 'categories'} ·{' '}
          <span className="money-value font-medium text-foreground">
            {formatCurrency(total, currency)}
          </span>
        </p>
      </div>

      <ol className="divide-y divide-border rounded-xl border border-border bg-card">
        {active.map((category) => {
          const usage = category.budget_usage_pct;
          const share = (category.total_spend / largest) * 100;
          return (
            <li
              key={category.category_id ?? category.name}
              className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6"
            >
              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate font-medium">
                    <span aria-hidden="true">{category.icon} </span>
                    {category.name}
                    {category.parent_name ? (
                      <span className="text-sm font-normal text-muted-foreground">
                        {' '}
                        · {category.parent_name}
                      </span>
                    ) : null}
                  </p>
                  <p className="money-value shrink-0 font-semibold">
                    {formatCurrency(category.total_spend, currency)}
                  </p>
                </div>
                <div
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full bg-primary/70"
                    style={{ width: `${share}%` }}
                  />
                </div>
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span>
                    {category.transaction_count}{' '}
                    {category.transaction_count === 1 ? 'transaction' : 'transactions'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{monthChangeLabel(category.month_change_pct)}</span>
                  {usage != null ? (
                    <Badge variant={usage >= 100 ? 'danger' : usage >= 80 ? 'warning' : 'outline'}>
                      {Math.round(usage)}% of {formatCurrency(category.budget_limit ?? 0, currency)}{' '}
                      budget
                    </Badge>
                  ) : null}
                </p>
                {category.top_merchants.length ? (
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    Top:{' '}
                    {category.top_merchants
                      .slice(0, 3)
                      .map(
                        (merchant) =>
                          `${merchant.name} ${formatCurrency(merchant.total, currency)}`,
                      )
                      .join(' · ')}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-1 sm:justify-end">
                <ExplainAction
                  userId={user?.id}
                  payload={{
                    month,
                    year,
                    subject_id: category.category_id ?? category.name,
                    surface: 'category',
                    title: category.name,
                    description: `${category.transaction_count} transaction(s), spend ${formatCurrency(category.total_spend, currency)}.`,
                    metrics: {
                      budget_usage_pct: category.budget_usage_pct,
                      month_change_pct: category.month_change_pct,
                    },
                  }}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`View ${category.name} transactions`}
                  onClick={() => openCategorySpend(category.name, category.category_id)}
                >
                  Transactions
                </Button>
              </div>
            </li>
          );
        })}
      </ol>

      {idle.length ? (
        <Disclosure
          summary={`${idle.length} ${idle.length === 1 ? 'category' : 'categories'} with no spending`}
        >
          <p className="text-sm text-muted-foreground">
            {idle.map((category) => category.name).join(', ')}
          </p>
        </Disclosure>
      ) : null}
    </section>
  );
}

function monthChangeLabel(value: number | null | undefined): string {
  if (value == null) return 'No prior month';
  if (value === 0) return 'Same as last month';
  return `${value > 0 ? '+' : ''}${value}% vs last month`;
}
