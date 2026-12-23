import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Download,
  FileText,
  X,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { Card, CardContent } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Segmented } from '@/components/ui/Segmented';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';
import { useTransactions } from '@/features/workspace/queries';
import { useWorkspace } from '@/features/workspace/WorkspaceContext';
import { useAuth } from '@/features/auth/AuthContext';
import { useDashboardUi } from '@/app/DashboardUiContext';
import { useSync } from '@/features/workspace/SyncContext';
import { api } from '@/lib/api';
import {
  formatDate,
  formatPaymentMethod,
  formatSignedAmount,
  initials,
  relativeDateGroup,
} from '@/lib/format';
import type { Transaction } from '@/lib/types';

type TypeFilter = 'all' | 'review' | 'debit' | 'credit' | 'refund';

const TYPE_FILTERS = new Set<TypeFilter>(['all', 'review', 'debit', 'credit', 'refund']);
const DEFAULT_SORT_FIELD = 'transaction_date';
const SORT_FIELDS = new Set([
  'merchant_normalized',
  'transaction_date',
  'payment_method',
  'amount',
]);

const GROUP_ORDER = ['Today', 'Yesterday', 'This week', 'Earlier'] as const;

const TONE_CLASS: Record<string, string> = {
  positive: 'text-success',
  negative: 'text-danger',
  neutral: 'text-warning',
};

const LEDGER_SUBTYPE_LABELS: Record<string, string> = {
  emi_conversion_purchase: 'EMI conversion debit',
  emi_conversion_credit: 'EMI conversion credit',
  emi_principal: 'EMI principal',
  emi_interest: 'EMI interest',
  emi_tax: 'EMI tax',
  emi_processing_fee: 'EMI processing fee',
  emi_fee_reversal: 'EMI fee reversal',
  emi_preclosure_principal: 'EMI preclosure principal',
  emi_preclosure_interest: 'EMI preclosure interest',
};

function transactionContext(transaction: Transaction) {
  if (transaction.card_event === 'payment') {
    return 'Card payment · excluded from spend';
  }
  if (transaction.ledger_subtype) {
    const label =
      LEDGER_SUBTYPE_LABELS[transaction.ledger_subtype] ??
      transaction.ledger_subtype.replaceAll('_', ' ');
    return transaction.is_accounting_adjustment
      ? `${label} · excluded from spend`
      : `${label} · ${transaction.category_name || 'Uncategorized'}`;
  }
  return transaction.category_name || 'Uncategorized';
}

