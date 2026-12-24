import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createStore } from '../src/store.js'
import { BROKEN_KEY, RECORDS_KEY, decodeRecords } from '../src/records.js'

function fakeStorage(fail = {}) {
  const map = new Map()
  return {
    map,
    getItem: (k) => (fail.get ? thrown() : (map.get(k) ?? null)),
    setItem: (k, v) => (fail.set ? thrown() : void map.set(k, String(v))),
    removeItem: (k) => void map.delete(k),
  }
}
const thrown = () => {
  throw new Error('저장소를 쓸 수 없음')
}
const clock = () => {
  let t = 1000
  return () => (t += 10)
}
const texts = (store) => store.list().map((r) => r.text)

test('더한 기록은 새것부터 보이고 저장소에 적힌다', () => {
  const storage = fakeStorage()
  const store = createStore(storage, clock())
  store.add('첫째')
  store.add('둘째')
  assert.deepEqual(texts(store), ['둘째', '첫째'])
  assert.equal(decodeRecords(storage.map.get(RECORDS_KEY)).records.length, 2)
  assert.equal(store.failed(), false)
})

test('창 두 개가 번갈아 더해도 둘 다 남고 번호가 겹치지 않는다', () => {
  const storage = fakeStorage()
  const now = clock()
  const a = createStore(storage, now)
  const b = createStore(storage, now)
  a.add('a1')
  b.add('b1')
  a.add('a2')
  assert.deepEqual(texts(b), ['a2', 'b1', 'a1'])
  assert.equal(new Set(b.list().map((r) => r.id)).size, 3)
})

test('옛 목록의 지우기가 다른 창의 새 기록을 지우지 않는다', () => {
  const storage = fakeStorage()
  const now = clock()
  const a = createStore(storage, now)
  const b = createStore(storage, now)
  a.add('하나')
  a.add('둘')
  const [old] = a.list() // A가 보고 있는 '둘'
  b.remove(old.id, old.at)
  b.add('셋')
  a.remove(old.id, old.at)
  assert.deepEqual(texts(a), ['셋', '하나'])
})

test('읽지 못하는 저장은 덮어쓰기 전에 옮겨 둔다', () => {
  const storage = fakeStorage()
  storage.map.set(RECORDS_KEY, '{')
  const store = createStore(storage, clock())
  assert.equal(store.hasBroken(), false)
  store.add('새 글')
  assert.equal(storage.map.get(BROKEN_KEY), '{')
  assert.equal(store.hasBroken(), true)
  assert.deepEqual(texts(store), ['새 글'])
  store.clearBroken()
  assert.equal(store.hasBroken(), false)
})

test('이미 옮겨 둔 것이 있으면 그것을 지키고 새로 옮기지 않는다', () => {
  const storage = fakeStorage()
  storage.map.set(BROKEN_KEY, '옛것')
  storage.map.set(RECORDS_KEY, '{')
  createStore(storage, clock()).add('새 글')
  assert.equal(storage.map.get(BROKEN_KEY), '옛것')
})

test('옮겨 둘 수 없으면 깨진 저장을 덮어쓰지 않는다', () => {
  const storage = fakeStorage()
  storage.map.set(RECORDS_KEY, '{')
  const real = storage.setItem
  storage.setItem = (k, v) => (k === BROKEN_KEY ? thrown() : real(k, v))
  const store = createStore(storage, clock())
  store.add('새 글')
  assert.equal(storage.map.get(RECORDS_KEY), '{')
  assert.deepEqual(texts(store), ['새 글'])
  assert.equal(store.failed(), true)
})

test('쓰지 못해도 던지지 않고, 그 기록은 이 창에서 보인다', () => {
  const store = createStore(fakeStorage({ set: true }), clock())
  assert.doesNotThrow(() => store.add('못 쓴 글'))
  assert.deepEqual(texts(store), ['못 쓴 글'])
  assert.equal(store.failed(), true)
})

test('쓰지 못한 기록도 지울 수 있다', () => {
  const store = createStore(fakeStorage({ set: true }), clock())
  store.add('못 쓴 글')
  const [r] = store.list()
  store.remove(r.id, r.at)
  assert.deepEqual(texts(store), [])
})

test('읽지 못해도 던지지 않고 빈 목록이다', () => {
  const store = createStore(fakeStorage({ get: true }), clock())
  assert.doesNotThrow(() => store.list())
  assert.deepEqual(store.list(), [])
  assert.equal(store.hasBroken(), false)
})

test('모두 지우면 목록이 비고 열쇠가 없다', () => {
  const storage = fakeStorage()
  storage.map.set(BROKEN_KEY, 'x')
  const store = createStore(storage, clock())
  store.add('글')
  store.clearAll()
  assert.deepEqual(store.list(), [])
  assert.equal(storage.map.size, 0)
})
