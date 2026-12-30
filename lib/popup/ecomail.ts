// The pop-up and Ecomail. List 90 "welcome27" gets everybody who asks for a code,
// also parents who already are on the main list; joining it starts the welcome
// sequence. New parents are also added to the main list (43).
//
// Fields for the e-mail templates: *|popup_kod|* (the code), *|popup_url|* (link
// that saves the code in the browser), *|popup_platnost|* (last valid day, e.g.
// 6. 1. 2027), *|popup_pouzity|* ("ano" once a prihláška was sent: the sequence
// checks it and stops). No tags: Ecomail tags belong to the contact across all lists.

import { codeOwners } from './codes'

const API = 'https://api2.ecomailapp.cz'
export const WELCOME_LIST_ID = '90'
const MAIN_LIST_ID = process.env.ECOMAIL_BUYERS_LIST_ID ?? '43'

async function call(method: 'POST' | 'PUT', path: string, body: unknown): Promise<void> {
  const key = process.env.ECOMAIL_API_KEY
  if (!key) throw new Error('ECOMAIL_API_KEY is missing')
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`Ecomail ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`)
}

/** Hands the code over to Ecomail, which sends the e-mail. */
export async function sendCodeToEcomail(email: string, kod: string, validUntil: Date): Promise<void> {
  const mail = email.trim().toLowerCase()
  const platnost = validUntil.toLocaleDateString('sk-SK', { timeZone: 'Europe/Bratislava' })
  // resubscribe is off: whoever unsubscribed stays unsubscribed
  const subscribe = (listId: string, data: object, start: boolean) =>
    call('POST', `/lists/${listId}/subscribe`, {
      subscriber_data: { email: mail, ...data },
      trigger_autoresponders: start,
      update_existing: true,
      resubscribe: false,
    })
  const results = await Promise.allSettled([
    subscribe(WELCOME_LIST_ID, {
      source: 'Pop-up Príšerka',
      custom_fields: {
        popup_kod: kod,
        popup_url: { value: `https://www.bombovo.sk/letne-tabory?kod=${kod}`, type: 'url' },
        popup_platnost: { value: platnost, type: 'string' },
      },
    }, true),
    subscribe(MAIN_LIST_ID, {}, false),
  ])
  for (const r of results) if (r.status === 'rejected') console.error('[popup] Ecomail:', r.reason instanceof Error ? r.reason.message : r.reason)
}

/** A prihláška was sent: the parent with the code gets no more e-mails from the sequence. */
export async function stopWelcomeEmails(orderId: number, orderEmail: string | undefined): Promise<void> {
  // the code may have been given to another address than the one in the prihláška
  for (const email of await codeOwners(orderId, orderEmail)) {
    await call('PUT', `/lists/${WELCOME_LIST_ID}/update-subscriber`, {
      email,
      subscriber_data: { custom_fields: { popup_pouzity: 'ano' } },
    })
  }
}
