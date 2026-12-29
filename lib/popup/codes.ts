// Personal discount codes from the Príšerka pop-up, kept in our own table
// popup_codes (created by scripts/popup/create-table.ts).
//
// One e-mail = one code. A code is used up only by a prihláška that was really
// sent. The same parent (same e-mail) can use it for up to MAX_USES prihlášky.

import { createHash, randomInt } from 'node:crypto'
import { Pool } from 'pg'
import { lookupDiscountParamId } from '@/lib/profisDiscount'
import { CODE_ABC, MAX_USES, PREVIEW_KEY_SHA256, PREVIEW_ON, SHARED_PROFIS_CODE, normalizeCode } from './config'

let pool: Pool | null = null
function db(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URI, connectionTimeoutMillis: 8000 })
    // a dropped idle connection must not crash the function
    pool.on('error', (e) => console.error('[popup-codes] pool:', e.message))
  }
  return pool
}

const cleanEmail = (email: string) => email.trim().toLowerCase()

export function previewKeyOk(key: string | undefined | null): boolean {
  return PREVIEW_ON && !!key && createHash('sha256').update(key).digest('hex') === PREVIEW_KEY_SHA256
}

function newCode(): string {
  let c = 'BOMBO-'
  for (let i = 0; i < 6; i++) c += CODE_ABC[randomInt(CODE_ABC.length)]
  return c
}

/** The code of this e-mail: the one it already has, or a new one. */
export async function codeForEmail(email: string, preview: boolean): Promise<string> {
  const mail = cleanEmail(email)
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const { rows } = await db().query(
        `INSERT INTO popup_codes (code, email, preview) VALUES ($1, $2, $3)
         ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
         RETURNING code`,
        [newCode(), mail, preview],
      )
      return rows[0].code
    } catch (e) {
      // 23505 = this random code already belongs to somebody: draw another one
      if ((e as { code?: string }).code !== '23505') throw e
    }
  }
  throw new Error('no free code')
}

/** True when the e-mail with the code should go out now (at most once in 10 minutes per address). */
export async function takeEmailSlot(code: string): Promise<boolean> {
  const { rowCount } = await db().query(
    `UPDATE popup_codes SET emailed_at = now()
     WHERE code = $1 AND (emailed_at IS NULL OR emailed_at < now() - interval '10 minutes')`,
    [code],
  )
  return !!rowCount
}

export type CodeState = 'ok' | 'unknown' | 'used' | 'needs-email'

/** Can this e-mail use the code? Only looks, uses nothing up. */
export async function codeState(kod: string, email?: string): Promise<CodeState> {
  const { rows } = await db().query('SELECT used_count, used_email FROM popup_codes WHERE code = $1', [normalizeCode(kod)])
  if (!rows.length) return 'unknown'
  const { used_count, used_email } = rows[0]
  if (used_count === 0) return 'ok'
  if (used_count >= MAX_USES) return 'used'
  if (!email?.trim()) return 'needs-email'
  return used_email === cleanEmail(email) ? 'ok' : 'used'
}

// The Profis id of the shared code never changes, so Profis is asked once an hour at most.
let shared: { id: number; at: number } | null = null
export async function sharedDiscountParamId(): Promise<number> {
  if (shared && Date.now() - shared.at < 3_600_000) return shared.id
  const id = await lookupDiscountParamId(SHARED_PROFIS_CODE)
  if (id) shared = { id, at: Date.now() }
  return id
}

export type CodeUse = {
  /** 'slow' = the database didn't answer in time; the order goes on with the discount. */
  result: Promise<'ok' | 'used' | 'slow'>
  /** The order failed: give the code back. */
  release: () => Promise<void>
  /** The order went through: note which one. */
  finish: (orderId: number) => Promise<void>
}

/**
 * Takes one use of the code for an order. Never holds an order back for longer
 * than limitMs. release() and finish() are slow-safe: run them in after().
 */
export function startCodeUse(kod: string, email: string, limitMs = 500): CodeUse {
  const code = normalizeCode(kod)
  const mail = cleanEmail(email)
  const take = () =>
    db()
      .query(
        `UPDATE popup_codes
         SET used_count = used_count + 1, used_email = $2,
             first_used_at = COALESCE(first_used_at, now()), last_used_at = now()
         WHERE code = $1 AND (used_count = 0 OR (used_email = $2 AND used_count < $3))
         RETURNING used_count`,
        [code, mail, MAX_USES],
      )
      .then((r) => (r.rowCount ? ('ok' as const) : ('used' as const)))

  const taken = take().catch((e) => {
    console.error('[popup-codes] take failed:', e instanceof Error ? e.message : e)
    return 'error' as const
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<'slow'>((resolve) => { timer = setTimeout(() => resolve('slow'), limitMs) })
  const result = Promise.race([taken.then((r) => (r === 'error' ? ('slow' as const) : r)), limit]).finally(() => clearTimeout(timer))

  return {
    result,
    release: async () => {
      if ((await taken) !== 'ok') return
      await db().query(
        `UPDATE popup_codes
         SET used_count = GREATEST(used_count - 1, 0),
             used_email = CASE WHEN used_count <= 1 THEN NULL ELSE used_email END,
             first_used_at = CASE WHEN used_count <= 1 THEN NULL ELSE first_used_at END
         WHERE code = $1`,
        [code],
      )
    },
    finish: async (orderId) => {
      // the database was down during the order: note the use now
      if ((await taken) === 'error') await take()
      await db().query('UPDATE popup_codes SET order_ids = array_append(order_ids, $2::int) WHERE code = $1', [code, orderId])
    },
  }
}
