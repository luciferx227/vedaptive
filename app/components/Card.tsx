/* Neon HUD card: dark glass, hairline neon border, corner brackets. */
import type { ReactNode } from 'react'

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={'card ' + (className ?? '')}>
      <span className="corner tl" aria-hidden="true" />
      <span className="corner tr" aria-hidden="true" />
      <span className="corner bl" aria-hidden="true" />
      <span className="corner br" aria-hidden="true" />
      <div className="panel">{children}</div>
    </div>
  )
}
