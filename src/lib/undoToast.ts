export const UNDO_MS = 4000
export const undoMessage = (kind: 'buy' | 'toTaste' | 'checkText', name: string) => `${kind === 'checkText' ? 'Checked' : 'Bought'} ${name}`
export const notBoughtLine = (n: number) => (n === 0 ? null : `${n} ${n === 1 ? 'item' : 'items'} not bought`)