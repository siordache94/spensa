import { useSyncExternalStore } from 'react'
import { readJson, writeJson } from './storage.ts'
export type ThemeName = 'light' | 'dark'
type Settings = { theme: ThemeName; themeChoice: ThemeName | null }
type SettingsPatch = { themeChoice?: ThemeName | null }
const KEY = 'spensa.settings'
const themes: ThemeName[] = ['light', 'dark']
const META_COLOR: Record<ThemeName, string> = { light: '#ffffff', dark: '#09090b' }
type Stored = { theme?: ThemeName }
const isStored = (v: unknown): v is Stored => typeof v === 'object' && v !== null
function read(): Stored {
  const raw = readJson<Stored>(KEY, isStored, {})
  const out: Stored = {}
  if (themes.includes(raw.theme as ThemeName)) out.theme = raw.theme
  return out
}
const write = (s: Stored) => writeJson(KEY, s)
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null
let stored: Stored = read()
let snapshot: Settings = compute()
const listeners = new Set<() => void>()
function compute(): Settings {
  return {
    theme: stored.theme ?? (media?.matches ? 'light' : 'dark'),
    themeChoice: stored.theme ?? null,
  }
}
function apply(s: Settings) {
  const root = document.documentElement
  root.classList.toggle('dark', s.theme === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[s.theme])
}
function refresh() {
  snapshot = compute()
  apply(snapshot)
  listeners.forEach((l) => l())
}
apply(snapshot)
media?.addEventListener('change', () => { if (!stored.theme) refresh() })
function updateSettings(patch: SettingsPatch) {
  if (patch.themeChoice !== undefined) {
    if (patch.themeChoice === null) delete stored.theme
    else stored.theme = patch.themeChoice
  }
  write(stored)
  refresh()
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export function useSettings(): [Settings, typeof updateSettings] {
  return [useSyncExternalStore(subscribe, () => snapshot), updateSettings]
}