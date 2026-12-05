/* Web Audio synth — bells, pad, warp whoosh. No audio files. Silent until the visitor turns sound on. */

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] // major pentatonic
const BASE = 261.63

let ctx: AudioContext | null = null
let master: GainNode
let verbIn: GainNode
let pad: { g: GainNode; oscs: { o: OscillatorNode; st: number }[]; lfo: OscillatorNode } | null = null
let enabled = false
let root = 0

function init() {
  if (ctx) return
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = 0.7
  master.connect(ctx.destination)
  const d = ctx.createDelay(1)
  d.delayTime.value = 0.31
  const fb = ctx.createGain()
  fb.gain.value = 0.38
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 2400
  verbIn = ctx.createGain()
  verbIn.gain.value = 0.45
  verbIn.connect(d)
  d.connect(lp)
  lp.connect(fb)
  fb.connect(d)
  lp.connect(master)
}

export function freq(i: number) {
  const n = SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length]
  return BASE * Math.pow(2, (n + root) / 12)
}

interface BellOpts { vol?: number; dur?: number; type?: OscillatorType; when?: number }

function bell(f: number, o: BellOpts = {}) {
  if (!enabled || !ctx) return
  const vol = o.vol ?? 0.2, dur = o.dur ?? 1.8, t = ctx.currentTime + (o.when ?? 0)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  const o1 = ctx.createOscillator()
  o1.type = o.type ?? 'sine'
  o1.frequency.value = f
  const o2 = ctx.createOscillator()
  o2.frequency.value = f * 2.01
  const g2 = ctx.createGain()
  g2.gain.value = 0.22
  o2.connect(g2)
  g2.connect(g)
  o1.connect(g)
  g.connect(master)
  g.connect(verbIn)
  o1.start(t)
  o2.start(t)
  o1.stop(t + dur + 0.05)
  o2.stop(t + dur + 0.05)
}

export const note = (i: number, o?: BellOpts) => bell(freq(i), o)

export function chord(arr: number[], o: BellOpts & { strum?: number } = {}) {
  const strum = o.strum ?? 0.06
  arr.forEach((i, k) => note(i, { ...o, when: (o.when ?? 0) + k * strum }))
}

export const low = () => bell(110 * Math.pow(2, root / 12), { vol: 0.16, dur: 0.9, type: 'triangle' })

export function whoosh(dur = 1.6) {
  if (!enabled || !ctx) return
  const len = Math.floor(ctx.sampleRate * dur)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buf
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.value = 1.4
  const t = ctx.currentTime
  bp.frequency.setValueAtTime(180, t)
  bp.frequency.exponentialRampToValueAtTime(3400, t + dur * 0.5)
  bp.frequency.exponentialRampToValueAtTime(260, t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.22, t + dur * 0.45)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(bp)
  bp.connect(g)
  g.connect(master)
  src.start(t)
}

function startPad() {
  if (!ctx || pad) return
  const c = ctx
  const g = c.createGain()
  g.gain.value = 0
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 520
  lp.Q.value = 3
  const lfo = c.createOscillator()
  lfo.frequency.value = 0.07
  const lg = c.createGain()
  lg.gain.value = 240
  lfo.connect(lg)
  lg.connect(lp.frequency)
  lfo.start()
  const oscs = [0, 7, 12, 16].map((st, k) => {
    const o = c.createOscillator()
    o.type = k % 2 ? 'triangle' : 'sawtooth'
    o.detune.value = (k - 1.5) * 6
    o.frequency.value = 65.41 * Math.pow(2, (st + root) / 12)
    o.connect(lp)
    o.start()
    return { o, st }
  })
  lp.connect(g)
  g.connect(master)
  g.connect(verbIn)
  g.gain.linearRampToValueAtTime(0.045, c.currentTime + 3)
  pad = { g, oscs, lfo }
}

function stopPad() {
  if (!pad || !ctx) return
  const p = pad
  pad = null
  const t = ctx.currentTime
  p.g.gain.cancelScheduledValues(t)
  p.g.gain.setValueAtTime(p.g.gain.value, t)
  p.g.gain.linearRampToValueAtTime(0, t + 0.8)
  setTimeout(() => {
    p.oscs.forEach((x) => x.o.stop())
    p.lfo.stop()
  }, 1000)
}

export function setRoot(r: number) {
  root = r || 0
  if (pad && ctx) {
    const t = ctx.currentTime
    pad.oscs.forEach((x) => x.o.frequency.exponentialRampToValueAtTime(65.41 * Math.pow(2, (x.st + root) / 12), t + 2))
  }
}

export function setEnabled(v: boolean): boolean {
  init()
  if (!ctx) return false
  enabled = v
  if (enabled) {
    void ctx.resume()
    startPad()
  } else stopPad()
  return enabled
}

export const isEnabled = () => enabled
