/*
  Sky canvas: deep-space gradient, layered nebula, milky-way band, twinkling stars,
  planets & moons, spiritual constellations (neon), shooting stars, aurora, UFO light beam.
*/
import type { World } from '../config/site'
import { rng, hash, lerp, mix, clamp, rgba, reducedMotion, type Rng } from './util'
import * as P from './paint'

type Pt = [number, number]
interface ConsDef { name: string; pts: Pt[]; edges: [number, number][]; bright: number[] }

const seedPts: Pt[] = [...Array(6)].map((_, k) => {
  const a = -Math.PI / 2 + (k * Math.PI) / 3
  return [Math.cos(a) * 0.85, Math.sin(a) * 0.85] as Pt
})
seedPts.push([0, 0])
const spiralPts: Pt[] = [...Array(9)].map((_, k) => {
  const a = k * 0.82, r = 0.09 * Math.pow(1.31, k)
  return [Math.cos(a) * r, Math.sin(a) * r] as Pt
})
const chain = (n: number) => [...Array(n - 1)].map((_, i) => [i, i + 1] as [number, number])

export const CONSTELLATIONS: Record<string, ConsDef> = {
  lotus: {
    name: 'The Lotus',
    pts: [[0, 0.62], [-0.92, -0.05], [-0.48, -0.62], [0, -0.95], [0.48, -0.62], [0.92, -0.05], [-0.62, 0.5], [0.62, 0.5]],
    edges: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [2, 3], [3, 4], [4, 5], [6, 0], [0, 7]],
    bright: [0, 3],
  },
  eye: {
    name: 'The Inner Eye',
    pts: [[-1, 0], [-0.5, -0.42], [0, -0.52], [0.5, -0.42], [1, 0], [0.5, 0.42], [0, 0.52], [-0.5, 0.42], [0, 0], [0, -0.98]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [2, 9]],
    bright: [8],
  },
  tree: {
    name: 'Tree of Life',
    pts: [[0, 1], [0, 0.25], [-0.62, -0.25], [0.62, -0.25], [0, -0.45], [-0.86, -0.78], [-0.32, -0.86], [0.32, -0.86], [0.86, -0.78], [0, -1], [-0.42, 1], [0.42, 1]],
    edges: [[0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 7], [3, 8], [4, 9], [0, 10], [0, 11]],
    bright: [1],
  },
  serpent: {
    name: 'The Serpent Rising',
    pts: [[-0.2, 1], [0.35, 0.72], [0.42, 0.3], [-0.08, 0.05], [-0.45, -0.25], [-0.32, -0.62], [0.12, -0.86], [0.42, -0.72]],
    edges: chain(8),
    bright: [7],
  },
  seed: {
    name: 'The Seed',
    pts: seedPts,
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [6, 0], [6, 2], [6, 4]],
    bright: [6],
  },
  phoenix: {
    name: 'The Phoenix',
    pts: [[0, 0], [-0.45, -0.35], [-0.95, -0.58], [-0.7, 0.05], [0.45, -0.35], [0.95, -0.58], [0.7, 0.05], [0, -0.55], [0, 0.75]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6], [6, 0], [0, 7], [0, 8]],
    bright: [7],
  },
  spiral: { name: 'The Spiral', pts: spiralPts, edges: chain(9), bright: [8] },
}
const QUEST_CONS = ['lotus', 'eye', 'tree']
const DECOYS = ['serpent', 'seed', 'phoenix', 'spiral']

interface Star { x: number; y: number; s: number; tw: number; ph: number; c: number }
interface Cons {
  key: string; name: string; x: number; y: number; R: number
  /** DOM label, drawn above the landscape so mountains and trees never cover it */
  label: HTMLElement
  /** how far below the centre the title starts: just under the lowest star */
  labelY: number
  stars: { x: number; y: number; s: number; ph: number; bright: boolean }[]
  edges: [number, number][]; hover: number; lit: number
}
interface Body {
  x: number; y: number; r: number; hue: number
  type: 'gas' | 'moon' | 'ice'; ring?: boolean; depth: number
  sprite?: HTMLCanvasElement
}
interface Shoot { x: number; y: number; vx: number; vy: number; life: number; max: number; dead?: boolean }
interface Ring { x: number; y: number; life: number; color: string }

