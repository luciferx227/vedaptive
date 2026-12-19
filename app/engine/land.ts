/*
  Landscape: five parallax layers painted on canvas per world.
    0 mountains (lit per pixel)   1 far forest + waterfall   2 river + mid forest
    3 framing trees, undergrowth, interactive plants         4 foreground leaves + giant blooms
  Interactive plants are small painted canvases in the DOM so they can be clicked, lit and animated.
  Everything is drawn in code, no images.
*/
import type { World, Side } from '../config/site'
import { rng, hash, mix, rgba, hex2rgb, clamp, emit, reducedMotion, type Rng } from './util'
import * as P from './paint'

const VH = 900
const DEPTH = [0.1, 0.22, 0.42, 0.68, 1]
/** Distant layers are hazy, so they paint at lower resolution. */
const RES = [0.7, 0.85, 1, 1, 1]
export const CHAKRA = ['#ff2e4d', '#ff8a1f', '#ffe23f', '#35f08a', '#36c6ff', '#5a5cff', '#c45bff']
/** Initial pattern for the Mycelium Ring (1 = lit). Any pattern is solvable on a 7-ring. */
export const RING_START = [1, 0, 0, 1, 0, 0, 0]

const FAR_BASE = 668
const MID_BASE = 780

let root: HTMLElement
let wrappers: HTMLElement[] = []
let VW = 1600
let K = 1 // css px per virtual unit
let DPR = 1
/** x of the valley (waterfall + river) for the world being painted */
let VCX = 800
const par = { x: 0, y: 0, nx: 0, ny: 0 }
let flora: { el: HTMLElement; x: number; y: number; li: number; px: number; py: number; near: number }[] = []
const cache = new Map<string, HTMLElement[]>()

interface Pal {
  tree: [string, string, string]
  mtn: [string, string]
  fog: string
  glow: string
  rim: string
  leaf: string[]
  stem: string
  flora: string[]
}
interface Ctx { w: World; mob: boolean; side: Side; N: P.Noise; pal: Pal; cx: number }

/* ---------- palette: world tint over natural night colours ---------- */
function palette(w: World): Pal {
  return {
    tree: [mix(w.trees[0], '#123236', 0.55), mix(w.trees[1], '#0a1f22', 0.62), mix(w.trees[2], '#030b0d', 0.6)],
    mtn: [mix(w.mtn[0], '#3a54b0', 0.3), mix(w.mtn[1], '#141c4a', 0.3)],
    fog: w.fog,
    glow: w.glow,
    rim: mix(w.glow, '#ffffff', 0.25),
    leaf: [mix('#0d3a2c', w.trees[1], 0.2), mix('#145a3f', w.trees[1], 0.15), mix('#0a2a2a', w.accent2, 0.1), mix('#1b4a2a', w.trees[0], 0.2)],
    stem: mix('#0e3326', w.trees[1], 0.3),
    flora: w.flora,
  }
}

const pct = (v: number) => (v * 100).toFixed(3) + '%'

/** x position inside the part of the screen the content panel doesn't cover. t: 0..1 */
function freeX(ctx: Ctx, t: number) {
  if (ctx.side === 'right') return VW * (0.03 + t * 0.55)
  if (ctx.side === 'left') return VW * (0.42 + t * 0.55)
  return VW * (0.04 + t * 0.92)
}

/* ---------- mountains ---------- */
const RANGES = [
  { base: 560, amp: 190, f: 1 / 330, carve: 110, cw: 0.1 },
  { base: 612, amp: 100, f: 1 / 230, carve: 64, cw: 0.08 },
  { base: 646, amp: 42, f: 1 / 150, carve: 28, cw: 0.06 },
]
function crest(ctx: Ctx, ri: number, x: number, oct = 5) {
  const R = RANGES[ri]
  const v = ctx.N.ridged(x * R.f + ri * 13.7, ri * 4.1 + 0.5, oct)
  let y = R.base - R.amp * Math.pow(v, 1.6) * 1.35
  y += R.carve * Math.exp(-(((x - ctx.cx) / (VW * R.cw)) ** 2))
  return y
}

function paintMountains(ctx: Ctx, g: P.G) {
  const { pal, N, cx } = ctx
  const ph = Math.ceil(g.canvas.height * 0.42), pw = Math.ceil(g.canvas.width * 0.42)
  const u = VH / ph
  const yA = Math.floor(150 / u), yB = Math.min(ph, Math.ceil(800 / u))
  const off = P.canvas(pw, yB - yA)
  const og = off.getContext('2d')!
  const img = og.createImageData(off.width, off.height)
  const d = img.data
  const fogC = hex2rgb(pal.fog), glowC = hex2rgb(pal.glow), snowC = hex2rgb('#e6eeff')
  const R = [
    { lit: hex2rgb(mix(pal.mtn[0], '#a9bcff', 0.4)), dark: hex2rgb(mix(pal.mtn[1], '#03040f', 0.65)), haze: 0.42, snow: 0.8 },
    { lit: hex2rgb(mix(pal.mtn[0], '#6a7fd0', 0.1)), dark: hex2rgb(mix(pal.mtn[1], '#020309', 0.75)), haze: 0.3, snow: 0.3 },
    { lit: hex2rgb(mix(pal.tree[0], pal.mtn[1], 0.45)), dark: hex2rgb(pal.tree[2]), haze: 0.18, snow: 0 },
  ]
  const table = (oct: number) => [0, 1, 2].map((ri) => {
    const a = new Float32Array(pw + 2)
    for (let i = 0; i < pw + 2; i++) a[i] = crest(ctx, ri, (i - 0.5) * u, oct)
    return a
  })
  const crests = table(5)
  // broad faces come from a smoothed ridge so shading doesn't streak down every notch
  const faces = table(2)
    for (let py = 0; py < off.height; py++) {
    const vy = (py + yA + 0.5) * u
    for (let px = 0; px < pw; px++) {
      let ri = -1
      for (let k = 2; k >= 0; k--) {
        if (vy > crests[k][px + 1]) {
          ri = k
          break
        }
      }
      if (ri < 0) continue
      const vx = (px + 0.5) * u
      const cr = crests[ri], fc = faces[ri]
      const below = vy - cr[px + 1]
      const side = vx < cx ? 1 : -1
      const slope = (fc[Math.min(pw + 1, px + 4)] - fc[Math.max(0, px - 2)]) / (6 * u)
      const facing = clamp(slope * side, -1.2, 1.2)
      // 2D rock heightfield: ridges and gullies lit from the valley side
      const hx = vx * 0.0085 + ri * 7.1, hy = vy * 0.013 + ri * 3.3
      const e = 0.012
      const h0 = N.ridged(hx, hy, 5)
      const dx = (N.ridged(hx + e, hy, 5) - h0) / e, dy = (N.ridged(hx, hy + e, 5) - h0) / e
      const shade = clamp((dx * side * 0.65 - dy * 0.3) * 0.16, -0.5, 0.55)
      const fine = N.n2(vx * 0.12, vy * 0.16)
      const lit = clamp(0.32 + shade + facing * 0.2 * Math.exp(-below / 40) + (h0 - 0.4) * 0.6 + (fine - 0.5) * 0.1, 0, 1)
      const rr = R[ri]
      let r = rr.dark[0] + (rr.lit[0] - rr.dark[0]) * lit
      let gg = rr.dark[1] + (rr.lit[1] - rr.dark[1]) * lit
      let b = rr.dark[2] + (rr.lit[2] - rr.dark[2]) * lit
      const snow = rr.snow * P.smooth(0.55, 0.85, lit) * P.smooth(55, 4, below) * 0.75
      r += (snowC[0] - r) * snow
      gg += (snowC[1] - gg) * snow
      b += (snowC[2] - b) * snow
      const hz = rr.haze * (0.3 + 0.7 * P.smooth(0, 240, below)) * 0.6
      r += (fogC[0] * 0.55 - r) * hz
      gg += (fogC[1] * 0.55 - gg) * hz
      b += (fogC[2] * 0.55 - b) * hz
      const vg = Math.exp(-(((vx - cx) / (VW * 0.13)) ** 2))
      const rim = vg * (Math.exp(-below / 7) * (ri === 0 ? 0.5 : 0.3) + 0.08)
      r += glowC[0] * rim
      gg += glowC[1] * rim
      b += glowC[2] * rim
      const i = (py * pw + px) * 4
      d[i] = r
      d[i + 1] = gg
      d[i + 2] = b
      d[i + 3] = ri === 0 ? clamp(below / u, 0, 1) * 255 : 255
    }
  }
  og.putImageData(img, 0, 0)
  g.imageSmoothingQuality = 'high'
  g.drawImage(off, 0, yA * u, VW, off.height * u)
  // mist pooled between the ranges
  for (const [y, a] of [[560, 0.16], [618, 0.22], [655, 0.28]] as const) {
    const mg = g.createLinearGradient(0, y - 40, 0, y + 40)
    mg.addColorStop(0, rgba(pal.fog, 0))
    mg.addColorStop(0.5, rgba(pal.fog, a))
    mg.addColorStop(1, rgba(pal.fog, 0))
    g.fillStyle = mg
    g.fillRect(0, y - 40, VW, 80)
  }
  P.glow(g, cx, 640, VW * 0.3, pal.glow, 0.4, 0.32)
  P.glow(g, cx, 630, VW * 0.07, '#ffffff', ctx.w.beam ? 0.55 : 0.35, 0.6)
}

