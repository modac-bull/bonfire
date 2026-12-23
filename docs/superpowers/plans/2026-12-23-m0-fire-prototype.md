# M0 불 프로토타입 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal(목표):** 불 표현 세 가지(파티클, 셰이더 불꽃, 볼륨 렌더링)를 한 3D 장면에서 바꿔 가며 비교하는 프로토타입을 만든다. 기획자가 이것으로 불 표현 방식을 고른다.

**Architecture(구조):** Vite가 띄우는 정적 페이지 하나다. `src/main.js`가 렌더러와 매 프레임 순서를 쥔다. 화력은 순수 함수(`src/firepower.js`)로 계산하고, 불 표현 셋은 같은 인터페이스로 갈아 끼운다. 조절할 수 있는 수치는 전부 `src/params.js`에 있고 모든 모듈이 매 프레임 그 객체를 읽는다.

**Tech Stack(기술):** three 0.188.0(WebGLRenderer, GLSL, OrbitControls, lil-gui 0.17.0), Vite 8.4.4, Web Audio, Node 26의 내장 테스트 도구(`node --test`).

**Spec(설계 문서):** `docs/superpowers/specs/2026-12-23-m0-fire-prototype-design.md`. 기획서는 `docs/design.md`다. 실행하는 쪽은 시작하기 전에 둘 다 끝까지 읽는다. 이 계획이 설계 문서와 어긋나면 설계 문서를 따르고, 어긋난 곳을 기획자에게 알린다.

## Global Constraints (공통 제약)

- 의존성은 `three` `0.188.0`과 `vite` `8.4.4` 둘뿐이고 `package.json`에 정확한 버전으로 적는다. lil-gui와 OrbitControls는 `three/addons/…`에서 가져온다. 다른 패키지, TypeScript, 린터, Vite 설정 파일을 더하지 않는다.
- 언어는 JavaScript(ESM)다.
- 확인 브라우저는 데스크톱 Chrome 최신판이다. WebGL2가 필요하다.
- 기획자가 바꿀 만한 수치(모습, 양, 속도, 시간, 조작의 문턱)는 `src/params.js`에만 둔다. 다른 파일에는 셰이더 수식 안의 상수처럼 구현에 묶인 값만 둔다.
- 렌더러는 `new WebGLRenderer({ canvas, antialias: true, outputBufferType: HalfFloatType })`에 `toneMapping = ACESFilmicToneMapping`으로 만든다. 직접 쓰는 셰이더는 선형 밝기 값을 그대로 낸다. 톤 매핑과 색공간 변환 조각을 넣지 않는다.
- `Clock`을 쓰지 않는다. 시간은 `setAnimationLoop`이 주는 값으로 잰다.
- 쪽지의 글은 저장하지 않고, 기기 밖으로 보내지 않고, 콘솔에 찍지 않는다. 종이가 다 타면 글이 담긴 캔버스와 텍스처를 지운다.
- 바깥 서버에서 글꼴, 그림, 스크립트를 불러오지 않는다.
- 게임 오버, 타이머, 점수, 경고, 재촉하는 요소를 넣지 않는다. M1 이후의 기능(닫았다 연 시간 반영, 절전, 그림자, 연기, 파일, 재, 기록, 저장)을 만들지 않는다. 이 계획에 없는 기능을 넣지 않는다.
- 화면에 보이는 글자는 한국어다.
- 보기 좋은지는 기획자가 판단한다. 구현하는 쪽은 깨졌는지만 본다. 이 계획이 '시작값'이라고 적은 수치는 세 방식이 저마다 제 모습으로 보이는 선까지만 맞춘다. 한 방식에만 공을 더 들이지 않고, 방식의 약점(껍질의 빈 속, 낱낱이 보이는 조각, 볼륨의 부하)을 다른 기법으로 가리지 않는다.
- 커밋은 Task마다 한 번, 로컬 `main`에만 한다. push하지 않는다. `.claude/settings.local.json`은 커밋하지 않는다. 커밋 메시지는 한국어로 쓰고, 끝에 그 세션이 안내하는 `Co-Authored-By` 줄을 붙인다.

## Review Focus (검토 초점)

설계 문서가 말하지 않았지만 이 도구를 쓰는 기획자가 만나기 쉬운 상황이다. 줄마다 그 상황을 잡는 검사가 화살표 뒤의 Task에 들어 있다.

1. **조절 패널로 실행 중에 값을 바꾼다**(바닥값을 현재 화력 위로 올린다, 감쇠를 멈춘다, 불붙는 시간이 감쇠 시간과 같아진다). 화력이 숫자가 아닌 값이 되거나 불꽃이 사라지지 않는다. → Task 2
2. **숯을 누른 채 포인터가 창 밖으로 나가거나 창이 초점을 잃는다.** 입김이 멈추고 카메라 조작이 돌아온다. → Task 9
3. **쪽지 글이 극단이다**(공백뿐, 줄바꿈 수백 줄, 공백 없는 300자, 이모지, 한글 조합 중 Cmd+Enter). 멈추거나 종이 밖으로 넘치지 않고, 마지막 글자가 빠지거나 글 칸에 남지 않는다. → Task 11
4. **창 크기를 바꾸거나 배율이 다른 모니터로 창을 옮긴다.** 화면이 찌그러지지 않고, 볼륨 방식에서 물체에 가려지는 자리가 어긋나지 않는다. → Task 1, Task 6
5. **탭을 오래 가렸다 돌아오거나 한 프레임이 아주 길다.** 화력은 지난 시간만큼 잦아들고, 불꽃 조각, 불티, 장작, 쪽지가 튀거나 멈추지 않는다. → Task 3, 7, 10, 11

---

## 미리 확인해 둔 것

2026-12-23에 임시 폴더에서 실제로 돌려 확인했다. 실행하는 쪽은 다시 의심하지 않아도 된다. 자세한 내용은 설계 문서의 '확인한 사실' 두 절에 있다.

- Task 1의 설치 명령 두 줄과 `vite build`는 이 Mac에서 된다. 빌드는 "Some chunks are larger than 500 kB" 경고를 낸다. 정상이다. 설정 파일을 만들어 끄지 않는다.
- `node --test`는 `test/` 아래의 `*.test.js`를 찾아 돌린다.
- Task 4의 노이즈 텍스처 설정과 `noise3`, Task 6의 광선 설정과 깊이 자르기 GLSL은 적힌 그대로 컴파일되고 맞게 돈다.
- Task 2, 9, 11의 테스트 32건은 이 계획의 글대로 쓴 구현에서 모두 통과한다. 각 Task의 '테스트가 실패할 수 있는지 본다'에 적은 변형 일곱 가지는 적힌 테스트를 실제로 실패시킨다.
- `render()` 직후의 `gl.readPixels`는 캔버스 화소를 읽고 그리기가 끝나기를 기다린다.

## 파일 구성

| 파일 | 맡는 일 | Task |
| --- | --- | --- |
| `index.html` | 캔버스, 버튼 둘, 쪽지 입력창 | 1, 10, 11 |
| `src/main.js` | 시작점. 렌더러, 카메라, 매 프레임 순서, 모듈 연결 | 전부 |
| `src/params.js` | 조절할 수 있는 수치와 선택, 슬라이더 범위 | 1 |
| `src/style.css` | 화면 가득한 캔버스, 버튼, 입력창 | 1, 10, 11, 12 |
| `src/scene.js` | 바닥, 배경, 돌, 장작, 숯, 불빛 | 1, 3 |
| `src/firepower.js` | 화력 모델. 순수 함수 | 2 |
| `src/noise.js` | 3D 노이즈 텍스처 | 4 |
| `src/glsl.js` | 함께 쓰는 유니폼과 셰이더 조각 둘(`COMMON_GLSL`: 유니폼 선언, 노이즈, 흔들림. `FIRE_GLSL`: 불꽃 색) | 4 |
| `src/flames/particles.js` | 파티클 | 4 |
| `src/flames/shader.js` | 셰이더 불꽃 | 5 |
| `src/flames/volume.js` | 볼륨 렌더링과 깊이 먼저 그리기 | 6 |
| `src/sparks.js` | 불티 | 7 |
| `src/sound.js` | 합성 소리 | 8 |
| `src/input.js` | 길게 누르기 판정, 키 판정(순수 함수)과 이벤트 연결 | 9 |
| `src/logs.js` | 던져 넣는 장작 | 10 |
| `src/notetext.js` | 쪽지 글의 줄바꿈과 글씨 크기. 순수 함수 | 11 |
| `src/note.js` | 쪽지와 입력창 | 11 |
| `src/panel.js` | 조절 패널 | 12 |
| `test/firepower.test.js`, `test/input.test.js`, `test/notetext.test.js` | 순수 함수 검사 | 2, 9, 11 |

## 공통 계약

Task를 맡은 쪽은 자기 Task와 이 절만 보아도 이웃 Task의 이름과 모양을 알 수 있어야 한다.

### 매 프레임 순서

`src/main.js`의 마지막 모습이다. 줄 끝의 번호는 그 줄을 넣는 Task다. 순서를 바꾸지 않는다.

```js
const clock = { time: 0, last: 0 }   // time: 화면 움직임용 누적 시간(초)
const readout = { power: 0, drawMs: 0 }
let blow = 0                          // 입김 세기 0~1

function tick(dtReal) {
  resizeIfNeeded()                                                  // 1
  const dt = Math.min(dtReal, params.maxVisualDt)                   // 1
  clock.time += dt                                                  // 1
  tracker.tick(performance.now() / 1000)                            // 9
  const blowing = tracker.state === 'blowing'                       // 9 (그 전에는 false)
  advance(fire, dtReal, params, blowing)                            // 3
  blow += ((blowing ? 1 : 0) - blow) * (1 - Math.exp(-dt / 0.25))   // 3
  const flame = flameOf(fire, params)                               // 3
  const frame = { time: clock.time, dt, dtReal, flame, ...flameShape(flame, params), blow, params } // 3
  updateShared(frame)                                               // 4
  world.update(frame)                                               // 3
  sparks.update(frame)                                              // 7
  logs.update(frame)                                                // 10
  notes.update(frame)                                               // 11
  for (const name in styles) styles[name].object.visible = name === params.style && frame.opacity > 0 // 4
  const active = styles[params.style]                               // 4
  active.update(frame)                                              // 4
  sound.update(frame)                                               // 8
  controls.enabled = !blowing                                       // 9
  controls.update()                                                 // 1
  renderer.toneMappingExposure = params.exposure                    // 1
  const t0 = performance.now()                                      // 12
  if (active.object.visible) active.prepass?.(renderer, scene, camera) // 6
  renderer.render(scene, camera)                                    // 1
  measureDraw(t0)                                                   // 12
  readout.power = fire.power                                        // 12
}

renderer.setAnimationLoop((ms) => {
  const dtReal = clock.last ? (ms - clock.last) / 1000 : 0
  clock.last = ms
  tick(dtReal)
})
```

- 화력, 던져 넣은 장작, 쪽지는 실제로 지난 시간 `dtReal`로 나아간다. 불꽃 조각과 불티는 0.1초를 넘지 않게 자른 `dt`로 움직인다.
- 불 표현은 `params.style`을 고치는 것으로 바꾼다. 따로 부르는 함수는 없다.
- 불투명도가 0이면(잉걸불) 불 표현을 그리지 않는다. 세 방식 모두 그렇다.
- `controls.enabled`는 매 프레임 입김 상태에서 다시 정한다. 이벤트 처리기에서 켜고 끄지 않는다.

### `ctx`

`main.js`가 모듈을 만들 때 넘기는 객체 하나다. Task가 진행되며 칸이 는다.

`{ renderer, scene, camera, controls, params, fire, shared, world, sparks, sound }`

### 불 표현 모듈

`src/flames/*.js`는 저마다 `create(ctx)`를 내보내고, 그 함수는 `{ object, update(frame) }`을 돌려준다. `object`는 장면에 넣을 `Object3D` 하나다. 보이고 안 보이는 것은 `main.js`가 `object.visible`로 정한다. 볼륨 모듈만 `prepass(renderer, scene, camera)`를 더 돌려준다.

세 모듈은 크기와 색을 스스로 정하지 않는다. Task 4의 `src/glsl.js`가 내보내는 유니폼(`uHeight`, `uRadius`, `uOpacity`)과 함수(`fireRamp`, `flameSway`)를 쓴다. 불꽃의 밑동은 y = 0.05에 둔다.

