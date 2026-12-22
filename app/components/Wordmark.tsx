import type { CSSProperties } from 'react'

/** The Vedaptive logo as vector shapes, one per letter. The last V and E are a single joined shape, as drawn. */
export const LOGO_VIEWBOX = '137 389 1291 187'
export const LOGO_GLYPHS = [
  { x: 138, w: 137, d: 'M138 399H152L240.5 488V410.5L275 390.5V573.5L138 436.5Z' },
  { x: 293, w: 148, d: 'M293 399H441L421.5 434.5H328.5V450.5H431L412 486H328.5V502H441L421.5 537.3H293Z' },
  { x: 456, w: 141, d: 'M456 399H561.5L596.5 434V537.3H456ZM491.5 434.5V502H561.5V450.5L545.5 434.5Z' },
  { x: 612.5, w: 141, d: 'M612.5 399H753.2V566.5L664.5 508.8V469.5L718 502V434.5H647V537.3H612.5Z' },
  { x: 768.3, w: 140, d: 'M768.3 399H890.3L908.3 434L846.5 496.3L815.5 478.5L857.5 434.5H802.5V537.3H768.3Z' },
  { x: 917.5, w: 146, d: 'M917.5 399H1063.5L1045.5 434.5H1003V530L969.3 550V434.5H917.5Z' },
  { x: 1074, w: 34, d: 'M1074 399H1108.2V537.3H1074Z' },
  { x: 1123, w: 304, d: 'M1123 390L1158 410V488.5L1247.8 399H1427L1408 434.5H1316V450.5H1418L1399.5 486H1316V502H1427L1408 537.3H1281.3V418L1123 575Z' },
]

type Props = { className?: string; hit?: number | null; onLetter?: (i: number) => void; onSettled?: () => void }

export function Wordmark({ className = '', hit = null, onLetter, onSettled }: Props) {
  return (
    <svg className={'wordmark ' + className} viewBox={LOGO_VIEWBOX} aria-hidden="true" focusable="false">
      {LOGO_GLYPHS.map((g, i) => (
        <g
          key={i}
          className={hit === i ? 'hl hl-hit' : 'hl'}
          style={{ ['--i']: i } as CSSProperties}
          onPointerEnter={onLetter && (() => onLetter(i))}
          onAnimationEnd={onSettled}
        >
          {/* whole letter box reacts, not just the strokes */}
          {onLetter && <rect x={g.x} y={390} width={g.w} height={185} fill="none" pointerEvents="all" />}
          <path d={g.d} />
        </g>
      ))}
    </svg>
  )
}
