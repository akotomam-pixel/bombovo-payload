// Summer 2027 camp pages (built on the local canvas, exported by
// scripts/tabory-2027/build.mjs). They live at the same /letne-tabory/<slug>
// addresses that the 2027 brochure QR codes point to, behind a password until
// launch — see middleware.ts and lib/tabory2027/gate.ts.
//
// Dates, prices and Profis ids come from the Profis catalogue (TerminDetail,
// read 1. 12. 2026). Place limits come from Matej's "Tábory leto 2027" plan.
//
// limit = how many kids the website may sign up for that date.
// soft  = Martinské Hole camps: the count never goes below 1 place left and
//         the date never closes by itself (Matej, 1. 12. 2026). Chlapinec
//         works the same way since 6. 12. 2026.
// ready = false when Profis can't take a booking for that date yet (the term
//         is missing or not switched on for the web).

export type Term2027 = {
  id: number // Profis id_Termin (also the /prihlaska/<id> registration id)
  zh: number | null // Profis id_ZajezdHotel
  od: string // dd.mm.yyyy
  do: string // dd.mm.yyyy
  days: number
  price: number | null // € from Profis (CenaOd); null = not in Profis yet
  limit: number
  soft?: boolean
  // only for camps held at two places (Bombovo Land): which hotel this date is at
  place?: 'lomy' | 'mh'
  ready?: boolean
}

export type Camp2027 = {
  slug: string
  file: string // canvas file name without .dc.html
  name: string
  age: string
  location: string
  oldPrice: number // crossed-out price (450 €, Fest 9-day 500 €)
  terms: Term2027[]
}

const LOMY = 'Horský hotel Lomy'
const MH = 'Hotel Martinské Hole'
export const PLACE_NAME: Record<'lomy' | 'mh', string> = { lomy: LOMY, mh: MH }

const t = (
  id: number,
  zh: number | null,
  od: string,
  doo: string,
  price: number | null,
  limit: number,
  extra: Partial<Term2027> = {},
): Term2027 => ({ id, zh, od, do: doo, days: extra.days ?? 7, price, limit, ready: true, ...extra })

