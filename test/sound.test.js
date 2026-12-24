import { test } from 'node:test'
import assert from 'node:assert/strict'
import { soundMix } from '../src/sound.js'
import { params } from '../src/params.js'

const flames = [0, 0.1, 0.3, 0.6, 1, 1.5]
const crackle = (m) => m.sparse + m.mid + m.dense

test('어느 화력에서도 바탕 소리는 타닥 소리의 4분의 1을 넘지 않는다', () => {
  for (const f of flames) {
    const m = soundMix(f, 0, params)
    assert.ok(m.bed <= crackle(m) / 4, `flame ${f}: bed ${m.bed}, crackle ${crackle(m)}`)
    assert.ok(m.bedHz <= 300)
  }
})

test('잉걸불에서는 드문 타닥 소리만 들린다', () => {
  const m = soundMix(0, 0, params)
  assert.ok(m.sparse > 0)
  assert.equal(m.mid, 0)
  assert.equal(m.dense, 0)
})

test('화력이 오르면 타닥 소리가 잦아진다', () => {
  const mixes = flames.map((f) => soundMix(f, 0, params))
  for (let i = 1; i < mixes.length; i++) {
    assert.ok(mixes[i].mid >= mixes[i - 1].mid)
    assert.ok(mixes[i].dense >= mixes[i - 1].dense)
  }
  assert.ok(mixes.at(-1).dense > 0)
})

test('잦기를 올리면 타닥 소리가 줄지 않고, 크기를 0으로 하면 들리지 않는다', () => {
  const low = soundMix(0.5, 0, { ...params, soundCrackleRate: 0.5 })
  const high = soundMix(0.5, 0, { ...params, soundCrackleRate: 2 })
  assert.ok(high.mid >= low.mid && high.dense >= low.dense && high.mid + high.dense > low.mid + low.dense)
  assert.equal(crackle(soundMix(1, 0, { ...params, soundCrackle: 0 })), 0)
})

test('장작을 얹은 직후에는 잦은 타닥 소리가 커진다', () => {
  assert.ok(soundMix(0.3, 1, params).dense > soundMix(0.3, 0, params).dense)
})