let cv: HTMLCanvasElement
let c: CanvasRenderingContext2D
let W = 0, H = 0, DPR = 1
let bg: HTMLCanvasElement
let sprite: HTMLCanvasElement
let world: World
let stars: Star[] = []
let starColors: string[] = []
let cons: Cons[] = []
let bodies: Body[] = []
let flash = 0
let shoots: Shoot[] = []
let nextShoot = 4
/* Shooting stars drift slowly enough to catch with a mouse or a thumb. */
const SHOOT_TAIL = 150
const CATCH_R = matchMedia('(pointer: coarse)').matches ? 84 : 66
let rings: Ring[] = []
let hoverCons: Cons | null = null
let strips: HTMLCanvasElement[] = []
let t = 0
const par = { x: 0, y: 0 }
let beamCache: { c: HTMLCanvasElement; x: number; y: number } | null = null
let labelLayer: HTMLElement

/** Constellations kept glowing (quest progress). */
export const awake = new Set<string>()
/** Where the UFO hovers over the home title (fractions of the viewport). */
export const BEAM_ORIGIN = { x: 0.5, y: 0.135 }

function makeSprite() {
  const s = document.createElement('canvas')
  s.width = s.height = 64
  const g = s.getContext('2d')!
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.15, 'rgba(255,255,255,.8)')
  grd.addColorStop(0.4, 'rgba(255,255,255,.14)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  const flare = (x1: number, y1: number, x2: number, y2: number) => {
    const lg = g.createLinearGradient(x1, y1, x2, y2)
    lg.addColorStop(0, 'rgba(255,255,255,0)')
    lg.addColorStop(0.5, 'rgba(255,255,255,.55)')
    lg.addColorStop(1, 'rgba(255,255,255,0)')
    g.strokeStyle = lg
    g.lineWidth = 1.2
    g.beginPath()
    g.moveTo(x1, y1)
    g.lineTo(x2, y2)
    g.stroke()
  }
  flare(32, 0, 32, 64)
  flare(0, 32, 64, 32)
  return s
}

export function init(canvas: HTMLCanvasElement) {
  cv = canvas
  c = cv.getContext('2d')!
  sprite = makeSprite()
  labelLayer = document.createElement('div')
  labelLayer.id = 'cons-labels'
  labelLayer.setAttribute('aria-hidden', 'true')
  document.body.appendChild(labelLayer)
  resize()
}

export function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5)
  W = window.innerWidth
  H = window.innerHeight
  cv.width = Math.round(W * DPR)
  cv.height = Math.round(H * DPR)
  if (world) setWorld(world)
}

const isMobile = () => W < 760

export function setWorld(w: World) {
  world = w
  const r = rng(hash('sky:' + w.id))
  buildLayout(r)
  buildBg(r)
  buildStars(r)
  bakeStillStars()
  beamCache = null
  shoots = []
  buildStrips()
}

