import { test } from 'node:test'
import assert from 'node:assert/strict'
import { params } from '../src/params.js'
import { mulberry32 } from '../src/rand.js'
import { burnPattern, burnSecOf, flareHit, flareStep, fuelOf, pickVariant } from '../src/burn.js'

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
  flareHit(flare, 1, '#7fc8ff')
  assert.deepEqual(flare, { level: 1, color: '#7fc8ff' })
  flareHit(flare, 0.5, null)
  assert.deepEqual(flare, { level: 1, color: '#7fc8ff' })
})

test('쪽지의 변주는 다섯 가지이고 색, 연기, 소리를 모두 갖는다', () => {
  const { variants } = params.burnables.note
  assert.equal(variants.length, 5)
  for (const v of variants) {
    assert.match(v.flameColor, /^#[0-9a-f]{6}$/)
    assert.match(v.smoke.color, /^#[0-9a-f]{6}$/)
    assert.ok(v.smoke.amount > 0)
    assert.ok(v.sound.from > 0 && v.sound.to > v.sound.from && v.sound.sec > 0)
    assert.ok(v.name)
  }
  assert.equal(new Set(variants.map((v) => v.flameColor)).size, 5)
})

test('변주는 바로 앞의 것과 늘 다르고, 다섯 가지가 모두 나온다', () => {
  const rand = mulberry32(3)
  const seen = new Set()
  let last = -1
  for (let i = 0; i < 1000; i++) {
    const v = pickVariant(rand, 5, last)
    assert.ok(Number.isInteger(v) && v >= 0 && v < 5)
    assert.notEqual(v, last)
    seen.add(v)
    last = v
  }
  assert.equal(seen.size, 5)
})

test('변주가 하나뿐이면 그 하나가 나온다', () => {
  assert.equal(pickVariant(mulberry32(1), 1, 0), 0)
  assert.equal(pickVariant(mulberry32(1), 1, -1), 0)
})

test('난수가 1에 아주 가까워도 변주 번호가 범위를 넘지 않는다', () => {
  assert.equal(pickVariant(() => 0.9999999, 5, 4), 3)
  assert.equal(pickVariant(() => 0.9999999, 5, -1), 4)
  assert.equal(pickVariant(() => 0, 5, 0), 1)
})
