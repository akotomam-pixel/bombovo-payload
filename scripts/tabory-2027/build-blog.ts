// Exports the 3 FEST stories ("Fest blog 1–3" on the canvas) as static pages:
//   content/tabory-2027/blog/<slug>.html  →  /letne-tabory/fest-animator-fest/<slug>
// served by app/(app)/letne-tabory/[campId]/[pribeh]/route.ts.
// The canvas pages have no interactivity, so the rendered HTML is enough
// (no page engine on the web). Run: npx tsx scripts/tabory-2027/build-blog.ts
import fs from 'node:fs'
import crypto from 'node:crypto'
import path from 'node:path'
import http from 'node:http'
import os from 'node:os'
import sharp from 'sharp'
import puppeteer from 'puppeteer'

const ROOT = process.cwd()
const CANVAS = process.argv[2] || path.join(os.homedir(), 'Desktop/bombovo/Canvas/project')
const PUB = path.join(ROOT, 'public/tabory-2027')
const OUT = path.join(ROOT, 'content/tabory-2027/blog')
const BASE = '/tabory-2027'
const FEST = '/letne-tabory/fest-animator-fest'

// canvas file → web address (also used by build.ts for the FEST story cards)
export const FEST_BLOGS: { file: string; slug: string }[] = [
  { file: 'BlogRay', slug: 'pribeh-uzavrete-dievca' },
  { file: 'BlogLiaBiba', slug: 'pribeh-biba-a-lia' },
  { file: 'BlogOholila', slug: 'pribeh-oholila-si-hlavu' },
]

const hashOf = (file: string) => crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 10)

function startServer(dir: string): Promise<{ url: string; close: () => void }> {
  const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.jpg': 'image/jpeg' }
  const srv = http.createServer((req, res) => {
    const p = path.join(dir, decodeURIComponent((req.url || '/').split('?')[0]))
    if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' })
    fs.createReadStream(p).pipe(res)
  })
  return new Promise((r) => srv.listen(0, () => r({ url: `http://127.0.0.1:${(srv.address() as any).port}`, close: () => srv.close() })))
}

const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

