/**
 * Where a pasted link or message leads on this site. Only the khatma id is used, and the key of a
 * private link when there is one, so a pasted link can never send anyone to another site.
 */
export function pathFromLink(value: string): string | null {
  const [, slug, secret] = /(?:^|\/k\/)([2-9a-hjkmnp-z]{12})(\/(?:manage|resume)#[\w-]{43})?(?![\w-])/.exec(value.trim()) ?? []
  return slug ? `/k/${slug}${secret ?? ''}` : null
}

/** The khatma or person's page in a pasted link or report. A bare id could be either. */
export function pageFromLink(value: string): { kind?: 'k' | 'm'; slug: string } | null {
  const [, kind, slug] = /(?:^|\/(k|m)\/)([2-9a-hjkmnp-z]{12})(?![\w-])/.exec(value.trim()) ?? []
  return slug ? { kind: kind as 'k' | 'm' | undefined, slug } : null
}
