/* Scene orchestrator: mounts the engine, runs the single animation loop, handles input and warp travel. */
import { worlds, worldById, type World } from '../config/site'
import { on, emit, clamp, toast, reducedMotion } from './util'
import * as audio from './audio'
import * as Sky from './sky'
import * as Warp from './warp'
import * as FX from './fx'
import * as Land from './land'
import * as Quests from './quests'
import { ufo as paintUfo } from './paint'

export interface SceneEls {
  sky: HTMLCanvasElement
  land: HTMLElement
  fx: HTMLCanvasElement
  warp: HTMLCanvasElement
  ufo: HTMLElement
}
export interface SceneHooks {
  onLeave: (to: World) => void
  onSwap: (w: World) => void
  onArrive: (w: World) => void
}

let current: World
let hooks: SceneHooks
let els: SceneEls
let busy = false
let queued: string | null = null
let raf = 0
let mounted = false
const mouse = { x: -999, y: -999, nx: 0, ny: 0, lastMove: 0 }
let lastCursor = ''

/* ---------- UFO ---------- */
const ufo = { active: false, t: 0, dur: 16, dir: 1, y: 0.2, next: 5 }
let hoverT = 0
function ufoFrame(dt: number) {
  const el = els.ufo
  // home: the ship hangs over the title and pours its beam into the valley
  if (current.beam) {
    hoverT += dt
    ufo.active = false
    const W = window.innerWidth, H = window.innerHeight
    const s = W < 760 ? 0.85 : 1.3
    const x = Sky.BEAM_ORIGIN.x * W + Math.sin(hoverT * 0.6) * 6
    const y = Sky.BEAM_ORIGIN.y * H + 6 + Math.sin(hoverT * 1.4) * 5
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(Math.sin(hoverT * 0.9) * 2).toFixed(2)}deg) scale(${s})`
    el.classList.toggle('show', !busy)
    el.classList.add('hovering')
    return
  }
  if (el.classList.contains('hovering')) {
    el.classList.remove('hovering', 'show')
    ufo.next = 10
  }
  if (!ufo.active) {
    ufo.next -= dt
    if (ufo.next <= 0 && !busy) {
      ufo.active = true
      ufo.t = 0
      ufo.dir = Math.random() < 0.5 ? 1 : -1
      ufo.y = 0.12 + Math.random() * 0.16
      ufo.dur = 14 + Math.random() * 6
      el.classList.add('show')
    }
    return
  }
  ufo.t += dt
  const k = ufo.t / ufo.dur
  if (k >= 1 || busy) {
    ufo.active = false
    ufo.next = 18 + Math.random() * 18
    el.classList.remove('show')
    return
  }
  const W = window.innerWidth, H = window.innerHeight
  const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
  const x = ufo.dir > 0 ? -140 + ease * (W + 280) : W + 140 - ease * (W + 280)
  const y = ufo.y * H + Math.sin(ufo.t * 2.2) * 10
  const tilt = Math.sin(ufo.t * 1.3) * 6
  el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg) scale(.62)`
}

function paintShip(el: HTMLElement) {
  const cv = el.querySelector('canvas')
  if (!cv) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2) * 1.4
  const w = 200, h = 110
  cv.width = Math.round(w * dpr)
  cv.height = Math.round(h * dpr)
  const g = cv.getContext('2d')!
  g.scale(dpr, dpr)
  paintUfo(g, w, h)
}
function ufoClick(e: MouseEvent) {
  e.stopPropagation()
  const el = els.ufo
  el.classList.remove('zap')
  void el.offsetWidth
  el.classList.add('zap')
  audio.chord([7, 9, 11], { strum: 0.05, vol: 0.14, type: 'triangle' })
  FX.burst(e.clientX, e.clientY + 30, ['#9dfcff', '#ffffff', current.accent], 20, 0.7)
  // slow it down so it can be clicked again
  ufo.dur += 2
  emit('ufo', { x: e.clientX, y: e.clientY })
}

/* ---------- pre-paint the next stop of the journey while idle ---------- */
type IdleFn = (cb: () => void, o?: { timeout: number }) => number
const whenIdle: IdleFn = (window as unknown as { requestIdleCallback?: IdleFn }).requestIdleCallback ?? ((cb) => window.setTimeout(cb, 700))
function prepareNext(w: World) {
  const i = worlds.findIndex((x) => x.id === w.id)
  const next = worlds[(i + 1) % worlds.length]
  whenIdle(() => {
    if (!busy && current.id === w.id) Land.prepare(next)
  }, { timeout: 4000 })
}

/* ---------- theme ---------- */
function applyTheme(w: World) {
  const s = document.documentElement.style
  s.setProperty('--accent', w.accent)
  s.setProperty('--accent2', w.accent2)
  s.setProperty('--glow', w.glow)
  s.setProperty('--sky0', w.sky[0])
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', w.sky[0])
}

