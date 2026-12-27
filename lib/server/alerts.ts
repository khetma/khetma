/** One message at most this often, so a bad hour doesn't send thousands. */
const QUIET_MS = 10 * 60_000
let quietUntil = 0
let missed = 0

/**
 * Tells whoever runs the site that something broke, through a Slack or Discord webhook. Only the
 * route pattern is sent, never the address: it holds the private id of somebody's khatma.
 */
export async function sendAlert(error: unknown, where: string): Promise<void> {
  const webhook = process.env.ALERT_WEBHOOK_URL?.trim()
  if (!webhook) return
  if (Date.now() < quietUntil) {
    missed++
    return
  }
  quietUntil = Date.now() + QUIET_MS
  const message = (error instanceof Error ? error.message : String(error)).slice(0, 300)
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

async function post(webhook: string, text: string) {
  try {
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Slack reads `text`, Discord reads `content`.
      body: JSON.stringify(/(^|\.)discord(app)?\.com$/.test(new URL(webhook).hostname) ? { content: text } : { text }),
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) console.error('[alerts] webhook answered', response.status)
  } catch (failure) {
    console.error('[alerts] could not send:', failure instanceof Error ? failure.name : 'unknown')
  }
}
