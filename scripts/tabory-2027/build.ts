/**
 * Exports the summer 2027 camp pages from the local canvas into the website.
 *
 *   npx tsx scripts/tabory-2027/build.ts [canvasProjectDir]
 *
 * Default canvas folder: ~/Desktop/bombovo/Canvas/project. Run it again after
 * any canvas change, then commit content/tabory-2027 and public/tabory-2027.
 *
 * For each camp in lib/tabory2027/data.ts it:
 *  1. rewires the page's dates to the live Profis dates/prices/places
 *     (window.__T27, filled in per request by app/t27/[slug]/route.ts),
 *     points "Rezervovať" at /prihlaska/<id_Termin>, sets the 450 € old price;
 *  2. converts every photo to WebP (max 1600 px) under public/tabory-2027/img;
 *  3. self-hosts the fonts and the page runtime (support.js);
 *  4. renders the page once in headless Chrome and stores the finished HTML,
 *     so text and layout show before any JavaScript runs.
 */
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import path from 'node:path'
import http from 'node:http'
import os from 'node:os'
import sharp from 'sharp'
import puppeteer from 'puppeteer'
import { CAMPS_2027 } from '../../lib/tabory2027/data'
import { FEST_BLOGS } from './build-blog'

const ROOT = process.cwd()
const CANVAS = process.argv[2] || path.join(os.homedir(), 'Desktop/bombovo/Canvas/project')
const PUB = path.join(ROOT, 'public/tabory-2027')
const OUT = path.join(ROOT, 'content/tabory-2027')
const BASE = '/tabory-2027'
fs.mkdirSync(path.join(PUB, 'img'), { recursive: true })
fs.mkdirSync(path.join(PUB, 'fonts'), { recursive: true })
fs.mkdirSync(OUT, { recursive: true })

function must(s: string, find: string | RegExp, repl: string, what: string, file: string): string {
  const n = typeof find === 'string' ? s.split(find).length - 1 : (s.match(new RegExp(find.source, find.flags.includes('g') ? find.flags : find.flags + 'g')) || []).length
  if (n < 1) throw new Error(`${file}: could not find ${what}`)
  return typeof find === 'string' ? s.split(find).join(repl) : s.replace(find, repl)
}

