/*
  Hidden side quests. State is kept per visitor in localStorage.
  NOTE: everything here runs in the browser, so a determined visitor can read it.
  Real prizes need server-issued one-time codes — see README.md.
*/
import { quests, whispers, rewardUnlock, type QuestId } from '../config/site'
import { on, emit, store, toast } from './util'
import * as audio from './audio'
import * as Sky from './sky'
import * as Land from './land'
import * as FX from './fx'
import { CHAKRA, RING_START } from './land'

export interface SeekerState {
  journal: boolean
  done: Partial<Record<QuestId, boolean>>
  caught: number
  ufoClicks: number
}

const KEY = 'vedaptive.seeker.v1'
const fresh = (): SeekerState => ({ journal: false, done: {}, caught: 0, ufoClicks: 0 })
let state: SeekerState = { ...fresh(), ...store.get<Partial<SeekerState>>(KEY, {}) }
const listeners = new Set<() => void>()

export const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}
export const getState = () => state
function set(p: Partial<SeekerState>) {
  state = { ...state, ...p }
  store.set(KEY, state)
  listeners.forEach((f) => f())
}
export const doneCount = (s = state) => quests.filter((q) => s.done[q.id]).length
export const allDone = (s = state) => doneCount(s) === quests.length
/** The hidden Rewards planet is open once every quest in `rewardUnlock` is done. */
export const rewardOpen = (s = state) => rewardUnlock.every((id) => s.done[id])
export const rewardProgress = (s = state) => rewardUnlock.filter((id) => s.done[id]).length

export function reset() {
  set(fresh())
  Sky.awake.clear()
  weaverPos = 0
  bloomSeq = 0
  Land.all('chakra').forEach((e) => e.classList.remove('lit'))
  ring = RING_START.slice()
  paintRing()
}

function complete(id: QuestId) {
  if (state.done[id]) return
  const wasOpen = rewardOpen()
  set({ done: { ...state.done, [id]: true } })
  audio.chord([0, 2, 4, 7, 9], { strum: 0.09, vol: 0.18 })
  const q = quests.find((x) => x.id === id)!
  toast(`<b>Rune awakened</b> · ${q.name} <span class="toast-count">${doneCount()}/${quests.length}</span>`, 'rune', 4800)
  FX.burst(window.innerWidth / 2, window.innerHeight * 0.42, CHAKRA, 70, 1.5)
  emit('quest-done', { id })
  if (!wasOpen && rewardOpen()) setTimeout(() => emit('portal', {}), 2400)
}

/* ---- The Seven Blooms: chakra flowers, root (red) to crown (violet) ---- */
let bloomSeq = 0
function onChakra(el: HTMLElement, idx: number) {
  if (state.done.bloom) return
  if (idx === bloomSeq) {
    el.classList.add('lit')
    bloomSeq++
    if (bloomSeq === 7) complete('bloom')
    return
  }
  const had = bloomSeq
  Land.all('chakra').forEach((e) => e.classList.remove('lit'))
  bloomSeq = 0
  audio.low()
  if (had > 1) toast('The blooms close again…', 'soft')
  if (idx === 0) {
    el.classList.add('lit')
    bloomSeq = 1
  }
}

/* ---- Star Weaver: Lotus → Eye → Tree ---- */
const WEAVE = ['lotus', 'eye', 'tree']
let weaverPos = 0
function onCons(key: string) {
  if (state.done.weaver) return
  if (key === WEAVE[weaverPos]) {
    Sky.awake.add(key)
    weaverPos++
    audio.note(3 + weaverPos * 2, { vol: 0.22 })
    if (weaverPos === WEAVE.length) complete('weaver')
    return
  }
  if (weaverPos > 0) {
    WEAVE.forEach((k) => Sky.awake.delete(k))
    audio.low()
    if (weaverPos > 1) toast('The stars fall quiet again.', 'soft')
  }
  weaverPos = 0
  if (key === WEAVE[0]) {
    Sky.awake.add(key)
    weaverPos = 1
  }
}

