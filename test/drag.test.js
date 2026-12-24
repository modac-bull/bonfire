import { test } from 'node:test'
import assert from 'node:assert/strict'
import { params } from '../src/params.js'
import { createDragTracker, dragPoint, holdPose, nearFire, overFire } from '../src/drag.js'

const p = params
const CAM = [0, 1.5, 3]
const aim = (from, to) => {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const n = Math.hypot(...d)
  return d.map((v) => v / n)
}
// 점에서 불기둥(0,0,0)–(0,top,0)까지의 거리
const toColumn = ([x, y, z], top) => Math.hypot(x, y - Math.min(top, Math.max(0, y)), z)

test('물체를 누르고 6화소 안에서 떼면 누르기다', () => {
  const tr = createDragTracker(p)
  tr.down(100, 100, true)
  assert.equal(tr.state, 'held')
  tr.move(104, 104) // 5.7화소
  assert.equal(tr.state, 'held')
  assert.equal(tr.up(), 'tap')
  assert.equal(tr.state, 'idle')
})

test('6화소 넘게 움직인 뒤 떼면 놓기다', () => {
  const tr = createDragTracker(p)
  tr.down(100, 100, true)
  tr.move(105, 105) // 7.1화소
  assert.equal(tr.state, 'dragging')
  tr.move(100, 100) // 돌아와도 끌기다
  assert.equal(tr.state, 'dragging')
  assert.equal(tr.up(), 'drop')
})

test('물체 밖을 누르면 아무 상태도 아니다', () => {
  const tr = createDragTracker(p)
  tr.down(100, 100, false)
  tr.move(200, 200)
  assert.equal(tr.state, 'idle')
  assert.equal(tr.up(), null)
})

test('쥐거나 끄는 중의 취소는 놓기가 아니다', () => {
  const tr = createDragTracker(p)
  assert.equal(tr.cancel(), false)
  tr.down(100, 100, true)
  assert.equal(tr.cancel(), true)
  assert.equal(tr.up(), null)
  tr.down(100, 100, true)
  tr.move(150, 150)
  assert.equal(tr.cancel(), true)
  assert.equal(tr.state, 'idle')
  assert.equal(tr.up(), null)
})

test('선이 불기둥 가까이를 지나면 불 위다', () => {
  assert.equal(overFire(CAM, aim(CAM, [0, 0.3, 0]), 0.6, p), true)
  assert.equal(overFire(CAM, aim(CAM, [0.3, 0.3, 0]), 0.6, p), true)
  assert.equal(overFire(CAM, aim(CAM, [0.6, 0.3, 0]), 0.6, p), false)
})

test('잉걸불에서도 숯 바로 위는 불 위다', () => {
  assert.equal(overFire(CAM, aim(CAM, [0, 0.2, 0]), 0, p), true)
  assert.equal(overFire(CAM, aim(CAM, [0, 1.1, 0]), 0, p), false)
})

test('화면에서 불의 아래쪽과 불꽃 한참 위는 불 위가 아니다', () => {
  assert.equal(overFire(CAM, aim(CAM, [0, -1, 0]), 0.6, p), false) // 땅 밑에서 가운데를 지난다
  assert.equal(overFire(CAM, aim(CAM, [0, 1.8, 0]), 0.6, p), false) // 꼭대기 + 0.5보다 0.7 위
})

test('불기둥까지의 거리와 깊이', () => {
  const n = nearFire([0, 0.3, 3], [0, 0, -1], 0.6, p) // 수평으로 가운데를 겨눈다
  assert.ok(Math.abs(n.dist) < 1e-9)
  assert.ok(Math.abs(n.depth - 3) < 1e-9)
  const side = nearFire([0.2, 0.3, 3], [0, 0, -1], 0.6, p)
  assert.ok(Math.abs(side.dist - 0.2) < 1e-9)
  const away = nearFire([0, 0.3, 3], [0, 0, 1], 0.6, p) // 불을 등진다
  assert.equal(away.depth, 0)
  assert.ok(Math.abs(away.dist - 3) < 1e-9)
})

test('불에서 멀면 끄는 물체는 집은 깊이 그대로다', () => {
  const dir = aim(CAM, [2, 0.5, 0])
  const point = dragPoint(CAM, dir, 2.2, 0.6, p)
  point.forEach((v, i) => assert.ok(Math.abs(v - (CAM[i] + dir[i] * 2.2)) < 1e-9))
})

test('불 위에서는 끄는 물체가 불기둥 가까이에 있다', () => {
  for (const target of [[0, 0.3, 0], [0.3, 0.5, 0.1], [-0.2, 0.9, 0]]) {
    const dir = aim(CAM, target)
    assert.equal(overFire(CAM, dir, 0.6, p), true)
    const point = dragPoint(CAM, dir, 1.0, 0.6, p)
    assert.ok(toColumn(point, 0.6 + p.dropHeadroom) <= p.dropRadius + 1e-9)
  }
})

