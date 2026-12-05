/*
  Painterly canvas toolkit. Seeded noise plus hand-built renderers for conifers, leaves, ferns,
  flowers, mushrooms, crystals, planets and the ship. Everything is drawn in code, no images.
*/
import { rng, mix, rgba, clamp, type Rng } from './util'

export type G = CanvasRenderingContext2D

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  return c
}

export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

export function hsl(h: number, s: number, l: number): [number, number, number] {
  s /= 100
  l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0) * 255, f(8) * 255, f(4) * 255]
}

/* ---------- noise ---------- */
export interface Noise {
  n2(x: number, y: number): number
  fbm(x: number, y: number, oct?: number): number
  ridged(x: number, y: number, oct?: number): number
}

export function makeNoise(seed: number): Noise {
  const r = rng(seed)
  const perm = [...Array(256).keys()]
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[perm[i], perm[j]] = [perm[j], perm[i]]
  }
  const p = new Uint8Array(512)
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255]
  const val = new Float32Array(256)
  for (let i = 0; i < 256; i++) val[i] = r()
  const n2 = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const xf = x - xi, yf = y - yi
    const X = xi & 255, Y = yi & 255
    const a = val[p[p[X] + Y]], b = val[p[p[X + 1] + Y]]
    const c = val[p[p[X] + Y + 1]], d = val[p[p[X + 1] + Y + 1]]
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
  // each octave is rotated so the value-noise grid never lines up into visible squares
  const C = Math.cos(0.62), S = Math.sin(0.62)
  const fbm = (x: number, y: number, oct = 5) => {
    let s = 0, a = 0.5, n = 0
    for (let i = 0; i < oct; i++) {
      s += a * n2(x + i * 17.1, y - i * 9.3)
      n += a
      a *= 0.5
      const nx = (x * C - y * S) * 2.03, ny = (x * S + y * C) * 2.03
      x = nx
      y = ny
    }
    return s / n
  }
  const ridged = (x: number, y: number, oct = 5) => {
    let s = 0, a = 0.5, n = 0
    for (let i = 0; i < oct; i++) {
      const v = 1 - Math.abs(n2(x + i * 31.7, y + i * 7.7) * 2 - 1)
      s += a * v * v
      n += a
      a *= 0.5
      const nx = (x * C - y * S) * 2.1, ny = (x * S + y * C) * 2.1
      x = nx
      y = ny
    }
    return s / n
  }
  return { n2, fbm, ridged }
}

/* ---------- light ---------- */
export function glow(g: G, x: number, y: number, r: number, col: string, a: number, sy = 1) {
  if (r <= 0 || a <= 0) return
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.translate(x, y)
  g.scale(1, sy)
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, r)
  gr.addColorStop(0, rgba(col, a))
  gr.addColorStop(0.3, rgba(col, a * 0.4))
  gr.addColorStop(0.65, rgba(col, a * 0.1))
  gr.addColorStop(1, rgba(col, 0))
  g.fillStyle = gr
  g.fillRect(-r, -r, r * 2, r * 2)
  g.restore()
}

/* ---------- conifers ---------- */
export interface PineOpts {
  col: string
  rim?: string
  rimA?: number
  /** -1: light from the left, 1: from the right */
  rimSide?: number
  lw?: number
  /** how far the solid core reaches along each branch (0..1) */
  core?: number
}

/** Conifer silhouette built from solid drooping fronds with serrated, hanging undersides. (x, base) is the foot of the trunk. */
export function pine(g: G, x: number, base: number, h: number, w: number, r: Rng, o: PineOpts) {
  const lw = o.lw ?? Math.max(0.6, h / 360)
  const top = base - h
  const lean = (r() - 0.5) * w * 0.08
  const tiers = Math.round(14 + h / 16)
  const needle = h * 0.028 + 1.5
  const body = new Path2D(), core = new Path2D()
  const L: number[] = [], R: number[] = [], Y: number[] = []
  const lit = o.rimSide ?? 1
  const q = (a: number, c: number, b: number, u: number) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * c + u * u * b
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1)
    const y = top + h * (0.04 + 0.9 * t) + (r() - 0.5) * h * 0.01
    const tx = x + lean * (1 - t)
    const env = Math.pow(t, 0.85) * (0.8 + 0.4 * r())
    for (const s of [-1, 1]) {
      const len = w * (0.08 + 0.92 * env) * (0.75 + 0.45 * r())
      const droop = len * (0.18 + 0.38 * t) * (0.7 + 0.6 * r())
      const thick = Math.max(1.5, len * 0.2) * (0.8 + 0.4 * r())
      const ex = tx + s * len, ey = y + droop
      const mx = tx + s * len * 0.5, my = y - droop * 0.15
      body.moveTo(tx, y - thick * 0.4)
      body.quadraticCurveTo(mx, my - thick * 0.5, ex, ey)
      const n = Math.max(4, Math.round(len / (needle * 0.55)))
      for (let k = n; k >= 0; k--) {
        const u = k / n
        const px = q(tx, mx, ex, u), py = q(y + thick * 0.5, my + thick * 0.4, ey, u)
        const hang = (k % 2 ? needle * (0.55 + 0.55 * r()) : needle * 0.1) * (0.5 + 0.5 * u)
        body.lineTo(px + s * hang * 0.3, py + hang)
      }
      body.closePath()
      const ck = o.core ?? 0.4
      if (s < 0) L.push(tx - len * ck)
      else R.push(tx + len * ck)
    }
    Y.push(y)
  }
  const m = Math.min(L.length, R.length, Y.length)
  if (m > 2) {
    core.moveTo(x + lean, top + h * 0.02)
    for (let i = 0; i < m; i++) core.lineTo(R[i], Y[i] + h * 0.015)
    for (let i = m - 1; i >= 0; i--) core.lineTo(L[i], Y[i] + h * 0.015)
    core.closePath()
  }
  g.strokeStyle = o.col
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.lineWidth = Math.max(1, w * 0.07)
  g.beginPath()
  g.moveTo(x, base + 2)
  g.lineTo(x + lean, top - h * 0.04)
  g.stroke()
  g.fillStyle = o.col
  g.fill(core)
  g.fill(body)
  // seal hairline gaps where overlapping fronds cancel out (they showed up as light diagonal streaks)
  g.lineWidth = Math.max(0.9, lw * 1.1)
  g.stroke(body)
  g.stroke(core)
  if (o.rim) {
    // Soft light on the lit edge of the silhouette. (Stroked rim lines ended up inside the tree,
    // because lower tiers overlap the tips above, and a forest of them read as rain-like hatching.)
    g.save()
    g.globalCompositeOperation = 'source-atop'
    const x0 = x + lit * w * 0.25, x1 = x + lit * w * 1.05
    const lg = g.createLinearGradient(x0, 0, x1, 0)
    lg.addColorStop(0, rgba(o.rim, 0))
    lg.addColorStop(1, rgba(o.rim, (o.rimA ?? 0.5) * 0.45))
    g.fillStyle = lg
    g.fillRect(Math.min(x0, x1), top - h * 0.05, Math.abs(x1 - x0) + w * 0.2, h * 1.1)
    g.restore()
  }
}

