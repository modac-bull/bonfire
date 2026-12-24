import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPressTracker, keyAction } from '../src/input.js'

const p = { holdSec: 0.3, dragSlopPx: 6 }

test('숯을 누르고 움직이지 않은 채 0.3초가 지나면 입김이 시작된다', () => {
  const tr = createPressTracker(p)
  assert.equal(tr.state, 'idle')
  tr.down(100, 100, 0, true)
  tr.tick(0.29)
  assert.equal(tr.state, 'pending')
  tr.tick(0.3)
  assert.equal(tr.state, 'blowing')
})

test('0.3초 안에 6화소 넘게 움직이면 카메라 끌기다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.move(104, 105) // 6.4화소
  assert.equal(tr.state, 'idle')
  tr.tick(1)
  assert.equal(tr.state, 'idle')
})

test('6화소까지의 떨림은 누르기로 본다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.move(106, 100)
  assert.equal(tr.state, 'pending')
  tr.tick(0.3)
  assert.equal(tr.state, 'blowing')
})

test('숯 밖을 누르면 아무 일도 없다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, false)
  tr.tick(1)
  assert.equal(tr.state, 'idle')
})

test('입김이 시작된 뒤에는 움직여도 멈추지 않고, 떼면 멈춘다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.tick(0.3)
  tr.move(300, 300)
  assert.equal(tr.state, 'blowing')
  tr.up()
  assert.equal(tr.state, 'idle')
})

test('입김이 시작되기 전에 떼면 누르기가 사라진다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.up()
  tr.tick(1)
  assert.equal(tr.state, 'idle')
})

test('H는 버튼과 패널 숨기기를 가리키고, 숫자 키는 아무 동작도 하지 않는다', () => {
  assert.equal(keyAction({ code: 'KeyH' }, false), 'toggle-ui')
  for (const code of ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3', 'KeyA']) assert.equal(keyAction({ code }, false), null)
})

test('자판이 한글 상태여도 키 위치로 판정한다', () => {
  assert.equal(keyAction({ code: 'KeyH', key: 'ㅗ' }, false), 'toggle-ui')
})

test('글자를 치는 중이거나 보조 키와 함께 누르면 듣지 않는다', () => {
  assert.equal(keyAction({ code: 'KeyH' }, true), null)
  assert.equal(keyAction({ code: 'KeyH', metaKey: true }, false), null)
  assert.equal(keyAction({ code: 'KeyH', ctrlKey: true }, false), null)
  assert.equal(keyAction({ code: 'KeyH', altKey: true }, false), null)
  assert.equal(keyAction({ code: 'KeyH', repeat: true }, false), null)
})

test('숯을 짧게 누르고 떼면 누름(tap)이다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  assert.equal(tr.up(0.1), 'tap')
  assert.equal(tr.state, 'idle')
})

test('입김이 된 누름은 떼어도 누름이 아니다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.tick(p.holdSec + 0.01)
  assert.equal(tr.state, 'blowing')
  assert.equal(tr.up(p.holdSec + 0.02), null)
})

test('오래 누른 것은 tick이 늦었어도 누름이 아니다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  assert.equal(tr.up(p.holdSec + 0.01), null)
})

test('끌다가 뗀 것은 누름이 아니다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.move(100 + p.dragSlopPx + 1, 100)
  assert.equal(tr.up(0.1), null)
})

test('숯 밖을 누른 것은 누름이 아니다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, false)
  assert.equal(tr.up(0.1), null)
})

test('떼는 신호가 두 번 와도 누름은 한 번이다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  assert.equal(tr.up(0.1), 'tap')
  assert.equal(tr.up(0.1), null)
})

test('취소된 누름은 떼어도 누름이 아니다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.cancel()
  assert.equal(tr.state, 'idle')
  assert.equal(tr.up(0.1), null)
})
