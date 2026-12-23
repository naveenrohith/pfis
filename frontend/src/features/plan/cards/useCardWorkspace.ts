import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import {
  useAccountBalanceForecast,
  useAccounts,
  useCardDueRunway,
  useCardPortfolioPaymentPlan,
  useCardPortfolioUpcomingState,
  useCardUtilizationHistory,
} from '@/features/workspace/queries';
import { api } from '@/lib/api';
import { dateInputValueInTimezone } from '@/lib/format';
import type { CardCalendarEvent } from '@/lib/types';
import {
  calendarPayloadFromDraft,
  createCalendarDraft,
  type CardCalendarDraft,
} from './cardCalendarDraft';
import { cardRouteFromUrl, writeCardRoute, type CardWorkspaceView } from './cardRouting';

export function useCardWorkspace() {
  const { user } = useAuth();
  const financialToday = dateInputValueInTimezone(user?.timezone ?? 'Asia/Kolkata');
  const queryClient = useQueryClient();
  const accounts = useAccounts();
  const cards = useMemo(
    () => (accounts.data ?? []).filter((account) => account.account_type === 'credit_card'),
    [accounts.data],
  );
  const [cardRoute, setCardRoute] = useState(cardRouteFromUrl);
  const cardId =
    cardRoute.cardId && cards.some((account) => account.id === cardRoute.cardId)
      ? cardRoute.cardId
      : (cards[0]?.id ?? '');
  const cardView = cardRoute.view;
  const navigateCard = (nextCardId: string, nextView: CardWorkspaceView) => {
    writeCardRoute(nextCardId, nextView);
    setCardRoute({ cardId: nextCardId, view: nextView });
  };
  useEffect(() => {
    const handlePopState = () => setCardRoute(cardRouteFromUrl());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  useEffect(() => {
    if (!cardId) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('card') !== cardId || params.get('cardView') !== cardView) {
      writeCardRoute(cardId, cardView, true);
    }
  }, [cardId, cardView]);
  const [positionDialogOpen, setPositionDialogOpen] = useState(false);
  const [positionDraft, setPositionDraft] = useState({
    amount: '',
    asOf: financialToday,
  });
  const [disputeDraft, setDisputeDraft] = useState({
    statement_line_id: '',
    label: '',
    amount: '',
    complaint_date: financialToday,
    reference_number: '',
  });
  const [preferenceDraft, setPreferenceDraft] = useState({
    utilization_target_pct: '',
    reward_label: '',
    reward_rate: '',
  });
  const [calendarDraft, setCalendarDraft] = useState<CardCalendarDraft>(() =>
    createCalendarDraft(financialToday),
  );
  const [editingCalendarId, setEditingCalendarId] = useState<string | null>(null);
  const [calendarDeleteTarget, setCalendarDeleteTarget] = useState<CardCalendarEvent | null>(null);
  const [paymentDraft, setPaymentDraft] = useState({
    paying_account_id: '',
    amount: '',
    planned_for: financialToday,
  });
  const balanceForecast = useAccountBalanceForecast(cardId, 30, cardView === 'evidence');
  const dueRunway = useCardDueRunway(cardId);
  const utilizationHistory = useCardUtilizationHistory(cardId);
  const portfolioUpcoming = useCardPortfolioUpcomingState(cards.length > 1);
  const portfolioPaymentPlan = useCardPortfolioPaymentPlan(cards.length > 1);
  const overview = useQuery({
    queryKey: ['cardOverview', user?.id ?? '', cardId],
    queryFn: () => api.cardOverview(user!.id, cardId),
    enabled: Boolean(user && cardId),
    staleTime: 5 * 60 * 1000,
  });
  const savePosition = useMutation({
    mutationFn: () =>
      api.addBalance(user!.id, cardId, Number(positionDraft.amount), positionDraft.asOf),
    onSuccess: async () => {
      setPositionDialogOpen(false);
      setPositionDraft({ amount: '', asOf: financialToday });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['cardOverview', user!.id, cardId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['balanceForecast', user!.id, cardId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['cardDueRunway', user!.id, cardId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['cardUtilizationHistory', user!.id, cardId],
        }),
        queryClient.invalidateQueries({ queryKey: ['accountPosition', user!.id, cardId] }),
      ]);
    },
  });
  const disputes = useQuery({
    queryKey: ['cardDisputes', user?.id ?? '', cardId],
    queryFn: () => api.cardDisputes(user!.id, cardId),
    enabled: Boolean(user && cardId),
    staleTime: 5 * 60 * 1000,
  });
  const createDispute = useMutation({
    mutationFn: () =>
      api.createCardDispute(user!.id, cardId, {
        statement_line_id: disputeDraft.statement_line_id || null,
        label: disputeDraft.label,
        amount: Number(disputeDraft.amount),
        complaint_date: disputeDraft.complaint_date,
        reference_number: disputeDraft.reference_number || null,
      }),
    onSuccess: async () => {
      setDisputeDraft((current) => ({
        ...current,
        statement_line_id: '',
        label: '',
        amount: '',
        reference_number: '',
      }));
      await queryClient.invalidateQueries({
        queryKey: ['cardDisputes', user!.id, cardId],
      });
    },
  });
  const resolveDispute = useMutation({
    mutationFn: (disputeId: string) =>
      api.updateCardDispute(user!.id, disputeId, { status: 'resolved' }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['cardDisputes', user!.id, cardId],
      });
    },
  });
  const savePreferences = useMutation({
    mutationFn: () =>
      api.saveCardPreferences(user!.id, cardId, {
        preferred_payment_account_id:
          paymentDraft.paying_account_id || overview.data?.preferred_payment_account_id || null,
        utilization_target_pct: preferenceDraft.utilization_target_pct
          ? Number(preferenceDraft.utilization_target_pct)
          : (overview.data?.utilization_target_pct ?? null),
        reward_rules:
          preferenceDraft.reward_label.trim() && preferenceDraft.reward_rate
            ? [
                {
                  label: preferenceDraft.reward_label.trim(),
                  rate_pct: Number(preferenceDraft.reward_rate),
                },
              ]
            : (overview.data?.reward_rules ?? []),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['cardOverview', user!.id, cardId],
      });
      await queryClient.invalidateQueries({
        queryKey: ['cardDueRunway', user!.id, cardId],
      });
    },
  });
  const saveCalendar = useMutation({
    mutationFn: () =>
      editingCalendarId
        ? api.updateCardCalendarEvent(
            user!.id,
            cardId,
            editingCalendarId,
            calendarPayloadFromDraft(calendarDraft),
          )
        : api.createCardCalendarEvent(user!.id, cardId, calendarPayloadFromDraft(calendarDraft)),
    onSuccess: async () => {
      setEditingCalendarId(null);
      setCalendarDraft(createCalendarDraft(financialToday));
      await queryClient.invalidateQueries({
        queryKey: ['cardOverview', user!.id, cardId],
      });
    },
  });
  const deleteCalendar = useMutation({
    mutationFn: (eventId: string) => api.deleteCardCalendarEvent(user!.id, cardId, eventId),
    onSuccess: async (_, deletedId) => {
      setCalendarDeleteTarget(null);
      if (editingCalendarId === deletedId) {
        setEditingCalendarId(null);
        setCalendarDraft(createCalendarDraft(financialToday));
      }
      await queryClient.invalidateQueries({
        queryKey: ['cardOverview', user!.id, cardId],
      });
    },
  });
  const createPayment = useMutation({
    mutationFn: () =>
      api.createCardPaymentIntent(user!.id, cardId, {
        paying_account_id:
          paymentDraft.paying_account_id || overview.data?.preferred_payment_account_id || null,
        amount: Number(paymentDraft.amount),
        planned_for: paymentDraft.planned_for,
        note: 'User-recorded payment intention; no bank action initiated.',
      }),
    onSuccess: async () => {
      setPaymentDraft((current) => ({ ...current, amount: '' }));
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['cardOverview', user!.id, cardId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['balanceForecast', user!.id, cardId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['cardDueRunway', user!.id, cardId],
        }),
      ]);
    },
  });
  const updatePayment = useMutation({
    mutationFn: ({
      intentId,
      status,
      payingAccountId,
    }: {
      intentId: string;
      status: 'recorded' | 'cancelled';
      payingAccountId?: string | null;
    }) => api.updateCardPaymentIntent(user!.id, cardId, intentId, status, payingAccountId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['cardOverview', user!.id, cardId],
        }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['workspace'] }),
        queryClient.invalidateQueries({ queryKey: ['accountPosition'] }),
        queryClient.invalidateQueries({ queryKey: ['balanceForecast', user!.id, cardId] }),
        queryClient.invalidateQueries({ queryKey: ['cardDueRunway', user!.id, cardId] }),
      ]);
    },
  });

  return {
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
  };
}

export type CardWorkspace = ReturnType<typeof useCardWorkspace>;
