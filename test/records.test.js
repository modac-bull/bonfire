import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addRecord, ashShape, decodeAsh, decodeRecords, emptyRecords, encodeRecords, removeRecord } from '../src/records.js'
import { params } from '../src/params.js'

const three = () => [10, 20, 30].reduce((s, at, i) => addRecord(s, `글 ${i + 1}`, at), emptyRecords())
const roundTrip = (state) => decodeRecords(encodeRecords(state))

test('기록을 적었다 읽으면 같다', () => {
  const back = roundTrip(three())
  assert.equal(back.broken, false)
  assert.deepEqual(back.records, three().records)
  assert.equal(back.next, 4)
})

test('꺾쇠, 따옴표, 줄바꿈, 이모지, 300자 글이 그대로 돌아온다', () => {
  const odd = '<script>alert(1)</script>\n"따옴표" 🔥'
  const long = '가'.repeat(300)
  const back = roundTrip(addRecord(addRecord(emptyRecords(), odd, 1), long, 2))
  assert.equal(back.records[0].text, odd)
  assert.equal(back.records[1].text, long)
})

test('번호는 1부터 차례로 붙고, 지운 번호를 다시 쓰지 않는다', () => {
  let state = three()
  assert.deepEqual(state.records.map((r) => r.id), [1, 2, 3])
  state = addRecord(removeRecord(state, 3, 30), '새 글', 40)
  assert.equal(state.records.at(-1).id, 4)
  assert.equal(addRecord(roundTrip(state), '또', 50).records.at(-1).id, 5)
})

test('번호와 시각이 모두 맞는 것만 지운다', () => {
  assert.equal(removeRecord(three(), 2, 999).records.length, 3)
  assert.deepEqual(removeRecord(three(), 2, 20).records.map((r) => r.id), [1, 3])
})

test('더하고 지워도 받은 상태는 바뀌지 않는다', () => {
  const state = three()
  const copy = structuredClone(state)
  addRecord(state, 'x', 1)
  removeRecord(state, 1, 10)
  assert.deepEqual(state, copy)
})

test('저장이 없으면 빈 상태이고 깨진 것이 아니다', () => {
  assert.deepEqual(decodeRecords(null), { next: 1, records: [], broken: false })
})

test('읽을 수 없는 글은 깨진 것으로 알리고 빈 상태를 준다', () => {
  for (const text of ['{', '{"v":2}', '{"v":1,"records":5}', 'null', '']) {
    assert.deepEqual(decodeRecords(text), { next: 1, records: [], broken: true }, text)
  }
})

test('틀린 기록 하나만 버린다', () => {
  const text = JSON.stringify({
    v: 1,
    next: 9,
    records: [{ id: 1, at: 1, text: 'a' }, { id: '2', at: 2, text: 'b' }, { id: 3, at: 3 }, { id: 4, at: 4, text: 'd' }, null, { id: 5, at: 5, text: '' }],
  })
  const back = decodeRecords(text)
  assert.equal(back.broken, false)
  assert.deepEqual(back.records.map((r) => r.id), [1, 4])
  assert.equal(back.next, 9)
})

test('다음 번호가 저장에 없거나 작으면 가장 큰 번호의 다음이다', () => {
  const records = [{ id: 7, at: 1, text: 'a' }]
  assert.equal(decodeRecords(JSON.stringify({ v: 1, records })).next, 8)
  assert.equal(decodeRecords(JSON.stringify({ v: 1, next: 2, records })).next, 8)
})

test('재의 양은 0 이상의 유한한 수만 읽는다', () => {
  assert.equal(decodeAsh('12.5'), 12.5)
  for (const text of [null, 'x', '-1', 'Infinity', '']) assert.equal(decodeAsh(text), 0, String(text))
})

test('재가 없으면 둔덕이 없고, 늘수록 자라되 상한을 넘지 않는다', () => {
  assert.deepEqual(ashShape(0, params), { radius: 0, height: 0 })
  const ten = ashShape(15, params)
  assert.ok(ten.height / params.ashMaxHeight > 0.11 && ten.height / params.ashMaxHeight < 0.13)
  const more = ashShape(60, params)
  assert.ok(more.height > ten.height && more.radius > ten.radius)
  const huge = ashShape(1e9, params)
  assert.ok(huge.radius <= 0.46 && huge.height <= 0.02)
})

test('장작은 재를 조금, 쪽지는 더 남기고 잔가지는 남기지 않는다', () => {
  const b = params.burnables
  assert.deepEqual([b.log.ash, b.twig.ash, b.note.ash], [0.5, 0, 1.5])
})

test('날짜로 바꿀 수 없는 시각의 기록은 버린다', () => {
  const records = [{ id: 1, at: 1e300, text: 'a' }, { id: 2, at: -9e15, text: 'b' }, { id: 3, at: 8.64e15, text: 'c' }]
  const back = decodeRecords(JSON.stringify({ v: 1, records }))
  assert.deepEqual(back.records.map((r) => r.id), [3])
  for (const r of back.records) assert.doesNotThrow(() => new Date(r.at).toISOString())
})
