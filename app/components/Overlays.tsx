/* Overlays: star map, seeker's journal, reward portal, art lightbox, toasts. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { worlds, quests, reward, links, type World } from '../config/site'
import { on } from '../engine/util'
import { drawArt } from '../engine/art'
import type { SeekerState } from '../engine/quests'
import { doneCount, allDone } from '../engine/quests'
import { IconClose, IconCopy, IconSpark, IconArrow, Logo } from './Icons'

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
export function StarMap({ open, onClose, current, go }: { open: boolean; onClose: () => void; current: string; go: (id: string) => void }) {
  return (
    <Overlay open={open} onClose={onClose} label="Star map" className="ov-map">
      <p className="eyebrow">Navigation</p>
      <h2 className="ov-title">Star map</h2>
      <p className="ov-sub">Tap a planet to jump there. Keys 1 to 7 work too.</p>
      <div className="map">
        <svg className="map-orbits" viewBox="0 0 100 100" aria-hidden="true">
          <ellipse cx="50" cy="50" rx="44" ry="34" />
          <ellipse cx="50" cy="50" rx="30" ry="23" />
          <ellipse cx="50" cy="50" rx="16" ry="12" />
        </svg>
        <div className="map-sun"><Logo size={44} /><span>Vedaptive</span></div>
        {worlds.map((w: World, i) => {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / worlds.length
          const x = 50 + Math.cos(a) * 44, y = 50 + Math.sin(a) * 34
          return (
            <button
              key={w.id}
              className={'planet' + (w.id === current ? ' is-here' : '')}
              style={{ left: x + '%', top: y + '%', ['--pa' as string]: w.accent, ['--pb' as string]: w.sky[2], ['--pc' as string]: w.accent2 }}
              onClick={() => {
                onClose()
                go(w.id)
              }}
            >
              <span className="planet-orb" aria-hidden="true" />
              <span className="planet-name">{w.label}</span>
              <span className="planet-place">{w.id === current ? 'You are here' : w.place}</span>
            </button>
          )
        })}
      </div>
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
        Five runes are hidden around the grove. Wake all of them and the portal opens, with something from Dubilluminaughty waiting on the other side.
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
        {allDone(state) && (
          <button className="btn btn-neon" onClick={onPortal}>
            <IconSpark width={18} height={18} /> Open the portal
          </button>
        )}
        <button className="btn btn-link" onClick={onReset}>Start the journey over</button>
      </div>
    </Overlay>
  )
}

/* ---------- Portal (reward) ---------- */
export function Portal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reward.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  const circles = [[50, 50], ...[...Array(6)].map((_, k) => [50 + Math.cos((k * Math.PI) / 3) * 16, 50 + Math.sin((k * Math.PI) / 3) * 16])]
  return (
    <Overlay open={open} onClose={onClose} label="The portal" className="ov-portal">
      <svg className="seed" viewBox="0 0 100 100" aria-hidden="true">
        {circles.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="16" style={{ animationDelay: i * 0.18 + 's' }} />
        ))}
        <circle cx="50" cy="50" r="33" className="seed-outer" />
      </svg>
      <p className="eyebrow">All five runes are awake</p>
      <h2 className="ov-title">The portal remembers you</h2>
      <div className="ticket">
        <span className="ticket-label">{reward.title}</span>
        <div className="ticket-code">
          <code>{reward.code}</code>
          <button className="btn btn-small" onClick={copy}>
            <IconCopy width={16} height={16} /> {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <ul className="ticket-perks">
          {reward.perks.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
      <a className="btn btn-neon" href={links.dubilluminaughty} target="_blank" rel="noreferrer">
        {reward.cta} <IconArrow width={18} height={18} />
      </a>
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
