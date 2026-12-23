export type CardWorkspaceView = 'now' | 'pay' | 'activity' | 'evidence';

export const CARD_WORKSPACE_TABS = [
  { value: 'now', label: 'Now' },
  { value: 'activity', label: 'Activity' },
  { value: 'pay', label: 'Pay' },
  { value: 'evidence', label: 'Evidence' },
] as const;

function cardViewFromUrl(value: string | null): CardWorkspaceView {
  if (value === 'activity') return 'activity';
  if (value === 'evidence') return 'evidence';
  if (value === 'pay' || value === 'plan') return 'pay';
  return 'now';
}

export function cardRouteFromUrl(): { cardId: string | null; view: CardWorkspaceView } {
  const params = new URLSearchParams(window.location.search);
  return { cardId: params.get('card'), view: cardViewFromUrl(params.get('cardView')) };
}

export function writeCardRoute(cardId: string, view: CardWorkspaceView, replace = false) {
  const url = new URL(window.location.href);
  url.searchParams.set('card', cardId);
  url.searchParams.set('cardView', view);
  const nextLocation = `${url.pathname}${url.search}${url.hash}`;
  if (replace) window.history.replaceState(window.history.state, '', nextLocation);
  else window.history.pushState(window.history.state, '', nextLocation);
}
