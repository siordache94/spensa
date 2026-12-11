import { round3 } from '../../lib/format.ts'
import type { Line } from './types.ts'
export const total = (lines: Line[]) => round3(lines.reduce((s, l) => s + (!l.removed && l.qty && l.qty > 0 ? l.qty : 0), 0))
export const valid = (l: Line) => l.qty !== null && Number.isFinite(l.qty) && l.qty >= 0