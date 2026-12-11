export function readJson<T>(key: string, validate: (v: unknown) => v is T, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    const parsed: unknown = JSON.parse(raw)
    return validate(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}
export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {  }
}
export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {  }
}
export function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export function writeRaw(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {  }
}