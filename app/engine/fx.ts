/* Foreground particles: fireflies that follow the cursor, pollen trail, bursts. */
import type { World } from '../config/site'
import { reducedMotion } from './util'

interface Fly { x: number; y: number; vx: number; vy: number; a: number; ph: number; c: string }
interface Mote { x: number; y: number; vx: number; vy: number; life: number; max: number; s: number; c: string; g: number }

let cv: HTMLCanvasElement
let c: CanvasRenderingContext2D
let W = 0, H = 0, DPR = 1
let flies: Fly[] = []
let motes: Mote[] = []
let world: World
let t = 0
const sprites = new Map<string, HTMLCanvasElement>()
const mouse = { x: -999, y: -999, active: false }
let lastTrail = { x: 0, y: 0 }

function sprite(col: string) {
  let s = sprites.get(col)
  if (s) return s
  s = document.createElement('canvas')
  s.width = s.height = 32
  const g = s.getContext('2d')!
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  grd.addColorStop(0, '#ffffff')
  grd.addColorStop(0.2, col)
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 32, 32)
  sprites.set(col, s)
  return s
}

export function init(canvas: HTMLCanvasElement) {
  cv = canvas
  c = cv.getContext('2d')!
  resize()
}

export function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5)
  W = window.innerWidth
  H = window.innerHeight
  cv.width = Math.round(W * DPR)
  cv.height = Math.round(H * DPR)
}

export function setWorld(w: World) {
  world = w
  const n = W < 760 ? 9 : 18
  const cols = ['#eaffa0', '#fff3c4', '#eaffa0', w.accent2]
  flies = [...Array(n)].map(() => ({
    x: Math.random() * W,
    y: H * (0.35 + Math.random() * 0.62),
    vx: 0, vy: 0,
    a: Math.random() * Math.PI * 2,
    ph: Math.random() * 6.28,
    c: cols[Math.floor(Math.random() * cols.length)],
  }))
}

export function pointer(x: number, y: number) {
  mouse.x = x
  mouse.y = y
  mouse.active = true
  const dx = x - lastTrail.x, dy = y - lastTrail.y
  if (dx * dx + dy * dy > 900 && !reducedMotion) {
    lastTrail = { x, y }
    const cols = world.flora
    motes.push({
      x, y,
      vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 30,
      life: 0, max: 0.7 + Math.random() * 0.6, s: 2 + Math.random() * 3,
      c: cols[Math.floor(Math.random() * cols.length)], g: -20,
    })
  }
}
export function pointerLeave() {
  mouse.active = false
}

export function burst(x: number, y: number, colors: string[], n = 26, power = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = (60 + Math.random() * 220) * power
    motes.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      life: 0, max: 0.8 + Math.random() * 1, s: 4 + Math.random() * 8,
      c: colors[i % colors.length], g: 60,
    })
  }
}

export function frame(dt: number) {
  t += dt
  c.setTransform(DPR, 0, 0, DPR, 0, 0)
  if (!flies.length && !motes.length) return
  c.clearRect(0, 0, W, H)
  c.globalCompositeOperation = 'lighter'
  const slow = reducedMotion ? 0.3 : 1

  for (const f of flies) {
    f.a += (Math.random() - 0.5) * 1.6 * dt * 3
    f.vx += Math.cos(f.a) * 18 * dt * slow
    f.vy += Math.sin(f.a) * 18 * dt * slow
    if (mouse.active) {
      const dx = mouse.x - f.x, dy = mouse.y - f.y, d2 = dx * dx + dy * dy
      if (d2 < 220 * 220 && d2 > 400) {
        f.vx += (dx / Math.sqrt(d2)) * 40 * dt
        f.vy += (dy / Math.sqrt(d2)) * 40 * dt
      }
    }
    f.vx *= 0.97
    f.vy *= 0.97
    f.x += f.vx * dt
    f.y += f.vy * dt
    if (f.x < -20) f.x = W + 20
    if (f.x > W + 20) f.x = -20
    if (f.y < H * 0.25) f.vy += 12 * dt
    if (f.y > H + 10) f.y = H * 0.6
    const pulse = Math.max(0, Math.sin(t * 0.9 + f.ph))
    if (pulse < 0.02) continue
    c.globalAlpha = pulse * 0.55
    const S = 4 + pulse * 3
    c.drawImage(sprite(f.c), f.x - S, f.y - S, S * 2, S * 2)
  }

  for (const m of motes) {
    m.life += dt
    m.vy += m.g * dt
    m.vx *= 0.985
    m.x += m.vx * dt
    m.y += m.vy * dt
    const k = m.life / m.max
    if (k >= 1) continue
    c.globalAlpha = 1 - k
    const S = m.s * (1 - k * 0.5)
    c.drawImage(sprite(m.c), m.x - S, m.y - S, S * 2, S * 2)
  }
  motes = motes.filter((m) => m.life < m.max)
  if (motes.length > 600) motes.splice(0, motes.length - 600)
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
}
