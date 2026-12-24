import { test } from 'node:test'
import assert from 'node:assert/strict'
import { params } from '../src/params.js'
import { mulberry32 } from '../src/rand.js'
import { burnPattern, burnSecOf, flareHit, flareStep, fuelOf } from '../src/burn.js'

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`)

test('장작의 연료량은 0.45다', () => {
  near(fuelOf('log', 0, params), 0.45)
})

test('쪽지의 연료량과 타는 시간은 글자 수가 정하고 상한이 있다', () => {
  near(fuelOf('note', 0, params), 0.03)
  near(fuelOf('note', 100, params), 0.23)
  near(fuelOf('note', 300, params), 0.3)
  near(burnSecOf('note', 0, params), 3)
  near(burnSecOf('note', 100, params), 6)
  near(burnSecOf('note', 1000, params), 12)
})

test('장작에는 타는 시간을 쓰지 않는다', () => {
  assert.equal(burnSecOf('log', 0, params), 0)
})

test('모르는 종류는 오류다', () => {
  assert.throws(() => fuelOf('rock', 0, params))
  assert.throws(() => burnSecOf('rock', 0, params))
})

test('쪽지에 불이 붙는 자리는 늘 둘레 위이고 네 변이 모두 나온다', () => {
  const aspect = 0.3 / 0.38
  const sides = new Set()
  for (let seed = 0; seed < 200; seed++) {
    const { origin: [u, v], stretch, far } = burnPattern(mulberry32(seed), aspect)
    assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1)
    const side = v === 0 ? 'bottom' : v === 1 ? 'top' : u === 0 ? 'left' : u === 1 ? 'right' : null
    assert.ok(side, `둘레 밖: ${u}, ${v}`)
    sides.add(side)
    assert.ok(stretch >= 0.8 && stretch <= 1.25)
    const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([cu, cv]) => Math.hypot((cu - u) * aspect * stretch, (cv - v) / stretch))
    near(far, Math.max(...corners))
  }
  assert.equal(sides.size, 4)
})

test('같은 난수면 타는 모습이 같고, 다른 난수면 다르다', () => {
  assert.deepEqual(burnPattern(mulberry32(7), 0.8), burnPattern(mulberry32(7), 0.8))
  assert.notDeepEqual(burnPattern(mulberry32(7), 0.8), burnPattern(mulberry32(8), 0.8))
})

test('반짝임은 시간이 지나면 잦아든다', () => {
  near(flareStep(1, 0.8, { flareSec: 0.8 }), Math.exp(-1))
  assert.ok(flareStep(1, 100, { flareSec: 0.8 }) < 1e-6)
})

test('반짝임이 겹치면 큰 쪽을 쓴다', () => {
  const flare = { level: 0.5, color: null }
  flareHit(flare, 'note', params)
  assert.deepEqual(flare, { level: 1, color: '#ffe2a8' })
  flareHit(flare, 'log', params)
  assert.deepEqual(flare, { level: 1, color: '#ffe2a8' })
})
