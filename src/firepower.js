// 화력 모델. 순수 함수이고, fire({ power, pending })를 고친다. p는 params와 같은 모양이다

const FROZEN = 1e12 // 감쇠 멈춤: 잦아드는 데 걸리는 시간을 아주 길게 둔다

export function advance(fire, dt, p, blowing = false) {
  const cap = p.maxPower - p.floor
  const x0 = Math.max(0, fire.power - p.floor)
  const td = p.freezeDecay ? FROZEN : (p.halfLifeMin * 60) / Math.LN2
  let ti = p.igniteSec
  if (Math.abs(td - ti) < td * 1e-6) ti = td * (1 - 1e-6) // 두 시간이 같으면 아래 식의 분모가 0이 된다
  const ed = Math.exp(-dt / td)
  const ei = Math.exp(-dt / ti)
  let x = x0 * ed + fire.pending * (td / (td - ti)) * (ed - ei)
  const pending = fire.pending * ei
  if (blowing) {
    const target = p.reviveTarget - p.floor
    if (target > 0) x = Math.max(x, Math.min(target, x0 + (target / p.reviveSec) * dt))
  }
  x = Math.min(Math.max(x, 0), cap)
  fire.pending = Math.max(0, Math.min(pending, cap - x))
  fire.power = p.floor + x
}

export function createFire(p) {
  return { power: p.startPower, pending: 0 }
}

// 넣은 연료는 서서히 불붙는다. 상한을 넘는 만큼은 버린다. 실제로 더한 양을 돌려준다
export function addFuel(fire, amount, p) {
  const room = p.maxPower - p.floor - (Math.max(0, fire.power - p.floor) + fire.pending)
  const added = Math.max(0, Math.min(amount, room))
  fire.pending += added
  return added
}

export function setPower(fire, value, p) {
  fire.power = Math.min(Math.max(value, p.floor), p.maxPower)
  fire.pending = 0
}

// 불꽃 양: 잉걸불(바닥)에서 0, 화력 1에서 1
export function flameOf(fire, p) {
  return Math.max(0, fire.power - p.floor) / (1 - p.floor)
}

export function flameShape(flame, p) {
  const f = Math.max(flame, 0)
  return {
    height: p.flameSize * p.heightPerSize * f ** p.heightExp,
    radius: p.flameSize * p.radiusPerSize * (p.radiusAtEmber + (1 - p.radiusAtEmber) * Math.min(f, 1)),
    opacity: Math.min(1, f / p.opacityFullAt),
  }
}

export function noteFuel(chars, p) {
  return Math.min(p.noteFuelMax, p.noteFuelBase + p.noteFuelPerChar * chars)
}

export function noteBurnSec(chars, p) {
  return Math.min(p.noteBurnMaxSec, p.noteBurnBaseSec + p.noteBurnPerCharSec * chars)
}

// 내려다볼수록 불꽃 밝기를 줄이는 배율. 조각이 한 점에 겹쳐 하얗게 뭉치는 것을 던다
export function topFade(elevationDeg, p) {
  const t = Math.min(1, Math.max(0, (elevationDeg - p.topDimFromDeg) / (p.topDimToDeg - p.topDimFromDeg)))
  return 1 - p.topDim * t * t * (3 - 2 * t)
}
