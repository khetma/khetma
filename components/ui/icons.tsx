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

export const PlayIcon = ({ playing }: { playing: boolean }) => (
  <svg aria-hidden="true" width="12" height="14" viewBox="0 0 14 16" fill="var(--gold)">
    <path d={playing ? 'M1 1h4v14H1zM9 1h4v14H9z' : 'M1 1l12 7-12 7z'} />
  </svg>
)
