/*
  Vedaptive — ALL editable content lives here: copy, links, worlds, quests, reward.
  Edit this file, not the components. Anything marked PLACEHOLDER needs real info before launch.
*/

export type Side = 'center' | 'left' | 'right'

export interface World {
  id: string
  label: string
  /** Name of the place you warp to. */
  place: string
  /** Where the content panel sits; the scene stays playable on the other side. */
  side: Side
  /** Musical key shift (semitones) for the pad + flower notes in this world. */
  root: number
  sky: [string, string, string]
  glow: string
  nebula: number[]
  mtn: [string, string]
  trees: [string, string, string]
  fog: string
  accent: string
  accent2: string
  flora: string[]
  planet: { hue: number; ring?: boolean; moon?: boolean }
  aurora?: boolean
  /** UFO hovers over the title with a light beam into the valley (home). */
  beam?: boolean
}

export const brand = {
  name: 'VEDAPTIVE',
  tagline: ['Music', 'Nature', 'Higher Vibes'],
  description: 'Vedaptive: Midwest DJ and producer of deep bass and wubz. Warp through a cosmic forest of sound, visuals and upcoming shows.',
}

// PLACEHOLDER links — swap in the real profiles / pages. '#' hides nothing, it just goes nowhere.
export const links = {
  instagram: '#',
  soundcloud: '#',
  spotify: '#',
  youtube: '#',
  email: '#',
  dubilluminaughty: '#', // Dubilluminaughty events / ticketing page
}

export const worlds: World[] = [
  {
    id: 'home', label: 'Home', place: 'Origin Grove', side: 'center', root: 0,
    sky: ['#02010d', '#0d0838', '#2a1260'], glow: '#7fd4ff', nebula: [270, 225, 310, 195],
    mtn: ['#2c3a8e', '#1a1d5a'], trees: ['#191548', '#0c0a2a', '#050418'], fog: '#6a4fd0',
    accent: '#ff6ad5', accent2: '#5ef0ff',
    flora: ['#ff3fa4', '#ff9a3c', '#8a5cff', '#3fe0ff', '#ffd23f'],
    planet: { hue: 218 }, beam: true,
  },
  {
    id: 'music', label: 'Music', place: 'Sound Garden', side: 'right', root: 2,
    sky: ['#010616', '#062352', '#11507f'], glow: '#39f3ff', nebula: [195, 250, 170],
    mtn: ['#1d4d80', '#10305a'], trees: ['#143f6a', '#0a2546', '#041023'], fog: '#35b8de',
    accent: '#3ff3ff', accent2: '#ff5ad1',
    flora: ['#38f2ff', '#ff4fd8', '#8a6bff', '#5dffb0', '#fff07a'],
    planet: { hue: 190, moon: true },
  },
  {
    id: 'visuals', label: 'Visuals', place: 'Prism Nebula', side: 'left', root: 5,
    sky: ['#0b0214', '#2e0839', '#73184b'], glow: '#ff8a3d', nebula: [330, 15, 280],
    mtn: ['#5c1f5e', '#3b1142'], trees: ['#3f1548', '#240a2f', '#100415'], fog: '#d4477c',
    accent: '#ff9a4a', accent2: '#ff4fa0',
    flora: ['#ff6a3d', '#ff3f8e', '#ffd04f', '#b45cff', '#ff9ee0'],
    planet: { hue: 292, ring: true },
  },
  {
    id: 'events', label: 'Events', place: 'Aurora Clearing', side: 'right', root: 7,
    sky: ['#010a12', '#03212d', '#0c4b4a'], glow: '#6dffb4', nebula: [155, 120, 275],
    mtn: ['#155350', '#0b3537'], trees: ['#104242', '#082929', '#031414'], fog: '#38cba2',
    accent: '#6dffb4', accent2: '#b07cff',
    flora: ['#6dffb4', '#b07cff', '#3fd9ff', '#ff6fcf', '#f4ff6a'],
    planet: { hue: 172 }, aurora: true,
  },
  {
    id: 'shop', label: 'Shop', place: 'Mycelium Market', side: 'right', root: 9,
    sky: ['#070410', '#200e2e', '#4a2142'], glow: '#ffb347', nebula: [300, 205, 330, 265],
    mtn: ['#542a52', '#371a3a'], trees: ['#3a1d3c', '#221026', '#0f0612'], fog: '#c66d4c',
    accent: '#ffb347', accent2: '#ff5fa8',
    flora: ['#ffb347', '#ff5fa8', '#c77dff', '#6ef3ff', '#fff27a'],
    planet: { hue: 196, ring: true },
  },
  {
    id: 'about', label: 'About', place: 'Elder Woods', side: 'left', root: 4,
    sky: ['#03040e', '#0f1736', '#2f2864'], glow: '#b48cff', nebula: [260, 220, 300],
    mtn: ['#33306b', '#211f4a'], trees: ['#222050', '#131233', '#07071a'], fog: '#7f6ad9',
    accent: '#b48cff', accent2: '#7ff7d4',
    flora: ['#b48cff', '#7ff7d4', '#ff7ad9', '#ffd36e', '#6fb8ff'],
    planet: { hue: 250, ring: true },
  },
  {
    id: 'contact', label: 'Contact', place: 'Signal Peak', side: 'left', root: -3,
    sky: ['#02020f', '#10103d', '#282262'], glow: '#6f93ff', nebula: [228, 280, 195],
    mtn: ['#2c2d72', '#1c1c4c'], trees: ['#1f1f55', '#111135', '#06061a'], fog: '#5d72e0',
    accent: '#7fa2ff', accent2: '#ff7ae0',
    flora: ['#7fa2ff', '#ff7ae0', '#6effe2', '#ffcf5e', '#c58bff'],
    planet: { hue: 220 },
  },
]

