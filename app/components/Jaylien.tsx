/* Jaylien hops out of the ship and talks in a speech bubble. Listens for the 'say' event (engine/quests.ts). */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { pilot } from '../config/site'
import { on, clamp, reducedMotion } from '../engine/util'
import type { JaylienApi } from '../engine/jaylien'

interface Line { id: number; text: string; ms: number; side: 1 | -1; x: number; y: number; bx: number; by: number; bw: number; tail: number; below: boolean }

/** Place the character beside the ship, and the bubble beside the character (or under it when there's no room). */
function place(): Omit<Line, 'id' | 'text' | 'ms'> {
  const W = window.innerWidth, H = window.innerHeight
  const small = W < 760
  const cw = small ? 118 : 168, ch = small ? 156 : 222
  const ship = document.getElementById('ufo')!.getBoundingClientRect()
  const sx = ship.left + ship.width / 2, sy = ship.top + ship.height / 2
  // on home the ship sways around the centre line: the margin keeps Jaylien on the same side every time
  const side = sx <= W / 2 + 24 ? 1 : -1
  const cx = clamp(sx + side * (ship.width * 0.42 + cw * 0.42), cw / 2 + 6, W - cw / 2 - 6)
  const cy = clamp(sy + ch * 0.12, (small ? 62 : 74) + ch / 2, H - ch / 2 - 150)
  const bw = Math.min(small ? 250 : 290, W - 24)
  const room = side > 0 ? W - (cx + cw / 2) : cx - cw / 2
  const below = room < bw + 20
  const left = below ? clamp(cx - bw / 2, 12, W - bw - 12) : side > 0 ? cx + cw / 2 + 4 : cx - cw / 2 - 4 - bw
  return { side, x: cx - cw / 2, y: cy - ch / 2, bx: left, by: below ? cy + ch / 2 + 8 : cy - ch * 0.28, bw, tail: clamp(cx - left, 26, bw - 26), below }
}

export function Jaylien() {
  const [line, setLine] = useState<Line | null>(null)
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const api = useRef<JaylienApi | null>(null)
  const loading = useRef<Promise<void> | null>(null)
  const isOpen = useRef(false)

  useEffect(() => {
    let n = 0
    // three.js and the character load on the first ship click, never before
    const load = () =>
      (loading.current ??= import('../engine/jaylien')
        .then((m) => m.createJaylien(canvas.current!))
        .then((a) => {
          api.current = a
        })
        // no WebGL or the chunk failed: the bubble still speaks on its own
        .catch((e) => console.warn('[jaylien]', e)))
    const offSay = on('say', async ({ text, ms }) => {
      const id = ++n
      // arrive together, but on a slow connection don't keep the words waiting
      const ready = load()
      if (!api.current) await Promise.race([ready, new Promise((r) => setTimeout(r, 1500))])
      if (id !== n) return
      const p = place()
      const start = () => {
        if (id !== n) return
        api.current?.face(p.below ? 0 : p.side)
        api.current?.show(true)
      }
      if (api.current) start()
      else ready.then(() => isOpen.current && start())
      setLine({ id, text, ms: ms ?? Math.max(4200, 2200 + text.length * 60), ...p })
      setOpen(true)
    })
    // travelling (or resizing) moves the ship, so wrap up the chat
    const offLand = on('land', () => {
      n++
      setOpen(false)
    })
    return () => {
      offSay()
      offLand()
      api.current?.show(false)
    }
  }, [])

  // type the line out, hold it, then leave
  useEffect(() => {
    if (!line) return
    let i = reducedMotion ? line.text.length : 0
    setShown(i)
    api.current?.talk(true)
    const type = window.setInterval(() => {
      i++
      setShown(i)
      api.current?.talk(i < line.text.length)
      if (i >= line.text.length) clearInterval(type)
    }, 32)
    const bye = window.setTimeout(() => setOpen(false), line.ms)
    return () => {
      clearInterval(type)
      clearTimeout(bye)
    }
  }, [line])

  useEffect(() => {
    isOpen.current = open
    if (open) return
    const t = window.setTimeout(() => api.current?.show(false), 450)
    return () => clearTimeout(t)
  }, [open])

  const l = line
  return (
    <div className={'pilot' + (open ? ' is-open' : '')}>
      <canvas ref={canvas} className="pilot-char" aria-hidden="true" style={l ? ({ left: l.x, top: l.y, '--from': `${-l.side * 70}px` } as CSSProperties) : undefined} />
      {l && (
        <div
          key={l.id}
          className={'pilot-bubble ' + (l.below ? 'is-below' : l.side > 0 ? 'is-right' : 'is-left')}
          style={{ left: l.bx, top: l.by, width: l.bw, '--tail': `${l.tail}px` } as CSSProperties}
          onClick={() => setOpen(false)}
        >
          <span className="pilot-name">{pilot.name}</span>
          {/* the untyped remainder stays in place, invisible, so the bubble never changes size */}
          <p aria-hidden="true">
            {l.text.slice(0, shown)}
            <span className="pilot-rest">{l.text.slice(shown)}</span>
          </p>
        </div>
      )}
      <p className="sr-only" role="status">{open && l ? `${pilot.name}: ${l.text}` : ''}</p>
    </div>
  )
}
