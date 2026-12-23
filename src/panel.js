import GUI from 'three/addons/libs/lil-gui.module.min.js'
import { ranges } from './params.js'
import { setPower } from './firepower.js'

// 조절 패널. 묶음과 이름표는 M0 설계 문서의 표를 따른다
export function createPanel(ctx, readout) {
  const { params, fire } = ctx
  const gui = new GUI({ title: '조절 패널', width: 320 })
  const slider = (folder, key, label) => folder.add(params, key, ...ranges[key]).name(label)
  const preset = (folder, label, value) => folder.add({ run: () => setPower(fire, value(), params) }, 'run').name(label)

  const compare = gui.addFolder('비교')
  compare.add(params, 'style', { 파티클: 'particles', '셰이더 불꽃': 'shader', '볼륨 렌더링': 'volume' }).name('불 표현').listen()
  compare
    .add(readout, 'power', 0, params.maxPower, 0.01)
    .name('화력')
    .decimals(2)
    .listen()
    .onChange((value) => setPower(fire, value, params))
  preset(compare, '잉걸불', () => params.floor)
  preset(compare, '잔불', () => params.presetCalm)
  preset(compare, '활활', () => params.presetBlaze)
  compare.add(params, 'freezeDecay').name('감쇠 멈춤')
  compare.add(params, 'measureDraw').name('그리기 시간 재기')
  compare.add(readout, 'drawMs').name('그리기 시간(ms)').decimals(2).listen().disable()

  const power = gui.addFolder('화력')
  slider(power, 'halfLifeMin', '감쇠 반감기(분)')
  slider(power, 'floor', '바닥값')
  slider(power, 'logFuel', '장작 연료량')
  slider(power, 'logBurnMin', '장작이 타는 시간(분)')
  slider(power, 'igniteSec', '불붙는 시간(초)')
  slider(power, 'reviveSec', '되살리는 시간(초)')

  const flame = gui.addFolder('불꽃')
  slider(flame, 'flameSize', '크기')
  flame.addColor(params, 'colorCore').name('속 색')
  flame.addColor(params, 'colorOuter').name('겉 색')
  slider(flame, 'brightness', '밝기')
  slider(flame, 'sway', '흔들림')
  slider(flame, 'swaySpeed', '흔들림 속도')
  slider(flame, 'sparkRate', '불티 양')
  slider(flame, 'bands', '색 띠')

  const style = gui.addFolder('방식별')
  slider(style, 'particleCount', '파티클: 조각 수')
  slider(style, 'particleSize', '파티클: 조각 크기')
  slider(style, 'shaderNoiseScale', '셰이더 불꽃: 무늬 크기')
  slider(style, 'shaderErosion', '셰이더 불꽃: 깎이는 정도')
  slider(style, 'volumeSteps', '볼륨: 걸음 수')
  slider(style, 'volumeDensity', '볼륨: 밀도')

  const light = gui.addFolder('빛과 화면')
  slider(light, 'lightIntensity', '불빛 세기')
  slider(light, 'emberGlow', '숯 빛 세기')
  slider(light, 'exposure', '노출')

  slider(gui.addFolder('소리'), 'volume', '음량')

  const copy = gui
    .add(
      {
        async run() {
          const text = JSON.stringify(params, null, 2)
          try {
            await navigator.clipboard.writeText(text)
            copy.name('복사했어요')
            setTimeout(() => copy.name('값 복사'), 1000)
          } catch {
            window.prompt('아래 글을 복사하세요', text) // 주소가 localhost가 아닐 때 등
          }
        },
      },
      'run',
    )
    .name('값 복사')

  return gui
}
