/** Text inside a calendar file: these characters have a meaning there. */
const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** Lines may be at most 75 bytes; a longer one goes on after a line break and a space. */
function fold(line: string): string {
  const lines = ['']
  let bytes = 0
  for (const char of line) {
    const size = new TextEncoder().encode(char).length
    if (bytes + size > 74) {
      lines.push('')
      bytes = 0
    }
    lines[lines.length - 1] += char
    bytes += size
  }
  return lines.join('\r\n ')
}

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d+/g, '')

/** When to remind: six hours before the end, or halfway when less than twelve are left. */
export const remindAt = (now: Date, minutesLeft: number) =>
  new Date(now.getTime() + Math.max(minutesLeft - 360, minutesLeft / 2) * 60_000)

/** A calendar file with one alarm. The same `uid` replaces an earlier copy in most calendars. */
export const calendarFile = ({ uid, at, now, title, text, url }: { uid: string; at: Date; now: Date; title: string; text: string; url: string }) =>
  [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Khatma//Reminder//EN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `SEQUENCE:${Math.floor(now.getTime() / 1000)}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(at)}`,
    'DURATION:PT15M',
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(text)}`,
    `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0S', `DESCRIPTION:${escapeText(title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n')