export const CAMPS_2027: Camp2027[] = [
  {
    slug: 'babinec', file: 'Babinec2B', name: 'Babinec', age: '10 až 16 rokov', location: LOMY, oldPrice: 449,
    terms: [t(1140, 54, '11.07.2027', '17.07.2027', 379, 30), t(1141, 54, '25.07.2027', '31.07.2027', 379, 30), t(1142, 54, '08.08.2027', '14.08.2027', 379, 30)],
  },
  {
    slug: 'chlapinec', file: 'Chlapinec', name: 'Chlapinec', age: '10 až 16 rokov', location: LOMY, oldPrice: 439,
    terms: [t(1157, 61, '25.07.2027', '31.07.2027', 379, 20, { soft: true })],
  },
  {
    slug: 'stastna-plutva', file: 'StastnaPlutva', name: 'Šťastná plutva', age: '6 až 10 rokov', location: MH, oldPrice: 459,
    terms: [t(1165, 66, '18.07.2027', '24.07.2027', 389, 20, { soft: true }), t(1166, 66, '08.08.2027', '14.08.2027', 389, 20, { soft: true })],
  },
  {
    slug: 'tanecna-planeta', file: 'TanecnaPlaneta', name: 'Tanečná planéta', age: '11 až 16 rokov', location: LOMY, oldPrice: 469,
    terms: [t(1155, 60, '18.07.2027', '24.07.2027', 399, 15), t(1156, 60, '15.08.2027', '21.08.2027', 399, 15)],
  },
  {
    slug: 'woodkemp', file: 'Woodcamp', name: 'Woodcamp', age: '9 až 16 rokov', location: LOMY, oldPrice: 439,
    terms: [t(1150, 58, '18.07.2027', '24.07.2027', 389, 40), t(1151, 58, '01.08.2027', '07.08.2027', 389, 40), t(1152, 58, '15.08.2027', '21.08.2027', 389, 40)],
  },
  {
    slug: 'ready-player-one', file: 'ReadyPlayerOne', name: 'Ready Player One', age: '10 až 16 rokov', location: LOMY, oldPrice: 429,
    terms: [t(1127, 49, '18.07.2027', '24.07.2027', 379, 30), t(1128, 49, '08.08.2027', '14.08.2027', 379, 30)],
  },
  {
    slug: 'kazdy-den-novy-zazitok', file: 'KazdyDenNovyZazitok', name: 'Každý deň nový zážitok', age: '7 až 14 rokov', location: LOMY, oldPrice: 449,
    terms: [t(1133, 52, '11.07.2027', '17.07.2027', 389, 20), t(1134, 52, '25.07.2027', '31.07.2027', 389, 20), t(1135, 52, '01.08.2027', '07.08.2027', 389, 30), t(1136, 52, '15.08.2027', '21.08.2027', 389, 15)],
  },
  {
    slug: 'fest-animator-fest', file: 'VersionO', name: 'Fest animátor fest', age: '13 až 17 rokov', location: LOMY, oldPrice: 469,
    terms: [
      t(1143, 55, '11.07.2027', '17.07.2027', 389, 50), t(1144, 55, '18.07.2027', '24.07.2027', 389, 50), t(1145, 55, '25.07.2027', '31.07.2027', 389, 50),
      t(1146, 55, '08.08.2027', '14.08.2027', 389, 60), t(1147, 56, '14.08.2027', '22.08.2027', 459, 60, { days: 9 }),
    ],
  },
  {
    slug: 'artlantida', file: 'Artlantida', name: 'Artlantída', age: '11 až 17 rokov', location: LOMY, oldPrice: 449,
    terms: [t(1137, 53, '11.07.2027', '17.07.2027', 379, 20), t(1138, 53, '01.08.2027', '07.08.2027', 379, 20), t(1139, 53, '15.08.2027', '21.08.2027', 379, 20)],
  },
  {
    slug: 'anglicke-leto', file: 'LetoPoAnglicky', name: 'Leto po anglicky', age: '8 až 12 rokov', location: MH, oldPrice: 459,
    terms: [t(1163, 65, '18.07.2027', '24.07.2027', 399, 20, { soft: true }), t(1164, 65, '08.08.2027', '14.08.2027', 399, 20, { soft: true })],
  },
  {
    slug: 'sportove-hry-olympu', file: 'SportoveMajstrovstvaOlympu', name: 'Športové hry Olympu', age: '8 až 14 rokov', location: LOMY, oldPrice: 439,
    terms: [t(1148, 57, '11.07.2027', '17.07.2027', 389, 20), t(1149, 57, '01.08.2027', '07.08.2027', 389, 20)],
  },
  {
    slug: 'ked-sa-zotmie', file: 'StrasidelnyTaborVLese', name: 'Keď sa zotmie…', age: '8 až 14 rokov', location: LOMY, oldPrice: 429,
    terms: [t(1153, 59, '18.07.2027', '24.07.2027', 379, 30), t(1154, 59, '01.08.2027', '07.08.2027', 379, 30)],
  },
  {
    slug: 'fantasticky-stredovek', file: 'FantastickyStredovek', name: 'Fantastický stredovek', age: '10 až 14 rokov', location: LOMY, oldPrice: 429,
    terms: [t(1158, 62, '11.07.2027', '17.07.2027', 379, 10), t(1159, 62, '01.08.2027', '07.08.2027', 379, 10)],
  },
  {
    slug: 'jumanji', file: 'Jumanji', name: 'Jumanji', age: '10 až 16 rokov', location: LOMY, oldPrice: 439,
    terms: [t(1132, 51, '25.07.2027', '31.07.2027', 379, 20)],
  },
  {
    slug: 'bombovoland', file: 'BombovoLand', name: 'Bombovo Land', age: '7 až 14 rokov', location: MH, oldPrice: 459,
    // July runs at both places (the page asks which one), August only at Martinské Hole
    terms: [t(1160, 63, '18.07.2027', '24.07.2027', 399, 10, { soft: true, place: 'lomy' }), t(1161, 64, '18.07.2027', '24.07.2027', 399, 10, { soft: true, place: 'mh' }), t(1162, 64, '08.08.2027', '14.08.2027', 399, 10, { soft: true, place: 'mh' })],
  },
]

