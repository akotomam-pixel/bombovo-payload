import { NextRequest, NextResponse, after } from 'next/server'
import { Resend } from 'resend'
import { codeForEmail, previewKeyOk, takeEmailSlot } from '@/lib/popup/codes'
import { CODE_EMAIL_ON, POPUP_ENDS_AT, POPUP_LIVE, PREVIEW_COOKIE } from '@/lib/popup/config'
import { codeEmailHtml, codeEmailText, CODE_EMAIL_SUBJECT } from '@/lib/popup/email'

// Pop-up: e-mail in, personal code out. The code is on screen right away; the
// e-mail with it is sent in the background.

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
    const kod = await codeForEmail(email, preview && !POPUP_LIVE)
    if (CODE_EMAIL_ON) after(async () => {
      try {
        if (!(await takeEmailSlot(kod))) return
        const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
          from: 'Bombovo <info@bombovo.sk>',
          to: [email],
          subject: CODE_EMAIL_SUBJECT,
          html: codeEmailHtml(kod),
          text: codeEmailText(kod),
        })
        if (error) console.error('[popup/kod] Resend error:', error)
      } catch (e) {
        console.error('[popup/kod] e-mail failed:', e instanceof Error ? e.message : e)
      }
    })
    return NextResponse.json({ kod })
  } catch (e) {
    console.error('[popup/kod] failed:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'server' }, { status: 500 })
  }
}