export function TransactionsSection({ layoutToggle }: { layoutToggle?: React.ReactNode } = {}) {
  const { user } = useAuth();
  const { month, year } = useWorkspace();
  const {
    categoryDrill,
    setCategoryDrill,
    explorerSearch,
    setExplorerSearch,
    focusReview,
    setQuickAddOpen,
  } = useDashboardUi();
  const { running, runSync } = useSync();
  const currency = user?.currency ?? 'INR';
  const [noteSearch, setNoteSearch] = useState(
    () => new URLSearchParams(window.location.search).get('note') ?? '',
  );
  const [debouncedNoteSearch, setDebouncedNoteSearch] = useState(noteSearch);
  const [filtersOpen, setFiltersOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('note') || params.getAll('tag').length);
  });
  const [selectedTags, setSelectedTags] = useState<string[]>(() =>
    new URLSearchParams(window.location.search).getAll('tag').filter(Boolean),
  );

  const [type, setType] = useState<TypeFilter>(() => {
    const value = new URLSearchParams(window.location.search).get('type') as TypeFilter | null;
    return value && TYPE_FILTERS.has(value) ? value : 'all';
  });
  const [sorting, setSorting] = useState<SortingState>(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedField = params.get('sort') || DEFAULT_SORT_FIELD;
    const field = SORT_FIELDS.has(requestedField) ? requestedField : DEFAULT_SORT_FIELD;
    const direction = params.get('direction');
    return [{ id: field, desc: direction !== 'asc' }];
  });
  const hasServerFilters =
    categoryDrill?.spendOnly || debouncedNoteSearch.trim() !== '' || selectedTags.length > 0;
  const transactions = useTransactions(
    hasServerFilters
      ? {
          note: debouncedNoteSearch.trim() || undefined,
          tags: selectedTags,
          ...(categoryDrill?.spendOnly && {
            spendOnly: true,
            categoryId:
              categoryDrill.categoryId !== categoryDrill.label
                ? categoryDrill.categoryId
                : undefined,
          }),
        }
      : undefined,
  );
  const tagSourceTransactions = useTransactions();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedNoteSearch(noteSearch);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [noteSearch]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (type === 'all') params.delete('type');
    else params.set('type', type);

    const query = explorerSearch.trim();
    if (query) params.set('q', query);
    else params.delete('q');

    const note = debouncedNoteSearch.trim();
    if (note) params.set('note', note);
    else params.delete('note');

    params.delete('tag');
    for (const tag of selectedTags) params.append('tag', tag);

    if (categoryDrill?.categoryId) params.set('category', categoryDrill.categoryId);
    else params.delete('category');
    if (categoryDrill?.spendOnly) {
      params.set('spend', '1');
      params.set('categoryLabel', categoryDrill.label);
    } else {
      params.delete('spend');
      params.delete('categoryLabel');
    }

    const sort = sorting[0];
    if (!sort || (sort.id === DEFAULT_SORT_FIELD && sort.desc)) {
      params.delete('sort');
      params.delete('direction');
    } else if (sort) {
      params.set('sort', sort.id);
      params.set('direction', sort.desc ? 'desc' : 'asc');
    }

    const queryString = params.toString();
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${queryString ? `?${queryString}` : ''}${window.location.hash}`,
    );
  }, [categoryDrill, debouncedNoteSearch, explorerSearch, selectedTags, sorting, type]);

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>(selectedTags);
    for (const transaction of tagSourceTransactions.data ?? []) {
      for (const tag of transaction.tags ?? []) {
        const normalized = tag.trim();
        if (normalized) tagSet.add(normalized);
      }
    }
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [selectedTags, tagSourceTransactions.data]);

  const filtered = useMemo(() => {
    let list = transactions.data ?? [];
    if (categoryDrill) {
      list = list.filter(
        (t) =>
          (t.category_name || 'Uncategorized') === categoryDrill.label ||
          t.category_id === categoryDrill.categoryId,
      );
    }
    if (type === 'review') list = list.filter((t) => !t.reviewed_flag);
    else if (type !== 'all') list = list.filter((t) => t.transaction_type === type);

    const q = explorerSearch.trim().toLowerCase();
    if (q) {
      list = list.filter((t) =>
        [t.merchant_normalized, t.merchant_raw, t.account_last4, t.reference_id]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q)),
      );
    }
    return list;
  }, [transactions.data, categoryDrill, type, explorerSearch]);

  const groups = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of filtered) {
      const key = relativeDateGroup(t.transaction_date);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return GROUP_ORDER.filter((g) => map.has(g)).map((g) => ({ group: g, items: map.get(g)! }));
  }, [filtered]);

  const columns = useMemo<ColumnDef<Transaction>[]>(
    () => [
      {
        accessorKey: 'merchant_normalized',
        header: 'Merchant',
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-xs font-semibold text-accent-foreground">
              {initials(row.original.merchant_normalized || row.original.merchant_raw || '?')}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {row.original.merchant_normalized || row.original.merchant_raw || 'Unknown'}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {transactionContext(row.original)}
              </p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'transaction_date',
        header: 'Date',
        cell: ({ getValue }) => (
          <span className="whitespace-nowrap tabular-nums text-muted-foreground">
            {formatDate(String(getValue()))}
          </span>
        ),
      },
      {
        accessorKey: 'payment_method',
        header: 'Method',
        cell: ({ getValue }) => (
          <span className="text-muted-foreground">
            {formatPaymentMethod(getValue() as string | null)}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => <TransactionStatus transaction={row.original} />,
        enableSorting: false,
      },
      {
        accessorKey: 'amount',
        header: 'Amount',
        cell: ({ row }) => {
          const amount = formatSignedAmount(
            row.original.amount,
            row.original.transaction_type,
            currency,
          );
          return (
            <span className={`whitespace-nowrap font-semibold ${TONE_CLASS[amount.tone]}`}>
              {amount.text}
            </span>
          );
        },
      },
    ],
    [currency],
  );
  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 12 } },
  });

  const hasFilters =
    !!categoryDrill ||
    type !== 'all' ||
    explorerSearch.trim() !== '' ||
    debouncedNoteSearch.trim() !== '' ||
    selectedTags.length > 0;
  const exportActions = user ? (
    <div className="ml-auto flex gap-2">
      <ButtonLink href={api.csvUrl(user.id, month, year)} variant="outline" size="sm">
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="max-sm:sr-only">CSV</span>
      </ButtonLink>
      <ButtonLink
        href={api.reportUrl(user.id, month, year)}
        target="_blank"
        rel="noreferrer"
        variant="outline"
        size="sm"
      >
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="max-sm:sr-only">Report</span>
      </ButtonLink>
    </div>
  ) : null;

  const advancedFilterCount = (debouncedNoteSearch.trim() ? 1 : 0) + selectedTags.length;

  return (
    <div>
      <Card>
        <CardContent className="p-3 sm:p-4">
          <div data-testid="transaction-toolbar" className="mb-3 grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[12rem] flex-1">
                <Search
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  className="pl-9"
                  aria-label="Search transactions by merchant, account, or reference"
                  name="transaction-ledger-search"
                  autoComplete="off"
                  placeholder="Search merchant, account or reference…"
                  value={explorerSearch}
                  onChange={(e) => setExplorerSearch(e.target.value)}
                />
              </div>
              <Button
                variant="outline"
                aria-expanded={filtersOpen}
                aria-controls="ledger-filters"
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
                <span className="max-sm:sr-only">Filters</span>
                {advancedFilterCount || type !== 'all' ? (
                  <span className="rounded-full bg-primary/10 px-1.5 text-xs tabular-nums text-primary">
                    {advancedFilterCount + (type !== 'all' ? 1 : 0)}
                  </span>
                ) : null}
              </Button>
              {layoutToggle}
              {exportActions}
            </div>
            {filtersOpen ? (
              <div
                id="ledger-filters"
                className="grid gap-3 rounded-lg border border-border bg-muted/40 p-3"
              >
                <Segmented
                  className="flex-wrap justify-self-start"
                  aria-label="Transaction type filters"
                  value={type}
                  onChange={setType}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'review', label: 'Needs review' },
                    { value: 'debit', label: 'Debits' },
                    { value: 'credit', label: 'Credits' },
                    { value: 'refund', label: 'Refunds' },
                  ]}
                />
                <div className="relative max-w-md">
                  <Search
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    className="pl-9"
                    aria-label="Search transaction notes"
                    name="transaction-note-search"
                    autoComplete="off"
                    placeholder="Search notes…"
                    value={noteSearch}
                    onChange={(event) => setNoteSearch(event.target.value)}
                  />
                </div>
                {availableTags.length > 0 ? (
                  <div
                    role="group"
                    className="flex flex-wrap items-center gap-2"
                    aria-label="Filter by tags"
                  >
                    <span className="text-sm text-muted-foreground">Tags</span>
                    {availableTags.map((tag) => {
                      const active = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setSelectedTags((current) =>
                              current.includes(tag)
                                ? current.filter((value) => value !== tag)
                                : [...current, tag],
                            )
                          }
                          className={`focus-ring min-h-8 rounded-full border px-3 text-sm transition-colors ${
                            active
                              ? 'border-primary/40 bg-primary/10 text-primary'
                              : 'border-border bg-card text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
          {hasFilters && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {categoryDrill && (
                <FilterChip
                  label={`${categoryDrill.spendOnly ? 'Spending' : 'Category'}: ${categoryDrill.label}`}
                  onClear={() => setCategoryDrill(null)}
                />
              )}
              {type !== 'all' && (
                <FilterChip label={`Type: ${type}`} onClear={() => setType('all')} />
              )}
              {explorerSearch.trim() && (
                <FilterChip
                  label={`Search: ${explorerSearch}`}
                  onClear={() => setExplorerSearch('')}
                />
              )}
              {debouncedNoteSearch.trim() && (
                <FilterChip
                  label={`Note: ${debouncedNoteSearch}`}
                  onClear={() => {
                    setNoteSearch('');
                    setDebouncedNoteSearch('');
                  }}
                />
              )}
              {selectedTags.map((tag) => (
                <FilterChip
                  key={tag}
                  label={`Tag: ${tag}`}
                  onClear={() =>
                    setSelectedTags((current) => current.filter((value) => value !== tag))
                  }
                />
              ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCategoryDrill(null);
                  setType('all');
                  setExplorerSearch('');
                  setNoteSearch('');
                  setDebouncedNoteSearch('');
                  setSelectedTags([]);
                }}
              >
                Clear all
              </Button>
            </div>
          )}

          <p className="sr-only" role="status" aria-live="polite">
            {transactions.isLoading
              ? 'Refreshing transaction results.'
              : `${filtered.length} transaction${filtered.length === 1 ? '' : 's'} shown.`}
          </p>

          {transactions.isLoading ? (
            <div className="grid gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" aria-hidden="true" />}
              title={hasFilters ? 'No transactions match these filters' : 'Your ledger is ready'}
              description={
                hasFilters
                  ? 'Clear a filter, or return to the full ledger.'
                  : 'Add a verified activity or sync your inbox to build the evidence trail.'
              }
              action={
                hasFilters ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCategoryDrill(null);
                      setType('all');
                      setExplorerSearch('');
                      setNoteSearch('');
                      setDebouncedNoteSearch('');
                      setSelectedTags([]);
                    }}
                  >
                    Clear filters
                  </Button>
                ) : (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button onClick={() => setQuickAddOpen(true)}>Add activity</Button>
                    <Button variant="outline" onClick={runSync} disabled={running}>
                      Sync inbox
                    </Button>
                  </div>
                )
              }
            />
          ) : (
            <>
              <div className="grid gap-4 lg:hidden">
                {groups.map(({ group, items }) => (
                  <div key={group}>
                    <p className="mb-2 text-xs font-medium text-muted-foreground">{group}</p>
                    <div className="grid gap-1.5">
                      {items.map((t) => {
                        const amount = formatSignedAmount(t.amount, t.transaction_type, currency);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => focusReview(t.id)}
                            className="dashboard-row focus-ring grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-left sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-xs font-semibold text-accent-foreground">
                              {initials(t.merchant_normalized || t.merchant_raw || '?')}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold">
                                {t.merchant_normalized || t.merchant_raw || 'Unknown'}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {transactionContext(t)} · {formatDate(t.transaction_date)}
                              </p>
                            </div>
                            <span
                              className={`text-right text-sm font-semibold tabular-nums ${TONE_CLASS[amount.tone]}`}
                            >
                              {amount.text}
                            </span>
                            <span className="hidden sm:inline-flex">
                              <TransactionStatus transaction={t} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <tr key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <th
                            key={header.id}
                            className={`border-b border-border px-3 py-2 text-xs font-medium text-muted-foreground ${
                              header.column.id === 'amount' ? 'text-right' : ''
                            }`}
                          >
                            {header.isPlaceholder ? null : header.column.getCanSort() ? (
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                onClick={header.column.getToggleSortingHandler()}
                              >
                                {flexRender(header.column.columnDef.header, header.getContext())}
                                <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                              </button>
                            ) : (
                              flexRender(header.column.columnDef.header, header.getContext())
                            )}
                          </th>
                        ))}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {table.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        tabIndex={0}
                        aria-label={`Review transaction ${row.original.merchant_normalized || row.original.merchant_raw}`}
                        onClick={() => focusReview(row.original.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            focusReview(row.original.id);
                          }
                        }}
                        className="cursor-pointer border-b border-border/70 transition-colors last:border-b-0 hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td
                            key={cell.id}
                            className={`px-3 py-2.5 ${cell.column.id === 'amount' ? 'text-right tabular-nums' : ''}`}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-3 flex items-center justify-between text-sm text-muted-foreground">
                  <span>
                    Page {table.getState().pagination.pageIndex + 1} of{' '}
                    {Math.max(table.getPageCount(), 1)}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => table.previousPage()}
                      disabled={!table.getCanPreviousPage()}
                      aria-label="Previous transaction page"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => table.nextPage()}
                      disabled={!table.getCanNextPage()}
                      aria-label="Next transaction page"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TransactionStatus({ transaction }: { transaction: Transaction }) {
  if (transaction.is_transfer) return <Badge variant="outline">Transfer</Badge>;
  if (transaction.is_accounting_adjustment) return <Badge variant="outline">Adjustment</Badge>;
  if (transaction.card_event === 'payment') return <Badge variant="outline">Card payment</Badge>;
  if (transaction.reviewed_flag) return <span className="sr-only">Reviewed</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-warning" />
      Needs review
    </span>
  );
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted px-2.5 py-1 text-xs">
      {label}
      <button type="button" onClick={onClear} aria-label={`Clear ${label}`}>
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </span>
  );
}
