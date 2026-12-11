import { createContext, useCallback, useContext, useEffect, useRef } from 'react'
export type NavState = {
  overlays: readonly number[]
  gate: boolean
  dirty: boolean
}
export const initialNav: NavState = { overlays: [], gate: false, dirty: false }
type OverlayStep = {
  state: NavState
  pushGate: boolean
  popGate: boolean
}
export function openOverlayState(state: NavState, id: number): OverlayStep {
  return {
    state: { ...state, overlays: [...state.overlays, id], gate: true },
    pushGate: state.overlays.length === 0 && !state.gate,
    popGate: false,
  }
}
export function closeOverlayState(state: NavState, id: number): OverlayStep {
  const overlays = state.overlays.filter((open) => open !== id)
  if (overlays.length === state.overlays.length) return { state, pushGate: false, popGate: false }
  const empty = overlays.length === 0
  return {
    state: { ...state, overlays, gate: empty ? false : state.gate },
    pushGate: false,
    popGate: empty && state.gate,
  }
}
export type RouteHistory = { paths: readonly string[]; index: number }
export function initialHistory(path: string): RouteHistory {
  return { paths: [path], index: 0 }
}
export function pushRoute(history: RouteHistory, path: string): RouteHistory {
  if (history.paths[history.index] === path) return history
  const paths = [...history.paths.slice(0, history.index + 1), path]
  return { paths, index: paths.length - 1 }
}
export function backRoute(history: RouteHistory): RouteHistory {
  return history.index > 0 ? { ...history, index: history.index - 1 } : history
}
export function currentRoute(history: RouteHistory): string {
  return history.paths[history.index]
}
export function backTarget(history: RouteHistory): { kind: 'route'; path: string } | { kind: 'exit' } {
  return history.index > 0 ? { kind: 'route', path: history.paths[history.index - 1] } : { kind: 'exit' }
}
export type Pending =
  | { kind: 'back'; target: string; delta: -1 | 1 }
  | { kind: 'link'; to: string }
type BackInput = {
  nav: NavState
  history: RouteHistory
  prompt: Pending | null
}
type BackResult =
  | { kind: 'dismiss-prompt'; nav: NavState; history: RouteHistory; prompt: null }
  | { kind: 'close-overlay'; nav: NavState; history: RouteHistory; prompt: Pending | null; id: number; repushGate: boolean }
  | { kind: 'guard'; nav: NavState; history: RouteHistory; prompt: Pending }
  | { kind: 'route'; nav: NavState; history: RouteHistory; prompt: Pending | null; path: string }
  | { kind: 'exit'; nav: NavState; history: RouteHistory; prompt: Pending | null }