async function main() {
  const chrome = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/tabory-2027/site-chrome.json'), 'utf8'))
  fs.mkdirSync(OUT, { recursive: true })
  fs.copyFileSync(path.join(CANVAS, 'support.js'), path.join(PUB, 'support.js'))
  const tmp = path.join(PUB, '_blog')
  fs.mkdirSync(tmp, { recursive: true })
  const server = await startServer(path.join(ROOT, 'public'))
  const browser = await puppeteer.launch({ headless: true, executablePath: fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined })
  const poppins = [400, 500, 600, 700, 800].map((w) => `@font-face{font-family:'Poppins';font-style:normal;font-weight:${w};font-display:swap;src:url(${BASE}/fonts/poppins-${w}.woff2) format('woff2')}`).join('')
  try {
    for (const b of FEST_BLOGS) {
      let s = fs.readFileSync(path.join(CANVAS, b.file + '.dc.html'), 'utf8')
      // canvas menu goes; the real website menu is put around the page
      s = s.replace(/\s*<!-- NAV[^>]*-->\s*<header[\s\S]*?<\/header>/, '')
      // links between canvas pages → website addresses
      s = s.replace(/href="VersionO\.dc\.html(#[^"]*)?"/g, (_m, h) => `href="${FEST}${h || ''}"`)
      for (const o of FEST_BLOGS) s = s.split(`href="${o.file}.dc.html"`).join(`href="${FEST}/${o.slug}"`)
      // fonts: self-hosted
      s = s.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]+">/, `<style>${poppins}</style>`).replace('<link rel="preconnect" href="https://fonts.googleapis.com">', '')
      s = s.replace(/@font-face\{font-family:'Comic Neue';src:url\('[^']+\.ttf'\) format\('truetype'\);font-weight:700;font-display:swap\}/, `@font-face{font-family:'Comic Neue';font-weight:700;font-display:swap;src:url(${BASE}/fonts/comicneue-700.woff2) format('woff2')}`)
      // photos → WebP (max 1400 px) under /tabory-2027/img
      for (const m of new Set([...s.matchAll(/\bimg\/([A-Za-z0-9._-]+\.(?:jpe?g|png))/gi)].map((x) => x[1]))) {
        const src = path.join(CANVAS, 'img', m)
        const name = `${m.replace(/\.[a-z]+$/i, '')}-${hashOf(src)}.webp`
        const dest = path.join(PUB, 'img', name)
        if (!fs.existsSync(dest)) await sharp(src).rotate().resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toFile(dest)
        s = s.split(`img/${m}`).join(`${BASE}/img/${name}`)
      }
      s = s.replace('<script src="./support.js"></script>', `<script>window.__resources=window.__resources||{};</script><script src="${BASE}/support.js"></script>`)
      fs.writeFileSync(path.join(tmp, b.slug + '.html'), s)

      const page = await browser.newPage()
      await page.setViewport({ width: 1440, height: 900 })
      await page.goto(`${server.url}${BASE}/_blog/${b.slug}.html`, { waitUntil: 'networkidle0', timeout: 60000 })
      await page.waitForSelector('#dc-root', { timeout: 20000 })
      await new Promise((r) => setTimeout(r, 600))
      const snap = await page.evaluate(() => {
        const root = document.getElementById('dc-root')!
        const styles = [...document.head.querySelectorAll('style')].map((st) => st.outerHTML).join('\n')
        const h1 = root.querySelector('h1')
        const p = [...root.querySelectorAll('p')].find((x) => (x.textContent || '').trim().length > 60)
        return { body: root.innerHTML, styles, title: (h1?.textContent || document.title).replace(/\s+/g, ' ').trim(), desc: (p?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160) }
      })
      await page.close()
      const body = snap.body.replace(/<img(?![^>]*\bloading=)/g, '<img loading="lazy" decoding="async"')
      const url = `https://www.bombovo.sk${FEST}/${b.slug}`
      const html = `<!doctype html>
<html lang="sk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(snap.title)} | Bombovo</title>
<meta name="description" content="${esc(snap.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:url" content="${url}"><meta property="og:title" content="${esc(snap.title)}"><meta property="og:description" content="${esc(snap.desc)}">
${chrome.icons || ''}
<link rel="stylesheet" href="${chrome.css}">
${snap.styles}
</head>
<body>
<div class="bbh ${chrome.classes}" id="bbh-top">${chrome.top}${chrome.header}${chrome.mobileHeader}${chrome.mobileMenu}</div>
<div id="t27-pre">${body}</div>
<div class="bbh ${chrome.classes}" id="bbh-foot">${chrome.footer}</div>
<script>(function(){var w=document.getElementById('bbh-top');var o=w.querySelector('[aria-label="Open menu"]');function shut(){w.classList.remove('bbh-open');document.body.style.overflow='';}if(o)o.addEventListener('click',function(){w.classList.add('bbh-open');document.body.style.overflow='hidden';});var m=w.querySelector('[data-bbh-menu]');if(m)m.addEventListener('click',function(e){if(e.target.closest('[data-bbh-close]')||e.target.closest('a'))shut();});var p=w.querySelector('[data-bbh-pre] > button');if(p)p.addEventListener('click',function(){location.href='/skoly-v-prirode';});})();</script>
</body>
</html>
`
      fs.writeFileSync(path.join(OUT, b.slug + '.html'), html)
      console.log(`✓ ${b.slug}  ${(html.length / 1024).toFixed(0)} KB  "${snap.title}"`)
    }
  } finally {
    await browser.close()
    server.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

if (process.argv[1] && process.argv[1].includes('build-blog')) main().catch((e) => { console.error(e); process.exit(1) })
