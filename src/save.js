// 불의 상태를 브라우저 저장소에 적는 글. 순수 함수다. 글이나 파일 정보는 들어가지 않는다

export const SAVE_KEY = 'bonfire.fire.v1'
const MAX_LOGS = 40
const MAX_POWER = 100 // 이보다 큰 수는 망가진 저장으로 본다
const MAX_SEED = 2 ** 31 // 씨앗은 1씩 느는 순번이다. 이보다 크면 더 늘지 못하거나 모양 계산이 깨진다

const num = (v, lo = -Infinity, hi = Infinity) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi

export function encode(fire, logs, now) {
  return JSON.stringify({
    v: 1,
    at: now,
    power: fire.power,
    pending: fire.pending,
    // 다 타서 사라지는 중인 것은 적지 않는다
    logs: logs.filter((log) => log.left > 0).map(({ seed, kind, full, left }) => ({ seed, kind, full, left })),
  })
}

// 못 읽으면 null. 읽은 값은 그대로 믿어도 되는 모양이다
export function decode(text) {
  if (typeof text !== 'string') return null
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (!data || typeof data !== 'object' || data.v !== 1) return null
  if (!num(data.at) || !num(data.power, 0, MAX_POWER) || !num(data.pending, 0, MAX_POWER)) return null
  if (!Array.isArray(data.logs) || data.logs.length > MAX_LOGS) return null
  const logs = []
  for (const log of data.logs) {
    if (!log || typeof log !== 'object') return null
    if (!Number.isInteger(log.seed) || log.seed < 0 || log.seed > MAX_SEED) return null
    if (log.kind !== 'log' && log.kind !== 'twig') return null
    if (!num(log.full, 0, MAX_POWER) || log.full === 0 || !num(log.left, 0, log.full)) return null
    logs.push({ seed: log.seed, kind: log.kind, full: log.full, left: log.left })
  }
  return { at: data.at, power: data.power, pending: data.pending, logs }
}

// 저장한 뒤로 지난 시간(초). 시계가 뒤로 갔으면 0
export function elapsedSec(at, now) {
  return Math.max(0, (now - at) / 1000)
}
