/** The same problem is told at most this often, and only a few different ones, so a bad hour doesn't send thousands. */
const QUIET_MS = 10 * 60_000
const DIFFERENT = 5
const told = new Map<string, number>()
let missed = 0

/** What strangers cause by sending nonsense. Nothing of ours is broken, and it must not hide what is. */
const NOISE = /Invalid Server Actions request|Failed to find Server Action|Unexpected end of (form|JSON)/i

/**
 * Tells whoever runs the site that something broke, through a Slack or Discord webhook. Only the
 * route pattern is sent, never the address: it holds the private id of somebody's khatma.
 */
export async function sendAlert(error: unknown, where: string): Promise<void> {
  const webhook = process.env.ALERT_WEBHOOK_URL?.trim()
  const message = (error instanceof Error ? error.message : String(error)).slice(0, 300)
  if (!webhook || error instanceof SyntaxError || NOISE.test(message)) return
  const now = Date.now()
  for (const [key, until] of told) if (until <= now) told.delete(key)
  // Numbers and ids differ between two cases of one problem.
  const problem = `${where} ${message.replace(/[\d"'].*/s, '')}`
  if (told.has(problem) || told.size >= DIFFERENT) {
    missed++
    return
  }
  told.set(problem, now + QUIET_MS)
  const text = `Khetma error in ${where}: ${message}${missed ? ` (and ${missed} more since the last alert)` : ''}`
  missed = 0
  await post(webhook, text)
}

const NOTE_MS = 60 * 60_000
let quietNotes = 0

/** Says that something waits for whoever runs the site, at most once an hour. */
export async function sendNote(text: string): Promise<void> {
  const webhook = process.env.ALERT_WEBHOOK_URL?.trim()
  if (!webhook || Date.now() < quietNotes) return
  quietNotes = Date.now() + NOTE_MS
  await post(webhook, text)
}

/** An error can repeat what a stranger sent, so nothing in it may call people (@everyone) or become a link. */
async function post(webhook: string, text: string) {
  try {
    const discord = /(^|\.)discord(app)?\.com$/.test(new URL(webhook).hostname)
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Slack reads `text`, Discord reads `content`.
      body: JSON.stringify(
        discord
          ? { content: text, allowed_mentions: { parse: [] } }
          : { text: text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') },
      ),
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) console.error('[alerts] webhook answered', response.status)
  } catch (failure) {
    console.error('[alerts] could not send:', failure instanceof Error ? failure.name : 'unknown')
  }
}
