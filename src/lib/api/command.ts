import { useMutation, useQueryClient, type QueryClient, type QueryKey, type UseMutationOptions } from '@tanstack/react-query'
import { useApi } from './context.tsx'
import type { DataPort } from './port.ts'
type Command<I, O = void> = {
  name: string
  run: (api: DataPort, input: I) => Promise<O>
  invalidates: (input: I, output: O) => QueryKey[]
  when?: 'success' | 'settled'
}
export const defineCommand = <I, O = void>(c: Command<I, O>): Command<I, O> => c
export const invalidateKeys = (qc: QueryClient, keysToInvalidate: QueryKey[]) =>
  Promise.all(keysToInvalidate.map((queryKey) => qc.invalidateQueries({ queryKey }))).then(() => undefined)
export async function runCommand<I, O>(qc: QueryClient, api: DataPort, cmd: Command<I, O>, input: I): Promise<O> {
  let out: O
  try {
    out = await cmd.run(api, input)
  } catch (e) {
    if (cmd.when === 'settled') await invalidateKeys(qc, cmd.invalidates(input, undefined as O))
    throw e
  }
  await invalidateKeys(qc, cmd.invalidates(input, out))
  return out
}
export function useCommand<I, O>(cmd: Command<I, O>, options: Omit<UseMutationOptions<O, Error, I>, 'mutationFn'> = {}) {
  const api = useApi()
  const qc = useQueryClient()
  return useMutation<O, Error, I>({
    ...options,
    mutationFn: (input) => cmd.run(api, input),
    onSuccess: (out, input, ctx, meta) => {
      if (cmd.when !== 'settled') void invalidateKeys(qc, cmd.invalidates(input, out))
      return options.onSuccess?.(out, input, ctx, meta)
    },
    onSettled: (out, err, input, ctx, meta) => {
      if (cmd.when === 'settled') void invalidateKeys(qc, cmd.invalidates(input, out as O))
      return options.onSettled?.(out, err, input, ctx, meta)
    },
  })
}