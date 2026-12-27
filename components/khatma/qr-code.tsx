import { encode } from 'uqr'

export function QrCode({ value, label }: { value: string; label: string }) {
  const { data, size } = encode(value, { border: 0 })
  const path = data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join('')
  return (
    <div className="bg-qr p-4 leading-none">
      <svg role="img" aria-label={label} width="164" height="164" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
        <path fill="var(--ink)" d={path} />
      </svg>
    </div>
  )
}
