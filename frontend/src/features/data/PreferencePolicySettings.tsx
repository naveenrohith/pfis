import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { Panel, Section } from '@/components/system/PageHeader';
import { Button } from '@/components/ui/Button';
import { Disclosure } from '@/components/ui/Disclosure';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Label, Select } from '@/components/ui/Input';
import { useAuth } from '@/features/auth/AuthContext';
import { preferencePolicyApi } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import type {
  PreferencePolicyRecommendationKind,
  UserPreferencePolicy,
  UserPreferencePolicyVersion,
} from '@/lib/types';

const ALERT_MIN = 1;
const ALERT_MAX = 100;
const RESERVE_MIN = 0;
const RESERVE_MAX = 10_000_000;

const policyQueryKeys = {
  current: (userId: string) => ['preferencePolicy', userId] as const,
  history: (userId: string) => ['preferencePolicyHistory', userId] as const,
};

const recommendationKindOptions: Array<{
  value: PreferencePolicyRecommendationKind;
  label: string;
}> = [
  { value: 'anomaly', label: 'Unusual activity' },
  { value: 'budget', label: 'Budget pressure' },
  { value: 'card_payment', label: 'Card payment' },
  { value: 'cash_reserve', label: 'Cash reserve' },
  { value: 'debt_payment', label: 'Debt payment' },
  { value: 'goal_contribution', label: 'Goal contribution' },
  { value: 'keep_reserve', label: 'Keep reserve' },
  { value: 'pay_card_full', label: 'Pay card in full' },
  { value: 'recurring', label: 'Recurring cost' },
  { value: 'reserve', label: 'Reserve' },
  { value: 'review', label: 'Review item' },
  { value: 'savings', label: 'Savings' },
];

const cadenceLabels: Record<UserPreferencePolicy['briefing_cadence'], string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

const defaultPolicy: UserPreferencePolicy = {
  alert_threshold_pct: 20,
  briefing_cadence: 'daily',
  reserve_floor: 0,
  dismissed_recommendation_kinds: [],
  excluded_recommendation_types: [],
  excluded_merchants: [],
  excluded_categories: [],
};

type PolicyDraft = {
  alertThresholdPct: string;
  briefingCadence: UserPreferencePolicy['briefing_cadence'];
  reserveFloor: string;
  dismissedRecommendationKinds: PreferencePolicyRecommendationKind[];
  excludedRecommendationTypes: PreferencePolicyRecommendationKind[];
  excludedMerchants: string;
  excludedCategories: string;
};

type PolicyErrors = Partial<Record<keyof PolicyDraft, string>>;

