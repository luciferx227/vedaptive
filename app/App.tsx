import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { worlds, worldById, vault, rewardUnlock, type World } from './config/site'
import * as scene from './engine/scene'
import * as Quests from './engine/quests'
import * as audio from './engine/audio'
import { on, toast } from './engine/util'
import { WorldPanel } from './components/Panels'
import { StarMap, Journal, Lightbox, Toasts } from './components/Overlays'
import { Jaylien } from './components/Jaylien'
import { IconSound, IconMute, IconEye, IconPanel, IconMap, IconBook } from './components/Icons'
import { Wordmark } from './components/Wordmark'

const idFromHash = () => {
  const h = window.location.hash.replace('#', '')
  if (h === vault.id) return Quests.rewardOpen() ? h : 'home'
  return worlds.some((w) => w.id === h) ? h : 'home'
}
const lockedToast = () =>
  toast(
    `<b>The hidden planet is locked</b> · wake the runes to land there <span class="toast-count">${Quests.rewardProgress()}/${rewardUnlock.length}</span>`,
    'soft',
    4200
  )

export default function App() {
  const sky = useRef<HTMLCanvasElement>(null)
  const land = useRef<HTMLDivElement>(null)
  const fx = useRef<HTMLCanvasElement>(null)
  const warp = useRef<HTMLCanvasElement>(null)
  const ufo = useRef<HTMLDivElement>(null)

  const [world, setWorld] = useState<World>(() => worldById(idFromHash()))
  const [out, setOut] = useState(true)
  const [explore, setExplore] = useState(false)
  const [sound, setSound] = useState(false)
  const [map, setMap] = useState(false)
  const [journal, setJournal] = useState(false)
  const [reveal, setReveal] = useState(false)
  const [art, setArt] = useState<{ seed: number; title: string } | null>(null)
  const seeker = useSyncExternalStore(Quests.subscribe, Quests.getState)
  const journalWasFound = useRef(seeker.journal)

  // mount the engine once
  useEffect(() => {
    scene.mount(
      { sky: sky.current!, land: land.current!, fx: fx.current!, warp: warp.current!, ufo: ufo.current! },
      idFromHash(),
      {
        onLeave: () => setOut(true),
        onSwap: (w) => {
          setWorld(w)
          setExplore(false)
        },
        onArrive: () => setOut(false),
      }
    )
    const t = setTimeout(() => setOut(false), 900)
    return () => clearTimeout(t)
  }, [])

  // hash routing: every destination change is a warp jump
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#' + vault.id && !Quests.rewardOpen()) {
        lockedToast()
        history.replaceState(null, '', '#' + scene.currentWorld().id)
        return
      }
      scene.go(idFromHash())
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = useCallback((id: string) => {
    if (id === vault.id && !Quests.rewardOpen()) {
      lockedToast()
      return
    }
    if (window.location.hash.replace('#', '') === id) scene.go(id)
    else window.location.hash = id
  }, [])

  // every rune awake: the hidden 8th planet appears on the star map
  useEffect(
    () =>
      on('portal', () => {
        toast('<b>A hidden planet appeared</b> · your rewards are waiting on the star map', 'rune', 5200)
        setReveal(true)
        setJournal(false)
        setMap(true)
      }),
    []
  )

  // scroll / swipe / page keys travel the journey: one gesture = one warp to the next world
  const overlayOpen = map || journal || !!art
  useEffect(() => {
    if (overlayOpen) return
    let acc = 0
    let lockUntil = 0
    let touchY: number | null = null
    let touchScrolls = { up: false, down: false }
    let panelScrollAt = -Infinity
    const seenTop = new WeakMap<Element, number>()
    const step = (d: number) => {
      const now = performance.now()
      if (now < lockUntil) return
      lockUntil = now + 1900
      acc = 0
      const i = worlds.findIndex((w) => w.id === scene.currentWorld().id)
      go(worlds[(i + d + worlds.length) % worlds.length].id)
    }
    // let panels with their own scroll finish scrolling first
    const canScroll = (t: EventTarget | null, d: number) => {
      let el = t as HTMLElement | null
      while (el && el !== document.body) {
        const st = getComputedStyle(el)
        if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 2) {
          if (d > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2) return true
        }
        el = el.parentElement
      }
      return false
    }
    const onScroll = (e: Event) => {
      if (!(e.target instanceof Element)) return
      panelScrollAt = performance.now()
      seenTop.set(e.target, e.target.scrollTop)
    }
    // the browser may move the panel before the wheel event reaches us, so compare with where we last saw it
    const justMoved = (t: EventTarget | null) => {
      const panel = t instanceof Element ? t.closest('.panel') : null
      return !!panel && Math.abs(panel.scrollTop - (seenTop.get(panel) ?? 0)) > 1
    }
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return
      const d = e.deltaY > 0 ? 1 : -1
      const now = performance.now()
      // leftover momentum from scrolling a panel must not warp: wait for a pause at its end first
      if (canScroll(e.target, d) || justMoved(e.target) || now - panelScrollAt < 250) {
        panelScrollAt = now
        acc = 0
        return
      }
      if (now < lockUntil) return
      acc += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY
      if (Math.abs(acc) > 70) step(acc > 0 ? 1 : -1)
    }
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0].clientY
      // judged at the start: the swipe that brings a panel to its end should not also warp
      touchScrolls = { up: canScroll(e.target, -1), down: canScroll(e.target, 1) }
    }
    const onTouchEnd = (e: TouchEvent) => {
      if (touchY == null) return
      const dy = touchY - e.changedTouches[0].clientY
      touchY = null
      if (Math.abs(dy) < 70) return
      const d = dy > 0 ? 1 : -1
      if (!(d > 0 ? touchScrolls.down : touchScrolls.up)) step(d)
    }
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) step(1)
      else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) step(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKey)
    }
  }, [overlayOpen, go])

  const wi = worlds.findIndex((w) => w.id === world.id)
  const nextWorld = worlds[(wi + 1) % worlds.length]

  // open the journal once Jaylien has finished handing it over (see onUfo in engine/quests.ts)
  useEffect(() => {
    if (seeker.journal && !journalWasFound.current) {
      journalWasFound.current = true
      setTimeout(() => setJournal(true), 5300)
    }
  }, [seeker.journal])

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') {
        setMap(false)
        setJournal(false)
        setArt(null)
        return
      }
      const n = Number(e.key)
      if (n >= 1 && n <= worlds.length) go(worlds[n - 1].id)
      else if (n === worlds.length + 1) go(vault.id)
      else if (e.key === 'm' || e.key === 'M') setMap((v) => !v)
      else if ((e.key === 'j' || e.key === 'J') && Quests.getState().journal) setJournal((v) => !v)
      else if (e.key === 'e' || e.key === 'E') setExplore((v) => !v)
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const i = worlds.findIndex((w) => w.id === scene.currentWorld().id)
        const d = e.key === 'ArrowRight' ? 1 : -1
        go(worlds[(i + d + worlds.length) % worlds.length].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const toggleSound = () => setSound(audio.setEnabled(!sound))

  return (
    <>
      <canvas id="sky" ref={sky} aria-hidden="true" />
      <div id="ufo" ref={ufo} role="button" tabIndex={-1} aria-label="A passing ship">
        <canvas className="ufo-ship" aria-hidden="true" />
      </div>
      <div id="land" ref={land} aria-hidden="true" />
      <canvas id="fx" ref={fx} aria-hidden="true" />
      <canvas id="warp" ref={warp} aria-hidden="true" />

      <nav id="nav" aria-label="Destinations">
        <button className="brand" onClick={() => go('home')} aria-label="Vedaptive home">
          <Wordmark />
        </button>
        <ul className="nav-links">
          {worlds.slice(1).map((w) => (
            <li key={w.id}>
              <button aria-current={world.id === w.id ? 'page' : undefined} onClick={() => go(w.id)}>
                {w.label}
              </button>
            </li>
          ))}
        </ul>
        <button className="nav-map" onClick={() => setMap(true)} aria-label="Open star map">
          <IconMap />
          <span className="nav-map-label">Map</span>
        </button>
      </nav>

      <main id="stage" data-side={world.side} className={(out ? 'out ' : '') + (explore ? 'explore' : '')}>
        <WorldPanel key={world.id} world={world} go={go} openMap={() => setMap(true)} openArt={(seed, title) => setArt({ seed, title })} />
      </main>

      <div className="hud hud-right">
        {world.id !== 'home' && (
          <button className={'hud-btn' + (explore ? ' is-on' : '')} onClick={() => setExplore((v) => !v)} aria-pressed={explore} title={explore ? 'Show panel (E)' : 'Explore the scene (E)'}>
            {explore ? <IconPanel /> : <IconEye />}
            <span className="hud-label">{explore ? 'Show panel' : 'Explore'}</span>
          </button>
        )}
        <button className={'hud-btn' + (sound ? ' is-on' : '')} onClick={toggleSound} aria-pressed={sound} title="Sound">
          {sound ? <IconSound /> : <IconMute />}
          <span className="hud-label">{sound ? 'Sound on' : 'Sound off'}</span>
        </button>
      </div>

      {seeker.journal && (
        <div className="hud hud-left">
          <button className="hud-btn journal-btn" onClick={() => setJournal(true)} title="Seeker's journal (J)">
            <IconBook />
            <span className="hud-label">
              Journal <b>{Quests.doneCount(seeker)}/5</b>
            </span>
          </button>
        </div>
      )}

      <nav className="journey" aria-label="Journey progress">
        {worlds.map((w, i) => (
          <button key={w.id} className={'journey-dot' + (i === wi ? ' is-here' : i < wi ? ' is-past' : '')} onClick={() => go(w.id)} aria-label={w.label} aria-current={i === wi ? 'page' : undefined}>
            <span className="journey-label">{w.label}</span>
          </button>
        ))}
      </nav>

      <button className={'scroll-cue' + (out ? ' is-out' : '') + (world.id === 'home' ? ' is-home' : '')} onClick={() => go(nextWorld.id)} aria-label={'Travel to ' + nextWorld.label}>
        <span className="scroll-mouse" aria-hidden="true"><i /></span>
        <span className="scroll-text">{world.id === 'home' ? 'Scroll to begin the journey' : nextWorld.id === 'home' ? 'Scroll · back to origin' : 'Scroll · next stop ' + nextWorld.label}</span>
        <span className="scroll-chev" aria-hidden="true" />
      </button>

      <p className="foot" aria-hidden={world.id !== 'home'}>
        © {new Date().getFullYear()} Vedaptive · Not all who wander are lost. Some are looking up.
      </p>

      <StarMap
        open={map}
        onClose={() => {
          setMap(false)
          setReveal(false)
        }}
        current={world.id}
        go={go}
        state={seeker}
        reveal={reveal}
      />
      <Journal
        open={journal}
        onClose={() => setJournal(false)}
        state={seeker}
        onPortal={() => {
          setJournal(false)
          go(vault.id)
        }}
        onReset={() => {
          Quests.reset()
          journalWasFound.current = false
          setJournal(false)
          if (scene.currentWorld().id === vault.id) go('home')
        }}
      />
      <Lightbox art={art} onClose={() => setArt(null)} />
      <Jaylien />
      <Toasts />
    </>
  )
}
