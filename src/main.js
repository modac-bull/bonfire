import { ACESFilmicToneMapping, HalfFloatType, MathUtils, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import './style.css'
import { params } from './params.js'
import { createScene } from './scene.js'
import { createNoiseTexture } from './noise.js'
import { shared, updateShared } from './glsl.js'
import { create as createParticles } from './flames/particles.js'
import { create as createShaderFlame } from './flames/shader.js'
import { create as createVolume } from './flames/volume.js'
import { createSparks } from './sparks.js'
import { createSound } from './sound.js'
import { attachInput, createPressTracker } from './input.js'
import { createLogs } from './logs.js'
import { createNotes, wireNoteDialog } from './note.js'
import { createPanel } from './panel.js'
import { advance, createFire, flameOf, flameShape } from './firepower.js'

const canvas = document.querySelector('#scene')
const renderer = new WebGLRenderer({ canvas, antialias: true, outputBufferType: HalfFloatType })
renderer.toneMapping = ACESFilmicToneMapping

const scene = new Scene()
const camera = new PerspectiveCamera(params.fov, 1, 0.1, 50)
const elevation = MathUtils.degToRad(params.startElevationDeg)
camera.position.set(0, params.targetY + params.startDistance * Math.sin(elevation), params.startDistance * Math.cos(elevation))

const controls = new OrbitControls(camera, canvas)
controls.target.set(0, params.targetY, 0)
controls.enableDamping = true
controls.dampingFactor = params.damping
controls.enablePan = false
controls.minPolarAngle = MathUtils.degToRad(params.minPolarDeg)
controls.maxPolarAngle = MathUtils.degToRad(params.maxPolarDeg)
controls.minDistance = params.minDistance
controls.maxDistance = params.maxDistance

const fire = createFire(params)
shared.uNoise.value = createNoiseTexture()
const ctx = { renderer, scene, camera, controls, params, fire, shared }
const world = (ctx.world = createScene(ctx))
const styles = { particles: createParticles(ctx), shader: createShaderFlame(ctx), volume: createVolume(ctx) }
for (const name in styles) scene.add(styles[name].object)
const sparks = (ctx.sparks = createSparks(ctx))
scene.add(sparks.object)
const sound = (ctx.sound = createSound(params))
addEventListener('pointerdown', () => sound.start(), { once: true })
addEventListener('keydown', () => sound.start(), { once: true })

const logs = createLogs(ctx)
document.querySelector('#btn-log').addEventListener('click', () => logs.throwLog())
const notes = createNotes(ctx)
wireNoteDialog(params, (text) => notes.burn(text))

const tracker = createPressTracker(params)
attachInput(ctx, tracker)

const clock = { time: 0, last: 0 } // time: 화면 움직임용 누적 시간(초)
const readout = { power: 0, drawMs: 0 }
let blow = 0 // 입김 세기 0~1

const gui = createPanel(ctx, readout)

const px = new Uint8Array(4)
let acc = 0
let n = 0
function measureDraw(t0) {
  if (!params.measureDraw) {
    readout.drawMs = 0
    acc = 0
    n = 0
    return
  }
  const gl = renderer.getContext()
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) // 그리기가 끝날 때까지 기다린다
  acc += performance.now() - t0
  if (++n === 60) {
    readout.drawMs = acc / 60
    acc = 0
    n = 0
  }
}

// resize 이벤트로는 배율만 바뀌는 경우(다른 모니터로 옮기기)를 놓친다
const view = { w: 0, h: 0, ratio: 0 }
function resizeIfNeeded() {
  const w = innerWidth
  const h = innerHeight
  const ratio = Math.min(devicePixelRatio, params.maxPixelRatio)
  if (w === view.w && h === view.h && ratio === view.ratio) return
  Object.assign(view, { w, h, ratio })
  renderer.setPixelRatio(ratio)
  renderer.setSize(w, h)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}

function tick(dtReal) {
  resizeIfNeeded()
  const dt = Math.min(dtReal, params.maxVisualDt)
  clock.time += dt
  tracker.tick(performance.now() / 1000)
  const blowing = tracker.state === 'blowing'
  advance(fire, dtReal, params, blowing)
  blow += ((blowing ? 1 : 0) - blow) * (1 - Math.exp(-dt / 0.25))
  const flame = flameOf(fire, params)
  const frame = { time: clock.time, dt, dtReal, flame, ...flameShape(flame, params), blow, params }
  updateShared(frame)
  world.update(frame)
  sparks.update(frame)
  logs.update(frame)
  notes.update(frame)
  for (const name in styles) styles[name].object.visible = name === params.style && frame.opacity > 0
  const active = styles[params.style]
  active.update(frame)
  sound.update(frame)
  controls.enabled = !blowing
  controls.update()
  renderer.toneMappingExposure = params.exposure
  const t0 = performance.now()
  if (active.object.visible) active.prepass?.(renderer, scene, camera)
  renderer.render(scene, camera)
  measureDraw(t0)
  readout.power = fire.power
}

renderer.setAnimationLoop((ms) => {
  const dtReal = clock.last ? (ms - clock.last) / 1000 : 0
  clock.last = ms
  tick(dtReal)
})

if (import.meta.env.DEV) window.__bonfire = { params, fire, clock, readout, renderer, scene, camera, controls, styles, world, sparks, sound, tracker, logs, notes, gui, step: tick }
