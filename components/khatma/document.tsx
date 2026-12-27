import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Column, Hero, Page, TopBar } from './chrome'

const link = 'text-gold underline decoration-dotted underline-offset-4'

/** A page of plain text: sources and terms, privacy. */
export const DocumentPage = ({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) => (
  <Page>
    <Hero picture="arch" height="300px" opacity={0.7} />
    <TopBar back="/" />
    <Column className="gap-6 px-6 pt-24 pb-12 lg:mx-auto lg:w-full lg:max-w-[1080px] lg:gap-10 lg:pt-[120px] lg:pb-24">
      <div className="flex flex-col gap-3 lg:pb-6">
        <h1 className="text-center font-display text-[38px] leading-[53px] lg:text-start lg:text-[72px] lg:leading-[100px]">{title}</h1>
        {intro}
      </div>
      {children}
    </Column>
  </Page>
)

export const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section id={id} className="flex flex-col gap-2 border-t border-dotted border-line pt-5 text-base leading-7 text-soft lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-10 lg:pt-8 lg:text-lg lg:leading-8">
    <h2 className="font-display text-[27px] leading-10 text-fg lg:text-[32px]">{title}</h2>
    <div className="flex flex-col gap-2 lg:gap-4">{children}</div>
  </section>
)

export const Outside = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={cn('tap self-start', link)}>{children}</a>
)

export const Email = ({ address }: { address: string }) => (
  <a href={`mailto:${address}`} className={cn('tap self-start', link)}><bdi>{address}</bdi></a>
)
