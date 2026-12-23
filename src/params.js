// 조절할 수 있는 수치와 선택 전부. 다른 파일에 숫자를 흩어 두지 않는다.
// 값의 뜻은 docs/superpowers/specs/2026-12-23-m0-fire-prototype-design.md
export const params = {
  // 비교
  style: 'particles', // 'particles' | 'shader' | 'volume'
  freezeDecay: false,
  measureDraw: false,

  // 화력
  startPower: 0.4,
  floor: 0.06,
  maxPower: 1.5,
  halfLifeMin: 8,
  igniteSec: 2.5,
  logFuel: 0.45,
  logBurnMin: 3,
  noteFuelBase: 0.03,
  noteFuelPerChar: 0.002,
  noteFuelMax: 0.3,
  noteBurnBaseSec: 3,
  noteBurnPerCharSec: 0.03,
  noteBurnMaxSec: 12,
  reviveTarget: 0.4,
  reviveSec: 3,
  presetCalm: 0.4, // '잔불'. '잉걸불'은 floor
  presetBlaze: 1.0, // '활활'

  // 불꽃 양에서 크기로
  heightPerSize: 1.0,
  heightExp: 0.6,
  radiusPerSize: 0.24,
  radiusAtEmber: 0.6,
  opacityFullAt: 0.06,

  // 불꽃, 세 방식 공통 (flameSize와 bands 말고는 시작값)
  flameSize: 1.0,
  colorCore: '#ffb347',
  colorOuter: '#ff3d0c',
  brightness: 1.6,
  sway: 0.5,
  swaySpeed: 1.0,
  sparkRate: 14, // 불꽃 양 1일 때 초당 태어나는 불티 수
  bands: 0, // 색 띠. 2 이상이면 그 수만큼 단계로 끊는다

  // 방식별 (particleCount와 volumeSteps 말고는 시작값)
  particleCount: 800,
  particleSize: 0.16,
  shaderNoiseScale: 2.2,
  shaderErosion: 0.55,
  volumeSteps: 48,
  volumeDensity: 1.6,

  // 빛과 화면 (시작값)
  lightIntensity: 12,
  emberGlow: 1.5,
  exposure: 1.0,

  // 소리
  volume: 0.5,

  // 카메라
  fov: 45,
  targetY: 0.4,
  damping: 0.06,
  minPolarDeg: 30,
  maxPolarDeg: 88,
  minDistance: 1.6,
  maxDistance: 7,
  startDistance: 3.2,
  startElevationDeg: 20,

  // 길게 누르기
  holdSec: 0.3,
  dragSlopPx: 6,
  pickY: 0.18, // 숯 더미를 감싼 판정용 공의 높이와 반지름 (시작값)
  pickRadius: 0.42,

  // 장작
  logFlySec: 0.6,
  logFadeSec: 10,

  // 쪽지
  noteMaxChars: 300,
  noteWidth: 0.3,
  noteHeight: 0.38,
  noteShowDistance: 1.0,
  noteShowSec: 1.0,
  noteFlySec: 1.5,
  noteIgniteDelaySec: 0.4,

  // 한도
  maxPixelRatio: 2,
  maxVisualDt: 0.1,
  sparkMax: 400,
  particleMax: 3000,
}

// 조절 패널 슬라이더의 [최소, 최대, 간격]
export const ranges = {
  halfLifeMin: [0.1, 60, 0.1],
  floor: [0, 0.3, 0.01],
  logFuel: [0.05, 1, 0.01],
  logBurnMin: [0.2, 10, 0.1],
  igniteSec: [0.5, 6, 0.1],
  reviveSec: [0.5, 10, 0.1],
  flameSize: [0.3, 2, 0.01],
  brightness: [0.2, 6, 0.01],
  sway: [0, 1, 0.01],
  swaySpeed: [0.1, 3, 0.01],
  sparkRate: [0, 60, 1],
  bands: [0, 8, 1],
  particleCount: [200, 3000, 10],
  particleSize: [0.03, 0.5, 0.005],
  shaderNoiseScale: [0.5, 6, 0.05],
  shaderErosion: [0, 1, 0.01],
  volumeSteps: [16, 96, 1],
  volumeDensity: [0.2, 6, 0.05],
  lightIntensity: [0, 40, 0.1],
  emberGlow: [0, 6, 0.05],
  exposure: [0.2, 3, 0.01],
  volume: [0, 1, 0.01],
}