/**
  The hidden 8th planet: the rewards page. It sits on the star map as a locked "?" and is not part of
  the scroll journey. It unlocks once every quest in `rewardUnlock` (bottom of this file) is done.
*/
export const vault: World = {
  id: 'rewards', label: 'Rewards', place: 'The Hidden Planet', side: 'right', root: 1,
  sky: ['#07030f', '#220b36', '#56204f'], glow: '#ffd86b', nebula: [42, 305, 275, 20],
  mtn: ['#55305e', '#341b44'], trees: ['#3a1d4a', '#21102e', '#0d0515'], fog: '#c98a55',
  accent: '#ffd36b', accent2: '#ff6ad5',
  flora: ['#ffd36b', '#ff6ad5', '#a27bff', '#5ef0ff', '#ff9a3c'],
  planet: { hue: 40, ring: true, moon: true }, aurora: true,
}

export const worldById = (id: string) => worlds.find((w) => w.id === id) ?? (id === vault.id ? vault : worlds[0])

// PLACEHOLDER voice — written as the artist talking. Rewrite in their own words before launch.
export const home = {
  kicker: 'Welcome to the grove',
  hint: 'The forest is listening. Touch the light.',
  note: 'Start here',
}

export const music = {
  title: 'Sounds from the undergrowth',
  body: 'Heavy low end, field recordings and melodies that take their time. Releases land here soon. Until then, the glowing stalks in the garden play notes.',
  note: 'Previews are generated live by the site. Real releases plug in here.',
  // PLACEHOLDER tracks — replace with real releases / SoundCloud or Spotify embeds.
  tracks: [
    { title: 'Mycelium Dub', meta: 'Single · coming soon', seed: 11 },
    { title: 'Photosynthesis', meta: 'Live set · coming soon', seed: 23 },
    { title: 'Nebula Bloom', meta: 'EP · coming soon', seed: 37 },
    { title: 'Ancient Frequency', meta: 'Collab · coming soon', seed: 52 },
  ],
}