### 개발용 손잡이

개발 모드에서만 건다. 자동 확인이 이것을 쓴다. Task마다 새로 만든 모듈을 더한다.

```js
if (import.meta.env.DEV) window.__bonfire = { params, fire, clock, readout, renderer, scene, camera, controls, styles, world, sparks, sound, tracker, logs, notes, step: tick }
```

### 브라우저 확인 방법

- `npm run dev`를 백그라운드로 띄우고 출력에 찍힌 주소(보통 `http://localhost:5173/`)를 연다. 확인이 끝나면 내가 띄운 그 프로세스만 끈다.
- 브라우저 자동화 도구(Chrome DevTools MCP 등)를 다른 세션과 프로필이 겹치지 않게 격리 모드로 쓴다. 창은 1280×800으로 맞춘다.
- 값은 페이지에서 스크립트를 돌려 `window.__bonfire`에서 읽고, 모습은 화면을 찍어 본다.
- 자동화 창이 가려져 있으면 브라우저가 프레임을 멈춘다. 시간을 보낼 때는 기다리지 말고 `__bonfire.step(초)`를 부른다. 한 프레임을 그 시간만큼 지난 것으로 돌린다.
- 콘솔의 오류와 경고는 0건이어야 한다. Vite가 찍는 연결 안내 줄은 세지 않는다.
- 아래 조각을 확인 스크립트에 붙여 쓴다.

```js
const B = window.__bonfire
// 화면의 (fx, fy) 화소. fy는 아래가 0. 한 프레임을 그린 직후에 읽는다
const probe = (fx = 0.5, fy = 0.5) => { B.step(0); const gl = B.renderer.getContext(); const px = new Uint8Array(4); gl.readPixels(Math.floor(gl.drawingBufferWidth * fx), Math.floor(gl.drawingBufferHeight * fy), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [...px] }
// 월드 좌표가 화면의 어디인지 [fx, fy]
const where = (x, y, z) => { B.step(0); const v = B.camera.position.clone().set(x, y, z).project(B.camera); return [(v.x + 1) / 2, (v.y + 1) / 2] }
// 불꽃만 남기고 화면 가운데 세로줄에서 서로 다른 색의 수를 센다. 색 띠가 듣는지 볼 때 쓴다
const flameColors = () => { const keep = B.styles[B.params.style].object; const hidden = B.scene.children.filter((o) => o.visible && o !== keep); hidden.forEach((o) => (o.visible = false)); B.step(0); const gl = B.renderer.getContext(); const h = gl.drawingBufferHeight; const px = new Uint8Array(h * 4); gl.readPixels(Math.floor(gl.drawingBufferWidth / 2), 0, 1, h, gl.RGBA, gl.UNSIGNED_BYTE, px); hidden.forEach((o) => (o.visible = true)); const set = new Set(); for (let i = 0; i < px.length; i += 4) set.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]); return set.size }
// 화력을 맞춘다. 불붙지 않은 연료는 비운다
const power = (v) => { B.fire.power = v; B.fire.pending = 0; B.step(0) }
```

화면 가운데는 카메라가 보는 점 (0, 0.4, 0)이다. 불꽃의 몸통이 거기 있다.

---

### Task 1: 뼈대와 빈 장면

**Files:**
- Create: `package.json`, `package-lock.json`(설치가 만든다), `index.html`, `src/main.js`, `src/params.js`, `src/scene.js`, `src/style.css`
- Modify: `CLAUDE.md`('개발 환경' 절)

**Interfaces:**
- Produces: `params`, `ranges`(`src/params.js`). `createScene(ctx)` → `{ update(frame) }`(`src/scene.js`, 이 Task에서는 바닥, 배경, 안개, 하늘빛만). `main.js`의 `tick(dtReal)`, `clock`, `resizeIfNeeded()`, `window.__bonfire`.

- [ ] **Step 1: `package.json`을 쓰고 두 번에 나눠 설치한다**

```json
{
  "name": "bonfire",
  "private": true,
  "type": "module",
  "scripts": { "dev": "vite", "build": "vite build", "test": "node --test" }
}
```

```bash
npm install -D -E vite@8.4.4 --before=2026-12-16 --ignore-scripts
npm install -E three@0.188.0 --ignore-scripts
```

순서를 지킨다. 한 번에 하면 12월 21일에 배포된 three가 `--before`에 걸려 실패한다.
Expected: `package.json`에 `"vite": "8.4.4"`와 `"three": "0.188.0"`이 `^` 없이 적힌다. `npm ls`가 두 패키지만 보여 준다.

- [ ] **Step 2: `src/params.js`를 아래 그대로 쓴다**

'시작값'이라고 적은 묶음은 뒤의 Task에서 화면을 보고 고친다. 나머지는 설계 문서가 정한 값이므로 고치지 않는다.

```js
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
```

- [ ] **Step 3: `index.html`과 `src/style.css`를 쓴다**

`<html lang="ko">`, 제목은 '모닥불', 몸통에는 `<canvas id="scene" aria-label="모닥불 장면"></canvas>`와 `<script type="module" src="/src/main.js"></script>`만 둔다. 버튼과 입력창은 Task 10과 11이 넣는다. CSS는 `main.js`에서 `import './style.css'`로 가져온다. `html, body`는 여백 0, 높이 100%, `overflow: hidden`, 배경 `#05070d`. 캔버스는 `display: block`.

- [ ] **Step 4: `src/scene.js`에 `createScene(ctx)`를 쓴다**

`scene.background = new Color(0x05070d)`, `scene.fog = new Fog(0x05070d, 6, 22)`. 바닥은 `CircleGeometry(30, 64)`를 눕혀 y = 0에 두고 `MeshStandardMaterial({ color: 0x1b1410, roughness: 1 })`를 입힌다. 하늘빛은 `HemisphereLight(0x27344f, 0x000000, 0.25)`이고 `name = 'sky'`다. `{ update(frame) {} }`을 돌려준다. 색과 세기는 시작값이다.

- [ ] **Step 5: `src/main.js`를 쓴다**

'공통 계약'의 순서에서 번호가 1인 줄만 넣는다.

- 렌더러는 Global Constraints에 적힌 그대로 만든다. 캔버스는 `#scene`이다.
- 카메라: `PerspectiveCamera(params.fov, 1, 0.1, 50)`. 처음 위치는 보는 점 (0, `targetY`, 0)에서 거리 `startDistance`, 수평에서 `startElevationDeg`도 위다.
- `OrbitControls(camera, canvas)`: `target`은 (0, `targetY`, 0), `enableDamping = true`, `dampingFactor = params.damping`, `enablePan = false`, `minPolarAngle`과 `maxPolarAngle`은 도를 라디안으로 바꿔 넣고, `minDistance`, `maxDistance`를 넣는다. 자동 회전은 쓰지 않는다.
- `resizeIfNeeded()`: `innerWidth`, `innerHeight`, `Math.min(devicePixelRatio, params.maxPixelRatio)` 셋을 지난 프레임의 값과 견줘 달라졌을 때만 `setPixelRatio`, `setSize`, `camera.aspect`, `updateProjectionMatrix`를 한다. `resize` 이벤트는 듣지 않는다. 배율만 바뀌는 경우(다른 모니터로 옮기기)를 놓치기 때문이다.
- `window.__bonfire`에 `{ params, clock, readout, renderer, scene, camera, controls, world, step: tick }`를 건다.

- [ ] **Step 6: `CLAUDE.md`의 '개발 환경' 절을 아래로 바꾼다**

```markdown
## 개발 환경

Vite와 npm을 쓴다(2026-12-23 기획자 확정). 언어는 JavaScript다.

- 설치: `npm ci`
- 실행: `npm run dev` (보통 http://localhost:5173)
- 검사: `npm test`(화력 모델 같은 순수 함수), `npm run build`(가져오기 오류 확인)
- 의존성을 바꾸거나 처음부터 다시 깔 때는 M0 설계 문서 '제약'의 설치 순서를 따른다.
```

- [ ] **Step 7: 확인한다**

Run: `npm run build`
Expected: 종료 코드 0, `dist/index.html`이 생긴다.

브라우저에서(확인 방법은 '공통 계약'):
- 콘솔 오류와 경고가 0건이다.
- 그래픽 장치 이름을 적어 둔다: `gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)`에 `Apple`이나 `Metal`이 들어 있다. 소프트웨어 렌더러(`SwiftShader`)면 뒤의 부하 측정을 하지 않고 그 사실을 보고한다.
- `B.scene.getObjectByName('sky').intensity = 3` 뒤에 찍은 화면에 바닥 원판이 보이고, 먼 쪽이 배경에 녹아든다.
- 카메라 범위: `B.camera.position.set(0, 50, 0.01); B.controls.update()` 뒤에 `getPolarAngle()`이 30도, `getDistance()`가 7이다. `position.set(0, -5, 0.5)` 뒤에는 88도다. `position.set(0, 0.5, 0.2)` 뒤에는 거리가 1.6이다. `B.controls.enablePan`은 `false`다.
- **Review Focus 4:** 창을 900×700으로 바꾸고 한 프레임 뒤에 캔버스의 `width / height`가 `900 / 700`과 같고 `B.camera.aspect`도 같다. 자동화 도구가 화면 배율을 바꿀 수 있으면 1과 2에서 캔버스의 `width`가 `innerWidth × 배율`인지도 본다. 바꿀 수 없으면 건너뛰고 보고에 적는다.

- [ ] **Step 8: 커밋한다**

```bash
git add package.json package-lock.json index.html src CLAUDE.md
git commit -m "M0: Vite 뼈대, 렌더러와 카메라, 빈 장면"
```

---

### Task 2: 화력 모델

**Files:**
- Create: `src/firepower.js`
- Test: `test/firepower.test.js`

**Interfaces:**
- Consumes: `params`의 화력 묶음과 '불꽃 양에서 크기로' 묶음.
- Produces(전부 `src/firepower.js`. `p`는 `params`와 같은 모양의 객체다):
  - `createFire(p)` → `{ power, pending }`. `power`는 `p.startPower`, `pending`은 0
  - `advance(fire, dt, p, blowing = false)` → 없음. `fire`를 고친다
  - `addFuel(fire, amount, p)` → 없음
  - `setPower(fire, value, p)` → 없음
  - `flameOf(fire, p)` → 불꽃 양. 0 이상
  - `flameShape(flame, p)` → `{ height, radius, opacity }`
  - `noteFuel(chars, p)`, `noteBurnSec(chars, p)` → 숫자

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`test/firepower.test.js`:

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { params } from '../src/params.js'
import { createFire, advance, addFuel, setPower, flameOf, flameShape, noteFuel, noteBurnSec } from '../src/firepower.js'

