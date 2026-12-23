export const revalidate = 60

import { getPayloadClient } from '@/lib/payload'

export const metadata = {
  alternates: { canonical: '/letne-tabory' },
  title: 'Detské Letné Tábory 2027 | Bombovo',
  description: 'Detské letné tábory 2027 na Slovensku. Viac ako 26 rokov skúseností, 86 % návratnosť detí. Fantasy, športové, dobrodružné aj umelecké tábory pre deti od 6 do 17 rokov.',
}
import { camps as hardcodedCamps, type Camp } from '@/lib/campsData'
import { CAMPS_2027, oldPriceFor } from '@/lib/tabory2027/data'
import { t27Launched } from '@/lib/tabory2027/gate'
import cards2027 from '@/lib/tabory2027/cards.json'
import { HOVER_PHOTO_POS } from '@/lib/tabory2027/cardPhotos'
import CampsClient from './CampsClient'
import { SOLD_OUT_CAMP_IDS } from '@/lib/closedTerms'

interface HeroData {
  headline: string
  body: string
  photos: { url: string }[]
}

const DEFAULT_HERO: HeroData = {
  headline: 'Letné tábory pre deti 2027',
  body: 'Viac ako 26 rokov organizujeme detské letné tábory pre deti od 6 do 17 rokov. Naše letné tábory sa každoročne nesú v duchu zábavy, bezpečia a programu, ktorý nikde inde deti nezažijú. V ponuke máme rôzne tábory, z ktorých sa každý nesie v inej téme. Fantasy, dobrodružné, športové ale aj umelecké tábory. Každý si nájde to svoje.\nMnohé deti, ktoré k nám prídu na tábor ako malé, odchádzajú z ich posledného tábora ako 17-roční len preto, že nechcú odísť. Aj preto máme návratnosť až 86 %. Vyber si letný tábor 2027 na Slovensku, ktorý je pre teba najlepší, a príď k nám zažiť nezabudnuteľné leto.',
  photos: [],
}

// Same age-parsing logic as campsData.ts
function parseAge(ageStr: string): { short: string; range: [number, number] } {
  const match = ageStr.match(/(\d+)\s*[-–]\s*(\d+)/)
  if (match) {
    return {
      short: `${match[1]}-${match[2]} r.`,
      range: [parseInt(match[1]), parseInt(match[2])],
    }
  }
  return { short: ageStr, range: [0, 99] }
}

// Map a single Payload Camps document to the Camp shape used by CampCard / filters
function payloadDocToCamp(doc: Record<string, any>, hardcodedBySlug: Map<string, Camp>): Camp {
  const slug: string = doc.slug ?? ''
  const hardcoded = hardcodedBySlug.get(slug)

  const parsedAge = parseAge(doc.age ?? hardcoded?.age ?? '')
  const campTypes: string[] = Array.isArray(doc.campTypes) ? doc.campTypes : []

  return {
    id: slug,
    name: doc.name ?? hardcoded?.name ?? '',

    // Age — Payload value takes priority; falls back to hardcoded
    age: doc.age ? parsedAge.short : (hardcoded?.age ?? ''),
    ageRange: doc.age ? parsedAge.range : (hardcoded?.ageRange ?? [0, 99]),

    // Types — Payload campTypes field takes priority
    types: campTypes.length > 0 ? campTypes : (hardcoded?.types ?? []),
    displayTypes: campTypes.length > 0 ? campTypes : (hardcoded?.displayTypes ?? []),

    // Price — Payload value takes priority
    price: doc.price ?? hardcoded?.price ?? '',
    originalPrice: hardcoded?.originalPrice,

    // Short description — first bulletPoint, then hardcoded
    description:
      doc.bulletPoints?.[0]?.text ??
      hardcoded?.description ??
      '',

    // Image — Payload cardImage URL takes priority, falls back to hardcoded path
    image:
      (typeof doc.cardImage === 'object' && doc.cardImage !== null
        ? (doc.cardImage as Record<string, any>).url
        : undefined) ??
      hardcoded?.image ??
      '',

    // Date-filter keys — not stored in Payload, always from hardcoded
    dates: hardcoded?.dates ?? [],

    // Whole camp closed for the season — Payload flag wins, else hardcoded
    poSezone: doc.poSezone ?? hardcoded?.poSezone ?? false,
  }
}

// Camps still on sale, so exempt from the off-season override. The autumn 2026
// Halloween camps are sold out; the winter 2027 Fest is on sale.
// Zimný Fest sold out (23. 12. 2026): it stays at the top as a Vypredané card.
const ON_SALE_CAMP_IDS = new Set<string>([])

// Summer 2027: the camp list shows only the new camps (as "Pripravujeme"
// cards that open the password page) plus the camps still on sale.
// Card types come from the camp's old card; brand-new camps borrow them from
// the camp they replace.
const TYPES_FROM: Record<string, string> = {
  'sportove-hry-olympu': 'olymp-kemp',
  'ked-sa-zotmie': 'trhlina',
  'fantasticky-stredovek': 'expecto',
  jumanji: 'woodkemp',
  bombovoland: 'kazdy-den-novy-zazitok',
}

