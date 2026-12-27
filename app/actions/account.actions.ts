'use server'

import { revalidatePath } from 'next/cache'
import { reviewSchema } from '@/lib/schemas'
import { deleteAccount } from '@/lib/server/account.service'
import { review } from '@/lib/server/listing.service'
import { withinLimit } from '@/lib/server/rate-limit'
import { currentAccount, isAdmin, leaveAccount, signOut } from '@/lib/server/session'

export async function signOutAction(): Promise<boolean> {
  await signOut()
  revalidatePath('/[locale]', 'layout')
  return true
}

export async function deleteAccountAction(): Promise<boolean> {
  const account = await currentAccount()
  if (!account || !(await withinLimit('update'))) return false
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
