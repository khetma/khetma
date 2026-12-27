import 'server-only'
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'

const key = () => {
  const secret = process.env.AUTH_SECRET?.trim()
  if (!secret) throw new Error('AUTH_SECRET is not configured')
  return Buffer.from(hkdfSync('sha256', secret, '', 'khetma saved keys', 32))
}

/** Encrypts a value for one place only: `context` says which, and it opens nowhere else. */
export function seal(value: string, context: string): Buffer {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv).setAAD(Buffer.from(context))
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body])
}

/** Undefined when it was sealed with another AUTH_SECRET, or was changed or moved. */
export function unseal(sealed: Buffer | null, context: string): string | undefined {
  if (!sealed) return undefined
  try {
    const decipher = createDecipheriv('aes-256-gcm', key(), sealed.subarray(0, 12), { authTagLength: 16 })
    decipher.setAAD(Buffer.from(context)).setAuthTag(sealed.subarray(12, 28))
    return Buffer.concat([decipher.update(sealed.subarray(28)), decipher.final()]).toString('utf8')
  } catch {
    console.error('[accounts] a saved key could not be opened: was AUTH_SECRET changed?')
    return undefined
  }
}
