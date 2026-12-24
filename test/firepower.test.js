import { test } from 'node:test'
import assert from 'node:assert/strict'
import { params } from '../src/params.js'
import { createFire, advance, addFuel, setPower, flameOf, flameShape, noteFuel, noteBurnSec, topFade } from '../src/firepower.js'

const P = (over = {}) => ({ ...params, ...over })
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`)
const above = (fire, p) => fire.power - p.floor

test('시작 화력은 0.4이고 불붙지 않은 연료는 없다', () => {
  const f = createFire(P())
  assert.equal(f.power, 0.4)
  assert.equal(f.pending, 0)
})

test('어떤 시간이 지나도 화력은 바닥 아래로 내려가지 않는다', () => {
  const p = P()
  for (const dt of [0.016, 1, 600, 86400, 1e9]) {
    const f = createFire(p)
    advance(f, dt, p)
    assert.ok(Number.isFinite(f.power) && f.power >= p.floor)
  }
  const f = createFire(p)
  advance(f, 1e9, p)
  near(f.power, p.floor)
})

test('연료가 없을 때 반감기만큼 지나면 바닥 위로 솟은 양이 절반이 된다', () => {
  const p = P()
  const f = { power: p.floor + 0.8, pending: 0 }
  advance(f, p.halfLifeMin * 60, p)
  near(above(f, p), 0.4, 1e-12)
})

test('감쇠를 멈추고 연료를 넣으면 화력이 그 연료량만큼 오른다', () => {
  const p = P({ freezeDecay: true })
  const f = createFire(p)
  addFuel(f, p.logFuel, p)
  advance(f, 120, p)
  near(f.power, 0.4 + 0.45, 1e-6)
  near(f.pending, 0, 1e-6)
})

test('600초를 한 번에 보낸 결과와 1초씩 600번 보낸 결과가 같다', () => {
  const p = P()
  const a = { power: 0.9, pending: 0.3 }
  const b = { ...a }
  advance(a, 600, p)
  for (let i = 0; i < 600; i++) advance(b, 1, p)
  near(a.power, b.power)
  near(a.pending, b.pending)
})

test('상한 가까이에서 넣은 연료는 넘는 만큼 버려지고 화력은 상한을 넘지 않는다', () => {
  const p = P()
  const a = { power: 1.4, pending: 0 }
  addFuel(a, 0.45, p)
  near(a.pending, 0.1)
  addFuel(a, 0.45, p)
  near(a.pending, 0.1)
  const b = { ...a }
  for (let i = 0; i < 600; i++) {
    advance(b, 1, p)
    assert.ok(b.power <= p.maxPower + 1e-12)
  }
  advance(a, 600, p)
  near(a.power, b.power)
})

test('바닥에서 되살리는 시간만큼 입김을 불면 화력이 되살리기 목표와 같아진다', () => {
  for (const halfLifeMin of [8, 0.1]) {
    const p = P({ halfLifeMin })
    const f = { power: p.floor, pending: 0 }
    for (let i = 0; i < p.reviveSec * 60; i++) advance(f, 1 / 60, p, true)
    near(f.power, p.reviveTarget)
    advance(f, 1 / 60, p, true)
    near(f.power, p.reviveTarget) // 계속 불어도 목표에 머문다
  }
})

test('목표보다 높을 때 입김은 화력을 바꾸지 않는다', () => {
  const p = P()
  const a = { power: 1.0, pending: 0.2 }
  const b = { ...a }
  advance(a, 2, p, true)
  advance(b, 2, p, false)
  assert.equal(a.power, b.power)
})

test('입김으로 올린 뒤에도 화력과 연료의 합이 상한을 넘지 않는다', () => {
  const p = P({ reviveTarget: 1.5, reviveSec: 0.5 })
  const f = { power: p.floor + 1.0, pending: 0.44 }
  advance(f, 1 / 60, p, true)
  assert.ok(above(f, p) + f.pending <= p.maxPower - p.floor + 1e-12)
})

test('바닥값을 현재 화력보다 높게 올려도 화력은 바닥에 머물고 불꽃 양은 0이다', () => {
  const p = P({ floor: 0.3 })
  near(flameOf({ power: 0.1, pending: 0 }, p), 0)
  const f = { power: 0.1, pending: 0 }
  advance(f, 1 / 60, p)
  near(f.power, 0.3)
  const s = flameShape(flameOf(f, p), p)
  near(s.height, 0)
  near(s.opacity, 0)
})

test('불붙는 시간이 감쇠 시간과 같아도 값이 유한하다', () => {
  const p = P({ halfLifeMin: 0.1 })
  p.igniteSec = (p.halfLifeMin * 60) / Math.LN2
  const f = { power: 0.5, pending: 0.3 }
  advance(f, 1, p)
  assert.ok(Number.isFinite(f.power) && Number.isFinite(f.pending))
  assert.ok(f.power > p.floor && f.power <= p.maxPower)
})

test('setPower는 범위 안으로 자르고 불붙지 않은 연료를 비운다', () => {
  const p = P()
  const f = { power: 0.4, pending: 0.2 }
  setPower(f, 9, p)
  assert.equal(f.power, 1.5)
  assert.equal(f.pending, 0)
  setPower(f, -1, p)
  assert.equal(f.power, 0.06)
})

test('불꽃 양은 잉걸불에서 0이고 활활에서 1이다', () => {
  const p = P()
  near(flameOf({ power: p.floor, pending: 0 }, p), 0)
  near(flameOf({ power: p.presetBlaze, pending: 0 }, p), 1)
})

test('불꽃의 높이, 밑동 반지름, 불투명도', () => {
  const p = P({ flameSize: 2 })
  const a = flameShape(1, p)
  near(a.height, 2)
  near(a.radius, 0.48)
  near(a.opacity, 1)
  const b = flameShape(0.03, p)
  near(b.opacity, 0.5)
  near(b.radius, 2 * 0.24 * (0.6 + 0.4 * 0.03))
  near(flameShape(0.5, P()).height, 0.5 ** 0.6)
  near(flameShape(1.5, P()).radius, 0.24) // 반지름은 불꽃 양 1에서 멈춘다
})

test('쪽지의 연료량과 타는 시간은 상한에서 멈춘다', () => {
  const p = P()
  near(noteFuel(0, p), 0.03)
  near(noteFuel(100, p), 0.23)
  near(noteFuel(300, p), 0.3)
  near(noteBurnSec(0, p), 3)
  near(noteBurnSec(100, p), 6)
  near(noteBurnSec(1000, p), 12)
})

test('addFuel은 실제로 더한 양을 돌려준다', () => {
  const p = P()
  const f = createFire(p)
  near(addFuel(f, 0.45, p), 0.45)
  setPower(f, p.maxPower, p)
  assert.equal(addFuel(f, 0.45, p), 0)
  setPower(f, p.maxPower - 0.1, p)
  near(addFuel(f, 0.45, p), 0.1)
})

test('옆에서 보면 불꽃 밝기가 그대로이고 내려다볼수록 줄어든다', () => {
  const p = P()
  assert.equal(topFade(0, p), 1)
  assert.equal(topFade(35, p), 1)
  near(topFade(47.5, p), 1 - 0.45 * 0.5)
  near(topFade(60, p), 0.55)
  near(topFade(90, p), 0.55)
  assert.equal(topFade(60, P({ topDim: 0 })), 1)
})
