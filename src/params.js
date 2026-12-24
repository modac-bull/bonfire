// 조절할 수 있는 수치와 선택 전부. 다른 파일에 숫자를 흩어 두지 않는다.
// 값의 뜻은 docs/superpowers/specs/의 M0, M1, M2 설계 문서
export const params = {
  // 확인
  freezeDecay: false,
  measureDraw: false,

  // 화력
  startPower: 0.4,
  floor: 0.06,
  maxPower: 1.5,
  halfLifeMin: 8,
  igniteSec: 2.5,
  logFuelMin: 0.02, // 상한에서 넣은 장작도 이만큼은 몫을 갖는다
  reviveTarget: 0.4,
  reviveSec: 3,
  presetCalm: 0.4, // '잔불'. '잉걸불'은 floor
  presetBlaze: 1.0, // '활활'

  // 속성표. 물체 종류마다 타는 모습을 정한다. src/burn.js가 읽는다. 종류를 더할 때 한 줄을 더한다
  // fuel 연료량(글자당 fuelPerChar, 상한 fuelMax), igniteDelaySec 얹힌 뒤 연료가 들어가기까지,
  // burnSec 타는 시간(장작은 화력을 따라 줄어들어 쓰지 않는다), flameColor 불이 붙을 때 불꽃이 물드는 색,
  // flare 반짝임 세기, smoke 연기 양과 색, sound 반응음, ash 불이 붙을 때 느는 재의 양
  burnables: {
    log: { fuel: 0.45, igniteDelaySec: 0, flameColor: null, flare: 0.5, smoke: { amount: 0.5, color: '#8a8580' }, sound: 'thud', ash: 0.5 },
    twig: { fuel: 0, igniteDelaySec: 0, flameColor: null, flare: 0.2, smoke: { amount: 0.2, color: '#8a8580' }, sound: null, ash: 0 }, // 연료는 되살리기가 정한다
    note: {
      fuel: 0.03,
      fuelPerChar: 0.002,
      fuelMax: 0.3,
      igniteDelaySec: 0.4,
      burnSec: 3,
      burnSecPerChar: 0.03,
      burnSecMax: 12,
      flare: 1.0,
      sound: 'whoosh',
      ash: 1.5,
      // 변주. 쪽지마다 하나가 무작위로 정해진다(M3). 불꽃 색, 연기, '화르륵' 소리의 높낮이(Hz)와 길이(초)
      variants: [
        { name: '노란빛', flameColor: '#ffc94a', smoke: { amount: 1.0, color: '#d8d4cc' }, sound: { from: 400, to: 1800, sec: 0.7 } },
        { name: '푸른빛', flameColor: '#2f7bff', smoke: { amount: 0.6, color: '#b8c4d0' }, sound: { from: 600, to: 2600, sec: 0.6 } },
        { name: '초록빛', flameColor: '#35c95a', smoke: { amount: 0.8, color: '#c4ccb8' }, sound: { from: 350, to: 1500, sec: 0.8 } },
        { name: '보랏빛', flameColor: '#9a4dff', smoke: { amount: 0.7, color: '#c8bcd0' }, sound: { from: 500, to: 2200, sec: 0.7 } },
        { name: '붉은빛', flameColor: '#ff3a2a', smoke: { amount: 1.4, color: '#a09a94' }, sound: { from: 250, to: 1100, sec: 1.0 } },
      ],
    },
  },
  flareSec: 0.8, // 반짝임이 잦아드는 시간
  flareLight: 0.35, // 반짝임이 불빛을 밝히는 정도
  flareTint: 0.9, // 반짝임이 불꽃의 색을 물체의 색으로 물들이는 정도

  // 장작 더미. 남은 나무가 화력을 따른다
  pileSpread: 0.5, // 오래된 장작이 얼마나 먼저 타는가. 1이면 모두 같이 탄다
  pileFillShare: 0.11, // 처음 장작과 조절 패널 장작의 몫
  pileDoneFrac: 0.03, // 이만큼 남으면 다 탄 것으로 본다
  pileMax: 24,
  twigMinGap: 0.05, // 이보다 모자라야 잔가지가 나온다
  twigMax: 6, // 타고 있는 잔가지가 이만큼이면 더 얹지 않는다

  // 불꽃 양에서 크기로
  heightPerSize: 1.0,
  heightExp: 0.6,
  radiusPerSize: 0.24,
  radiusAtEmber: 0.6,
  opacityFullAt: 0.06,

  // 불꽃
  flameSize: 1.0,
  colorCore: '#ffb347',
  colorOuter: '#ff3d0c',
  brightness: 1.6,
  sway: 0.5,
  swaySpeed: 1.0,
  topDim: 0.45, // 내려다볼 때 불꽃 밝기를 줄이는 정도. 아래 두 각 사이에서 서서히 준다
  topDimFromDeg: 35,
  topDimToDeg: 60,
  sparkRate: 14, // 불꽃 양 1일 때 초당 태어나는 불티 수
  sparkLife: [1.2, 2.5], // 불티의 수명(초)
  sparkSize: 0.022,
  blowSparkRate: 45, // 입김을 불 때 더 태어나는 불티 수(초당)

  // 연기. 물체에 불이 붙는 순간에만 난다
  smokeAmount: 1.0, // 전체 배율. 0이면 연기가 없다
  smokePerUnit: 14, // 속성표의 연기 양 1이 내는 입자 수
  smokeLife: [2, 3.5], // 수명(초)
  smokeRise: [0.25, 0.5], // 오르는 속도
  smokeSize: 0.5,
  smokeAlpha: 0.16,

  // 파티클
  particleCount: 800,
  particleSize: 0.16,

  // 빛과 화면 (시작값)
  lightIntensity: 12,
  emberGlow: 1.5,
  blowEmberGlow: 1.5, // 입김을 불 때 숯이 더 빛나는 배율
  shadows: true, // 불빛이 돌의 그림자를 드리운다
  shadowMapSize: 1024,
  shadowBias: -0.0005,
  shadowNormalBias: 0.005,
  shadowRadius: 4, // 그림자 가장자리의 부드러움
  skyIntensity: 1.2, // 밤하늘에서 내려오는 옅은 빛
  emberChunks: 14,
  emberRadius: 0.22,
  emberPulse: 0.25, // 숯 조각이 숨 쉬는 폭과 박자(조각마다 이 범위에서 다르다)
  emberPulseSpeed: [0.5, 1.3],
  exposure: 1.0,

  // 소리
  volume: 0.5,
  soundBed: 1, // 낮게 깔리는 바탕 소리의 크기. 크면 물소리처럼 들린다
  soundCrackle: 1, // 타닥 소리의 크기
  soundCrackleRate: 1, // 타닥 소리의 잦기. 화력과 곱해진다

  // 밤하늘. src/stars.js가 읽는다
  starCount: 1500,
  starBrightness: 2.4,
  starTwinkle: 0.25, // 반짝이는 폭(0이면 가만히 있다)
  starSize: 2.2, // 가장 큰 별의 크기(화소)
  skyZenith: '#03050a',
  skyHorizon: '#0a0f1c', // 안개도 이 색이다. 땅이 하늘로 이어진다

  // 카메라
  fov: 45,
  targetY: 0.4,
  damping: 0.06,
  minPolarDeg: 30,
  maxPolarDeg: 88,
  minDistance: 1.6,
  maxDistance: 7,
  startDistance: 3.2,
  startElevationDeg: 8, // 낮아야 불 위로 별이 보인다. 화면의 3분의 1쯤이 하늘이다

  // 길게 누르기
  holdSec: 0.3,
  blowResponseSec: 0.25, // 입김 세기가 따라오는 시간
  dragSlopPx: 6,
  pickY: 0.18, // 숯 더미를 감싼 판정용 공의 높이와 반지름 (시작값)
  pickRadius: 0.42,

  // 끌어다 놓기. src/drag.js가 읽는다
  dropRadius: 0.45, // 포인터가 가리키는 선이 불기둥에서 이 안을 지나면 불 위다
  dropHeadroom: 0.5, // 불기둥은 불꽃 꼭대기에서 이만큼 더 올라간다
  dropBlend: 3, // dropRadius의 이 배수 밖에서는 끄는 물체가 집은 깊이 그대로다
  dragMinY: 0.12, // 끄는 물체가 이보다 낮아지지 않는다
  dragFollowSec: 0.08, // 끄는 물체가 포인터를 따라오는 시간
  returnSec: 0.3, // 불 밖에 놓았을 때 돌아가는 시간
  // 손에 든 쪽지의 크기와 자리(화면에 대한 비율). 왼쪽 아래다. 오른쪽은 조절 패널이 가린다
  noteHold: { height: 0.34, left: 0.03, bottom: 0.05, maxWidth: 0.3 },

  // 장작
  pilePosition: [-1.1, -0.35], // 장작더미의 자리(x, z). 처음 카메라에서 왼쪽 뒤다. 불빛을 받은 면이 카메라 쪽에서 보인다
  logFlySec: 0.6,
  dropFlySec: [0.15, 0.4], // 불 위에 놓은 장작이 제자리에 얹히는 시간. 거리에 비례한다
  logSmoothSec: 1.5, // 탄 정도가 화면에 반영되는 시간
  landSparks: 24, // 장작이 얹힐 때 튀는 불티 수와 속도
  landSparkSpeed: 1.4,
  twigDropSec: 0.3, // 잔가지가 위에서 내려와 얹히는 시간과 높이
  twigDropHeight: 0.25,
  // 모양과 자세의 범위, 타면서 바뀌는 비율. src/logshape.js가 읽는다
  log: {
    wood: { radius: [0.04, 0.075], length: [0.45, 0.7], taper: [0.8, 1.0], bend: [0, 0.03], wobble: 0.08 },
    twig: { radius: [0.01, 0.018], length: [0.24, 0.4], taper: [0.5, 0.8], bend: [0.01, 0.05], wobble: 0.15 },
    tint: [0.8, 1.2], // 껍질 색의 밝기 배율
    bark: '#3b2a1d',
    charred: '#050403',
    angleStep: 2.39996323, // 황금각(라디안)
    angleJitter: 0.3,
    leanShare: 0.6, // 기댄 것
    crossShare: 0.25, // 걸친 것. 나머지는 누운 것
    leanBase: [0.2, 0.3],
    leanTipOff: 0.05,
    leanTipY: [0.28, 0.42],
    crossY: [0.1, 0.2],
    crossTilt: 0.02,
    crossOff: 0.08,
    flatOff: [0.05, 0.12],
    twigTipY: [0.15, 0.22],
    lieRadius: 0.18,
    thinAtEnd: 0.5,
    shortAtEnd: 0.3,
    slumpFrom: 0.45,
    slumpTo: 0.85,
    charAt: 0.6,
    glowFrom: 0.15,
    glowTo: 0.7,
    vanishFrom: 0.9,
  },

  // 재. src/records.js의 ashShape와 src/ash.js가 읽는다
  ashScale: 120, // 재의 양이 이만큼이면 상한의 63%까지 자란다
  ashRadius: [0.16, 0.46], // 둔덕 반지름의 시작과 상한
  ashMaxHeight: 0.02, // 높이 상한. 숯과 다 탄 장작을 가리지 않게 낮다
  ashGrowSec: 2, // 늘어난 양을 따라 자라는 시간
  ashColor: '#3b3835', // 밝으면 붉은 불빛을 받아 빨간 접시처럼 보인다
  ashPreview: -1, // 조절 패널용. 0 이상이면 저장된 양 대신 이 값으로 그린다

  // 쪽지
  noteVariant: -1, // 변주 고정(조절 패널용). -1이면 무작위
  noteMaxChars: 300,
  noteWidth: 0.3,
  noteHeight: 0.38,
  noteFlySec: 1.5, // 한 번 눌러 넣을 때 날아가는 시간
  noteDropFlySec: [0.2, 0.6], // 불 위에 놓았을 때 기대어 서기까지. 거리에 비례한다
  noteOverGlow: 0.6, // 불 위에 들고 있을 때 종이가 더 밝아지는 정도
  notePaper: '#efe6d2',
  noteInk: '#2a2420',
  noteLit: [0.35, 0.45], // 종이 밝기: 어두울 때, 불꽃이 더하는 만큼

  // 돌. src/stones.js가 읽는다
  stone: {
    shapes: 5,
    lump: 0.22, // 울퉁불퉁한 정도
    ring: 0.6,
    ringJitter: 0.06,
    size: [0.08, 0.2],
    gap: [0.85, 1.25], // 두 돌 크기 합에 곱하는 간격
    height: [0.55, 0.85],
    width: [0.7, 1.1],
    tilt: 0.35,
    strays: 4, // 흩어진 작은 돌
    straySize: [0.04, 0.07],
    strayRing: [0.75, 0.9],
    colors: ['#3a3632', '#45403a', '#2f2c2a'],
  },

  // 절전
  fpsIdle: 30, // 쉴 때 초당 프레임
  idleAfterSec: 10, // 조작이 없다고 보는 시간

  // 저장
  saveEverySec: 5,

  // 한도
  maxPixelRatio: 2,
  maxVisualDt: 0.1,
  sparkMax: 400,
  smokeMax: 120,
  particleMax: 3000,
}

// 조절 패널 슬라이더의 [최소, 최대, 간격]
export const ranges = {
  halfLifeMin: [0.1, 60, 0.1],
  floor: [0, 0.3, 0.01],
  logFuel: [0.05, 1, 0.01],
  dropRadius: [0.2, 0.9, 0.01],
  pileSpread: [0.2, 1, 0.01],
  igniteSec: [0.5, 6, 0.1],
  reviveSec: [0.5, 10, 0.1],
  flameSize: [0.3, 2, 0.01],
  brightness: [0.2, 6, 0.01],
  sway: [0, 1, 0.01],
  swaySpeed: [0.1, 3, 0.01],
  sparkRate: [0, 60, 1],
  topDim: [0, 0.8, 0.01],
  smokeAmount: [0, 2, 0.05],
  flareSec: [0.2, 3, 0.1],
  flareLight: [0, 1, 0.01],
  particleCount: [200, 3000, 10],
  particleSize: [0.03, 0.5, 0.005],
  lightIntensity: [0, 40, 0.1],
  emberGlow: [0, 6, 0.05],
  exposure: [0.2, 3, 0.01],
  fpsIdle: [10, 60, 1],
  volume: [0, 1, 0.01],
}
