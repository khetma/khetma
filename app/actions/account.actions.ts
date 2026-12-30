'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { reportedSchema, reviewSchema } from '@/lib/schemas'
import { deleteAccount } from '@/lib/server/account.service'
import { type Found, lookUp, removePage, removeReaderName } from '@/lib/server/moderation.service'
import { review } from '@/lib/server/listing.service'
import { currentAccount, isAdmin, leaveAccount, signOut } from '@/lib/server/session'
import { pageFromLink } from '@/lib/share-link'

export async function signOutAction(): Promise<boolean> {
  await signOut()
  revalidatePath('/[locale]', 'layout')
  return true
}

export async function deleteAccountAction(): Promise<boolean> {
  const account = await currentAccount()
  if (!account) return false
  await leaveAccount()
  await deleteAccount(account.id)
  revalidatePath('/[locale]', 'layout')
  return true
}

/** Only for whoever runs the site. The number of khatmas changed, or null when it was refused. */
export async function reviewAction(input: { seen: { slug: string; rev: number }[]; answer: 'public' | 'refused' }): Promise<number | null> {
  const parsed = reviewSchema.safeParse(input)
  if (!parsed.success || !(await isAdmin())) return null
  const changed = await review(parsed.data.seen, parsed.data.answer)
  revalidatePath('/[locale]', 'layout')
  return changed
}

/** What a reported page holds. Null when nothing has this link, or for anyone but whoever runs the site. */
export async function lookUpAction(link: string): Promise<Found | null> {
  if (typeof link !== 'string' || link.length > 5000 || !(await isAdmin())) return null
  const page = pageFromLink(link)
  return page && lookUp(page)
}

export async function removePageAction(page: { kind: 'k' | 'm'; slug: string }): Promise<boolean> {
  const parsed = reportedSchema.safeParse(page)
  if (!parsed.success || !(await isAdmin())) return false
  const removed = await removePage(parsed.data)
  revalidatePath('/[locale]', 'layout')
  return removed
}

export async function removeReportedNameAction(page: { kind: 'k' | 'm'; slug: string }, name: string): Promise<boolean> {
  const parsed = reportedSchema.safeParse(page)
  const reader = z.string().min(1).max(40).safeParse(name)
  if (!parsed.success || !reader.success || !(await isAdmin())) return false
  const removed = await removeReaderName(parsed.data, reader.data)
  revalidatePath('/[locale]', 'layout')
  return removed
}