/** Bake a handful of pine variants for stamping. Sprites are lit from the right; mirror them for the left. */
export function pineSprites(n: number, h: number, scale: number, seed: number, o: PineOpts & { wf?: number }) {
  const out: { c: HTMLCanvasElement; h: number; w: number; pad: number; tree: number }[] = []
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    const hh = h * (0.8 + r() * 0.4)
    const w = hh * (o.wf ?? 0.3) * (0.85 + r() * 0.3)
    const pad = needlePad(hh)
    const cw = (w * 2 + pad * 2), ch = hh + pad * 2
    const c = canvas(cw * scale, ch * scale)
    const g = c.getContext('2d')!
    g.scale(scale, scale)
    pine(g, cw / 2, ch - pad, hh, w, r, { ...o, rimSide: 1 })
    out.push({ c, h: ch, w: cw, pad, tree: hh })
  }
  return out
}
const needlePad = (h: number) => h * 0.06 + 6

/* ---------- foliage ---------- */
export interface LeafOpts { col: string; col2?: string; rim?: string; rimA?: number; vein?: number; bend?: number }

/** Long pointed leaf with midrib, side veins and a coloured rim light. Grows from (x, y) toward angle (0 = up). */
export function leaf(g: G, x: number, y: number, len: number, wid: number, ang: number, o: LeafOpts) {
  const b = (o.bend ?? 0) * len
  g.save()
  g.translate(x, y)
  g.rotate(ang)
  const p = new Path2D()
  p.moveTo(0, 0)
  p.bezierCurveTo(wid * 0.95, -len * 0.18, wid * 0.8 + b * 0.5, -len * 0.72, b, -len)
  p.bezierCurveTo(-wid * 0.7 + b * 0.5, -len * 0.72, -wid * 0.95, -len * 0.18, 0, 0)
  const gr = g.createLinearGradient(-wid, 0, wid, 0)
  const c2 = o.col2 ?? mix(o.col, '#ffffff', 0.12)
  gr.addColorStop(0, mix(o.col, '#000000', 0.35))
  gr.addColorStop(0.48, o.col)
  gr.addColorStop(0.52, c2)
  gr.addColorStop(1, mix(c2, '#000000', 0.2))
  g.fillStyle = gr
  g.fill(p)
  const vg = g.createLinearGradient(0, 0, 0, -len)
  vg.addColorStop(0, 'rgba(0,0,0,.5)')
  vg.addColorStop(0.5, 'rgba(0,0,0,0)')
  g.fillStyle = vg
  g.fill(p)
  const va = o.vein ?? 0.22
  if (va > 0 && len > 14) {
    g.strokeStyle = rgba(mix(c2, '#ffffff', 0.4), va)
    g.lineWidth = Math.max(0.5, wid * 0.05)
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(b * 0.3, -len * 0.5, b * 0.95, -len * 0.96)
    g.stroke()
    g.lineWidth = Math.max(0.35, wid * 0.025)
    const n = Math.round(clamp(len / 9, 3, 12))
    g.beginPath()
    for (let k = 1; k < n; k++) {
      const t = k / n
      const mx = b * t * t, my = -len * t
      const ww = wid * 0.85 * Math.sin(Math.PI * Math.min(1, t * 1.15))
      g.moveTo(mx, my)
      g.quadraticCurveTo(mx + ww * 0.5, my - len * 0.03, mx + ww, my - len * 0.09)
      g.moveTo(mx, my)
      g.quadraticCurveTo(mx - ww * 0.5, my - len * 0.03, mx - ww, my - len * 0.09)
    }
    g.stroke()
  }
  if (o.rim) {
    g.save()
    g.clip(p)
    g.strokeStyle = rgba(o.rim, o.rimA ?? 0.55)
    g.lineWidth = Math.max(1, wid * 0.22)
    g.stroke(p)
    g.restore()
    g.strokeStyle = rgba(mix(o.rim, '#ffffff', 0.4), (o.rimA ?? 0.55) * 0.7)
    g.lineWidth = Math.max(0.5, wid * 0.04)
    g.stroke(p)
  }
  g.restore()
}

/** Fern frond: a curving rachis lined with leaflets that shrink toward the tip. */
export function fern(g: G, x: number, y: number, len: number, ang: number, curl: number, o: LeafOpts, r: Rng) {
  g.save()
  g.translate(x, y)
  g.rotate(ang)
  const n = Math.round(clamp(len / 7, 8, 26))
  const pts: [number, number, number][] = []
  for (let k = 0; k <= n; k++) {
    const t = k / n
    const a = curl * t * t
    pts.push([Math.sin(a) * len * t * 0.6, -len * t, a])
  }
  g.strokeStyle = mix(o.col, '#000000', 0.3)
  g.lineWidth = Math.max(0.8, len * 0.012)
  g.beginPath()
  pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)))
  g.stroke()
  for (let k = 1; k < n; k++) {
    const t = k / n
    const [px, py, a] = pts[k]
    const ll = len * 0.2 * Math.sin(Math.PI * Math.min(1, 0.15 + t)) * (1 - t * 0.5) * (0.85 + r() * 0.3)
    for (const s of [-1, 1]) {
      leaf(g, px, py, ll, ll * 0.22, a + s * (1.15 - t * 0.3), { ...o, vein: 0.12, bend: s * 0.12 })
    }
  }
  g.restore()
}

