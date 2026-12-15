// Builds lib/tabory2027/checkout.json: what the new prihláška (Checkout môj)
// shows for each 2027 camp. Read from the built camp pages in content/tabory-2027:
// photos, the camp's star icon, rating, nights, pool and a few reviews.
// Run again after a camp page is rebuilt:  node scripts/tabory-2027/checkout-data.js
const fs = require('fs')
const path = require('path')
const dir = path.join(__dirname, '../../content/tabory-2027')
// strong camp colour (from each page); the prihláška top uses a soft tint of it
const COLOR = {
  'anglicke-leto': [22, 163, 90], artlantida: [242, 107, 29], babinec: [244, 96, 154], bombovoland: [255, 215, 0],
  chlapinec: [107, 127, 34], 'fantasticky-stredovek': [142, 34, 64], 'fest-animator-fest': [47, 102, 240],
  jumanji: [14, 138, 110], 'kazdy-den-novy-zazitok': [250, 3, 1], 'ked-sa-zotmie': [91, 42, 134],
  'ready-player-one': [92, 64, 51], 'sportove-hry-olympu': [184, 134, 11], 'stastna-plutva': [12, 138, 150],
  'tanecna-planeta': [123, 63, 228], woodkemp: [46, 107, 63],
}
const tint = (c) => '#' + c.map((v) => Math.round(v * 0.12 + 255 * 0.88).toString(16).padStart(2, '0')).join('').toUpperCase()
const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const out = {}
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
  const slug = f.replace('.html', '')
  const s = fs.readFileSync(path.join(dir, f), 'utf8')
  const star = (s.match(/\/tabory-2027\/img\/[a-z0-9-]*ico-star-[a-f0-9]+\.webp/) || [])[0] || null
  const rating = (s.match(/(\d,\d+) z 5/) || [])[1] || null
  const photos = [...new Set([...s.matchAll(/src="(\/tabory-2027\/img\/[^"]+\.(?:webp|jpg))"/g)].map((m) => m[1]))]
    .filter((x) => !/ico|logo|icon|badge|garanc/.test(x)).slice(0, 5)
  const nights = Number((s.match(/(\d) nocí/) || [])[1] || 6)
  const pool = /bazén/.test(s)
  const seen = new Set()
  const reviews = [...s.matchAll(/<figure[\s\S]*?<\/figure>/g)].map((m) => m[0]).filter((x) => x.includes('<blockquote'))
    .map((x) => ({ name: strip((x.match(/<b[^>]*>([\s\S]*?)<\/b>/) || [])[1] || ''), text: strip((x.match(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/) || [])[1] || '') }))
    .filter((r) => r.name && r.text.length > 20 && !seen.has(r.name) && seen.add(r.name))
    .sort((a, b) => b.text.length - a.text.length).slice(0, 4)
  out[slug] = { tint: COLOR[slug] ? tint(COLOR[slug]) : '#EEF2DC', star, rating, photos, nights, pool, reviews }
}
fs.writeFileSync(path.join(__dirname, '../../lib/tabory2027/checkout.json'), JSON.stringify(out, null, 1) + '\n')
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.rating} ${v.photos.length} foto ${v.reviews.length} rec ${v.tint}`).join('\n'))
