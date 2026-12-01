'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { unlockTabory2027 } from './actions'

export default function UnlockForm() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [error, setError] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      if (await unlockTabory2027(password)) {
        // A brand-new camp address (e.g. /letne-tabory/jumanji) lands here via
        // a rewrite, so reloading the same URL now opens the real page.
        if (window.location.pathname.startsWith('/letne-tabory/')) window.location.reload()
        else router.refresh()
      } else {
        setError(true)
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-md flex-col gap-3">
      <label htmlFor="t27-password" className="sr-only">Heslo</label>
      <input
        id="t27-password"
        type="password"
        autoComplete="off"
        value={password}
        onChange={(e) => { setPassword(e.target.value); setError(false) }}
        placeholder="Heslo"
        aria-invalid={error}
        aria-describedby={error ? 't27-password-error' : undefined}
        className={`w-full rounded-2xl border-[3px] bg-white px-5 py-4 text-lg text-bombovo-dark placeholder:text-gray-400 outline-none focus-visible:ring-4 focus-visible:ring-bombovo-yellow/50 ${error ? 'border-bombovo-red' : 'border-bombovo-yellow'}`}
      />
      {error && <p id="t27-password-error" className="text-sm text-bombovo-yellow">Nesprávne heslo.</p>}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-2xl bg-bombovo-yellow px-6 py-4 text-lg font-bold text-bombovo-dark transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/60 active:translate-y-0 disabled:opacity-60"
      >
        {isPending ? 'Overujem…' : 'Vstúpiť'}
      </button>
    </form>
  )
}
