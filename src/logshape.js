import { mulberry32 } from './rand.js'

// 장작의 모양과 자세, 타면서 바뀌는 모습. 순수 함수다. 숫자는 params.log에 있다

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// 가운데점에서 방향(단위 벡터)으로 양쪽에 길이의 절반씩 뻗는다
const span = (mid, dir, length) => ({
  base: [mid[0] + (dir[0] * length) / 2, mid[1] + (dir[1] * length) / 2, mid[2] + (dir[2] * length) / 2],
  tip: [mid[0] - (dir[0] * length) / 2, mid[1] - (dir[1] * length) / 2, mid[2] - (dir[2] * length) / 2],
})

// 씨앗 하나가 장작 하나를 정한다. base는 바깥쪽 끝, tip은 가운데 쪽 끝이다
export function describeLog(seed, kind, p) {
  const c = p.log
  const size = kind === 'twig' ? c.twig : c.wood
  const rand = mulberry32(Math.imul(seed + 1, 2654435761) ^ (kind === 'twig' ? 0x5bd1e995 : 0))
  const pick = ([lo, hi]) => lo + (hi - lo) * rand()

  const radius = pick(size.radius)
  const length = pick(size.length)
  const taper = pick(size.taper)
  const bend = pick(size.bend)
  const wobble = rand() // 굵기를 울퉁불퉁하게 할 잡음의 씨앗
  const tint = pick(c.tint)

  // 넣은 순번에 황금각을 곱해, 연달아 넣은 장작이 같은 쪽에 몰리지 않게 한다
  const angle = seed * c.angleStep + (rand() * 2 - 1) * c.angleJitter
  const out = [Math.cos(angle), 0, Math.sin(angle)]
  const poseRoll = rand()
  let stand
  if (kind === 'twig') {
    // 윗동의 높이를 먼저 정하고, 길이에 맞춰 밑동을 바닥에 둔다
    const tipY = pick(c.twigTipY)
    const baseY = radius
    const reach = Math.sqrt(length * length - (tipY - baseY) ** 2)
    const off = (rand() * 2 - 1) * c.leanTipOff
    const tip = [out[0] * off, tipY, out[2] * off]
    stand = { base: [tip[0] + out[0] * reach, baseY, tip[2] + out[2] * reach], tip }
  } else if (poseRoll < c.leanShare) {
    // 기댄 것: 밑동은 원 위에, 몸통은 가운데 위의 한 점을 지나 뻗는다
    const ring = pick(c.leanBase)
    const base = [out[0] * ring, radius * 0.5, out[2] * ring]
    const side = (rand() * 2 - 1) * c.leanTipOff
    const aim = [-out[2] * side, pick(c.leanTipY), out[0] * side]
    const d = [aim[0] - base[0], aim[1] - base[1], aim[2] - base[2]]
    const n = Math.hypot(d[0], d[1], d[2])
    stand = { base, tip: [base[0] + (d[0] / n) * length, base[1] + (d[1] / n) * length, base[2] + (d[2] / n) * length] }
  } else if (poseRoll < c.leanShare + c.crossShare) {
    // 걸친 것: 다른 장작 위에 얹혀 가운데를 가로지른다
    const [lo, hi] = c.crossY
    const tilt = (rand() * 2 - 1) * c.crossTilt
    const y = lo + tilt + (hi - lo - 2 * tilt) * rand()
    const slide = (rand() * 2 - 1) * c.crossOff
    const rise = (2 * tilt) / length
    const flat = Math.sqrt(1 - rise * rise)
    stand = span([out[0] * slide, y, out[2] * slide], [out[0] * flat, rise, out[2] * flat], length)
  } else {
    // 누운 것: 바닥에서 한쪽 끝이 가운데를 향한다
    const slide = pick(c.flatOff)
    stand = span([out[0] * slide, radius, out[2] * slide], out, length)
  }

  const lieAngle = rand() * Math.PI * 2
  const lieTurn = rand() * Math.PI * 2
  const lieRing = Math.sqrt(rand()) * c.lieRadius
  const lie = span([Math.cos(lieAngle) * lieRing, radius * (1 - c.thinAtEnd), Math.sin(lieAngle) * lieRing], [Math.cos(lieTurn), 0, Math.sin(lieTurn)], length)

  return { seed, radius, length, taper, bend, wobble, wobbleAmount: size.wobble, tint, stand, lie }
}

// 탄 정도 b(0 새 장작, 1 다 탐)에 따른 모습
export function burnLook(b, p) {
  const c = p.log
  b = Number.isFinite(b) ? Math.min(1, Math.max(0, b)) : 1
  return {
    thick: 1 - c.thinAtEnd * b,
    long: 1 - c.shortAtEnd * b,
    slump: smoothstep(c.slumpFrom, c.slumpTo, b),
    char: Math.min(1, b / c.charAt),
    glow: smoothstep(c.glowFrom, c.glowTo, b),
    scale: 1 - smoothstep(c.vanishFrom, 1, b),
  }
}
