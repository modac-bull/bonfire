import { test } from 'node:test'
import assert from 'node:assert/strict'
import { params } from '../src/params.js'
import { saverMode, frameDue } from '../src/saver.js'

const P = (over = {}) => ({ ...params, ...over })

test('조작한 지 10초가 안 됐으면 활동이다', () => {
  assert.equal(saverMode(9999, 0, true, P()), 'active')
  assert.equal(saverMode(10000, 0, true, P()), 'idle')
})

test('창이 뒤에 있으면 조작 시각과 상관없이 쉼이다', () => {
  assert.equal(saverMode(100, 0, false, P()), 'idle')
})

test('활동이면 늘 그린다', () => {
  assert.equal(frameDue(1008, 1000, 1000, true, P()), true)
})

test('쉼이면 간격이 차야 그린다', () => {
  assert.equal(frameDue(20016, 20000, 0, true, P()), false)
  assert.equal(frameDue(20032, 20000, 0, true, P()), true)
})

test('프레임 수를 바꾸면 간격이 따라간다', () => {
  assert.equal(frameDue(20090, 20000, 0, true, P({ fpsIdle: 10 })), false)
  assert.equal(frameDue(20099, 20000, 0, true, P({ fpsIdle: 10 })), true)
})

test('처음에는 쉼이어도 그린다', () => {
  assert.equal(frameDue(5, -Infinity, 0, false, P()), true)
})
