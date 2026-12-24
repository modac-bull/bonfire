import { Raycaster, Sphere, Vector2, Vector3 } from 'three'
import { createDragTracker, dragPoint, overFire } from './drag.js'
import { flameOf, flameShape } from './firepower.js'

// 누르기 판정. 순수하다. 숯을 누르고 holdSec 동안 dragSlopPx 넘게 움직이지 않으면 입김이다.
// 그 전에 떼면 짧게 누른 것('tap')이고 기록 목록을 연다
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
    // 뗐다. 짧게 누른 것이면 'tap'. tick이 늦어 아직 pending이어도 오래 누른 것은 아니다
    up(t) {
      const tap = tracker.state === 'pending' && t - t0 < p.holdSec
      tracker.state = 'idle'
      return tap ? 'tap' : null
    },
    // 놓기가 아니다(창이 가려짐, 두 번째 손가락)
    cancel() {
      tracker.state = 'idle'
    },
  }
  return tracker
}

// 글자가 아니라 키 위치로 판정한다. 자판이 한글 상태여도 듣는다
const KEYS = {
  KeyH: 'toggle-ui',
}

export function keyAction(e, typing) {
  if (typing || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return null
  return KEYS[e.code] ?? null
}

// 누른 곳으로 가른다: 집을 수 있는 물체면 끌기, 숯이면 길게 누르기, 빈 곳이면 카메라 회전(OrbitControls)
export function attachInput(ctx, tracker) {
  const { renderer, camera, controls, params, fire } = ctx
  const canvas = renderer.domElement
  const raycaster = new Raycaster()
  const pointer = new Vector2()
  const ember = new Sphere(new Vector3(), 1) // 숯 더미를 감싼 판정용 공
  const at = new Vector3()
  const drag = createDragTracker(params)
  let hand = null // 쥐고 있는 물체 { moveTo, drop, tap, cancel }
  let grabDepth = 0 // 집는 순간 물체까지의 거리

  function aim(e) {
    const rect = canvas.getBoundingClientRect()
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    return raycaster.ray
  }

  // 포인터가 가리키는 선이 닿는 것 가운데 카메라에 가장 가까운 것
  function pick(ray) {
    ember.center.set(0, params.pickY, 0)
    ember.radius = params.pickRadius
    const emberAt = ray.intersectSphere(ember, at) ? at.distanceTo(ray.origin) : Infinity
    let best = null
    for (const source of ctx.pickables) {
      const hit = raycaster.intersectObjects(source.meshes(), false)[0]
      if (hit && hit.distance < (best?.hit.distance ?? Infinity)) best = { source, hit }
    }
    if (best && best.hit.distance < emberAt) return best
    return emberAt < Infinity ? 'ember' : null
  }

  // 재가 있으면 목록을 열 수 있다. 재의 저장이 망가져 0이어도 기록이 있으면 닿을 수 있어야 한다
  const canOpen = () => ctx.ash.amount() > 0 || ctx.records.list().length > 0

  const flameHeight = () => flameShape(flameOf(fire, params), params).height
  const isOver = (ray) => overFire(ray.origin.toArray(), ray.direction.toArray(), flameHeight(), params)

  // 잡는 단계에서 듣는다. OrbitControls보다 먼저 받아, 물체를 집은 누름은 넘겨주지 않는다
  function down(e) {
    if (!e.isPrimary) tracker.cancel() // 두 손가락 확대는 누르기가 아니다
    if (!e.isPrimary || e.button !== 0) return
    const picked = pick(aim(e))
    const now = performance.now() / 1000
    if (picked && picked !== 'ember') {
      hand = picked.source.grab(picked.hit.point)
      grabDepth = picked.hit.distance
      drag.down(e.clientX, e.clientY, true)
      // OrbitControls가 이 누름으로 회전을 시작하지 않게 한다. 시작했다면 취소 뒤에도 그 상태가 남는다
      e.stopImmediatePropagation()
      controls.enabled = false
      try {
        canvas.setPointerCapture(e.pointerId) // 창 밖으로 나가도 따라온다
      } catch {} // 이미 사라진 포인터
      canvas.style.cursor = 'grabbing'
    } else {
      drag.down(e.clientX, e.clientY, false)
    }
    tracker.down(e.clientX, e.clientY, now, picked === 'ember')
  }
  canvas.addEventListener('pointerdown', down, { capture: true })

  canvas.addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return
    tracker.move(e.clientX, e.clientY)
    if (drag.state === 'idle') {
      const picked = pick(aim(e))
      // 재가 있으면 화로를 눌러 기록 목록을 열 수 있다
      canvas.style.cursor = !picked ? '' : picked !== 'ember' ? 'grab' : canOpen() ? 'pointer' : ''
      return
    }
    drag.move(e.clientX, e.clientY)
    if (drag.state !== 'dragging') return
    const ray = aim(e)
    at.fromArray(dragPoint(ray.origin.toArray(), ray.direction.toArray(), grabDepth, flameHeight(), params))
    hand.moveTo(at, isOver(ray))
  })

  function up(e) {
    if (e.isPrimary === false) return
    const press = tracker.up(performance.now() / 1000)
    const result = drag.up()
    if (press === 'tap' && !result && canOpen()) ctx.openRecords()
    if (!result) return
    const released = hand
    hand = null
    canvas.style.cursor = ''
    if (result === 'tap') released.tap()
    else released.drop(isOver(aim(e)))
  }

  // 놓기가 아니다. 쥐고 있던 물체는 제자리로 돌아간다
  function cancel() {
    tracker.cancel()
    if (!drag.cancel()) return
    hand.cancel()
    hand = null
    canvas.style.cursor = ''
  }

  canvas.addEventListener('pointerup', up)
  addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', cancel)
  addEventListener('blur', cancel)
  document.addEventListener('visibilitychange', () => document.hidden && cancel())

  addEventListener('keydown', (e) => {
    const el = e.target
    const typing = !!el?.closest?.('input, textarea, select, [contenteditable]') || !!document.querySelector('dialog[open]')
    const action = keyAction(e, typing)
    if (action === 'toggle-ui') document.body.classList.toggle('ui-hidden')
  })

  return { dragging: () => drag.state !== 'idle', cancel }
}
