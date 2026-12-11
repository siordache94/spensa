export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
export const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
export function methodGuard(req: Request): Response | null {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' })
  return null
}
const bearerToken = (req: Request) => (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
type AuthAdmin = { auth: { getUser(token: string): Promise<{ data: { user: { id: string } | null }; error: unknown }> } }
export async function callerId(admin: AuthAdmin, req: Request): Promise<string | null> {
  const token = bearerToken(req)
  if (!token) return null
  const { data, error } = await admin.auth.getUser(token)
  return error || !data.user ? null : data.user.id
}