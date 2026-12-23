"""Persistence for user-owned dashboard preferences."""

import json
from datetime import UTC, datetime
from typing import cast

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.workspace import DashboardPreference, UserPreferencePolicyVersion
from app.schemas.preferences import (
    CURRENT_LAYOUT_VERSION,
    BriefingCadence,
    DashboardPreferenceResponse,
    DashboardPreferenceUpdate,
    DashboardWidget,
    DensityPreference,
    OnboardingGoal,
    ThemePreference,
    UserPreferencePolicy,
    UserPreferencePolicyUpdate,
    UserPreferencePolicyVersionResponse,
)

DEFAULT_WIDGETS = [
    DashboardWidget(id="income", visible=True, size="small"),
    DashboardWidget(id="spent", visible=True, size="small"),
    DashboardWidget(id="savings", visible=True, size="small"),
    DashboardWidget(id="net-cash-flow", visible=True, size="small"),
    DashboardWidget(id="attention", visible=True, size="large"),
    DashboardWidget(id="next-action", visible=True, size="medium"),
]
DEFAULT_POLICY = UserPreferencePolicy()


def _goal_widgets(goal: str | None) -> list[DashboardWidget]:
    orders = {
        "budgeting": ["spent", "net-cash-flow", "income", "savings", "attention", "next-action"],
        "saving": ["savings", "net-cash-flow", "income", "spent", "next-action", "attention"],
        "recurring_reduction": [
            "spent",
            "savings",
            "net-cash-flow",
            "income",
            "next-action",
            "attention",
        ],
        "cleanup": ["income", "spent", "net-cash-flow", "savings", "attention", "next-action"],
    }
    order = orders.get(goal or "", [widget.id for widget in DEFAULT_WIDGETS])
    by_id = {widget.id: widget.model_copy(deep=True) for widget in DEFAULT_WIDGETS}
    return [by_id[widget_id] for widget_id in order]


