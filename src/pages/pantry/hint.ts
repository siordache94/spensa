import { addDays, type Day } from '../../domain/replay.ts'
export function hint(expiry: Day, today: Day, expiringDays: number) {
  const days = Math.round((Date.parse(expiry) - Date.parse(today)) / 86400000)
  if (days < 0) return { expired: true, text: 'Expired' }
  if (expiry > addDays(today, expiringDays)) return null
  return { expired: false, text: days === 0 ? 'Expires today' : `Expires in ${days} day${days === 1 ? '' : 's'}` }
}