export function pressBack({ nav, history, prompt }: BackInput): BackResult {
  if (prompt !== null) return { kind: 'dismiss-prompt', nav, history, prompt: null }
  if (nav.overlays.length > 0) {
    const id = nav.overlays[nav.overlays.length - 1]
    const overlays = nav.overlays.slice(0, -1)
    return {
      kind: 'close-overlay',
      nav: { ...nav, overlays, gate: overlays.length > 0 },
      history,
      prompt,
      id,
      repushGate: overlays.length > 0,
    }
  }
  if (nav.dirty) {
    const target = backTarget(history)
    return {
      kind: 'guard',
      nav,
      history,
      prompt: { kind: 'back', target: target.kind === 'route' ? target.path : '', delta: -1 },
    }
  }
  if (history.index > 0) {
    return { kind: 'route', nav, history: backRoute(history), prompt, path: history.paths[history.index - 1] }
  }
  return { kind: 'exit', nav, history, prompt }
}
type DiscardResult = {
  nav: NavState
  history: RouteHistory
  prompt: null
  navigateTo: string | null
  goBack: boolean
}
export function discardEdits({ nav, history, prompt }: BackInput & { prompt: Pending }): DiscardResult {
  const clean = { ...nav, dirty: false }
  if (prompt.kind === 'link') {
    return { nav: clean, history: pushRoute(history, prompt.to), prompt: null, navigateTo: prompt.to, goBack: false }
  }
  if (prompt.delta === -1 && history.index > 0) {
    return { nav: clean, history: backRoute(history), prompt: null, navigateTo: null, goBack: true }
  }
  return { nav: clean, history: pushRoute(history, prompt.target), prompt: null, navigateTo: prompt.target, goBack: false }
}
export function keepEditing(nav: NavState): { nav: NavState; prompt: null } {
  return { nav, prompt: null }
}
const ROUTE_TITLES: Record<string, string> = {
  '/': 'Spensa — Plan',
  '/recipes': 'Spensa — Recipes',
  '/pantry': 'Spensa — Pantry',
  '/shop': 'Spensa — Shop',
  '/ingredients': 'Spensa — Ingredients',
  '/settings': 'Spensa — Settings',
}
export function routeTitle(pathname: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/'
  return ROUTE_TITLES[path] ?? 'Spensa — Not found'
}
type OverlayDismiss = 'closed' | 'stayed'
type Dismiss = () => OverlayDismiss
let started = false
let store: NavState = initialNav
let historyModel: RouteHistory = initialHistory('/')
let pending: Pending | null = null
let snapshot: { pending: Pending | null } = { pending: null }
const dismissals = new Map<number, Dismiss>()
let nextOverlayId = 1
let gateCurrent = false
let gatePopTimer: ReturnType<typeof setTimeout> | null = null
let suppressedPops = 0
let lastIndex: number | null = null
let lastRouteState: unknown = null
let discardHandler: (() => void) | null = null
let navigateTo: ((to: string) => void) | null = null
const listeners = new Set<() => void>()
const GATE_KEY = '__spNavGate'
function notify(): void {
  snapshot = { pending }
  for (const listener of listeners) listener()
}
export function subscribeNavigation(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export function getNavigationSnapshot(): { pending: Pending | null } {
  return snapshot
}
function pathOf(location: { pathname: string; search: string; hash: string }): string {
  return location.pathname + location.search + location.hash
}
function readIndex(): number | null {
  const state = window.history.state as { idx?: unknown } | null
  return typeof state?.idx === 'number' ? state.idx : null
}
function isGateState(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as Record<string, unknown>)[GATE_KEY] === true
}
function routeState(): unknown {
  const state = window.history.state as Record<string, unknown> | null
  if (state === null) return null
  const copy = { ...state }
  delete copy[GATE_KEY]
  return copy
}
function pushGateEntry(): void {
  window.history.pushState({ ...(window.history.state ?? {}), [GATE_KEY]: true }, '', window.location.href)
  gateCurrent = true
}
function scheduleGatePop(): void {
  if (gatePopTimer !== null) return
  gatePopTimer = setTimeout(() => {
    gatePopTimer = null
    if (!gateCurrent || dismissals.size > 0) return
    gateCurrent = false
    suppressedPops += 1
    window.history.back()
  }, 0)
}
function restoreRoute(): void {
  const path = historyModel.paths[historyModel.index] ?? '/'
  window.history.pushState(lastRouteState, '', path)
}
function closeTopOverlay(): void {
  const id = [...dismissals.keys()].at(-1)
  if (id === undefined) return
  const dismiss = dismissals.get(id)
  gateCurrent = false
  const answer = dismiss?.() ?? 'closed'
  if (answer === 'closed') dismissals.delete(id)
  store = { ...store, overlays: [...dismissals.keys()], gate: false }
  notify()
  if (dismissals.size > 0) pushGateEntry()
}
function holdBackForGuard(): void {
  const target = pathOf(window.location)
  const previous = historyModel.paths[historyModel.index - 1]
  restoreRoute()
  pending = { kind: 'back', target, delta: previous === target ? -1 : 1 }
  notify()
}
function onPopState(): void {
  if (suppressedPops > 0) {
    suppressedPops -= 1
    return
  }
  if (gatePopTimer !== null && dismissals.size === 0) {
    clearTimeout(gatePopTimer)
    gatePopTimer = null
  }
  if (gateCurrent) {
    gateCurrent = false
    if (dismissals.size > 0) closeTopOverlay()
    return
  }
  if (dismissals.size === 0 && isGateState(window.history.state)) {
    suppressedPops += 1
    window.history.back()
    return
  }
  const decision = pressBack({
    nav: { ...store, overlays: [], gate: false },
    history: historyModel,
    prompt: pending,
  })
  if (decision.kind === 'dismiss-prompt') {
    restoreRoute()
    pending = null
    notify()
    return
  }
  if (decision.kind === 'guard') holdBackForGuard()
}
export function startNavigation(): void {
  if (started || typeof window === 'undefined') return
  started = true
  historyModel = initialHistory(pathOf(window.location))
  lastIndex = readIndex()
  lastRouteState = window.history.state
  window.addEventListener('popstate', onPopState)
}
export function syncLocation(pathname: string, search: string, hash = ''): void {
  const path = pathname + search + hash
  const index = readIndex()
  const current = historyModel.paths[historyModel.index]
  if (path === current && (index === null || lastIndex === null || index === lastIndex)) {
    lastIndex = index ?? lastIndex
    if (!gateCurrent) lastRouteState = routeState()
    return
  }
  const delta = index !== null && lastIndex !== null ? index - lastIndex : null
  if (delta !== null && delta > 0) {
    gateCurrent = false
    store = { ...store, gate: false }
    const forward = historyModel.paths[historyModel.index + delta]
    historyModel = forward === path
      ? { ...historyModel, index: historyModel.index + delta }
      : pushRoute(historyModel, path)
  } else if (delta !== null && delta < 0) {
    historyModel = { ...historyModel, index: Math.max(0, historyModel.index + delta) }
  } else {
    const paths = [...historyModel.paths]
    paths[historyModel.index] = path
    historyModel = { paths, index: historyModel.index }
  }
  lastIndex = index ?? lastIndex
  if (!gateCurrent) lastRouteState = routeState()
}
function pushOverlay(dismiss: Dismiss): number {
  const id = nextOverlayId++
  let cancelled = false
  if (gatePopTimer !== null) {
    clearTimeout(gatePopTimer)
    gatePopTimer = null
    cancelled = true
    store = { ...store, gate: true }
  }
  dismissals.set(id, dismiss)
  const step = openOverlayState(store, id)
  store = step.state
  if (step.pushGate && !cancelled) pushGateEntry()
  notify()
  return id
}
function closeOverlay(id: number): void {
  if (!dismissals.delete(id)) return
  const step = closeOverlayState(store, id)
  store = step.state
  notify()
  if (step.popGate) scheduleGatePop()
}
export function requestNavigation(to: string): boolean {
  if (pending !== null) return false
  if (!store.dirty) return true
  pending = { kind: 'link', to }
  notify()
  return false
}
export function setNavigate(fn: ((to: string) => void) | null): void {
  navigateTo = fn
}
function setDirtyGuard(dirty: boolean, onDiscard: (() => void) | null): void {
  store = { ...store, dirty }
  discardHandler = onDiscard
}
export function keepPrompt(): void {
  pending = null
  notify()
}
export function discardPending(): void {
  const held = pending
  if (held === null) return
  pending = null
  store = { ...store, dirty: false }
  const discard = discardHandler
  discardHandler = null
  try {
    discard?.()
  } catch {
  }
  notify()
  if (held.kind === 'link') {
    navigateTo?.(held.to)
  } else if (held.delta === -1) {
    suppressedPops += 1
    window.history.back()
  } else {
    navigateTo?.(held.target)
  }
}
type Guard = { request: (to: string) => boolean }
export const NavigationGuardContext = createContext<Guard>({ request: () => true })
export function useNavigationGuard(): Guard {
  return useContext(NavigationGuardContext)
}
export function useOverlay(onDismiss: () => OverlayDismiss, opened = true): { close: () => void } {
  const dismissRef = useRef(onDismiss)
  useEffect(() => {
    dismissRef.current = onDismiss
  })
  const idRef = useRef<number | null>(null)
  useEffect(() => {
    if (!opened) return
    const id = pushOverlay(() => dismissRef.current())
    idRef.current = id
    return () => {
      idRef.current = null
      closeOverlay(id)
    }
  }, [opened])
  const close = useCallback(() => {
    const id = idRef.current
    idRef.current = null
    if (id !== null) closeOverlay(id)
  }, [])
  return { close }
}
export function useModalOverlay(onClose: () => void, opened = true): () => void {
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  const overlay = useOverlay(() => {
    onCloseRef.current()
    return 'closed'
  }, opened)
  const { close } = overlay
  return useCallback(() => {
    close()
    onCloseRef.current()
  }, [close])
}
export function useDirtyGuard(dirty: boolean, onDiscard: () => void): void {
  const discardRef = useRef(onDiscard)
  useEffect(() => {
    discardRef.current = onDiscard
  })
  useEffect(() => {
    setDirtyGuard(dirty, () => discardRef.current())
    return () => setDirtyGuard(false, null)
  }, [dirty])
}