// Password gate for the hidden summer 2027 camp pages.
//
// The cookie holds a hash of the password, not "1", so nobody can open the
// pages by setting a cookie by hand. Changing the password (Vercel env var
// CAMPS_2027_PASSWORD) logs everybody out.
//
// Works in the Edge runtime (middleware) and in Node (route handlers, actions).

export const T27_COOKIE = 'tabory2027'
// Readable by the page: only tells the camp list to show the card photos
// unblurred. Opening a camp page still needs the real cookie above.
export const T27_SEEN_COOKIE = 'tabory2027_seen'

export function t27Password(): string {
  return (process.env.CAMPS_2027_PASSWORD || 'Bombovo123!').trim()
}

export async function t27Token(password = t27Password()): Promise<string> {
  const bytes = new TextEncoder().encode('bombovo-tabory-2027:' + password)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// Public launch: from this moment the 2027 camps are open to everyone (no
// password, no "Pripravujeme" cards, pages indexable). 6. 12. 2026 (moved from 10:30 to 10:15 on Matej's request) in
// Slovakia (CET). Can be moved with the Vercel env var CAMPS_2027_LAUNCH_AT.
export const T27_LAUNCH_AT = Date.parse(process.env.CAMPS_2027_LAUNCH_AT || '2026-12-06T10:15:00+01:00')
export function t27Launched(now = Date.now()): boolean {
  return now >= T27_LAUNCH_AT
}

export async function isT27Unlocked(cookieValue: string | undefined | null): Promise<boolean> {
  if (t27Launched()) return true
  if (!cookieValue) return false
  return cookieValue === (await t27Token())
}
