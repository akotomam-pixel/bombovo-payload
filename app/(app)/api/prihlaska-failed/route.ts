import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'

// A summer camp prihláška that could not be sent, where the parent is told to
// contact us (system error, termín too close for online booking, termín just
// sold out). Sends bombovo@bombovo.sk an instant alert with the parent's
// contact details so someone can call them while they still want the camp.
// Reply-To is the parent, so "Odpovedať" in the inbox writes straight to them.
// Errors the parent fixes on the page (PSČ, phone, date of birth) do not alert.

const resend = new Resend(process.env.RESEND_API_KEY)
const ALERT_TO = 'bombovo@bombovo.sk'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const REASONS: Record<string, string> = {
  chyba: 'Systém prihlášku neprijal (chyba pri odoslaní)',
  skoro: 'Termín začína príliš skoro na online prihlásenie',
  vypredany: 'Termín sa práve vypredal',
}

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const campName = clip(body.campName, 120)
  const email = clip(body.email, 200)
  const phone = clip(body.phone, 40)
  const reason = REASONS[clip(body.reason, 20)]
  if (!campName || !reason || (!EMAIL_RE.test(email) && !phone)) {
    return NextResponse.json({ error: 'Missing camp, reason or contact' }, { status: 400 })
  }

  const parent = `${clip(body.parentFirstName, 80)} ${clip(body.parentLastName, 80)}`.trim()
  const children = [clip(body.child1, 120), clip(body.child2, 120)].filter(Boolean)
  const termin = clip(body.termin, 60)
  const url = clip(body.url, 300)
  const errorText = clip(body.error, 500)

  const row = (label: string, value: string) =>
    value
      ? `<tr><td style="padding:8px 12px;border:1px solid #ddd;font-weight:bold;white-space:nowrap">${label}</td><td style="padding:8px 12px;border:1px solid #ddd">${value}</td></tr>`
      : ''

  const html = `<!DOCTYPE html><html><body style="font-family:sans-serif;color:#222;padding:20px">
<h2 style="margin:0 0 6px">Nepodarená prihláška: ${esc(campName)}</h2>
<p style="margin:0 0 16px;font-size:16px"><b>Zavolajte rodičovi čo najskôr.</b> Chcel prihlásiť dieťa, ale prihláška sa neodoslala a stránka mu povedala, aby nás kontaktoval.</p>
<table style="border-collapse:collapse;max-width:640px">
  ${row('Tábor', esc(campName))}
  ${row('Termín', esc(termin))}
  ${row('Dôvod', esc(reason))}
  ${row('Rodič', esc(parent))}
  ${row('Telefón', phone ? `<a href="tel:${esc(phone.replace(/\s/g, ''))}">${esc(phone)}</a>` : '')}
  ${row('Email', EMAIL_RE.test(email) ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '')}
  ${row('Dieťa', children.map(esc).join('<br>'))}
  ${row('Prihláška', url.startsWith('https://') ? `<a href="${esc(url)}">${esc(url)}</a>` : '')}
</table>
${errorText ? `<p style="margin-top:16px;color:#888;font-size:12px">Technická chyba: ${esc(errorText)}</p>` : ''}
</body></html>`

  const { error } = await resend.emails.send({
    from: 'Bombovo web <info@bombovo.sk>',
    to: [ALERT_TO],
    ...(EMAIL_RE.test(email) && { replyTo: email }),
    subject: `Zavolať: nepodarená prihláška ${campName}${parent ? ` (${parent})` : ''}`,
    html,
  })
  if (error) {
    console.error('[prihlaska-failed] Resend error:', error)
    return NextResponse.json({ ok: false })
  }
  return NextResponse.json({ ok: true })
}