export function PreferencePolicySettings() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<PolicyDraft>(() => toDraft(defaultPolicy));
  const [errors, setErrors] = useState<PolicyErrors>({});
  const [rollbackTarget, setRollbackTarget] = useState<UserPreferencePolicyVersion | null>(null);

  const current = useQuery({
    queryKey: policyQueryKeys.current(user?.id ?? ''),
    queryFn: () => preferencePolicyApi.current(user!.id),
    enabled: !!user,
  });
  const history = useQuery({
    queryKey: policyQueryKeys.history(user?.id ?? ''),
    queryFn: () => preferencePolicyApi.history(user!.id),
    enabled: !!user,
  });

  useEffect(() => {
    if (current.data?.policy) {
      setDraft(toDraft(current.data.policy));
      setErrors({});
    }
  }, [current.data]);

  const save = useMutation({
    mutationFn: (policy: UserPreferencePolicy) => {
      if (!user) throw new Error('Sign in before saving preference rules');
      return preferencePolicyApi.save(user.id, policy);
    },
    onSuccess: async () => {
      if (!user) return;
      await invalidatePolicyQueries(queryClient, user.id);
    },
  });

  const rollback = useMutation({
    mutationFn: (version: number) => {
      if (!user) throw new Error('Sign in before rolling back preference rules');
      return preferencePolicyApi.rollback(user.id, version);
    },
    onSuccess: async () => {
      if (!user) return;
      setRollbackTarget(null);
      await invalidatePolicyQueries(queryClient, user.id);
    },
  });

  const mutedKinds = useMemo(
    () =>
      new Set([...draft.dismissedRecommendationKinds, ...draft.excludedRecommendationTypes]).size,
    [draft.dismissedRecommendationKinds, draft.excludedRecommendationTypes],
  );
  const versionLabel =
    current.data && current.data.version > 0 ? `Version ${current.data.version}` : 'Default policy';

  function updateDraft<K extends keyof PolicyDraft>(key: K, value: PolicyDraft[K]) {
    setDraft((existing) => ({ ...existing, [key]: value }));
    setErrors((existing) => {
      const next = { ...existing };
      delete next[key];
      return next;
    });
  }

  function toggleKind(
    key: 'dismissedRecommendationKinds' | 'excludedRecommendationTypes',
    value: PreferencePolicyRecommendationKind,
  ) {
    const values = new Set(draft[key]);
    if (values.has(value)) values.delete(value);
    else values.add(value);
    updateDraft(key, Array.from(values) as PolicyDraft[typeof key]);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = fromDraft(draft);
    setErrors(parsed.errors);
    if (Object.keys(parsed.errors).length > 0) {
      window.requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      });
      return;
    }
    save.mutate(parsed.policy);
  }

  if (!user) return null;

  return (
    <Section
      id="preference-policy"
      title="Recommendation rules"
      description="Rules you choose, not learned behaviour. Each save adds a version you can roll back."
      action={<span className="text-sm text-muted-foreground">{versionLabel}</span>}
    >
      <Panel className="space-y-5">
        {current.isLoading ? (
          <div role="status" aria-label="Loading preference policy…" className="space-y-3">
            <div className="h-4 w-48 animate-soft-pulse rounded bg-muted" />
            <div className="h-40 animate-soft-pulse rounded-xl bg-muted/70" />
          </div>
        ) : current.isError ? (
          <p role="alert" className="text-sm text-danger">
            Recommendation rules could not be loaded. Refresh the page and try again.
          </p>
        ) : (
          <form ref={formRef} className="space-y-5" onSubmit={onSubmit} noValidate>
            <div className="grid gap-4 md:grid-cols-3">
              <NumberField
                id="policy-alert-threshold"
                label="Alert threshold"
                suffix="%"
                value={draft.alertThresholdPct}
                min={ALERT_MIN}
                max={ALERT_MAX}
                description="Flag changes at or above this."
                error={errors.alertThresholdPct}
                onChange={(value) => updateDraft('alertThresholdPct', value)}
              />
              <div>
                <Label htmlFor="policy-briefing-cadence">Briefing cadence</Label>
                <Select
                  id="policy-briefing-cadence"
                  name="briefing_cadence"
                  value={draft.briefingCadence}
                  aria-describedby="policy-briefing-cadence-help"
                  onChange={(event) =>
                    updateDraft(
                      'briefingCadence',
                      event.target.value as UserPreferencePolicy['briefing_cadence'],
                    )
                  }
                >
                  {Object.entries(cadenceLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
                <p id="policy-briefing-cadence-help" className="mt-1 text-sm text-muted-foreground">
                  How often Today prepares a brief.
                </p>
              </div>
              <NumberField
                id="policy-reserve-floor"
                label="Reserve floor"
                prefix={user.currency}
                value={draft.reserveFloor}
                min={RESERVE_MIN}
                max={RESERVE_MAX}
                description="Minimum cash recommendations protect."
                error={errors.reserveFloor}
                onChange={(value) => updateDraft('reserveFloor', value)}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <ListField
                id="policy-excluded-merchants"
                label="Excluded merchants"
                value={draft.excludedMerchants}
                description="Comma-separated merchant names. PFIS normalizes duplicates on save."
                error={errors.excludedMerchants}
                onChange={(value) => updateDraft('excludedMerchants', value)}
              />
              <ListField
                id="policy-excluded-categories"
                label="Excluded categories"
                value={draft.excludedCategories}
                description="Comma-separated categories to leave out of recommendation ranking."
                error={errors.excludedCategories}
                onChange={(value) => updateDraft('excludedCategories', value)}
              />
            </div>

            <Disclosure
              variant="panel"
              summary="Recommendation kinds"
              meta={mutedKinds ? `${mutedKinds} muted` : 'All on'}
            >
              <div className="grid gap-4 xl:grid-cols-2">
                <KindPicker
                  title="Dismissed recommendation kinds"
                  description="Kinds you have already dismissed stay quiet unless you remove them here."
                  name="dismissed_recommendation_kinds"
                  values={draft.dismissedRecommendationKinds}
                  onToggle={(value) => toggleKind('dismissedRecommendationKinds', value)}
                />
                <KindPicker
                  title="Excluded recommendation kinds"
                  description="PFIS will not rank these kinds while they remain excluded."
                  name="excluded_recommendation_types"
                  values={draft.excludedRecommendationTypes}
                  onToggle={(value) => toggleKind('excludedRecommendationTypes', value)}
                />
              </div>
            </Disclosure>

            {save.error ? (
              <p role="alert" className="text-sm font-medium text-danger">
                Rules were not saved. Check the highlighted fields and try again.
              </p>
            ) : null}
            {save.isSuccess ? (
              <p role="status" aria-live="polite" className="text-sm font-medium text-success">
                Saved as a new version. Today and recommendations will refresh.
              </p>
            ) : null}

            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                Threshold {ALERT_MIN}–{ALERT_MAX}% · reserve up to{' '}
                {formatCurrency(RESERVE_MAX, user.currency)}
              </p>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? 'Saving…' : 'Save rules'}
              </Button>
            </div>
          </form>
        )}
      </Panel>

      <Disclosure
        variant="panel"
        id="preference-history"
        summary="Version history"
        meta={history.data?.length ? `${history.data.length} saved` : undefined}
      >
        <div className="space-y-3">
          {history.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading history…</p>
          ) : history.isError ? (
            <p role="alert" className="text-sm font-medium text-danger">
              Version history could not be loaded.
            </p>
          ) : history.data?.length ? (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {history.data.slice(0, 10).map((version) => (
                <li
                  key={version.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium">Version {version.version}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {version.created_at ? formatDate(version.created_at) : 'Saved date unknown'}
                      {version.based_on_version
                        ? ` · copied from version ${version.based_on_version}`
                        : ''}
                      {' · '}
                      {version.policy.alert_threshold_pct}% threshold ·{' '}
                      {formatCurrency(version.policy.reserve_floor, user.currency)} reserve
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={rollback.isPending || version.version === current.data?.version}
                    onClick={() => setRollbackTarget(version)}
                  >
                    <RotateCcw aria-hidden="true" className="h-4 w-4" />
                    Roll back
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No saved versions yet. Saving creates version 1.
            </p>
          )}
          {rollback.error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              Rollback could not be saved. Refresh version history and try again.
            </p>
          ) : null}
        </div>
      </Disclosure>

      <Dialog
        open={Boolean(rollbackTarget)}
        onClose={() => setRollbackTarget(null)}
        title="Roll back preference rules?"
        description={
          rollbackTarget
            ? `PFIS will copy version ${rollbackTarget.version} into a new version. Existing versions stay unchanged.`
            : undefined
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This only changes explicit recommendation rules. It does not erase transactions,
            statement evidence, or earlier policy versions.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setRollbackTarget(null)}>
              Keep current rules
            </Button>
            <Button
              variant="danger"
              data-dialog-initial-focus
              disabled={rollback.isPending || !rollbackTarget}
              onClick={() => {
                if (rollbackTarget) rollback.mutate(rollbackTarget.version);
              }}
            >
              {rollback.isPending ? 'Rolling back…' : 'Create rollback version'}
            </Button>
          </div>
        </div>
      </Dialog>
    </Section>
  );
}

function NumberField({
  id,
  label,
  value,
  min,
  max,
  description,
  error,
  onChange,
  prefix,
  suffix,
}: {
  id: string;
  label: string;
  value: string;
  min: number;
  max: number;
  description: string;
  error?: string;
  onChange: (value: string) => void;
  prefix?: string;
  suffix?: string;
}) {
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {prefix ? (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {prefix}
          </span>
        ) : null}
        <Input
          id={id}
          name={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step="0.01"
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${helpId} ${errorId}` : helpId}
          autoComplete="off"
          className={prefix ? 'pl-12' : suffix ? 'pr-10' : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {suffix ? (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {suffix}
          </span>
        ) : null}
      </div>
      <p id={helpId} className="mt-1 text-sm text-muted-foreground">
        {description}
      </p>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ListField({
  id,
  label,
  value,
  description,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  description: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={id}
        value={value}
        placeholder="Example: rent, fuel, subscriptions…"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${helpId} ${errorId}` : helpId}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={helpId} className="mt-1 text-sm text-muted-foreground">
        {description}
      </p>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function KindPicker({
  title,
  description,
  name,
  values,
  onToggle,
}: {
  title: string;
  description: string;
  name: string;
  values: PreferencePolicyRecommendationKind[];
  onToggle: (value: PreferencePolicyRecommendationKind) => void;
}) {
  const selected = new Set(values);
  return (
    <fieldset>
      <legend className="text-sm font-medium">{title}</legend>
      <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {recommendationKindOptions.map((option) => (
          <label
            key={option.value}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-muted/45"
          >
            <input
              type="checkbox"
              name={name}
              value={option.value}
              checked={selected.has(option.value)}
              className="h-4 w-4 accent-primary"
              onChange={() => onToggle(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function toDraft(policy: UserPreferencePolicy): PolicyDraft {
  return {
    alertThresholdPct: String(policy.alert_threshold_pct),
    briefingCadence: policy.briefing_cadence,
    reserveFloor: String(policy.reserve_floor),
    dismissedRecommendationKinds: policy.dismissed_recommendation_kinds,
    excludedRecommendationTypes: policy.excluded_recommendation_types,
    excludedMerchants: policy.excluded_merchants.join(', '),
    excludedCategories: policy.excluded_categories.join(', '),
  };
}

function fromDraft(draft: PolicyDraft): { policy: UserPreferencePolicy; errors: PolicyErrors } {
  const errors: PolicyErrors = {};
  const alertThreshold = Number(draft.alertThresholdPct);
  const reserveFloor = Number(draft.reserveFloor);
  const merchants = parseList(draft.excludedMerchants);
  const categories = parseList(draft.excludedCategories);

  if (
    !Number.isFinite(alertThreshold) ||
    alertThreshold < ALERT_MIN ||
    alertThreshold > ALERT_MAX
  ) {
    errors.alertThresholdPct = `Enter a threshold from ${ALERT_MIN} to ${ALERT_MAX}.`;
  }
  if (!Number.isFinite(reserveFloor) || reserveFloor < RESERVE_MIN || reserveFloor > RESERVE_MAX) {
    errors.reserveFloor = `Enter a reserve from ${RESERVE_MIN} to ${RESERVE_MAX}.`;
  }
  if (merchants.length > 100)
    errors.excludedMerchants = 'Keep merchant exclusions to 100 or fewer.';
  if (categories.length > 100)
    errors.excludedCategories = 'Keep category exclusions to 100 or fewer.';

  return {
    errors,
    policy: {
      alert_threshold_pct: Number.isFinite(alertThreshold)
        ? Number(alertThreshold.toFixed(2))
        : defaultPolicy.alert_threshold_pct,
      briefing_cadence: draft.briefingCadence,
      reserve_floor: Number.isFinite(reserveFloor)
        ? Number(reserveFloor.toFixed(2))
        : defaultPolicy.reserve_floor,
      dismissed_recommendation_kinds: draft.dismissedRecommendationKinds,
      excluded_recommendation_types: draft.excludedRecommendationTypes,
      excluded_merchants: merchants,
      excluded_categories: categories,
    },
  };
}

function parseList(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => {
      const key = item.toLocaleLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

async function invalidatePolicyQueries(queryClient: QueryClient, userId: string) {
  const affectedRoots = new Set(['preferencePolicy', 'preferencePolicyHistory']);
  const recommendationRoots = new Set(['workspace', 'guidanceBrief', 'guidance', 'horizon']);
  await queryClient.invalidateQueries({
    predicate: (query) => {
      const root = String(query.queryKey[0]);
      return (
        (affectedRoots.has(root) && query.queryKey.includes(userId)) ||
        (recommendationRoots.has(root) && query.queryKey.includes(userId))
      );
    },
  });
}
