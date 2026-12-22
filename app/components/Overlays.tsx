/* Overlays: star map, seeker's journal, art lightbox, toasts. The reward lives on the hidden planet (Panels.tsx). */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { worlds, quests, vault, rewardUnlock, type World } from '../config/site'
import { on } from '../engine/util'
import { drawArt } from '../engine/art'
import type { SeekerState } from '../engine/quests'
import { doneCount, rewardOpen, rewardProgress } from '../engine/quests'
import { IconClose, IconSpark } from './Icons'
import { Wordmark } from './Wordmark'

function Overlay({ open, onClose, label, className, children }: { open: boolean; onClose: () => void; label: string; className?: string; children: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) {
      setMounted(true)
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(id)
    }
    setShown(false)
    const t = setTimeout(() => setMounted(false), 350)
    return () => clearTimeout(t)
  }, [open])
  useEffect(() => {
    if (shown) box.current?.querySelector<HTMLElement>('button, a, [tabindex]')?.focus()
  }, [shown])
  if (!mounted) return null
  return (
    <div className={'overlay ' + (className ?? '') + (shown ? ' open' : '')} role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <div className="ov-box" ref={box} onClick={(e) => e.stopPropagation()}>
        <button className="ov-close" onClick={onClose} aria-label="Close">
          <IconClose />
        </button>
        {children}
      </div>
    </div>
  )
}

/* ---------- Star map ---------- */
export function StarMap({ open, onClose, current, go, state, reveal }: { open: boolean; onClose: () => void; current: string; go: (id: string) => void; state: SeekerState; reveal: boolean }) {
  const unlocked = rewardOpen(state)
  const [nope, setNope] = useState(0)
  useEffect(() => {
    if (!open) setNope(0)
  }, [open])
  const all = [...worlds, vault]
  const pos = (i: number) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / all.length
    return { left: 50 + Math.cos(a) * 44 + '%', top: 50 + Math.sin(a) * 34 + '%' }
  }
  const vi = all.length - 1
  return (
    <Overlay open={open} onClose={onClose} label="Star map" className="ov-map">
      <p className="eyebrow">Navigation</p>
      <h2 className="ov-title">Star map</h2>
      <p className="ov-sub">
        {reveal ? 'A hidden planet has appeared. Land on it to claim your reward.' : 'Tap a planet to jump there. Keys 1 to 7 work too.'}
      </p>
      <div className="map">
        <svg className="map-orbits" viewBox="0 0 100 100" aria-hidden="true">
          <ellipse cx="50" cy="50" rx="44" ry="34" />
          <ellipse cx="50" cy="50" rx="30" ry="23" />
          <ellipse cx="50" cy="50" rx="16" ry="12" />
        </svg>
        <div className="map-sun"><Wordmark /></div>
        {worlds.map((w: World, i) => (
          <button
            key={w.id}
            className={'planet' + (w.id === current ? ' is-here' : '')}
            style={{ ...pos(i), ['--pa' as string]: w.accent, ['--pb' as string]: w.sky[2], ['--pc' as string]: w.accent2 }}
            onClick={() => {
              onClose()
              go(w.id)
            }}
          >
            <span className="planet-orb" aria-hidden="true" />
            <span className="planet-name">{w.label}</span>
            <span className="planet-place">{w.id === current ? 'You are here' : w.place}</span>
          </button>
        ))}
        {unlocked ? (
          <button
            className={'planet planet-vault' + (vault.id === current ? ' is-here' : '') + (reveal ? ' is-new' : '')}
            style={{ ...pos(vi), ['--pa' as string]: vault.accent, ['--pb' as string]: vault.sky[2], ['--pc' as string]: vault.accent2 }}
            onClick={() => {
              onClose()
              go(vault.id)
            }}
          >
            <span className="planet-orb" aria-hidden="true" />
            <span className="planet-name">{vault.label}</span>
            <span className="planet-place">{vault.id === current ? 'You are here' : vault.place}</span>
          </button>
        ) : (
          <button
            key={nope}
            className={'planet is-locked' + (nope ? ' is-nope' : '')}
            style={pos(vi)}
            aria-label={`Locked planet. ${rewardProgress(state)} of ${rewardUnlock.length} runes awake.`}
            onClick={() => setNope((n) => n + 1)}
          >
            <span className="planet-orb" aria-hidden="true">?</span>
            <span className="planet-name">???</span>
            <span className="planet-place">Locked · {rewardProgress(state)}/{rewardUnlock.length} runes</span>
          </button>
        )}
      </div>
      {!unlocked && (
        <p className={'map-lock' + (nope ? ' is-on' : '')} aria-live="polite">
          {nope
            ? `Something is out there, but it won't let you land. Wake all ${rewardUnlock.length} hidden runes around the grove to unlock it (${rewardProgress(state)}/${rewardUnlock.length}).${state.journal ? '' : ' The passing ship knows where they are.'}`
            : 'One planet is still hidden.'}
        </p>
      )}
    </Overlay>
  )
}

