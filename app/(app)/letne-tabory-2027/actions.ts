'use server'

import { cookies } from 'next/headers'
import { T27_COOKIE, T27_SEEN_COOKIE, t27Password, t27Token } from '@/lib/tabory2027/gate'

export async function unlockTabory2027(password: string): Promise<boolean> {
  if (password.trim() !== t27Password()) return false
  const cookieStore = await cookies()
  cookieStore.set(T27_COOKIE, await t27Token(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 60,
  })
  cookieStore.set(T27_SEEN_COOKIE, '1', { sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 60 })
  return true
}

export async function lockTabory2027(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(T27_COOKIE)
  cookieStore.delete(T27_SEEN_COOKIE)
}
