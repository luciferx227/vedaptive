/*
  Jaylien, the ship's pilot, in real 3D. This module pulls in three.js, so it is only ever loaded with a
  dynamic import, the first time someone clicks the ship (see components/Jaylien.tsx).
  Jaylien is modelled here in code; if `pilot.model` in config/site.ts names a .glb, that is used instead.
*/
import * as THREE from 'three'
import { pilot } from '../config/site'
import { reducedMotion } from './util'

export interface JaylienApi {
  /** start / stop rendering */
  show: (on: boolean) => void
  talk: (on: boolean) => void
  /** -1 looks left, 1 looks right */
  face: (dir: number) => void
}
/** since: seconds since Jaylien hopped out */
type Animate = (t: number, dt: number, talking: boolean, since: number) => void

const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  return m
}

/** A small canvas painted once and used as a texture. */
function paintTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Cap panels: white front and back, black sides, with the row of little patches across the front. */
const capTex = () =>
  paintTex(1024, 256, (g) => {
    const W = 1024, H = 256, front = W * 0.25
    g.fillStyle = '#1d1e22'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#f3f3f0'
    g.fillRect(front - 48, 0, 128, H)
    g.fillRect(W * 0.75 - 92, 0, 184, H)
    const y = H * 0.8
    const dot = (x: number, yy: number, r: number, c: string) => {
      g.fillStyle = c
      g.beginPath()
      g.arc(x, yy, r, 0, 7)
      g.fill()
    }
    // broccoli
    g.fillStyle = '#e9c98a'
    g.fillRect(front - 142, y, 10, 20)
    for (const [x, yy] of [[-146, -4], [-137, -12], [-128, -4]]) dot(front + x, y + yy, 11, '#2f9a3c')
    // storm cloud
    for (const [x, yy] of [[-88, 0], [-76, -8], [-64, 0]]) dot(front + x, y + yy, 11, '#ffe27a')
    g.fillStyle = '#ffffff'
    g.beginPath()
    for (const [x, yy] of [[-72, 6], [-84, 20], [-76, 20], [-82, 34], [-64, 16], [-72, 16]]) g.lineTo(front + x, y + yy)
    g.fill()
    // note, fish bone, planet
    g.strokeStyle = '#1f7a35'
    g.lineWidth = 7
    g.beginPath()
    g.arc(front - 8, y + 2, 12, 1.2, 5.4)
    g.stroke()
    dot(front + 42, y, 12, '#8a3fb5')
    g.fillStyle = '#b79a52'
    g.fillRect(front + 52, y - 2, 26, 5)
    dot(front + 128, y, 12, '#4a4af0')
    g.strokeStyle = '#ffae4a'
    g.lineWidth = 4
    g.beginPath()
    g.ellipse(front + 128, y, 22, 6, 0, 0, 7)
    g.stroke()
  })

const checkTex = () =>
  paintTex(128, 128, (g) => {
    g.fillStyle = '#f4f4ef'
    g.fillRect(0, 0, 128, 128)
    g.fillStyle = '#17171a'
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) g.fillRect(x * 16, y * 16, 16, 16)
  })

