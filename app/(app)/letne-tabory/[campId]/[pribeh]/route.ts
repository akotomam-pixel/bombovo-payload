// FEST stories (canvas "Fest blog 1–3"), e.g. /letne-tabory/fest-animator-fest/pribeh-biba-a-lia.
// The HTML is made by scripts/tabory-2027/build-blog.ts.
import fs from 'node:fs/promises'
import path from 'node:path'

const STORIES: Record<string, string[]> = {
  'fest-animator-fest': ['pribeh-uzavrete-dievca', 'pribeh-biba-a-lia', 'pribeh-oholila-si-hlavu'],
}

let trackingJs: string | undefined

export async function GET(_req: Request, { params }: { params: Promise<{ campId: string; pribeh: string }> }) {
  const { campId, pribeh } = await params
  if (!STORIES[campId]?.includes(pribeh)) return new Response('Not found', { status: 404 })
  let html = await fs.readFile(path.join(process.cwd(), 'content/tabory-2027/blog', `${pribeh}.html`), 'utf8')
  // PostHog: page view, scroll, clicks (same script as the camp pages)
  const phKey = process.env.NEXT_PUBLIC_POSTHOG_KEY
  if (phKey) {
    trackingJs ??= await fs.readFile(path.join(process.cwd(), 'content/tabory-2027/_tracking.js'), 'utf8')
    const ph = JSON.stringify({ key: phKey, camp: `${campId}/${pribeh}` }).replace(/</g, '\\u003c')
    html = html.replace('</body>', () => `<script>window.__T27PH=${ph};</script><script>${trackingJs}</script></body>`)
  }
  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400' },
  })
}
