// Serves a hidden summer 2027 camp page. middleware.ts rewrites
// /letne-tabory/<slug> here only when the visitor has the 2027 password
// cookie; this handler checks the cookie again so the URL can't be opened
// directly. The page HTML is built by scripts/tabory-2027/build.ts; here we
// only add the live dates, prices and places left.
import fs from 'node:fs/promises'
import path from 'node:path'
import { cookies } from 'next/headers'
import { camp2027BySlug } from '@/lib/tabory2027/data'
import { T27_COOKIE, isT27Unlocked, t27Launched } from '@/lib/tabory2027/gate'
import { pageTerms } from '@/lib/tabory2027/counts'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const camp = camp2027BySlug(slug)
  const cookieStore = await cookies()
  if (!camp || !(await isT27Unlocked(cookieStore.get(T27_COOKIE)?.value))) {
    return new Response('Not found', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } })
  }

  const file = path.join(process.cwd(), 'content/tabory-2027', `${camp.slug}.html`)
  let html = await fs.readFile(file, 'utf8')
  const terms = await pageTerms(camp)
  const data = JSON.stringify({ terms }).replace(/</g, '\\u003c')
  html = html.replace('<!--T27-DATA-->', `<script>window.__T27=${data};</script>`)
  // after the public launch Google may index the camp pages
  const live = t27Launched()
  if (live) html = html.replace('<meta name="robots" content="noindex, nofollow">', '')

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      ...(live ? {} : { 'X-Robots-Tag': 'noindex, nofollow' }),
    },
  })
}
