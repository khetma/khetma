import 'server-only'
import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto'

/** 256-bit secret for a browser cookie. Only its hash is stored. */
export const newSecret = () => randomBytes(32).toString('base64url')
export const hashSecret = (secret: string) => createHash('sha256').update(secret).digest()
/**
 * A browser's own secret, turned into a different one for each khatma. A link that hands over one
 * khatma then gives nothing away about the others, and the database can't tell they share a reader.
 */
export const khatmaSecret = (secret: string, slug: string) => createHmac('sha256', secret).update(slug).digest('base64url')
export const isSecret = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{43}$/.test(value)

// No 0/O, 1/l/I: links get read aloud and typed from print.
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz'

/**
 * Public link id, about 59 bits. Names of readers are visible to anyone with the link, so it has
 * to be impossible to guess; a readable slug such as /mahmoud would not be.
 */
export const newSlug = () => Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
