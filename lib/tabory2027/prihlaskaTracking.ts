'use client'

// PostHog funnel for the summer camp prihláška (/prihlaska/<term>):
// viewed → started → each field filled → submit clicked → errors → sent / left.
//
// Every event carries the camp, the date, the price and how the visitor got
// here (which button on the camp page, what they did there, which camp card).
// Only field NAMES are sent, never what people type. The only values sent are
// plain choices (T-shirt size, yes/no answers, insurance).

import { useEffect, useRef } from 'react'
import posthog from 'posthog-js'
import { newFormId } from '@/lib/svpTracking'

type Props = Record<string, string | number | boolean | string[] | null | undefined>

export const PRIHLASKA_FIELD_LABELS: Record<string, string> = {
  parentFirstName: 'Rodič: meno',
  parentLastName: 'Rodič: priezvisko',
  street: 'Rodič: ulica',
  streetNumber: 'Rodič: číslo domu',
  city: 'Rodič: mesto',
  zip: 'Rodič: PSČ',
  phone: 'Rodič: telefón',
  email: 'Rodič: email',
  childFirstName: 'Dieťa: meno',
  childLastName: 'Dieťa: priezvisko',
  birthDate: 'Dieťa: dátum narodenia',
  childStreet: 'Dieťa: ulica',
  childStreetNumber: 'Dieťa: číslo domu',
  childCity: 'Dieťa: mesto',
  childZip: 'Dieťa: PSČ',
  hasIntolerance: 'Dieťa: intolerancia áno/nie',
  intoleranceDetails: 'Dieťa: aká intolerancia',
  roomWith: 'Dieťa: ubytovať s',
  tshirtSize: 'Dieťa: veľkosť trička',
  hasSecondChild: 'Druhé dieťa áno/nie',
  childFirstName2: '2. dieťa: meno',
  childLastName2: '2. dieťa: priezvisko',
  birthDate2: '2. dieťa: dátum narodenia',
  childStreet2: '2. dieťa: ulica',
  childStreetNumber2: '2. dieťa: číslo domu',
  childCity2: '2. dieťa: mesto',
  childZip2: '2. dieťa: PSČ',
  hasIntolerance2: '2. dieťa: intolerancia áno/nie',
  intoleranceDetails2: '2. dieťa: aká intolerancia',
  roomWith2: '2. dieťa: ubytovať s',
  tshirtSize2: '2. dieťa: veľkosť trička',
  discountCode: 'Zľavový kód',
  photoConsent: 'Súhlas s fotkami',
  gdprConsent: 'Súhlas GDPR',
  insurance: 'Poistenie',
  newsletter: 'Newsletter',
  paymentMethod: 'Spôsob platby',
  additionalInfo: 'Poznámka',
}

// Fields whose value is a plain choice and safe to send as it is.
const CHOICE_FIELDS = new Set([
  'hasIntolerance', 'hasIntolerance2', 'hasSecondChild', 'tshirtSize', 'tshirtSize2',
  'photoConsent', 'gdprConsent', 'insurance', 'newsletter', 'paymentMethod',
])

function read<T>(key: string): T | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(key) || 'null')
    // only if it is from the last 3 hours
    if (v && typeof v.at === 'number' && Date.now() - v.at < 3 * 3600 * 1000) return v as T
  } catch {}
  return null
}

function cap(event: string, props: Props, beacon?: boolean) {
  try {
    posthog.capture(event, props, beacon ? { transport: 'sendBeacon' } : undefined)
  } catch {
    console.error(`[prihlaska-tracking] ${event} failed`)
  }
}

