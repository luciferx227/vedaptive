/* Content panels, one per world, shown as neon HUD cards over the scene. Copy lives in app/config/site.ts. */
import { useEffect, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from 'react'
import { Wordmark } from './Wordmark'
import { brand, home, music, visuals, events, shop, about, contact, links, reward, type World } from '../config/site'
import * as audio from '../engine/audio'
import { drawArt } from '../engine/art'
import { toast, hash } from '../engine/util'
import { IconArrow, IconMap, IconPlay, IconPause, IconCopy } from './Icons'
import { Card } from './Card'

interface PanelProps {
  world: World
  go: (id: string) => void
  openMap: () => void
  openArt: (seed: number, title: string) => void
}

function Head({ world, title }: { world: World; title: string }) {
  return (
    <header className="p-head">
      <p className="eyebrow">
        <span className="eyebrow-dot" aria-hidden="true" />
        {world.place}
      </p>
      <h2 className="p-title">{title}</h2>
      <span className="p-rule" aria-hidden="true" />
    </header>
  )
}

/* ---------- Home ---------- */
function Hero({ go, openMap }: PanelProps) {
  const [hit, setHit] = useState<number | null>(null)
  return (
    <section className="hero" aria-label="Welcome">
      <p className="hero-kicker eyebrow">{home.kicker}</p>
      <h1 className="hero-title" aria-label={brand.name}>
        <Wordmark
          hit={hit}
          onLetter={(i) => {
            audio.note(i, { vol: 0.12 })
            setHit(i)
          }}
          onSettled={() => setHit(null)}
        />
      </h1>
      <p className="hero-tag">
        {brand.tagline.map((t, i) => (
          <span key={t}>
            {i > 0 && <i className="tag-star" aria-hidden="true">✦</i>}
            {t}
          </span>
        ))}
      </p>
      <div className="hero-cta">
        <button className="btn btn-neon" onClick={() => go('music')}>
          Enter the vibe <IconArrow width={16} height={16} />
        </button>
        <button className="btn btn-ghost" onClick={openMap}>
          <IconMap width={16} height={16} /> Star map
        </button>
      </div>
      <p className="hero-hint">{home.hint}</p>
    </section>
  )
}

/* ---------- Music ---------- */
function Music(p: PanelProps) {
  const [playing, setPlaying] = useState<number | null>(null)
  const timers = useRef<number[]>([])
  const stop = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setPlaying(null)
  }
  useEffect(() => stop, [])
  const play = (i: number, seed: number) => {
    if (playing === i) return stop()
    stop()
    if (!audio.isEnabled()) toast('Turn the sound on (bottom right) to hear it.', 'soft')
    setPlaying(i)
    let s = seed
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280
    const steps = 24
    for (let k = 0; k < steps; k++) {
      timers.current.push(
        window.setTimeout(() => {
          audio.note(Math.floor(rnd() * 8), { vol: 0.13, dur: 1.2 })
          if (k % 4 === 0) audio.note(-5 + Math.floor(rnd() * 3), { vol: 0.12, dur: 1.6, type: 'triangle' })
        }, k * 240)
      )
    }
    timers.current.push(window.setTimeout(() => setPlaying(null), steps * 240 + 600))
  }
  return (
    <Card>
      <Head world={p.world} title={music.title} />
      <p className="p-body">{music.body}</p>
      <p className="label">Tracklist</p>
      <ol className="tracks">
        {music.tracks.map((t, i) => (
          <li key={t.title} className={'track' + (playing === i ? ' is-playing' : '')}>
            <button className="track-play" onClick={() => play(i, t.seed)} aria-label={(playing === i ? 'Stop ' : 'Preview ') + t.title}>
              {playing === i ? <IconPause width={14} height={14} /> : <IconPlay width={14} height={14} />}
            </button>
            <span className="track-n">{String(i + 1).padStart(2, '0')}</span>
            <span className="track-title">{t.title}</span>
            <span className="track-dots" aria-hidden="true" />
            <span className="track-sub">{t.meta.split('·')[1]?.trim() ?? t.meta}</span>
          </li>
        ))}
      </ol>
      <p className="p-note">{music.note}</p>
    </Card>
  )
}

/* ---------- Visuals ---------- */
function Print({ seed, title, i, onOpen }: { seed: number; title: string; i: number; onOpen: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) drawArt(ref.current, seed, 200)
  }, [seed])
  return (
    <button className="print" onClick={onOpen} aria-label={'Open ' + title} style={{ ['--d' as string]: i * 60 + 'ms' }}>
      <canvas ref={ref} />
      <span className="print-cap">{title}</span>
    </button>
  )
}
function Visuals(p: PanelProps) {
  return (
    <Card>
      <Head world={p.world} title={visuals.title} />
      <p className="p-body">{visuals.body}</p>
      <div className="prints">
        {visuals.tiles.map((t, i) => {
          const seed = hash(t) % 100000
          return <Print key={t} i={i} seed={seed} title={t} onOpen={() => p.openArt(seed, t)} />
        })}
      </div>
    </Card>
  )
}

