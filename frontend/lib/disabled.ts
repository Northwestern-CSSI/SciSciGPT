import { kv } from '@vercel/kv'

// To switch an account off, set `disabled` to true in its record user:<email>.
// The answer is kept for a minute, because every page asks several times.
const answers = new Map<string, { at: number; disabled: boolean }>()

export async function isDisabled(email?: string | null) {
  if (!email) return false
  const last = answers.get(email)
  if (last && Date.now() - last.at < 60_000) return last.disabled

  try {
    const disabled = String(await kv.hget(`user:${email}`, 'disabled')) === 'true'
    answers.set(email, { at: Date.now(), disabled })
    return disabled
  } catch {
    return false // a database that does not answer must not sign everyone out
  }
}
