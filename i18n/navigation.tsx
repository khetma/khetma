import { createNavigation } from 'next-intl/navigation'
import type { ComponentProps } from 'react'
import { LinkPending } from '@/components/khatma/link-pending'
import { routing } from './routing'

const { Link: IntlLink, redirect, usePathname, useRouter } = createNavigation(routing)

export { redirect, usePathname, useRouter }

/**
 * Pages are made fresh for each visitor, so loading them ahead of a tap saves nothing and would
 * multiply every visit into a request per link on the page.
 */
export const Link = ({ children, ...props }: ComponentProps<typeof IntlLink>) => (
  <IntlLink prefetch={false} {...props}>
    {children}
    <LinkPending />
  </IntlLink>
)