const P = (over = {}) => ({ ...params, ...over })
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`)
const above = (fire, p) => fire.power - p.floor

test('시작 화력은 0.4이고 불붙지 않은 연료는 없다', () => {
  const f = createFire(P())
  assert.equal(f.power, 0.4)
  assert.equal(f.pending, 0)
})

test('어떤 시간이 지나도 화력은 바닥 아래로 내려가지 않는다', () => {
  const p = P()
  for (const dt of [0.016, 1, 600, 86400, 1e9]) {
    const f = createFire(p)
    advance(f, dt, p)
    assert.ok(Number.isFinite(f.power) && f.power >= p.floor)
  }
  const f = createFire(p)
  advance(f, 1e9, p)
  near(f.power, p.floor)
})

test('연료가 없을 때 반감기만큼 지나면 바닥 위로 솟은 양이 절반이 된다', () => {
  const p = P()
  const f = { power: p.floor + 0.8, pending: 0 }
  advance(f, p.halfLifeMin * 60, p)
  near(above(f, p), 0.4, 1e-12)
})

test('감쇠를 멈추고 연료를 넣으면 화력이 그 연료량만큼 오른다', () => {
  const p = P({ freezeDecay: true })
  const f = createFire(p)
  addFuel(f, p.logFuel, p)
  advance(f, 120, p)
  near(f.power, 0.4 + 0.45, 1e-6)
  near(f.pending, 0, 1e-6)
})

test('600초를 한 번에 보낸 결과와 1초씩 600번 보낸 결과가 같다', () => {
  const p = P()
  const a = { power: 0.9, pending: 0.3 }
  const b = { ...a }
  advance(a, 600, p)
  for (let i = 0; i < 600; i++) advance(b, 1, p)
  near(a.power, b.power)
  near(a.pending, b.pending)
})

test('상한 가까이에서 넣은 연료는 넘는 만큼 버려지고 화력은 상한을 넘지 않는다', () => {
  const p = P()
  const a = { power: 1.4, pending: 0 }
  addFuel(a, 0.45, p)
  near(a.pending, 0.1)
  addFuel(a, 0.45, p)
  near(a.pending, 0.1)
  const b = { ...a }
  for (let i = 0; i < 600; i++) {
    advance(b, 1, p)
    assert.ok(b.power <= p.maxPower + 1e-12)
  }
  advance(a, 600, p)
  near(a.power, b.power)
})

test('바닥에서 되살리는 시간만큼 입김을 불면 화력이 되살리기 목표와 같아진다', () => {
  for (const halfLifeMin of [8, 0.1]) {
    const p = P({ halfLifeMin })
    const f = { power: p.floor, pending: 0 }
    for (let i = 0; i < p.reviveSec * 60; i++) advance(f, 1 / 60, p, true)
    near(f.power, p.reviveTarget)
    advance(f, 1 / 60, p, true)
    near(f.power, p.reviveTarget) // 계속 불어도 목표에 머문다
  }
})

test('목표보다 높을 때 입김은 화력을 바꾸지 않는다', () => {
  const p = P()
  const a = { power: 1.0, pending: 0.2 }
  const b = { ...a }
  advance(a, 2, p, true)
  advance(b, 2, p, false)
  assert.equal(a.power, b.power)
})

test('입김으로 올린 뒤에도 화력과 연료의 합이 상한을 넘지 않는다', () => {
  const p = P({ reviveTarget: 1.5, reviveSec: 0.5 })
  const f = { power: p.floor + 1.0, pending: 0.44 }
  advance(f, 1 / 60, p, true)
  assert.ok(above(f, p) + f.pending <= p.maxPower - p.floor + 1e-12)
})

test('바닥값을 현재 화력보다 높게 올려도 화력은 바닥에 머물고 불꽃 양은 0이다', () => {
  const p = P({ floor: 0.3 })
  near(flameOf({ power: 0.1, pending: 0 }, p), 0)
  const f = { power: 0.1, pending: 0 }
  advance(f, 1 / 60, p)
  near(f.power, 0.3)
  const s = flameShape(flameOf(f, p), p)
  near(s.height, 0)
  near(s.opacity, 0)
})

test('불붙는 시간이 감쇠 시간과 같아도 값이 유한하다', () => {
  const p = P({ halfLifeMin: 0.1 })
  p.igniteSec = (p.halfLifeMin * 60) / Math.LN2
  const f = { power: 0.5, pending: 0.3 }
  advance(f, 1, p)
  assert.ok(Number.isFinite(f.power) && Number.isFinite(f.pending))
  assert.ok(f.power > p.floor && f.power <= p.maxPower)
})

test('setPower는 범위 안으로 자르고 불붙지 않은 연료를 비운다', () => {
  const p = P()
  const f = { power: 0.4, pending: 0.2 }
  setPower(f, 9, p)
  assert.equal(f.power, 1.5)
  assert.equal(f.pending, 0)
  setPower(f, -1, p)
  assert.equal(f.power, 0.06)
})

test('불꽃 양은 잉걸불에서 0이고 활활에서 1이다', () => {
  const p = P()
  near(flameOf({ power: p.floor, pending: 0 }, p), 0)
  near(flameOf({ power: p.presetBlaze, pending: 0 }, p), 1)
})

test('불꽃의 높이, 밑동 반지름, 불투명도', () => {
  const p = P({ flameSize: 2 })
  const a = flameShape(1, p)
  near(a.height, 2)
  near(a.radius, 0.48)
  near(a.opacity, 1)
  const b = flameShape(0.03, p)
  near(b.opacity, 0.5)
  near(b.radius, 2 * 0.24 * (0.6 + 0.4 * 0.03))
  near(flameShape(0.5, P()).height, 0.5 ** 0.6)
  near(flameShape(1.5, P()).radius, 0.24) // 반지름은 불꽃 양 1에서 멈춘다
})

test('쪽지의 연료량과 타는 시간은 상한에서 멈춘다', () => {
  const p = P()
  near(noteFuel(0, p), 0.03)
  near(noteFuel(100, p), 0.23)
  near(noteFuel(300, p), 0.3)
  near(noteBurnSec(0, p), 3)
  near(noteBurnSec(100, p), 6)
  near(noteBurnSec(1000, p), 12)
})
```

- [ ] **Step 2: 테스트가 실패하는지 본다**

Run: `npm test`
Expected: FAIL. `src/firepower.js`가 없어서 나는 실패다. 이 실패는 테스트가 무엇을 지킨다는 증거가 아니다. 증거는 Step 5에서 만든다.

- [ ] **Step 3: `src/firepower.js`를 쓴다**

`advance`는 아래 그대로 쓴다. 식 하나로 한 번에 구하므로 시간을 어떻게 쪼개 보내도 결과가 같다.

```js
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
```

나머지는 한 줄씩이다.
- `addFuel`: `pending`에 더하되, 바닥 위로 솟은 양과 `pending`의 합이 `maxPower − floor`를 넘지 않는 만큼만 더한다. 음수는 더하지 않는다.
- `setPower`: `power`를 `[floor, maxPower]`로 자르고 `pending`을 0으로 한다.
- `flameOf`: `max(0, power − floor) / (1 − floor)`.
- `flameShape`: `height = flameSize × heightPerSize × flame^heightExp`, `radius = flameSize × radiusPerSize × (radiusAtEmber + (1 − radiusAtEmber) × min(flame, 1))`, `opacity = min(1, flame / opacityFullAt)`. `flame`이 음수면 0으로 본다.
- `noteFuel`: `min(noteFuelMax, noteFuelBase + noteFuelPerChar × chars)`. `noteBurnSec`도 같은 모양이다.

- [ ] **Step 4: 테스트가 통과하는지 본다**

Run: `npm test`
Expected: PASS, 15건.

- [ ] **Step 5: 테스트가 실패할 수 있는지 본다**

아래를 하나씩 틀리게 고쳐 `npm test`가 실패하는지 보고 되돌린다. 실패하지 않으면 테스트가 틀린 것이므로 테스트를 고친다.
1. `advance`의 `(ed - ei)`를 `(ei - ed)`로 → '감쇠를 멈추고' 테스트가 실패한다.
2. `advance`의 마지막 `fire.pending = …` 줄을 `fire.pending = pending`으로 → '입김으로 올린 뒤에도' 테스트가 실패한다.
3. `ti`를 고치는 `if` 줄을 지움 → '불붙는 시간이 감쇠 시간과 같아도' 테스트가 실패한다.

되돌린 뒤 Run: `npm test` → PASS.

- [ ] **Step 6: 커밋한다**

```bash
git add src/firepower.js test/firepower.test.js
git commit -m "M0: 화력 모델과 테스트"
```

---

### Task 3: 화로, 숯, 불빛과 화력 연결

**Files:**
- Modify: `src/scene.js`, `src/main.js`

**Interfaces:**
- Consumes: Task 2의 `createFire`, `advance`, `flameOf`, `flameShape`. '공통 계약'의 `frame`.
- Produces: `createScene(ctx)` → `{ update(frame), emberMaterial }`. 돌을 담은 `Group`의 `name`은 `'stones'`, 불빛의 `name`은 `'fire'`다. `main.js`가 `fire`를 만들고 매 프레임 `frame`을 만든다. `window.__bonfire`에 `fire`가 는다.

- [ ] **Step 1: `src/scene.js`에 돌, 장작, 숯, 불빛을 더한다**

수치는 모두 시작값이다.
- 난수는 씨앗이 고정된 작은 생성기(mulberry32)로 뽑는다. 새로 열 때마다 배치가 같아야 화면을 견줄 수 있다.
- 돌 10개: `DodecahedronGeometry(1, 0)`. 반지름 0.62 ± 0.03의 원 위에 놓는다. 크기 0.11~0.17(y는 0.7배), 무작위 회전. `MeshStandardMaterial({ color: 0x3a3632, roughness: 0.95, flatShading: true })`.
- 장작 4개: `CylinderGeometry(0.055, 0.065, 0.62, 10)`. 밑동은 반지름 0.24의 원 위에 90도 간격으로 두고, 윗동이 (0, 0.42, 0) 근처에서 만나게 기울인다.
- 숯 덩어리 7개: `IcosahedronGeometry(1, 0)`, 크기 0.05~0.09, 반지름 0.2 안, y는 0.03~0.06.
- 장작과 숯은 재질 하나(`emberMaterial`)를 함께 쓴다: `MeshStandardMaterial({ color: 0x15100d, roughness: 1, emissive: 0xff5a1a, emissiveMap, emissiveIntensity: 0 })`. `emissiveMap`은 256×256 캔버스에 검은 바탕과 밝은 금 수십 줄을 코드로 그린 `CanvasTexture`다(`colorSpace = SRGBColorSpace`, 반복). 금을 그리는 방법은 구현하는 쪽이 정한다.
- `update(frame)`에서 `emberMaterial.emissiveIntensity = emberGlow × (0.35 + 0.65 × min(flame, 1)) × (1 + 0.12 × sin(time × 0.9)) + emberGlow × 1.5 × blow`.
- 불빛: `PointLight(0xff7a2a, 0, 12, 2)`. 위치는 (0, 0.35 + 0.3 × `height`, 0). 세기는 `lightIntensity × (0.04 + 0.96 × min(flame, 1.5)) × 일렁임`이고, 일렁임은 `1 + sway × 0.25 × (빠르기가 다른 sin 셋의 합)`이다. sin의 빠르기에 `swaySpeed`를 곱한다. 색은 불꽃 양 0의 `0xff3a10`과 1의 `0xff8a3a` 사이를 잇는다.
- 그림자는 켜지 않는다. 어두운 바닥에 밝기 띠가 보이면 바닥 재질에 `dithering: true`를 준다.

- [ ] **Step 2: `src/main.js`에 화력을 잇는다**

'공통 계약'의 순서에서 번호가 3인 줄을 넣는다. `fire = createFire(params)`. `blowing`은 Task 9가 채우므로 여기서는 `false`로 둔다. `ctx`와 `window.__bonfire`에 `fire`를 더한다.

- [ ] **Step 3: 확인한다**

Run: `npm test && npm run build` → 통과.

브라우저에서:
- 콘솔 오류와 경고가 0건이다.
- `power(0.06)`, `power(0.4)`, `power(1.0)`마다 화면을 찍는다. 세 장 모두 돌과 장작이 보인다. 0.06에서는 숯의 금만 붉게 빛나고 둘레 바닥이 희미하게 비친다. 화력이 높을수록 바닥이 넓게 밝다.
- `B.scene.getObjectByName('fire').intensity`가 0.06, 0.4, 1.0 순으로 커진다.
- 새로 고친 뒤 찍은 화면에서 돌과 장작의 배치가 앞의 화면과 같다.
- **Review Focus 5:** `power(1.0)` 뒤에 `B.step(600)`을 한 번 부르면 `B.fire.power`가 `0.06 + 0.94 × 0.5 ** (600 / 480)`(약 0.455)과 1e-9 안에서 같다. 숯과 불빛의 값이 유한하다.

- [ ] **Step 4: 커밋한다**

```bash
git add src/scene.js src/main.js
git commit -m "M0: 화로와 숯, 화력을 따르는 불빛"
```

---

### Task 4: 노이즈, 함께 쓰는 셰이더 조각, 파티클 불꽃

**Files:**
- Create: `src/noise.js`, `src/glsl.js`, `src/flames/particles.js`
- Modify: `src/main.js`

**Interfaces:**
- Consumes: `frame`, `ctx`.
- Produces:
  - `createNoiseTexture()` → `Data3DTexture`(`src/noise.js`)
  - `shared`, `COMMON_GLSL`, `FIRE_GLSL`, `updateShared(frame)`(`src/glsl.js`)
  - `create(ctx)` → `{ object, update(frame) }`(`src/flames/particles.js`)
  - `main.js`의 `styles = { particles }`. Task 5와 6이 `shader`, `volume`을 더한다. `ctx.shared`.

- [ ] **Step 1: `src/noise.js`를 쓴다**

32×32×32, 값 하나짜리 난수 텍스처다. 씨앗이 고정된 난수로 채운다.

