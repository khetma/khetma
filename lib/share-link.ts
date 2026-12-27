/**
 * The khatma id inside a pasted link or message. Only the id is used, so a pasted link can never
 * send anyone to another site.
 */
export const slugFromLink = (value: string): string | null =>
  /(?:^|\/k\/)([2-9a-hjkmnp-z]{12})(?![\w-])/.exec(value.trim())?.[1] ?? null