/**
  Jaylien the Trapstar Alien, modelled from the character's front / side / back art.
  Built in code (no download besides three.js). +x is the viewer's right, feet at y = -1.54, cap at 1.53.
*/
function buildJaylien(root: THREE.Group): Animate {
  const std = (color: string, roughness = 0.5, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more })
  const skin = std('#58c94f', 0.48)
  const cloth = std('#2d2d36', 0.78)
  const denim = std('#34353f', 0.85)
  const rib = std('#1c1c22', 0.85)
  const gold = std('#f0a62c', 0.3, 0.35, { emissive: '#6b3a00', emissiveIntensity: 0.45 })
  const bone = std('#f0e3ae', 0.55)
  const black = std('#08080b', 0.16)
  const ink = std('#12210f', 0.7)
  const glint = new THREE.MeshBasicMaterial({ color: '#c9ccd6' })
  const sole = std('#f2f1ea', 0.6)
  const ball = new THREE.SphereGeometry(1, 36, 26)
  const orb = (mat: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = mesh(ball, mat, x, y, z)
    m.scale.set(sx, sy, sz)
    return m
  }
  const limb = (mat: THREE.Material, r: number, len: number, y: number) => mesh(new THREE.CapsuleGeometry(r, len, 8, 20), mat, 0, y, 0)

  /* ---- head: wide cranium, narrow chin, long at the back ---- */
  const neckY = 0.52
  const head = new THREE.Group()
  head.position.y = neckY
  root.add(head)
  const skullGeo = new THREE.SphereGeometry(1, 56, 44)
  const pos = skullGeo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), z = pos.getZ(i)
    const y = pos.getY(i)
    const jaw = THREE.MathUtils.smoothstep(-y, -0.15, 0.95)
    x *= 0.42 * (1 - 0.34 * jaw)
    z *= 0.43 * (1 - 0.4 * jaw)
    if (z < 0) z *= 1.2 - 0.2 * jaw
    z += 0.13 * jaw
    pos.setXYZ(i, x, y * 0.47, z)
  }
  skullGeo.computeVertexNormals()
  // the sphere's first and last columns share a seam: average their normals so no crease shows
  const nor = skullGeo.attributes.normal
  for (let row = 0; row <= 44; row++) {
    const a = row * 57, b = a + 56
    const v = new THREE.Vector3(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize()
    nor.setXYZ(a, v.x, v.y, v.z)
    nor.setXYZ(b, v.x, v.y, v.z)
  }
  const skull = mesh(skullGeo, skin, 0, 0.5, 0)
  head.add(skull, mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 24), skin, 0, 0, 0))
  // put face parts exactly on the curved surface
  head.updateMatrixWorld(true)
  const ray = new THREE.Raycaster()
  const onFace = (x: number, y: number) => {
    const o = head.localToWorld(new THREE.Vector3(x, y, 3))
    ray.set(o, new THREE.Vector3(0, 0, -1))
    const hit = ray.intersectObject(skull)[0]
    const g = new THREE.Group()
    g.position.copy(head.worldToLocal(hit.point.clone()))
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), hit.face!.normal.clone())
    head.add(g)
    return g
  }
  const eyes = [-1, 1].map((s) => {
    const g = onFace(s * 0.2, 0.43)
    const e = new THREE.Group()
    e.rotation.z = s * 0.72
    e.add(orb(black, 0, 0, -0.005, 0.185, 0.098, 0.05))
    const shine = orb(glint, s * 0.05, 0.034, 0.039, 0.062, 0.011, 0.006)
    shine.rotation.z = s * -0.12
    e.add(shine)
    g.add(e)
    return e
  })
  for (const s of [-1, 1]) onFace(s * 0.028, 0.22).add(orb(ink, 0, 0, 0, 0.011, 0.017, 0.008))
  const mouthG = onFace(0, 0.13)
  const lips = mesh(new THREE.TorusGeometry(0.2, 0.0085, 8, 20, 0.5), ink, 0, -0.195, 0.006)
  lips.rotation.z = Math.PI / 2 - 0.25
  const mouth = orb(ink, 0, -0.005, 0, 0.055, 0.03, 0.014)
  mouth.visible = false
  mouthG.add(lips, mouth)

  // ears with gold hoops and lightning bolts
  const bolt = new THREE.Shape([[0.02, 0.09], [-0.05, -0.01], [-0.005, 0], [-0.03, -0.1], [0.055, 0.015], [0.01, 0.01]].map(([x, y]) => new THREE.Vector2(x, y)))
  const boltGeo = new THREE.ExtrudeGeometry(bolt, { depth: 0.016, bevelEnabled: false })
  const earrings = [-1, 1].map((s) => {
    head.add(orb(skin, s * 0.375, 0.3, -0.02, 0.05, 0.085, 0.05))
    const g = new THREE.Group()
    g.position.set(s * 0.395, 0.25, 0.02)
    g.add(mesh(new THREE.TorusGeometry(0.028, 0.009, 8, 18), gold), mesh(boltGeo, gold, 0, -0.12, -0.008))
    head.add(g)
    return g
  })

  // cap, brim turned to the side
  const cap = new THREE.Group()
  cap.position.set(0, 0.62, -0.03)
  cap.rotation.z = -0.04
  head.add(cap)
  const dome = mesh(new THREE.SphereGeometry(1, 56, 22, 0, Math.PI * 2, 0, Math.PI / 2), std('#ffffff', 0.75, 0, { map: capTex() }))
  dome.scale.set(0.445, 0.4, 0.505)
  const band = mesh(new THREE.TorusGeometry(1, 0.035, 10, 56), rib)
  band.rotation.x = Math.PI / 2
  band.scale.set(0.437, 0.497, 0.5)
  const brim = new THREE.Group()
  brim.position.set(0.4, 0.015, 0.04)
  brim.rotation.z = -0.07
  brim.add(orb(rib, 0.06, 0, 0, 0.32, 0.028, 0.3))
  cap.add(dome, band, orb(rib, 0, 0.4, 0, 0.05, 0.022, 0.05), brim)
  // gold jellyfish charm on the brim
  const charm = new THREE.Group()
  charm.position.set(0.23, 0.05, 0.22)
  charm.add(orb(gold, 0, 0.02, 0, 0.085, 0.055, 0.055), orb(black, -0.03, 0.012, 0.05, 0.02, 0.018, 0.01), orb(black, 0.03, 0.012, 0.05, 0.02, 0.018, 0.01))
  const strands = [-0.055, -0.02, 0.02, 0.055].map((x, i) => {
    const g = new THREE.Group()
    g.position.set(x, -0.02, 0.04)
    for (let k = 0; k < 5; k++) g.add(orb(gold, 0, -0.025 - k * 0.033, 0, 0.009, 0.014, 0.009))
    g.userData.ph = i * 0.8
    charm.add(g)
    return g
  })
  brim.add(charm)

  /* ---- hoodie ---- */
  const lathe = (pts: [number, number][], mat: THREE.Material, dz: number) => {
    const m = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40), 44), mat)
    m.scale.z = dz
    return m
  }
  root.add(lathe([[0.31, -0.26], [0.325, -0.18], [0.3, 0], [0.305, 0.2], [0.29, 0.35], [0.21, 0.47], [0.11, 0.53]], cloth, 0.74))
  root.add(mesh(new THREE.CylinderGeometry(0.3, 0.285, 0.07, 40), rib, 0, -0.275, 0))
  root.children[root.children.length - 1].scale.z = 0.74
  const collar = mesh(new THREE.TorusGeometry(0.205, 0.07, 14, 40), cloth, 0, 0.52, -0.04)
  collar.rotation.x = Math.PI / 2 + 0.28
  collar.scale.set(1.12, 1, 1)
  root.add(collar, orb(cloth, 0, 0.34, -0.23, 0.24, 0.22, 0.12))

  // chunky gold chain hanging over the chest, skull pendant at the bottom
  const link = new THREE.TorusGeometry(0.036, 0.0135, 8, 16)
  const drape = new THREE.CatmullRomCurve3([[-0.2, 0.52, 0.1], [-0.17, 0.38, 0.215], [-0.08, 0.27, 0.25], [0, 0.235, 0.255], [0.08, 0.27, 0.25], [0.17, 0.38, 0.215], [0.2, 0.52, 0.1]].map((v) => new THREE.Vector3(...v)))
  const LINKS = 15
  for (let i = 0; i < LINKS; i++) {
    const u = i / (LINKS - 1), p = drape.getPointAt(u), d = drape.getTangentAt(u)
    const l = mesh(link, gold, p.x, p.y, p.z)
    l.rotation.set(0, i % 2 ? 0.9 : 0, Math.atan2(d.y, d.x), 'ZYX')
    l.scale.set(1.3, 0.95, 1)
    root.add(l)
  }
  const pendant = new THREE.Group()
  pendant.position.set(0, 0.2, 0.265)
  pendant.add(orb(bone, 0, -0.1, 0, 0.108, 0.092, 0.05), mesh(new THREE.CapsuleGeometry(0.042, 0.035, 6, 14), bone, 0, -0.19, 0.004))
  for (const s of [-1, 1]) {
    const socket = orb(rib, s * 0.046, -0.112, 0.04, 0.038, 0.026, 0.016)
    socket.rotation.z = s * 0.6
    pendant.add(socket)
  }
  pendant.add(orb(rib, 0, -0.2, 0.042, 0.03, 0.007, 0.008))
  root.add(pendant)

  /* ---- arms: shoulder + elbow, so one can wave ---- */
  const arm = (s: number) => {
    const shoulder = new THREE.Group()
    shoulder.position.set(s * 0.265, 0.36, 0)
    shoulder.add(limb(cloth, 0.105, 0.26, -0.16))
    const elbow = new THREE.Group()
    elbow.position.y = -0.34
    elbow.add(limb(cloth, 0.108, 0.17, -0.12), mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.07, 22), rib, 0, -0.27, 0))
    const hand = new THREE.Group()
    hand.position.y = -0.32
    hand.add(orb(skin, 0, -0.07, 0, 0.075, 0.095, 0.045))
    for (let k = 0; k < 3; k++) {
      const f = limb(skin, 0.025, 0.11, -0.21)
      const g = new THREE.Group()
      g.rotation.z = (k - 1) * 0.16
      g.add(f)
      hand.add(g)
    }
    const thumb = limb(skin, 0.025, 0.07, -0.06)
    thumb.position.set(-s * 0.085, -0.1, 0.015)
    thumb.rotation.z = -s * 0.5
    hand.add(thumb)
    elbow.add(hand)
    shoulder.add(elbow)
    root.add(shoulder)
    return { shoulder, elbow, hand }
  }
  const armL = arm(-1), armR = arm(1)
  const strap = mesh(new THREE.TorusGeometry(0.075, 0.018, 10, 26), gold, 0, -0.325, 0)
  strap.rotation.x = Math.PI / 2
  const dial = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.028, 26), gold, -0.02, -0.325, 0.08)
  dial.rotation.x = Math.PI / 2
  armL.elbow.add(strap, dial)

  /* ---- jeans, chain belt, checkered sneakers ---- */
  root.add(orb(denim, 0, -0.36, 0, 0.29, 0.17, 0.165))
  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 2.5
    const l = mesh(link, gold, Math.sin(a) * 0.31, -0.335 - Math.cos(a) * 0.018, Math.cos(a) * 0.232)
    l.rotation.set(0, a + (i % 2 ? 0.7 : 0), 0)
    l.scale.set(1.35, 0.85, 1)
    root.add(l)
  }
  const checks = std('#ffffff', 0.6, 0, { map: checkTex() })
  const legs = [-1, 1].map((s) => {
    const leg = new THREE.Group()
    leg.position.set(s * 0.145, -0.42, 0)
    leg.rotation.z = s * 0.125
    leg.add(limb(denim, 0.152, 0.46, -0.28), mesh(new THREE.CylinderGeometry(0.158, 0.19, 0.2, 28), denim, 0, -0.67, 0))
    const fold = mesh(new THREE.TorusGeometry(0.158, 0.034, 10, 30), denim, 0, -0.58, 0)
    fold.rotation.x = Math.PI / 2
    leg.add(fold)
    root.add(leg)
    const shoe = new THREE.Group()
    shoe.position.set(s * 0.245, -1.42, 0.04)
    shoe.rotation.y = s * 0.62
    const bottom = mesh(new THREE.CapsuleGeometry(0.15, 0.24, 10, 26), sole, 0, -0.03, 0.06)
    bottom.rotation.x = Math.PI / 2
    bottom.scale.z = 0.56
    const toe = orb(checks, 0, 0.045, 0.17, 0.132, 0.095, 0.145)
    shoe.add(bottom, orb(rib, 0, 0.085, -0.03, 0.135, 0.17, 0.17), toe)
    for (let k = 0; k < 3; k++) {
      const lace = mesh(new THREE.CapsuleGeometry(0.013, 0.12, 4, 8), black, 0, 0.215 - k * 0.037, 0.085 + k * 0.034)
      lace.rotation.z = Math.PI / 2
      shoe.add(lace)
    }
    root.add(shoe)
    return leg
  })

  let blink = 2, wave = 1, mood = 0
  return (t, dt, talking, since) => {
    const ease = Math.min(1, dt * 7)
    blink -= dt
    if (blink < -0.13) blink = 2 + Math.random() * 3
    eyes.forEach((e) => (e.scale.y = blink < 0 ? 0.1 : 1))
    const open = talking ? Math.abs(Math.sin(t * 13) * Math.sin(t * 5.7 + 1)) : 0
    mouth.visible = open > 0.12
    lips.visible = !mouth.visible
    mouth.scale.set(0.05 - open * 0.008, 0.01 + open * 0.028, 0.014)
    head.rotation.set(talking ? Math.sin(t * 4.6) * 0.035 : 0, Math.sin(t * 0.7) * 0.07, Math.sin(t * 1.25) * 0.045)
    // say hi with a wave, then talk with that hand
    wave += ((since < 2 ? 1 : 0) - wave) * ease
    mood += ((talking ? 1 : 0) - mood) * ease
    const chat = mood * (1 - wave)
    armR.shoulder.rotation.set(-0.35 * chat, 0, 0.2 + wave * 0.6 + chat * 0.12)
    armR.elbow.rotation.set(-chat * (1 + Math.sin(t * 5) * 0.28), 0, 0.06 + wave * (1.75 + Math.sin(t * 8.5) * 0.3))
    armL.shoulder.rotation.z = -0.2 + Math.sin(t * 1.6) * 0.025
    armL.elbow.rotation.z = -0.04
    pendant.rotation.z = Math.sin(t * 2.1) * 0.05
    earrings.forEach((e, i) => (e.rotation.z = Math.sin(t * 2.6 + i) * 0.14))
    strands.forEach((g) => (g.rotation.z = Math.sin(t * 3 + g.userData.ph) * 0.14))
    legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 2 + i * 2) * 0.02))
  }
}