```js
const tex = new Data3DTexture(data, 32, 32, 32) // data: Uint8Array(32 ** 3)
tex.format = RedFormat
tex.minFilter = tex.magFilter = LinearFilter
tex.wrapS = tex.wrapT = tex.wrapR = RepeatWrapping
tex.needsUpdate = true
```

- [ ] **Step 2: `src/glsl.js`를 쓴다**

유니폼 객체를 모든 재질이 같은 참조로 나눠 쓴다. 재질을 만들 때 `uniforms: { ...shared, 내것: { value } }`로 넣으면 `shared`의 값을 한 번 고치는 것으로 모든 재질이 바뀐다. 재질을 `clone()`하면 참조가 끊기므로 `clone()`하지 않는다.

```js
export const shared = {
  uNoise: { value: null }, // createNoiseTexture()
  uTime: { value: 0 },
  uSway: { value: 0 },
  uSwaySpeed: { value: 1 },
  uCore: { value: new Color() },
  uOuter: { value: new Color() },
  uBrightness: { value: 1 },
  uBands: { value: 0 },
  uFlame: { value: 0 },
  uHeight: { value: 0 },
  uRadius: { value: 0 },
  uOpacity: { value: 0 },
}
```

`updateShared(frame)`은 `frame`과 `frame.params`의 값을 위 칸에 옮긴다. 색은 `uCore.value.set(params.colorCore)`처럼 넣는다(`Color.set`이 선형 값으로 바꿔 준다).

셰이더 조각 둘은 아래 그대로 쓴다. 세 방식과 불티가 같은 함수를 써야 비교가 공정하다. `COMMON_GLSL`은 정점 셰이더와 조각 셰이더 모두 맨 앞에 넣고, `FIRE_GLSL`은 색을 내는 조각 셰이더에만 넣는다. 두 조각이 선언한 유니폼을 셰이더에서 다시 선언하지 않는다.

```js
export const COMMON_GLSL = /* glsl */ `
uniform sampler3D uNoise;
uniform float uTime;
uniform float uSway;
uniform float uSwaySpeed;
uniform float uFlame;
uniform float uHeight;
uniform float uRadius;
uniform float uOpacity;
// 값 노이즈 0..1. 좌표 1이 노이즈 한 칸, 주기는 32
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(uNoise, (i + f + 0.5) / 32.0).r;
}
float fbm(vec3 p) {
  return noise3(p) * 0.5 + noise3(p * 2.03 + 7.1) * 0.3 + noise3(p * 4.01 + 13.7) * 0.2;
}
// 높이 y01(0 밑동, 1 꼭대기)에서 불꽃 전체가 옆으로 쏠리는 양. 밑동 반지름이 단위다
vec2 flameSway(float y01) {
  float t = uTime * uSwaySpeed * 0.7;
  vec2 n = vec2(noise3(vec3(t, y01 * 1.5, 3.1)), noise3(vec3(9.4, y01 * 1.5, t))) - 0.5;
  return n * uSway * y01 * y01 * 1.6;
}
`

export const FIRE_GLSL = /* glsl */ `
uniform vec3 uCore;
uniform vec3 uOuter;
uniform float uBrightness;
uniform float uBands;
// 온도 t(0..1)를 불꽃 색으로 바꾼다. 0은 검정, 1은 흰빛에 가까운 색. 선형 밝기 값이다
vec3 fireRamp(float t) {
  t = clamp(t, 0.0, 1.0);
  if (uBands >= 2.0) t = ceil(t * uBands) / uBands;
  vec3 c = uOuter * smoothstep(0.0, 0.3, t);
  c = mix(c, uCore, smoothstep(0.25, 0.7, t));
  c = mix(c, vec3(1.0, 0.95, 0.85), smoothstep(0.7, 1.0, t) * 0.7);
  return c * uBrightness * (0.3 + 1.7 * t);
}
`
```

`fireRamp`와 `flameSway` 안의 상수는 시작값이다. 고칠 때는 이 파일에서만 고친다.

- [ ] **Step 3: `src/flames/particles.js`를 쓴다**

- 도형은 `InstancedBufferGeometry`다. `index`, `position`, `uv`는 `PlaneGeometry(1, 1)`에서 가져온다. 조각마다의 고정 난수 넷 `aSeed`(vec4)는 `InstancedBufferAttribute`로 `params.particleMax`개 만든다. 매 프레임 `geometry.instanceCount = min(params.particleCount, params.particleMax)`.
- `mesh.frustumCulled = false`.
- 재질: `ShaderMaterial({ uniforms: { ...shared, uSize, uCount }, transparent: true, depthWrite: false, blending: AdditiveBlending })`. 정점 셰이더 앞에 `COMMON_GLSL`을, 조각 셰이더 앞에 `COMMON_GLSL`과 `FIRE_GLSL`을 넣는다. 뒤의 Task 5, 6, 7, 11의 셰이더도 같은 식으로 넣는다.
- 정점 셰이더: 수명은 조각마다 고정된 값 `mix(0.7, 1.3, aSeed.y)`초이고, 나이는 `fract(uTime / 수명 + aSeed.x)`다. 수명에 유니폼을 곱하지 않는다(곱하면 값이 바뀔 때 조각이 순간 이동한다). 조각은 밑동 원판(`uRadius`) 안에서 태어나 `uHeight`까지 오르며 가운데로 모인다. `flameSway(나이) × uRadius`만큼 옆으로 쏠리고, 조각마다 노이즈로 조금 더 흔들린다. 크기는 `uSize`를 기준으로 커졌다 작아진다. 카메라를 향하게 하려면 조각의 중심을 `viewMatrix`로 옮긴 뒤 `position.xy × 크기`를 더하고, 화면 위쪽으로 1.5배 늘인다.
- 조각 셰이더: 온도는 조각의 가운데에서 가장자리로 줄어드는 값에 나이에 따라 식는 값을 곱한 것이다. `gl_FragColor = vec4(fireRamp(온도) * uOpacity * (800.0 / uCount), 1.0)`. 조각 수를 바꿔도 전체 밝기가 크게 달라지지 않게 하려는 것이다.
- `update(frame)`: `instanceCount`, `uSize = params.particleSize × params.flameSize`, `uCount`.

- [ ] **Step 4: `src/main.js`에 잇는다**

'공통 계약'의 순서에서 번호가 4인 줄을 넣는다. `shared.uNoise.value = createNoiseTexture()`. `styles = { particles: createParticles(ctx) }`를 만들고 `object`를 장면에 넣는다. `ctx`에 `shared`를, `window.__bonfire`에 `styles`를 더한다.

- [ ] **Step 5: 확인한다**

Run: `npm run build` → 통과.

브라우저에서:
- 콘솔 오류와 경고가 0건이다(셰이더 컴파일 오류는 콘솔에 난다).
- 화력 0.06, 0.4, 1.0에서, 그리고 낮은 각도와 높은 각도(`B.camera.position.set(0, 0.6, 3.2)`와 `(0, 3.2, 1.0)` 뒤에 `B.controls.update()`)에서 화면 여섯 장을 찍는다. 0.06에는 불꽃이 없다. 0.4와 1.0에는 더미 위에 불꽃이 있고, 1.0이 더 크다. 빈 화면, 화면 가장자리에서 잘린 불꽃, 네모난 조각 테두리가 없다.
- **중간 버퍼 경로:** `power(1.0)`에서 `B.params.exposure = 1` 뒤의 `probe()`와 `B.params.exposure = 0.3` 뒤의 `probe()`를 견준다. 0.3에서 세 색 값의 합이 뚜렷이 작다. 같으면 불꽃이 중간 버퍼를 거치지 않은 것이다. 그때는 `renderer.toneMapping` 설정을 먼저 보고, 그래도 안 되면 설계 문서 '알려진 위험'의 대응(`antialias` 끄기)을 해 본 뒤 결과를 기획자에게 알린다.
- `B.params.particleCount = 3000` 뒤에 `B.styles.particles.object.geometry.instanceCount`가 3000이고 화면 밝기(`probe()`)가 800일 때와 크게 다르지 않다.
- `B.params.bands = 4`에서 찍은 화면에 조각의 가장자리가 딱 끊겨 보이고, 0으로 돌리면 다시 부드럽다.
- `B.clock.time += 3600` 뒤에 찍은 화면이 앞의 화면과 같은 성질이다(조각이 한 줄로 서거나 뚝뚝 끊기지 않는다).

- [ ] **Step 6: 커밋한다**

```bash
git add src/noise.js src/glsl.js src/flames/particles.js src/main.js
git commit -m "M0: 노이즈와 불꽃 색 조각, 파티클 불꽃"
```

---

### Task 5: 셰이더 불꽃

**Files:**
- Create: `src/flames/shader.js`
- Modify: `src/main.js`(`styles.shader`를 더한다)

**Interfaces:**
- Consumes: `shared`, `COMMON_GLSL`, `FIRE_GLSL`, `frame`.
- Produces: `create(ctx)` → `{ object, update(frame) }`.

- [ ] **Step 1: `src/flames/shader.js`를 쓴다**

- 도형: `LatheGeometry(옆모습 점 33개, 48)`. 옆모습은 높이 0~1, 가장 넓은 곳의 반지름이 1인 물방울 모양이다(밑동이 넓고 위로 뾰족하다).
- `Group`에 메시 둘을 넣는다. 바깥 껍질은 크기 1.0배에 온도가 낮고, 안쪽 껍질은 0.6배에 온도가 높다. 재질은 둘이고 유니폼 `uShell`만 다르다(0과 1). 셰이더 글과 `shared`는 함께 쓴다.
- 재질: `ShaderMaterial({ uniforms: { ...shared, uShell, uNoiseScale, uErosion }, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending })`. 메시는 `frustumCulled = false`.
- 정점 셰이더: `xz × uRadius × 껍질 배율`, `y × uHeight × 껍질 배율`. `flameSway(y) × uRadius`를 더한다. 노이즈를 따라 옆으로 더 움직이되 위로 갈수록 많이 움직인다.
- 조각 셰이더: 단위 크기의 물체 좌표로 `fbm`을 읽는다. 좌표에 `uNoiseScale`을 곱하고, 무늬가 위로 흐르게 y에서 `uTime × uSwaySpeed × 빠르기`를 뺀다. 온도는 껍질의 온도에 높이에 따라 줄어드는 값을 곱하고, 거기서 `uErosion × 노이즈 × (높이에 따라 커지는 값)`을 뺀 것이다. 시선과 비스듬한 면은 온도를 낮춰 윤곽을 옅게 한다(시선 방향과 법선의 내적). `gl_FragColor = vec4(fireRamp(온도) * uOpacity, 1.0)`.
- `update(frame)`: `uNoiseScale = params.shaderNoiseScale`, `uErosion = params.shaderErosion`.

속이 빈 껍질이라 높은 각도에서 어색할 수 있다. 이 방식의 성질이므로 다른 기법을 섞어 가리지 않는다.

- [ ] **Step 2: 확인한다**

Run: `npm run build` → 통과.

브라우저에서 `B.params.style = 'shader'`로 바꾸고:
- 콘솔 오류와 경고가 0건이다.
- Task 4와 같은 여섯 장을 찍는다. 같은 기준으로 본다. 같은 화력에서 불꽃의 높이가 파티클과 비슷하다(같은 `uHeight`를 쓰므로).
- 방식을 바꿔도 `B.fire.power`와 `B.camera.position`이 그대로다.
- **색 띠:** `power(1.0)`에서 `B.params.bands = 0` 뒤의 `flameColors()`와 `B.params.bands = 4` 뒤의 `flameColors()`를 견준다. 4일 때가 0일 때의 절반보다 적다.
- `B.params.shaderErosion`을 0과 1로 바꾼 화면이 서로 다르다. `shaderNoiseScale`도 그렇다.

- [ ] **Step 3: 커밋한다**

```bash
git add src/flames/shader.js src/main.js
git commit -m "M0: 셰이더 불꽃"
```

---

### Task 6: 볼륨 렌더링과 깊이 먼저 그리기

**Files:**
- Create: `src/flames/volume.js`
- Modify: `src/main.js`(`styles.volume`을 더하고, 번호가 6인 줄을 넣는다)

**Interfaces:**
- Consumes: `shared`, `COMMON_GLSL`, `FIRE_GLSL`, `frame`.
- Produces: `create(ctx)` → `{ object, update(frame), prepass(renderer, scene, camera), target }`. `target`은 깊이를 그리는 렌더 타깃이다(확인용으로 내보낸다).

