/**
 * Imports the public Facebook recommendations that were not on the site yet
 * into "Recenzie letných táborov" (letne-tabory-reviews).
 *
 * Source: data/reviews-import/facebook-recenzie.json
 *  - "recommends" = 5 stars, "doesn't recommend" = 1 star (Facebook has no stars)
 *  - names of camps that no longer exist are cut out and marked with […]
 *  - the page shows these after all other written reviews ("Recenzia z Facebooku")
 *
 * Safe to run twice: a review that is already there (same externalId) is skipped.
 *
 * Usage:
 *   npx tsx scripts/import-facebook-reviews.ts                    # dry run, writes nothing
 *   npx tsx scripts/import-facebook-reviews.ts --write            # saves as "Čaká na schválenie" (hidden)
 *   npx tsx scripts/import-facebook-reviews.ts --approve-imported # makes the hidden imported ones visible
 *
 * Needs PAYLOAD_URL, PAYLOAD_ADMIN_EMAIL and PAYLOAD_ADMIN_PASSWORD in .env.
 */

import dotenv from 'dotenv'
import fs from 'fs'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env'), quiet: true } as any)

const PAYLOAD_URL = (process.env.PAYLOAD_URL ?? 'http://localhost:3000').replace(/\/$/, '')
const WRITE = process.argv.includes('--write')
const APPROVE_IMPORTED = process.argv.includes('--approve-imported')

type Row = { id: string; name: string; date: string; stars: number; role: string; camp: string; text: string | null }

async function main() {
  const rows: Row[] = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'data/reviews-import/facebook-recenzie.json'), 'utf8')
  )
  const campsRes = await fetch(`${PAYLOAD_URL}/api/camps?limit=100&depth=0`).then((r) => r.json())
  const campNames = new Map<string, string>(campsRes.docs.map((c: any) => [c.slug, c.name]))

  const docs = rows.map((r) => {
    const campName = campNames.get(r.camp)
    if (!campName) throw new Error(`Unknown camp slug: ${r.camp}`)
    return {
      externalId: `facebook:${r.id}`,
      reviewerName: r.name,
      reviewerType: r.role === 'dieta' ? 'tabornik' : 'rodic',
      campName,
      stars: r.stars,
      ...(r.text ? { reviewText: r.text } : {}),
      source: 'facebook',
      reviewDate: `${r.date}T12:00:00.000Z`,
      midList: false,
      status: 'pending',
    }
  })

  const perCamp = new Map<string, number>()
  for (const d of docs) perCamp.set(d.campName, (perCamp.get(d.campName) ?? 0) + 1)
  console.log(`${docs.length} Facebook reviews (${docs.filter((d) => d.reviewText).length} with text)`)
  for (const [camp, n] of [...perCamp].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${camp}`)
  if (!WRITE && !APPROVE_IMPORTED) {
    console.log('\nDry run: nothing was written. Add --write to import.')
    return
  }

  const login = await fetch(`${PAYLOAD_URL}/api/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.PAYLOAD_ADMIN_EMAIL, password: process.env.PAYLOAD_ADMIN_PASSWORD }),
  }).then((r) => r.json())
  if (!login.token) throw new Error('Payload login failed')
  const headers = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const api = `${PAYLOAD_URL}/api/letne-tabory-reviews`

  let created = 0
  let skipped = 0
  let approved = 0
  for (const d of docs) {
    const found = await fetch(`${api}?where[externalId][equals]=${encodeURIComponent(d.externalId)}&limit=1&depth=0`, { headers }).then((r) => r.json())
    const existing = found.docs?.[0]
    if (APPROVE_IMPORTED) {
      if (existing && existing.status === 'pending') {
        const res = await fetch(`${api}/${existing.id}`, { method: 'PATCH', headers, body: JSON.stringify({ status: 'approved' }) })
        if (!res.ok) throw new Error(`Approve failed for ${d.externalId}: ${await res.text()}`)
        approved++
      }
      continue
    }
    if (existing) {
      skipped++
      continue
    }
    const res = await fetch(api, { method: 'POST', headers, body: JSON.stringify(d) })
    if (!res.ok) throw new Error(`Create failed for ${d.externalId}: ${await res.text()}`)
    created++
  }
  if (APPROVE_IMPORTED) console.log(`\nMade visible: ${approved}`)
  else console.log(`\nCreated: ${created} (hidden), already there: ${skipped}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