// ── 1. images ──────────────────────────────────────────────────────────────
const imgMap = new Map<string, string>() // "img/x.jpg" -> "/tabory-2027/img/x.webp"
const responsive = new Set<string>() // photos that also have a -700.webp phone size
// Every published file name carries a hash of the photo's content, so a
// replaced photo always gets a new address (no stale copy in any cache) and
// the files can be cached for a year.
const written = new Set<string>() // files this run produced; everything else in img/ is old
const hashOf = (file: string) => crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 10)
async function convertImages(names: Set<string>) {
  for (const name of names) {
    const src = path.join(CANVAS, 'img', name)
    if (!fs.existsSync(src)) continue
    const ext = path.extname(name).toLowerCase()
    const h = hashOf(src)
    if (['.jpg', '.jpeg', '.png'].includes(ext)) {
      const outName = name.replace(/\.(jpe?g|png)$/i, `-${h}.webp`)
      const dest = path.join(PUB, 'img', outName)
      const small = dest.replace(/\.webp$/, '-700.webp')
      const mid = dest.replace(/\.webp$/, '-850.webp')
      for (const f of [dest, small, mid, dest.replace(/\.webp$/, '-thumb.webp')]) written.add(path.basename(f))
      if (!fs.existsSync(mid)) {
        await sharp(src).rotate().resize({ width: 850, height: 1400, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 52, effort: 6 }).toFile(mid)
        // desktop size (max 1400 px) and phone size (700 px wide)
        await sharp(src).rotate().resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 66, effort: 5 }).toFile(dest)
        await sharp(src).rotate().resize({ width: 700, height: 1400, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 62, effort: 5 }).toFile(small)
      }
      const thumb = dest.replace(/\.webp$/, '-thumb.webp')
      if (!fs.existsSync(thumb)) {
        await sharp(src).rotate().resize({ width: 240, height: 240, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 55, effort: 5 }).toFile(thumb)
      }
      imgMap.set(name, outName)
      responsive.add(outName)
    } else if (ext === '.mp4') {
      // Videos: re-encoded for the web (max 720 px wide, ~1.6 Mbit/s, sound kept,
      // "faststart" so playback begins while it downloads). Done once per source
      // file (the hash is in the name); if the result isn't smaller, the original is used.
      const outName = name.replace(/\.mp4$/i, `-${h}.mp4`)
      const dest = path.join(PUB, 'img', outName)
      if (!fs.existsSync(dest)) {
        const tmpOut = dest + '.tmp.mp4'
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', "scale='min(720,iw)':-2", '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-maxrate', '1600k', '-bufsize', '3200k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', tmpOut])
        if (fs.statSync(tmpOut).size < fs.statSync(src).size) fs.renameSync(tmpOut, dest)
        else { fs.rmSync(tmpOut); fs.copyFileSync(src, dest) }
        console.log(`video ${name}: ${(fs.statSync(src).size / 1048576).toFixed(1)} MB -> ${(fs.statSync(dest).size / 1048576).toFixed(1)} MB`)
      }
      written.add(outName)
      imgMap.set(name, outName)
    } else {
      const outName = name.replace(/(\.[a-z0-9]+)$/i, `-${h}$1`)
      fs.copyFileSync(src, path.join(PUB, 'img', outName))
      written.add(outName)
      imgMap.set(name, outName)
    }
  }
  // remove photos from earlier exports that no page uses any more
  for (const f of fs.readdirSync(path.join(PUB, 'img'))) if (!written.has(f)) fs.rmSync(path.join(PUB, 'img', f))
}

// ── 2. fonts (Google Fonts → self-hosted) ────────────────────────────────────
async function selfHostFonts(cssUrl: string): Promise<string> {
  const res = await fetch(cssUrl.replace(/&amp;/g, '&'), {
    headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36' },
  })
  let css = await res.text()
  // keep only latin + latin-ext subsets (Slovak)
  css = css.replace(/\/\* (?!latin(-ext)? \*\/)[a-z-]+ \*\/\s*@font-face\s*\{[^}]*\}/g, '')
  const urls = [...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g) || [])]
  for (const u of urls) {
    const fname = u.split('/').slice(-2).join('-')
    const dest = path.join(PUB, 'fonts', fname)
    if (!fs.existsSync(dest)) fs.writeFileSync(dest, Buffer.from(await (await fetch(u)).arrayBuffer()))
    css = css.split(u).join(`${BASE}/fonts/${fname}`)
  }
  return css
}

// ── 3. page source transforms ────────────────────────────────────────────────
const NAV: Record<string, string> = {
  'Tábory': '/letne-tabory', 'Pre školy': '/skoly-v-prirode', 'Naša misia': '/nasa-misia',
  'Recenzie': '/recenzie', 'Kontaktujte nás': '/kontakt',
}

