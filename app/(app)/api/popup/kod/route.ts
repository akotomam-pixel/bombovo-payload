import { NextRequest, NextResponse, after } from 'next/server'
import { codeForEmail, previewKeyOk } from '@/lib/popup/codes'
import { POPUP_ENDS_AT, POPUP_LIVE, PREVIEW_COOKIE } from '@/lib/popup/config'
import { sendCodeToEcomail } from '@/lib/popup/ecomail'

// Pop-up: e-mail in, personal code out. The code is on screen right away; Ecomail
// gets it in the background and sends the e-mail.

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/

// A brake against somebody filling the table: 12 tries in 10 minutes per address
const tries = new Map<string, number[]>()
function tooMany(ip: string): boolean {
  const now = Date.now()
  const list = (tries.get(ip) ?? []).filter((t) => now - t < 600_000)
  list.push(now)
  if (tries.size > 5000) tries.clear()
  tries.set(ip, list)
  return list.length > 12
}

export async function POST(req: NextRequest) {
  const preview = previewKeyOk(req.cookies.get(PREVIEW_COOKIE)?.value)
  if (!preview && (!POPUP_LIVE || Date.now() > POPUP_ENDS_AT)) return NextResponse.json({ error: 'off' }, { status: 404 })

  const body = await req.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim() : ''
  if (!EMAIL_RE.test(email) || email.length > 254) return NextResponse.json({ error: 'email' }, { status: 400 })
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
  if (tooMany(ip)) return NextResponse.json({ error: 'limit' }, { status: 429 })

  try {
    const { kod, lastDay } = await codeForEmail(email, preview && !POPUP_LIVE)
    after(() => sendCodeToEcomail(email, kod, lastDay))
    return NextResponse.json({ kod })
  } catch (e) {
    console.error('[popup/kod] failed:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'server' }, { status: 500 })
  }
}