- [ ] **Step 1: `src/flames/volume.js`를 쓴다**

- `object`는 `Group`이고 그 안에 상자 메시 하나가 있다: `Mesh(BoxGeometry(1, 1, 1), ShaderMaterial({ side: BackSide, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending }))`. 안쪽 면을 그리므로 카메라가 상자 안에 들어가도 그려진다. 깊이 검사를 끄고 가려지는 것은 셰이더가 스스로 계산한다.
- `update(frame)`: 상자의 크기를 (`radius × 4`, `height × 1.25`, `radius × 4`)로, 바닥이 y = 0.05에 오게 둔다. `uSteps = round(params.volumeSteps)`, `uDensity = params.volumeDensity`. 높이가 0일 때는 `main.js`가 `object`를 숨기므로 크기 0인 상자가 그려지는 일은 없다.
- `prepass`: 불꽃을 뺀 장면의 깊이를 그린다. `main.js`는 `object`가 보일 때만 부른다.

```js
const target = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) })
const size = new Vector2()
function prepass(renderer, scene, camera) {
  renderer.getDrawingBufferSize(size)
  if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y)
  uniforms.uResolution.value.copy(size)
  uniforms.uNear.value = camera.near
  uniforms.uFar.value = camera.far
  object.visible = false
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  renderer.setRenderTarget(null)
  object.visible = true
}
```

- 셰이더의 광선 설정은 아래 그대로 쓴다. `flameDensity`와 `hash`는 구현하는 쪽이 쓴다.

```glsl
// 정점 셰이더
varying vec3 vOrigin;   // 카메라 위치, 상자 좌표
varying vec3 vDir;      // 카메라에서 이 정점까지, 상자 좌표. 정규화하지 않는다
varying vec3 vWorldDir; // 같은 벡터, 월드 좌표
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vOrigin = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  vDir = position - vOrigin;
  vWorldDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}
```

```glsl
// 조각 셰이더. 앞에 #include <packing>, COMMON_GLSL, FIRE_GLSL을 둔다
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uNear;
uniform float uFar;
uniform int uSteps;
uniform float uDensity;
varying vec3 vOrigin;
varying vec3 vDir;
varying vec3 vWorldDir;
void main() {
  // 광선이 상자와 만나는 구간 [t0, t1]. t는 vDir의 배수이고 카메라에서 0이다
  vec3 inv = 1.0 / vDir;
  vec3 a = (-0.5 - vOrigin) * inv;
  vec3 b = (0.5 - vOrigin) * inv;
  vec3 lo = min(a, b);
  vec3 hi = max(a, b);
  float t0 = max(max(lo.x, max(lo.y, lo.z)), 0.0);
  float t1 = min(hi.x, min(hi.y, hi.z));
  // 장면의 깊이에 닿으면 멈춘다
  float depth = texture(tDepth, gl_FragCoord.xy / uResolution).r;
  float viewZ = perspectiveDepthToViewZ(depth, uNear, uFar);
  t1 = min(t1, viewZ / (viewMatrix * vec4(vWorldDir, 0.0)).z);
  if (t1 <= t0) discard;
  float dt = (t1 - t0) / float(uSteps);
  float stepWorld = dt * length(vWorldDir);
  float t = t0 + dt * hash(gl_FragCoord.xy); // 화소마다 시작점을 어긋나게 해 줄무늬를 없앤다
  float sum = 0.0;
  for (int i = 0; i < uSteps; i++) {
    sum += flameDensity(vOrigin + vDir * t) * stepWorld;
    t += dt;
  }
  float heat = 1.0 - exp(-sum * uDensity / max(uRadius, 0.001));
  gl_FragColor = vec4(fireRamp(heat) * uOpacity, 1.0);
}
```

- `flameDensity(p)`: `p`는 상자 좌표(-0.5~0.5)다. 높이 `y01 = (p.y + 0.5) × 1.25`, 가운데에서의 거리는 `length(p.xz × 4.0 − flameSway(y01))`(밑동 반지름이 단위)다. 높이에 따라 좁아지는 반지름 안쪽이 짙고, 위로 흐르는 `fbm`으로 깎는다. 0 이상을 돌려준다.
- 색을 걸음마다 더하지 않는다. 밀도를 다 더한 뒤 온도 하나로 바꿔 `fireRamp`에 넣는다. 그래야 색 띠가 듣는다.

- [ ] **Step 2: 확인한다**

Run: `npm run build` → 통과.

브라우저에서 `B.params.style = 'volume'`으로 바꾸고:
- 콘솔 오류와 경고가 0건이다.
- Task 4와 같은 여섯 장을 찍는다. 같은 기준에 더해, 상자의 면이나 모서리가 보이지 않고 줄무늬가 없다. `B.camera.position.set(0, 0.5, 1.6)`처럼 가까이 가도 불꽃이 사라지지 않는다.
- **가림:** `power(1.0)`에서 돌 하나를 불꽃 앞에 띄운다. `const s = B.scene.getObjectByName('stones').children[0]; s.position.set(0, 0.45, 0.9); s.scale.setScalar(0.2)`(카메라는 처음 자리). `const [fx, fy] = where(0, 0.45, 0.9)`. 그 화소를 `B.styles.volume.object.children[0].visible`이 `true`일 때와 `false`일 때 `probe(fx, fy)`로 읽는다. 두 값의 차이가 색마다 3 이하다(돌 뒤의 불꽃이 돌 위에 그려지지 않는다). 대조로 돌을 치운 뒤(`s.position.y = -5`) 같은 화소를 켜고 끄며 읽으면 합이 30 넘게 다르다.
- **Review Focus 4:** 창을 900×700으로 바꾸고 `B.step(0)` 뒤에 `B.styles.volume.target.width`와 `height`가 캔버스의 `width`, `height`와 같다. 위의 가림 확인을 다시 해도 통과한다.
- **색 띠:** Task 5와 같은 방법으로 `flameColors()`가 4일 때 0일 때의 절반보다 적다.
- `B.params.volumeSteps`를 16과 96으로 바꿔도 오류가 없고 불꽃이 보인다. 부하는 Task 12에서 잰다.
- 새로 고쳐 돌을 되돌린다.

- [ ] **Step 3: 커밋한다**

```bash
git add src/flames/volume.js src/main.js
git commit -m "M0: 볼륨 렌더링과 깊이 먼저 그리기"
```

---

### Task 7: 불티

**Files:**
- Create: `src/sparks.js`
- Modify: `src/main.js`

**Interfaces:**
- Consumes: `shared`, `FIRE_GLSL`, `frame`(`flame`, `radius`, `blow`, `dt`).
- Produces: `createSparks(ctx)` → `{ object, update(frame), burst(count, origin, speed) }`. `origin`은 `Vector3`, `speed`는 초당 미터다. `ctx.sparks`.

- [ ] **Step 1: `src/sparks.js`를 쓴다**

- `Points` 하나다. 속성은 `position`(`params.sparkMax × 3`)과 `aLife`(남은 수명 0~1, 0이면 죽은 것)다. 둘 다 매 프레임 JS에서 고친다. `frustumCulled = false`.
- 재질: `ShaderMaterial({ uniforms: { ...shared, uPixelScale }, transparent: true, depthWrite: false, blending: AdditiveBlending })`. 점의 크기는 거리에 따라 줄고(`gl_PointSize = 크기 × uPixelScale / -mvPosition.z`), `gl_PointCoord`로 둥글게 깎는다. 색은 `fireRamp(aLife × 0.8)`이다. `aLife`가 0이면 크기도 0이다.
- 속도와 수명은 JS 배열에 둔다. 자리가 차면 가장 오래된 것부터 덮어쓴다.
- `update(frame)`: 꾸준히 태어나는 수는 초당 `params.sparkRate × min(flame, 1.5)`다. 여기에 입김을 부는 동안 초당 `45 × blow`를 더한다. 밑동 원판 안에서 태어나 위로 0.6~1.6 m/s로 오르고, 옆으로 조금 흔들리고, 서서히 느려진다. 수명은 1.2~2.5초다. `dt`로 움직인다. 수치는 시작값이다.
- `burst(count, origin, speed)`: `origin`에서 `count`개가 위쪽 반구로 `speed` 안팎의 속도로 한꺼번에 태어난다.

- [ ] **Step 2: `src/main.js`에 잇는다**

번호가 7인 줄을 넣는다. `ctx`와 `window.__bonfire`에 `sparks`를 더한다.

- [ ] **Step 3: 확인한다**

Run: `npm run build` → 통과.

브라우저에서(살아 있는 수는 `B.sparks.object.geometry.attributes.aLife.array`에서 0보다 큰 칸의 수다):
- 콘솔 오류와 경고가 0건이다.
- `power(1.0)` 뒤에 `B.step(1 / 60)`을 120번 부르면 살아 있는 수가 0보다 크고, 찍은 화면에 불꽃 위로 오르는 점이 보인다.
- 대조: `B.params.sparkRate = 0`으로 두고 `B.step(1 / 60)`을 200번 부르면 살아 있는 수가 0이다.
- `B.sparks.burst(30, B.camera.position.clone().set(0, 0.3, 0), 1.5)` 직후 살아 있는 수가 30 늘어난다. 500개를 터뜨려도 `params.sparkMax`를 넘지 않는다.
- **Review Focus 5:** `B.step(5)`를 부른 뒤 `position` 배열의 모든 값이 유한하고, 불티가 화면 밖 먼 곳으로 튀어 나가 있지 않다(y가 모두 5 아래다).

- [ ] **Step 4: 커밋한다**

```bash
git add src/sparks.js src/main.js
git commit -m "M0: 불티"
```

---

### Task 8: 소리

**Files:**
- Create: `src/sound.js`
- Modify: `src/main.js`

**Interfaces:**
- Consumes: `frame`(`flame`, `blow`), `params.volume`.
- Produces: `createSound(params)` → `{ start(), update(frame), thud(), whoosh(), audio, gains }`. `audio`는 `AudioContext`이고 `start()` 전에는 `null`이다. `gains`는 `{ master, bed, crackleA, crackleB, blow }`(`GainNode`)이고 `start()` 전에는 `null`이다. `ctx.sound`.

- [ ] **Step 1: `src/sound.js`를 쓴다**

소리 파일은 없다. 전부 코드로 만든다. 수치는 시작값이다.
- `start()`: 처음 한 번만 `AudioContext`를 만들고 아래를 잇는다. 그 전에는 `update`, `thud`, `whoosh`가 아무 일도 하지 않는다. 사용자가 조작하기 전에 `AudioContext`를 만들면 브라우저가 경고를 낸다.
- 바탕 소리: 3초짜리 잡음 버퍼를 반복 재생해 저역 필터에 통과시킨다. 화력이 오르면 음량과 필터의 경계 주파수가 오른다.
- 타닥 소리: 짧은 잡음 터짐(2~10밀리초에 사그라든다)을 무작위 자리에 박은 23초짜리(드물다, 초당 1번쯤)와 31초짜리(잦다, 초당 7번쯤) 버퍼를 만들어 반복 재생한다. 화력이 낮을 때는 드문 쪽이, 높을 때는 잦은 쪽이 크게 들리도록 두 음량을 섞는다.
- 입김: 잡음을 띠 통과 필터에 넣고, 음량이 `frame.blow`를 따른다.
- `thud()`(장작): 110Hz에서 45Hz로 0.18초 동안 내려가는 둔탁한 소리를 내고, 잦은 타닥 소리의 음량을 1.5초 동안 키운다.
- `whoosh()`(쪽지): 잡음을 띠 통과 필터에 넣어 0.7초 동안 화르륵 한다. 필터의 가운데 주파수가 400Hz에서 1800Hz로 오른다.
- 음량과 필터 값은 `setTargetAtTime`으로 부드럽게 따라가게 한다. `master.gain`은 `params.volume`을 따른다.
- 매 프레임 소리를 예약하지 않는다. 반복 재생하는 버퍼가 소리를 잇고 `update`는 음량과 필터만 고친다.

- [ ] **Step 2: `src/main.js`에 잇는다**

번호가 8인 줄을 넣는다. 첫 `pointerdown`과 첫 `keydown`(둘 다 `window`, `{ once: true }`)에서 `sound.start()`를 부른다. `ctx`와 `window.__bonfire`에 `sound`를 더한다.

- [ ] **Step 3: 확인한다**

Run: `npm run build` → 통과.

