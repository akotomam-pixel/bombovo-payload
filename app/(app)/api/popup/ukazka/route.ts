import { NextRequest, NextResponse } from 'next/server'
import { previewKeyOk } from '@/lib/popup/codes'
import { PREVIEW_COOKIE } from '@/lib/popup/config'

// The secret preview link /?ukazka=KEY turns the hidden pop-up on for this browser only.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const key = typeof body?.key === 'string' ? body.key : ''
  if (!previewKeyOk(key)) return NextResponse.json({ ok: false }, { status: 404 })
  const res = NextResponse.json({ ok: true })
  res.cookies.set(PREVIEW_COOKIE, key, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 60,
  })
  return res
}