/* ---------- background: gradient, nebula, milky way (baked once per world) ---------- */
function buildBg(r: Rng) {
  bg = document.createElement('canvas')
  const BW = W + 24, BH = H + 24
  bg.width = Math.round(BW * Math.min(DPR, 1.5))
  bg.height = Math.round(BH * Math.min(DPR, 1.5))
  const g = bg.getContext('2d')!
  g.scale(bg.width / BW, bg.height / BH)
  const scale = Math.max(BW, 900) / 1600

  const grd = g.createLinearGradient(0, 0, 0, BH)
  grd.addColorStop(0, world.sky[0])
  grd.addColorStop(0.5, world.sky[1])
  grd.addColorStop(0.85, world.sky[2])
  grd.addColorStop(1, world.sky[2])
  g.fillStyle = grd
  g.fillRect(0, 0, BW, BH)

  const hue = () => world.nebula[Math.floor(r() * world.nebula.length)]
  const blob = (x: number, y: number, rad: number, col: string, a: number) => {
    const ng = g.createRadialGradient(x, y, 0, x, y, rad)
    ng.addColorStop(0, col.replace('A', String(a)))
    ng.addColorStop(0.45, col.replace('A', String(a * 0.45)))
    ng.addColorStop(1, col.replace('A', '0'))
    g.fillStyle = ng
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }

  g.globalCompositeOperation = 'lighter'
  // faint broad colour washes
  for (let i = 0; i < 5; i++) {
    blob(r() * BW, r() * BH * 0.6, (380 + r() * 520) * scale, `hsla(${hue()},85%,40%,A)`, 0.05 + r() * 0.05)
  }
  // main nebula: per-pixel domain-warped noise, painted small and scaled up
  const y0 = 0.05 + r() * 0.16, y1 = 0.12 + r() * 0.22
  const bandAt = (k: number) => [lerp(-0.1 * BW, 1.1 * BW, k), lerp(BH * y0, BH * y1, k) + Math.sin(k * 5 + 1) * BH * 0.05] as Pt
  const neb = P.nebula(BW / 3.2, BH / 3.2, world.nebula, hash('neb:' + world.id), { y0, y1, width: 0.17 })
  g.imageSmoothingQuality = 'high'
  g.globalAlpha = 0.95
  g.drawImage(neb, 0, 0, BW, BH)
  g.globalAlpha = 1
  // milky way: dense dust of tiny stars along the band
  g.globalCompositeOperation = 'lighter'
  const nDust = Math.floor(2600 * (BW / 1600))
  for (let i = 0; i < nDust; i++) {
    const [bx, by] = bandAt(r())
    const spread = (r() + r() + r() - 1.5) * BH * 0.12
    g.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.45})`
    const s = r() * 1.1 + 0.25
    g.fillRect(bx + (r() - 0.5) * 60, by + spread, s, s)
  }

  // horizon glow
  g.save()
  g.translate(BW / 2, BH * 0.78)
  g.scale(1.7, 0.55)
  const hg = g.createRadialGradient(0, 0, 0, 0, 0, BW * 0.5)
  hg.addColorStop(0, rgba(world.glow, 0.3))
  hg.addColorStop(0.45, rgba(world.glow, 0.08))
  hg.addColorStop(1, rgba(world.glow, 0))
  g.fillStyle = hg
  g.fillRect(-BW, -BH, BW * 2, BH * 2)
  g.restore()
  if (world.beam) {
    // where the beam touches the valley
    blob(BW / 2, BH * 0.68, BW * 0.2, 'rgba(160,220,255,A)', 0.3)
    blob(BW / 2, BH * 0.68, BW * 0.05, 'rgba(255,255,255,A)', 0.55)
  }
  g.globalCompositeOperation = 'source-over'

  // planets are static: bake their sprites once
  for (const b of bodies) b.sprite = renderBody(b)
}

function buildStars(r: Rng) {
  const n = Math.min(1600, Math.floor((W * H) / 1100))
  starColors = ['#ffffff', '#dfe9ff', mix(world.accent2, '#ffffff', 0.45), mix(world.accent, '#ffffff', 0.5)]
  stars = []
  for (let i = 0; i < n; i++) {
    const big = r() > 0.93
    const cr = r()
    stars.push({
      x: r() * (W + 24) - 12,
      y: Math.pow(r(), 1.25) * H * 0.82,
      s: big ? 1.5 + r() * 2.4 : 0.4 + r() * 1.05,
      tw: 0.5 + r() * 2.6,
      ph: r() * Math.PI * 2,
      c: cr < 0.62 ? 0 : cr < 0.8 ? 1 : cr < 0.92 ? 2 : 3,
    })
  }
}

/** Most stars hold still: paint them into the background once and only animate a twinkling few. */
function bakeStillStars() {
  const g = bg.getContext('2d')!
  const sx = bg.width / (W + 24), sy = bg.height / (H + 24)
  g.setTransform(sx, 0, 0, sy, 0, 0)
  const keep: Star[] = []
  stars.forEach((st, i) => {
    if (st.s > 1.5 || i % 4 === 0) {
      keep.push(st)
      return
    }
    g.globalAlpha = 0.35 + (i % 7) * 0.07
    g.fillStyle = starColors[st.c]
    g.fillRect(st.x + 12 - st.s / 2, st.y + 12 - st.s / 2, st.s, st.s)
  })
  g.globalAlpha = 1
  stars = keep
}

/* ---------- layout: planets + constellation slots ---------- */
function buildLayout(r: Rng) {
  const mob = isMobile()
  const m = Math.min(W, H)
  const pl = world.planet
  let slots: Pt[]
  const B = (x: number, y: number, rr: number, hue: number, type: Body['type'], ring?: boolean, depth = 0.4): Body => ({ x: x * W, y: y * H, r: rr * m, hue, type, ring, depth })
  const mainType: Body['type'] = pl.moon ? 'moon' : 'ice'

  if (mob) {
    slots = [[0.17, 0.17], [0.5, 0.13], [0.3, 0.29], [0.72, 0.28]]
    bodies = [B(0.87, 0.14, 0.1, pl.hue, mainType, pl.ring), B(0.07, 0.31, 0.035, (pl.hue + 60) % 360, 'moon', false, 0.3)]
  } else if (world.side === 'center') {
    // home: big blue planet top right, purple moon, a small ringed world, UFO in the middle
    slots = [[0.08, 0.21], [0.2, 0.11], [0.13, 0.405], [0.895, 0.43]]
    bodies = [
      B(0.85, 0.17, 0.16, pl.hue, 'ice', false, 0.35),
      B(0.31, 0.13, 0.058, 272, 'moon', false, 0.3),
      B(0.67, 0.16, 0.03, 200, 'gas', true, 0.25),
    ]
  } else {
    // same cast as home, arranged in the open half: hero planet, a moon, a small ringed world
    slots = [[0.3, 0.12], [0.45, 0.24], [0.33, 0.38], [0.12, 0.43], [0.5, 0.4]]
    let main: Pt = [0.1, 0.22], moon: Pt = [0.4, 0.13]
    if (world.side === 'left') {
      slots = slots.map(([x, y]) => [1 - x, y] as Pt)
      main = [1 - main[0], main[1]]
      moon = [1 - moon[0], moon[1]]
    }
    bodies = [
      B(main[0], main[1], 0.12, pl.hue, mainType, pl.ring, 0.35),
      B(moon[0], moon[1], 0.035, 266, 'moon', false, 0.3),
    ]
  }

  const decoys = DECOYS.slice().sort(() => r() - 0.5).slice(0, slots.length - 3)
  const keys = [...QUEST_CONS, ...decoys].sort(() => r() - 0.5)
  const R = mob ? 30 : Math.max(40, Math.min(80, m * 0.07))
  labelLayer.replaceChildren()
  cons = keys.map((key, i) => {
    const d = CONSTELLATIONS[key]
    const [fx, fy] = slots[i]
    const x = fx * W, y = fy * H
    const label = document.createElement('span')
    label.className = 'cons-label'
    label.textContent = d.name
    labelLayer.appendChild(label)
    return {
      key, name: d.name, x, y, R, label, labelY: Math.max(...d.pts.map((q) => q[1])) * R + 13, edges: d.edges, hover: 0, lit: 0,
      stars: d.pts.map(([px, py], j) => ({
        x: x + px * R + (r() - 0.5) * R * 0.06,
        y: y + py * R + (r() - 0.5) * R * 0.06,
        s: d.bright.includes(j) ? 3 : 1.6 + r() * 0.8,
        ph: r() * 6.28,
        bright: d.bright.includes(j),
      })),
    }
  })
}

/** Paint one planet/moon into its own sprite (lit per pixel, with halo and ring). */
function renderBody(b: Body): HTMLCanvasElement {
  return P.body({ r: b.r, hue: b.hue, type: b.type, ring: b.ring, seed: hash('body' + world.id + b.hue + Math.round(b.r)) }, Math.min(DPR, 2))
}

function buildStrips() {
  strips = []
  if (!world.aurora) return
  for (const h of [150, 172, 288]) {
    const s = document.createElement('canvas')
    s.width = 2
    s.height = 128
    const g = s.getContext('2d')!
    const grd = g.createLinearGradient(0, 0, 0, 128)
    grd.addColorStop(0, `hsla(${h},100%,70%,0)`)
    grd.addColorStop(0.15, `hsla(${h},100%,72%,.9)`)
    grd.addColorStop(0.5, `hsla(${h + 20},100%,62%,.35)`)
    grd.addColorStop(1, `hsla(${h + 40},100%,60%,0)`)
    g.fillStyle = grd
    g.fillRect(0, 0, 2, 128)
    strips.push(s)
  }
}

/* ---------- interaction ---------- */
function consAt(x: number, y: number): Cons | null {
  for (const k of cons) {
    const dx = x - (k.x + par.x * 0.8), dy = y - (k.y + par.y * 0.8)
    if (dx * dx + dy * dy < (k.R * 1.2) ** 2) return k
  }
  return null
}
function shootAt(x: number, y: number): Shoot | null {
  for (const s of shoots) {
    if (s.dead) continue
    // forgiving catch: anywhere near the head or along the bright part of the tail counts
    const sp = Math.hypot(s.vx, s.vy)
    const ux = s.vx / sp, uy = s.vy / sp
    const t = clamp((x - s.x) * -ux + (y - s.y) * -uy, 0, SHOOT_TAIL * 0.6)
    const dx = x - (s.x - ux * t), dy = y - (s.y - uy * t)
    if (dx * dx + dy * dy < CATCH_R * CATCH_R) return s
  }
  return null
}
function onPlanet(x: number, y: number) {
  const b = bodies[0]
  if (!b) return false
  const dx = x - (b.x + par.x * b.depth), dy = y - (b.y + par.y * b.depth)
  return dx * dx + dy * dy < (b.r * 1.1) ** 2
}

/** Returns true when the pointer is over something clickable in the sky. */
export function hover(x: number, y: number): boolean {
  hoverCons = consAt(x, y)
  return !!hoverCons || !!shootAt(x, y) || onPlanet(x, y)
}

export type SkyHit = { type: 'star' | 'planet' | 'cons' | 'empty'; key?: string }
export function click(x: number, y: number): SkyHit {
  const s = shootAt(x, y)
  if (s) {
    s.dead = true
    rings.push({ x: s.x, y: s.y, life: 0, color: '#fff6c8' })
    return { type: 'star' }
  }
  const k = consAt(x, y)
  if (k) {
    k.lit = 1
    rings.push({ x: k.x + par.x * 0.8, y: k.y + par.y * 0.8, life: 0, color: world.accent2 })
    return { type: 'cons', key: k.key }
  }
  if (onPlanet(x, y)) {
    flash = 1
    return { type: 'planet' }
  }
  return { type: 'empty' }
}

/** Screen positions (used by the dev debug hook). */
export const consInfo = () => cons.map((k) => ({ key: k.key, x: k.x + par.x * 0.8, y: k.y + par.y * 0.8 }))
export const shootInfo = () => shoots.filter((x) => !x.dead).map((x) => ({ x: x.x, y: x.y }))
export const planetInfo = () => {
  const b = bodies[0]
  return { x: b.x + par.x * b.depth, y: b.y + par.y * b.depth, r: b.r }
}

/* ---------- drawing ---------- */
export function frame(dt: number, nx: number, ny: number) {
  t += dt
  par.x += (-nx * 10 - par.x) * 0.05
  par.y += (-ny * 6 - par.y) * 0.05
  c.setTransform(DPR, 0, 0, DPR, 0, 0)
  c.globalCompositeOperation = 'source-over'
  c.globalAlpha = 1
  c.drawImage(bg, par.x * 0.3 - 12, par.y * 0.3 - 12, W + 24, H + 24)
  if (world.aurora) drawAurora()
  drawStars()
  drawBodies()
  if (world.beam) drawBeam()
  drawCons()
  updateShoots(dt)
  drawRings(dt)
}

function buildBeam(ox: number, oy: number, by: number) {
  const topW = Math.min(40, W * 0.035), botW = Math.min(W * 0.26, 420)
  const pad = 4
  const cw = botW * 1.1 + pad * 2, ch = by - oy
  const cvs = P.canvas(cw * DPR, ch * DPR)
  const g = cvs.getContext('2d')!
  g.scale(DPR, DPR)
  g.globalCompositeOperation = 'lighter'
  const cx = cw / 2
  // soft volumetric cone: nested layers, widest faintest
  for (let k = 0; k < 9; k++) {
    const f = 1 - k / 9
    const tw = topW * (0.25 + f * 0.9), bw = botW * (0.12 + f * 0.95)
    const gr = g.createLinearGradient(0, 0, 0, ch)
    const a = 0.055
    gr.addColorStop(0, `rgba(200,248,255,${a * 1.6})`)
    gr.addColorStop(0.55, `rgba(140,210,255,${a * 0.7})`)
    gr.addColorStop(1, 'rgba(140,200,255,0)')
    g.fillStyle = gr
    g.beginPath()
    g.moveTo(cx - tw / 2, 0)
    g.lineTo(cx + tw / 2, 0)
    g.lineTo(cx + bw / 2, ch)
    g.lineTo(cx - bw / 2, ch)
    g.closePath()
    g.fill()
  }
  beamCache = { c: cvs, x: ox - cx, y: oy }
}

function drawBeam() {
  const ox = BEAM_ORIGIN.x * W, oy = BEAM_ORIGIN.y * H + (W < 760 ? 12 : 18)
  const by = H * 0.7
  const flick = 0.85 + 0.15 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 7.1)
  if (!beamCache) buildBeam(ox, oy, by)
  const topW = Math.min(40, W * 0.035), botW = Math.min(W * 0.26, 420)
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = Math.min(1, flick)
  const bc = beamCache!
  c.drawImage(bc.c, bc.x, bc.y, bc.c.width / DPR, bc.c.height / DPR)
  // drifting motes in the beam
  for (let i = 0; i < 34; i++) {
    const k = (i * 0.137 + t * 0.05 * (1 + (i % 3) * 0.3)) % 1
    const y = lerp(by, oy, k)
    const spread = lerp(botW, topW, k) / 2
    const x = ox + Math.sin(i * 12.9 + t * 0.7) * spread * 0.7
    c.globalAlpha = Math.sin(k * Math.PI) * 0.7
    c.drawImage(sprite, x - 3, y - 3, 6, 6)
  }
  c.restore()
}

function drawAurora() {
  c.globalCompositeOperation = 'lighter'
  const step = W < 760 ? 5 : 4
  for (let k = 0; k < strips.length; k++) {
    const base = H * (0.14 + k * 0.08)
    for (let x = -10; x < W + 10; x += step) {
      const y = base + Math.sin(x * 0.0035 + t * 0.25 + k * 2) * H * 0.05 + Math.sin(x * 0.011 - t * 0.45 + k) * H * 0.018
      const len = H * (0.13 + 0.09 * Math.sin(x * 0.006 + t * 0.6 + k))
      c.globalAlpha = Math.max(0, 0.12 + 0.1 * Math.sin(x * 0.009 + t * 0.9 + k * 1.3))
      c.drawImage(strips[k], x + par.x * 0.3, y, step + 1, len)
    }
  }
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
}

function drawStars() {
  const amp = reducedMotion ? 0.15 : 0.45
  const ox = par.x * 0.5, oy = par.y * 0.5
  for (let ci = 0; ci < starColors.length; ci++) {
    c.fillStyle = starColors[ci]
    for (const s of stars) {
      if (s.c !== ci || s.s > 1.5) continue
      c.globalAlpha = Math.max(0.05, 0.55 + amp * Math.sin(t * s.tw + s.ph))
      c.fillRect(s.x + ox - s.s / 2, s.y + oy - s.s / 2, s.s, s.s)
    }
  }
  c.globalCompositeOperation = 'lighter'
  for (const s of stars) {
    if (s.s <= 1.5) continue
    c.globalAlpha = Math.max(0.05, 0.5 + amp * Math.sin(t * s.tw + s.ph))
    const S = s.s * 4.8
    c.drawImage(sprite, s.x + ox - S, s.y + oy - S, S * 2, S * 2)
  }
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
}

function drawBodies() {
  flash = Math.max(0, flash - 0.012)
  bodies.forEach((b, i) => {
    if (!b.sprite) return
    const x = b.x + par.x * b.depth, y = b.y + par.y * b.depth
    const size = b.sprite.width / Math.min(DPR, 2)
    c.drawImage(b.sprite, x - size / 2, y - size / 2, size, size)
    if (i === 0 && flash > 0) {
      c.strokeStyle = `hsla(${b.hue},100%,85%,${flash * 0.7})`
      c.lineWidth = 2
      for (let k = 0; k < 3; k++) {
        c.beginPath()
        c.arc(x, y, b.r * (1.1 + (1 - flash) * (1.2 + k * 0.6)), 0, Math.PI * 2)
        c.stroke()
      }
    }
  })
}

function drawCons() {
  const ox = par.x * 0.8, oy = par.y * 0.8
  const lineCol = mix(world.accent2, '#ffffff', 0.35)
  for (const k of cons) {
    k.hover += ((k === hoverCons ? 1 : 0) - k.hover) * 0.12
    k.lit = Math.max(0, k.lit - 0.006)
    const glow = Math.max(k.lit, awake.has(k.key) ? 1 : 0)
    const breath = 0.5 + 0.5 * Math.sin(t * 0.8 + k.x)

    c.save()
    c.translate(ox, oy)
    c.lineCap = 'round'
    const hot = Math.max(k.hover, glow)
    c.beginPath()
    for (const [a, b] of k.edges) {
      c.moveTo(k.stars[a].x, k.stars[a].y)
      c.lineTo(k.stars[b].x, k.stars[b].y)
    }
    // glow pass (wide, faint) then the line itself: far cheaper than shadowBlur every frame
    c.strokeStyle = rgba(world.accent2, 0.05 + hot * 0.18)
    c.lineWidth = 5 + hot * 4
    c.stroke()
    c.strokeStyle = rgba(lineCol, 0.12 + breath * 0.06 + k.hover * 0.55 + glow * 0.5)
    c.lineWidth = 1 + k.hover * 0.4 + glow * 0.5
    c.stroke()

    c.globalCompositeOperation = 'lighter'
    if (glow > 0.05) {
      c.fillStyle = rgba('#ffffff', glow)
      k.edges.forEach(([a, b], i) => {
        const u = (t * 0.6 + i * 0.37) % 1
        c.beginPath()
        c.arc(lerp(k.stars[a].x, k.stars[b].x, u), lerp(k.stars[a].y, k.stars[b].y, u), 1.6, 0, Math.PI * 2)
        c.fill()
      })
    }
    for (const s of k.stars) {
      const tw = 0.65 + 0.35 * Math.sin(t * (s.bright ? 1.6 : 2.4) + s.ph)
      c.globalAlpha = Math.min(1, tw + k.hover * 0.3 + glow * 0.3)
      const S = s.s * (4.4 + k.hover * 1.5 + glow * 1.5)
      c.drawImage(sprite, s.x - S, s.y - S, S * 2, S * 2)
    }
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'

    const labelA = Math.max(k.hover, glow * 0.7)
    const a = labelA > 0.03 ? labelA.toFixed(2) : '0'
    if (k.label.style.opacity !== a) k.label.style.opacity = a
    if (labelA > 0.03) k.label.style.transform = `translate3d(${(k.x + ox).toFixed(1)}px, ${(k.y + oy + k.labelY).toFixed(1)}px, 0) translateX(-50%)`
    c.restore()
  }
}

function spawnShoot() {
  const dir = Math.random() < 0.5 ? 1 : -1
  const x = W * (0.2 + Math.random() * 0.6), y = H * (0.05 + Math.random() * 0.22)
  const ang = ((14 + Math.random() * 14) * Math.PI) / 180
  const sp = Math.max(W, 700) * (0.12 + Math.random() * 0.05)
  shoots.push({ x, y, vx: Math.cos(ang) * sp * dir, vy: Math.sin(ang) * sp, life: 0, max: 3.8 + Math.random() * 0.8 })
}

function updateShoots(dt: number) {
  nextShoot -= dt
  if (nextShoot <= 0) {
    spawnShoot()
    nextShoot = 6 + Math.random() * 6
  }
  c.globalCompositeOperation = 'lighter'
  for (const s of shoots) {
    if (s.dead) continue
    s.life += dt
    s.x += s.vx * dt
    s.y += s.vy * dt
    const k = s.life / s.max
    if (k >= 1) {
      s.dead = true
      continue
    }
    const a = Math.sin(k * Math.PI)
    const sp = Math.hypot(s.vx, s.vy)
    const tx = s.x - (s.vx / sp) * SHOOT_TAIL, ty = s.y - (s.vy / sp) * SHOOT_TAIL
    const g = c.createLinearGradient(s.x, s.y, tx, ty)
    g.addColorStop(0, `rgba(230,250,255,${a})`)
    g.addColorStop(0.3, rgba(world.accent2, a * 0.5))
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.strokeStyle = g
    c.lineWidth = 2.2
    c.beginPath()
    c.moveTo(s.x, s.y)
    c.lineTo(tx, ty)
    c.stroke()
    c.globalAlpha = a
    c.drawImage(sprite, s.x - 21, s.y - 21, 42, 42)
    c.globalAlpha = 1
  }
  shoots = shoots.filter((s) => !s.dead)
  c.globalCompositeOperation = 'source-over'
}

function drawRings(dt: number) {
  for (const r of rings) {
    r.life += dt
    const k = r.life / 0.9
    if (k >= 1) continue
    c.strokeStyle = rgba(r.color, (1 - k) * 0.8)
    c.lineWidth = 2 * (1 - k) + 0.5
    c.beginPath()
    c.arc(r.x, r.y, 8 + k * 60, 0, Math.PI * 2)
    c.stroke()
  }
  rings = rings.filter((r) => r.life < 0.9)
}

export function ripple(x: number, y: number, color?: string) {
  rings.push({ x, y, life: 0, color: color ?? world.accent2 })
}

export function planetFlash() {
  flash = 1
}