/* ---------- Events ---------- */
function Events(p: PanelProps) {
  const past = useRef<HTMLHeadingElement>(null)
  const toPast = () => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    past.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
    past.current?.focus({ preventScroll: true })
  }
  return (
    <Card>
      <Head world={p.world} title={events.title} />
      <p className="p-body">{events.body}</p>
      <button className="btn btn-link past-jump" onClick={toPast}>{events.pastJump} <span aria-hidden="true">↓</span></button>
      <ul className="gigs">
        {events.list.map((e) => (
          <li key={e.title} className="gig">
            <span className="gig-date">
              <b>{e.date}</b>
              <small>{e.year}</small>
            </span>
            <div className="gig-info">
              <span className="gig-title">{e.title}</span>
              <span className="gig-place">{e.place}</span>
              {e.note && <span className="gig-note">{e.note}</span>}
            </div>
            {e.url && (
              <a className="gig-link" href={e.url} target="_blank" rel="noreferrer">
                Tickets <IconArrow width={14} height={14} />
              </a>
            )}
          </li>
        ))}
      </ul>
      <h3 className="label past-label" ref={past} tabIndex={-1}>{events.pastTitle}</h3>
      <ul className="past">
        {events.past.map((e) => (
          <li key={e.title + e.date + e.year} className="past-show">
            <span className="past-date">
              {e.date} <small>{e.year}</small>
            </span>
            <div className="gig-info">
              <span className="past-title">{e.title}</span>
              <span className="gig-place">{e.place}</span>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/* ---------- Shop ---------- */
function Product({ name, price, i }: { name: string; price: string; i: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (cv.current) drawArt(cv.current, hash(name) % 9999, 150)
  }, [name])
  const move = (e: RPointerEvent) => {
    const el = ref.current
    if (!el) return
    const b = el.getBoundingClientRect()
    el.style.setProperty('--rx', `${((e.clientY - b.top) / b.height - 0.5) * -16}deg`)
    el.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 16}deg`)
  }
  const leave = () => {
    ref.current?.style.setProperty('--rx', '0deg')
    ref.current?.style.setProperty('--ry', '0deg')
  }
  return (
    <div className="product" ref={ref} onPointerMove={move} onPointerLeave={leave} style={{ ['--d' as string]: i * 70 + 'ms' }}>
      <div className="product-art"><canvas ref={cv} /></div>
      <span className="product-name">{name}</span>
      <span className="product-price">{price}</span>
    </div>
  )
}
function Shop(p: PanelProps) {
  return (
    <Card>
      <Head world={p.world} title={shop.title} />
      <p className="p-body">{shop.body}</p>
      <div className="products">
        {shop.items.map((it, i) => (
          <Product key={it.name} i={i} name={it.name} price={it.price} />
        ))}
      </div>
    </Card>
  )
}

/* ---------- About ---------- */
function About(p: PanelProps) {
  return (
    <Card>
      <Head world={p.world} title={about.title} />
      {about.body.map((t, i) => (
        <p key={i} className={'p-body' + (i === 0 ? ' p-lead' : '')}>{t}</p>
      ))}
      <p className="label">Notable performances</p>
      <ul className="notable">
        {about.notable.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <ul className="pillars">
        {about.pillars.map((t, i) => (
          <li key={t} onPointerEnter={() => audio.note(i * 2, { vol: 0.1 })}>
            {t}
          </li>
        ))}
      </ul>
    </Card>
  )
}

/* ---------- Contact ---------- */
function Contact(p: PanelProps) {
  const [sent, setSent] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setSent(true)
    audio.chord([0, 4, 7, 11], { strum: 0.08, vol: 0.14 })
    toast("Concept build: this form isn't wired up yet, so nothing was sent.", 'soft', 4500)
  }
  const social = [
    ['instagram', links.instagram],
    ['soundcloud', links.soundcloud],
    ['spotify', links.spotify],
    ['youtube', links.youtube],
  ]
  return (
    <Card>
      <Head world={p.world} title={contact.title} />
      <p className="p-body">{contact.body}</p>
      <form className="form" onSubmit={submit}>
        <label>
          <span>name</span>
          <input name="name" autoComplete="name" required />
        </label>
        <label>
          <span>email</span>
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          <span>message</span>
          <textarea name="message" rows={3} required />
        </label>
        <button className={'btn btn-neon' + (sent ? ' is-sent' : '')} type="submit">
          {sent ? 'Transmission sent' : 'Send transmission'}
        </button>
      </form>
      <ul className="socials">
        {social.map(([n, href]) => (
          <li key={n}>
            <a href={href} target="_blank" rel="noreferrer">{n}</a>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/* ---------- Rewards: the hidden 8th planet (only reachable once it is unlocked) ---------- */
function Rewards(p: PanelProps) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reward.code)
      setCopied(true)
      audio.chord([0, 4, 7], { strum: 0.06, vol: 0.12 })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  const circles = [[50, 50], ...[...Array(6)].map((_, k) => [50 + Math.cos((k * Math.PI) / 3) * 16, 50 + Math.sin((k * Math.PI) / 3) * 16])]
  return (
    <Card className="reward-card">
      <svg className="seed" viewBox="0 0 100 100" aria-hidden="true">
        {circles.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="16" style={{ animationDelay: i * 0.18 + 's' }} />
        ))}
        <circle cx="50" cy="50" r="33" className="seed-outer" />
      </svg>
      <Head world={p.world} title="You made it" />
      <p className="p-body">Every rune is awake. Few seekers make it this far, so here is something from Dubilluminaughty.</p>
      <div className="ticket">
        <span className="ticket-label">{reward.title}</span>
        <div className="ticket-code">
          <code>{reward.code}</code>
          <button className="btn btn-small" onClick={copy}>
            <IconCopy width={16} height={16} /> {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <ul className="ticket-perks">
          {reward.perks.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
      <a className="btn btn-neon" href={links.dubilluminaughty} target="_blank" rel="noreferrer">
        {reward.cta} <IconArrow width={18} height={18} />
      </a>
    </Card>
  )
}

const MAP: Record<string, (p: PanelProps) => React.JSX.Element> = {
  home: Hero, music: Music, visuals: Visuals, events: Events, shop: Shop, about: About, contact: Contact, rewards: Rewards,
}

export function WorldPanel(p: PanelProps) {
  const C = MAP[p.world.id] ?? Hero
  return <C {...p} />
}