/* ---------- trees ---------- */
function forestRow(ctx: Ctx, g: P.G, r: Rng, o: { base: number; hMin: number; hMax: number; col: string; rimA: number; step: number; gap: (x: number) => boolean; seed: number; tall?: (x: number) => number }) {
  const scale = K * DPR
  const sprites = P.pineSprites(8, o.hMax, scale, o.seed, { col: o.col, rim: ctx.pal.rim, rimA: o.rimA, wf: 0.3, core: 0.85 })
  const items: { x: number; h: number; s: number }[] = []
  for (let x = -30; x < VW + 30; ) {
    const h = (o.hMin + r() * (o.hMax - o.hMin)) * (o.tall ? o.tall(x) : 1)
    if (!o.gap(x)) items.push({ x, h, s: Math.floor(r() * sprites.length) })
    x += h * o.step * (0.6 + r() * 0.8)
  }
  for (const it of items) {
    const s = sprites[it.s]
    // sprites are padded; rescale so the tree itself is it.h tall with its foot on the base line
    const sc = it.h / s.tree
    const dw = s.w * sc, dh = s.h * sc
    const by = o.base + (r() - 0.5) * 8
    g.save()
    g.translate(it.x, by - (s.h - s.pad) * sc)
    if (it.x > ctx.cx) g.scale(-1, 1)
    g.drawImage(s.c, -dw / 2, 0, dw, dh)
    g.restore()
  }
}

function paintFar(ctx: Ctx, g: P.G, layer: HTMLElement, r: Rng) {
  const { pal, cx, w } = ctx
  const haze = mix(pal.fog, pal.mtn[1], 0.6)
  forestRow(ctx, g, r, {
    base: FAR_BASE - 14, hMin: 38, hMax: 92, col: mix(pal.tree[0], haze, 0.42), rimA: 0.16, step: 0.2, seed: hash(w.id + 'fa'),
    gap: (x) => Math.abs(x - cx) < VW * 0.022,
  })
  g.fillStyle = mix(pal.tree[0], haze, 0.32)
  g.fillRect(0, FAR_BASE - 16, VW, VH)
  forestRow(ctx, g, r, {
    base: FAR_BASE, hMin: ctx.mob ? 40 : 60, hMax: ctx.mob ? 90 : 135, col: mix(pal.tree[0], haze, 0.2), rimA: 0.22, step: 0.22, seed: hash(w.id + 'fb'),
    gap: (x) => Math.abs(x - cx) < VW * 0.032,
  })
  valleyFloor(ctx, g, r, haze)
  // valley light catching the treetops
  g.save()
  g.globalCompositeOperation = 'source-atop'
  const lg = g.createRadialGradient(cx, FAR_BASE - 40, 0, cx, FAR_BASE - 40, VW * 0.3)
  lg.addColorStop(0, rgba(pal.glow, 0.45))
  lg.addColorStop(1, rgba(pal.glow, 0))
  g.fillStyle = lg
  g.fillRect(0, 0, VW, VH)
  g.restore()
  const fg = g.createLinearGradient(0, FAR_BASE - 90, 0, FAR_BASE + 30)
  fg.addColorStop(0, rgba(pal.fog, 0))
  fg.addColorStop(0.65, rgba(pal.fog, 0.16))
  fg.addColorStop(1, rgba(pal.fog, 0))
  g.fillStyle = fg
  g.fillRect(0, FAR_BASE - 90, VW, 120)
  // the falls go on last so no ground fill cuts across them, then the pool they drop into
  const skyline = Math.min(crest(ctx, 0, cx), crest(ctx, 1, cx), crest(ctx, 2, cx))
  const top = Math.min(crest(ctx, 2, cx) - 2, Math.max(FAR_BASE - 72, skyline + 10))
  const bot = FAR_BASE + 2
  waterfall(g, cx, top, bot, pal, r)
  plungePool(g, cx, bot, pal, r)
  const el = document.createElement('div')
  el.className = 'falls'
  const wT = 12, wB = 30
  el.style.cssText = `left:${pct((cx - wB) / VW)};top:${pct(top / VH)};width:${pct((wB * 2) / VW)};height:${pct((bot - top) / VH)};clip-path:polygon(${50 - (wT / wB) * 50}% 0,${50 + (wT / wB) * 50}% 0,100% 100%,0 100%)`
  layer.appendChild(el)
}