/* ---------- Runes ---------- */
const RUNES: Record<string, string> = {
  bloom: 'M12 3c2 3 2 6 0 9-2-3-2-6 0-9zM12 12c3-1 6 0 8 3-3 1-6 0-8-3zM12 12c-3-1-6 0-8 3 3 1 6 0 8-3zM12 12v9',
  weaver: 'M5 18l4-9 6 3 4-8M5 18h0M9 9h0M15 12h0M19 4h0',
  falling: 'M20 4L9 15M14 4h6v6M7 17l-3 3M9 15a3 3 0 1 1-4 4',
  ring: 'M12 4a8 8 0 1 0 0.01 0M12 9a3 3 0 1 0 0.01 0',
  hum: 'M3 12h2l2-5 3 10 3-12 3 9 2-2h3',
}
export function Rune({ id, lit }: { id: string; lit: boolean }) {
  return (
    <svg className={'rune' + (lit ? ' is-lit' : '')} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" />
      <path d={RUNES[id]} />
    </svg>
  )
}

/* ---------- Journal ---------- */
export function Journal({ open, onClose, state, onPortal, onReset }: { open: boolean; onClose: () => void; state: SeekerState; onPortal: () => void; onReset: () => void }) {
  const n = doneCount(state)
  return (
    <Overlay open={open} onClose={onClose} label="Seeker's journal" className="ov-journal">
      <p className="eyebrow">Recovered artifact</p>
      <h2 className="ov-title">The Seeker's Journal</h2>
      <p className="ov-sub">
        Five runes are hidden around the grove. Wake all of them and a hidden planet appears on the star map, with something from Dubilluminaughty waiting on it.
      </p>
      <div className="j-progress" role="progressbar" aria-valuemin={0} aria-valuemax={quests.length} aria-valuenow={n}>
        {quests.map((q) => (
          <i key={q.id} className={state.done[q.id] ? 'on' : ''} />
        ))}
      </div>
      <p className="j-count">{n} of {quests.length} runes awake</p>
      <ol className="j-list">
        {quests.map((q) => {
          const done = !!state.done[q.id]
          return (
            <li key={q.id} className={'j-item' + (done ? ' is-done' : '')}>
              <Rune id={q.id} lit={done} />
              <div>
                <span className="j-where">{q.where}</span>
                <div className="j-name">{q.name}</div>
                <p className="j-riddle">{done ? 'Awake' : q.riddle}</p>
                {q.id === 'falling' && !done && <p className="j-where">{Math.min(state.caught, 3)}/3 caught</p>}
              </div>
            </li>
          )
        })}
      </ol>
      <div className="j-actions">
        {rewardOpen(state) && (
          <button className="btn btn-neon" onClick={onPortal}>
            <IconSpark width={18} height={18} /> Fly to the hidden planet
          </button>
        )}
        <button className="btn btn-link" onClick={onReset}>Start the journey over</button>
      </div>
    </Overlay>
  )
}

/* ---------- Art lightbox ---------- */
export function Lightbox({ art, onClose }: { art: { seed: number; title: string } | null; onClose: () => void }) {
  const [seed, setSeed] = useState(art?.seed ?? 1)
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (art) setSeed(art.seed)
  }, [art])
  useEffect(() => {
    if (ref.current && art) drawArt(ref.current, seed, Math.min(520, window.innerWidth - 80))
  }, [seed, art])
  return (
    <Overlay open={!!art} onClose={onClose} label="Artwork" className="ov-art">
      <canvas ref={ref} className="art-canvas" />
      <div className="art-bar">
        <span className="art-title">{art?.title}</span>
        <button className="btn btn-small" onClick={() => setSeed((s) => s + 1)}>
          <IconSpark width={16} height={16} /> New variation
        </button>
      </div>
    </Overlay>
  )
}

/* ---------- Toasts ---------- */
export function Toasts() {
  const [items, setItems] = useState<{ id: number; html: string; kind?: string; out?: boolean }[]>([])
  useEffect(() => {
    let n = 0
    return on('toast', ({ html, kind, ms }) => {
      const id = ++n
      setItems((xs) => [...xs.slice(-2), { id, html, kind }])
      setTimeout(() => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, out: true } : x))), ms ?? 3200)
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), (ms ?? 3200) + 450)
    })
  }, [])
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={'toast' + (t.kind ? ' toast--' + t.kind : '') + (t.out ? ' out' : '')} dangerouslySetInnerHTML={{ __html: t.html }} />
      ))}
    </div>
  )
}