/* ---------- loop ---------- */
let last = 0
function loop(now: number) {
  raf = requestAnimationFrame(loop)
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
  last = now
  Sky.frame(dt, mouse.nx, mouse.ny)
  Land.frame(mouse.nx, mouse.ny)
  FX.frame(dt)
  Warp.frame(now, dt)
  ufoFrame(dt)
}

/* ---------- input ---------- */
function onPointerMove(e: PointerEvent) {
  mouse.x = e.clientX
  mouse.y = e.clientY
  mouse.nx = clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1)
  mouse.ny = clamp((e.clientY / window.innerHeight) * 2 - 1, -1, 1)
  mouse.lastMove = performance.now()
  FX.pointer(e.clientX, e.clientY)
  Land.near(e.clientX, e.clientY)
  const cur = Sky.hover(e.clientX, e.clientY) ? 'pointer' : 'crosshair'
  if (cur !== lastCursor) els.sky.style.cursor = lastCursor = cur
}

function onSkyClick(e: MouseEvent) {
  const hit = Sky.click(e.clientX, e.clientY)
  if (hit.type === 'star') {
    FX.burst(e.clientX, e.clientY, ['#fff6c8', '#ffffff', current.accent2], 40, 1.1)
    audio.chord([5, 7, 9, 11], { strum: 0.05, vol: 0.18 })
  } else if (hit.type === 'cons') {
    audio.note(6 + Math.floor(Math.random() * 4), { vol: 0.16 })
  } else if (hit.type === 'planet') {
    if (current.id === 'music') Quests.playHum()
    else audio.chord([0, 4, 7], { strum: 0.15, vol: 0.14, dur: 3 })
  } else {
    Sky.ripple(e.clientX, e.clientY)
    FX.burst(e.clientX, e.clientY, [current.accent2, '#ffffff'], 8, 0.35)
  }
  emit('sky', { type: hit.type, key: hit.key, x: e.clientX, y: e.clientY })
}

function onOrientation(e: DeviceOrientationEvent) {
  if (e.gamma == null || e.beta == null) return
  if (performance.now() - mouse.lastMove < 3000) return
  mouse.nx = clamp(e.gamma / 30, -1, 1)
  mouse.ny = clamp((e.beta - 45) / 30, -1, 1)
}

let resizeT = 0
function onResize() {
  clearTimeout(resizeT)
  resizeT = window.setTimeout(() => {
    Sky.resize()
    FX.resize()
    Warp.resize()
    FX.setWorld(current)
    Land.build(current, false)
  }, 180)
}

/* ---------- public ---------- */
export function mount(e: SceneEls, initialId: string, h: SceneHooks) {
  if (mounted) return
  mounted = true
  els = e
  hooks = h
  current = worldById(initialId)
  applyTheme(current)
  paintShip(e.ufo)
  Sky.init(e.sky)
  Warp.init(e.warp)
  FX.init(e.fx)
  Land.init(e.land)
  Quests.init()
  Sky.setWorld(current)
  FX.setWorld(current)
  audio.setRoot(current.root)
  Land.build(current, true)

  on('flora', (f) => {
    audio.note(f.note, { vol: f.kind === 'giant' || f.kind === 'lotus' ? 0.22 : 0.16 })
    if (f.kind === 'giant' || f.kind === 'lotus') audio.note(f.note + 2, { vol: 0.12, when: 0.08 })
    FX.burst(f.x, f.y, [f.color, '#ffffff', current.accent2], f.kind === 'giant' ? 40 : 22, f.kind === 'giant' ? 1.2 : 0.8)
    if (f.kind === 'beacon') toast('Signal sent into the void. Something answered.', 'soft')
  })

  window.addEventListener('pointermove', onPointerMove, { passive: true })
  document.addEventListener('pointerleave', () => FX.pointerLeave())
  e.sky.addEventListener('click', onSkyClick)
  e.ufo.addEventListener('click', ufoClick)
  window.addEventListener('resize', onResize)
  window.addEventListener('deviceorientation', onOrientation)
  last = performance.now()
  raf = requestAnimationFrame(loop)
  if (reducedMotion) ufo.next = 3
  if (import.meta.env.DEV) (window as unknown as { __ved: unknown }).__ved = { Sky, Quests, go }
  setTimeout(() => prepareNext(current), 2500)
}

export function unmount() {
  cancelAnimationFrame(raf)
}

export const currentWorld = () => current

export function go(id: string) {
  const w = worldById(id)
  if (busy) {
    queued = id
    return
  }
  if (!current || w.id === current.id) return
  busy = true
  hooks.onLeave(w)
  Land.leave()
  audio.whoosh(1.7)
  Warp.start({
    color: w.accent,
    onSwap: () => {
      current = w
      applyTheme(w)
      Sky.setWorld(w)
      FX.setWorld(w)
      Land.build(w, true)
      audio.setRoot(w.root)
      hooks.onSwap(w)
    },
    onDone: () => {
      busy = false
      hooks.onArrive(w)
      setTimeout(() => prepareNext(w), 1500)
      if (queued && queued !== w.id) {
        const q = queued
        queued = null
        go(q)
      } else queued = null
    },
  })
}