/** A batch of grass blades along the bottom of a region. */
export function grass(g: G, x0: number, x1: number, base: number, hMin: number, hMax: number, col: string, r: Rng, density = 1, rim?: string) {
  const blades = new Path2D(), lit = new Path2D()
  for (let x = x0; x < x1; x += (2 + r() * 5) / density) {
    const h = hMin + r() * (hMax - hMin)
    const bend = (r() - 0.5) * h * 0.6
    const w = 1 + h * 0.012
    const p = new Path2D()
    p.moveTo(x - w, base)
    p.quadraticCurveTo(x + bend * 0.3, base - h * 0.6, x + bend, base - h)
    p.quadraticCurveTo(x + bend * 0.3 + w * 0.5, base - h * 0.6, x + w, base)
    blades.addPath(p)
    if (rim && r() < 0.25) lit.addPath(p)
  }
  g.fillStyle = col
  g.fill(blades)
  if (rim) {
    g.fillStyle = rgba(rim, 0.22)
    g.fill(lit)
  }
}

/* ---------- flowers ---------- */
export interface Bloom { c1: string; c2: string; core?: string }

function petalPath(L: number, w: number, tipCurl = 0) {
  const p = new Path2D()
  p.moveTo(-w * 0.1, 0)
  p.bezierCurveTo(-w * 0.6, -L * 0.22, -w * 0.5 + tipCurl, -L * 0.72, tipCurl, -L)
  p.bezierCurveTo(w * 0.5 + tipCurl, -L * 0.72, w * 0.6, -L * 0.22, w * 0.1, 0)
  p.closePath()
  return p
}

/** Paint one petal in local space (pointing up). dark: 0..1 extra shade for petals at the back. */
function petal(g: G, L: number, w: number, b: Bloom, dark: number, r: Rng, curl = 0) {
  const p = petalPath(L, w, curl)
  const core = b.core ?? '#ffd84a'
  g.save()
  g.shadowColor = 'rgba(0,0,0,.55)'
  g.shadowBlur = L * 0.14
  g.shadowOffsetY = L * 0.03
  const gr = g.createLinearGradient(0, 0, 0, -L)
  gr.addColorStop(0, mix(core, '#ffffff', 0.35))
  gr.addColorStop(0.18, mix(core, b.c1, 0.55))
  gr.addColorStop(0.45, b.c1)
  gr.addColorStop(0.82, mix(b.c1, b.c2, 0.55))
  gr.addColorStop(1, mix(b.c2, '#ffffff', 0.35))
  g.fillStyle = gr
  g.fill(p)
  g.restore()
  // form shading across the petal
  const sg = g.createLinearGradient(-w * 0.5, 0, w * 0.5, 0)
  sg.addColorStop(0, `rgba(12,0,24,${0.42 + dark * 0.3})`)
  sg.addColorStop(0.45, `rgba(12,0,24,${dark * 0.35})`)
  sg.addColorStop(0.6, 'rgba(255,255,255,0.06)')
  sg.addColorStop(1, `rgba(12,0,24,${0.2 + dark * 0.3})`)
  g.fillStyle = sg
  g.fill(p)
  // veins
  g.save()
  g.clip(p)
  g.strokeStyle = 'rgba(255,255,255,.2)'
  g.lineWidth = Math.max(0.4, L * 0.006)
  g.beginPath()
  const nv = 7
  for (let j = 0; j < nv; j++) {
    const u = (j / (nv - 1) - 0.5) * 2
    g.moveTo(u * w * 0.04, -L * 0.04)
    g.quadraticCurveTo(u * w * 0.34 + (r() - 0.5) * w * 0.05, -L * 0.5, u * w * 0.08 + curl, -L * 0.94)
  }
  g.stroke()
  // inner luminous rim
  g.strokeStyle = rgba(mix(b.c1, '#ffffff', 0.6), 0.5 - dark * 0.25)
  g.lineWidth = Math.max(0.8, L * 0.035)
  g.stroke(p)
  g.restore()
  g.strokeStyle = rgba(mix(b.c2, '#ffffff', 0.65), 0.65 - dark * 0.3)
  g.lineWidth = Math.max(0.4, L * 0.008)
  g.stroke(p)
}

function stamens(g: G, cx: number, cy: number, R: number, b: Bloom, r: Rng, n: number, sy = 0.5) {
  const core = b.core ?? '#ffd84a'
  glow(g, cx, cy, R * 3.2, core, 0.55, 0.8)
  g.strokeStyle = rgba(mix(core, '#ffffff', 0.2), 0.9)
  g.lineWidth = Math.max(0.5, R * 0.035)
  g.lineCap = 'round'
  const tips: [number, number][] = []
  g.beginPath()
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + r() * 0.2
    const d = R * (0.7 + r() * 0.5)
    const bx = cx + Math.cos(a) * R * 0.5, by = cy + Math.sin(a) * R * 0.5 * sy
    const tx = cx + Math.cos(a) * d * 1.5, ty = cy + Math.sin(a) * d * sy - R * (0.7 + r() * 0.7)
    g.moveTo(bx, by)
    g.quadraticCurveTo((bx + tx) / 2, ty + R * 0.3, tx, ty)
    tips.push([tx, ty])
  }
  g.stroke()
  // seed pod
  const pg = g.createRadialGradient(cx, cy - R * 0.2, 0, cx, cy, R * 0.75)
  pg.addColorStop(0, '#fffbe0')
  pg.addColorStop(0.5, mix(core, '#ffffff', 0.3))
  pg.addColorStop(1, mix(core, '#c05a00', 0.5))
  g.fillStyle = pg
  g.beginPath()
  g.ellipse(cx, cy, R * 0.7, R * 0.7 * sy * 1.2, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#ffffff'
  for (const [tx, ty] of tips) {
    g.beginPath()
    g.arc(tx, ty, Math.max(0.6, R * 0.07), 0, Math.PI * 2)
    g.fill()
  }
}

