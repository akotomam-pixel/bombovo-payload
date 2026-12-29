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
import cards from '@/lib/tabory2027/cards.json'
import { POPUP_LOADER_JS } from '@/lib/popup/loader'

const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

export const dynamic = 'force-dynamic'

let trackingJs: string | undefined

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
  // PostHog: page view, clicks, scroll, videos, sections and the path to the prihláška
  const phKey = process.env.NEXT_PUBLIC_POSTHOG_KEY
  if (phKey) {
    trackingJs ??= await fs.readFile(path.join(process.cwd(), 'content/tabory-2027/_tracking.js'), 'utf8')
    const ph = JSON.stringify({ key: phKey, camp: camp.slug }).replace(/</g, '\\u003c')
    html = html.replace('</body>', () => `<script>window.__T27PH=${ph};</script><script>${trackingJs}</script></body>`)
  }
  // Príšerka pop-up: starts only after the page has fully loaded
  html = html.replace('</body>', () => `<script>addEventListener('load',function(){setTimeout(function(){${POPUP_LOADER_JS}},1)})</script></body>`)
  // description, address and share preview (Google, Facebook, WhatsApp) from the camp card
  const card = (cards as { slug: string; intro: string; image: string }[]).find((c) => c.slug === camp.slug)
  if (card && !html.includes('name="description"')) {
    const url = `https://www.bombovo.sk/letne-tabory/${camp.slug}`
    const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || camp.name
    const tags = [
      `<meta name="description" content="${esc(card.intro)}">`,
      `<link rel="canonical" href="${url}">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:url" content="${url}">`,
      `<meta property="og:title" content="${esc(title)}">`,
      `<meta property="og:description" content="${esc(card.intro)}">`,
      card.image ? `<meta property="og:image" content="https://www.bombovo.sk${card.image}">` : '',
    ].join('')
    html = html.replace(/(<\/title>)/, `$1${tags}`)
  }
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