function camps2027(all: Camp[]): Camp[] {
  const bySlug = new Map(all.map((c) => [c.id, c]))
  const cardBySlug = new Map(cards2027.map((c) => [c.slug, c]))
  return CAMPS_2027.map((c) => {
    const old = bySlug.get(TYPES_FROM[c.slug] ?? c.slug)
    const card = cardBySlug.get(c.slug)
    const m = c.age.match(/(\d+)\D+(\d+)/)
    return {
      id: c.slug,
      name: c.name,
      age: m ? `${m[1]}-${m[2]} r.` : c.age,
      ageRange: m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : [0, 99],
      types: old?.types ?? [],
      displayTypes: old?.displayTypes ?? [],
      // "from" price: the cheapest date that already has a Profis price
      ...(() => {
        const priced = c.terms.filter((t) => t.price != null).sort((a, b) => (a.price as number) - (b.price as number))
        const cheapest = priced[0]
        return cheapest
          ? { price: `${cheapest.price} €`, originalPrice: `${oldPriceFor(c, cheapest)} €` }
          : { price: '' }
      })(),
      // filter halves: day 1–15 = 1st half, 16+ = 2nd half of the start month
      dates: [...new Set(c.terms.map((t) => {
        const [d, mo] = t.od.split(".")
        const mon = mo === "07" ? "jul" : mo === "08" ? "aug" : null
        return mon ? (parseInt(d, 10) <= 15 ? "1-" : "2-") + mon : null
      }).filter((x): x is string => !!x))],
      description: card?.intro ?? '',
      image: card?.image ?? old?.image ?? '',
      image2: (card as { image2?: string } | undefined)?.image2 || undefined,
      image2Pos: HOVER_PHOTO_POS[c.slug],
      // before the public launch: grey "Pripravujeme" cards; after it: normal cards
      pripravujeme: !t27Launched(),
    }
  })
}

export default async function LetneTaborePage() {
  // Build a quick lookup map for hardcoded camps
  const hardcodedBySlug = new Map<string, Camp>(
    hardcodedCamps.map((c) => [c.id, c]),
  )

  let mergedCamps: Camp[] = [...hardcodedCamps]
  let heroData: HeroData = DEFAULT_HERO

  // Fetch from Payload — gracefully skip if DB is not connected
  try {
    const payload = await getPayloadClient()

    // Fetch camps and hero global in parallel
    const [result, hlavna] = await Promise.all([
      payload.find({
        collection: 'camps',
        limit: 200,
        depth: 1,
        sort: 'order',
      }),
      payload.findGlobal({ slug: 'letne-tabory-hlavna', depth: 1 }),
    ])

    if (result.docs.length > 0) {
      const payloadSlugs = new Set<string>()
      const payloadCamps = result.docs.map((doc) => {
        const camp = payloadDocToCamp(doc as Record<string, any>, hardcodedBySlug)
        payloadSlugs.add(camp.id)
        return camp
      })
      const remainingHardcoded = hardcodedCamps.filter((c) => !payloadSlugs.has(c.id))
      mergedCamps = [...payloadCamps, ...remainingHardcoded]
    }

    // Build hero data from the global
    const h = hlavna as Record<string, any>
    const photos: { url: string }[] = []
    for (const key of ['photo1', 'photo2', 'photo3', 'photo4', 'photo5', 'photo6']) {
      const p = h[key]
      if (p && typeof p === 'object' && p.url) photos.push({ url: p.url })
    }
    heroData = {
      headline: h.headline || DEFAULT_HERO.headline,
      body: h.body || DEFAULT_HERO.body,
      photos: photos.length > 0 ? photos : DEFAULT_HERO.photos,
    }
  } catch (e) {
    console.error('[letne-tabory] Payload fetch error:', e)
  }

  // Season 2026 is over — every camp is off-season ("Po sezóne") until the
  // 2027 dates go live. Flip this to false (or delete the block) when the new
  // season opens; after that the per-camp "Po sezóne" checkbox in the CMS
  // takes over again for individual camps.
  const ALL_CAMPS_OFF_SEASON = true
  if (ALL_CAMPS_OFF_SEASON) {
    mergedCamps = mergedCamps.map((c) =>
      ON_SALE_CAMP_IDS.has(c.id) ? c : { ...c, poSezone: true },
    )
  }

  // The on-sale camps first, then the summer 2027 camps ("Pripravujeme").
  mergedCamps = [
    ...mergedCamps.filter((c) => ON_SALE_CAMP_IDS.has(c.id)),
    ...mergedCamps.filter((c) => SOLD_OUT_CAMP_IDS.has(c.id)).map((c) => ({ ...c, poSezone: true })),
    ...camps2027(mergedCamps),
  ]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Letné tábory Bombovo 2027',
    itemListElement: mergedCamps.map((camp, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: camp.name,
      url: `https://www.bombovo.sk/letne-tabory/${camp.id}`,
      ...(camp.price
        ? { offers: { '@type': 'Offer', price: camp.price.replace(/\s?€/g, '').trim(), priceCurrency: 'EUR' } }
        : {}),
    })),
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CampsClient camps={mergedCamps} heroData={heroData} />
    </>
  )
}