/** Lotus / water lily seen at three-quarter view: rings of pointed petals rising into a cup. Centre at (cx, cy). */
export function lotus(g: G, cx: number, cy: number, R: number, b: Bloom, r: Rng, rings = 4) {
  const defs = [
    { n: 10, len: 1, lift: 0.12, w: 0.36 },
    { n: 9, len: 0.86, lift: 0.42, w: 0.36 },
    { n: 7, len: 0.7, lift: 0.75, w: 0.38 },
    { n: 6, len: 0.5, lift: 1.05, w: 0.42 },
  ].slice(0, rings)
  type Pe = { key: number; a: number; L: number; w: number; dark: number; ri: number }
  const petals: (Pe | null)[] = []
  defs.forEach((d, ri) => {
    for (let k = 0; k < d.n; k++) {
      const a = (k / d.n) * Math.PI * 2 + ri * 0.37 + (r() - 0.5) * 0.18
      const dz = Math.sin(a)
      const vx = Math.cos(a) * (1 - d.lift * 0.3), vy = -d.lift * 0.95 + dz * 0.42
      const fl = Math.hypot(vx, vy)
      petals.push({
        key: dz * (defs.length - ri) + ri * 0.001,
        a: Math.atan2(vy, vx) + Math.PI / 2,
        L: R * d.len * (0.68 + 0.32 * Math.min(1, fl)) * (0.9 + r() * 0.2),
        w: R * d.len * d.w * (0.9 + r() * 0.2),
        dark: clamp(-dz * 0.6, 0, 0.6) + (ri === 0 ? 0.1 : 0),
        ri,
      })
    }
  })
  const list = petals.filter(Boolean) as Pe[]
  list.sort((p, q) => p.key - q.key)
  glow(g, cx, cy - R * 0.2, R * 1.7, b.c1, 0.32)
  let centreDone = false
  for (const pe of list) {
    if (!centreDone && pe.key > 0.05) {
      stamens(g, cx, cy - R * 0.12, R * 0.22, b, r, 34)
      centreDone = true
    }
    g.save()
    g.translate(cx, cy)
    g.rotate(pe.a)
    petal(g, pe.L, pe.w, b, pe.dark, r, (r() - 0.5) * pe.w * 0.1)
    g.restore()
  }
  if (!centreDone) stamens(g, cx, cy - R * 0.12, R * 0.22, b, r, 34)
  glow(g, cx, cy - R * 0.15, R * 0.75, b.core ?? '#ffd84a', 0.35)
}

/** Star flower (aster): many slim petals around a golden disc, tilted toward the viewer. */
export function aster(g: G, cx: number, cy: number, R: number, b: Bloom, r: Rng, tilt = 0.7, rot = 0) {
  glow(g, cx, cy, R * 1.9, b.c1, 0.3, tilt)
  g.save()
  g.translate(cx, cy)
  g.scale(1, tilt)
  g.rotate(rot)
  const n = 16 + Math.floor(r() * 8)
  for (const layer of [0, 1]) {
    for (let k = 0; k < n; k++) {
      const a = ((k + layer * 0.5) / n) * Math.PI * 2 + (r() - 0.5) * 0.08
      g.save()
      g.rotate(a)
      const L = R * (layer ? 0.82 : 1) * (0.88 + r() * 0.2)
      petal(g, L, L * 0.2, b, layer ? 0 : 0.35, r)
      g.restore()
    }
  }
  g.restore()
  // golden disc with florets
  const core = b.core ?? '#ffd84a'
  const dr = R * 0.24
  const dg = g.createRadialGradient(cx - dr * 0.3, cy - dr * 0.3 * tilt, 0, cx, cy, dr)
  dg.addColorStop(0, '#fff6c9')
  dg.addColorStop(0.55, core)
  dg.addColorStop(1, mix(core, '#7a2a00', 0.55))
  g.fillStyle = dg
  g.beginPath()
  g.ellipse(cx, cy, dr, dr * tilt, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(255,255,230,.85)'
  for (let k = 0; k < 40; k++) {
    const a = k * 2.39996, d = Math.sqrt(k / 40) * dr * 0.92
    g.beginPath()
    g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * tilt, Math.max(0.35, dr * 0.05), 0, Math.PI * 2)
    g.fill()
  }
  glow(g, cx, cy, dr * 2.4, core, 0.45, tilt)
}

/** Lily: six broad recurved petals with freckles and long stamens. */
export function lily(g: G, cx: number, cy: number, R: number, b: Bloom, r: Rng) {
  glow(g, cx, cy - R * 0.2, R * 1.8, b.c1, 0.3)
  const order = [3, 2, 4, 1, 5, 0]
  for (const k of order) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2 + (r() - 0.5) * 0.15
    const dz = Math.sin(a + Math.PI / 2)
    const vx = Math.cos(a), vy = Math.sin(a) * 0.55 - 0.35
    g.save()
    g.translate(cx, cy)
    g.rotate(Math.atan2(vy, vx) + Math.PI / 2)
    const L = R * (0.85 + 0.15 * Math.hypot(vx, vy)) * (0.92 + r() * 0.16)
    petal(g, L, L * 0.42, b, clamp(-dz * 0.4, 0, 0.4), r, (k % 2 ? 1 : -1) * L * 0.06)
    // freckles
    g.fillStyle = rgba(mix(b.c1, '#2a0010', 0.7), 0.6)
    for (let s = 0; s < 9; s++) {
      g.beginPath()
      g.arc((r() - 0.5) * L * 0.18, -L * (0.12 + r() * 0.3), Math.max(0.4, L * 0.016), 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }
  // stamens
  const core = b.core ?? '#ffe08a'
  g.strokeStyle = rgba(mix(core, '#ffffff', 0.4), 0.9)
  g.lineWidth = Math.max(0.5, R * 0.018)
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI / 2 + (k - 2.5) * 0.28
    const tx = cx + Math.cos(a) * R * 0.75, ty = cy + Math.sin(a) * R * 0.75
    g.beginPath()
    g.moveTo(cx, cy)
    g.quadraticCurveTo(cx + (tx - cx) * 0.4, ty + R * 0.2, tx, ty)
    g.stroke()
    g.fillStyle = mix(core, '#ff7a00', 0.4)
    g.beginPath()
    g.ellipse(tx, ty, R * 0.06, R * 0.03, a, 0, Math.PI * 2)
    g.fill()
  }
  glow(g, cx, cy - R * 0.1, R * 0.6, core, 0.4)
}

