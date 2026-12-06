// Homepage "top camps" cards: 3 random summer 2027 camps (never FEST).
// The homepage is cached and rebuilt at most once a minute, so the three
// camps change about once a minute, not on every visit.
import { CAMPS_2027 } from '@/lib/tabory2027/data'
import cards2027 from '@/lib/tabory2027/cards.json'
import { camps as oldCamps } from '@/lib/campsData'

// Card types come from the camp's old card; new camps borrow them from the camp
// they replace (same as the camp list).
const TYPES_FROM: Record<string, string> = {
  'sportove-hry-olympu': 'olymp-kemp',
  'ked-sa-zotmie': 'trhlina',
  'fantasticky-stredovek': 'expecto',
  jumanji: 'woodkemp',
  bombovoland: 'kazdy-den-novy-zazitok',
}

const NOT_ON_HOMEPAGE = new Set(['fest-animator-fest'])

export function randomHomeCamps(count = 3) {
  const typesBySlug = new Map(oldCamps.map((c) => [c.id, c.displayTypes]))
  const cardBySlug = new Map(cards2027.map((c) => [c.slug, c]))
  const pool = CAMPS_2027.filter((c) => !NOT_ON_HOMEPAGE.has(c.slug) && cardBySlug.get(c.slug)?.image)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count).map((c) => {
    const card = cardBySlug.get(c.slug)!
    const m = c.age.match(/(\d+)\D+(\d+)/)
    return {
      camp: {
        id: c.slug,
        name: c.name,
        slug: c.slug,
        age: m ? `${m[1]}-${m[2]}` : c.age,
        campTypes: typesBySlug.get(TYPES_FROM[c.slug] ?? c.slug) ?? [],
        cardImage: { url: card.image },
        section2_description: [{ paragraph: card.intro }],
      },
    }
  })
}
