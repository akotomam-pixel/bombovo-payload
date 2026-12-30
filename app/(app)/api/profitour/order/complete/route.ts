import { NextRequest, NextResponse, after } from 'next/server'
import { soapCall } from '@/lib/profis'
import { sendMetaCapiEvent } from '@/lib/metaCapi'
import { stopWelcomeEmails } from '@/lib/popup/ecomail'
import { runOrderExtras, type OrderExtrasInput } from '@/lib/profisOrderExtras'

// Background work (extras + 4 Profis finalize steps + Ecomail + Meta) runs after the
// response is sent; give the function enough time to finish it.
export const maxDuration = 60

// Halloween camps (autumn 2026) get their own post-purchase email ("bring a
// costume"), sent 24h after purchase by a welcome-triggered automation on a
// dedicated list. A welcome trigger only fires for contacts new to its list, so
// a separate list is what lets summer buyers (already on list 46) get it too.
// API-triggered automations would avoid the extra list, but the Profi plan
// doesn't allow creating new ones. List 88 "Halloween Postpurchase Helper",
// automation 48538. Its field keys are lowercase (camp_name, child_name).
const HALLOWEEN_POSTPURCHASE_LIST_ID = 88
const isHalloweenCamp = (campName: string) => /halloween/i.test(campName)


async function getSubscriberTags(apiKey: string, listId: string, email: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://api2.ecomailapp.cz/lists/${listId}/subscriber/${encodeURIComponent(email)}`,
      { method: 'GET', headers: { key: apiKey } },
    )
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data?.tags) ? data.tags : []
  } catch {
    return []
  }
}