async function loadModel(root: THREE.Group): Promise<Animate> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const gltf = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + pilot.model)
  // fit any model to the same height and centre as the built-in Jaylien
  const box = new THREE.Box3().setFromObject(gltf.scene)
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3())
  const k = 3.05 / Math.max(size.y, size.x, 0.001)
  gltf.scene.scale.multiplyScalar(k)
  gltf.scene.position.sub(mid.multiplyScalar(k))
  root.add(gltf.scene)
  const mixer = new THREE.AnimationMixer(gltf.scene)
  if (gltf.animations[0]) mixer.clipAction(gltf.animations[0]).play()
  return (_t, dt) => mixer.update(dt)
}

export async function createJaylien(canvas: HTMLCanvasElement): Promise<JaylienApi> {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene()
  // plain lights only: an environment map would mean a long shader compile on the first ship click
  scene.add(new THREE.HemisphereLight('#cfd6ff', '#4a2a7a', 1.5))
  const light = (color: string, power: number, x: number, y: number, z: number) => {
    const l = new THREE.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
  light('#fff4e8', 2.6, -1.6, 2.6, 4)
  light('#5ef0ff', 3.2, 3, 1.5, -2)
  light('#ff5ad1', 2.4, -3, 0.5, -2)
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 30)
  camera.position.set(0.08, 0.25, 7.1)
  camera.lookAt(0.08, 0, 0)

  const root = new THREE.Group()
  scene.add(root)
  let animate: Animate
  if (pilot.model) {
    try {
      animate = await loadModel(root)
    } catch (e) {
      console.warn('[jaylien] model failed to load, using the built-in Jaylien', e)
      animate = buildJaylien(root)
    }
  } else animate = buildJaylien(root)

  let raf = 0, last = 0, t = 0, talking = false, facing = 0.35, since = 0, w = 0, h = 0
  const fit = () => {
    const cw = canvas.clientWidth, ch = canvas.clientHeight
    if (!cw || !ch || (cw === w && ch === h)) return
    w = cw
    h = ch
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const draw = (now: number) => {
    raf = requestAnimationFrame(draw)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    // reduced motion: hold one friendly pose
    if (!reducedMotion) {
      t += dt
      since += dt
    }
    fit()
    animate(t, reducedMotion ? 0 : dt, talking && !reducedMotion, since)
    root.position.y = Math.sin(t * 2) * 0.05
    root.rotation.y += (facing + Math.sin(t * 0.9) * 0.12 - root.rotation.y) * 0.12
    renderer.render(scene, camera)
  }
  // compile shaders off the main thread where the browser can, so the first ship click doesn't freeze the scene
  await renderer.compileAsync(scene, camera)

  return {
    show: (on) => {
      cancelAnimationFrame(raf)
      if (!on) return
      last = performance.now()
      since = 0
      raf = requestAnimationFrame(draw)
    },
    talk: (on) => {
      talking = on
    },
    face: (dir) => {
      facing = dir * 0.3
    },
  }
}
