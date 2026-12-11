export const keys = {
  auth: {
    uid: () => ['auth', 'uid'] as const,
    session: () => ['auth', 'session'] as const,
  },
  household: {
    all: () => ['household'] as const,
    row: () => ['household'] as const,
    settings: () => ['household', 'settings'] as const,
    members: () => ['household', 'members'] as const,
    slotEndTimes: () => ['household', 'slot_end_times'] as const,
  },
  ingredients: {
    all: () => ['ingredients'] as const,
    usage: (id: string | undefined) => ['ingredient-usage', id] as const,
  },
  recipes: {
    all: () => ['recipes'] as const,
    options: () => ['recipes', 'options'] as const,
    planned: (recipeId: string) => ['recipe-planned', recipeId] as const,
  },
  plan: {
    plannedMeals: () => ['planned_meals'] as const,
  },
  pantry: {
    all: () => ['pantry'] as const,
  },
  shop: {
    items: () => ['shopping_items'] as const,
  },
  checkins: {
    all: () => ['checkins'] as const,
    unread: () => ['checkins', 'unread'] as const,
  },
  push: {
    all: () => ['push'] as const,
    device: () => ['push', 'device'] as const,
    prefsAll: () => ['push', 'prefs'] as const,
    prefs: (me: string | null | undefined) => ['push', 'prefs', me] as const,
  },
  mutations: {
    shop: () => ['shop'] as const,
    buy: () => ['shop', 'buy'] as const,
    onHand: () => ['shop', 'on-hand'] as const,
    check: () => ['shop', 'check'] as const,
    unbuy: () => ['shop', 'unbuy'] as const,
    unOnHand: () => ['shop', 'un-on-hand'] as const,
    uncheck: () => ['shop', 'uncheck'] as const,
  },
}
const sameKey = (query: readonly unknown[], key: readonly unknown[]): boolean =>
  query.length === key.length && key.every((part, i) => query[i] === part)
export function shouldPersistQuery(query: { queryKey: readonly unknown[] }): boolean {
  return !sameKey(query.queryKey, keys.auth.session()) && !sameKey(query.queryKey, keys.auth.uid())
}