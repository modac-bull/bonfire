// 장작 더미 모델. 순수 함수다. 더미는 화력을 따라가기만 하고 화력에 영향을 주지 않는다
// 항목은 { seed, kind: 'log' | 'twig', full, left }이고, 배열의 앞쪽이 오래된 것이다
// 규칙은 docs/superpowers/specs/2026-12-24-m1-fire-design.md의 '더미 모델'

const TWIG_SPLIT = [0.4, 0.33, 0.27]

const total = (logs) => logs.reduce((sum, log) => sum + log.left, 0)

// 남은 불: 바닥 위로 남은 화력에 아직 불붙지 않은 연료를 더한 값
export function fuelLeft(fire, p) {
  return Math.max(0, fire.power - p.floor) + fire.pending
}

// 남은 나무가 남은 불 x를 넘지 않게 덜어 낸다. left만 고치고 배열에서 빼지는 않는다
export function burnDown(logs, x, p) {
  const alive = logs.filter((log) => log.kind === 'log' && log.left > 0)
  for (let i = 0; i < alive.length - p.pileMax; i++) alive[i].left = 0

  let d = total(logs) - x
  while (d > 1e-12) {
    // 잔가지가 남아 있으면 잔가지에서만 던다. 같은 종류 안에서는 오래된 것이 먼저
    const twigs = logs.filter((log) => log.kind === 'twig' && log.left > 0)
    const order = twigs.length ? twigs : logs.filter((log) => log.left > 0)
    if (!order.length) break
    const weights = order.map((_, k) => p.pileSpread ** k)
    const weightSum = weights.reduce((a, b) => a + b, 0)
    let taken = 0
    order.forEach((log, k) => {
      const take = Math.min(log.left, (d * weights[k]) / weightSum)
      log.left -= take
      taken += take
    })
    d -= taken
  }

  for (const log of logs) if (log.left > 0 && log.left <= log.full * p.pileDoneFrac) log.left = 0
}

// 모자란 만큼 장작을 채운다. 자투리는 채우지 않는다. 다음에 쓸 씨앗을 돌려준다
export function fillUp(logs, x, p, seed) {
  let have = total(logs)
  while (x - have >= p.pileFillShare - 1e-12) {
    logs.push({ seed: seed++, kind: 'log', full: p.pileFillShare, left: p.pileFillShare })
    have += p.pileFillShare
  }
  return seed
}

// 되살리기에 얹을 잔가지 셋의 몫. 나무가 충분하면 빈 배열
export function twigShares(logs, p) {
  const gap = p.reviveTarget - p.floor - total(logs)
  return gap > p.twigMinGap ? TWIG_SPLIT.map((k) => k * gap) : []
}