class PreferencesService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get(self, user_id: str) -> DashboardPreferenceResponse:
        result = await self.db.execute(
            select(DashboardPreference).where(DashboardPreference.user_id == user_id)
        )
        preference = result.scalar_one_or_none()
        return self._response(user_id, preference)

    async def update(
        self, user_id: str, data: DashboardPreferenceUpdate
    ) -> DashboardPreferenceResponse:
        result = await self.db.execute(
            select(DashboardPreference).where(DashboardPreference.user_id == user_id)
        )
        preference = result.scalar_one_or_none()
        if preference is None:
            preference = DashboardPreference(user_id=user_id)
            self.db.add(preference)

        values = data.model_dump(exclude_unset=True)
        if "widgets" in values:
            preference.widgets_json = json.dumps(
                [
                    widget.model_dump() if isinstance(widget, DashboardWidget) else widget
                    for widget in data.widgets or []
                ]
            )
        if "favorites" in values:
            preference.favorites_json = json.dumps(data.favorites or [])
        if "onboarding_goal" in values and "widgets" not in values:
            preference.widgets_json = json.dumps(
                [widget.model_dump() for widget in _goal_widgets(data.onboarding_goal)]
            )
        for field in (
            "layout_version",
            "theme",
            "density",
            "briefing_cadence",
            "onboarding_goal",
        ):
            if field in values:
                setattr(preference, field, values[field])
        preference.updated_at = datetime.now(UTC)
        await self.db.commit()
        await self.db.refresh(preference)
        return self._response(user_id, preference)

    async def reset(self, user_id: str) -> DashboardPreferenceResponse:
        await self.db.execute(
            delete(DashboardPreference).where(DashboardPreference.user_id == user_id)
        )
        await self.db.commit()
        return self._response(user_id, None)

    async def get_policy(self, user_id: str) -> UserPreferencePolicyVersionResponse:
        row = await self._current_policy_row(user_id)
        if row is None:
            return UserPreferencePolicyVersionResponse(
                id="default",
                user_id=user_id,
                version=0,
                policy=DEFAULT_POLICY.model_copy(deep=True),
                created_at=None,
            )
        return self._policy_response(row)

    async def update_policy(
        self, user_id: str, data: UserPreferencePolicyUpdate
    ) -> UserPreferencePolicyVersionResponse:
        current = await self._current_policy_row(user_id)
        next_version = 1 if current is None else current.version + 1
        row = UserPreferencePolicyVersion(
            user_id=user_id,
            version=next_version,
            based_on_version=current.version if current is not None else None,
            policy_json=self._policy_json(data),
        )
        self.db.add(row)
        await self.db.commit()
        await self.db.refresh(row)
        return self._policy_response(row)

    async def policy_history(self, user_id: str) -> list[UserPreferencePolicyVersionResponse]:
        rows = list(
            (
                await self.db.scalars(
                    select(UserPreferencePolicyVersion)
                    .where(UserPreferencePolicyVersion.user_id == user_id)
                    .order_by(UserPreferencePolicyVersion.version.desc())
                )
            ).all()
        )
        return [self._policy_response(row) for row in rows]

    async def rollback_policy(
        self, user_id: str, version: int
    ) -> UserPreferencePolicyVersionResponse:
        target = await self.db.scalar(
            select(UserPreferencePolicyVersion).where(
                UserPreferencePolicyVersion.user_id == user_id,
                UserPreferencePolicyVersion.version == version,
            )
        )
        if target is None:
            raise LookupError("Preference policy version not found")
        latest_version = await self.db.scalar(
            select(func.coalesce(func.max(UserPreferencePolicyVersion.version), 0)).where(
                UserPreferencePolicyVersion.user_id == user_id
            )
        )
        next_version = int(latest_version or 0) + 1
        row = UserPreferencePolicyVersion(
            user_id=user_id,
            version=next_version,
            based_on_version=target.version,
            policy_json=target.policy_json,
        )
        self.db.add(row)
        await self.db.commit()
        await self.db.refresh(row)
        return self._policy_response(row)

    async def _current_policy_row(self, user_id: str) -> UserPreferencePolicyVersion | None:
        return await self.db.scalar(
            select(UserPreferencePolicyVersion)
            .where(UserPreferencePolicyVersion.user_id == user_id)
            .order_by(UserPreferencePolicyVersion.version.desc())
            .limit(1)
        )

    @staticmethod
    def _response(
        user_id: str, preference: DashboardPreference | None
    ) -> DashboardPreferenceResponse:
        if preference is None:
            return DashboardPreferenceResponse(
                user_id=user_id,
                layout_version=CURRENT_LAYOUT_VERSION,
                widgets=_goal_widgets(None),
                theme="system",
                density="comfortable",
                briefing_cadence="daily",
                favorites=[],
                onboarding_goal=None,
                updated_at=None,
            )
        if preference.layout_version != CURRENT_LAYOUT_VERSION:
            widgets = _goal_widgets(preference.onboarding_goal)
        else:
            try:
                widgets = [
                    DashboardWidget.model_validate(item)
                    for item in json.loads(preference.widgets_json)
                ]
            except (json.JSONDecodeError, TypeError, ValueError):
                widgets = _goal_widgets(preference.onboarding_goal)
        try:
            favorites = [str(item) for item in json.loads(preference.favorites_json)]
        except (json.JSONDecodeError, TypeError):
            favorites = []
        return DashboardPreferenceResponse(
            user_id=user_id,
            layout_version=CURRENT_LAYOUT_VERSION,
            widgets=widgets or _goal_widgets(preference.onboarding_goal),
            theme=cast(ThemePreference, preference.theme),
            density=cast(DensityPreference, preference.density),
            briefing_cadence=cast(BriefingCadence, preference.briefing_cadence),
            favorites=favorites,
            onboarding_goal=cast(OnboardingGoal | None, preference.onboarding_goal),
            updated_at=preference.updated_at,
        )

    @staticmethod
    def _policy_json(policy: UserPreferencePolicy) -> str:
        return json.dumps(
            policy.model_dump(mode="json"),
            sort_keys=True,
            separators=(",", ":"),
        )

    @staticmethod
    def _policy_response(row: UserPreferencePolicyVersion) -> UserPreferencePolicyVersionResponse:
        return UserPreferencePolicyVersionResponse(
            id=row.id,
            user_id=row.user_id,
            version=row.version,
            based_on_version=row.based_on_version,
            policy=UserPreferencePolicy.model_validate(json.loads(row.policy_json)),
            created_at=row.created_at,
        )
