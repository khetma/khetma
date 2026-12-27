/** Done, being read, left. The sentence above it says the same in words. */
export const ProgressBar = ({ counts }: { counts: { done: number; reading: number; open: number } }) => (
  <div aria-hidden="true" className="flex h-[3px] gap-1">
    {counts.done > 0 && <div className="bg-fill" style={{ flex: counts.done }} />}
    {counts.reading > 0 && <div className="bg-reading" style={{ flex: counts.reading }} />}
    {counts.open > 0 && <div className="bg-track" style={{ flex: counts.open }} />}
  </div>
)
