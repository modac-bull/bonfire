import { Raycaster, Sphere, Vector2, Vector3 } from 'three'

// 길게 누르기 판정. 순수하다. 숯을 누르고 holdSec 동안 dragSlopPx 넘게 움직이지 않으면 입김이다
export function createPressTracker(p) {
  let x0 = 0
  let y0 = 0
  let t0 = 0
  const tracker = {
    state: 'idle', // 'idle' | 'pending' | 'blowing'
    down(x, y, t, hit) {
      tracker.state = hit ? 'pending' : 'idle'
      x0 = x
      y0 = y
      t0 = t
    },
    move(x, y) {
      if (tracker.state === 'pending' && Math.hypot(x - x0, y - y0) > p.dragSlopPx) tracker.state = 'idle'
    },
    tick(t) {
      if (tracker.state === 'pending' && t - t0 >= p.holdSec) tracker.state = 'blowing'
    },
    up() {
      tracker.state = 'idle'
    },
  }
  return tracker
}

// 글자가 아니라 키 위치로 판정한다. 자판이 한글 상태여도 듣는다
const KEYS = {
  Digit1: 'particles',
  Digit2: 'shader',
  Digit3: 'volume',
  Numpad1: 'particles',
  Numpad2: 'shader',
  Numpad3: 'volume',
  KeyH: 'toggle-ui',
}

export function keyAction(e, typing) {
  if (typing || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return null
  return KEYS[e.code] ?? null
}

export function attachInput(ctx, tracker) {
  const { renderer, camera, params } = ctx
  const canvas = renderer.domElement
  const raycaster = new Raycaster()
  const pointer = new Vector2()
  const ember = new Sphere(new Vector3(), 1) // 숯 더미를 감싼 판정용 공

  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return
    const rect = canvas.getBoundingClientRect()
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    ember.center.set(0, params.pickY, 0)
    ember.radius = params.pickRadius
    tracker.down(e.clientX, e.clientY, performance.now() / 1000, raycaster.ray.intersectsSphere(ember))
  })
  canvas.addEventListener('pointermove', (e) => tracker.move(e.clientX, e.clientY))
  const up = () => tracker.up()
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  addEventListener('pointerup', up)
  addEventListener('blur', up)
  document.addEventListener('visibilitychange', () => document.hidden && up())

  addEventListener('keydown', (e) => {
    const el = e.target
    const typing = !!el?.closest?.('input, textarea, select, [contenteditable]') || !!document.querySelector('dialog[open]')
    const action = keyAction(e, typing)
    if (action === 'toggle-ui') document.body.classList.toggle('ui-hidden')
    else if (action) params.style = action
  })
}
