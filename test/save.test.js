import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encode, decode, elapsedSec, SAVE_KEY } from '../src/save.js'

const entry = { seed: 4, kind: 'twig', full: 0.1, left: 0.05 }
const good = () => JSON.parse(encode({ power: 0.3, pending: 0.1 }, [entry], 1000))
const broken = (change) => {
  const data = good()
  change(data)
  return JSON.stringify(data)
}

test('저장 항목의 이름은 bonfire.fire.v1이다', () => {
  assert.equal(SAVE_KEY, 'bonfire.fire.v1')
})

test('적은 것을 읽으면 같다', () => {
  assert.deepEqual(decode(encode({ power: 0.3, pending: 0.1 }, [entry], 1000)), { at: 1000, power: 0.3, pending: 0.1, logs: [entry] })
})

test('화면용 필드는 저장하지 않는다', () => {
  const text = encode({ power: 0.3, pending: 0 }, [{ ...entry, view: { mesh: 1 } }], 1000)
  assert.ok(!text.includes('view'))
})

test('못 읽는 저장은 없는 것으로 본다', () => {
  const cases = {
    'null': null,
    '빈 글': '',
    '잘린 JSON': '{',
    '배열': '[]',
    '숫자': 5,
    '판이 다름': broken((d) => (d.v = 2)),
    '화력이 글자': broken((d) => (d.power = '0.3')),
    '화력이 너무 큼': JSON.stringify(good()).replace('"power":0.3', '"power":1e308'),
    '화력이 음수': broken((d) => (d.power = -1)),
    '시각이 없음': broken((d) => delete d.at),
    '연료가 음수': broken((d) => (d.pending = -0.1)),
    '더미가 배열이 아님': broken((d) => (d.logs = {})),
    '더미가 41개': broken((d) => (d.logs = Array.from({ length: 41 }, () => entry))),
    '항목이 null': broken((d) => (d.logs = [null])),
    '씨앗이 음수': broken((d) => (d.logs[0].seed = -1)),
    '씨앗이 소수': broken((d) => (d.logs[0].seed = 1.5)),
    '모르는 종류': broken((d) => (d.logs[0].kind = 'stone')),
    '몫이 0': broken((d) => (d.logs[0].full = 0)),
    '몫이 음수': broken((d) => (d.logs[0].full = -1)),
    '남은 양이 몫보다 큼': broken((d) => (d.logs[0].left = 0.2)),
    '남은 양이 음수': broken((d) => (d.logs[0].left = -0.1)),
  }
  for (const [name, text] of Object.entries(cases)) assert.equal(decode(text), null, name)
})

test('지난 시간은 초로 센다', () => {
  assert.equal(elapsedSec(1000, 61000), 60)
})

test('시계가 뒤로 갔으면 지난 시간이 없다', () => {
  assert.equal(elapsedSec(5000, 1000), 0)
})

test('다 탄 장작은 저장하지 않는다', () => {
  const logs = [{ ...entry, seed: 1, left: 0 }, entry]
  assert.deepEqual(decode(encode({ power: 0.3, pending: 0 }, logs, 1000)).logs, [entry])
})

test('사라지는 중인 장작이 많아도 저장을 다시 읽을 수 있다', () => {
  const gone = Array.from({ length: 30 }, (_, i) => ({ seed: i, kind: 'log', full: 0.1, left: 0 }))
  const alive = Array.from({ length: 24 }, (_, i) => ({ seed: 30 + i, kind: 'log', full: 0.1, left: 0.05 }))
  assert.equal(decode(encode({ power: 1.4, pending: 0 }, [...gone, ...alive], 1000)).logs.length, 24)
})

test('씨앗이 터무니없이 크면 못 읽는 저장이다', () => {
  for (const seed of [2 ** 31 + 1, 2 ** 53 - 1, 1e300]) assert.equal(decode(broken((d) => (d.logs[0].seed = seed))), null, String(seed))
  assert.notEqual(decode(broken((d) => (d.logs[0].seed = 99999))), null)
})
