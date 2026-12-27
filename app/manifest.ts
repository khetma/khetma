import type { MetadataRoute } from 'next'
import { BACKGROUND } from '@/lib/theme'

/** Lets a reader add the site to the phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ختمة',
    short_name: 'ختمة',
    description: 'اجتمعوا على ختم القرآن، وأهدوا ثوابه لمن رحل عنكم',
    lang: 'ar',
    dir: 'rtl',
    start_url: '/ar',
    display: 'browser',
    background_color: BACKGROUND.dark,
    theme_color: BACKGROUND.dark,
    icons: [
      { src: '/images/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/images/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
