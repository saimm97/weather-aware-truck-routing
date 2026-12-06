import { PAD, type ProfileScale } from './scale'

/** Vertical line where the truck is at the slider time. */
export function TruckCursor({ mile, scale }: { mile: number; scale: ProfileScale }) {
  return (
    <g transform={`translate(${scale.x(mile)},0)`}>
      <line y1={PAD.top - 4} y2={PAD.top + scale.plotH} className="stroke-foreground" strokeWidth={1.5} />
      <circle cy={PAD.top - 4} r={3.5} className="fill-foreground" />
    </g>
  )
}
