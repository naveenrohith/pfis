import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Input';
import { formatCurrency, formatDate } from '@/lib/format';
import type { CardOverview, CardStatementLine } from '@/lib/types';
import type { CardWorkspace } from './useCardWorkspace';

export type CardDisputeControls = Pick<
  CardWorkspace,
  'disputes' | 'disputeDraft' | 'setDisputeDraft' | 'createDispute' | 'resolveDispute'
>;

export function CardDisputeTracker({
  card,
  statementLines,
  disputes,
  disputeDraft,
  setDisputeDraft,
  createDispute,
  resolveDispute,
}: { card: CardOverview; statementLines: CardStatementLine[] } & CardDisputeControls) {
  return (
    <section className="rounded-xl bg-card p-5 sm:p-6" aria-labelledby="card-disputes-title">
      <div>
        <p className="text-xs font-semibold text-muted-foreground">USER-Recorded cases</p>
        <h2 id="card-disputes-title" className="mt-1 text-lg font-semibold tracking-tight">
          Dispute tracker
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Track a case you raised with the issuer. PFIS does not submit disputes.
        </p>
      </div>
      <div className="mt-4 divide-y divide-border/65">
        {(disputes.data ?? []).map((dispute) => (
          <div key={dispute.id} className="py-4 first:pt-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{dispute.label}</p>
              <span className="money-value text-sm font-semibold">
                {formatCurrency(dispute.amount, card.currency)}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDate(dispute.complaint_date)} · {dispute.status}
              {dispute.reference_number ? ` · ${dispute.reference_number}` : ''}
            </p>
            {dispute.status !== 'resolved' ? (
              <Button
                className="mt-2"
                size="sm"
                variant="outline"
                disabled={resolveDispute.isPending}
                onClick={() => resolveDispute.mutate(dispute.id)}
              >
                Record resolved
              </Button>
            ) : null}
          </div>
        ))}
      </div>
      <details className="mt-4 rounded-lg border border-border/70 p-4">
        <summary className="focus-ring cursor-pointer rounded text-sm font-semibold">
          Record an issuer dispute
        </summary>
        <form
          className="mt-4 grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (disputeDraft.label.trim() && Number(disputeDraft.amount) > 0) {
              createDispute.mutate();
            }
          }}
        >
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="dispute-line">Statement line (optional)</Label>
            <Select
              id="dispute-line"
              value={disputeDraft.statement_line_id}
              onChange={(event) =>
                setDisputeDraft((current) => ({
                  ...current,
                  statement_line_id: event.target.value,
                }))
              }
            >
              <option value="">No linked line</option>
              {statementLines.map((line) => (
                <option key={line.id} value={line.id}>
                  {formatDate(line.transaction_date)} · {line.description}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dispute-label">Case label</Label>
            <Input
              id="dispute-label"
              value={disputeDraft.label}
              onChange={(event) =>
                setDisputeDraft((current) => ({
                  ...current,
                  label: event.target.value,
                }))
              }
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dispute-amount">Amount</Label>
            <Input
              id="dispute-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={disputeDraft.amount}
              onChange={(event) =>
                setDisputeDraft((current) => ({
                  ...current,
                  amount: event.target.value,
                }))
              }
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dispute-date">Complaint date</Label>
            <Input
              id="dispute-date"
              type="date"
              value={disputeDraft.complaint_date}
              onChange={(event) =>
                setDisputeDraft((current) => ({
                  ...current,
                  complaint_date: event.target.value,
                }))
              }
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dispute-reference">Issuer reference</Label>
            <Input
              id="dispute-reference"
              value={disputeDraft.reference_number}
              onChange={(event) =>
                setDisputeDraft((current) => ({
                  ...current,
                  reference_number: event.target.value,
                }))
              }
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={createDispute.isPending}>
              Save dispute record
            </Button>
          </div>
          {createDispute.error ? (
            <p role="alert" className="text-sm font-semibold text-danger sm:col-span-2">
              {createDispute.error.message}
            </p>
          ) : null}
        </form>
      </details>
    </section>
  );
}