test('끄는 물체는 늘 포인터가 가리키는 선 위에 있다', () => {
  for (const target of [[0, 0.3, 0], [0.7, 0.4, 0], [1.0, 0.8, 0.2], [2, 1, -1]]) {
    const dir = aim(CAM, target)
    const point = dragPoint(CAM, dir, 1.5, 0.6, p)
    const rel = point.map((v, i) => v - CAM[i])
    const along = rel[0] * dir[0] + rel[1] * dir[1] + rel[2] * dir[2]
    assert.ok(along >= 0)
    assert.ok(Math.hypot(...rel.map((v, i) => v - dir[i] * along)) < 1e-9, `선 밖: ${target}`)
  }
})

test('끄는 물체는 땅에 박히지 않는다', () => {
  const dir = aim(CAM, [2, 0, 0])
  const point = dragPoint(CAM, dir, 6, 0.6, p) // 이 깊이면 땅 밑이다
  assert.equal(point[1], p.dragMinY)
})

test('선이 세로축과 나란해도 값이 유한하다', () => {
  const point = dragPoint([0, 5, 0], [0, -1, 0], 2, 0.6, p)
  assert.ok(point.every(Number.isFinite))
  assert.equal(overFire([0, 5, 0], [0, -1, 0], 0.6, p), true)
  assert.equal(overFire([1, 5, 0], [0, -1, 0], 0.6, p), false)
})

test('손에 든 쪽지는 가로 화면에서 불을 가리지 않는다', () => {
  const aspect = 16 / 9
  const pose = holdPose(aspect, p.fov, p)
  const visH = 2 * -pose.z * Math.tan((p.fov * Math.PI) / 360)
  const visW = visH * aspect
  const left = (pose.x - p.noteWidth / 2) / visW // 화면 가운데에서, 화면 폭에 대한 비율
  const right = (pose.x + p.noteWidth / 2) / visW
  const bottom = (pose.y - p.noteHeight / 2) / visH
  assert.ok(right < -0.2, `오른쪽 끝 ${right}`) // 불은 가운데 ±20% 안에 있다
  assert.ok(Math.abs(left - (p.noteHold.left - 0.5)) < 1e-9)
  assert.ok(Math.abs(bottom - (-0.5 + p.noteHold.bottom)) < 1e-9)
  assert.ok(Math.abs(p.noteHeight / visH - p.noteHold.height) < 1e-9)
})

test('세로로 긴 화면에서는 폭이 화면의 30%를 넘지 않게 작아진다', () => {
  const aspect = 9 / 16
  const pose = holdPose(aspect, p.fov, p)
  const visH = 2 * -pose.z * Math.tan((p.fov * Math.PI) / 360)
  const visW = visH * aspect
  assert.ok(p.noteWidth / visW <= p.noteHold.maxWidth + 1e-9)
  assert.ok((pose.x - p.noteWidth / 2) / visW >= -0.5)
  assert.ok((pose.y - p.noteHeight / 2) / visH >= -0.5)
})

test('낮은 카메라에서 불 앞의 맨땅은 불 위가 아니다', () => {
  const low = [0, 0.51, 3.2] // 거의 수평으로 본다
  assert.equal(overFire(low, aim(low, [0, 0, 1.5]), 0.6, p), false) // 돌 바깥의 땅
  assert.equal(overFire(low, aim(low, [0, 0, 0.8]), 0.6, p), false) // 돌이 놓인 곳
  assert.equal(overFire(low, aim(low, [0, 0, 0.3]), 0.6, p), true) // 숯이 있는 곳
  assert.equal(overFire(low, aim(low, [0, 0.3, 0]), 0.6, p), true) // 불꽃
})

test('땅을 가리키면 끄는 물체는 그 땅 위에 있다', () => {
  const low = [0, 0.51, 3.2]
  const point = dragPoint(low, aim(low, [0, 0, 0.3]), 1, 0.6, p)
  assert.ok(Math.abs(point[2] - 0.3) < 1e-9)
  assert.equal(point[1], p.dragMinY)
})

test('반직선이 기둥을 등지고 시작해도 가장 가까운 거리를 낸다', () => {
  const n = nearFire([0.4, 1.0, 0], [Math.SQRT1_2, Math.SQRT1_2, 0], 0.6, p)
  assert.ok(Math.abs(n.dist - 0.4) < 1e-9, `dist ${n.dist}`)
  assert.equal(n.depth, 0)
})
