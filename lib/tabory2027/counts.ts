// Sign-up counts for the summer 2027 dates, kept in our own table
// camp_term_counts_2027 (created in scripts/apply-migrations.ts).
//
// Lomy dates close at their limit. Martinské Hole dates (soft) keep counting
// but always show at least 1 place left and never close by themselves.
// A date can be closed by hand: UPDATE camp_term_counts_2027 SET closed = true.

import { Pool } from 'pg'
import type { Camp2027, Term2027 } from './data'
import { oldPriceFor } from './data'

let pool: Pool | null = null
function db(): Pool {
  if (!pool) pool = new Pool({ connectionString: process.env.DATABASE_URI })
  return pool
}

type Row = { reservations: number; closed: boolean }

export async function readCounts(ids: number[]): Promise<Map<number, Row>> {
  const out = new Map<number, Row>()
  const real = ids.filter((i) => i > 0)
  if (!real.length) return out
  try {
    const { rows } = await db().query(
      'SELECT profis_termin_id, reservations, closed FROM camp_term_counts_2027 WHERE profis_termin_id = ANY($1::int[])',
      [real],
    )
    for (const r of rows) out.set(Number(r.profis_termin_id), { reservations: Number(r.reservations), closed: !!r.closed })
  } catch (e) {
    // Table missing (first deploy not run yet) or DB down: show every date as open.
    console.error('[tabory2027] readCounts failed:', e)
  }
  return out
}

export type Claim2027 = 'claimed' | 'full'

export async function claim2027(term: Term2027): Promise<Claim2027> {
  const pg = db()
  await pg.query(
    'INSERT INTO camp_term_counts_2027 (profis_termin_id) VALUES ($1) ON CONFLICT (profis_termin_id) DO NOTHING',
    [term.id],
  )
  const { rows } = await pg.query(
    term.soft
      ? 'UPDATE camp_term_counts_2027 SET reservations = reservations + 1 WHERE profis_termin_id = $1 AND NOT closed RETURNING reservations'
      : 'UPDATE camp_term_counts_2027 SET reservations = reservations + 1 WHERE profis_termin_id = $1 AND NOT closed AND reservations < $2 RETURNING reservations',
    term.soft ? [term.id] : [term.id, term.limit],
  )
  return rows.length ? 'claimed' : 'full'
}

export async function release2027(termId: number): Promise<void> {
  await db().query(
    'UPDATE camp_term_counts_2027 SET reservations = GREATEST(reservations - 1, 0) WHERE profis_termin_id = $1',
    [termId],
  )
}

// What the page shows for each date. `seats` feeds the canvas page's own
// wording (Voľné miesta / Posledných 20 miest / Posledných 10 miest).
export type PageTerm = {
  id: number
  label: string
  days: number
  price: number | string
  old: number
  sold: boolean
  soon: boolean
  seats: number
  fresh: boolean // nobody signed up yet
  place: 'lomy' | 'mh' | null
  href: string | null
}

function label(od: string, doo: string): string {
  const p = (s: string) => {
    const [d, m] = s.split('.')
    return `${parseInt(d, 10)}. ${parseInt(m, 10)}.`
  }
  return `${p(od)} – ${p(doo)}`
}

export async function pageTerms(camp: Camp2027): Promise<PageTerm[]> {
  const counts = await readCounts(camp.terms.map((x) => x.id))
  return camp.terms.map((term, i) => {
    const c = counts.get(term.id) ?? { reservations: 0, closed: false }
    const left = term.limit - c.reservations
    const seats = term.soft ? Math.max(1, left) : Math.max(0, left)
    const sold = c.closed || (!term.soft && left <= 0)
    return {
      id: i + 1,
      label: label(term.od, term.do),
      days: term.days,
      price: term.price ?? '–',
      old: oldPriceFor(camp, term),
      sold,
      soon: !term.ready,
      seats,
      fresh: c.reservations <= 0,
      place: term.place ?? null,
      href: term.ready && !sold ? `/prihlaska/${term.id}` : null,
    }
  })
}
