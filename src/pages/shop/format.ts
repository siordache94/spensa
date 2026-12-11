import { formatDay } from '../../lib/format.ts'
import type { Day } from '../../domain/replay.ts'
export const dayName = (d: Day) => formatDay(d, { weekday: 'short', day: 'numeric' })