export async function POST(req: NextRequest) {
  let body: {
    id_Objednavka?: number
    klic?: string
    email?: string
    name?: string
    firstName?: string
    lastName?: string
    campName?: string
    childFirstName?: string
    phone?: string
    eventId?: string
    eventSourceUrl?: string
    extras?: OrderExtrasInput
  }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { id_Objednavka, klic, email, name, firstName, lastName, campName, childFirstName, phone, eventId, eventSourceUrl, extras } = body
  if (!id_Objednavka || !klic) {
    return NextResponse.json({ error: 'Missing required fields: id_Objednavka, klic' }, { status: 400 })
  }

  // Read everything we need from the request now — the work below runs after the
  // response has been sent.
  const referer = req.headers.get('referer')
  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? ''
  const userAgent = req.headers.get('user-agent') ?? ''
  const fbc = req.cookies.get('_fbc')?.value
  const fbp = req.cookies.get('_fbp')?.value

  // The reservation already exists in Profis (Objednat succeeded), so the customer
  // doesn't need to wait for the paperwork. Reply right away and do the rest in the
  // background, in the same order as before: extras first, then finalize.
  after(async () => {
    if (extras) {
      await runOrderExtras(extras).catch((e) =>
        console.error('[order/complete] extras failed (continuing to finalize):', e),
      )
    }
    await finalizeOrder()
  })

  return NextResponse.json({ success: true })

  async function finalizeOrder() {
    try {
      // ObjednavkaDokoncit uses ObjednavkaContext (extends Context) which carries
      // the order ID and key. Field order: base Context fields first, then own fields
      // alphabetically: Klic (K=75) before id_Objednavka (i=105).
      // Data element (ObjednavkaDokoncitInput) is sent empty: v2 rejects a filled
      // MinimalniDelkaRezervace (v1 ignored it), so we no longer send it.
      await soapCall('Objednavka', 'ObjednavkaDokoncit', `
        <ns:Context>
          <ns:UzivatelHeslo>${process.env.PROFIS_HESLO}</ns:UzivatelHeslo>
          <ns:UzivatelLogin>${process.env.PROFIS_LOGIN}</ns:UzivatelLogin>
          <ns:VypsatNazvy>false</ns:VypsatNazvy>
          <ns:id_Jazyk>${process.env.PROFIS_ID_JAZYK}</ns:id_Jazyk>
          <ns:Klic>${klic}</ns:Klic>
          <ns:id_Objednavka>${id_Objednavka}</ns:id_Objednavka>
        </ns:Context>
        <ns:Data/>`)

      // ── FakturyVystavit: issue invoices so payment conditions are filled on the contract ──
      // Must run before SmlouvaPridat. id_FakturaRada left empty = system default.
      try {
        await soapCall('Objednavka', 'FakturyVystavit', `
          <ns:Context>
            <ns:UzivatelHeslo>${process.env.PROFIS_HESLO}</ns:UzivatelHeslo>
            <ns:UzivatelLogin>${process.env.PROFIS_LOGIN}</ns:UzivatelLogin>
            <ns:VypsatNazvy>false</ns:VypsatNazvy>
            <ns:id_Jazyk>${process.env.PROFIS_ID_JAZYK}</ns:id_Jazyk>
            <ns:Klic>${klic}</ns:Klic>
            <ns:id_Objednavka>${id_Objednavka}</ns:id_Objednavka>
          </ns:Context>
          <ns:id_FakturaRada i:nil="true"/>`)
        console.log('[order/complete] FakturyVystavit OK')
      } catch (fakturaErr) {
        console.error('[order/complete] FakturyVystavit error (non-blocking):', fakturaErr)
      }

      // ── SmlouvaPridat: generate the pre-filled contract PDF ──────────────────────
      // Must run before ObjednavkaEmailOdeslat so the PDF exists to attach.
      // id_SmlouvaVzor left empty = system picks default template.
      // StavSmlouvaOdeslana=true marks contract as sent to client.
      try {
        await soapCall('Objednavka', 'SmlouvaPridat', `
          <ns:Context>
            <ns:UzivatelHeslo>${process.env.PROFIS_HESLO}</ns:UzivatelHeslo>
            <ns:UzivatelLogin>${process.env.PROFIS_LOGIN}</ns:UzivatelLogin>
            <ns:VypsatNazvy>false</ns:VypsatNazvy>
            <ns:id_Jazyk>${process.env.PROFIS_ID_JAZYK}</ns:id_Jazyk>
            <ns:Klic>${klic}</ns:Klic>
            <ns:id_Objednavka>${id_Objednavka}</ns:id_Objednavka>
          </ns:Context>
          <ns:Data>
            <ns:Heslo i:nil="true"/>
            <ns:StavSmlouvaOdeslana>true</ns:StavSmlouvaOdeslana>
            <ns:id_SmlouvaVzor i:nil="true"/>
          </ns:Data>`)
        console.log('[order/complete] SmlouvaPridat OK')
      } catch (smlouvaErr) {
        console.error('[order/complete] SmlouvaPridat error (non-blocking):', smlouvaErr)
      }

      // ── ObjednavkaEmailOdeslat: send contract email (id_Pravidlo=11 → "Odoslanie zmluvy Tábory") ──
      // Non-blocking: the order is already saved; a mail failure must not break the response.
      try {
        await soapCall('Objednavka', 'ObjednavkaEmailOdeslat', `
          <ns:Context>
            <ns:UzivatelHeslo>${process.env.PROFIS_HESLO}</ns:UzivatelHeslo>
            <ns:UzivatelLogin>${process.env.PROFIS_LOGIN}</ns:UzivatelLogin>
            <ns:VypsatNazvy>false</ns:VypsatNazvy>
            <ns:id_Jazyk>${process.env.PROFIS_ID_JAZYK}</ns:id_Jazyk>
            <ns:Klic>${klic}</ns:Klic>
            <ns:id_Objednavka>${id_Objednavka}</ns:id_Objednavka>
          </ns:Context>
          <ns:id_Pravidlo>11</ns:id_Pravidlo>
          <ns:ID2>0</ns:ID2>`)
        console.log('[order/complete] ObjednavkaEmailOdeslat OK id_Pravidlo=11')
      } catch (emailErr) {
        console.error('[order/complete] ObjednavkaEmailOdeslat error (non-blocking):', emailErr)
      }

      // No more welcome e-mails from the pop-up (list 90 "welcome27") after a prihláška.
      await stopWelcomeEmails(Number(id_Objednavka), email).catch((err) =>
        console.error('[order/complete] stopping the welcome e-mails failed (non-blocking):', err),
      )

      // They finished, so take them off "Nedokončené prihlášky" (list 89, filled by
      // /api/prihlaska-unfinished while they were typing). DELETE /lists/{id}/subscriber/{email}
      // answers 403 on our plan; /unsubscribe works (contact stays, status 2 = not active).
      if (email && process.env.ECOMAIL_API_KEY) {
        await fetch(
          `https://api2.ecomailapp.cz/lists/${process.env.ECOMAIL_UNFINISHED_LIST_ID ?? '89'}/unsubscribe`,
          {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', key: process.env.ECOMAIL_API_KEY },
            body: JSON.stringify({ email: email.trim().toLowerCase() }),
          },
        ).catch(err => console.error('[order/complete] Ecomail unfinished-list unsubscribe error (non-blocking):', err))
      }

      // ── Ecomail sync ─────────────────────────────────────────────────────────────
      // Runs after Profis is fully finalized. Failure is silent — purchase is never blocked.
      if (email && name) {
        try {
          const apiKey = process.env.ECOMAIL_API_KEY
          const listId = process.env.ECOMAIL_BUYERS_LIST_ID ?? '43'

          if (apiKey) {
            const cleanEmail = email.trim().toLowerCase()
            // Ecomail "name" = first name only (emails greet with it), last name goes to "surname".
            const cleanName = firstName?.trim() || name.trim().split(/\s+/)[0]
            const cleanSurname = lastName?.trim() || name.trim().split(/\s+/).slice(1).join(' ')
            const resolvedCampName = campName || 'Letný tábor'

            // Fetch existing tags from list 43 so we don't overwrite them
            const existingTags = await getSubscriberTags(apiKey, listId, cleanEmail)

            // Subscribe to list 43 (main list) — keep existing tags, set CAMP_NAME, no autoresponder
            await fetch(`https://api2.ecomailapp.cz/lists/${listId}/subscribe`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', key: apiKey },
              body: JSON.stringify({
                subscriber_data: {
                  email: cleanEmail,
                  name: cleanName,
                  ...(cleanSurname && { surname: cleanSurname }),
                  tags: existingTags,
                  custom_fields: { CAMP_NAME: resolvedCampName },
                },
                trigger_autoresponders: false,
                update_existing: true,
              }),
            })

            const halloween = isHalloweenCamp(resolvedCampName)

            // Subscribe to list 46 (PostPurchase Helper) — triggers post-purchase sequence
            // CAMP_NAME must be set here so *|CAMP_NAME|* merge tag works in the email.
            // Halloween buyers skip the summer welcome email; they get the Halloween one below.
            await fetch(`https://api2.ecomailapp.cz/lists/46/subscribe`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', key: apiKey },
              body: JSON.stringify({
                subscriber_data: {
                  email: cleanEmail,
                  name: cleanName,
                  ...(cleanSurname && { surname: cleanSurname }),
                  custom_fields: {
                    CAMP_NAME: resolvedCampName,
                    child_name: childFirstName?.trim() ?? '',
                  },
                },
                trigger_autoresponders: !halloween,
                update_existing: true,
              }),
            })

            // Joining the Halloween helper list fires its welcome automation (24h wait → email)
            if (halloween) {
              await fetch(`https://api2.ecomailapp.cz/lists/${HALLOWEEN_POSTPURCHASE_LIST_ID}/subscribe`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', key: apiKey },
                body: JSON.stringify({
                  subscriber_data: {
                    email: cleanEmail,
                    name: cleanName,
                    ...(cleanSurname && { surname: cleanSurname }),
                    custom_fields: {
                      camp_name: resolvedCampName,
                      child_name: childFirstName?.trim() ?? '',
                    },
                  },
                  trigger_autoresponders: true,
                  update_existing: true,
                }),
              }).catch((err) =>
                console.error('[order/complete] Ecomail Halloween list subscribe error (non-blocking):', err),
              )
            }

            // Delete from list 45 (NewSutaz Helper) — stops welcome sequence immediately on purchase
            fetch(
              `https://api2.ecomailapp.cz/lists/45/subscriber/${encodeURIComponent(cleanEmail)}`,
              { method: 'DELETE', headers: { key: apiKey } },
            ).catch(err => console.error('[order/complete] Ecomail list 45 delete error (non-blocking):', err))
          }
        } catch (ecomailErr) {
          console.error('[order/complete] Ecomail sync error (non-blocking):', ecomailErr)
        }
      }

      // Meta CAPI backup for the browser-side Purchase event GTM fires on prihlaska_submitted.
      // Same eventId as the client's fbq() call, so Meta dedupes the two into one event.
      if (eventId) {
        await sendMetaCapiEvent({
          eventName: 'Purchase',
          eventId,
          eventSourceUrl: eventSourceUrl || referer || 'https://bombovo.sk',
          userData: {
            email,
            phone,
            clientIpAddress: clientIp,
            clientUserAgent: userAgent,
            fbc,
            fbp,
          },
          customData: { value: 360, currency: 'EUR' },
        })
      }

    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      console.error('[profitour/order/complete] Error:', message)
    }
  }
}