export const visuals = {
  title: 'Things I see with my eyes closed',
  body: 'Projections, stage loops and the light that ends up on the canopy at shows. These pieces are generated live as stand-ins. Open one and evolve it.',
  tiles: ['Spore Mandala', 'Third Bloom', 'Orbit Garden', 'Fern Signal', 'Lotus Engine', 'Starseed'],
}

export interface Show {
  /** Short date for the badge, e.g. 'DEC 31' or 'APR 8–11'. */
  date: string
  year: string
  title: string
  place: string
  /** Optional extra line, e.g. "New Year's Eve" or 'Date to be confirmed'. */
  note?: string
  /** Ticket / event page. Leave it out and the Tickets link is hidden. */
  url?: string
}

export const events = {
  title: 'Upcoming shows',
  body: 'Catch Vedaptive live. Deep bass, wubz and wonky vibes across the Midwest and beyond. Dates drop here first.',
  list: [
    { date: 'DEC 31', year: '2026', title: 'Iowa Techno Transcendence', place: 'Cedar Rapids, Iowa', note: "New Year's Eve" },
    { date: 'JAN 22', year: '2027', title: "Guac's Birthday", place: 'Location to be announced', note: 'Date to be confirmed' },
    { date: 'APR 8–11', year: '2027', title: 'Space Wooks Festival', place: 'Cord, Arkansas' },
    { date: 'SEP 25', year: '2027', title: 'Lost Woods Music Festival', place: 'Cedar Falls, Iowa' },
  ] as Show[],
  pastTitle: 'Previous shows',
  pastJump: 'See previous shows',
  // Newest first. The artist is still tracking down a few missing dates; slot them in here.
  past: [
    { date: 'OCT 30', year: '2026', title: 'Hallows Eve Twisted Dubz', place: 'Warehouse Wonderland · Cedar Falls, IA' },
    { date: 'OCT 3', year: '2026', title: 'Symmetry', place: 'Mad Hatters · Fairfield, IA' },
    { date: 'SEP 25–26', year: '2026', title: 'Lost Woods Music Festival', place: 'Cedar Falls, IA' },
    { date: 'AUG 28', year: '2026', title: 'Road to Symmetry', place: 'The Break Room · Ames, IA' },
    { date: 'JUL 30', year: '2026', title: 'Iowa Bass Takeover', place: "Electro Abi's · Minneapolis, MN" },
    { date: 'MAY 29', year: '2026', title: 'IN2DEEP', place: 'The Box · Iowa City, IA' },
    { date: 'MAY 22–24', year: '2026', title: 'Bass Journeys Music Festival', place: 'Libertyville, IA' },
    { date: 'MAY 1', year: '2026', title: 'Dub Slingers Vol. 1', place: 'The Loft · Waterloo, IA' },
    { date: 'FEB 13', year: '2026', title: 'Silent Disco Party', place: 'The Break Room · Ames, IA' },
    { date: 'JAN 31', year: '2026', title: 'Bass Lounge', place: 'The Box · Iowa City, IA' },
    { date: 'JAN 2', year: '2026', title: 'Bass Gone Wild', place: 'Wildwood · Iowa City, IA' },
    { date: 'NOV 22', year: '2025', title: 'Cue the Bass', place: 'The Break Room · Ames, IA' },
  ] as Show[],
}

export const shop = {
  title: 'The collection',
  body: 'The first run is in production: shirts, hoodies, prints and accessories.',
  // PLACEHOLDER products
  items: [
    { name: 'Bloom Portal Tee', price: 'Soon', hue: 320 },
    { name: 'Starseed Hoodie', price: 'Soon', hue: 265 },
    { name: 'Sound Garden Poster', price: 'Soon', hue: 190 },
    { name: 'Spore Sticker Pack', price: 'Soon', hue: 35 },
  ],
}

