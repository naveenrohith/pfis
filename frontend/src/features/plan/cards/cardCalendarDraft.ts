import type { CardCalendarEvent } from '@/lib/types';

export type CardCalendarDraft = {
  event_type: CardCalendarEvent['event_type'];
  label: string;
  event_date: string;
  source_label: string;
  annual_fee_amount: string;
  fee_reversal_condition: string;
  fee_reversal_status: NonNullable<CardCalendarEvent['fee_reversal_status']>;
  milestone_spend_target: string;
  milestone_period_start: string;
  milestone_period_end: string;
};

export function createCalendarDraft(eventDate: string): CardCalendarDraft {
  return {
    event_type: 'annual_fee',
    label: '',
    event_date: eventDate,
    source_label: 'User-entered',
    annual_fee_amount: '',
    fee_reversal_condition: '',
    fee_reversal_status: 'unknown',
    milestone_spend_target: '',
    milestone_period_start: '',
    milestone_period_end: '',
  };
}

export function calendarDraftFromEvent(event: CardCalendarEvent): CardCalendarDraft {
  return {
    event_type: event.event_type,
    label: event.label,
    event_date: event.event_date,
    source_label: event.source_label || 'User-entered',
    annual_fee_amount: event.annual_fee_amount == null ? '' : String(event.annual_fee_amount),
    fee_reversal_condition: event.fee_reversal_condition ?? '',
    fee_reversal_status: event.fee_reversal_status ?? 'unknown',
    milestone_spend_target:
      event.milestone_spend_target == null ? '' : String(event.milestone_spend_target),
    milestone_period_start: event.milestone_period_start ?? '',
    milestone_period_end: event.milestone_period_end ?? '',
  };
}

function optionalAmount(value: string): number | null {
  const trimmed = value.trim();
  return trimmed ? Number(trimmed) : null;
}

export function calendarPayloadFromDraft(draft: CardCalendarDraft) {
  const isAnnualFee = draft.event_type === 'annual_fee';
  const isFeeReversal = draft.event_type === 'fee_reversal';
  const isMilestone = draft.event_type === 'milestone' || draft.event_type === 'milestone_spend';
  return {
    event_type: draft.event_type,
    label: draft.label.trim(),
    event_date: draft.event_date,
    source_label: draft.source_label.trim() || 'User-entered',
    annual_fee_amount: isAnnualFee ? optionalAmount(draft.annual_fee_amount) : null,
    fee_reversal_condition: isFeeReversal ? draft.fee_reversal_condition.trim() || null : null,
    fee_reversal_status: isFeeReversal ? draft.fee_reversal_status : null,
    milestone_spend_target: isMilestone ? optionalAmount(draft.milestone_spend_target) : null,
    milestone_period_start: isMilestone ? draft.milestone_period_start || null : null,
    milestone_period_end: isMilestone ? draft.milestone_period_end || null : null,
  };
}
