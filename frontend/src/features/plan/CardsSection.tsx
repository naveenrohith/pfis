import { CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Skeleton';
import { Tabs } from '@/components/ui/Tabs';
import { CardActivityView } from './cards/CardActivityView';
import { CardEvidenceView } from './cards/CardEvidenceView';
import { CardNowView } from './cards/CardNowView';
import { CardPayView } from './cards/CardPayView';
import { CardSummaryHero } from './cards/CardSummaryHero';
import { CARD_WORKSPACE_TABS, type CardWorkspaceView } from './cards/cardRouting';
import { ObservedBalanceDialog } from './cards/ObservedBalanceDialog';
import { useCardWorkspace } from './cards/useCardWorkspace';

export function CardsSection({ hideIntro = false }: { hideIntro?: boolean } = {}) {
  const {
    financialToday,
    accounts,
    cards,
    cardId,
    cardView,
    navigateCard,
    positionDialogOpen,
    setPositionDialogOpen,
    positionDraft,
    setPositionDraft,
    disputeDraft,
    setDisputeDraft,
    preferenceDraft,
    setPreferenceDraft,
    calendarDraft,
    setCalendarDraft,
    editingCalendarId,
    setEditingCalendarId,
    calendarDeleteTarget,
    setCalendarDeleteTarget,
    paymentDraft,
    setPaymentDraft,
    balanceForecast,
    dueRunway,
    utilizationHistory,
    portfolioUpcoming,
    portfolioPaymentPlan,
    overview,
    savePosition,
    disputes,
    createDispute,
    resolveDispute,
    savePreferences,
    saveCalendar,
    deleteCalendar,
    createPayment,
    updatePayment,
  } = useCardWorkspace();

  if (!cards.length && !accounts.isLoading) {
    return (
      <EmptyState
        icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
        title="Add a credit card first"
        description="Add a card account and import a statement to review what is due and what needs attention."
      />
    );
  }
  if (!overview.data) {
    return (
      <Skeleton
        role="status"
        aria-live="polite"
        aria-label="Loading card workspace…"
        className="h-80 rounded-xl"
      />
    );
  }

  const card = overview.data;
  const bankAccounts = (accounts.data ?? []).filter((account) => account.account_type === 'bank');
  const statementLines = card.statement_lines ?? [];
  const statementHistory = card.statement_history ?? [];
  const providerObserved =
    (card.provider_source === 'connector' || card.observed_source === 'connector') &&
    card.coverage_status === 'fresh' &&
    (card.provider_coverage_complete ?? card.coverage_complete) === true;

  return (
    <div className="space-y-6">
      {!hideIntro ? (
        <header>
          <h2 className="text-base font-semibold tracking-tight sm:text-lg">Cards</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            See what is due, what is currently outstanding, and what needs attention next.
          </p>
        </header>
      ) : null}

      <div
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-2 sm:flex-row sm:items-center sm:justify-between"
        aria-label="Card context"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <span className="px-2 text-xs font-medium text-muted-foreground">Card</span>
          {cards.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => {
                navigateCard(item.id, 'now');
              }}
              aria-pressed={item.id === cardId}
              className={`focus-ring min-h-10 rounded-lg px-3 text-sm font-medium transition-colors ${
                item.id === cardId
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {item.institution_name} · {item.masked_number}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 px-2 pb-1 sm:pb-0">
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
            {providerObserved ? 'Observed' : 'Estimated'}
          </span>
          <Button
            type="button"
            variant="outline"
            onClick={() => setPositionDialogOpen(true)}
            aria-haspopup="dialog"
          >
            Record observed balance
          </Button>
        </div>
      </div>

      <ObservedBalanceDialog
        positionDialogOpen={positionDialogOpen}
        setPositionDialogOpen={setPositionDialogOpen}
        positionDraft={positionDraft}
        setPositionDraft={setPositionDraft}
        savePosition={savePosition}
      />

      <CardSummaryHero card={card} providerObserved={providerObserved} />

      <Tabs
        ariaLabel="Card workspace views"
        value={cardView}
        onValueChange={(value) => {
          if (CARD_WORKSPACE_TABS.some((tab) => tab.value === value)) {
            navigateCard(cardId, value as CardWorkspaceView);
          }
        }}
        options={CARD_WORKSPACE_TABS.map(({ value, label }) => ({ value, label }))}
        className="w-full"
      />

      {cardView === 'now' ? <CardNowView card={card} /> : null}

      {cardView === 'pay' ? (
        <CardPayView
          card={card}
          cards={cards}
          bankAccounts={bankAccounts}
          dueRunway={dueRunway}
          portfolioUpcoming={portfolioUpcoming}
          portfolioPaymentPlan={portfolioPaymentPlan}
          paymentDraft={paymentDraft}
          setPaymentDraft={setPaymentDraft}
          createPayment={createPayment}
          updatePayment={updatePayment}
        />
      ) : null}

      {cardView === 'activity' ? (
        <CardActivityView
          card={card}
          statementLines={statementLines}
          statementHistory={statementHistory}
        />
      ) : null}

      {cardView === 'evidence' ? (
        <CardEvidenceView
          card={card}
          statementLines={statementLines}
          balanceForecast={balanceForecast}
          utilizationHistory={utilizationHistory}
          preferenceDraft={preferenceDraft}
          setPreferenceDraft={setPreferenceDraft}
          savePreferences={savePreferences}
          calendar={{
            financialToday,
            calendarDraft,
            setCalendarDraft,
            editingCalendarId,
            setEditingCalendarId,
            calendarDeleteTarget,
            setCalendarDeleteTarget,
            saveCalendar,
            deleteCalendar,
          }}
          disputeTracker={{
            disputes,
            disputeDraft,
            setDisputeDraft,
            createDispute,
            resolveDispute,
          }}
        />
      ) : null}
    </div>
  );
}