export const about = {
  title: 'Who is Vedaptive?',
  // Artist bio, from Vedaptive (lightly tidied for grammar).
  body: [
    'Vedaptive is a Midwest-based DJ and emerging music producer specializing in deep bass and wubz, where versatility and adaptability come second nature.',
    'With 12 booked shows and 2 festivals in the first year, the motion comes strong, the energy comes high and the vibes stay wonky.',
    'As the second artist to join the Dubilluminaughty Collaborative, Vedaptive also brings industry experience across event promotion, festival logistics and stage crew operations.',
  ],
  notable: [
    'Dub Slingers Vol. 1',
    'Bass Journeys Music Festival',
    'Lost Woods Festival',
    "Electro Abi's Iowa Bass Takeover",
    'Road To Symmetry (Ames, IA)',
    'Iowa Techno NYE Transcendence (North Point, Cedar Rapids)',
  ],
  pillars: ['Music', 'Nature', 'Community', 'Beyond'],
}

export const contact = {
  title: 'Make contact',
  body: 'Bookings, collaborations, visuals and everything in between.',
}

/* ---------- Hidden side quests ---------- */
export interface Quest { id: QuestId; name: string; where: string; riddle: string }
export type QuestId = 'bloom' | 'weaver' | 'falling' | 'ring' | 'hum'

export const quests: Quest[] = [
  {
    id: 'bloom', name: 'The Seven Blooms', where: 'Origin Grove',
    riddle: 'Seven small flowers keep one breath between them. Wake them as the serpent climbs, from the ember at the root to the violet crown.',
  },
  {
    id: 'weaver', name: 'Star Weaver', where: 'Any night sky',
    riddle: 'Open the Lotus. Then the Eye that looks inward. Then the Tree that holds the worlds together.',
  },
  {
    id: 'falling', name: 'Three Wishes', where: 'Any night sky',
    riddle: 'Wishes fall and nobody catches them. Be quick: catch three before they burn out.',
  },
  {
    id: 'ring', name: 'The Mycelium Ring', where: 'Mycelium Market',
    riddle: 'Seven caps share one root. Touch one and its neighbours answer. Light the whole ring.',
  },
  {
    id: 'hum', name: "The Moon's Hum", where: 'Sound Garden',
    riddle: 'Over the Sound Garden the moon hums a phrase when touched. Sing it back, one bloom per note.',
  },
]

/**
  Which quests unlock the hidden Rewards planet. All five by default, so visitors have to play the side quests.
  To unlock it with just the constellations + shooting stars, use: ['weaver', 'falling']
*/
export const rewardUnlock: QuestId[] = ['bloom', 'weaver', 'falling', 'ring', 'hum']

/**
  Jaylien, the ship's pilot. Clicking the passing ship beams Jaylien out to talk in a speech bubble.
  The 3D Jaylien is modelled in code from the character art (engine/jaylien.ts). To use a sculpted model instead,
  put a .glb file in public/ (e.g. public/jaylien.glb) and set model: 'jaylien.glb'.
*/
export const pilot = {
  name: 'Jaylien',
  model: '',
  lines: {
    first: 'Whoa, hi! You can actually see my ship?',
    second: "Okay, okay. I've been trying to tell you something.",
    journal: "Here, take my Seeker's Journal. I left it in the bottom-left corner for you.",
    done: 'You have heard everything. The portal remembers you.',
  },
}

/** Whispers Jaylien gives once the journal is found. */
export const whispers = [
  'The smallest flowers in the Origin Grove are not decoration.',
  'Some constellations wake when you touch them. Order matters.',
  'In the Mycelium Market, every cap you touch wakes its neighbours too.',
  'The moon over the Sound Garden is a singer.',
  'Shooting stars come to those who wait. Keep looking up.',
]

/*
  PLACEHOLDER reward. This build checks the quests in the browser, so anyone who reads the
  source can find the code. Before real prizes go out, issue codes from a server (unique,
  one-time, rate-limited) — see README.md.
*/
export const reward = {
  title: 'Dubilluminaughty Seeker Pass',
  code: 'SEEKER-VEDA',
  perks: ['A discount code for a Dubilluminaughty event', 'or a pass for one show, your choice when you redeem'],
  cta: 'Redeem at Dubilluminaughty',
}
