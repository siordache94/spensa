export function amountStep(unit: string | undefined, value: number | null): number {
  if (unit !== 'g' && unit !== 'ml') return 1
  const v = value ?? 0
  return v >= 1000 ? 100 : v >= 100 ? 50 : 10
}