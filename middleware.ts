import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { ALL_2027_PATHS } from '@/lib/tabory2027/data'
import { T27_COOKIE, T27_SEEN_COOKIE, isT27Unlocked } from '@/lib/tabory2027/gate'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Hidden summer 2027 camp pages, on the same addresses as the brochure QR codes.
  // - With the 2027 password cookie: the new page (app/t27/[slug]/route.ts).
  // - Without it: "Pripravujeme tento tábor na leto 2027" + password field.
  if (pathname.startsWith('/letne-tabory/')) {
    const slug = pathname.slice('/letne-tabory/'.length).replace(/\/$/, '')
    if (!ALL_2027_PATHS.includes(slug)) return NextResponse.next()
    if (await isT27Unlocked(request.cookies.get(T27_COOKIE)?.value)) {
      const res = NextResponse.rewrite(new URL(`/t27/${slug}`, request.url))
      // people who unlocked before the flag existed get it here
      if (!request.cookies.get(T27_SEEN_COOKIE)) res.cookies.set(T27_SEEN_COOKIE, '1', { sameSite: 'lax', secure: true, path: '/', maxAge: 60 * 60 * 24 * 60 })
      return res
    }
    const url = new URL('/letne-tabory-2027', request.url)
    url.searchParams.set('tabor', slug)
    return NextResponse.rewrite(url)
  }

  // Suppresses the CookieYes consent banner on the advertorialsvp-1 and
  // advertorialsvp-2 landing pages only. It must keep showing on every other
  // route (other advertorials, the main site, etc.).
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-suppress-cookieyes', '1')
  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })
}

export const config = {
  matcher: ['/advertorialsvp-1', '/advertorialsvp-2', '/letne-tabory/:slug'],
}
