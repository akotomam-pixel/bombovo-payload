import { NextRequest, NextResponse } from 'next/server'

// Unfinished summer camp prihlášky. As soon as a parent types a valid email into
// the prihláška, the form saves it here, together with the camp, the termín and
// a link back to that prihláška. It lands in Ecomail list 89 "Nedokončené
// prihlášky". When the order goes through, /api/profitour/order/complete takes
// the contact off that list again, so the list only holds people who left.
//
// Nothing is sent to these contacts: trigger_autoresponders is off.
// Custom fields (Ecomail creates them on first use): camp_name, termin,
// prihlaska_url, child_name, zaciatok (when they started). Filter the list by
// camp with the camp_name field. No tags: Ecomail tags belong to the contact
// across ALL lists, so setting one here would wipe the tags they already have.
//
// The same contact is also added to the main list (43 "Hlavný zoznam tábory").
// There we only add email, name and phone: no tags, no camp fields, so whatever
// the contact already has on the main list stays as it is. Someone who
// unsubscribed from the main list stays unsubscribed (no resubscribe).

const UNFINISHED_LIST_ID = process.env.ECOMAIL_UNFINISHED_LIST_ID ?? '89'
const MAIN_LIST_ID = process.env.ECOMAIL_BUYERS_LIST_ID ?? '43'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const email = clip(body.email, 200).toLowerCase()
  const campName = clip(body.campName, 120)
  if (!EMAIL_RE.test(email) || !campName) {
    return NextResponse.json({ error: 'Missing email or camp' }, { status: 400 })
  }

  const apiKey = process.env.ECOMAIL_API_KEY
  if (!apiKey) return NextResponse.json({ ok: false })

  const name = clip(body.parentFirstName, 80)
  const surname = clip(body.parentLastName, 80)
  // Ecomail reads a local number like 0905 123 456 as Czech (+420), so make it Slovak first.
  const rawPhone = clip(body.phone, 40).replace(/[\s\-/().]/g, '')
  const phone = rawPhone.startsWith('00') ? '+' + rawPhone.slice(2)
    : /^0\d{9}$/.test(rawPhone) ? '+421' + rawPhone.slice(1)
    : rawPhone
  const childName = clip(body.childFirstName, 80)
  const termin = clip(body.termin, 60)
  const url = clip(body.url, 300)

  // Only send what is filled in, so a later save never blanks out a name or phone.
  const subscriber_data: Record<string, unknown> = {
    email,
    source: 'Nedokončená prihláška',
    custom_fields: {
      camp_name: campName,
      zaciatok: new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Bratislava' }).slice(0, 16),
      ...(termin && { termin }),
      ...(url.startsWith('https://') && { prihlaska_url: url }),
      ...(childName && { child_name: childName }),
    },
  }
  if (name) subscriber_data.name = name
  if (surname) subscriber_data.surname = surname
  if (phone) subscriber_data.phone = phone

  const mainData: Record<string, unknown> = { email }
  if (name) mainData.name = name
  if (surname) mainData.surname = surname
  if (phone) mainData.phone = phone

  const subscribe = async (listId: string, data: Record<string, unknown>, resubscribe: boolean) => {
    try {
      const res = await fetch(`https://api2.ecomailapp.cz/lists/${listId}/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', key: apiKey },
        body: JSON.stringify({ subscriber_data: data, trigger_autoresponders: false, update_existing: true, resubscribe }),
      })
      if (!res.ok) console.error(`[prihlaska-unfinished] Ecomail list ${listId} subscribe failed:`, res.status, await res.text())
      return res.ok
    } catch (err) {
      console.error(`[prihlaska-unfinished] Ecomail list ${listId} subscribe error:`, err)
      return false
    }
  }

  const [unfinishedOk, mainOk] = await Promise.all([
    subscribe(UNFINISHED_LIST_ID, subscriber_data, true),
    subscribe(MAIN_LIST_ID, mainData, false),
  ])
  if (!unfinishedOk || !mainOk) return NextResponse.json({ ok: false })
  return NextResponse.json({ ok: true })
}
