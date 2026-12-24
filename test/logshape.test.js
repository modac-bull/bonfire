import { test } from 'node:test'
import assert from 'node:assert/strict'
import { params } from '../src/params.js'
import { describeLog, burnLook } from '../src/logshape.js'

const P = (over = {}) => ({ ...params, ...over })
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`)
const within = (v, lo, hi) => assert.ok(v >= lo - 1e-9 && v <= hi + 1e-9, `${v} ∉ [${lo}, ${hi}]`)
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const seeds = Array.from({ length: 200 }, (_, i) => i)
const logs = () => seeds.map((s) => describeLog(s, 'log', P()))
const twigs = () => seeds.map((s) => describeLog(s, 'twig', P()))

test('같은 씨앗이면 같은 장작이다', () => {
  assert.deepEqual(describeLog(7, 'log', P()), describeLog(7, 'log', P()))
})

test('씨앗이 다르면 굵기와 길이가 다르다', () => {
  const radii = new Set(seeds.slice(0, 20).map((s) => describeLog(s, 'log', P()).radius.toFixed(4)))
  assert.ok(radii.size >= 15, `서로 다른 굵기 ${radii.size}개`)
})

test('장작의 크기는 정한 범위 안이다', () => {
  for (const d of logs()) {
    within(d.radius, 0.04, 0.075)
    within(d.length, 0.45, 0.7)
    within(d.taper, 0.8, 1)
    within(d.bend, 0, 0.03)
    within(d.tint, 0.8, 1.2)
  }
})

test('잔가지는 가늘고 짧다', () => {
  for (const d of twigs()) {
    within(d.radius, 0.01, 0.018)
    within(d.length, 0.24, 0.4)
  }
})

test('선 자세와 누운 자세의 두 끝 사이가 길이와 같다', () => {
  for (const d of [...logs(), ...twigs()]) {
    near(dist(d.stand.base, d.stand.tip), d.length, 1e-6)
    near(dist(d.lie.base, d.lie.tip), d.length, 1e-6)
  }
})

test('누운 자세는 바닥에 붙어 수평이고 가운데 가까이다', () => {
  for (const d of [...logs(), ...twigs()]) {
    const y = d.radius * (1 - P().log.thinAtEnd)
    near(d.lie.base[1], y)
    near(d.lie.tip[1], y)
    assert.ok(Math.hypot((d.lie.base[0] + d.lie.tip[0]) / 2, (d.lie.base[2] + d.lie.tip[2]) / 2) <= 0.18 + 1e-9)
  }
})

test('선 자세는 바닥 아래로 내려가지 않는다', () => {
  for (const d of [...logs(), ...twigs()]) {
    assert.ok(d.stand.base[1] >= 0)
    assert.ok(d.stand.tip[1] >= 0)
  }
})

test('세 가지 선 자세가 섞여 나온다', () => {
  const all = logs()
  const lean = all.filter((d) => d.stand.tip[1] >= 0.28).length
  const cross = all.filter((d) => d.stand.base[1] >= 0.1 && d.stand.base[1] <= 0.2 && d.stand.tip[1] >= 0.1 && d.stand.tip[1] <= 0.2).length
  within(lean, 90, 150)
  within(cross, 30, 70)
})

test('잔가지는 늘 낮게 기댄다', () => {
  for (const d of twigs()) within(d.stand.tip[1], 0.15, 0.22)
})

test('연달아 넣은 장작은 다른 쪽을 향한다', () => {
  const angle = (d) => Math.atan2(d.stand.base[2], d.stand.base[0])
  for (let n = 0; n < 50; n++) {
    let diff = Math.abs(angle(describeLog(n + 1, 'log', P())) - angle(describeLog(n, 'log', P()))) * (180 / Math.PI)
    if (diff > 180) diff = 360 - diff
    within(diff, 100, 175)
  }
})

test('새 장작은 제 모습이고 다 탄 장작은 사라진다', () => {
  assert.deepEqual(burnLook(0, P()), { thick: 1, long: 1, slump: 0, char: 0, glow: 0, scale: 1 })
  const end = burnLook(1, P())
  near(end.thick, 0.5)
  near(end.long, 0.7)
  assert.equal(end.slump, 1)
  assert.equal(end.char, 1)
  assert.equal(end.glow, 1)
  assert.equal(end.scale, 0)
})

test('절반 넘게 타야 눕기 시작한다', () => {
  assert.equal(burnLook(0.45, P()).slump, 0)
  near(burnLook(0.65, P()).slump, 0.5)
  assert.equal(burnLook(0.85, P()).slump, 1)
})

test('범위를 벗어난 값도 받아 준다', () => {
  assert.deepEqual(burnLook(-1, P()), burnLook(0, P()))
  assert.deepEqual(burnLook(2, P()), burnLook(1, P()))
  assert.ok(Number.isFinite(burnLook(NaN, P()).scale))
})
