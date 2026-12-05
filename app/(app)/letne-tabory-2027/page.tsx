// Entry page for the hidden summer 2027 camp pages.
// - Without the password: "Pripravujeme" + password field. middleware.ts also
//   sends the brand-new camp addresses here (?tabor=<slug>) so a QR code
//   never ends on a 404 before launch.
// - With the password: a list of all 2027 camp pages for the team.
import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import TopBar from '@/components/TopBar'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { CAMPS_2027, camp2027BySlug } from '@/lib/tabory2027/data'
import { redirect } from 'next/navigation'
import { T27_COOKIE, isT27Unlocked, t27Launched } from '@/lib/tabory2027/gate'
import UnlockForm from './UnlockForm'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Letné tábory 2027 – pripravujeme | Bombovo', robots: { index: false, follow: false } }

const fmt = (d: string) => d.split('.').slice(0, 2).map((n) => parseInt(n, 10) + '.').join(' ')

export default async function Tabory2027Page({ searchParams }: { searchParams: Promise<{ tabor?: string }> }) {
  const { tabor } = await searchParams
  // after the public launch the password page is not needed any more
  if (t27Launched()) redirect(tabor ? `/letne-tabory/${tabor}` : '/letne-tabory')
  const cookieStore = await cookies()
  const unlocked = await isT27Unlocked(cookieStore.get(T27_COOKIE)?.value)
  const camp = tabor ? camp2027BySlug(tabor) : undefined

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <TopBar />
      <Header />
      <main className="flex-grow bg-bombovo-dark px-4 py-20">
        <div className="mx-auto w-full max-w-2xl text-center">
          {!unlocked ? (
            <>
              {camp && <p className="font-amatic text-4xl md:text-5xl font-bold text-bombovo-yellow mb-2">{camp.name}</p>}
              <h1 className="text-5xl md:text-7xl font-bold text-white tracking-[-0.03em] mb-6">Pripravujeme</h1>
              <p className="text-lg text-white/80 leading-[1.7] mb-10">
                {camp ? 'Pripravujeme tento tábor na leto 2027.' : 'Pripravujeme tábory na leto 2027.'} Ak máš heslo, zadaj ho nižšie.
              </p>
              <UnlockForm />
            </>
          ) : (
            <>
              <h1 className="text-4xl md:text-6xl font-bold text-white tracking-[-0.03em] mb-4">Letné tábory 2027</h1>
              <p className="text-base text-white/75 leading-[1.7] mb-10">
                Skryté stránky na testovanie. Vidíš ich len ty, kým ich nezverejníme.
              </p>
              <ul className="flex flex-col gap-3 text-left">
                {CAMPS_2027.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/letne-tabory/${c.slug}`}
                      className="flex items-center justify-between gap-4 rounded-2xl border-[3px] border-bombovo-yellow bg-white px-5 py-4 text-bombovo-dark transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-bombovo-yellow/50 active:translate-y-0"
                    >
                      <span>
                        <b className="block text-lg">{c.name}</b>
                        <span className="text-sm text-gray-600">
                          {c.terms.map((t) => `${fmt(t.od)} – ${fmt(t.do)}${t.ready ? '' : ' (zatiaľ nie v Profise)'}`).join(' · ')}
                        </span>
                      </span>
                      <span className="text-sm font-bold whitespace-nowrap">/{c.slug}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
