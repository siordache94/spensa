export const round1 = (n: number) => Math.round(n * 10) / 10
export const round3 = (n: number) => Math.round(n * 1000) / 1000
const DATE_LOCALE = 'en-GB'
const calendarDay = (day: string) => new Date(`${day}T00:00:00Z`)
export function formatDay(day: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  return calendarDay(day).toLocaleDateString(DATE_LOCALE, { timeZone: 'UTC', ...options })
}
export function visibleUnit(unit: string | null | undefined): string {
  return unit && unit !== 'count' && unit !== 'to_taste' ? unit : ''
}
export function formatQuantity(value: number, unit?: string | null): string {
  const label = visibleUnit(unit)
  return label ? `${value} ${label}` : `${value}`
}