type Theme = 'light' | 'dark'

const REVEAL_MS = 500
/** Longest wait for the other theme's pictures, on a slow connection. */
const PICTURES_MS = 400

/** Loads the other version of every picture on the page, so the new theme doesn't appear without them. */
function loadPictures(theme: Theme) {
  const names = new Set(performance.getEntriesByType('resource').flatMap(({ name }) => /\/images\/([a-z]+)-(?:light|dark)\.webp/.exec(name)?.[1] ?? []))
  const loads = [...names].map((name) => {
    const image = new Image()
    image.src = `/images/${name}-${theme}.webp`
    return image.decode().catch(() => undefined)
  })
  return Promise.race([Promise.all(loads), new Promise((done) => setTimeout(done, PICTURES_MS))])
}

/** Changes the theme in a circle that opens from `button`. Older browsers, and people who asked for less motion, get it at once. */
export async function changeTheme(theme: Theme, button: Element) {
  const root = document.documentElement
  const apply = () => { root.dataset.theme = theme }
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply()
  await loadPictures(theme)
  const box = button.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const change = document.startViewTransition(apply)
  try {
    await change.ready
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: REVEAL_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    )
    await change.finished
  } catch {
    // Skipped by the browser, for example in a hidden tab. The theme has changed all the same.
  }
}
