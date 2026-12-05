/* Generative mandala/nebula art — stand-in tiles for the Visuals gallery. */
import { rng } from './util'

export function drawArt(cv: HTMLCanvasElement, seed: number, size: number) {
  const r = rng(seed * 7919 + 13)
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  cv.width = Math.round(size * dpr)
  cv.height = Math.round(size * dpr)
  const c = cv.getContext('2d')!
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  const h1 = r() * 360, h2 = (h1 + 70 + r() * 160) % 360, h3 = (h1 + 180) % 360
  const cx = size / 2, cy = size / 2

  const bg = c.createRadialGradient(cx, cy, 0, cx, cy, size * 0.75)
  bg.addColorStop(0, `hsl(${h1},70%,16%)`)
  bg.addColorStop(1, `hsl(${h2},80%,4%)`)
  c.fillStyle = bg
  c.fillRect(0, 0, size, size)

  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 9; i++) {
    const x = r() * size, y = r() * size, rad = size * (0.15 + r() * 0.3)
    const g = c.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, `hsla(${[h1, h2, h3][i % 3]},90%,60%,.12)`)
    g.addColorStop(1, 'hsla(0,0%,0%,0)')
    c.fillStyle = g
    c.fillRect(0, 0, size, size)
  }
  for (let i = 0; i < 90; i++) {
    c.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.7})`
    const s = r() * 1.6 + 0.3
    c.fillRect(r() * size, r() * size, s, s)
  }

  const k = 6 + Math.floor(r() * 7)
  c.translate(cx, cy)
  for (let L = 4; L >= 0; L--) {
    const R = size * (0.08 + L * 0.075)
    const w = 0.25 + r() * 0.25
    const hue = [h1, h2, h3][L % 3]
    c.fillStyle = `hsla(${hue},95%,58%,${0.07 + L * 0.025})`
    c.strokeStyle = `hsla(${hue},100%,80%,.75)`
    c.lineWidth = 1.1
    const off = L % 2 ? Math.PI / k : 0
    for (let i = 0; i < k; i++) {
      c.save()
      c.rotate(off + (i * Math.PI * 2) / k)
      c.beginPath()
      c.moveTo(0, 0)
      c.bezierCurveTo(R * w, -R * 0.3, R * w, -R * 0.8, 0, -R)
      c.bezierCurveTo(-R * w, -R * 0.8, -R * w, -R * 0.3, 0, 0)
      c.fill()
      c.stroke()
      c.restore()
    }
  }
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = `hsla(${h2},100%,85%,${0.25 - i * 0.06})`
    c.beginPath()
    c.arc(0, 0, size * (0.42 + i * 0.03), 0, Math.PI * 2)
    c.stroke()
  }
  const core = c.createRadialGradient(0, 0, 0, 0, 0, size * 0.06)
  core.addColorStop(0, '#fffbe6')
  core.addColorStop(0.5, `hsla(${h3},100%,70%,.8)`)
  core.addColorStop(1, 'hsla(0,0%,0%,0)')
  c.fillStyle = core
  c.beginPath()
  c.arc(0, 0, size * 0.06, 0, Math.PI * 2)
  c.fill()
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalCompositeOperation = 'source-over'
}
