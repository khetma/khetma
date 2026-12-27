/** Drawn for right-to-left; mirrored in English. */
export const ArrowIcon = () => (
  <svg aria-hidden="true" className="ltr:-scale-x-100" width="20" height="12" viewBox="0 0 20 12" fill="none" stroke="currentColor" strokeWidth="1.3">
    <path d="M19 6H2M7 1L2 6l5 5" />
  </svg>
)

export const BackIcon = () => (
  <svg aria-hidden="true" className="ltr:-scale-x-100" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.4">
    <path d="M8 4l7 7-7 7" />
  </svg>
)

export const PlusIcon = ({ minus }: { minus?: boolean }) => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
    <path d={minus ? 'M1 8h14' : 'M1 8h14M8 1v14'} />
  </svg>
)

export const SunIcon = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="10" cy="10" r="3.6" />
    <path d="M10 1.8v1.9M10 16.3v1.9M1.8 10h1.9M16.3 10h1.9M4.2 4.2l1.35 1.35M14.45 14.45l1.35 1.35M4.2 15.8l1.35-1.35M14.45 5.55l1.35-1.35" />
  </svg>
)

export const MoonIcon = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
    <path d="M16.9 12.1A7.4 7.4 0 0 1 7.9 3.1a7.4 7.4 0 1 0 9 9z" />
  </svg>
)

export const CheckIcon = () => (
  <svg aria-hidden="true" width="14" height="11" viewBox="0 0 14 11" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
    <path d="M1 5.5l4 4L13 1" />
  </svg>
)

export const DownIcon = () => (
  <svg aria-hidden="true" width="12" height="8" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="1.6" className="shrink-0">
    <path d="M1 1.5l5 5 5-5" />
  </svg>
)

export const PlayIcon = ({ playing, className = 'fill-gold' }: { playing: boolean; className?: string }) => (
  <svg aria-hidden="true" width="12" height="14" viewBox="0 0 14 16" className={className}>
    <path d={playing ? 'M1 1h4v14H1zM9 1h4v14H9z' : 'M1 1l12 7-12 7z'} />
  </svg>
)
