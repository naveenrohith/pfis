import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Label, Select } from '@/components/ui/Input';
import { formatCurrency, formatDate } from '@/lib/format';
import type { CardCalendarEvent, CardOverview } from '@/lib/types';
import {
  calendarDraftFromEvent,
  createCalendarDraft,
  type CardCalendarDraft,
} from './cardCalendarDraft';
import type { CardWorkspace } from './useCardWorkspace';

const calendarEventTypeLabels: Record<CardCalendarEvent['event_type'], string> = {
  annual_fee: 'Annual fee',
  renewal: 'Renewal',
  fee_reversal: 'Fee reversal',
  milestone_spend: 'Spend milestone',
  milestone: 'Milestone',
};

const feeReversalStatusLabels: Record<
  NonNullable<CardCalendarEvent['fee_reversal_status']>,
  string
> = {
  unknown: 'Unknown',
  pending: 'Pending',
  waived: 'Waived',
  reversed: 'Reversed',
  not_eligible: 'Not eligible',
};

function CalendarEventRow({
  event,
  currency,
  selected,
  onSelect,
}: {
  event: CardCalendarEvent;
  currency: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const progress = event.milestone_progress;
  const targetAmount = progress?.target_amount ?? null;
  const countedAmount = progress?.counted_amount ?? 0;
  const percent =
    targetAmount && targetAmount > 0
      ? Math.max(0, Math.min(100, Math.round((countedAmount / targetAmount) * 100)))
      : 0;
  const evidenceCount = progress?.evidence.length ?? 0;

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`focus-ring w-full border-b border-border/65 px-2 py-3 text-left transition-colors last:border-b-0 ${
        selected ? 'bg-primary/10' : 'hover:bg-muted/40'
      }`}
    >
      <span className="flex min-w-0 items-start gap-3">
        <span className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="block min-w-0 truncate text-sm font-semibold tracking-tight">
              {event.label}
            </span>
            <time className="money-value shrink-0 text-sm" dateTime={event.event_date}>
              {formatDate(event.event_date)}
            </time>
          </span>
          <span className="mt-1 block text-xs leading-5 text-muted-foreground">
            {calendarEventTypeLabels[event.event_type]} · {event.source_label || 'User-entered'}
            {event.source_kind === 'statement' ? ' · statement evidence' : ''}
          </span>
          <span className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
            {event.annual_fee_amount != null ? (
              <span className="rounded-full bg-muted px-2 py-1">
                Fee {formatCurrency(event.annual_fee_amount, currency)}
              </span>
            ) : null}
            {event.fee_reversal_status ? (
              <span className="rounded-full bg-muted px-2 py-1">
                Reversal {feeReversalStatusLabels[event.fee_reversal_status]}
              </span>
            ) : null}
            {event.fee_reversal_condition ? (
              <span className="rounded-full bg-muted px-2 py-1">
                Condition: {event.fee_reversal_condition}
              </span>
            ) : null}
            {progress ? (
              <span className="rounded-full bg-muted px-2 py-1">
                {evidenceCount} evidence {evidenceCount === 1 ? 'item' : 'items'}
              </span>
            ) : null}
          </span>
          {progress ? (
            <span className="mt-3 block rounded-lg bg-muted/45 p-3 text-xs text-muted-foreground">
              {progress.status === 'insufficient' ? (
                <span className="block font-semibold text-warning">
                  Insufficient: {progress.reason ?? 'progress evidence is not ready.'}
                </span>
              ) : (
                <>
                  <span className="grid gap-2 sm:grid-cols-3">
                    <span>
                      Counted{' '}
                      <strong className="money-value text-foreground">
                        {formatCurrency(progress.counted_amount, currency)}
                      </strong>
                    </span>
                    <span>
                      Target{' '}
                      <strong className="money-value text-foreground">
                        {formatCurrency(progress.target_amount, currency)}
                      </strong>
                    </span>
                    <span>
                      Remaining{' '}
                      <strong className="money-value text-foreground">
                        {formatCurrency(progress.remaining_amount, currency)}
                      </strong>
                    </span>
                  </span>
                  <span
                    className="mt-3 block h-2 overflow-hidden rounded-full bg-background"
                    role="progressbar"
                    aria-label={`${event.label} milestone progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    aria-valuetext={`${formatCurrency(progress.counted_amount, currency)} counted of ${formatCurrency(progress.target_amount, currency)} target; ${formatCurrency(progress.remaining_amount, currency)} remaining`}
                  >
                    <span
                      className="block h-full rounded-full bg-intelligence"
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                </>
              )}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}

export type CardCalendarControls = Pick<
  CardWorkspace,
  | 'financialToday'
  | 'calendarDraft'
  | 'setCalendarDraft'
  | 'editingCalendarId'
  | 'setEditingCalendarId'
  | 'calendarDeleteTarget'
  | 'setCalendarDeleteTarget'
  | 'saveCalendar'
  | 'deleteCalendar'
>;

export function CardCalendarPanel({
  card,
  financialToday,
  calendarDraft,
  setCalendarDraft,
  editingCalendarId,
  setEditingCalendarId,
  calendarDeleteTarget,
  setCalendarDeleteTarget,
  saveCalendar,
  deleteCalendar,
}: { card: CardOverview } & CardCalendarControls) {
  return (
    <section className="rounded-xl bg-card p-5 sm:p-6" aria-labelledby="card-calendar-title">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="card-calendar-title" className="text-lg font-semibold tracking-tight">
            Fees and milestones
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            User-entered reminders; they do not represent issuer actions.
          </p>
        </div>
      </div>
      <div className="mt-4">
        {card.calendar.length ? (
          card.calendar.map((event) => (
            <CalendarEventRow
              key={event.id}
              event={event}
              currency={card.currency}
              selected={editingCalendarId === event.id}
              onSelect={() => {
                setEditingCalendarId(event.id);
                setCalendarDraft(calendarDraftFromEvent(event));
              }}
            />
          ))
        ) : (
          <p className="rounded-lg bg-muted/55 p-4 text-sm text-muted-foreground">
            No fee, renewal, or milestone reminders recorded.
          </p>
        )}
      </div>
      <details className="mt-4 rounded-lg border border-border/70 p-4">
        <summary className="focus-ring cursor-pointer rounded text-sm font-semibold">
          {editingCalendarId ? 'Edit fee or milestone reminder' : 'Add a fee or milestone reminder'}
        </summary>
        <form
          className="mt-4 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (calendarDraft.label.trim()) saveCalendar.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="calendar-label">Reminder label</Label>
            <Input
              id="calendar-label"
              name="calendar-label"
              autoComplete="off"
              value={calendarDraft.label}
              onChange={(event) =>
                setCalendarDraft((current) => ({
                  ...current,
                  label: event.target.value,
                }))
              }
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="calendar-source-label">Source label</Label>
            <Input
              id="calendar-source-label"
              name="calendar-source-label"
              autoComplete="off"
              value={calendarDraft.source_label}
              onChange={(event) =>
                setCalendarDraft((current) => ({
                  ...current,
                  source_label: event.target.value,
                }))
              }
              required
            />
            <p className="text-xs leading-5 text-muted-foreground">
              This identifies the reminder source; PFIS does not contact or instruct the issuer.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="calendar-type">Type</Label>
              <Select
                id="calendar-type"
                name="calendar-type"
                value={calendarDraft.event_type}
                onChange={(event) =>
                  setCalendarDraft((current) => ({
                    ...current,
                    event_type: event.target.value as CardCalendarEvent['event_type'],
                  }))
                }
              >
                <option value="annual_fee">Annual fee</option>
                <option value="renewal">Renewal</option>
                <option value="fee_reversal">Fee reversal</option>
                <option value="milestone_spend">Spend milestone</option>
                <option value="milestone">Milestone</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="calendar-date">Date</Label>
              <Input
                id="calendar-date"
                name="calendar-date"
                type="date"
                autoComplete="off"
                value={calendarDraft.event_date}
                onChange={(event) =>
                  setCalendarDraft((current) => ({
                    ...current,
                    event_date: event.target.value,
                  }))
                }
                required
              />
            </div>
          </div>
          {calendarDraft.event_type === 'annual_fee' ? (
            <div className="space-y-1.5">
              <Label htmlFor="calendar-annual-fee">Annual fee amount</Label>
              <Input
                id="calendar-annual-fee"
                name="calendar-annual-fee"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                autoComplete="off"
                value={calendarDraft.annual_fee_amount}
                onChange={(event) =>
                  setCalendarDraft((current) => ({
                    ...current,
                    annual_fee_amount: event.target.value,
                  }))
                }
              />
            </div>
          ) : null}
          {calendarDraft.event_type === 'fee_reversal' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="calendar-reversal-condition">Reversal condition</Label>
                <Input
                  id="calendar-reversal-condition"
                  name="calendar-reversal-condition"
                  autoComplete="off"
                  value={calendarDraft.fee_reversal_condition}
                  onChange={(event) =>
                    setCalendarDraft((current) => ({
                      ...current,
                      fee_reversal_condition: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calendar-reversal-status">Reversal status</Label>
                <Select
                  id="calendar-reversal-status"
                  name="calendar-reversal-status"
                  value={calendarDraft.fee_reversal_status}
                  onChange={(event) =>
                    setCalendarDraft((current) => ({
                      ...current,
                      fee_reversal_status: event.target
                        .value as CardCalendarDraft['fee_reversal_status'],
                    }))
                  }
                >
                  <option value="unknown">Unknown</option>
                  <option value="pending">Pending</option>
                  <option value="waived">Waived</option>
                  <option value="reversed">Reversed</option>
                  <option value="not_eligible">Not eligible</option>
                </Select>
              </div>
            </div>
          ) : null}
          {calendarDraft.event_type === 'milestone' ||
          calendarDraft.event_type === 'milestone_spend' ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="calendar-milestone-target">Milestone target</Label>
                <Input
                  id="calendar-milestone-target"
                  name="calendar-milestone-target"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  autoComplete="off"
                  value={calendarDraft.milestone_spend_target}
                  onChange={(event) =>
                    setCalendarDraft((current) => ({
                      ...current,
                      milestone_spend_target: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calendar-milestone-start">Period start</Label>
                <Input
                  id="calendar-milestone-start"
                  name="calendar-milestone-start"
                  type="date"
                  autoComplete="off"
                  value={calendarDraft.milestone_period_start}
                  required={Boolean(calendarDraft.milestone_spend_target)}
                  onChange={(event) =>
                    setCalendarDraft((current) => ({
                      ...current,
                      milestone_period_start: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calendar-milestone-end">Period end</Label>
                <Input
                  id="calendar-milestone-end"
                  name="calendar-milestone-end"
                  type="date"
                  autoComplete="off"
                  min={calendarDraft.milestone_period_start || undefined}
                  value={calendarDraft.milestone_period_end}
                  required={Boolean(calendarDraft.milestone_spend_target)}
                  onChange={(event) =>
                    setCalendarDraft((current) => ({
                      ...current,
                      milestone_period_end: event.target.value,
                    }))
                  }
                />
              </div>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={saveCalendar.isPending || deleteCalendar.isPending}
            >
              {editingCalendarId ? 'Update reminder' : 'Save reminder'}
            </Button>
            {editingCalendarId ? (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={saveCalendar.isPending || deleteCalendar.isPending}
                  onClick={() => {
                    setEditingCalendarId(null);
                    setCalendarDraft(createCalendarDraft(financialToday));
                  }}
                >
                  Cancel edit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={saveCalendar.isPending || deleteCalendar.isPending}
                  onClick={() => {
                    const target = card.calendar.find((event) => event.id === editingCalendarId);
                    if (target) setCalendarDeleteTarget(target);
                  }}
                >
                  Delete reminder
                </Button>
              </>
            ) : null}
          </div>
          {saveCalendar.error || deleteCalendar.error ? (
            <p role="alert" className="text-sm font-semibold text-danger">
              {(saveCalendar.error ?? deleteCalendar.error)?.message}
            </p>
          ) : null}
        </form>
      </details>
      <Dialog
        open={Boolean(calendarDeleteTarget)}
        onClose={() => {
          if (!deleteCalendar.isPending) setCalendarDeleteTarget(null);
        }}
        title="Delete this reminder?"
        description="This removes the personal reminder only; issuer statement evidence remains unchanged."
      >
        <p className="text-sm leading-6 text-muted-foreground">
          {calendarDeleteTarget
            ? `${calendarDeleteTarget.label} will no longer appear in the card timeline.`
            : 'The selected reminder will no longer appear in the card timeline.'}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            data-dialog-initial-focus
            variant="ghost"
            onClick={() => setCalendarDeleteTarget(null)}
            disabled={deleteCalendar.isPending}
          >
            Keep reminder
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (calendarDeleteTarget) deleteCalendar.mutate(calendarDeleteTarget.id);
            }}
            disabled={!calendarDeleteTarget || deleteCalendar.isPending}
          >
            {deleteCalendar.isPending ? 'Deleting…' : 'Delete reminder'}
          </Button>
        </div>
      </Dialog>
    </section>
  );
}
