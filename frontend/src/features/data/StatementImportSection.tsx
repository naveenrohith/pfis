import { FormEvent, type ReactNode, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  FileUp,
  Landmark,
  LockKeyhole,
  ShieldCheck,
  Unlink,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Disclosure } from '@/components/ui/Disclosure';
import { Button } from '@/components/ui/Button';
import { Label, Select } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/AuthContext';
import { queryKeys, useAccountLinkRules, useAccounts } from '@/features/workspace/queries';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import type { StatementImportResult } from '@/lib/types';
import { DepositStatementReviewPanel } from './DepositStatementReviewPanel';
import { GmailStatementPicker } from './GmailStatementPicker';
import { StatementAnalysisReviewPanel } from './StatementAnalysisReviewPanel';

const MAX_STATEMENT_BYTES = 10 * 1024 * 1024;

export function StatementImportSection() {
  const { user } = useAuth();
  const accounts = useAccounts();
  const queryClient = useQueryClient();
  const statementAccounts = useMemo(
    () =>
      (accounts.data ?? []).filter(
        (account) =>
          account.is_active &&
          (account.account_type === 'credit_card' || account.account_type === 'bank'),
      ),
    [accounts.data],
  );
  const [accountId, setAccountId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<'gmail' | 'upload'>('upload');
  const [gmailResult, setGmailResult] = useState<StatementImportResult | null>(null);
  const [fileError, setFileError] = useState('');
  const detectStatement = useMutation({
    mutationFn: (candidate: File) => {
      if (!user) throw new Error('Sign in before checking a statement');
      if (candidate.size > MAX_STATEMENT_BYTES) {
        throw new Error('Statements must be 10 MB or smaller');
      }
      return api.detectStatement(user.id, candidate);
    },
  });
  const detectedInstitution = detectStatement.data?.institution?.toUpperCase();
  const compatibleAccounts = useMemo(() => {
    if (detectStatement.data?.product_type === 'credit_card') {
      return statementAccounts.filter((account) => account.account_type === 'credit_card');
    }
    if (detectStatement.data?.product_type === 'deposit_account') {
      return statementAccounts.filter(
        (account) =>
          account.account_type === 'bank' &&
          account.identity_status === 'confirmed' &&
          (!detectedInstitution ||
            account.institution_name.toUpperCase().includes(detectedInstitution)),
      );
    }
    return statementAccounts;
  }, [detectStatement.data?.product_type, detectedInstitution, statementAccounts]);
  const selectionEnabled = detectStatement.data?.support_status === 'supported';
  const selectedAccountId = selectionEnabled
    ? compatibleAccounts.some((account) => account.id === accountId)
      ? accountId
      : compatibleAccounts[0]?.id || ''
    : '';
  async function invalidateImportQueries(imported: StatementImportResult, targetAccountId: string) {
    if (!user) return;
    const invalidations = [
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts(user.id) }),
      queryClient.invalidateQueries({ queryKey: ['transactions', user.id] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.statementReview(user.id) }),
      queryClient.invalidateQueries({ queryKey: ['balanceForecast', user.id, targetAccountId] }),
    ];
    if (imported.product_type === 'credit_card') {
      invalidations.push(
        queryClient.invalidateQueries({ queryKey: ['cardOverview', user.id, targetAccountId] }),
        queryClient.invalidateQueries({ queryKey: ['cardDueRunway', user.id, targetAccountId] }),
      );
    } else if (imported.deposit_account_statement) {
      invalidations.push(
        queryClient.invalidateQueries({ queryKey: queryKeys.depositStatementReview(user.id) }),
      );
    }
    await Promise.all(invalidations);
  }
  const importStatement = useMutation({
    mutationFn: ({
      targetAccountId,
      statementFile,
    }: {
      targetAccountId: string;
      statementFile: File;
    }) => {
      if (!user || !targetAccountId) {
        throw new Error('Choose a compatible account and PDF statement');
      }
      if (detectStatement.data?.support_status !== 'supported') {
        throw new Error('PFIS must recognize a supported statement before import');
      }
      return api.importStatement(user.id, targetAccountId, statementFile);
    },
    onSuccess: async (imported, variables) => {
      await invalidateImportQueries(imported, variables.targetAccountId);
    },
  });
  const result = source === 'gmail' ? gmailResult : importStatement.data;
  const cardStatement = result?.credit_card_statement ?? null;
  const depositStatement = result?.deposit_account_statement ?? null;
  const resultLines = cardStatement?.lines ?? depositStatement?.lines ?? [];
  const outcomes = resultLines.reduce<Record<string, number>>((counts, line) => {
    counts[line.review_outcome] = (counts[line.review_outcome] ?? 0) + 1;
    return counts;
  }, {});
  const detection = detectStatement.data;
  const institutionLabel = detection?.institution
    ? detection.institution.toUpperCase()
    : 'Unidentified issuer';
  const productLabel =
    detection?.product_type === 'credit_card'
      ? `${institutionLabel} credit card`
      : detection?.product_type === 'deposit_account'
        ? `${institutionLabel} bank account`
        : 'Statement type pending';
  const detectionBlocked = Boolean(detection && detection.support_status !== 'supported');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || !selectedAccountId) return;
    importStatement.mutate({ targetAccountId: selectedAccountId, statementFile: file });
  }

  function chooseFile(candidate: File | null) {
    setFile(candidate);
    setAccountId('');
    setFileError('');
    importStatement.reset();
    detectStatement.reset();
    if (!candidate) return;
    if (candidate.size > MAX_STATEMENT_BYTES) {
      setFileError('Statements must be 10 MB or smaller');
      return;
    }
    detectStatement.mutate(candidate);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Import a statement</h2>
          <p role="status" className="mt-1 text-sm text-muted-foreground">
            {result
              ? 'Import receipt'
              : source === 'gmail'
                ? 'Choose a Gmail attachment'
                : detectionBlocked
                  ? 'Check the statement format'
                  : detection
                    ? 'Confirm the matching account'
                    : file
                      ? 'Check document details'
                      : 'Choose a source and statement'}
          </p>
        </div>
        <div
          className="inline-flex rounded-lg border border-border bg-card p-1"
          role="group"
          aria-label="Statement source"
        >
          {(
            [
              ['upload', 'Upload PDF'],
              ['gmail', 'From Gmail'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={source === value}
              onClick={() => setSource(value)}
              className={`focus-ring min-h-9 rounded-md px-3 text-sm font-medium transition-colors duration-100 ${
                source === value
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      <p className="-mt-3 flex items-start gap-2 text-sm text-muted-foreground">
        <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
        <span>
          <span className="font-medium text-foreground">Extract, then delete</span> · PDFs,
          passwords, full account numbers and contact details aren’t kept.
        </span>
      </p>
      {source === 'gmail' ? (
        <div>
          <GmailStatementPicker
            key={user?.id}
            userId={user?.id ?? ''}
            accounts={accounts.data ?? []}
            onImported={async (imported, targetAccountId) => {
              setGmailResult(imported);
              await invalidateImportQueries(imported, targetAccountId);
            }}
          />
        </div>
      ) : null}
      <div
        className={
          result && source === 'upload'
            ? 'grid gap-6 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]'
            : 'max-w-3xl'
        }
      >
        <section
          className={`rounded-xl border border-border bg-card p-5 sm:p-6 ${source === 'gmail' ? 'hidden' : ''}`}
          aria-labelledby="statement-upload-title"
        >
          <h3 id="statement-upload-title" className="font-semibold">
            Upload a PDF
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            PFIS checks the bank, product and layout before an account can be chosen.
          </p>
          <form className="mt-5 flex flex-col gap-5" onSubmit={submit}>
            <div className="order-2 space-y-1.5">
              <div className="flex items-center">
                <StepNumber n={2} />
                <Label htmlFor="statement-account">Matching financial account</Label>
              </div>
              <Select
                id="statement-account"
                value={selectedAccountId}
                onChange={(event) => setAccountId(event.target.value)}
                disabled={!detection || detectionBlocked || !compatibleAccounts.length}
                required
              >
                {!selectionEnabled ? (
                  <option value="">Choose a file to match an account</option>
                ) : null}
                {!compatibleAccounts.length && selectionEnabled ? (
                  <option value="">Add a compatible account first</option>
                ) : null}
                {compatibleAccounts.map((card) => (
                  <option key={card.id} value={card.id}>
                    {card.institution_name} · {card.masked_number}
                  </option>
                ))}
              </Select>
            </div>
            <div className="order-1 space-y-1.5">
              <div className="flex items-center">
                <StepNumber n={1} />
                <Label htmlFor="statement-file">Digital PDF</Label>
              </div>
              <input
                id="statement-file"
                type="file"
                accept="application/pdf,.pdf"
                name="statement_pdf"
                autoComplete="off"
                className="focus-ring min-h-11 w-full rounded-lg border border-input bg-card/80 px-3.5 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-sm file:font-medium"
                onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
                required
              />
              <p className="text-sm text-muted-foreground">
                Up to 10 MB. Password-protected PDFs aren’t supported.
              </p>
            </div>
            <Button
              type="submit"
              className="order-3 self-start"
              disabled={
                !file ||
                !selectedAccountId ||
                detection?.support_status !== 'supported' ||
                detectStatement.isPending ||
                importStatement.isPending
              }
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              {importStatement.isPending ? 'Importing…' : 'Import verified statement'}
            </Button>
            {fileError || detectStatement.error || importStatement.error ? (
              <p role="alert" className="order-4 text-sm font-medium text-danger">
                {fileError || detectStatement.error?.message || importStatement.error?.message}
              </p>
            ) : null}
            {detectionBlocked ? (
              <p role="status" className="order-4 text-sm font-medium text-warning">
                PFIS recognizes this bank, but its exact layout is not write-enabled yet. Nothing
                was imported.
              </p>
            ) : null}
          </form>
          <div
            className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center"
            role="status"
            aria-live="polite"
          >
            <EvidenceStep
              icon={<FileSearch className="h-4 w-4" aria-hidden="true" />}
              label="Source"
              value={detectStatement.isPending ? 'Reading PDF…' : file?.name || 'Choose a PDF'}
            />
            <ArrowRight
              className="hidden h-4 w-4 text-muted-foreground sm:block"
              aria-hidden="true"
            />
            <EvidenceStep
              icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
              label="Recognized as"
              value={
                detectionBlocked
                  ? `${productLabel} · review required`
                  : detection
                    ? productLabel
                    : 'Waiting for source'
              }
            />
            <ArrowRight
              className="hidden h-4 w-4 text-muted-foreground sm:block"
              aria-hidden="true"
            />
            <EvidenceStep
              icon={<Landmark className="h-4 w-4" aria-hidden="true" />}
              label="Ledger destination"
              value={
                selectedAccountId
                  ? compatibleAccounts.find((account) => account.id === selectedAccountId)
                      ?.masked_number || 'Owned account selected'
                  : 'Needs a matching account'
              }
            />
          </div>
        </section>

        {result && (
          <section
            className="rounded-xl border border-border bg-card p-5 sm:p-6"
            aria-labelledby="statement-result-title"
          >
            <h2
              id="statement-result-title"
              className="flex items-center gap-2 text-lg font-semibold"
            >
              <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
              Import reconciled
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Uncertain lines stay outside the ledger until reviewed.
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-border py-4 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-muted-foreground">
                  {cardStatement ? 'Statement date' : 'Period end'}
                </dt>
                <dd className="mt-1 text-sm font-semibold">
                  {formatDate(cardStatement?.statement_date ?? depositStatement!.period_end)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">
                  {cardStatement ? 'Total due' : 'Closing balance'}
                </dt>
                <dd className="money-value mt-1 text-sm font-semibold">
                  {cardStatement
                    ? cardStatement.total_due == null
                      ? '—'
                      : formatCurrency(cardStatement.total_due, cardStatement.currency)
                    : formatCurrency(depositStatement!.closing_balance, depositStatement!.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">
                  {cardStatement ? 'Due date' : 'Opening balance'}
                </dt>
                <dd className="mt-1 text-sm font-semibold">
                  {cardStatement
                    ? cardStatement.due_date
                      ? formatDate(cardStatement.due_date)
                      : '—'
                    : formatCurrency(depositStatement!.opening_balance, depositStatement!.currency)}
                </dd>
              </div>
            </dl>
            <dl className="mt-4 grid grid-cols-4 gap-3">
              {[
                ['Matched', outcomes.matched ?? 0],
                ['Imported', outcomes.newly_imported ?? 0],
                ['Review', outcomes.needs_review ?? 0],
                ['Held', outcomes.ignored_by_rule ?? 0],
              ].map(([label, count]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="money-value text-lg font-semibold">{count}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4">
              <Badge variant={(outcomes.needs_review ?? 0) ? 'warning' : 'success'}>
                {(outcomes.needs_review ?? 0)
                  ? outcomes.needs_review === 1
                    ? '1 line needs evidence review'
                    : `${outcomes.needs_review} lines need evidence review`
                  : 'All lines settled'}
              </Badge>
            </div>
            {cardStatement && (outcomes.needs_review ?? 0) > 0 && (
              <a
                className="focus-ring mr-5 mt-3 inline-block py-3 font-medium text-primary"
                href="#review"
              >
                Review statement lines
              </a>
            )}
            <a
              className="focus-ring mt-3 inline-block py-3 font-medium text-primary"
              href="#transactions"
            >
              View transactions
            </a>
          </section>
        )}
      </div>
      <DepositStatementReviewPanel />
      {source === 'upload' && <StatementAnalysisReviewPanel file={file} detection={detection} />}
      {!statementAccounts.length && !accounts.isLoading ? (
        <EmptyState
          icon={<Landmark className="h-5 w-5" aria-hidden="true" />}
          title="Add a bank or credit-card account"
          description="Statements import into a confirmed account."
        />
      ) : null}
      <AccountLinkRulesSection />
    </div>
  );
}

function EvidenceStep({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium" title={value}>
          {value}
        </p>
      </div>
    </div>
  );
}

function AccountLinkRulesSection() {
  const { user } = useAuth();
  const accounts = useAccounts();
  const rules = useAccountLinkRules();
  const queryClient = useQueryClient();
  const eligibleAccounts = (accounts.data ?? []).filter(
    (account) => account.is_active && account.account_type !== 'unknown',
  );
  const [accountId, setAccountId] = useState('');
  const selected =
    eligibleAccounts.find((account) => account.id === accountId) ?? eligibleAccounts[0] ?? null;
  const suffix = selected?.masked_number.replace(/\D/g, '').slice(-4) ?? '';
  const createRule = useMutation({
    mutationFn: () => {
      if (!user || !selected || suffix.length !== 4) {
        throw new Error('Choose an account with a four-digit masked suffix');
      }
      return api.createAccountLinkRule(user.id, {
        financial_account_id: selected.id,
        evidence_kind: 'masked_suffix',
        evidence_value: suffix,
        currency: selected.currency,
      });
    },
    onSuccess: async () => {
      if (!user) return;
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.accountLinkRules(user.id),
        }),
        queryClient.invalidateQueries({ queryKey: queryKeys.accounts(user.id) }),
      ]);
    },
  });
  const deactivateRule = useMutation({
    mutationFn: (ruleId: string) => api.deactivateAccountLinkRule(user!.id, ruleId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.accountLinkRules(user!.id),
      });
    },
  });

  return (
    <Disclosure
      variant="panel"
      id="account-link-title"
      summary="Approved account linking"
      meta={
        (rules.data ?? []).filter((rule) => rule.is_active).length
          ? `${(rules.data ?? []).filter((rule) => rule.is_active).length} active`
          : undefined
      }
    >
      <p className="max-w-3xl text-sm text-muted-foreground">
        Approve a masked suffix only when it uniquely identifies the product. Past imports are
        repaired; manual corrections are never overwritten.
      </p>

      {eligibleAccounts.length ? (
        <form
          className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            createRule.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="account-link-product">Financial product</Label>
            <Select
              id="account-link-product"
              value={selected?.id ?? ''}
              onChange={(event) => setAccountId(event.target.value)}
            >
              {eligibleAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.institution_name} · {account.account_type.replace('_', ' ')} ·{' '}
                  {account.masked_number}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" disabled={createRule.isPending || suffix.length !== 4}>
            Approve suffix {suffix ? `••••${suffix}` : ''}
          </Button>
        </form>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">Add a confirmed account first.</p>
      )}

      {createRule.data ? (
        <p role="status" className="mt-3 text-sm font-medium text-success">
          Rule approved. {createRule.data.repaired_transaction_count} historical transaction
          {createRule.data.repaired_transaction_count === 1 ? '' : 's'} repaired.
        </p>
      ) : null}
      {createRule.error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {createRule.error.message}
        </p>
      ) : null}

      {(rules.data ?? []).length ? (
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {(rules.data ?? []).map((rule) => {
            const account = eligibleAccounts.find(
              (candidate) => candidate.id === rule.financial_account_id,
            );
            return (
              <li
                key={rule.id}
                className="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {account?.institution_name ?? 'Inactive product'} · ••••
                    {rule.evidence_value}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {rule.is_active ? 'Approved for future imports' : 'Inactive'} · {rule.currency}
                  </p>
                </div>
                {rule.is_active ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => deactivateRule.mutate(rule.id)}
                    disabled={deactivateRule.isPending}
                  >
                    <Unlink className="h-4 w-4" aria-hidden="true" />
                    Deactivate
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </Disclosure>
  );
}

function StepNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full border border-border text-xs font-medium text-muted-foreground"
    >
      {n}
    </span>
  );
}