function transform(src: string, file: string): string {
  let s = src
  // live dates instead of the canvas sample dates
  s = must(s, /const raw = \[[\s\S]*?\n\s*\];/, 'const raw = (window.__T27 && window.__T27.terms) || [];', 'const raw', file)
  // crossed-out price: per date (450 €, 500 € when the price is above that)
  if (s.includes('const OLD = 400;')) s = s.replace('const OLD = 400;', 'const OLD = 450;')
  s = s.replace(/oldPrice: (t|current)\.days === 9 \? 490 : 400/g, (_m, v) => `oldPrice: ${v}.old`)
  s = s.replace(/oldPrice: OLD, hasOld: OLD > 0/g, 'oldPrice: (t.old || OLD), hasOld: true')
  s = s.replace(/oldPrice: OLD,\n(\s*)hasOld: OLD > 0,/g, 'oldPrice: (current.old || OLD),\n$1hasOld: true,')
  // status wording: not bookable yet, and the last 3 places
  s = must(s, "if (sold) return { text: 'Vypredané', color: '#DF2935', dot: '' };",
    "if (sold) return { text: 'Vypredané', color: '#DF2935', dot: '' };\n      if (t.soon) return { text: 'Čoskoro', color: '#6B7280', dot: '' };\n      if (t.seats != null && t.seats <= 3) return { text: t.seats === 1 ? 'Posledné miesto' : 'Posledné ' + t.seats + ' miesta', color: '#DF2935', dot: '#DF2935' };",
    'seatInfo', file)
  // "Rezervovať" in the dates popup opens the sign-up form
  // (pages with goReserve, e.g. Bombovo Land with its place window, open the prihláška themselves)
  if (!s.includes('const goReserve')) s = must(s, 'pick: () => this.setState({ picked: t.id, termsOpen: false })',
    'pick: () => { if (t.href) { window.location.href = t.href; } else { this.setState({ picked: t.id, termsOpen: false }); } }', 'popup pick', file)
  s = s.replace("btnText: sold ? 'Čakacia listina' : 'Rezervovať'", "btnText: sold ? 'Čakacia listina' : (t.soon ? 'Čoskoro' : 'Rezervovať')")
  // the big "Rezervovať miesto" button opens the sign-up form for the chosen date
  s = must(s, 'selectedOpen: !currentSold,', "selectedOpen: !currentSold,\n      reserveHref: current.href || '#terminy',", 'selectedOpen', file)
  const open = s.indexOf('<sc-if value="{{selectedOpen}}"')
  if (open < 0) throw new Error(`${file}: no selectedOpen block`)
  const k = s.indexOf('href="#terminy"', open)
  if (k < 0) throw new Error(`${file}: no reserve link`)
  s = s.slice(0, k) + 'href="{{reserveHref}}"' + s.slice(k + 'href="#terminy"'.length)
  // hero + phone price bar: lowest Profis price instead of the canvas sample price
  s = must(s, /(<span style="font-size: 46px; font-weight: 800; line-height: 1; letter-spacing: -1px;">)\d+ €(<\/span>)/, '$1{{fromPrice}} €$2', 'hero price', file)
  s = must(s, /(<span class="mbar-top">[\s\S]*?<b>)\d+ €(<\/b>)/, '$1{{fromPrice}} €$2', 'phone bar price', file)
  s = s.replace(/(<span class="mbar-top"><s>)400 €(<\/s>)/, '$1{{fromOld}} €$2')
  s = s.replace(/(text-decoration-thickness: 3px;">)400 €(<\/s>)/, '$1{{fromOld}} €$2')
  s = must(s, 'reserveHref: current.href || ', "fromPrice: (() => { const n = raw.map((x) => x.price).filter((x) => typeof x === 'number'); return n.length ? Math.min(...n) : '–'; })(),\n      fromOld: (() => { const p = raw.filter((x) => typeof x.price === 'number'); if (!p.length) return 450; const m = p.reduce((a, b) => (a.price <= b.price ? a : b)); return m.old || 450; })(),\n      reserveHref: current.href || ", 'fromPrice', file)

  // the price box sticks below the website menu (which also sticks to the top)
  s = must(s, 'position: sticky; top: 24px', 'position: sticky; top: calc(var(--bbh-h, 0px) + 24px)', 'sticky price box', file)
  // the canvas menu goes; the real website menu is added around the page
  s = must(s, /\s*<!-- NAV -->\s*<header[\s\S]*?<\/header>/, '', 'canvas menu', file)
  // FEST story cards (canvas links to Blog*.dc.html) → the exported stories (build-blog.ts)
  for (const b of FEST_BLOGS) s = s.split(`href="${b.file}.dc.html"`).join(`href="/letne-tabory/fest-animator-fest/${b.slug}"`).split(`href: '${b.file}.dc.html'`).join(`href: '/letne-tabory/fest-animator-fest/${b.slug}'`)
  // top menu → real website links
  for (const [label, href] of Object.entries(NAV)) {
    s = s.replace(new RegExp(`<a href="#top"([^>]*)>${label}</a>`), `<a href="${href}"$1>${label}</a>`)
  }
  s = s.replace(/<a href="#top"([^>]*)>bombovo</, '<a href="/"$1>bombovo<')
  // the canvas photo viewer → the website's LightGallery (same settings as the other camp pages)
  const lbm = s.match(/lbSrc: 'img\/' \+ (photos|PHOTOS|\[[^\]]*\])\[(?:lb|Math\.max\(0, this\.state\.lb\))(?: % (?:photos|PHOTOS)\.length)?\]/)
  if (!lbm) throw new Error(`${file}: no photo viewer list`)
  s = must(s, 'lbOpen: this.state.lb >= 0,', `lbOpen: (this.state.lb >= 0 && window.__t27lg) ? window.__t27lg(this, (${lbm[1]})) : this.state.lb >= 0,`, 'photo viewer', file)
  // per-photo CSS like img[src$="x.jpg"] → the published file is x-<hash>.webp
  s = s.replace(/\[src\$="([A-Za-z0-9_-]+)\.(?:jpe?g|png)"\]/g, '[src*="/$1-"]')
  // images → WebP under /tabory-2027/img, lazy-loaded
  s = s.replace(/\bimg\/([A-Za-z0-9._-]+\.(?:jpe?g|png|svg|webp|gif|ttf|woff2?|mp4|webm|mov))/g, (m, n) => (imgMap.has(n) ? `${BASE}/img/${imgMap.get(n)}` : m))
  for (const [n, w] of imgMap) if (n !== w) s = s.split(`'${n}'`).join(`'${w}'`).split(`"${n}"`).join(`"${w}"`)
  // any other relative img/ address (built from data, e.g. src="img/{{x}}" or 'img/' + name)
  s = s.replace(/(["'(\s=])img\//g, `$1${BASE}/img/`)
  s = s.replace(/<img(?![^>]*\bloading=)/g, '<img loading="lazy" decoding="async"')
  // self-playing clips: nothing downloads until the clip is near the screen (page script starts them)
  s = s.replace(/<video([^>]*?)\sautoplay\b([^>]*)>/g, (_m, a, b) => `<video${(a + b).replace(/\spreload="[^"]*"/, '')} preload="none" data-t27-auto>`)
  // phones get the 700 px photo
  s = s.replace(/(<img\b[^>]*?\bsrc=")(\/tabory-2027\/img\/([A-Za-z0-9._-]+)\.webp)"/g, (m, pre, url, base) =>
    responsive.has(base + '.webp') && !m.includes('srcset=')
      ? `${pre}${url}" srcset="${BASE}/img/${base}-700.webp 700w, ${BASE}/img/${base}-850.webp 850w, ${url} 1400w" sizes="(max-width: 700px) 280px, 50vw"`
      : m)
  return s
}

// ── 4. headless render ───────────────────────────────────────────────────────
function startServer(dir: string): Promise<{ url: string; close: () => void }> {
  const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.jpg': 'image/jpeg' }
  const srv = http.createServer((req, res) => {
    const p = path.join(dir, decodeURIComponent((req.url || '/').split('?')[0]))
    if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' })
    fs.createReadStream(p).pipe(res)
  })
  return new Promise((r) => srv.listen(0, () => r({ url: `http://127.0.0.1:${(srv.address() as any).port}`, close: () => srv.close() })))
}

const chrome = JSON.parse(fs.readFileSync(path.join(OUT, 'site-chrome.json'), 'utf8')) as { icons?: string; css: string; classes: string; top: string; header: string; mobileHeader: string; mobileMenu: string; footer: string }

async function main() {
  fs.copyFileSync(path.join(CANVAS, 'support.js'), path.join(PUB, 'support.js'))
  const LG = path.join(ROOT, 'node_modules/lightgallery')
  for (const d of ['css', 'fonts', 'images', 'js']) fs.mkdirSync(path.join(PUB, 'lg', d), { recursive: true })
  for (const f of ['lightgallery.css', 'lg-zoom.css', 'lg-thumbnail.css']) fs.copyFileSync(path.join(LG, 'css', f), path.join(PUB, 'lg/css', f))
  for (const f of fs.readdirSync(path.join(LG, 'fonts'))) fs.copyFileSync(path.join(LG, 'fonts', f), path.join(PUB, 'lg/fonts', f))
  fs.copyFileSync(path.join(LG, 'images/loading.gif'), path.join(PUB, 'lg/images/loading.gif'))
  fs.copyFileSync(path.join(LG, 'lightgallery.min.js'), path.join(PUB, 'lg/js/lightgallery.min.js'))
  fs.copyFileSync(path.join(LG, 'plugins/thumbnail/lg-thumbnail.min.js'), path.join(PUB, 'lg/js/lg-thumbnail.min.js'))
  fs.copyFileSync(path.join(LG, 'plugins/zoom/lg-zoom.min.js'), path.join(PUB, 'lg/js/lg-zoom.min.js'))
  const pages = CAMPS_2027.map((c) => ({ camp: c, src: fs.readFileSync(path.join(CANVAS, c.file + '.dc.html'), 'utf8') }))
  const names = new Set<string>()
  for (const p of pages) for (const m of p.src.matchAll(/\bimg\/([A-Za-z0-9._-]+\.[a-z0-9]+)/gi)) names.add(m[1])
  // file names that appear in JS arrays without the img/ prefix
  for (const p of pages) for (const f of fs.readdirSync(path.join(CANVAS, 'img'))) if (p.src.includes(`'${f}'`) || p.src.includes(`"${f}"`)) names.add(f)
  await convertImages(names)
  console.log(`images: ${imgMap.size}`)

  const fontCss: Record<string, string> = {}
  const cards: { slug: string; intro: string; image: string; image2: string }[] = []
  const tmp = path.join(PUB, '_build')
  fs.mkdirSync(tmp, { recursive: true })
  const server = await startServer(path.join(ROOT, 'public'))
  const browser = await puppeteer.launch({ headless: true, executablePath: process.env.CHROME_PATH || (fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined) })
  try {
    for (const { camp, src } of pages) {
      let s = transform(src, camp.file)
      // fonts
      const fontLink = s.match(/<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)">/)
      if (fontLink) {
        // Poppins: one file per weight (latin + Slovak letters merged, made with
        // pyftsubset from Google's TTFs, see public/tabory-2027/fonts/README.md).
        // Only the handwriting font still comes from Google's own files.
        fontCss.hand ??= await selfHostFonts('https://fonts.googleapis.com/css2?family=The+Girl+Next+Door&display=swap')
        const poppins = [400, 500, 600, 700, 800].map((w) => `@font-face{font-family:'Poppins';font-style:normal;font-weight:${w};font-display:swap;src:url(${BASE}/fonts/poppins-${w}.woff2) format('woff2')}`).join('')
        s = s.replace(fontLink[0], `<style>${poppins}${fontCss.hand}</style>`).replace('<link rel="preconnect" href="https://fonts.googleapis.com">', '')
      }
      // Comic Neue: Google's woff2 (latin + latin-ext) instead of the 31 KB ttf
      const comic = s.match(/@font-face\{font-family:'Comic Neue';src:url\('[^']+\.ttf'\) format\('truetype'\);font-weight:700;font-display:swap\}/)
      if (comic) {
        s = s.replace(comic[0], `@font-face{font-family:'Comic Neue';font-weight:700;font-display:swap;src:url(${BASE}/fonts/comicneue-700.woff2) format('woff2')}`)
      }
      // sample data for the snapshot (every date open, no sign-ups yet)
      const sample = camp.terms.map((t, i) => ({ id: i + 1, label: [t.od, t.do].map((d) => d.split('.').slice(0, 2).map((n) => parseInt(n, 10) + '.').join(' ')).join(' – '), days: t.days, price: t.price ?? '–', old: t.days === 9 ? 500 : camp.oldPrice, sold: false, soon: !t.ready, seats: t.limit, fresh: true, href: null }))
      const runtime = `<script>window.__resources=window.__resources||{};window.__T27=window.__T27||${JSON.stringify({ terms: sample })};</script>\n<script src="${BASE}/support.js"></script>`
      s = s.replace('<script src="./support.js"></script>', '<!--T27-HEAD-->')
      fs.writeFileSync(path.join(tmp, camp.slug + '.html'), s.replace('<!--T27-HEAD-->', runtime))

      const page = await browser.newPage()
      await page.setViewport({ width: 1440, height: 900 })
      await page.goto(`${server.url}${BASE}/_build/${camp.slug}.html`, { waitUntil: 'networkidle0', timeout: 60000 })
      await page.waitForSelector('#dc-root', { timeout: 20000 })
      await new Promise((r) => setTimeout(r, 800))
      const snap = await page.evaluate(() => {
        const root = document.getElementById('dc-root')!
        const styles = [...document.head.querySelectorAll('style')].map((st) => st.outerHTML).join('\n')
        const firstImg = (root.querySelector('img') as HTMLImageElement | null)?.getAttribute('src') || ''
        const h1 = root.querySelector('h1')
        const intro = h1 ? ([...root.querySelectorAll('p')].find((p) => (h1.compareDocumentPosition(p) & 4) && (p.textContent || '').trim().length > 60)?.textContent || '').replace(/\s+/g, ' ').trim() : ''
        return { body: root.innerHTML, styles, firstImg, intro }
      })
      const visible = async () => page.evaluate(() => {
        window.scrollTo(0, 0)
        const vw = innerWidth, vh = innerHeight
        const out: { src: string; area: number }[] = []
        document.querySelectorAll('#dc-root img').forEach((el) => {
          const r = el.getBoundingClientRect()
          const w = Math.min(r.right, vw) - Math.max(r.left, 0), h = Math.min(r.bottom, vh) - Math.max(r.top, 0)
          if (w > 40 && h > 40) out.push({ src: el.getAttribute('src') || '', area: w * h })
        })
        return out.sort((a, b) => b.area - a.area)
      })
      const desk = await visible()
      await page.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 })
      await new Promise((r) => setTimeout(r, 600))
      const phone = await visible()
      await page.close()
      const eager = new Set([phone[0]?.src, desk[0]?.src].filter(Boolean) as string[])
      const lcp = phone[0]?.src || desk[0]?.src || ''
      const eagerize = (h: string) => h.replace(/<img\b[^>]*>/g, (tag) => {
        const src = (tag.match(/\bsrc="([^"]+)"/) || [])[1]
        if (!src || !eager.has(src)) return tag
        let t = tag.replace(' loading="lazy"', ' loading="eager"')
        if (src === lcp && !t.includes('fetchpriority')) t = t.replace('<img', '<img fetchpriority="high"')
        return t
      })
      // Lazy images: the page engine sets src before loading="lazy", so the browser
      // would fetch every photo at once (hidden phone slides too). Lazy images carry
      // their address in data-lsrc instead; the page script sets src when they come near the screen.
      const deferize = (h: string) => h.replace(/<img\b[^>]*>/g, (tag) => (/\bloading="lazy"/.test(tag) ? tag.replace(/\ssrc=/, ' data-lsrc=').replace(/\ssrcset=/, ' data-lsrcset=') : tag))
      snap.body = deferize(eagerize(snap.body))
      s = deferize(eagerize(s))
      const lcpBase = (lcp.match(/\/img\/([A-Za-z0-9._-]+)\.webp$/) || [])[1]
      snap.firstImg = lcp
      const cardImage = lcpBase && responsive.has(lcpBase + '.webp') ? `${BASE}/img/${lcpBase}-850.webp` : lcp
      // second photo for the camp-list card (shown on hover): gallery photo 2 (or 3 if 2 is the card photo)
      const galPhoto = (n: number) => { const m = snap.body.match(new RegExp('aria-label="Otvoriť fotku ' + n + '">\\s*<img[^>]*?(?:data-lsrc|src)="' + BASE + '/img/([A-Za-z0-9._-]+)\\.webp"')); return m && responsive.has(m[1] + '.webp') ? `${BASE}/img/${m[1]}-850.webp` : '' }
      let image2 = galPhoto(2)
      if (image2 === cardImage) image2 = galPhoto(3)
      cards.push({ slug: camp.slug, intro: snap.intro, image: cardImage, image2 })
      ;(snap as any).preload = lcp
        ? (lcpBase && responsive.has(lcpBase + '.webp')
          ? `<link rel="preload" as="image" href="${lcp}" imagesrcset="${BASE}/img/${lcpBase}-700.webp 700w, ${BASE}/img/${lcpBase}-850.webp 850w, ${lcp} 1400w" imagesizes="(max-width: 700px) 280px, 50vw" fetchpriority="high">`
          : `<link rel="preload" as="image" href="${lcp}" fetchpriority="high">`)
        : ''

      const title = `${camp.name} – letný tábor 2027 | Bombovo`
      const xdc = s.slice(s.indexOf('<x-dc>'), s.indexOf('</x-dc>') + '</x-dc>'.length)
      const logic = s.slice(s.indexOf('<script type="text/x-dc"'), s.indexOf('</script>', s.indexOf('<script type="text/x-dc"')) + '</script>'.length)
      fs.mkdirSync(path.join(PUB, 'tpl'), { recursive: true })
      const tplBody = xdc + '\n' + logic
      const tplName = `${camp.slug}-${crypto.createHash('sha1').update(tplBody).digest('hex').slice(0, 10)}.html`
      for (const old of fs.readdirSync(path.join(PUB, 'tpl'))) if (old.startsWith(camp.slug + '-') && old !== tplName) fs.rmSync(path.join(PUB, 'tpl', old))
      fs.writeFileSync(path.join(PUB, 'tpl', tplName), tplBody)
      const html = `<!doctype html>
<html lang="sk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title}</title>
${(snap as any).preload}
${chrome.icons || ''}
<link rel="stylesheet" href="${chrome.css}">
<style>x-dc{display:none!important}</style>
${snap.styles}
</head>
<body>
<div class="bbh ${chrome.classes}" id="bbh-top">${chrome.top}${chrome.header}${chrome.mobileHeader}${chrome.mobileMenu}</div>
<div id="t27-pre">${snap.body}</div>
<script>(function(){var pre=document.getElementById('t27-pre');new MutationObserver(function(m,o){var r=document.getElementById('dc-root');if(r&&r.childNodes.length){if(pre)pre.remove();o.disconnect();}}).observe(document.body,{childList:true,subtree:true});})();</script>
<div class="bbh ${chrome.classes}" id="bbh-foot">${chrome.footer}</div>
<script>(function(){var w=document.getElementById('bbh-top');function setH(){var h=0;w.querySelectorAll('header').forEach(function(x){if(getComputedStyle(x).display!=='none')h=x.offsetHeight;});document.documentElement.style.setProperty('--bbh-h',h+'px');}setH();addEventListener('resize',setH);addEventListener('load',setH);var o=w.querySelector('[aria-label="Open menu"]');function shut(){w.classList.remove('bbh-open');document.body.style.overflow='';}if(o)o.addEventListener('click',function(){w.classList.add('bbh-open');document.body.style.overflow='hidden';});var m=w.querySelector('[data-bbh-menu]');if(m)m.addEventListener('click',function(e){if(e.target.closest('[data-bbh-close]')||e.target.closest('a'))shut();});var p=w.querySelector('[data-bbh-pre] > button');if(p)p.addEventListener('click',function(){location.href='/skoly-v-prirode';});})();</script>
<script>window.__t27resp=${JSON.stringify([...responsive].filter((n) => s.includes(n)))};
(function(){var P='${BASE}/lg/',ld;function load(){if(ld)return ld;['lightgallery.css','lg-zoom.css','lg-thumbnail.css'].forEach(function(c){var l=document.createElement('link');l.rel='stylesheet';l.href=P+'css/'+c;document.head.appendChild(l);});ld=['lightgallery.min.js','lg-thumbnail.min.js','lg-zoom.min.js'].reduce(function(pr,f){return pr.then(function(){return new Promise(function(ok,no){var x=document.createElement('script');x.src=P+'js/'+f;x.onload=ok;x.onerror=no;document.head.appendChild(x);});});},Promise.resolve());return ld;}
window.__t27lg=function(c,list){var i=c.state.lb;setTimeout(function(){c.setState({lb:-1});},0);var R=window.__t27resp||[];var items=list.map(function(n){var src='${BASE}/img/'+n;var b=n.replace(/\.webp$/,'');return R.indexOf(n)>=0?{src:src,srcset:'${BASE}/img/'+b+'-850.webp 850w, '+src+' 1400w',sizes:'100vw',thumb:'${BASE}/img/'+b+'-thumb.webp'}:{src:src,thumb:src};});load().then(function(){var el=document.createElement('div');document.body.appendChild(el);var g=window.lightGallery(el,{plugins:[window.lgThumbnail,window.lgZoom],dynamic:true,dynamicEl:items,speed:500,download:false,swipeToClose:false,closeOnTap:false,mobileSettings:{swipeToClose:false,closeOnTap:false}});el.addEventListener('lgAfterClose',function(){setTimeout(function(){g.destroy();el.remove();},0);});g.openGallery(i);});return false;};})();</script>
<script>(function(){function chk(){document.querySelectorAll('video[data-t27-auto]').forEach(function(v){if(v.__go)return;var b=v.getBoundingClientRect();if(b.height&&b.top<innerHeight+400&&b.bottom>-400){v.__go=1;v.muted=true;v.preload='auto';v.autoplay=true;var p=v.play();if(p&&p.catch)p.catch(function(){});}});}var t=0;function q(){if(!t)t=setTimeout(function(){t=0;chk();},150);}addEventListener('scroll',q,{passive:true});addEventListener('resize',q);new MutationObserver(q).observe(document.documentElement,{childList:true,subtree:true});chk();})();</script>
<script>(function(){function put(i){var ss=i.getAttribute('data-lsrcset');if(ss!==null&&i.getAttribute('srcset')!==ss){if(ss)i.setAttribute('srcset',ss);else i.removeAttribute('srcset');}var u=i.getAttribute('data-lsrc');if(u&&i.getAttribute('src')!==u)i.setAttribute('src',u);}var io=('IntersectionObserver' in window)?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){io.unobserve(e.target);e.target.__ld=1;put(e.target);}});},{rootMargin:'600px 450px'}):null;function scan(){document.querySelectorAll('img[data-lsrc]').forEach(function(i){if(i.__ld){put(i);return;}if(!i.__ob){i.__ob=1;if(io)io.observe(i);else{i.__ld=1;put(i);}}});}var t=0;new MutationObserver(function(){if(!t)t=requestAnimationFrame(function(){t=0;scan();});}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-lsrc','data-lsrcset']});scan();})();</script>
<!--T27-DATA-->
<script>window.__resources=window.__resources||{};
fetch('${BASE}/tpl/${tplName}').then(function(r){return r.text()}).then(function(t){document.getElementById('bbh-foot').insertAdjacentHTML('beforebegin',t);var s=document.createElement('script');s.src='${BASE}/support.js';document.body.appendChild(s);});</script>
</body>
</html>
`
      fs.writeFileSync(path.join(OUT, camp.slug + '.html'), html)
      console.log(`✓ ${camp.slug}  ${(html.length / 1024).toFixed(0)} KB`)
    }
    fs.writeFileSync(path.join(ROOT, 'lib/tabory2027/cards.json'), JSON.stringify(cards, null, 1) + '\n')
  } finally {
    await browser.close()
    server.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
