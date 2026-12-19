/* Shared helpers: seeded random, colour maths, storage, event bus. */

export type Rng = () => number

export function rng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const easeIn = (t: number) => t * t * t
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export function hex2rgb(h: string): [number, number, number] {
  h = h.replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const rgb2hex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
export function mix(a: string, b: string, t: number): string {
  const A = hex2rgb(a), B = hex2rgb(b)
  return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t)
}
export function rgba(hex: string, a: number): string {
  const c = hex2rgb(hex)
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`
}

export const reducedMotion =
  typeof window !== 'undefined' && !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Per-visitor convenience storage. Can be empty or throw (private mode) — always falls back. */
export const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(k)
      return v ? (JSON.parse(v) as T) : d
    } catch {
      return d
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v))
    } catch {
      /* storage unavailable */
    }
  },
}

/* ---------- event bus (engine <-> React) ---------- */
export interface BusEvents {
  flora: { el: HTMLElement; kind: string; idx: number; note: number; color: string; x: number; y: number }
  land: { worldId: string }
  sky: { type: 'star' | 'planet' | 'cons' | 'empty'; key?: string; x: number; y: number }
  ufo: { x: number; y: number }
  toast: { html: string; kind?: string; ms?: number }
  /** Jaylien, the ship's pilot, says something in a speech bubble next to the ship. */
  say: { text: string; ms?: number }
  go: { id: string }
  'quest-done': { id: string }
  portal: Record<string, never>
}
type Handler<K extends keyof BusEvents> = (d: BusEvents[K]) => void
type AnyHandler = (d: unknown) => void
const subs: Record<string, AnyHandler[]> = {}
export function on<K extends keyof BusEvents>(e: K, f: Handler<K>): () => void {
  const list = (subs[e] = subs[e] || [])
  const h = f as AnyHandler
  list.push(h)
  return () => {
    const i = list.indexOf(h)
    if (i >= 0) list.splice(i, 1)
  }
}
export function emit<K extends keyof BusEvents>(e: K, d: BusEvents[K]) {
  ;(subs[e] || []).slice().forEach((f) => f(d))
}
export const toast = (html: string, kind?: string, ms?: number) => emit('toast', { html, kind, ms })
