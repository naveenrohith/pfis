import { CheckCircle2, CreditCard } from 'lucide-react';
import { LedgerRow } from '@/components/system';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Input';
import { formatCurrency, formatDate } from '@/lib/format';
import type { CardOverview } from '@/lib/types';
import { CardPaymentScenarioPanel } from '../CardPaymentScenarioPanel';
import { CardPortfolioPaymentPlanPanel } from '../CardPortfolioPaymentPlanPanel';
import { CardPortfolioUpcomingPanel } from '../CardPortfolioUpcomingPanel';
import { CardSpendRoutingPanel } from '../CardSpendRoutingPanel';
import { CardDueRunwayPanel } from './CardDueRunwayPanel';
import type { CardWorkspace } from './useCardWorkspace';

export function CardPayView({
  card,
  cards,
  bankAccounts,
  dueRunway,
  portfolioUpcoming,
  portfolioPaymentPlan,
  paymentDraft,
  setPaymentDraft,
  createPayment,
  updatePayment,
}: { card: CardOverview; bankAccounts: CardWorkspace['cards'] } & Pick<
  CardWorkspace,
  | 'cards'
  | 'dueRunway'
  | 'portfolioUpcoming'
  | 'portfolioPaymentPlan'
  | 'paymentDraft'
  | 'setPaymentDraft'
  | 'createPayment'
  | 'updatePayment'
>) {
  return (
    <>
      <div className="space-y-6">
        <CardDueRunwayPanel runway={dueRunway.data} isLoading={dueRunway.isLoading} />

        <CardPortfolioUpcomingPanel
          portfolio={portfolioUpcoming.data}
          currency={card.currency}
          isLoading={portfolioUpcoming.isLoading}
          error={portfolioUpcoming.error}
        />

        <CardPortfolioPaymentPlanPanel
          plan={portfolioPaymentPlan.data}
          currency={card.currency}
          isLoading={portfolioPaymentPlan.isLoading}
          error={portfolioPaymentPlan.error}
        />

        <CardSpendRoutingPanel cardCount={cards.length} currency={card.currency} />

        <CardPaymentScenarioPanel runway={dueRunway.data} />
      </div>

      <div className="space-y-6">
        <section className="rounded-xl bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">
            Payment intentions & manual records
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Plan first. After you actually pay, record the bank-to-card movement in PFIS. Neither
            action contacts your bank or issuer.
          </p>
          <div className="mt-3">
            {card.planned_payments.length ? (
              card.planned_payments.map((payment) => (
                <div key={payment.id} className="border-b border-border/65 py-2 last:border-b-0">
                  <LedgerRow
                    leading={<CreditCard className="h-4 w-4" aria-hidden="true" />}
                    title={`${payment.status === 'planned' ? 'Planned' : payment.status === 'recorded' ? 'Recorded' : 'Cancelled'} ${formatCurrency(payment.amount, card.currency)}`}
                    subtitle={
                      payment.status === 'recorded'
                        ? `Manual ledger transfer dated ${formatDate(payment.planned_for)} · no bank action`
                        : `Planned for ${formatDate(payment.planned_for)}`
                    }
                    amount={payment.status}
                    className="border-b-0"
                  />
                  {payment.status === 'planned' ? (
                    <div className="flex flex-col gap-2 px-2 pb-3 sm:flex-row sm:items-center sm:justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          updatePayment.isPending ||
                          !(payment.paying_account_id || card.preferred_payment_account_id)
                        }
                        onClick={() =>
                          updatePayment.mutate({
                            intentId: payment.id,
                            status: 'recorded',
                            payingAccountId:
                              payment.paying_account_id || card.preferred_payment_account_id,
                          })
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Record manual transfer
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={updatePayment.isPending}
                        onClick={() =>
                          updatePayment.mutate({
                            intentId: payment.id,
                            status: 'cancelled',
                          })
                        }
                      >
                        Cancel intent
                      </Button>
                    </div>
                  ) : null}
                  {payment.status === 'planned' &&
                  !(payment.paying_account_id || card.preferred_payment_account_id) ? (
                    <p className="px-2 pb-3 text-xs leading-5 text-muted-foreground">
                      Choose and save a preferred paying bank account before recording the transfer.
                    </p>
                  ) : null}
                </div>
              ))
            ) : (
              <p className="py-4 text-sm text-muted-foreground">No payment intentions recorded.</p>
            )}
          </div>
          {updatePayment.error ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-danger">
              {updatePayment.error.message}
            </p>
          ) : null}
          <details className="mt-4 rounded-lg border border-border/70 p-4">
            <summary className="focus-ring cursor-pointer rounded text-sm font-semibold">
              Plan a manual payment
            </summary>
            <form
              className="mt-4 grid gap-4 sm:grid-cols-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (Number(paymentDraft.amount) > 0) createPayment.mutate();
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="payment-account">Paying account</Label>
                <Select
                  id="payment-account"
                  value={paymentDraft.paying_account_id || card.preferred_payment_account_id || ''}
                  onChange={(event) =>
                    setPaymentDraft((current) => ({
                      ...current,
                      paying_account_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Not selected yet</option>
                  {bankAccounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.institution_name} · {account.masked_number}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payment-amount">Intended amount</Label>
                <Input
                  id="payment-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={paymentDraft.amount}
                  onChange={(event) =>
                    setPaymentDraft((current) => ({
                      ...current,
                      amount: event.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payment-date">Planned date</Label>
                <Input
                  id="payment-date"
                  type="date"
                  value={paymentDraft.planned_for}
                  onChange={(event) =>
                    setPaymentDraft((current) => ({
                      ...current,
                      planned_for: event.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" disabled={createPayment.isPending}>
                  Save payment intention
                </Button>
              </div>
            </form>
          </details>
        </section>
      </div>
    </>
  );
}
