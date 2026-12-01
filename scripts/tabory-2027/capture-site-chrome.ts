/**
 * Copies the real website menu (blue top bar, header, phone menu) and footer
 * from the live site, so the summer 2027 camp pages look exactly like every
 * other page. Run it again whenever the menu or footer changes:
 *
 *   npx tsx scripts/tabory-2027/capture-site-chrome.ts [https://www.bombovo.sk/kontakt]
 *
 * Output: content/tabory-2027/site-chrome.json (HTML) and
 * public/tabory-2027/site-<hash>.css (the site's CSS, scoped to .bbh so it
 * can't touch the camp page itself). build.ts puts both into every page.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import postcss from 'postcss'
import puppeteer from 'puppeteer'

const SRC = process.argv[2] || 'https://www.bombovo.sk/kontakt'
const ROOT = process.cwd()
const PUB = path.join(ROOT, 'public/tabory-2027')
const OUT = path.join(ROOT, 'content/tabory-2027')

function scopeCss(css: string, rootClasses: string[]): string {
  const root = postcss.parse(css)
  root.walkRules((rule) => {
    const parent = rule.parent as any
    if (parent && parent.type === 'atrule' && /keyframes/i.test(parent.name)) return
    rule.selectors = rule.selectors.map((sel) => {
      const s = sel.trim()
      if (/^(html|:root|body)$/.test(s)) return '.bbh'
      if (/^(html|:root|body)[\s>:[.]/.test(s)) return '.bbh' + s.replace(/^(html|:root|body)/, '')
      // classes that sit on <html>/<body> on the real site (font variables)
      if (rootClasses.some((c) => s === '.' + c)) return '.bbh' + s
      return '.bbh ' + s
    })
  })
  return root.toString()
}

async function main() {
  const exe = process.env.CHROME_PATH || (fs.existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined)
  const browser = await puppeteer.launch({ headless: true, executablePath: exe })
  try {
    // ── desktop: top bar, header (with the Pre školy dropdown), footer, CSS ──
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 900 })
    await page.goto(SRC, { waitUntil: 'networkidle0', timeout: 90000 })
    await new Promise((r) => setTimeout(r, 1500))
    const box = await page.evaluate(() => {
      const hdr = document.querySelector('header.hidden') as HTMLElement
      const btn = [...hdr.querySelectorAll('button, a')].find((el) => /Pre školy/.test(el.textContent || '')) as HTMLElement
      let pre: HTMLElement | null = btn
      while (pre && pre !== hdr && !(pre.tagName === 'DIV' && (pre.getAttribute('class') || '').split(/\s+/).includes('relative'))) pre = pre.parentElement
      pre?.setAttribute('data-bbh-pre', '')
      const r = btn.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    })
    await page.mouse.move(box.x, box.y)
    await new Promise((r) => setTimeout(r, 900))
    const desk = await page.evaluate(() => {
      const hdr = document.querySelector('header.hidden') as HTMLElement
      const pre = hdr.querySelector('[data-bbh-pre]') as HTMLElement
      const link = pre?.querySelector('a[href="/skolske-vylety"]')
      let dd: HTMLElement | null = link as HTMLElement
      while (dd && dd.parentElement !== pre) dd = dd.parentElement
      dd?.setAttribute('data-bbh-dd', '')
      const top = hdr.previousElementSibling as HTMLElement // TopBar
      top.querySelectorAll('div').forEach((d) => {
        const cls = d.getAttribute('class') || ''
        if (cls.includes('w-max')) d.setAttribute('data-bbh-mq', 'm')
        else if (cls.includes('md:flex') && cls.includes('whitespace-nowrap')) d.setAttribute('data-bbh-mq', 'd')
      })
      const sheets = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => (l as HTMLLinkElement).href)
      const inline = [...document.querySelectorAll('style')].map((s) => s.textContent || '').join('\n')
      return {
        top: top.outerHTML,
        header: hdr.outerHTML.replace(' rotate-180', ''),
        footer: (document.querySelector('footer') as HTMLElement).outerHTML,
        icons: [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map((l) => l.outerHTML).join(''),
        htmlClass: document.documentElement.className,
        bodyClass: document.body.className,
        sheets,
        inline,
      }
    })

    // ── phone: header + open menu ──
    await page.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 })
    await page.goto(SRC, { waitUntil: 'networkidle0', timeout: 90000 })
    await new Promise((r) => setTimeout(r, 1200))
    const mobHeader = await page.evaluate(() => (document.querySelector('header.md\\:hidden') as HTMLElement).outerHTML)
    await page.click('button[aria-label="Open menu"]')
    await new Promise((r) => setTimeout(r, 900))
    await page.evaluate(() => {
      const panel = document.querySelector('.fixed.inset-0') as HTMLElement
      const t = [...panel.querySelectorAll('button')].find((b) => /Pre školy/.test(b.textContent || '')) as HTMLElement | undefined
      t?.click()
    })
    await new Promise((r) => setTimeout(r, 900))
    const mobMenu = await page.evaluate(() => {
      const panel = document.querySelector('.fixed.inset-0') as HTMLElement
      panel.setAttribute('data-bbh-menu', '')
      const close = [...panel.querySelectorAll('button')].find((b) => /close|zavrie/i.test(b.getAttribute('aria-label') || ''))
      close?.setAttribute('data-bbh-close', '')
      return panel.outerHTML
    })
    await page.close()

    // ── CSS, scoped to .bbh ──
    let css = ''
    for (const href of desk.sheets) css += (await (await fetch(href)).text()) + '\n'
    css += desk.inline
    css = css.replace(/url\((['"]?)\/(?!\/)/g, 'url($1https://www.bombovo.sk/')
    const rootClasses = `${desk.htmlClass} ${desk.bodyClass}`.split(/\s+/).filter(Boolean)
    const scoped = scopeCss(css, rootClasses) + `
.bbh{display:contents}
.bbh [data-bbh-dd]{display:none}
.bbh [data-bbh-pre]:hover [data-bbh-dd],.bbh [data-bbh-pre]:focus-within [data-bbh-dd]{display:block}
.bbh [data-bbh-menu]{display:none}
.bbh.bbh-open [data-bbh-menu]{display:block}
@keyframes bbhMqD{from{transform:translateX(0)}to{transform:translateX(-100vw)}}
@keyframes bbhMqM{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.bbh [data-bbh-mq="d"]{animation:bbhMqD 15s linear infinite}
.bbh [data-bbh-mq="m"]{animation:bbhMqM 12s linear infinite}
@media (prefers-reduced-motion:reduce){.bbh [data-bbh-mq]{animation:none}}
`
    const name = `site-${crypto.createHash('sha1').update(scoped).digest('hex').slice(0, 10)}.css`
    for (const f of fs.readdirSync(PUB)) if (/^site-[0-9a-f]{10}\.css$/.test(f) && f !== name) fs.rmSync(path.join(PUB, f))
    fs.writeFileSync(path.join(PUB, name), scoped)

    // links to the live site → plain site-relative links
    const rel = (h: string) => h.replace(/https:\/\/www\.bombovo\.sk\//g, '/')
    fs.writeFileSync(path.join(OUT, 'site-chrome.json'), JSON.stringify({
      css: `/tabory-2027/${name}`,
      icons: desk.icons,
      classes: `${desk.htmlClass} ${desk.bodyClass}`.trim(),
      top: rel(desk.top),
      header: rel(desk.header),
      mobileHeader: rel(mobHeader),
      mobileMenu: rel(mobMenu),
      footer: rel(desk.footer),
    }, null, 1))
    console.log(`✓ menu + footer from ${SRC}  (css ${(scoped.length / 1024).toFixed(0)} KB)`)
  } finally {
    await browser.close()
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
