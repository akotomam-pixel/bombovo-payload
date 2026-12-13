import { NextRequest, NextResponse } from 'next/server'
import { lookupDiscountParamId } from '@/lib/profisDiscount'
import { CODES_ONLY_2027, CODE_EXPIRED_MESSAGE, codeExpired, isCamp2027Term } from '@/lib/tabory2027/data'

export async function POST(req: NextRequest) {
  let body: { kod?: string; id_Termin?: number | null }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { kod } = body
  if (!kod?.trim()) {
    return NextResponse.json({ error: 'Prosím zadajte zľavový kód.' }, { status: 400 })
  }

  // Normalize to uppercase so "bombovo" / "Bombovo" / "BOMBOVO" all match
  const normalizedKod = kod.trim().toUpperCase()

  if (codeExpired(normalizedKod)) {
    return NextResponse.json({ error: CODE_EXPIRED_MESSAGE }, { status: 400 })
  }

  // LETO2027 is only for the summer 2027 camps (not Zimný FEST etc.)
  if (CODES_ONLY_2027.has(normalizedKod) && !isCamp2027Term(Number(body.id_Termin) || null)) {
    return NextResponse.json({ error: `Kód ${normalizedKod} platí len pre letné tábory 2027.` }, { status: 400 })
  }

  try {
    const id_SkupinaSlevaParametr = await lookupDiscountParamId(normalizedKod)
    if (!id_SkupinaSlevaParametr) {
      return NextResponse.json({ error: 'Neplatný zľavový kód.' }, { status: 404 })
    }
    return NextResponse.json({ id_SkupinaSlevaParametr })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    console.error('[discount] Error:', message)
    return NextResponse.json({ error: 'Neplatný zľavový kód.' }, { status: 404 })
  }
}
