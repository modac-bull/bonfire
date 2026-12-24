import { BROKEN_KEY, RECORDS_KEY, addRecord, decodeRecords, encodeRecords, removeRecord } from './records.js'

// 기록 저장소. 조작할 때마다 storage를 다시 읽고 바뀐 것만 얹어 쓴다(창을 여러 개 열어도 서로 덮어쓰지 않게).
// storage는 localStorage 꼴이다. 던져도 밖으로 새지 않는다
export function createStore(storage, now = Date.now) {
  let unsaved = [] // 쓰지 못해 이 창에만 있는 기록. 번호는 음수라 저장된 것과 겹치지 않는다
  let failed = false

  function read() {
    try {
      return decodeRecords(storage.getItem(RECORDS_KEY))
    } catch {
      return decodeRecords(null)
    }
  }

  // 바뀐 상태를 쓴다. 못 썼으면 false
  function write(state, wasBroken) {
    try {
      // 읽지 못한 저장은 덮어쓰기 전에 옮겨 둔다. 먼저 옮겨 둔 것이 있으면 그것을 지킨다
      if (wasBroken && storage.getItem(BROKEN_KEY) === null) storage.setItem(BROKEN_KEY, storage.getItem(RECORDS_KEY))
      storage.setItem(RECORDS_KEY, encodeRecords(state))
      return true
    } catch {
      return false
    }
  }

  return {
    // 새것이 앞이다
    list: () => [...read().records, ...unsaved].sort((a, b) => b.at - a.at || b.id - a.id),
    add(text) {
      const state = read()
      const at = now()
      if (write(addRecord(state, text, at), state.broken)) return
      failed = true
      unsaved.push({ id: -1 - unsaved.length, at, text })
    },
    remove(id, at) {
      unsaved = unsaved.filter((r) => r.id !== id || r.at !== at)
      const state = read()
      const next = removeRecord(state, id, at)
      if (next.records.length !== state.records.length) write(next, false)
    },
    failed: () => failed,
    hasBroken() {
      try {
        return storage.getItem(BROKEN_KEY) !== null
      } catch {
        return false
      }
    },
    clearBroken() {
      try {
        storage.removeItem(BROKEN_KEY)
      } catch {}
    },
    clearAll() {
      unsaved = []
      failed = false
      try {
        storage.removeItem(RECORDS_KEY)
        storage.removeItem(BROKEN_KEY)
      } catch {}
    },
  }
}
