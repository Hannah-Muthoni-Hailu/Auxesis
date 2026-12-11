import { useT } from '@/i18n'

export type Trend = 'up' | 'down' | 'steady'

const look = {
  up: { colour: '#107910', path: 'M3 17 9 11 13 15 21 7M15 7h6v6', label: 'Price up' },
  down: { colour: '#C62828', path: 'M3 7 9 13 13 9 21 17M15 17h6v-6', label: 'Price down' },
  steady: { colour: '#666a62', path: 'M4 12h16M15 7l5 5-5 5', label: 'Price steady' },
} as const

// A small chart-style arrow: green line rising, red line falling, grey arrow when the price is unchanged.
export default function TrendArrow({ trend }: { trend: Trend }) {
  const t = useT()
  const l = look[trend]
  return (
    <svg
      role="img"
      aria-label={t(l.label)}
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke={l.colour}
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={l.path} />
    </svg>
  )
}
