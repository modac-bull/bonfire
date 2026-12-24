import { ACESFilmicToneMapping, HalfFloatType, MathUtils, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import './style.css'
import { params } from './params.js'
import { createScene } from './scene.js'
import { createNoiseTexture } from './noise.js'
import { shared, updateShared } from './glsl.js'
import { create as createParticles } from './flames/particles.js'
import { createSparks } from './sparks.js'
import { createSound } from './sound.js'
import { attachInput, createPressTracker } from './input.js'
import { createLogs } from './logs.js'
import { createWoodpile } from './woodpile.js'
import { createNotes, wireNoteDialog } from './note.js'
import { createPanel } from './panel.js'
import { advance, addFuel, createFire, flameOf, flameShape } from './firepower.js'
import { flareHit, flareStep } from './burn.js'
import { createSmoke } from './smoke.js'
import { frameDue, saverMode } from './saver.js'
import { SAVE_KEY, decode, elapsedSec, encode } from './save.js'
import { ASH_KEY, decodeAsh } from './records.js'
import { createAsh } from './ash.js'
import { createStore } from './store.js'
import { wireRecordList } from './recordlist.js'
import { createStars } from './stars.js'

const canvas = document.querySelector('#scene')
const renderer = new WebGLRenderer({ canvas, antialias: true, outputBufferType: HalfFloatType })
renderer.toneMapping = ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = PCFShadowMap // PCFSoftShadowMap은 0.188.0에서 경고가 난다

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
const flames = createParticles(ctx)
scene.add(flames.object)
const sparks = (ctx.sparks = createSparks(ctx))
scene.add(sparks.object)
const sound = (ctx.sound = createSound(params))
const smoke = createSmoke(ctx)
scene.add(smoke.object)

// 저장소를 쓸 수 없어도(사생활 보호 모드 등) 게임은 돈다
const stored = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

// 재의 양. 불 상태와 따로 저장하고 '새로 시작'으로 지우지 않는다
let ashAmount = decodeAsh(stored(ASH_KEY))
const setAsh = (value) => {
  ashAmount = value
  try {
    if (value > 0) localStorage.setItem(ASH_KEY, String(value))
    else localStorage.removeItem(ASH_KEY)
  } catch {} // 못 쓰면 이 창에서만 는다
}
ctx.ash = {
  amount: () => (params.ashPreview >= 0 ? params.ashPreview : ashAmount),
  // 다른 창이 더한 것을 덮어쓰지 않게 다시 읽고 더한다
  add: (n) => setAsh(Math.max(ashAmount, decodeAsh(stored(ASH_KEY))) + n),
  clear: () => setAsh(0),
}
const ash = createAsh(ctx)
scene.add(ash.object)
const stars = createStars(ctx)
scene.add(stars.object)

// 물체에 불이 붙는 순간: 연료가 들어가고, 속성표대로 소리와 연기가 나고 불꽃이 반짝인다. 실제로 더한 연료를 돌려준다
const flare = { level: 0, color: null }
// variant는 쪽지의 변주다. 있으면 색, 연기, 소리를 거기서 읽는다
ctx.ignite = (kind, position, amount, variant) => {
  const burnable = params.burnables[kind]
  const look = variant ?? burnable
  if (burnable.sound) sound[burnable.sound](variant?.sound)
  smoke.burst(look.smoke, position)
  flareHit(flare, burnable.flare, look.flameColor)
  if (burnable.ash) ctx.ash.add(burnable.ash)
  return addFuel(fire, amount, params)
}
addEventListener('pointerdown', () => sound.start(), { once: true, capture: true }) // 물체를 집은 누름은 위로 올라오지 않는다
addEventListener('keydown', () => sound.start(), { once: true })

ctx.pickables = [] // 집을 수 있는 것들. { meshes(), grab(point) → 손 }
const woodpile = (ctx.woodpile = createWoodpile(ctx))
scene.add(woodpile.object)
const logs = (ctx.logs = createLogs(ctx))

// 닫았다 열면 지난 시간만큼 잦아든 모습으로 시작한다. 저장이 없거나 못 읽으면 처음 상태다
let saved = null
try {
  saved = decode(localStorage.getItem(SAVE_KEY))
} catch {} // 저장소를 쓸 수 없으면 저장 없이 돈다
if (saved) {
  fire.power = MathUtils.clamp(saved.power, params.floor, params.maxPower)
  fire.pending = saved.pending
  advance(fire, elapsedSec(saved.at, Date.now()), params)
  logs.load(saved.logs) // 덜어 내기만 하고 채우지 않는다
} else {
  logs.match()
}

let saving = true
let savedAt = 0 // 마지막으로 저장한 때(performance.now, 밀리초)
function save() {
  if (!saving) return
  savedAt = performance.now()
  try {
    localStorage.setItem(SAVE_KEY, encode(fire, logs.list, Date.now()))
  } catch {}
}
// 가려진 채 닫힐 때는 다시 적지 않는다. 가려질 때 이미 적었고, 다시 적으면 가려져 있던 시간이 사라진다
addEventListener('pagehide', () => document.hidden || save())
document.addEventListener('visibilitychange', () => document.hidden && save())
ctx.resetSave = () => {
  saving = false // 떠나면서 다시 저장하지 않게
  try {
    localStorage.removeItem(SAVE_KEY)
  } catch {}
  location.reload()
}
document.querySelector('#btn-log').addEventListener('click', () => logs.throwLog())
// 태운 쪽지의 기록. 저장소에 닿는 것부터 막힌 브라우저에서는 이 창에만 둔다
let storage
try {
  storage = localStorage
} catch {
  storage = { getItem: () => null, setItem() { throw new Error('no storage') }, removeItem() {} }
}
ctx.records = createStore(storage)
const notes = createNotes(ctx)
wireNoteDialog(params, notes, () => input.cancel())

const tracker = createPressTracker(params)
const input = attachInput(ctx, tracker)

const clock = { time: 0, last: 0 } // time: 화면 움직임용 누적 시간(초)
const readout = { power: 0, drawMs: 0, mode: '' }
let blow = 0 // 입김 세기 0~1
let wasBlowing = false

wireRecordList(ctx, () => input.cancel())

// 조작 안내. 스스로 뜨지 않는다
const help = document.querySelector('#help-dialog')
document.querySelector('#btn-help').addEventListener('click', () => {
  input.cancel()
  help.showModal()
})
document.querySelector('#help-close').addEventListener('click', () => help.close())
help.addEventListener('click', (e) => e.target === help && help.close()) // 창 바깥

const gui = (ctx.gui = createPanel(ctx, readout))
gui.hide() // 만드는 사람의 도구다. P 키로 여닫는다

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
  if (blowing && !wasBlowing) logs.addTwigs()
  wasBlowing = blowing
  advance(fire, dtReal, params, blowing)
  blow += ((blowing ? 1 : 0) - blow) * (1 - Math.exp(-dt / params.blowResponseSec))
  const flame = flameOf(fire, params)
  flare.level = flareStep(flare.level, dt, params)
  const frame = { time: clock.time, dt, dtReal, flame, ...flameShape(flame, params), blow, blowing, flare, params }
  // 카메라를 먼저 옮긴다. 손에 든 것이 카메라를 한 프레임 늦게 따라오지 않게
  controls.enabled = !blowing && !input.dragging()
  controls.update()
  updateShared(frame)
  world.update(frame)
  sparks.update(frame)
  smoke.update(frame)
  stars.update(frame)
  ash.update(frame, ctx.ash.amount())
  logs.update(frame)
  notes.update(frame)
  flames.object.visible = frame.opacity > 0
  flames.update(frame)
  sound.update(frame)
  renderer.toneMappingExposure = params.exposure
  const t0 = performance.now()
  renderer.render(scene, camera)
  measureDraw(t0)
  readout.power = fire.power
  if (performance.now() - savedAt >= params.saveEverySec * 1000) save()
}

// 절전: 조작이 없거나 창이 뒤에 있으면 프레임 수를 낮춘다
let lastInput = performance.now()
let lastRender = -Infinity
let focused = document.hasFocus()
for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(type, () => (lastInput = performance.now()), { passive: true, capture: true })
addEventListener('focus', () => (focused = true))
addEventListener('blur', () => (focused = false))

renderer.setAnimationLoop((ms) => {
  if (!frameDue(ms, lastRender, lastInput, focused, params)) return // 건너뛴 시간은 다음 dtReal에 들어간다
  lastRender = ms
  readout.mode = saverMode(ms, lastInput, focused, params) === 'active' ? '전체' : `절전 ${params.fpsIdle}`
  const dtReal = clock.last ? (ms - clock.last) / 1000 : 0
  clock.last = ms
  tick(dtReal)
})

if (import.meta.env.DEV) window.__bonfire = { params, fire, clock, readout, renderer, scene, camera, controls, flames, world, sparks, smoke, flare, sound, ash: { ...ash, ...ctx.ash }, records: ctx.records, stars, tracker, input, woodpile, logs, notes, gui, step: tick, save, stopSaving: () => (saving = false) }