/** Stem with a leaf or two, from (x, base) up to (tx, ty). */
export function stem(g: G, x: number, base: number, tx: number, ty: number, col: string, wid: number, r: Rng, leaves = 2, rim?: string) {
  g.strokeStyle = col
  g.lineWidth = wid
  g.lineCap = 'round'
  const mx = (x + tx) / 2 + (r() - 0.5) * Math.abs(base - ty) * 0.25
  g.beginPath()
  g.moveTo(x, base)
  g.quadraticCurveTo(mx, (base + ty) / 2, tx, ty)
  g.stroke()
  const H = base - ty
  for (let k = 0; k < leaves; k++) {
    const t = 0.25 + k * 0.25 + r() * 0.1
    const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx + t * t * tx
    const py = base - H * t
    const s = k % 2 ? 1 : -1
    leaf(g, px, py, H * 0.42, H * 0.08, s * (0.9 + r() * 0.4), { col: mix(col, '#1d6b4a', 0.4), rim, rimA: 0.35, bend: s * 0.15 })
  }
}

/** Foxglove spire: hanging glowing bells that shrink into buds at the tip. */
export function spire(g: G, x: number, base: number, h: number, size: number, col: string, r: Rng, stemCol: string) {
  const sway = (r() - 0.5) * h * 0.12
  const at = (t: number): [number, number] => [x + sway * t * t, base - h * t]
  g.strokeStyle = stemCol
  g.lineWidth = Math.max(1.2, size * 0.14)
  g.beginPath()
  for (let k = 0; k <= 20; k++) {
    const [px, py] = at(k / 20)
    k ? g.lineTo(px, py) : g.moveTo(px, py)
  }
  g.stroke()
  for (let k = 0; k < 3; k++) {
    const s = k % 2 ? 1 : -1
    leaf(g, x, base, h * (0.28 - k * 0.05), size * 0.9, s * (0.5 + k * 0.25), { col: mix(stemCol, '#1d6b4a', 0.4), rim: col, rimA: 0.3, bend: s * 0.2 })
  }
  glow(g, x + sway * 0.4, base - h * 0.6, h * 0.55, col, 0.22, 1.4)
  const n = 11
  for (let i = 0; i < n; i++) {
    const t = 0.32 + (i / (n - 1)) * 0.66
    const [px, py] = at(t)
    const s = i % 2 ? 1 : -1
    const sz = size * (1.15 - t * 0.75)
    if (t > 0.88) {
      g.fillStyle = mix(col, '#2a0a3a', 0.35)
      g.beginPath()
      g.ellipse(px + s * sz * 0.4, py, sz * 0.35, sz * 0.5, 0, 0, Math.PI * 2)
      g.fill()
      continue
    }
    g.save()
    g.translate(px + s * sz * 0.35, py)
    g.rotate(s * (0.5 + r() * 0.3))
    // bell
    const bell = new Path2D()
    bell.moveTo(-sz * 0.22, -sz * 0.1)
    bell.bezierCurveTo(-sz * 0.35, sz * 0.5, -sz * 0.6, sz * 0.95, -sz * 0.55, sz * 1.15)
    bell.quadraticCurveTo(0, sz * 1.35, sz * 0.55, sz * 1.15)
    bell.bezierCurveTo(sz * 0.6, sz * 0.95, sz * 0.35, sz * 0.5, sz * 0.22, -sz * 0.1)
    bell.closePath()
    const bg = g.createLinearGradient(-sz * 0.6, 0, sz * 0.6, 0)
    bg.addColorStop(0, mix(col, '#1a0028', 0.55))
    bg.addColorStop(0.55, col)
    bg.addColorStop(1, mix(col, '#ffffff', 0.35))
    g.fillStyle = bg
    g.fill(bell)
    g.fillStyle = rgba(mix(col, '#ffffff', 0.75), 0.95)
    g.beginPath()
    g.ellipse(0, sz * 1.18, sz * 0.48, sz * 0.14, 0, 0, Math.PI * 2)
    g.fill()
    g.restore()
    glow(g, px + s * sz * 0.35, py + sz, sz * 1.4, col, 0.3)
  }
}