귀로는 확인할 수 없다. 소리가 좋은지는 기획자가 듣는다. 브라우저에서:
- 페이지를 연 직후 `B.sound.audio`가 `null`이고 콘솔 경고가 0건이다.
- 자동화 도구로 캔버스를 진짜로 누른 뒤(스크립트로 만든 이벤트는 브라우저가 조작으로 치지 않는다) `B.sound.audio.state`가 `'running'`이다.
- `power(0.06)` 뒤 1초를 기다려 읽은 `B.sound.gains.bed.gain.value`보다 `power(1.0)` 뒤 1초를 기다려 읽은 값이 크다(소리의 시계는 `step`으로 가지 않으므로 여기서는 실제로 기다린다).
- 대조: `B.params.volume = 0` 뒤 1초를 기다리면 `B.sound.gains.master.gain.value`가 0.01보다 작다.
- `B.sound.thud()`와 `B.sound.whoosh()`를 30번씩 불러도 오류가 없다.

- [ ] **Step 4: 커밋한다**

```bash
git add src/sound.js src/main.js
git commit -m "M0: 화력을 따르는 합성 소리와 반응음"
```

---

### Task 9: 길게 누르기(되살리기)와 키보드

**Files:**
- Create: `src/input.js`
- Test: `test/input.test.js`
- Modify: `src/main.js`, `src/style.css`

**Interfaces:**
- Consumes: `params.holdSec`, `dragSlopPx`, `pickY`, `pickRadius`. Task 2의 `advance`의 네 번째 인자.
- Produces(`src/input.js`):
  - `createPressTracker(p)` → `{ state, down(x, y, t, hit), move(x, y), tick(t), up() }`. `state`는 `'idle'`, `'pending'`, `'blowing'` 가운데 하나다. `t`는 초다
  - `keyAction(e, typing)` → `'particles'`, `'shader'`, `'volume'`, `'toggle-ui'` 가운데 하나이거나 `null`
  - `attachInput(ctx, tracker)` → 없음. 이벤트를 잇는다

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`test/input.test.js`:

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPressTracker, keyAction } from '../src/input.js'

const p = { holdSec: 0.3, dragSlopPx: 6 }

test('숯을 누르고 움직이지 않은 채 0.3초가 지나면 입김이 시작된다', () => {
  const tr = createPressTracker(p)
  assert.equal(tr.state, 'idle')
  tr.down(100, 100, 0, true)
  tr.tick(0.29)
  assert.equal(tr.state, 'pending')
  tr.tick(0.3)
  assert.equal(tr.state, 'blowing')
})

test('0.3초 안에 6화소 넘게 움직이면 카메라 끌기다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.move(104, 105) // 6.4화소
  assert.equal(tr.state, 'idle')
  tr.tick(1)
  assert.equal(tr.state, 'idle')
})

test('6화소까지의 떨림은 누르기로 본다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.move(106, 100)
  assert.equal(tr.state, 'pending')
  tr.tick(0.3)
  assert.equal(tr.state, 'blowing')
})

test('숯 밖을 누르면 아무 일도 없다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, false)
  tr.tick(1)
  assert.equal(tr.state, 'idle')
})

test('입김이 시작된 뒤에는 움직여도 멈추지 않고, 떼면 멈춘다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.tick(0.3)
  tr.move(300, 300)
  assert.equal(tr.state, 'blowing')
  tr.up()
  assert.equal(tr.state, 'idle')
})

test('입김이 시작되기 전에 떼면 누르기가 사라진다', () => {
  const tr = createPressTracker(p)
  tr.down(100, 100, 0, true)
  tr.up()
  tr.tick(1)
  assert.equal(tr.state, 'idle')
})

test('숫자 키는 불 표현을, H는 버튼과 패널 숨기기를 가리킨다', () => {
  assert.equal(keyAction({ code: 'Digit1' }, false), 'particles')
  assert.equal(keyAction({ code: 'Digit2' }, false), 'shader')
  assert.equal(keyAction({ code: 'Digit3' }, false), 'volume')
  assert.equal(keyAction({ code: 'KeyH' }, false), 'toggle-ui')
  assert.equal(keyAction({ code: 'KeyA' }, false), null)
})

test('자판이 한글 상태여도 키 위치로 판정한다', () => {
  assert.equal(keyAction({ code: 'KeyH', key: 'ㅗ' }, false), 'toggle-ui')
})

test('글자를 치는 중이거나 보조 키와 함께 누르면 듣지 않는다', () => {
  assert.equal(keyAction({ code: 'Digit1' }, true), null)
  assert.equal(keyAction({ code: 'Digit1', metaKey: true }, false), null)
  assert.equal(keyAction({ code: 'KeyH', ctrlKey: true }, false), null)
  assert.equal(keyAction({ code: 'KeyH', altKey: true }, false), null)
  assert.equal(keyAction({ code: 'KeyH', repeat: true }, false), null)
})
```

- [ ] **Step 2: 테스트가 실패하는지 본다**

Run: `npm test`
Expected: FAIL. `src/input.js`가 없어서 나는 실패다. 증거는 Step 5에서 만든다.

- [ ] **Step 3: `src/input.js`를 쓴다**

- `createPressTracker`와 `keyAction`은 테스트가 정하는 대로 쓴다. DOM을 건드리지 않는다. `keyAction`은 `e.code`만 본다.
- `attachInput(ctx, tracker)`:
  - 캔버스의 `pointerdown`: `e.isPrimary`이고 `e.button === 0`일 때만 본다. 포인터 자리로 광선을 만들고(`Raycaster.setFromCamera`) `raycaster.ray.intersectsSphere(공)`으로 닿았는지 본다. 공은 `new Sphere(new Vector3(0, params.pickY, 0), params.pickRadius)`다. 판정용 메시는 만들지 않는다. `tracker.down(e.clientX, e.clientY, performance.now() / 1000, 닿았는지)`.
  - 캔버스의 `pointermove`: `tracker.move(e.clientX, e.clientY)`.
  - 캔버스의 `pointerup`과 `pointercancel`, `window`의 `pointerup`과 `blur`, `document`의 `visibilitychange`(가려질 때): `tracker.up()`.
  - `window`의 `keydown`: `typing`은 `e.target`이 `input`, `textarea`, `select`이거나 `isContentEditable`이거나, 열린 `dialog`가 있을 때 참이다. `keyAction`의 결과가 불 표현 이름이면 `params.style`에 넣고, `'toggle-ui'`면 `document.body.classList.toggle('ui-hidden')`.
- `controls.enabled`는 여기서 건드리지 않는다. `main.js`가 매 프레임 정한다.

- [ ] **Step 4: 테스트가 통과하는지 본다**

Run: `npm test`
Expected: PASS(Task 2의 15건에 9건이 는다).

- [ ] **Step 5: 테스트가 실패할 수 있는지 본다**

하나씩 틀리게 고쳐 실패를 보고 되돌린다.
1. 움직인 거리 비교의 `>`를 `>=`로 → '6화소까지의 떨림' 테스트가 실패한다.
2. `keyAction`이 `e.code` 대신 `e.key`를 보게 → '자판이 한글 상태여도'를 비롯한 키 테스트가 실패한다.

- [ ] **Step 6: `src/main.js`와 `src/style.css`에 잇는다**

번호가 9인 줄을 넣는다. `tracker = createPressTracker(params)`, `attachInput(ctx, tracker)`. `window.__bonfire`에 `tracker`를 더한다. CSS에 `.ui-hidden #actions, .ui-hidden .lil-gui.root { display: none; }`을 더한다(버튼과 패널은 뒤의 Task가 만든다).

- [ ] **Step 7: 확인한다**

Run: `npm test && npm run build` → 통과.

브라우저에서. 포인터는 스크립트로 만든 이벤트로 흉내 낸다: `canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, isPrimary: true, button: 0, clientX, clientY, bubbles: true }))`. 숯의 화면 자리는 `where(0, B.params.pickY, 0)`에 창 크기를 곱해 구한다(`clientY`는 위가 0이다).
- `power(0.06)` 뒤에 숯 자리를 누르고, 0.35초를 실제로 기다린 다음 `B.step(1 / 60)`을 210번 부른다. `B.tracker.state`가 `'blowing'`이고 `B.controls.enabled`가 `false`이며 `B.fire.power`가 0.4와 1e-6 안에서 같다. 찍은 화면에서 숯이 밝고 불티가 튄다.
- `pointerup`을 보내고 `B.step(0)` 뒤에 `B.tracker.state`가 `'idle'`, `B.controls.enabled`가 `true`다.
- 끌기: 숯 자리를 누르고 곧바로 `pointermove`로 40화소 옮긴 뒤 `B.step(1)`. `B.tracker.state`가 `'idle'`이고 `B.controls.getAzimuthalAngle()`이 누르기 전과 다르다(카메라가 돌았다).
- 숯 밖(화면 왼쪽 위 구석)을 누르고 1초 뒤에도 `'idle'`이다.
- **Review Focus 2:** 숯 자리를 눌러 입김이 시작된 뒤 `window.dispatchEvent(new Event('blur'))`를 보내고 `B.step(0)`. `'idle'`이고 `B.controls.enabled`가 `true`다.
- 키: 자동화 도구로 2를 누르면 `B.params.style`이 `'shader'`가 된다. H를 누르면 `document.body.classList.contains('ui-hidden')`이 참이 되고 다시 누르면 거짓이 된다.
- 스크립트로 만든 이벤트에서 OrbitControls가 포인터 잡기 오류를 콘솔에 낼 수 있다. 실제 마우스에서는 나지 않으므로 그 한 가지는 세지 않는다. 그 밖의 오류와 경고는 0건이어야 한다.

- [ ] **Step 8: 커밋한다**

```bash
git add src/input.js test/input.test.js src/main.js src/style.css
git commit -m "M0: 길게 눌러 되살리기, 방식 전환과 화면 비우기 키"
```

---

### Task 10: 장작 넣기

**Files:**
- Create: `src/logs.js`
- Modify: `index.html`, `src/style.css`, `src/main.js`

**Interfaces:**
- Consumes: `addFuel`(Task 2), `ctx.fire`, `ctx.sparks.burst`, `ctx.sound.thud`, `ctx.world.emberMaterial`, `ctx.camera`.
- Produces: `createLogs(ctx)` → `{ throwLog(), update(frame), count() }`. `count()`는 장면에 남아 있는 던져 넣은 장작의 수다.

- [ ] **Step 1: `index.html`과 `src/style.css`에 버튼을 넣는다**

캔버스 뒤에 `<div id="actions"><button id="btn-log" type="button">장작 넣기</button></div>`. `#actions`는 화면 아래 가운데에 고정한다. 버튼은 어둡고 반투명하게 해 불을 가리지 않는다. 초점 테두리를 없애지 않는다. 모양은 구현하는 쪽이 정한다.

- [ ] **Step 2: `src/logs.js`를 쓴다**

- `throwLog()`: 원기둥(`CylinderGeometry(0.05, 0.06, 0.55, 10)`, 도형은 하나를 함께 쓴다) 메시를 만든다. 재질은 장작마다 따로다: `ctx.world.emberMaterial.clone()`. 출발점은 카메라 쪽 위(카메라 위치를 원점 쪽으로 반쯤 당기고 0.9 올린 곳)이고, 도착 자세는 무작위 방향에서 더미에 기대어 선 모습이다. `params.logFlySec` 동안 포물선으로 난다.
- 닿는 순간 한 번: `addFuel(ctx.fire, params.logFuel, params)`, `ctx.sparks.burst(24, 닿은 자리, 1.4)`, `ctx.sound.thud()`.
- 얹힌 뒤 `params.logBurnMin × 60`초에 걸쳐 색이 검게 변하고 조금 줄어든다. 마지막 `params.logFadeSec`초 동안 작아져 사라진다. 사라지면 장면에서 빼고 재질을 `dispose()`한다(도형은 함께 쓰므로 지우지 않는다).
- 날아가는 것과 타는 것 모두 `frame.dtReal`로 나아간다.
- 빛나는 세기는 `ctx.world.emberMaterial.emissiveIntensity`를 따르되 탈수록 줄인다.
- 연달아 눌러도 막지 않는다. 처음부터 있던 장작 네 개는 건드리지 않는다.

- [ ] **Step 3: `src/main.js`에 잇는다**

번호가 10인 줄을 넣는다. `#btn-log`의 `click`에서 `logs.throwLog()`. `window.__bonfire`에 `logs`를 더한다.

