import { test } from 'node:test'
import assert from 'node:assert/strict'
import { params } from '../src/params.js'
import { createFire, advance } from '../src/firepower.js'
import { fuelLeft, burnDown, fillUp, twigShares } from '../src/pile.js'

const P = (over = {}) => ({ ...params, ...over })
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`)
const L = (full, left = full, kind = 'log', seed = 0) => ({ seed, kind, full, left })
const sum = (logs) => logs.reduce((s, l) => s + l.left, 0)
const three = () => [L(0.11), L(0.11), L(0.11)]

test('남은 불은 바닥 위 화력에 불붙지 않은 연료를 더한 값이다', () => {
  near(fuelLeft({ power: 0.4, pending: 0.1 }, P()), 0.44)
  assert.equal(fuelLeft({ power: 0.01, pending: 0 }, P()), 0)
})

test('넘치는 만큼 덜어 내면 남은 나무가 남은 불과 같아진다', () => {
  const logs = three()
  burnDown(logs, 0.25, P())
  near(sum(logs), 0.25)
})

test('오래된 장작이 무게 4:2:1로 먼저 준다', () => {
  const logs = three()
  burnDown(logs, 0.25, P())
  near(logs[0].left, 0.11 - (0.08 * 4) / 7)
  near(logs[1].left, 0.11 - (0.08 * 2) / 7)
  near(logs[2].left, 0.11 - 0.08 / 7)
})

test('pileSpread가 1이면 똑같이 준다', () => {
  const logs = three()
  burnDown(logs, 0.25, P({ pileSpread: 1 }))
  near(logs[0].left, logs[1].left)
  near(logs[1].left, logs[2].left)
})

test('한 장작이 0에 닿으면 나머지에서 마저 덜어 낸다', () => {
  const logs = three()
  burnDown(logs, 0.1, P())
  assert.equal(logs[0].left, 0)
  near(sum(logs), 0.1)
})

test('모자랄 때는 아무것도 바뀌지 않는다', () => {
  const logs = three()
  burnDown(logs, 1, P())
  assert.deepEqual(logs.map((l) => l.left), [0.11, 0.11, 0.11])
})

test('조금 남은 장작은 다 탄 것으로 본다', () => {
  const a = [L(0.45, 0.0135)]
  burnDown(a, 1, P())
  assert.equal(a[0].left, 0)
  const b = [L(0.45, 0.02)]
  burnDown(b, 1, P())
  assert.equal(b[0].left, 0.02)
})

test('잔가지가 장작보다 먼저 준다', () => {
  const logs = [L(0.2), L(0.1, 0.1, 'twig')]
  burnDown(logs, 0.2, P())
  assert.equal(logs[0].left, 0.2)
  assert.equal(logs[1].left, 0)
})

test('남은 불이 0이면 전부 탄다', () => {
  const logs = [L(0.45), L(0.1, 0.05, 'twig'), L(0.11, 0.02)]
  burnDown(logs, 0, P())
  assert.deepEqual(logs.map((l) => l.left), [0, 0, 0])
})

test('나무가 없는데 넘침을 계산해도 멈춘다', () => {
  const logs = [L(0.1, 0), L(0.1, 0)]
  burnDown(logs, -1, P())
  assert.deepEqual(logs.map((l) => l.left), [0, 0])
})

test('한 번에 덜어 낸 것과 나눠 덜어 낸 것의 합이 같다', () => {
  const a = three()
  const b = three()
  burnDown(a, 0.05, P())
  for (let x = 0.33; x > 0.05 - 1e-9; x -= 0.001) burnDown(b, Math.max(x, 0.05), P())
  near(sum(a), sum(b), 0.01)
})

test('장작이 24개를 넘으면 가장 오래된 것부터 끝낸다', () => {
  const logs = Array.from({ length: 30 }, (_, i) => L(0.02, 0.02, 'log', i))
  burnDown(logs, 10, P())
  assert.equal(logs.filter((l) => l.left > 0).length, 24)
  assert.deepEqual(logs.slice(0, 6).map((l) => l.left), [0, 0, 0, 0, 0, 0])
})

test('처음 상태에서 장작 셋을 채우고 자투리는 채우지 않는다', () => {
  const logs = []
  assert.equal(fillUp(logs, 0.34, P(), 0), 3)
  assert.equal(logs.length, 3)
  near(sum(logs), 0.33)
  assert.deepEqual(logs.map((l) => l.seed), [0, 1, 2])
  assert.deepEqual(logs.map((l) => l.kind), ['log', 'log', 'log'])
})

test('이미 찬 더미는 채우지 않는다', () => {
  const logs = [L(0.3)]
  assert.equal(fillUp(logs, 0.34, P(), 7), 7)
  assert.equal(logs.length, 1)
})

test('잔가지 셋의 몫을 더하면 모자란 양이다', () => {
  const s = twigShares([], P())
  assert.equal(s.length, 3)
  near(s[0] + s[1] + s[2], 0.34)
  near(s[0], 0.136)
})

test('모자란 양이 0.05 이하이면 잔가지가 없다', () => {
  assert.deepEqual(twigShares([L(0.3)], P()), [])
})

test('기본값에서 5분 뒤 세 장작이 57%, 28%, 14%쯤 탄다', () => {
  const p = P()
  const fire = createFire(p)
  const logs = []
  fillUp(logs, fuelLeft(fire, p), p, 0)
  for (let i = 0; i < 300 * 60; i++) {
    advance(fire, 1 / 60, p)
    burnDown(logs, fuelLeft(fire, p), p)
  }
  const b = logs.map((l) => 1 - l.left / l.full)
  near(b[0], 0.57, 0.02)
  near(b[1], 0.28, 0.02)
  near(b[2], 0.14, 0.02)
})
