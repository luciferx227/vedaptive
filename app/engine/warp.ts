/* Hyperspace jump between worlds: star streaks accelerate, flash, swap world, decelerate. */
import { lerp, easeIn, easeOut, easeInOut, mix, rgba, reducedMotion } from './util'

let cv: HTMLCanvasElement
let c: CanvasRenderingContext2D
let W = 0, H = 0, DPR = 1
let active = false
let t0 = 0, dur = 1800, swapped = false
let color = '#ffffff'
let onSwap: () => void = () => {}
let onDone: () => void = () => {}
const parts: { x: number; y: number; z: number }[] = []

export function init(canvas: HTMLCanvasElement) {
  cv = canvas
  c = cv.getContext('2d')!
  for (let i = 0; i < 520; i++) parts.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() })
  resize()
}

export function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5)
  W = window.innerWidth
  H = window.innerHeight
  cv.width = Math.round(W * DPR)
  cv.height = Math.round(H * DPR)
}

export const isActive = () => active

export function start(o: { color: string; onSwap: () => void; onDone: () => void }) {
  active = true
  swapped = false
  t0 = performance.now()
  dur = reducedMotion ? 600 : 1800
  color = o.color
  onSwap = o.onSwap
  onDone = o.onDone
}

export function frame(now: number, dt: number) {
  if (!active) return
  const p = Math.min(1, (now - t0) / dur)
  c.setTransform(DPR, 0, 0, DPR, 0, 0)
  c.clearRect(0, 0, W, H)

  const cover = p < 0.45 ? easeInOut(p / 0.45) * 0.94 : p < 0.55 ? 0.94 : (1 - easeInOut((p - 0.55) / 0.45)) * 0.94
  c.fillStyle = `rgba(3,1,12,${cover})`
  c.fillRect(0, 0, W, H)

  if (!reducedMotion) {
    const speed = p < 0.5 ? lerp(0.12, 3.4, easeIn(p / 0.5)) : lerp(3.4, 0, easeOut((p - 0.5) / 0.5))
    const cx = W / 2, cy = H / 2, f = Math.max(W, H) * 0.22
    const tint = mix(color, '#ffffff', 0.45)
    c.lineCap = 'round'
    c.globalCompositeOperation = 'lighter'
    for (const q of parts) {
      const zPrev = q.z
      q.z -= speed * dt * 0.55
      if (q.z <= 0.02) {
        q.z = 1
        q.x = Math.random() * 2 - 1
        q.y = Math.random() * 2 - 1
        continue
      }
      const tail = Math.min(1, zPrev + speed * 0.05)
      const sx = cx + (q.x / q.z) * f, sy = cy + (q.y / q.z) * f
      const px = cx + (q.x / tail) * f, py = cy + (q.y / tail) * f
      const a = (1 - q.z) * Math.min(1, speed * 0.7 + 0.2)
      c.strokeStyle = rgba(q.x > 0 === q.y > 0 ? tint : '#ffffff', a)
      c.lineWidth = (1 - q.z) * 2.6 + 0.3
      c.beginPath()
      c.moveTo(px, py)
      c.lineTo(sx, sy)
      c.stroke()
    }
    c.globalCompositeOperation = 'source-over'
  }

  // flash at the jump point
  const fl = 1 - Math.abs(p - 0.5) / 0.07
  if (fl > 0) {
    const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7)
    g.addColorStop(0, `rgba(255,255,255,${fl * 0.95})`)
    g.addColorStop(0.4, rgba(color, fl * 0.55))
    g.addColorStop(1, rgba(color, 0))
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
  }

  if (!swapped && p >= 0.5) {
    swapped = true
    onSwap()
  }
  if (p >= 1) {
    active = false
    c.clearRect(0, 0, W, H)
    onDone()
  }
}