/* ---- Three Wishes: catch shooting stars ---- */
function onStar() {
  const caught = state.caught + 1
  set({ caught })
  if (state.done.falling) {
    toast('Another wish. Make it a good one.', 'soft')
    return
  }
  if (caught >= 3) complete('falling')
  else toast(`Wish caught · ${caught}/3`, 'soft')
}

/* ---- The Mycelium Ring: lights-out on a ring of 7 ---- */
let ring = RING_START.slice()
function paintRing() {
  Land.all('ring').forEach((el) => {
    const i = Number(el.dataset.idx)
    el.classList.toggle('on', state.done.ring ? true : !!ring[i])
  })
}
function onRing(idx: number) {
  if (state.done.ring) return
  for (const d of [-1, 0, 1]) {
    const j = (idx + d + 7) % 7
    ring[j] = ring[j] ? 0 : 1
  }
  paintRing()
  if (ring.every(Boolean)) complete('ring')
}

/* ---- The Moon's Hum: repeat the moon's melody on the singing stalks ---- */
const MELODY = [2, 4, 3, 5, 0]
let listening = false
let humPos = 0
let playingHum = false
export function playHum() {
  if (playingHum) return
  playingHum = true
  listening = false
  const singers = Land.all('sing')
  const byIdx = (i: number) => singers.find((s) => Number(s.dataset.idx) === i)
  MELODY.forEach((n, k) => {
    setTimeout(() => {
      const el = byIdx(n)
      audio.note(n, { vol: 0.24 })
      if (el) {
        el.classList.add('sing')
        const b = el.querySelector('.bloom')!.getBoundingClientRect()
        FX.burst(b.left + b.width / 2, b.top + b.height * 0.3, [el.dataset.color ?? '#fff', '#ffffff'], 12, 0.5)
        setTimeout(() => el.classList.remove('sing'), 480)
      }
    }, 300 + k * 620)
  })
  setTimeout(() => {
    playingHum = false
    listening = !state.done.hum
    humPos = 0
  }, 300 + MELODY.length * 620)
}
function onSing(idx: number) {
  if (!listening || state.done.hum) return
  if (idx === MELODY[humPos]) {
    humPos++
    if (humPos === MELODY.length) {
      listening = false
      complete('hum')
    }
  } else {
    listening = false
    audio.low()
    toast('Off key. Touch the moon to hear it again.', 'soft')
  }
}

/* ---- UFO: three clicks beams down the journal ---- */
function onUfo() {
  if (state.journal) {
    const pending = quests.filter((q) => !state.done[q.id]).map((q) => quests.indexOf(q))
    const pool = pending.length ? pending.map((i) => whispers[i]) : ['You have heard everything. The portal remembers you.']
    toast(`<span class="whisper">${pool[Math.floor(Math.random() * pool.length)]}</span>`, 'soft', 5000)
    return
  }
  const n = state.ufoClicks + 1
  set({ ufoClicks: n })
  if (n === 1) toast('The ship flickers…', 'soft')
  else if (n === 2) toast('It is trying to tell you something.', 'soft')
  else {
    set({ journal: true })
    audio.chord([0, 4, 7, 9], { strum: 0.12 })
    toast("<b>The Seeker's Journal</b> was beamed down. It's in the bottom-left corner.", 'rune', 5200)
  }
}

export function init() {
  if (state.done.weaver) WEAVE.forEach((k) => Sky.awake.add(k))
  on('flora', (e) => {
    if (e.kind === 'chakra') onChakra(e.el, e.idx)
    else if (e.kind === 'ring') onRing(e.idx)
    else if (e.kind === 'sing') onSing(e.idx)
  })
  on('sky', (e) => {
    if (e.type === 'star') onStar()
    else if (e.type === 'cons' && e.key) onCons(e.key)
  })
  on('ufo', onUfo)
  on('land', ({ worldId }) => {
    if (worldId === 'home') {
      bloomSeq = 0
      if (state.done.bloom) Land.all('chakra').forEach((e) => e.classList.add('lit'))
    }
    if (worldId === 'shop') {
      ring = RING_START.slice()
      paintRing()
    }
    if (worldId === 'music') listening = false
  })
}