- [ ] **Step 4: 확인한다**

Run: `npm run build` → 통과.

브라우저에서:
- 콘솔 오류와 경고가 0건이다.
- `power(0.4)` 뒤에 버튼을 누르고 `B.step(0.3)`에서 찍은 화면에 날아오는 장작이 보인다. `B.step(0.4)` 뒤에 `B.fire.pending`이 0.45와 0.01 안에서 같고 `B.logs.count()`가 1이다. `B.step(10)` 뒤에 `B.fire.power`가 0.8보다 크다.
- 연달아 넣기: `B.logs.throwLog()`를 30번 부르고 `B.step(0.7)`. `B.fire.power + B.fire.pending`이 1.5 이하다. `B.step(1)`을 60번 불러도 `B.fire.power`가 1.5 이하다. 찍은 화면이 깨지지 않는다.
- **Review Focus 5:** `B.step(B.params.logBurnMin * 60 + 1)`을 한 번 부르면 `B.logs.count()`가 0이다. `B.renderer.info.memory.geometries`가 장작 하나를 넣어 다 태운 뒤의 값과 같다(함께 쓰는 도형 하나는 남는다).
- `B.params.logBurnMin = 0.2`로 두고 하나를 넣은 뒤 `B.step(1)`을 14번 부르면 `B.logs.count()`가 0이다.

- [ ] **Step 5: 커밋한다**

```bash
git add src/logs.js index.html src/style.css src/main.js
git commit -m "M0: 장작 넣기"
```

---

### Task 11: 쪽지 태우기

**Files:**
- Create: `src/notetext.js`, `src/note.js`
- Test: `test/notetext.test.js`
- Modify: `index.html`, `src/style.css`, `src/main.js`

**Interfaces:**
- Consumes: `addFuel`, `noteFuel`, `noteBurnSec`(Task 2), `shared`, `COMMON_GLSL`, `FIRE_GLSL`, `ctx.fire`, `ctx.sound.whoosh`, `ctx.camera`.
- Produces:
  - `layoutNote(text, measure, box)` → `{ fontSize, lineHeight, lines }`(`src/notetext.js`). `measure(글, 글씨 크기)`는 폭(px)을 돌려주는 함수다. `box`는 `{ width, height, sizes, lineHeight }`이고 `sizes`는 큰 것부터 적은 글씨 크기 목록, `lineHeight`는 글씨 크기에 곱하는 배수다
  - `createNotes(ctx)` → `{ burn(text), update(frame), count() }`(`src/note.js`)
  - `wireNoteDialog(params, onBurn)` → 없음(`src/note.js`). 입력창을 잇는다

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`test/notetext.test.js`. 가짜 `measure`는 글자 하나의 폭을 글씨 크기와 같게 친다.

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutNote } from '../src/notetext.js'

const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const count = (s) => [...seg.segment(s)].length
const measure = (s, size) => count(s) * size
const box = { width: 400, height: 500, sizes: [50, 40, 20], lineHeight: 1.45 }

test('짧은 글은 가장 큰 글씨로 한 줄에 담긴다', () => {
  const r = layoutNote('안녕', measure, box)
  assert.equal(r.fontSize, 50)
  assert.equal(r.lineHeight, 72.5)
  assert.deepEqual(r.lines, ['안녕'])
})

test('긴 글은 글자 단위로 줄을 바꾼다', () => {
  const r = layoutNote('가'.repeat(20), measure, box)
  assert.equal(r.fontSize, 50)
  assert.deepEqual(r.lines.map(count), [8, 8, 4])
})

test('한 장에 담기지 않으면 글씨를 줄인다', () => {
  const r = layoutNote('가'.repeat(100), measure, box)
  assert.equal(r.fontSize, 20)
  assert.equal(r.lines.length, 5)
})

test('공백 없는 300자도 한 장에 담긴다', () => {
  const r = layoutNote('a'.repeat(300), measure, box)
  assert.equal(r.fontSize, 20)
  assert.equal(r.lines.length, 15)
  assert.equal(r.lines.join('').length, 300)
})

test('줄바꿈이 아주 많으면 가장 작은 글씨에서 넘치는 줄을 버린다', () => {
  const r = layoutNote(Array(300).fill('가').join('\n'), measure, box)
  assert.equal(r.fontSize, 20)
  assert.equal(r.lines.length, 17) // floor(500 / 29)
})

test('앞뒤 공백은 버리고 가운데 빈 줄은 살린다', () => {
  assert.deepEqual(layoutNote('  \n\n 안녕 \n\n', measure, box).lines, ['안녕'])
  assert.deepEqual(layoutNote('가\n\n나', measure, box).lines, ['가', '', '나'])
})

test('공백뿐인 글은 줄이 없다', () => {
  assert.deepEqual(layoutNote(' \n\t ', measure, box).lines, [])
})

test('이모지는 한 글자로 센다', () => {
  const r = layoutNote('👨‍👩‍👧'.repeat(9), measure, box)
  assert.deepEqual(r.lines.map(count), [8, 1])
})
```

- [ ] **Step 2: 테스트가 실패하는지 본다**

Run: `npm test`
Expected: FAIL. `src/notetext.js`가 없어서 나는 실패다. 증거는 Step 5에서 만든다.

- [ ] **Step 3: `src/notetext.js`를 쓴다**

글의 앞뒤 공백을 버린다. `sizes`의 큰 글씨부터 차례로 해 본다. 줄바꿈 문자로 문단을 나누고, 문단마다 글자(`Intl.Segmenter`의 grapheme)를 하나씩 붙이다가 `measure`가 `box.width`를 넘으면 줄을 바꾼다. 글자 하나가 폭보다 넓어도 그 글자는 한 줄에 둔다. `줄 수 × 글씨 크기 × box.lineHeight`가 `box.height` 이하면 그 크기로 정한다. 어느 크기에도 담기지 않으면 가장 작은 크기로 하고, 담기는 줄까지만 남긴다.

- [ ] **Step 4: 테스트가 통과하는지 본다**

Run: `npm test`
Expected: PASS(8건이 는다).

- [ ] **Step 5: 테스트가 실패할 수 있는지 본다**

하나씩 틀리게 고쳐 실패를 보고 되돌린다.
1. 줄을 바꾸는 비교를 `>`에서 `>=`로 → '긴 글은 글자 단위로'를 비롯한 테스트가 실패한다.
2. 넘치는 줄을 버리는 부분을 지움 → '줄바꿈이 아주 많으면' 테스트가 실패한다.

- [ ] **Step 6: `index.html`과 `src/style.css`에 버튼과 입력창을 넣는다**

`#actions` 안에 `<button id="btn-note" type="button">쪽지 쓰기</button>`를 더하고, 그 뒤에 아래를 넣는다.

```html
<dialog id="note-dialog">
  <form id="note-form" method="dialog">
    <textarea id="note-text" rows="8" autocomplete="off" spellcheck="false" aria-label="쪽지에 쓸 글"></textarea>
    <div class="note-buttons">
      <button id="note-cancel" type="button">취소</button>
      <button id="note-burn" type="submit">태우기</button>
    </div>
  </form>
</dialog>
```

글 칸에 `name`을 주지 않는다. 모양은 구현하는 쪽이 정한다.

- [ ] **Step 7: `src/note.js`를 쓴다**

`wireNoteDialog(params, onBurn)`:
- `#btn-note`를 누르면 `dialog.showModal()`. 글 칸의 `maxLength`는 `params.noteMaxChars`.
- `#note-cancel`은 `dialog.close()`. 쓰던 글은 그대로 둔다. Esc는 브라우저가 닫아 준다.
- 폼의 `submit`: 글이 공백뿐이면 `preventDefault()`로 닫히지 않게 하고 아무것도 태우지 않는다. 아니면 글을 꺼내고 글 칸을 비운 뒤 `onBurn(글)`. `method="dialog"`라서 입력창은 스스로 닫힌다.
- 글 칸의 `keydown`: Enter이고 `metaKey`나 `ctrlKey`가 눌려 있으면 `form.requestSubmit()`. 다만 `e.isComposing`이면 아무것도 하지 않고 돌아간다(한글 조합이 끝나기 전의 이벤트다).
- 글을 변수나 저장소에 남기지 않고 콘솔에 찍지 않는다.

`createNotes(ctx)`:
- `burn(text)`: 512×640 캔버스에 종이색 바탕(`#efe6d2`)과 먹색 글씨(`#2a2420`)로 글을 그린다. 글꼴은 `system-ui, sans-serif`. 줄은 `layoutNote(text, 캔버스의 measureText로 재는 함수, { width: 416, height: 544, sizes: [56, 48, 40, 34, 28, 24, 20], lineHeight: 1.45 })`로 나눈다. `CanvasTexture`로 만들고 `colorSpace = SRGBColorSpace`. 글 자체는 쪽지 객체에 남기지 않고 글자 수만 남긴다.
- 판: `PlaneGeometry(params.noteWidth, params.noteHeight)`(도형은 함께 쓴다). 재질은 `ShaderMaterial({ uniforms: { ...shared, tPaper, uBurn }, side: DoubleSide })`이고 불투명하다(깊이를 쓰고, 섞지 않는다). 장면의 불빛 계산을 쓰지 않고 밝기를 스스로 정한다: 종이 색 × `(0.35 + 0.45 × min(uFlame, 1))`.
- 조각 셰이더: 타는 선의 높이는 `uBurn`(0~1)을 따라 종이 아래에서 위로 오르고, `fbm`으로 울퉁불퉁하다. 선이 지나간 곳은 `discard`, 선 바로 위의 좁은 띠는 `fireRamp(0.8)`로 빛나고, 그 위의 띠는 검게 그을린다. `uBurn`이 0이면 종이가 온전하고 1이면 전부 사라진다.
- 나이는 `frame.dtReal`로 먹는다. 순서는 다음과 같다.
  1. `noteShowSec` 동안 카메라 앞 `noteShowDistance`에 글이 카메라를 향한 채 머문다. 카메라를 돌리면 따라온다(위치는 카메라 앞, 회전은 카메라와 같게).
  2. `noteFlySec` 동안 살짝 흔들리며 불로 날아가 더미의 카메라 쪽에 기대어 선다. 판의 앞면이 바깥을 보고, 윗변이 더미 쪽으로 20도쯤 눕는다.
  3. `noteIgniteDelaySec` 뒤에 한 번: `addFuel(ctx.fire, noteFuel(글자 수, params), params)`, `ctx.sound.whoosh()`.
  4. `noteBurnSec(글자 수, params)`초 동안 `uBurn`이 0에서 1로 간다.
  5. 다 타면 장면에서 빼고 텍스처와 재질을 `dispose()`하고 캔버스의 `width`와 `height`를 0으로 한다.
- 여러 장을 한꺼번에 태울 수 있다.

- [ ] **Step 8: `src/main.js`에 잇는다**

번호가 11인 줄을 넣는다. `wireNoteDialog(params, (text) => notes.burn(text))`. `window.__bonfire`에 `notes`를 더한다.

- [ ] **Step 9: 확인한다**

Run: `npm test && npm run build` → 통과.

브라우저에서:
- 콘솔 오류와 경고가 0건이다.
- '쪽지 쓰기'를 누르고 글 칸에 `오늘도 수고했어`를 넣고 '태우기'를 누른다. `B.step(0.5)`에서 찍은 화면에 종이가 화면 높이의 절반쯤으로 보이고 글이 읽힌다. `B.step(2.6)` 뒤에 `B.fire.pending`이 늘어 있다(`noteFuel(8)`은 0.046). `B.step(1.5)`에서 찍은 화면에 타는 선과 그을린 띠가 보인다. `B.step(5)` 뒤에 `B.notes.count()`가 0이다.
- 태우기 전과 다 탄 뒤의 `B.renderer.info.memory.textures`가 같다. 글 칸이 비어 있다. `localStorage.length`와 `sessionStorage.length`가 0이다.
- **Review Focus 3:** 공백과 줄바꿈뿐인 글에서 '태우기'를 누르면 입력창이 닫히지 않고 `B.notes.count()`가 0이다. `B.notes.burn('가'.repeat(300))`과 `B.notes.burn(Array(40).fill('줄').join('\n'))`에서 `B.step(0.5)`에 찍은 화면에 글이 종이 안에 있다. 이모지가 든 글도 깨지지 않는다.
- 글을 쓰고 '취소'한 뒤 다시 열면 글이 남아 있다. 글 칸에서 1, 2, 3, H를 쳐도 `B.params.style`과 화면 숨김이 바뀌지 않는다. Cmd+Enter로 태워진다.
- 다섯 장을 연달아 태워도 모두 타고 `B.notes.count()`가 0으로 돌아온다.
- **Review Focus 5:** 한 장을 태우기 시작하고 `B.step(60)`을 한 번 부르면 `B.notes.count()`가 0이고 오류가 없다.
- **볼륨 방식의 가림:** `B.params.style = 'volume'`, `power(1.0)`에서 한 장을 태우기 시작하고 `B.step(0.5)`. 화면 가운데를 `probe()`로 읽는다. `B.styles.volume.object.children[0].visible`을 끄고 다시 읽는다. 차이가 색마다 3 이하다(종이 뒤의 불꽃이 종이 위에 그려지지 않는다).
- 한글 조합 중 Cmd+Enter는 자동으로 확인할 수 없다. Task 13의 '기획자가 직접 볼 것'에 넣는다.

