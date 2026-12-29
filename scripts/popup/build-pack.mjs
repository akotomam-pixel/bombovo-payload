// Packs the Príšerka pictures from the canvas into one file per device, so the
// site makes one request instead of 148. Run again when the pictures change:
//   node scripts/popup/build-pack.mjs
// Format: uint32 (little endian) length of the JSON list, the list [[name, bytes], ...], the WebP files.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const SRC = path.resolve('../../Canvas/project/img')
const OUT = path.resolve('public/popup')
const two = (i) => String(i).padStart(2, '0')
const STILL = ['a00', 'a15', 'b18', 'c43']
const chest = (n) => [n, `truhlica-priserka/${n}.webp`]
const all = {
  still: STILL.map(chest),
  move: Object.entries({ a: 16, b: 19, c: 44 }).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => k + two(i)))
    .filter((n) => !STILL.includes(n)).map(chest),
  blink: [0, 1, 2].flatMap((n) => [0, 1].map((j) => chest(`z${n}${j}`))),
  coin: Array.from({ length: 12 }, (_, i) => ['m' + two(i), `truhlica/coin${two(i)}.webp`]),
  ticket: [['n', 25, 0], ['r', 16, 1], ['k', 10, 0]].flatMap(([k, n, from]) =>
    Array.from({ length: n - from }, (_, i) => ['t' + k + two(i + from), `listok/${k}${two(i + from)}.webp`])),
}
const packs = {
  // widths in pixels; null = as it is
  d: { still: null, blink: null, move: 720, ticket: null, coin: null },
  m: { still: 800, blink: 800, move: 600, ticket: 720, coin: null },
  lite: { still: 800, ticket: 720 },
}
fs.mkdirSync(OUT, { recursive: true })
for (const [name, sizes] of Object.entries(packs)) {
  const list = [], blobs = []
  for (const [kind, width] of Object.entries(sizes)) {
    let files = all[kind]
    if (name === 'lite' && kind === 'ticket') files = files.filter(([n]) => n === 'tn09')
    for (const [n, f] of files) {
      const raw = fs.readFileSync(path.join(SRC, f))
      const w = (await sharp(raw).metadata()).width
      const buf = width && w > width ? await sharp(raw).resize(width).webp({ quality: 78, alphaQuality: 85, effort: 6 }).toBuffer() : raw
      list.push([n, buf.length]); blobs.push(buf)
    }
  }
  const head = Buffer.from(JSON.stringify(list)), len = Buffer.alloc(4)
  len.writeUInt32LE(head.length)
  const out = Buffer.concat([len, head, ...blobs])
  fs.writeFileSync(path.join(OUT, `priserka-${name}.bin`), out)
  console.log(name, list.length, 'pictures', Math.round(out.length / 1024), 'KB')
}
