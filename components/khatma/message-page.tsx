import type { ReactNode } from 'react'
import { Column, Hero, Page, WideBar } from './chrome'

export const MessagePage = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <Page>
    <Hero picture="arch" height="430px" wideHeight="100%" />
    <WideBar />
    <Column className="gap-6 px-7 pt-[340px] pb-10 text-center lg:mx-auto lg:max-w-[560px] lg:justify-end lg:pt-0 lg:pb-[14vh]">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[38px] leading-[54px] lg:text-[64px] lg:leading-[90px] text-balance">{title}</h1>
        <p className="text-[17px] leading-[29px] text-balance text-muted">{text}</p>
      </div>
      {children}
    </Column>
  </Page>
)