- [ ] **Step 10: 커밋한다**

```bash
git add src/notetext.js src/note.js test/notetext.test.js index.html src/style.css src/main.js
git commit -m "M0: 쪽지 태우기"
```

---

### Task 12: 조절 패널, 그리기 시간 재기, 값 복사

**Files:**
- Create: `src/panel.js`
- Modify: `src/main.js`

**Interfaces:**
- Consumes: `params`, `ranges`, `readout`, `setPower`(Task 2), `ctx.fire`.
- Produces: `createPanel(ctx, readout)` → lil-gui의 `GUI`. `main.js`의 `measureDraw(t0)`.

- [ ] **Step 1: `src/panel.js`를 쓴다**

`import GUI from 'three/addons/libs/lil-gui.module.min.js'`. `new GUI({ title: '조절 패널', width: 320 })`. 슬라이더의 범위는 `ranges[키]`에서 읽는다. 이름표는 `.name()`으로 붙인다.

| 묶음 | 이름표 | 묶는 것 |
| --- | --- | --- |
| 비교 | 불 표현 | `params.style`. 선택: 파티클 `particles`, 셰이더 불꽃 `shader`, 볼륨 렌더링 `volume`. `.listen()` |
| | 화력 | `readout.power`. 슬라이더 0~`params.maxPower`, 간격 0.01, `.listen()`. 바꾸면 `setPower(fire, 값, params)` |
| | 잉걸불, 잔불, 활활 | 버튼 셋. `setPower(fire, params.floor | params.presetCalm | params.presetBlaze, params)` |
| | 감쇠 멈춤 | `params.freezeDecay` |
| | 그리기 시간 재기 | `params.measureDraw` |
| | 그리기 시간(ms) | `readout.drawMs`. `.listen().disable()`, 소수 둘째 자리까지 |
| 화력 | 감쇠 반감기(분), 바닥값, 장작 연료량, 장작이 타는 시간(분), 불붙는 시간(초), 되살리는 시간(초) | `halfLifeMin`, `floor`, `logFuel`, `logBurnMin`, `igniteSec`, `reviveSec` |
| 불꽃 | 크기, 속 색, 겉 색, 밝기, 흔들림, 흔들림 속도, 불티 양, 색 띠 | `flameSize`, `colorCore`와 `colorOuter`(`addColor`), `brightness`, `sway`, `swaySpeed`, `sparkRate`, `bands` |
| 방식별 | 파티클: 조각 수, 파티클: 조각 크기, 셰이더 불꽃: 무늬 크기, 셰이더 불꽃: 깎이는 정도, 볼륨: 걸음 수, 볼륨: 밀도 | `particleCount`, `particleSize`, `shaderNoiseScale`, `shaderErosion`, `volumeSteps`, `volumeDensity` |
| 빛과 화면 | 불빛 세기, 숯 빛 세기, 노출 | `lightIntensity`, `emberGlow`, `exposure` |
| 소리 | 음량 | `volume` |
| (맨 아래) | 값 복사 | 버튼 |

'값 복사'는 `JSON.stringify(params, null, 2)`를 `navigator.clipboard.writeText`로 넣는다. 되면 버튼 이름을 1초 동안 '복사했어요'로 바꾼다. 안 되면(주소가 localhost가 아닐 때 등) `window.prompt('아래 글을 복사하세요', 글)`로 보여 준다.

- [ ] **Step 2: `src/main.js`에 잇는다**

번호가 12인 줄을 넣는다. `const gui = createPanel(ctx, readout)`. `window.__bonfire`에 `gui`를 더한다.

```js
const px = new Uint8Array(4)
let acc = 0
let n = 0
function measureDraw(t0) {
  if (!params.measureDraw) { readout.drawMs = 0; acc = 0; n = 0; return }
  const gl = renderer.getContext()
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) // 그리기가 끝날 때까지 기다린다
  acc += performance.now() - t0
  if (++n === 60) { readout.drawMs = acc / 60; acc = 0; n = 0 }
}
```

- [ ] **Step 3: 확인한다**

Run: `npm test && npm run build` → 통과.

브라우저에서:
- 콘솔 오류와 경고가 0건이다.
- `ranges`의 모든 키에 슬라이더가 있다: `B.gui.controllersRecursive().map((c) => c.property)`가 `Object.keys(ranges)`를 모두 담고 있다.
- '활활'을 누르면 `B.fire.power`가 1.0, '잉걸불'은 0.06, '잔불'은 0.4가 되고 `B.fire.pending`이 0이다. 화력 슬라이더를 움직이면 `B.fire.power`가 따라온다.
- '감쇠 멈춤'을 켜고 `B.step(600)` 뒤에도 `B.fire.power`가 그대로다.
- 노출 슬라이더를 0.3과 2로 바꾼 화면의 밝기가 다르다. 세 방식 모두에서 불꽃의 밝은 곳이 흰빛으로 부드럽게 넘어간다.
- 색 띠를 4로 올리면 세 방식 모두 불꽃 색이 끊겨 보이고 0으로 내리면 부드럽다.
- 패널의 숫자 칸에 초점을 두고 2를 쳐도 `B.params.style`이 바뀌지 않는다. H를 누르면 패널과 버튼이 함께 사라지고 다시 누르면 나타난다.
- 값 복사: `navigator.clipboard.writeText = async (s) => { window.__copied = s }`로 바꿔 놓고 버튼을 누른다. `JSON.parse(window.__copied).flameSize`가 `B.params.flameSize`와 같다.
- **재는 장치 검증:** 창을 최대한 크게 하고 창 크기와 `devicePixelRatio`를 적는다. `B.params.measureDraw = true`. 수치는 `B.step(1 / 60)`을 125번 부른 뒤 `B.readout.drawMs`에서 읽는다.
  1. 볼륨 방식, `power(1.0)`, 걸음 수 16과 96을 번갈아 두 번씩 잰다. 96의 두 값이 모두 16의 두 값보다 크다. 그렇지 않으면 재는 장치가 틀린 것이다. `readPixels` 뒤에 `gl.finish()`를 더해 다시 본다. 그래도 가르지 못하면 수치를 재지 않고 그 사실을 보고한다.
  2. 장치가 맞으면 걸음 수를 48로 되돌리고 일곱 값을 잰다. 불꽃이 없는 값 하나(`power(0.06)`. 불투명도가 0이라 불 표현을 그리지 않는다)와 세 방식 각각의 `power(0.4)`, `power(1.0)`이다. 그래픽 장치 이름, 창 크기, 배율과 함께 적어 Task 13의 보고에 쓴다.
- `B.params.measureDraw = false` 뒤에 `B.readout.drawMs`가 0이다.

- [ ] **Step 4: 커밋한다**

```bash
git add src/panel.js src/main.js
git commit -m "M0: 조절 패널, 그리기 시간 재기, 값 복사"
```

---

### Task 13: 전체 확인과 기획자에게 넘기기

**Files:**
- 새 파일은 없다. 확인하다 찾은 결함만 고친다.

- [ ] **Step 1: 자동 검사를 처음부터 돌린다**

Run: `npm ci && npm test && npm run build`
Expected: 테스트 32건이 통과하고 빌드가 된다.

- [ ] **Step 2: 설계 문서의 '구현하는 쪽의 브라우저 확인'을 새로 고친 페이지에서 처음부터 다시 한다**

- 콘솔 오류와 경고가 0건이다.
- 세 방식 × 화력 셋(0.06, 0.4, 1.0) × 각도 둘의 열여덟 장을 찍어 빈 화면, 잘림, 줄무늬가 없는지 본다.
- 장작을 넣으면 화력이 오른다. 쪽지를 쓰면 글이 종이에 보이고 타서 사라진다. 잉걸불에서 숯을 3.5초 누르면 화력이 0.4에 닿는다. 숯에서 시작해 끌면 카메라가 돈다.
- Review Focus의 다섯 줄을 각 Task에 적힌 방법으로 다시 본다.
- 오래 켜 둔 상태: 방식마다 `B.clock.time += 300`과 `+= 3600` 뒤에 찍은 화면이 깨지지 않는다. 장작 하나와 쪽지 한 장을 먼저 태워 `B.renderer.info.memory`의 `geometries`와 `textures`를 적어 둔다. 장작 20개와 쪽지 10장을 넣고 다 탈 만큼 `B.step`을 부른 뒤의 값이 그와 같다.
- 바깥으로 나간 요청이 없다: 페이지의 네트워크 요청이 모두 `localhost`다.

- [ ] **Step 3: 공정한지 본다**

세 불 표현 파일이 `uHeight`, `uRadius`, `uOpacity`, `fireRamp`, `flameSway`를 모두 쓰는지 `grep`으로 본다. 한 방식에만 있는 보정(따로 곱한 밝기, 따로 둔 색)이 있으면 지우거나 세 방식에 똑같이 넣는다.

- [ ] **Step 4: 저장소를 본다**

Run: `git status --short && git log --oneline`
Expected: 고친 것이 없으면 깨끗하다. Task마다 커밋이 하나씩 있다. 결함을 고쳤으면 `M0: 전체 확인에서 찾은 결함 수정`으로 커밋한다. 띄워 둔 개발 서버와 자동화 브라우저를 끈다.

- [ ] **Step 5: 기획자에게 보고한다**

문서를 새로 만들지 않고 답장으로 알린다. `CLAUDE.md`의 '현재 단계'와 기획서의 '결정 현황'은 기획자가 정한 뒤에 고친다.

1. **방식마다 잰 부하와 약점.** Task 12의 일곱 값(그래픽 장치, 창 크기, 배율과 함께)과 방식별로 눈에 띈 약점. 불꽃을 숨긴 값과의 차이로 견준다.
2. **완료 기준을 확인하는 순서.** 기획서의 M0 완료 기준은 "세 방식을 각각 5분씩 켜 두고 돌려 보며 하나를 고른다"이다. 순서: `npm run dev`로 띄운다 → 패널에서 방식을 고르고 '잔불'을 누른다 → '감쇠 멈춤'을 켠다 → H로 패널을 숨기고 5분 동안 돌려 본다 → '활활'과 '잉걸불'도 본다 → 장작, 쪽지, 되살리기를 해 본다 → 슬라이더로 값을 맞추고 색 띠도 올려 본다 → '값 복사'로 넘긴다 → 1, 2, 3으로 방식을 바꿔 되풀이한다.
3. **기획자가 직접 볼 것**(자동으로 확인하지 못한 것): 소리가 어떻게 들리는지, 음량 슬라이더. 숯을 길게 누르는 손맛과 0.3초가 맞는지. 한글로 쓰다가 조합이 끝나지 않은 채 Cmd+Enter를 눌렀을 때 마지막 글자가 종이에 있고 글 칸에 남지 않는지. 다른 모니터로 창을 옮겼을 때 화면이 어긋나지 않는지.
4. **미정 항목 셋의 선택지.** 불 표현 방식(셋 가운데 하나), 아트 스타일(부드러운 쪽, 색 띠로 끊은 쪽, 그 밖에 기획자가 떠올린 것), 3D 에셋 조달(코드로 만든 도형, 공개된 모델, 직접 제작). 항목마다 얻는 것, 잃는 것, 나중에 바꾸기 쉬운지를 함께 적는다.
5. 기획자가 고르면 기획서의 '결정 현황'과 '변경 기록'을 먼저 고치고, 넘겨받은 값을 `src/params.js`의 기본값으로 옮긴다.
