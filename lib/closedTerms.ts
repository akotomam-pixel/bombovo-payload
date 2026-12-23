// Dates closed by hand as "Vypredané", whatever the CMS says.
// Matej, 23. 12. 2026: Zimný Fest (2.–7. 1. 2027, term 1126) is sold out —
// its card can't be clicked, its date shows Vypredané and no prihláška can be sent.
export const CLOSED_TERM_IDS = new Set<number>([1126])

// Camps whose card on the camp list shows Vypredané and can't be clicked.
export const SOLD_OUT_CAMP_IDS = new Set<string>(['zimny-fest-animator-fest'])

export function termClosed(id: number | string | undefined | null): boolean {
  const n = typeof id === 'string' ? parseInt(id, 10) : id
  return typeof n === 'number' && CLOSED_TERM_IDS.has(n)
}
