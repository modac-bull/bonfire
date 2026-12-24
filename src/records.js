// 태운 쪽지의 기록과 재. 순수 함수다. 저장소를 읽고 쓰는 것은 src/store.js와 src/main.js가 한다

export const RECORDS_KEY = 'bonfire.records.v1'
export const ASH_KEY = 'bonfire.ash.v1'
export const BROKEN_KEY = 'bonfire.records.v1.broken' // 읽지 못한 저장의 원문을 옮겨 두는 곳

export const emptyRecords = () => ({ next: 1, records: [] })

const MAX_DATE = 8.64e15 // 이보다 먼 시각은 날짜로 바꿀 때 던진다
const valid = (r) => r && typeof r === 'object' && Number.isInteger(r.id) && r.id > 0 && typeof r.at === 'number' && Math.abs(r.at) <= MAX_DATE && typeof r.text === 'string' && r.text !== ''

// 없으면(문자열이 아니면) 빈 상태. 읽을 수 없으면 빈 상태에 broken. 틀린 기록은 그 하나만 버린다
export function decodeRecords(text) {
  if (typeof text !== 'string') return { ...emptyRecords(), broken: false }
  let data
  try {
    data = JSON.parse(text)
  } catch {}
  if (!data || typeof data !== 'object' || data.v !== 1 || !Array.isArray(data.records)) return { ...emptyRecords(), broken: true }
  const records = data.records.filter(valid).map(({ id, at, text }) => ({ id, at, text }))
  const after = records.reduce((max, r) => Math.max(max, r.id), 0) + 1
  return { next: Number.isInteger(data.next) && data.next > after ? data.next : after, records, broken: false }
}

export function encodeRecords({ next, records }) {
  return JSON.stringify({ v: 1, next, records })
}

export function addRecord(state, text, at) {
  return { next: state.next + 1, records: [...state.records, { id: state.next, at, text }] }
}

// 번호는 다시 쓰지 않지만, 옛 저장과 섞일 때를 대비해 시각도 함께 맞춘다
export function removeRecord(state, id, at) {
  return { next: state.next, records: state.records.filter((r) => r.id !== id || r.at !== at) }
}

export function decodeAsh(text) {
  const n = typeof text === 'string' && text !== '' ? Number(text) : NaN
  return Number.isFinite(n) && n >= 0 ? n : 0
}

// 재 둔덕의 크기. 양이 늘수록 느리게 자라 상한에 가까워진다
export function ashShape(ash, p) {
  if (!(ash > 0)) return { radius: 0, height: 0 }
  const grow = 1 - Math.exp(-ash / p.ashScale)
  // 이 꼴이어야 grow가 1일 때 반올림 오차로 상한을 넘지 않는다
  return { radius: p.ashRadius[0] * (1 - grow) + p.ashRadius[1] * grow, height: p.ashMaxHeight * grow }
}