/** The ground between the far treeline and the mid forest: lit near the falls, receding rows of trees, drifting mist. */
function valleyFloor(ctx: Ctx, g: P.G, r: Rng, haze: string) {
  const { pal, cx, w, N } = ctx
  const y0 = FAR_BASE - 4, y1 = MID_BASE + 40
  const near = mix(pal.tree[1], '#000000', 0.25), far = mix(pal.tree[0], haze, 0.22)
  const gg = g.createLinearGradient(0, y0, 0, y1)
  gg.addColorStop(0, far)
  gg.addColorStop(1, near)
  g.fillStyle = gg
  g.fillRect(0, y0, VW, VH - y0)
  // light pooled around the falls and along the water
  P.glow(g, cx, FAR_BASE + 10, VW * 0.22, pal.glow, 0.22, 0.28)
  // mottled ground: soft patches flattened by perspective
  for (let i = 0; i < 160; i++) {
    const t = Math.pow(r(), 0.8)
    const y = y0 + t * (y1 - y0), x = r() * VW
    const rx = (14 + r() * 40) * (0.4 + t * 1.4)
    const v = N.n2(x * 0.01, y * 0.03)
    g.fillStyle = v > 0.5 ? rgba(mix(far, pal.glow, 0.2), 0.12) : rgba('#000000', 0.16)
    g.beginPath()
    g.ellipse(x, y, rx, rx * (0.08 + t * 0.12), 0, 0, Math.PI * 2)
    g.fill()
  }
  // receding rows of small trees so the floor reads as forest, parted by the river
  const rows = [
    { base: FAR_BASE + 22, h: [30, 58], k: 0.18 },
    { base: FAR_BASE + 50, h: [44, 84], k: 0.12 },
    { base: FAR_BASE + 84, h: [60, 118], k: 0.06 },
  ]
  rows.forEach((row, i) => {
    const t = (row.base - FAR_BASE) / (VH + 40 - FAR_BASE)
    const { x: rx, w: rw } = riverAt(t, FAR_BASE)
    forestRow(ctx, g, r, {
      base: row.base, hMin: row.h[0] * (ctx.mob ? 0.7 : 1), hMax: row.h[1] * (ctx.mob ? 0.7 : 1),
      col: mix(pal.tree[1], haze, row.k + 0.12), rimA: 0.2, step: 0.32, seed: hash(w.id + 'vr' + i),
      gap: (x) => Math.abs(x - rx) < rw / 2 + 26 + i * 14 || r() < 0.25,
    })
  })
  // low mist drifting between the rows
  for (let i = 0; i < 9; i++) {
    const y = FAR_BASE + 6 + r() * 90, x = r() * VW
    g.save()
    g.translate(x, y)
    g.scale(1, 0.12)
    const mg = g.createRadialGradient(0, 0, 0, 0, 0, 260)
    mg.addColorStop(0, rgba(pal.fog, 0.22))
    mg.addColorStop(1, rgba(pal.fog, 0))
    g.fillStyle = mg
    g.fillRect(-260, -260, 520, 520)
    g.restore()
  }
}

function plungePool(g: P.G, cx: number, y: number, pal: Pal, r: Rng) {
  const rx = 58, ry = 9
  const pg = g.createRadialGradient(cx, y, 0, cx, y, rx)
  pg.addColorStop(0, rgba(mix(pal.glow, '#ffffff', 0.7), 0.95))
  pg.addColorStop(0.55, rgba(mix(pal.glow, '#ffffff', 0.3), 0.75))
  pg.addColorStop(1, rgba(pal.glow, 0))
  g.save()
  g.translate(0, y)
  g.scale(1, ry / rx)
  g.translate(0, -y)
  g.fillStyle = pg
  g.beginPath()
  g.arc(cx, y, rx, 0, Math.PI * 2)
  g.fill()
  g.restore()
  // churned foam rings
  for (let i = 0; i < 6; i++) {
    g.strokeStyle = `rgba(240,252,255,${0.18 + r() * 0.3})`
    g.lineWidth = 0.8
    g.beginPath()
    g.ellipse(cx + (r() - 0.5) * 10, y + 1, 20 + i * 7, 2.5 + i * 0.9, 0, 0, Math.PI * 2)
    g.stroke()
  }
  // spray rising off the pool
  P.glow(g, cx, y - 10, 70, '#ffffff', 0.35, 0.45)
}

