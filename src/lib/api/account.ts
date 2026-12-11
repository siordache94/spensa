import { defineCommand } from './command.ts'
export const exportMyData = defineCommand<void, unknown>({
  name: 'account.exportData',
  run: (api) => api.account.exportData(),
  invalidates: () => [],
})
export const deleteAccount = defineCommand<void>({
  name: 'account.delete',
  run: (api) => api.account.deleteAccount(),
  invalidates: () => [],
})