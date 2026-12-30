/** Creates the table for the pop-up's personal codes. Safe to run again.
 *  npx tsx --env-file=.env scripts/popup/create-table.ts */
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URI })
async function main() {
await pool.query(`
  CREATE TABLE IF NOT EXISTS popup_codes (
    code          varchar(16) PRIMARY KEY,
    email         varchar(254) NOT NULL UNIQUE,
    created_at    timestamptz NOT NULL DEFAULT now(),
    emailed_at    timestamptz,
    used_count    integer NOT NULL DEFAULT 0,
    used_email    varchar(254),
    first_used_at timestamptz,
    last_used_at  timestamptz,
    order_ids     integer[] NOT NULL DEFAULT '{}',
    preview       boolean NOT NULL DEFAULT false
  )`)
// how long the code works; the website sets it for new codes (lib/popup/codes.ts)
await pool.query(`ALTER TABLE popup_codes ADD COLUMN IF NOT EXISTS valid_until timestamptz NOT NULL DEFAULT now() + interval '8 days'`)
const { rows } = await pool.query('SELECT count(*)::int AS n FROM popup_codes')
console.log('popup_codes ready, rows:', rows[0].n)
await pool.end()
}
main().catch((e) => { console.error(e); process.exit(1) })