function waterfall(g: P.G, cx: number, top: number, bot: number, pal: Pal, r: Rng) {
  const wT = 12, wB = 30
  P.glow(g, cx, (top + bot) / 2, 110, pal.glow, 0.45, 1.1)
  const body = new Path2D()
  body.moveTo(cx - wT, top)
  body.bezierCurveTo(cx - wT, top + 18, cx - wB, bot - 26, cx - wB, bot)
  body.lineTo(cx + wB, bot)
  body.bezierCurveTo(cx + wB, bot - 26, cx + wT, top + 18, cx + wT, top)
  body.closePath()
  const gr = g.createLinearGradient(0, top, 0, bot)
  gr.addColorStop(0, 'rgba(235,252,255,.92)')
  gr.addColorStop(1, rgba(mix(pal.glow, '#ffffff', 0.35), 0.8))
  g.fillStyle = gr
  g.fill(body)
  g.save()
  g.clip(body)
  g.lineCap = 'round'
  for (let i = 0; i < 140; i++) {
    const t = r(), y = top + t * (bot - top)
    const hw = wT + (wB - wT) * t
    const x = cx + (r() - 0.5) * hw * 2
    const len = 6 + r() * 26
    g.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${0.2 + r() * 0.5})` : rgba(pal.glow, 0.25 + r() * 0.3)
    g.lineWidth = 0.5 + r() * 1.2
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + (x - cx) * 0.05, y + len)
    g.stroke()
  }
  g.restore()
  P.glow(g, cx, bot, 120, pal.glow, 0.28, 0.3)
}

/* ---------- river ---------- */
function riverAt(t: number, top: number) {
  const y = top + (VH + 40 - top) * t
  const x = VCX + Math.sin(t * 3.4 + 0.3) * VW * 0.045 * t - VW * 0.02 * t
  const w = 46 + VW * 0.15 * Math.pow(t, 1.5)
  return { x, y, w }
}

function paintRiver(ctx: Ctx, g: P.G, r: Rng) {
  const { pal } = ctx
  const top = FAR_BASE + 3
  const L: [number, number][] = [], R: [number, number][] = []
  for (let k = 0; k <= 48; k++) {
    const { x, y, w } = riverAt(k / 48, top)
    const wob = (ctx.N.n2(k * 0.7, 3) - 0.5) * w * 0.25
    L.push([x - w / 2 + wob, y])
    R.push([x + w / 2 + wob * 0.6, y])
  }
  const shape = new Path2D()
  L.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  for (let i = R.length - 1; i >= 0; i--) shape.lineTo(R[i][0], R[i][1])
  shape.closePath()
  P.glow(g, riverAt(0.15, top).x, top + 60, 160, pal.glow, 0.25, 0.5)
  const wg = g.createLinearGradient(0, top, 0, VH)
  wg.addColorStop(0, mix(pal.glow, '#ffffff', 0.6))
  wg.addColorStop(0.2, mix(pal.glow, '#1a3a80', 0.35))
  wg.addColorStop(0.6, '#10224f')
  wg.addColorStop(1, '#070d26')
  g.fillStyle = wg
  g.fill(shape)
  g.save()
  g.clip(shape)
  g.globalCompositeOperation = 'lighter'
  // reflection of the valley light: broken horizontal glints, densest down the middle
  for (let i = 0; i < 900; i++) {
    const t = Math.pow(r(), 1.3)
    const { x, y, w } = riverAt(t, top)
    const off = (r() + r() + r() - 1.5) * w * 0.45
    const len = (4 + r() * 22) * (0.4 + t)
    const a = (0.08 + r() * 0.35) * (1 - Math.abs(off) / (w * 0.7))
    if (a <= 0) continue
    const roll = r()
    g.strokeStyle = roll < 0.55 ? `rgba(220,248,255,${a})` : roll < 0.8 ? rgba(pal.glow, a) : rgba(pal.flora[Math.floor(r() * pal.flora.length)], a * 0.8)
    g.lineWidth = 0.6 + r() * 1.4 * (0.5 + t)
    g.beginPath()
    g.moveTo(x + off - len / 2, y)
    g.lineTo(x + off + len / 2, y)
    g.stroke()
  }
  g.restore()
  g.lineJoin = 'round'
  for (const side of [L, R]) {
    g.beginPath()
    side.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.strokeStyle = rgba(pal.tree[2], 0.28)
    g.lineWidth = 5
    g.stroke()
    g.strokeStyle = rgba(mix(pal.glow, '#ffffff', 0.5), 0.3)
    g.lineWidth = 0.8
    g.stroke()
    const dir = side === L ? -1 : 1
    for (let k = 16; k < side.length - 1; k++) {
      const [x, y] = side[k]
      const t = k / 48
      for (let j = 0; j < 3; j++) {
        const bx = x + dir * r() * 6, hh = (3 + r() * 8) * (0.4 + t * 1.6)
        g.strokeStyle = rgba(mix(pal.leaf[1], pal.glow, 0.15 + r() * 0.25), 0.55)
        g.lineWidth = 0.8 + t
        g.beginPath()
        g.moveTo(bx, y + 1)
        g.quadraticCurveTo(bx + dir * hh * 0.2, y - hh * 0.6, bx + dir * hh * (0.2 + r() * 0.4), y - hh)
        g.stroke()
      }
    }
  }
  // rocks along the banks with lit tops
  for (let i = 0; i < 18; i++) {
    const t = 0.25 + r() * 0.75
    const { x, y, w } = riverAt(t, top)
    const s = r() < 0.5 ? -1 : 1
    const rx = x + s * w * (0.42 + r() * 0.15), rs = (6 + r() * 16) * (0.4 + t * 1.2)
    const rg = g.createLinearGradient(0, y - rs, 0, y + rs * 0.5)
    rg.addColorStop(0, mix(pal.tree[0], pal.rim, 0.35))
    rg.addColorStop(0.4, pal.tree[1])
    rg.addColorStop(1, pal.tree[2])
    g.fillStyle = rg
    const sx = rs * (1.1 + r() * 0.6), n = 9
    g.beginPath()
    for (let k = 0; k <= n; k++) {
      const a = Math.PI + (k / n) * Math.PI
      const j = 0.75 + r() * 0.35
      const px = rx + Math.cos(a) * sx * j, py = y + Math.sin(a) * rs * 0.75 * j
      k ? g.lineTo(px, py) : g.moveTo(px, py)
    }
    g.lineTo(rx + sx * 0.9, y + rs * 0.12)
    g.lineTo(rx - sx * 0.9, y + rs * 0.12)
    g.closePath()
    g.fill()
    // foam
    g.strokeStyle = `rgba(230,250,255,${0.25 + r() * 0.3})`
    g.lineWidth = 1
    g.beginPath()
    g.ellipse(rx, y + rs * 0.12, rs * 1.3, rs * 0.18, 0, 0, Math.PI)
    g.stroke()
  }
}

function paintMid(ctx: Ctx, g: P.G, r: Rng) {
  const { pal, cx, w } = ctx
  // ground
  const gg = g.createLinearGradient(0, MID_BASE - 40, 0, VH)
  gg.addColorStop(0, rgba(mix(pal.tree[1], '#000000', 0.25), 0))
  gg.addColorStop(0.22, rgba(mix(pal.tree[1], '#000000', 0.25), 1))
  gg.addColorStop(1, pal.tree[2])
  g.fillStyle = gg
  g.fillRect(0, MID_BASE - 40, VW, VH)
  paintRiver(ctx, g, r)
  const riverGap = (x: number) => {
    const { x: rx, w: rw } = riverAt((MID_BASE - FAR_BASE) / (VH + 40 - FAR_BASE), FAR_BASE)
    return Math.abs(x - rx) < rw / 2 + VW * 0.035
  }
  forestRow(ctx, g, r, {
    base: MID_BASE, hMin: ctx.mob ? 90 : 170, hMax: ctx.mob ? 190 : 330, col: mix(pal.tree[1], '#000000', 0.12), rimA: 0.28, step: 0.2, seed: hash(w.id + 'mid'),
    gap: riverGap,
    // short near the valley so the falls stay in view, towering toward the edges
    tall: (x) => 0.38 + 0.95 * clamp(Math.abs(x - cx) / (VW * 0.46), 0, 1),
  })
  g.save()
  g.globalCompositeOperation = 'source-atop'
  const lg = g.createRadialGradient(cx, MID_BASE - 120, 0, cx, MID_BASE - 120, VW * 0.42)
  lg.addColorStop(0, rgba(pal.glow, 0.32))
  lg.addColorStop(1, rgba(pal.glow, 0))
  g.fillStyle = lg
  g.fillRect(0, 0, VW, VH)
  g.restore()
  // mist at the foot of the trees, fading out both ways (no hard edge)
  const fg = g.createLinearGradient(0, MID_BASE - 60, 0, MID_BASE + 50)
  fg.addColorStop(0, rgba(pal.fog, 0))
  fg.addColorStop(0.55, rgba(pal.fog, 0.16))
  fg.addColorStop(1, rgba(pal.fog, 0))
  g.fillStyle = fg
  g.fillRect(0, MID_BASE - 60, VW, 110)
  // bioluminescent specks on the forest floor
  for (let i = 0; i < 28; i++) {
    const x = r() * VW, y = MID_BASE - 20 + r() * 70
    if (riverGap(x)) continue
    const c = pal.flora[Math.floor(r() * pal.flora.length)]
    P.glow(g, x, y, 3 + r() * 5, c, 0.4)
    g.fillStyle = mix(c, '#ffffff', 0.6)
    g.fillRect(x - 0.6, y - 0.6, 1.2, 1.2)
  }
}

/** Signal Peak: a beacon blinking on the highest summit in view. */
function peakBeacon(ctx: Ctx, layer: HTMLElement) {
  const { w } = ctx
  let bx = freeX(ctx, 0.6), by = VH
  for (let t = 0.35; t <= 0.75; t += 0.01) {
    const x = freeX(ctx, t), y = crest(ctx, 0, x)
    if (y < by) (by = y), (bx = x)
  }
  addFlora(layer, {
    x: bx, y: by - 4, kind: 'beacon', note: 9, color: w.accent2,
    sprite: { w: 60, h: 60, ax: 30, ay: 30, hx: 30, hy: 30, hr: 28, draw: (sg) => {
      P.glow(sg, 30, 30, 28, w.accent2, 0.9)
      sg.fillStyle = '#ffffff'
      sg.beginPath()
      sg.arc(30, 30, 3, 0, Math.PI * 2)
      sg.fill()
    } },
  })
}

/* ---------- framing trees + undergrowth ---------- */
function paintNear(ctx: Ctx, g: P.G, r: Rng) {
  const { pal, w, mob } = ctx
  const warm = pal.flora[1] ?? w.accent
  // big gnarled trunk on the left edge
  if (!mob && w.side !== 'left') {
    const x = VW * 0.012
    const bark = mix(pal.tree[2], '#0e0b10', 0.5)
    const sh = new Path2D()
    const pts: [number, number, number][] = []
    for (let k = 0; k <= 30; k++) {
      const t = k / 30
      const y = VH + 20 - t * (VH + 80)
      const cxx = x + Math.sin(t * 4.2 + 1) * 22 + t * 18
      const half = 58 - t * 18 + Math.sin(t * 13) * 4
      pts.push([cxx, y, half])
    }
    pts.forEach(([cx, y, hw], i) => (i ? sh.lineTo(cx + hw, y) : sh.moveTo(cx + hw, y)))
    for (let i = pts.length - 1; i >= 0; i--) sh.lineTo(pts[i][0] - pts[i][2] - 30, pts[i][1])
    sh.closePath()
    const tg = g.createLinearGradient(x - 60, 0, x + 70, 0)
    tg.addColorStop(0, mix(bark, '#000000', 0.5))
    tg.addColorStop(0.75, bark)
    tg.addColorStop(1, mix(bark, warm, 0.06))
    g.fillStyle = tg
    g.fill(sh)
    g.save()
    g.clip(sh)
    g.lineCap = 'round'
    for (let i = 0; i < 220; i++) {
      const t = r()
      const p = pts[Math.floor(t * 30)]
      const bx = p[0] + (r() - 0.65) * p[2] * 2, by = p[1]
      const len = 20 + r() * 70
      g.strokeStyle = r() < 0.6 ? `rgba(0,0,0,${0.25 + r() * 0.3})` : rgba(mix(bark, '#c9b0a0', 0.3), 0.15 + r() * 0.15)
      g.lineWidth = 0.8 + r() * 2.2
      g.beginPath()
      g.moveTo(bx, by)
      g.quadraticCurveTo(bx + (r() - 0.5) * 8, by - len / 2, bx + (r() - 0.5) * 6, by - len)
      g.stroke()
    }
    // warm light from the flowers on the inner edge
    const rg = g.createLinearGradient(x + 20, 0, x + 80, 0)
    rg.addColorStop(0, rgba(warm, 0))
    rg.addColorStop(1, rgba(warm, 0.16))
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = rg
    g.fillRect(x, VH * 0.35, 120, VH)
    g.restore()
    // moss
    for (let i = 0; i < 40; i++) {
      const p = pts[Math.floor(r() * 12)]
      P.leaf(g, p[0] + p[2] - r() * 10, p[1], 8 + r() * 14, 3 + r() * 3, 0.6 + r() * 1.4, { col: pal.leaf[1], rim: '#9cff9c', rimA: 0.2, vein: 0 })
    }
  }
  // tall pines on the right edge
  if (!mob && w.side !== 'right') {
    // close to the camera, so slightly out of focus
    g.save()
    g.filter = `blur(${(1.6 * K * DPR).toFixed(2)}px)`
    for (const [fx, hh] of [[1.012, 1100], [0.972, 1020]] as const) {
      P.pine(g, VW * fx, VH + 20, hh, hh * 0.13, r, { col: mix(pal.tree[2], '#000000', 0.2), rim: pal.rim, rimA: 0.28, rimSide: -1, lw: 1.4, core: 0.55 })
    }
    g.restore()
  }
  // undergrowth: leaf clusters lit by the flowers, thinning toward the middle
  const clusters = mob ? 9 : 16
  for (let i = 0; i < clusters; i++) {
    const s = i % 2 ? 1 : -1
    const t = Math.pow(r(), 1.4)
    const bx = s < 0 ? VW * (0.0 + t * 0.34) : VW * (1 - t * 0.34)
    const by = 800 + r() * 90
    const rimC = pal.flora[Math.floor(r() * pal.flora.length)]
    const n = 10 + Math.floor(r() * 12)
    for (let k = 0; k < n; k++) {
      const ang = (r() - 0.5) * 2.6
      const len = (40 + r() * 70) * (1 - t * 0.4)
      P.leaf(g, bx + (r() - 0.5) * 30, by, len, len * (0.18 + r() * 0.12), ang, { col: pal.leaf[Math.floor(r() * pal.leaf.length)], rim: rimC, rimA: 0.3 + r() * 0.3, bend: (r() - 0.5) * 0.3 })
    }
    if (r() < 0.6) P.fern(g, bx, by + 10, 90 + r() * 80, (r() - 0.5) * 1.6, (r() - 0.5) * 1.4, { col: pal.leaf[2], rim: pal.rim, rimA: 0.25 }, r)
    const nfl = 1 + Math.floor(r() * 3)
    for (let k = 0; k < nfl; k++) {
      const fx = bx + (r() - 0.5) * 90, fy = by - 20 - r() * 50
      const c1 = pal.flora[Math.floor(r() * pal.flora.length)], c2 = pal.flora[Math.floor(r() * pal.flora.length)]
      const R = (9 + r() * 12) * (1 - t * 0.4)
      if (r() < 0.6) P.aster(g, fx, fy, R, { c1, c2 }, r, 0.6 + r() * 0.3, r() * 6)
      else P.lily(g, fx, fy, R * 1.2, { c1, c2 }, r)
    }
  }
  // low ferns across the middle
  for (let i = 0; i < (mob ? 4 : 8); i++) {
    const x = VW * (0.3 + r() * 0.4)
    if (Math.abs(x - riverAt(0.75, FAR_BASE).x) < VW * 0.16) continue
    P.fern(g, x, 880 + r() * 20, 60 + r() * 50, (r() - 0.5) * 1.8, (r() - 0.5), { col: pal.leaf[0], rim: pal.rim, rimA: 0.2 }, r)
  }
}

function paintFront(ctx: Ctx, g: P.G, r: Rng) {
  const { pal, mob } = ctx
  P.grass(g, -10, VW + 10, VH + 6, 18, 60, mix(pal.tree[2], '#000000', 0.3), r, mob ? 0.6 : 1, pal.rim)
  const corner = (s: number) => {
    const n = mob ? 7 : 13
    for (let i = 0; i < n; i++) {
      const t = r()
      const x = s < 0 ? -30 + t * VW * 0.22 : VW + 30 - t * VW * 0.22
      const len = (150 + r() * 190) * (1 - t * 0.5) * (mob ? 0.7 : 1)
      const ang = s * -(0.25 + r() * 1.0) * (r() < 0.2 ? -0.6 : 1)
      const rimC = pal.flora[Math.floor(r() * pal.flora.length)]
      P.leaf(g, x, VH + 30, len, len * (0.16 + r() * 0.1), ang, { col: mix(pal.leaf[Math.floor(r() * pal.leaf.length)], '#000000', 0.35), rim: rimC, rimA: 0.35 + r() * 0.25, bend: s * (0.1 + r() * 0.25) })
    }
    for (let i = 0; i < (mob ? 2 : 4); i++) {
      const x = s < 0 ? r() * VW * 0.2 : VW - r() * VW * 0.2
      P.fern(g, x, VH + 20, 150 + r() * 120, s * -(0.3 + r() * 0.6), s * -0.8, { col: mix(pal.leaf[2], '#000000', 0.3), rim: pal.rim, rimA: 0.3 }, r)
    }
  }
  corner(-1)
  corner(1)
}

/* ---------- interactive plants ---------- */
interface Sprite {
  w: number; h: number
  /** anchor (placed at x, y) */
  ax: number; ay: number
  /** clickable head */
  hx: number; hy: number; hr: number
  /** optional rectangular hit (centred on hx, hy) instead of the round head, so close neighbours never overlap */
  hw?: number; hh?: number
  base?: boolean
  draw: (g: P.G) => void
}

function addFlora(layer: HTMLElement, o: { x: number; y: number; kind: string; idx?: number; note?: number; color: string; cls?: string; sprite: Sprite }) {
  const s = o.sprite
  const el = document.createElement('div')
  el.className = `flora k-${o.kind} ${o.cls ?? ''}`
  el.dataset.kind = o.kind
  el.dataset.idx = String(o.idx ?? -1)
  el.dataset.note = String(o.note ?? 0)
  el.dataset.color = o.color
  el.style.cssText = `left:${pct((o.x - s.ax) / VW)};top:${pct((o.y - s.ay) / VH)};width:${pct(s.w / VW)};height:${pct(s.h / VH)};--c:${o.color}`
  const halo = document.createElement('i')
  halo.className = 'halo'
  const hs = s.hr * 2.8
  halo.style.cssText = `left:${pct((s.hx - hs / 2) / s.w)};top:${pct((s.hy - hs / 2) / s.h)};width:${pct(hs / s.w)};height:${pct(hs / s.h)}`
  const cv = P.canvas(s.w * K * DPR, s.h * K * DPR)
  cv.className = 'bloom'
  cv.style.transformOrigin = s.base ? `${pct(s.ax / s.w)} ${pct(s.ay / s.h)}` : `${pct(s.hx / s.w)} ${pct(s.hy / s.h)}`
  const g = cv.getContext('2d')!
  g.scale(K * DPR, K * DPR)
  s.draw(g)
  const hit = document.createElement('b')
  hit.className = 'hit'
  if (s.hw && s.hh) {
    hit.classList.add('hit-col')
    hit.style.cssText = `left:${pct((s.hx - s.hw / 2) / s.w)};top:${pct((s.hy - s.hh / 2) / s.h)};width:${pct(s.hw / s.w)};height:${pct(s.hh / s.h)}`
  } else hit.style.cssText = `left:${pct((s.hx - s.hr) / s.w)};top:${pct((s.hy - s.hr) / s.h)};width:${pct((s.hr * 2) / s.w)};height:${pct((s.hr * 2) / s.h)}`
  el.append(halo, cv, hit)
  layer.appendChild(el)
  return el
}

type BloomType = 'lotus' | 'aster' | 'lily'
function bloomSprite(type: BloomType, R: number, b: P.Bloom, seed: number, stemH: number, pal: Pal): Sprite {
  const w = R * 3.8
  const top = R * 2
  const h = top + stemH + R * 1.2
  const hx = w / 2, hy = top
  const ay = top + stemH + R * 0.2
  return {
    w, h, ax: w / 2, ay, hx, hy, hr: R * 0.95,
    draw: (g) => {
      const r = rng(seed)
      if (stemH > 4) P.stem(g, w / 2 + (r() - 0.5) * R * 0.3, ay, hx, hy + R * 0.15, pal.stem, Math.max(1.4, R * 0.08), r, type === 'lotus' ? 0 : 2, b.c1)
      if (type === 'lotus') P.lotus(g, hx, hy, R, b, r)
      else if (type === 'aster') P.aster(g, hx, hy, R, b, r, 0.62 + r() * 0.25, r() * 6)
      else P.lily(g, hx, hy, R, b, r)
    },
  }
}

/** colW: give the stalk a column-shaped hit this wide (tip to lower stem) instead of a round head. */
function spireSprite(h: number, size: number, col: string, seed: number, pal: Pal, colW = 0): Sprite {
  const w = Math.max(size * 8, colW), top = size * 2.4
  const hitTop = top - size * 1.4, hitBot = top + h * 0.75
  const col_ = colW ? { hy: (hitTop + hitBot) / 2, hw: colW, hh: hitBot - hitTop } : { hy: top + h * 0.35 }
  return {
    w, h: h + top + size, ax: w / 2, ay: h + top, hx: w / 2, hr: Math.max(size * 2.4, h * 0.3), base: true, ...col_,
    draw: (g) => P.spire(g, w / 2, h + top, h, size, col, rng(seed), pal.stem),
  }
}

function shroomSprite(W: number, H: number, col: string, seed: number): Sprite {
  const w = W * 5.6, top = W * 2.6
  return {
    w, h: H + top + W * 0.6, ax: w / 2, ay: H + top, hx: w / 2, hy: top + W * 0.2, hr: W * 1.3, base: true,
    draw: (g) => {
      const r = rng(seed)
      const n = 1 + Math.floor(r() * 3)
      for (let k = n - 1; k >= 0; k--) {
        const sc = k === 0 ? 1 : 0.45 + r() * 0.3
        const dx = k === 0 ? 0 : (k % 2 ? -1 : 1) * W * (0.9 + r() * 0.4)
        P.shroom(g, w / 2 + dx, H + top, W * sc, H * sc, col, r, (r() - 0.5) * 0.25 + dx * 0.002)
      }
    },
  }
}

function crystalSprite(size: number, col: string, seed: number): Sprite {
  const w = size * 3.6, top = size * 2.4
  return {
    w, h: top + size * 0.5, ax: w / 2, ay: top, hx: w / 2, hy: top - size * 0.6, hr: size * 0.75, base: true,
    draw: (g) => P.crystal(g, w / 2, top, size, col, rng(seed)),
  }
}

function floraLayer(ctx: Ctx, layer: HTMLElement, r: Rng) {
  const { w, pal, mob } = ctx
  const nf = w.flora.length
  const items: { y: number; add: () => void }[] = []
  const avoid: [number, number][] = []
  const colorAt = (ci: number) => w.flora[ci % nf]
  const bloomOf = (ci: number, ci2: number): P.Bloom => ({ c1: colorAt(ci), c2: colorAt(ci2) })

  if (w.id === 'home') {
    const xs = [0.07, 0.2, 0.33, 0.5, 0.67, 0.8, 0.93]
    const gs = [818, 792, 846, 860, 842, 796, 822]
    const order = [3, 0, 5, 1, 6, 2, 4]
    xs.forEach((fx, i) => {
      const x = VW * fx, y = gs[i], ci = order[i]
      const R = mob ? 15 : 18
      avoid.push([x, 55])
      const seed = hash('chakra' + i)
      items.push({ y, add: () => addFlora(layer, { x, y, kind: 'chakra', idx: ci, note: ci, color: CHAKRA[ci], sprite: bloomSprite('aster', R, { c1: CHAKRA[ci], c2: mix(CHAKRA[ci], '#ffffff', 0.3), core: '#fff1a8' }, seed, 36 + (i % 3) * 12, pal) }) })
    })
  }
  if (w.id === 'music') {
    // phones: pulled in from the screen edges (and clear of the river) so every note can be touched
    const spots = mob ? [0.09, 0.18, 0.27, 0.36, 0.64, 0.75, 0.86] : [0.04, 0.13, 0.22, 0.31, 0.69, 0.8, 0.91]
    const xs = spots.map((t) => (ctx.side === 'center' ? VW * t : freeX(ctx, t * 0.85 + (t > 0.5 ? 0.15 : 0))))
    // each stalk gets its own column of touch, never wider than the gap to its neighbours
    const gap = Math.min(...xs.slice(1).map((x, i) => x - xs[i]))
    const colW = Math.min(gap * 0.94, 70)
    for (let i = 0; i < 7; i++) {
      const x = xs[i], y = 820 + (i % 2) * 26
      const h = 130 + ((i * 37) % 70)
      avoid.push([x, Math.max(50, gap * 0.55)])
      const col = colorAt(i)
      items.push({ y, add: () => addFlora(layer, { x, y, kind: 'sing', idx: i, note: i, color: col, sprite: spireSprite(h, mob ? 8 : 10, col, hash('sing' + i), pal, colW) }) })
    }
  }
  if (w.id === 'shop') {
    const cx = ctx.side === 'center' ? VW * 0.24 : freeX(ctx, 0.26), cy = 790
    const rx = Math.min(170, VW * 0.2), ry = 46
    avoid.push([cx, rx + 50])
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 7
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry
      const sc = 0.85 + (Math.sin(a) + 1) * 0.15
      items.push({ y, add: () => addFlora(layer, { x, y, kind: 'ring', idx: k, note: k, color: w.accent, cls: RING_START[k] ? 'on' : '', sprite: shroomSprite(22 * sc, 34 * sc, w.accent, hash('ring' + k)) }) })
    }
  }

  const n = Math.round(VW / (mob ? 70 : 80))
  for (let j = 0; j < n; j++) {
    const tt = (j + 0.5) / n
    const x = VW * (tt < 0.5 ? 0.5 * Math.pow(tt * 2, 0.8) : 1 - 0.5 * Math.pow((1 - tt) * 2, 0.8)) + (r() - 0.5) * 40
    if (avoid.some(([ax, ar]) => Math.abs(ax - x) < ar)) continue
    if (Math.abs(x - riverAt(0.7, FAR_BASE).x) < VW * 0.12) continue
    const y = 790 + r() * 90
    const note = clamp(Math.floor((x / VW) * 10), 0, 9)
    const roll = r()
    const ci = Math.floor(r() * nf), ci2 = (ci + 1 + Math.floor(r() * (nf - 1))) % nf
    const seed = hash(w.id + 'f' + j)
    let kind = 'bloom'
    let sprite: Sprite
    if (w.id === 'shop' ? roll < 0.55 : roll > 0.9) {
      kind = 'shroom'
      const sc = 0.7 + r() * 0.6
      sprite = shroomSprite(16 * sc, 30 * sc, colorAt(ci), seed)
    } else if (w.id === 'visuals' && roll < 0.4) {
      kind = 'crystal'
      sprite = crystalSprite(28 + r() * 26, colorAt(ci), seed)
    } else if (roll < 0.2 + (w.id === 'music' ? 0.15 : 0)) {
      kind = 'stalk'
      sprite = spireSprite(70 + r() * 80, 6 + r() * 2, colorAt(ci), seed, pal)
    } else {
      const t = r()
      const type: BloomType = t < 0.5 ? 'aster' : t < 0.78 ? 'lily' : 'lotus'
      const R = (type === 'lotus' ? 18 : 14) + r() * 12
      sprite = bloomSprite(type, R, bloomOf(ci, ci2), seed, type === 'lotus' ? 6 : 24 + r() * 40, pal)
    }
    const col = colorAt(ci)
    items.push({ y, add: () => addFlora(layer, { x, y, kind, note, color: col, cls: kind === 'shroom' ? 'on' : '', sprite }) })
  }
  items.sort((a, b) => a.y - b.y)
  items.forEach((i) => i.add())
}

function giantLayer(ctx: Ctx, layer: HTMLElement) {
  const { w, pal, mob } = ctx
  const big = mob ? 84 : 150
  const f = w.flora
  const add = (x: number, y: number, type: BloomType, R: number, b: P.Bloom, key: string, kind = 'giant', note = 4) =>
    addFlora(layer, { x, y, kind, note, color: b.c1, sprite: bloomSprite(type, R, b, hash(w.id + key), type === 'lotus' ? 4 : 30, pal) })
  const leftBig = ctx.side !== 'left', rightBig = ctx.side !== 'right'
  add(VW * 0.06, 852, 'lotus', leftBig ? big : big * 0.85, { c1: f[0], c2: f[2] }, 'gl')
  add(VW * 0.94, 846, 'lotus', rightBig ? big * 1.05 : big * 0.85, { c1: f[0], c2: f[1] }, 'gr')
  if (!mob) {
    add(VW * 0.17, 890, 'aster', big * 0.42, { c1: f[3], c2: f[2] }, 'g1')
    add(VW * 0.83, 893, 'lily', big * 0.45, { c1: f[1], c2: f[4] }, 'g2')
    add(VW * 0.115, 905, 'aster', big * 0.3, { c1: f[2], c2: f[3] }, 'g3')
    add(VW * 0.885, 908, 'aster', big * 0.3, { c1: f[3], c2: f[0] }, 'g4')
  }
  add(riverAt(0.97, FAR_BASE).x, 912, 'lotus', mob ? 62 : 82, { c1: f[0], c2: f[3] }, 'lotus', 'lotus', 7)
}

/* ---------- public API ---------- */
export function init(el: HTMLElement) {
  root = el
  root.addEventListener('click', (e) => {
    const t = e.target as Element
    if (!t.classList.contains('hit')) return
    const g = t.closest('.flora') as HTMLElement | null
    if (!g) return
    pluck(g)
    emit('flora', {
      el: g,
      kind: g.dataset.kind ?? '',
      idx: Number(g.dataset.idx),
      note: Number(g.dataset.note),
      color: g.dataset.color ?? '#ffffff',
      x: e.clientX,
      y: e.clientY,
    })
  })
}

export function pluck(g: Element) {
  g.classList.remove('pluck')
  void (g as HTMLElement).offsetWidth
  g.classList.add('pluck')
  setTimeout(() => g.classList.remove('pluck'), 700)
}

function paintWorld(w: World, mob: boolean): HTMLElement[] {
  const side: Side = mob ? 'center' : w.side
  const ctx: Ctx = { w, mob, side, N: P.makeNoise(hash('land:' + w.id)), pal: palette(w), cx: VW / 2 }
  // the valley sits in the open part of the screen; Mycelium Market keeps its left side for the ring
  if (side !== 'center') ctx.cx = freeX(ctx, w.id === 'shop' ? 0.7 : 0.5)
  VCX = ctx.cx
  const painters: ((g: P.G, layer: HTMLElement, r: Rng) => void)[] = [
    (g, l) => {
      paintMountains(ctx, g)
      if (w.id === 'contact') peakBeacon(ctx, l)
    },
    (g, l, r) => paintFar(ctx, g, l, r),
    (g, _l, r) => paintMid(ctx, g, r),
    (g, l, r) => {
      paintNear(ctx, g, r)
      floraLayer(ctx, l, r)
    },
    (g, l, r) => {
      paintFront(ctx, g, r)
      giantLayer(ctx, l)
    },
  ]
  return painters.map((paint, i) => {
    const lw = document.createElement('div')
    lw.className = 'lw'
    lw.style.setProperty('--d', String(DEPTH[i]))
    lw.style.setProperty('--i', String(i))
    const layer = document.createElement('div')
    layer.className = 'layer'
    const sc = K * DPR * RES[i]
    const cv = P.canvas(VW * sc, VH * sc)
    cv.className = 'paint'
    const g = cv.getContext('2d')!
    g.scale(sc, sc)
    layer.appendChild(cv)
    lw.appendChild(layer)
    paint(g, layer, rng(hash(w.id + ':' + i)))
    return lw
  })
}

function measureView(w: World) {
  const lw = window.innerWidth * 1.06, lh = window.innerHeight * 1.04
  VW = Math.max(420, Math.round((VH * lw) / lh))
  K = lh / VH
  DPR = Math.min(window.devicePixelRatio || 1, 1.25, 2200 / lw)
  return { mob: window.innerWidth < 760, key: `${w.id}:${VW}:${K.toFixed(4)}:${DPR.toFixed(3)}` }
}

function trim() {
  while (cache.size > 3) cache.delete(cache.keys().next().value as string)
}

/** Paint a world ahead of time (called when idle) so travelling there doesn't stall the warp. */
export function prepare(w: World) {
  const { mob, key } = measureView(w)
  if (cache.has(key)) return
  cache.set(key, paintWorld(w, mob))
  trim()
}

export function build(w: World, arrive = false) {
  const { mob, key } = measureView(w)
  let layers = cache.get(key)
  if (layers) {
    cache.delete(key)
    layers.forEach((l) => l.querySelectorAll('.flora').forEach((f) => f.classList.remove('lit', 'sing', 'pluck')))
  } else {
    const t0 = performance.now()
    layers = paintWorld(w, mob)
    if (import.meta.env.DEV) console.debug(`[land] painted ${w.id} in ${Math.round(performance.now() - t0)}ms`)
  }
  cache.set(key, layers)
  trim()
  root.classList.remove('leaving')
  if (arrive && !reducedMotion) root.classList.add('arriving')
  root.replaceChildren(...layers)
  wrappers = layers
  lastPar = ''
  applyParallax()
  flora = []
  if (arrive && !reducedMotion) {
    void root.offsetWidth
    requestAnimationFrame(() => root.classList.remove('arriving'))
    setTimeout(measure, 1400)
  } else requestAnimationFrame(measure)
  emit('land', { worldId: w.id })
}

export function leave() {
  if (!reducedMotion) root.classList.add('leaving')
}

function measure() {
  flora = Array.from(root.querySelectorAll<HTMLElement>('.flora')).map((el) => {
    const li = wrappers.findIndex((wr) => wr.contains(el))
    const b = (el.querySelector('.hit') ?? el).getBoundingClientRect()
    return { el, x: b.left + b.width / 2, y: b.top + b.height / 2, li, px: par.x * DEPTH[li], py: par.y * DEPTH[li], near: 0 }
  })
}

/** The forest "listens": plants near the cursor brighten and open up. */
export function near(mx: number, my: number) {
  for (const fl of flora) {
    const d = DEPTH[fl.li] ?? 1
    const x = fl.x + (par.x * d - fl.px), y = fl.y + (par.y * d - fl.py)
    const dist = Math.hypot(mx - x, my - y)
    const v = Math.round(clamp(1 - dist / 170, 0, 1) * 20) / 20
    if (v !== fl.near) {
      fl.near = v
      fl.el.style.setProperty('--near', String(v))
    }
  }
}

let lastPar = ''
function applyParallax() {
  const k = par.x.toFixed(1) + ',' + par.y.toFixed(1)
  if (k === lastPar) return
  lastPar = k
  wrappers.forEach((wr, i) => {
    wr.style.transform = `translate3d(${(par.x * DEPTH[i]).toFixed(2)}px, ${(par.y * DEPTH[i]).toFixed(2)}px, 0)`
  })
}

export function frame(nx: number, ny: number) {
  if (reducedMotion) return
  par.nx += (nx - par.nx) * 0.06
  par.ny += (ny - par.ny) * 0.06
  par.x = -par.nx * 34
  par.y = -par.ny * 14
  applyParallax()
}

export function all(kind: string) {
  return Array.from(root.querySelectorAll<HTMLElement>(`.flora[data-kind="${kind}"]`))
}