// Extra addresses that open a camp's 2027 page (the Jumanji QR code may use either).
export const SLUG_ALIASES: Record<string, string> = { dzumandzi: 'jumanji' }

// Camps that have no public page today: without the password they get the
// "Pripravujeme" page instead of a 404.
export const NEW_SLUGS = ['sportove-hry-olympu', 'ked-sa-zotmie', 'fantasticky-stredovek', 'jumanji', 'dzumandzi', 'bombovoland']

export const ALL_2027_PATHS = [...CAMPS_2027.map((c) => c.slug), ...Object.keys(SLUG_ALIASES)]

export function camp2027BySlug(slug: string): Camp2027 | undefined {
  const real = SLUG_ALIASES[slug] ?? slug
  return CAMPS_2027.find((c) => c.slug === real)
}

export function find2027Term(id: number): { camp: Camp2027; term: Term2027 } | null {
  for (const camp of CAMPS_2027) {
    const term = camp.terms.find((x) => x.id === id)
    if (term) return { camp, term }
  }
  return null
}

// Crossed-out price for one date: each camp has its own; Fest 9 days: 500 €;
// never at or below the real price.
// Crossed-out price = price + 70 € on every date of every camp, so the discount
// is always the same "-70 €" (Matej, 7. 12. 2026). camp.oldPrice is only the
// fallback for a date Profis has no price for yet.
export const DISCOUNT_2027 = 70
export function oldPriceFor(camp: Camp2027, term: Term2027): number {
  return term.price != null ? term.price + DISCOUNT_2027 : camp.oldPrice
}

// Discount codes that work only for the summer 2027 camps (Matej, 6. 12. 2026:
// LETO2027 must not work for Zimný FEST or anything else).
export const CODES_ONLY_2027 = new Set(['LETO2027'])

// When a code stops working on the website (Matej, 13. 12. 2026: LETO2027 ends
// Monday 14. 12. 2026 at 00:00 Bratislava time = 13. 12. 23:00 UTC).
// Only the website refuses it; the code itself stays active in Profis.
// 15. 12. 2026: Matej turned LETO2027 back on, then off again the same day.
// To turn it back on, make this map empty: {}.
export const CODE_EXPIRES_AT: Record<string, string> = { LETO2027: '2026-12-13T23:00:00Z' }
// When an expired code starts working again by itself (Matej, 16. 12. 2026:
// LETO2027 is printed in the catalogue, so it works again from Thursday
// 17. 12. 2026 at 12:00 Bratislava time = 11:00 UTC, with no end date).
export const CODE_BACK_AT: Record<string, string> = { LETO2027: '2026-12-17T11:00:00Z' }
export const CODE_EXPIRED_MESSAGE = 'Platnosť tohto kódu vypršala.'

export function codeExpired(kod: string, now: Date = new Date()): boolean {
  const k = kod.trim().toUpperCase()
  const end = CODE_EXPIRES_AT[k]
  if (!end || now.getTime() < Date.parse(end)) return false
  const back = CODE_BACK_AT[k]
  return !back || now.getTime() < Date.parse(back)
}

export function isCamp2027Term(id_Termin: number | null | undefined): boolean {
  if (!id_Termin) return false
  return CAMPS_2027.some((c) => c.terms.some((t) => t.id === id_Termin))
}
