// 속성표(params.burnables)를 읽는 순수 함수와, 쪽지가 타는 모습, 불꽃의 반짝임

function entry(kind, p) {
  const b = p.burnables[kind]
  if (!b) throw new Error(`속성표에 없는 종류: ${kind}`)
  return b
}

// 연료량. chars는 글자 수(쪽지), 다른 종류는 0
export function fuelOf(kind, chars, p) {
  const b = entry(kind, p)
  return Math.min(b.fuelMax ?? Infinity, b.fuel + (b.fuelPerChar ?? 0) * chars)
}

// 타는 시간(초). 장작처럼 화력을 따라 줄어드는 것은 0이다
export function burnSecOf(kind, chars, p) {
  const b = entry(kind, p)
  if (b.burnSec == null) return 0
  return Math.min(b.burnSecMax ?? Infinity, b.burnSec + (b.burnSecPerChar ?? 0) * chars)
}

// 쪽지 한 장이 타는 모습. aspect는 종이의 가로/세로. 불은 둘레의 한 점에서 번진다
// 한 점 (u, v)까지의 거리는 hypot((u - ou) * aspect * stretch, (v - ov) / stretch)이고, far는 가장 먼 모서리까지다
export function burnPattern(rand, aspect) {
  let t = rand() * 2 * (aspect + 1) // 둘레를 따라간 길이. 세로가 1이다
  let origin
  if (t < aspect) origin = [t / aspect, 0]
  else if ((t -= aspect) < 1) origin = [1, t]
  else if ((t -= 1) < aspect) origin = [1 - t / aspect, 1]
  else origin = [0, 1 - (t - aspect)]
  const seed = rand() * 100
  const stretch = 0.8 * (1.25 / 0.8) ** rand()
  const far = Math.max(...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => Math.hypot((u - origin[0]) * aspect * stretch, (v - origin[1]) / stretch)))
  return { origin, seed, stretch, far }
}

// 불이 붙는 순간 flare({ level, color })에 반짝임을 건다. 겹치면 큰 쪽이 남는다
export function flareHit(flare, level, color) {
  if (level < flare.level) return
  flare.level = level
  flare.color = color
}

// 쪽지의 변주 번호를 고른다. 바로 앞의 것(last)과는 다르다. 처음이면 last는 -1
export function pickVariant(rand, count, last) {
  if (count <= 1) return 0
  if (last < 0 || last >= count) return Math.floor(rand() * count)
  const i = Math.floor(rand() * (count - 1))
  return i >= last ? i + 1 : i
}

export function flareStep(level, dt, p) {
  return level * Math.exp(-dt / p.flareSec)
}