/** Glowing mushroom with a translucent cap. (x, base) is the foot. */
export function shroom(g: G, x: number, base: number, w: number, h: number, col: string, r: Rng, lean = 0) {
  const tx = x + lean * h, ty = base - h
  // stem
  const sg = g.createLinearGradient(x - w * 0.2, 0, x + w * 0.2, 0)
  sg.addColorStop(0, '#6c6a8c')
  sg.addColorStop(0.5, mix('#f4f0ff', col, 0.18))
  sg.addColorStop(1, '#8a86a8')
  g.fillStyle = sg
  g.beginPath()
  g.moveTo(x - w * 0.2, base)
  g.quadraticCurveTo(x - w * 0.1 + lean * h * 0.4, base - h * 0.5, tx - w * 0.11, ty)
  g.lineTo(tx + w * 0.11, ty)
  g.quadraticCurveTo(x + w * 0.1 + lean * h * 0.4, base - h * 0.5, x + w * 0.2, base)
  g.closePath()
  g.fill()
  glow(g, tx, ty, w * 2.6, col, 0.45, 0.85)
  // cap
  const cap = new Path2D()
  cap.moveTo(tx - w, ty + w * 0.05)
  cap.bezierCurveTo(tx - w * 0.98, ty - w * 0.75, tx - w * 0.45, ty - w * 0.95, tx, ty - w * 0.95)
  cap.bezierCurveTo(tx + w * 0.45, ty - w * 0.95, tx + w * 0.98, ty - w * 0.75, tx + w, ty + w * 0.05)
  cap.quadraticCurveTo(tx, ty - w * 0.18, tx - w, ty + w * 0.05)
  const cg = g.createRadialGradient(tx - w * 0.25, ty - w * 0.1, w * 0.05, tx, ty - w * 0.3, w * 1.1)
  cg.addColorStop(0, mix(col, '#ffffff', 0.75))
  cg.addColorStop(0.35, mix(col, '#ffffff', 0.25))
  cg.addColorStop(0.75, col)
  cg.addColorStop(1, mix(col, '#2a0410', 0.5))
  g.fillStyle = cg
  g.fill(cap)
  // gills glowing under the rim
  g.strokeStyle = rgba(mix(col, '#ffffff', 0.6), 0.75)
  g.lineWidth = Math.max(0.6, w * 0.05)
  g.beginPath()
  g.moveTo(tx - w * 0.92, ty + w * 0.04)
  g.quadraticCurveTo(tx, ty - w * 0.12, tx + w * 0.92, ty + w * 0.04)
  g.stroke()
  // speckles and gloss
  g.fillStyle = 'rgba(255,250,235,.55)'
  for (let k = 0; k < 7; k++) {
    const a = Math.PI + r() * Math.PI, d = r() * 0.7
    g.beginPath()
    g.ellipse(tx + Math.cos(a) * w * d, ty - w * 0.35 + Math.sin(a) * w * 0.5 * d, w * (0.04 + r() * 0.05), w * 0.03, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = 'rgba(255,255,255,.35)'
  g.lineWidth = Math.max(0.6, w * 0.06)
  g.beginPath()
  g.ellipse(tx - w * 0.1, ty - w * 0.45, w * 0.6, w * 0.4, 0, Math.PI * 1.1, Math.PI * 1.55)
  g.stroke()
}

/** Cluster of hexagonal crystals with lit facets. */
export function crystal(g: G, x: number, base: number, size: number, col: string, r: Rng) {
  glow(g, x, base - size * 0.6, size * 1.6, col, 0.35)
  const n = 3 + Math.floor(r() * 3)
  for (let i = 0; i < n; i++) {
    const w = size * (0.16 + r() * 0.12), h = size * (0.6 + r() * 0.9)
    const rot = (i - (n - 1) / 2) * 0.28 + (r() - 0.5) * 0.2
    g.save()
    g.translate(x + (i - (n - 1) / 2) * size * 0.12, base)
    g.rotate(rot)
    const faces: [string, number, number][] = [
      [mix(col, '#0a0020', 0.6), -w, -w * 0.35],
      [mix(col, '#ffffff', 0.05), -w * 0.35, w * 0.35],
      [mix(col, '#ffffff', 0.45), w * 0.35, w],
    ]
    for (const [fc, a, b] of faces) {
      const fg = g.createLinearGradient(0, 0, 0, -h)
      fg.addColorStop(0, mix(fc, '#000000', 0.45))
      fg.addColorStop(1, fc)
      g.fillStyle = fg
      g.beginPath()
      g.moveTo(a, 0)
      g.lineTo(a, -h)
      g.lineTo(0, -h - w * 1.4)
      g.lineTo(b, -h)
      g.lineTo(b, 0)
      g.closePath()
      g.fill()
    }
    g.strokeStyle = rgba(mix(col, '#ffffff', 0.7), 0.6)
    g.lineWidth = Math.max(0.5, w * 0.06)
    g.beginPath()
    g.moveTo(-w * 0.35, 0)
    g.lineTo(-w * 0.35, -h)
    g.lineTo(0, -h - w * 1.4)
    g.moveTo(w * 0.35, 0)
    g.lineTo(w * 0.35, -h)
    g.lineTo(0, -h - w * 1.4)
    g.stroke()
    g.restore()
    glow(g, x + (i - (n - 1) / 2) * size * 0.12 + Math.sin(rot) * h, base - Math.cos(rot) * h, w * 2.2, col, 0.4)
  }
}

/* ---------- sky bodies ---------- */
export interface BodySpec { r: number; hue: number; type: 'gas' | 'moon' | 'ice'; ring?: boolean; seed: number }

/** Shaded planet / moon sprite, lit per pixel with a noise-textured surface and an atmosphere rim. */
export function body(spec: BodySpec, scale: number): HTMLCanvasElement {
  const { r: R, hue, type } = spec
  const pad = spec.ring ? 2.5 : 1.6
  const size = R * pad * 2
  const c = canvas(size * scale, size * scale)
  const g = c.getContext('2d')!
  const N = makeNoise(spec.seed)
  const rr = rng(spec.seed + 1)
  const S = c.width, cx = S / 2, rp = R * scale
  // halo
  const atm = hsl(hue - 8, 95, 68)
  const atmHex = '#' + atm.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
  glow(g, cx, cx, rp * 1.55, atmHex, 0.3)
  const ringPass = (front: boolean) => {
    if (!spec.ring) return
    g.save()
    g.translate(cx, cx)
    g.rotate(-0.32)
    g.beginPath()
    if (front) g.rect(-S, 0, S * 2, S)
    else g.rect(-S, -S, S * 2, S)
    g.clip()
    for (let k = 0; k < 60; k++) {
      const t = k / 60
      const rad = rp * (1.35 + t * 1.0)
      const a = (0.12 + N.n2(t * 18, 3.3) * 0.5) * (1 - Math.abs(t - 0.45) * 1.2)
      if (a <= 0.02) continue
      const col = hsl(hue + 20 + t * 30, 45, 62 + t * 18)
      g.strokeStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${a})`
      g.lineWidth = rp * 0.02
      g.beginPath()
      g.ellipse(0, 0, rad, rad * 0.22, 0, 0, Math.PI * 2)
      g.stroke()
    }
    g.restore()
  }
  ringPass(false)

  const img = g.getImageData(0, 0, S, S)
  const d = img.data
  const L = [-0.55, -0.5, 0.67]
  const ll = Math.hypot(L[0], L[1], L[2])
  L[0] /= ll; L[1] /= ll; L[2] /= ll
  const craters = type === 'moon' ? [...Array(46)].map(() => {
    const a = rr() * Math.PI * 2, dd = Math.sqrt(rr()) * 0.95
    return { x: Math.cos(a) * dd, y: Math.sin(a) * dd, r: 0.025 + rr() * rr() * 0.17 }
  }) : []
  const base = type === 'moon' ? hsl(hue, 30, 66) : type === 'ice' ? hsl(hue, 70, 52) : hsl(hue, 65, 50)
  const light = type === 'moon' ? hsl(hue - 10, 35, 84) : hsl(hue - 12, 80, 78)
  const deep = type === 'moon' ? hsl(hue + 10, 30, 34) : hsl(hue + 18, 75, 22)
  const amb = hsl(hue + 40, 80, 40)
  const x0 = Math.floor(cx - rp - 2), x1 = Math.ceil(cx + rp + 2)
  for (let py = x0; py < x1; py++) {
    for (let px = x0; px < x1; px++) {
      const nx = (px + 0.5 - cx) / rp, ny = (py + 0.5 - cx) / rp
      const q = nx * nx + ny * ny
      if (q > 1.02) continue
      const edge = clamp((1 - Math.sqrt(q)) * rp + 0.5, 0, 1)
      const nz = Math.sqrt(Math.max(0, 1 - q))
      const lon = Math.atan2(nx, nz), lat = Math.asin(clamp(ny, -1, 1))
      let tone: number, mixL: number
      if (type === 'moon') {
        const mare = N.fbm(lon * 1.6 + 3, lat * 1.6, 5)
        tone = 0.55 + (N.fbm(lon * 6, lat * 6, 4) - 0.5) * 0.35 - smooth(0.48, 0.62, mare) * 0.3
        let shade = 0
        for (const k of craters) {
          const dx = nx - k.x, dy = ny - k.y
          const dist = Math.sqrt(dx * dx + dy * dy) / k.r
          if (dist > 1.25) continue
          if (dist < 1) shade += ((dx * L[0] + dy * L[1]) / k.r) * 0.35 * (1 - dist * 0.4) - 0.08
          else shade += -((dx * L[0] + dy * L[1]) / k.r) * 0.25 * (1.25 - dist) * 4
        }
        tone = clamp(tone + shade, 0, 1)
        mixL = tone
      } else {
        const warp = N.fbm(lon * 2.2, lat * 5, 5)
        const band = Math.sin(lat * (type === 'ice' ? 9 : 13) + warp * 5.5 + N.fbm(lon * 4, lat * 14, 3) * 1.5)
        tone = 0.5 + band * 0.32 + (N.fbm(lon * 8, lat * 18, 3) - 0.5) * 0.3
        if (type === 'ice') {
          // storm
          const sx = lon - 0.35, sy = lat - 0.32
          const sd = Math.sqrt(sx * sx * 0.6 + sy * sy * 2.6)
          if (sd < 0.28) tone += Math.sin(sd * 40 - Math.atan2(sy, sx) * 2) * 0.18 * (1 - sd / 0.28)
        }
        mixL = clamp(tone, 0, 1)
      }
      const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2])
      const lit = Math.pow(diff, 0.85)
      const rim = Math.pow(1 - nz, 3)
      let cr: number, cg: number, cb: number
      if (mixL < 0.5) {
        const t = mixL * 2
        cr = deep[0] + (base[0] - deep[0]) * t; cg = deep[1] + (base[1] - deep[1]) * t; cb = deep[2] + (base[2] - deep[2]) * t
      } else {
        const t = (mixL - 0.5) * 2
        cr = base[0] + (light[0] - base[0]) * t; cg = base[1] + (light[1] - base[1]) * t; cb = base[2] + (light[2] - base[2]) * t
      }
      const k = 0.05 + lit * 1.05
      cr = cr * k + amb[0] * 0.07 * (1 - lit) + atm[0] * rim * (0.25 + lit * 0.9)
      cg = cg * k + amb[1] * 0.07 * (1 - lit) + atm[1] * rim * (0.25 + lit * 0.9)
      cb = cb * k + amb[2] * 0.07 * (1 - lit) + atm[2] * rim * (0.25 + lit * 0.9)
      const i = (py * S + px) * 4
      const a = edge
      d[i] = d[i] * (1 - a) + Math.min(255, cr) * a
      d[i + 1] = d[i + 1] * (1 - a) + Math.min(255, cg) * a
      d[i + 2] = d[i + 2] * (1 - a) + Math.min(255, cb) * a
      d[i + 3] = Math.max(d[i + 3], a * 255)
    }
  }
  g.putImageData(img, 0, 0)
  // thin bright atmosphere on the lit limb
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.strokeStyle = `rgba(${atm[0] | 0},${atm[1] | 0},${atm[2] | 0},.55)`
  g.lineWidth = Math.max(1, rp * 0.022)
  g.shadowColor = `rgba(${atm[0] | 0},${atm[1] | 0},${atm[2] | 0},.9)`
  g.shadowBlur = rp * 0.08
  g.beginPath()
  g.arc(cx, cx, rp * 0.995, Math.PI * 0.72, Math.PI * 1.78)
  g.stroke()
  g.restore()
  ringPass(true)
  return c
}

/** Per-pixel nebula: domain-warped noise in a diagonal band, coloured from the world's hues, with dark dust lanes. */
export function nebula(w: number, h: number, hues: number[], seed: number, band: { y0: number; y1: number; width: number }) {
  const c = canvas(w, h)
  const g = c.getContext('2d')!
  const img = g.createImageData(c.width, c.height)
  const d = img.data
  const N = makeNoise(seed)
  const cols = hues.slice(0, 4).map((hh, i) => hsl(hh, 90, i === 0 ? 50 : 56))
  while (cols.length < 3) cols.push(cols[0])
  const W = c.width, H = c.height
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H
      const nx = u * 3.4, ny = v * 2.2
      const q1 = N.fbm(nx, ny, 4), q2 = N.fbm(nx + 5.2, ny + 1.3, 4)
      const dens = N.fbm(nx + 2.4 * q1, ny + 2.4 * q2, 6)
      const by = band.y0 + (band.y1 - band.y0) * u + Math.sin(u * 5 + 1) * 0.05
      const dist = (v - by) / band.width
      const mask = Math.exp(-dist * dist) * 0.9 + 0.1
      let val = smooth(0.28, 0.78, dens) * mask
      const dust = N.ridged(nx * 2.4 + q1 * 1.5, ny * 2.4 + q2, 5)
      val *= 1 - 0.75 * smooth(0.5, 0.85, dust) * mask
      const fil = smooth(0.62, 0.95, N.ridged(nx * 1.4 + q2 * 2, ny * 1.4 + q1 * 2, 5)) * mask * 0.5
      val = clamp(val + fil * 0.45, 0, 1)
      const k = N.fbm(nx * 0.7 + 11, ny * 0.7 + 3, 3) * 2.2 - 0.45
      const ci = clamp(Math.floor(k * (cols.length - 1)), 0, cols.length - 2)
      const t = clamp(k * (cols.length - 1) - ci, 0, 1)
      const A = cols[ci], B = cols[ci + 1]
      const b = Math.min(1.15, Math.pow(val, 1.35) * 2.1)
      const hot = smooth(0.6, 0.98, val) * 0.3
      const i = (y * W + x) * 4
      d[i] = Math.min(255, (A[0] + (B[0] - A[0]) * t) * b + 255 * hot * b)
      d[i + 1] = Math.min(255, (A[1] + (B[1] - A[1]) * t) * b + 235 * hot * b)
      d[i + 2] = Math.min(255, (A[2] + (B[2] - A[2]) * t) * b + 255 * hot * b)
      d[i + 3] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

/* ---------- the ship ---------- */
/** Metallic saucer with grooved rings, rim lights, a glass dome and a glowing emitter. W x H in px. */
export function ufo(g: G, W: number, H: number) {
  const cx = W / 2, cy = H * 0.5, rx = W * 0.47, ry = H * 0.15
  // underside emitter glow
  glow(g, cx, cy + ry * 1.0, rx * 0.55, '#7fe8ff', 0.55, 0.45)
  // lower hull
  const lg = g.createLinearGradient(0, cy, 0, cy + ry * 1.5)
  lg.addColorStop(0, '#3a4364')
  lg.addColorStop(1, '#0d1122')
  g.fillStyle = lg
  g.beginPath()
  g.ellipse(cx, cy + ry * 0.45, rx * 0.62, ry * 0.85, 0, 0, Math.PI * 2)
  g.fill()
  // emitter ring
  g.strokeStyle = 'rgba(160,240,255,.9)'
  g.lineWidth = H * 0.018
  g.shadowColor = '#7fe8ff'
  g.shadowBlur = H * 0.08
  g.beginPath()
  g.ellipse(cx, cy + ry * 0.95, rx * 0.26, ry * 0.32, 0, 0, Math.PI * 2)
  g.stroke()
  g.fillStyle = 'rgba(230,252,255,.95)'
  g.beginPath()
  g.ellipse(cx, cy + ry * 0.98, rx * 0.12, ry * 0.15, 0, 0, Math.PI * 2)
  g.fill()
  g.shadowBlur = 0
  // main disc
  const dg = g.createLinearGradient(0, cy - ry, 0, cy + ry)
  dg.addColorStop(0, '#d7def5')
  dg.addColorStop(0.35, '#8a95bb')
  dg.addColorStop(0.62, '#3c4566')
  dg.addColorStop(1, '#141a30')
  g.fillStyle = dg
  g.beginPath()
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  g.fill()
  // horizontal metallic sheen
  const sh = g.createLinearGradient(cx - rx, 0, cx + rx, 0)
  sh.addColorStop(0, 'rgba(0,0,0,.45)')
  sh.addColorStop(0.3, 'rgba(255,255,255,.08)')
  sh.addColorStop(0.42, 'rgba(255,255,255,.3)')
  sh.addColorStop(0.55, 'rgba(255,255,255,.04)')
  sh.addColorStop(1, 'rgba(0,0,0,.5)')
  g.fillStyle = sh
  g.beginPath()
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  g.fill()
  // grooves
  for (const [k, a] of [[0.86, 0.35], [0.7, 0.3], [0.55, 0.28]] as const) {
    g.strokeStyle = `rgba(10,14,30,${a + 0.2})`
    g.lineWidth = Math.max(1, H * 0.01)
    g.beginPath()
    g.ellipse(cx, cy - ry * (1 - k) * 0.25, rx * k, ry * k, 0, 0, Math.PI * 2)
    g.stroke()
    g.strokeStyle = `rgba(230,240,255,${a})`
    g.lineWidth = Math.max(0.6, H * 0.006)
    g.beginPath()
    g.ellipse(cx, cy - ry * (1 - k) * 0.25 + H * 0.008, rx * k, ry * k, 0, 0.1, Math.PI - 0.1)
    g.stroke()
  }
  // panel seams
  g.strokeStyle = 'rgba(10,14,30,.35)'
  g.lineWidth = Math.max(0.6, H * 0.006)
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2
    g.beginPath()
    g.moveTo(cx + Math.cos(a) * rx * 0.56, cy + Math.sin(a) * ry * 0.56 - ry * 0.1)
    g.lineTo(cx + Math.cos(a) * rx * 0.86, cy + Math.sin(a) * ry * 0.86 - ry * 0.04)
    g.stroke()
  }
  // rim edge highlight
  g.strokeStyle = 'rgba(200,230,255,.55)'
  g.lineWidth = Math.max(1, H * 0.012)
  g.beginPath()
  g.ellipse(cx, cy, rx, ry, 0, 0.05, Math.PI - 0.05)
  g.stroke()
  // rim lights
  const n = 18
  for (let k = 0; k < n; k++) {
    const a = 0.12 + (k / (n - 1)) * (Math.PI - 0.24)
    const lx = cx + Math.cos(a) * rx * 0.93, ly = cy + Math.sin(a) * ry * 0.93
    const col = k % 3 === 1 ? '#ff6ad5' : '#6ff2ff'
    glow(g, lx, ly, H * 0.07, col, 0.8)
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.arc(lx, ly, Math.max(0.8, H * 0.012), 0, Math.PI * 2)
    g.fill()
  }
  // dome
  const dr = rx * 0.3, dh = ry * 2.2, dy = cy - ry * 0.45
  g.save()
  g.beginPath()
  g.ellipse(cx, dy, dr, dh, 0, Math.PI, Math.PI * 2)
  g.closePath()
  const gg = g.createRadialGradient(cx - dr * 0.3, dy - dh * 0.6, dr * 0.05, cx, dy, dr * 1.4)
  gg.addColorStop(0, 'rgba(230,250,255,.95)')
  gg.addColorStop(0.3, 'rgba(110,200,255,.75)')
  gg.addColorStop(0.75, 'rgba(40,70,150,.85)')
  gg.addColorStop(1, 'rgba(15,20,60,.95)')
  g.fillStyle = gg
  g.fill()
  g.clip()
  glow(g, cx, dy - dh * 0.2, dr * 0.9, '#9ff6ff', 0.6)
  g.strokeStyle = 'rgba(255,255,255,.55)'
  g.lineWidth = Math.max(1, H * 0.012)
  g.beginPath()
  g.ellipse(cx - dr * 0.1, dy - dh * 0.05, dr * 0.75, dh * 0.8, 0, Math.PI * 1.15, Math.PI * 1.45)
  g.stroke()
  g.restore()
  g.strokeStyle = 'rgba(200,225,255,.6)'
  g.lineWidth = Math.max(1, H * 0.014)
  g.beginPath()
  g.ellipse(cx, dy, dr * 1.08, ry * 0.32, 0, 0, Math.PI * 2)
  g.stroke()
}