export function usePrihlaskaTracking(info: {
  campName: string
  dateStart: string
  dateEnd: string
  price: string
  originalPrice: string
  registrationId: string
  profisTerminId: number | null
}) {
  const formIdRef = useRef<string>('')
  if (!formIdRef.current) formIdRef.current = newFormId()
  const baseRef = useRef<Props>({})
  const openedAt = useRef(Date.now())
  const started = useRef(false)
  const finished = useRef(false)
  const filled = useRef<string[]>([])
  const lastField = useRef('')

  useEffect(() => {
    const path = read<{
      camp?: string; from_button?: string; from_place?: string; from_section?: string; date_picker_opened_from?: string; term?: string; place?: string
      trail?: string[]; seconds_on_camp_page?: number; max_scroll_pct?: number
    }>('t27_path')
    const entry = read<{ camp?: string; position?: number; from_page?: string }>('t27_entry')
    const ref = document.referrer ? document.referrer.replace(window.location.origin, '') : ''
    const cameFrom = path ? 'stránka tábora' : ref.startsWith('/letne-tabory') ? 'stránka tábora' : ref ? ref : 'priamo / iný web'
    baseRef.current = {
      camp_name: info.campName,
      term: `${info.dateStart} – ${info.dateEnd}`,
      date_start: info.dateStart,
      date_end: info.dateEnd,
      price: info.price,
      original_price: info.originalPrice,
      profis_term_id: info.profisTerminId ?? (Number(info.registrationId) || null),
      form_id: formIdRef.current,
      device: window.matchMedia('(max-width: 767px)').matches ? 'phone' : 'computer',
      came_from: cameFrom,
      referrer_page: ref || null,
      from_button: path?.from_button ?? null,
      from_place: path?.from_place ?? null,
      from_section: path?.from_section ?? null,
      date_picker_opened_from: path?.date_picker_opened_from ?? null,
      place: path?.place ?? null,
      camp_page: path?.camp ?? null,
      seconds_on_camp_page: path?.seconds_on_camp_page ?? null,
      camp_page_scroll_pct: path?.max_scroll_pct ?? null,
      path_before: path?.trail?.slice(-15) ?? null,
      camp_card_position: entry?.position ?? null,
      camp_card_from_page: entry?.from_page ?? null,
    }
    cap('prihlaska_viewed', baseRef.current)

    const abandon = (reason: string) => {
      if (!started.current || finished.current) return
      finished.current = true
      cap('prihlaska_abandoned', {
        ...baseRef.current,
        reason,
        last_field: lastField.current,
        fields_filled: filled.current.length,
        fields_filled_list: filled.current.slice(),
        seconds_on_form: Math.round((Date.now() - openedAt.current) / 1000),
      }, reason !== 'left_page')
    }
    const onHide = () => abandon('tab_closed')
    const onVis = () => { if (document.visibilityState === 'hidden') abandon('tab_hidden') }
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onVis)
      abandon('left_page')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const secs = () => Math.round((Date.now() - openedAt.current) / 1000)

  return {
    /** Call on every change of a field. `choice` is sent only for plain-choice fields. */
    touch(field: string, choice?: string | boolean) {
      const label = PRIHLASKA_FIELD_LABELS[field] || field
      lastField.current = label
      if (!started.current) {
        started.current = true
        cap('prihlaska_started', { ...baseRef.current, first_field: label, seconds_to_start: secs() })
      }
      if (CHOICE_FIELDS.has(field)) {
        cap('prihlaska_choice', { ...baseRef.current, field, field_label: label, value: choice === undefined ? null : String(choice) })
      }
      if (!filled.current.includes(field)) {
        filled.current.push(field)
        cap('prihlaska_field_filled', {
          ...baseRef.current, field, field_label: label, order: filled.current.length, seconds_on_form: secs(),
        })
      }
    },
    submitClicked() {
      cap('prihlaska_submit_clicked', { ...baseRef.current, fields_filled: filled.current.length, seconds_on_form: secs() })
    },
    validationFailed(fields: string[]) {
      cap('prihlaska_validation_failed', {
        ...baseRef.current, fields, field_labels: fields.map((f) => PRIHLASKA_FIELD_LABELS[f] || f),
      })
    },
    error(message: string, fields?: string[]) {
      cap('prihlaska_error', { ...baseRef.current, message: message.slice(0, 200), fields: fields ?? null })
    },
    discount(status: string, message?: string | null) {
      cap('prihlaska_discount_code', { ...baseRef.current, status, message: message ? message.slice(0, 150) : null })
    },
    submitted(extra: Props) {
      finished.current = true
      return {
        ...baseRef.current,
        ...extra,
        fields_filled: filled.current.length,
        seconds_on_form: secs(),
      }
    },
  }
}
