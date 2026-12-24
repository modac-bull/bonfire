import GUI from 'three/addons/libs/lil-gui.module.min.js'
import { ranges } from './params.js'
import { setPower } from './firepower.js'

// 조절 패널. 묶음과 이름표는 M0 설계 문서의 표를 따른다
export function createPanel(ctx, readout) {
  const { params, fire } = ctx
  const gui = new GUI({ title: '조절 패널', width: 320 })
  const slider = (folder, key, label) => folder.add(params, key, ...ranges[key]).name(label)
  const power = (value) => {
    setPower(fire, value, params)
    ctx.logs.match()
  }
  const preset = (folder, label, value) => folder.add({ run: () => power(value()) }, 'run').name(label)

  const compare = gui.addFolder('확인')
  compare
    .add(readout, 'power', 0, params.maxPower, 0.01)
    .name('화력')
    .decimals(2)
    .listen()
    .onChange(power)
  preset(compare, '잉걸불', () => params.floor)
  preset(compare, '잔불', () => params.presetCalm)
  preset(compare, '활활', () => params.presetBlaze)
  compare.add(params, 'freezeDecay').name('감쇠 멈춤')
  slider(compare, 'dropRadius', '불 위로 보는 거리')
  compare.add(params, 'measureDraw').name('그리기 시간 재기')
  const { variants } = params.burnables.note
  compare.add(params, 'noteVariant', { 무작위: -1, ...Object.fromEntries(variants.map((v, i) => [v.name, i])) }).name('쪽지 변주')
  compare.add(params, 'ashPreview', -1, 400, 1).name('재의 양(확인용, -1은 실제)')
  compare.add(readout, 'drawMs').name('그리기 시간(ms)').decimals(2).listen().disable()
  compare.add({ run: () => ctx.resetSave() }, 'run').name('저장 지우고 새로 시작')
  // 되돌릴 수 없어 두 번 눌러야 지운다. 3초 안에 다시 누르지 않으면 물린다
  let armed = 0
  const wipe = compare
    .add(
      {
        run() {
          clearTimeout(armed)
          if (armed) {
            armed = 0
            ctx.records.clearAll()
            ctx.ash.clear()
            wipe.name('재와 기록 지우기')
            return
          }
          wipe.name('정말 지우기')
          armed = setTimeout(() => {
            armed = 0
            wipe.name('재와 기록 지우기')
          }, 3000)
        },
      },
      'run',
    )
    .name('재와 기록 지우기')

  const powerFolder = gui.addFolder('화력')
  slider(powerFolder, 'halfLifeMin', '감쇠 반감기(분)')
  slider(powerFolder, 'floor', '바닥값')
  powerFolder.add(params.burnables.log, 'fuel', ...ranges.logFuel).name('장작 연료량')
  slider(powerFolder, 'pileSpread', '오래된 장작이 먼저 타는 정도')
  slider(powerFolder, 'igniteSec', '불붙는 시간(초)')
  slider(powerFolder, 'reviveSec', '되살리는 시간(초)')

  const flame = gui.addFolder('불꽃')
  slider(flame, 'flameSize', '크기')
  flame.addColor(params, 'colorCore').name('속 색')
  flame.addColor(params, 'colorOuter').name('겉 색')
  slider(flame, 'brightness', '밝기')
  slider(flame, 'sway', '흔들림')
  slider(flame, 'swaySpeed', '흔들림 속도')
  slider(flame, 'sparkRate', '불티 양')
  slider(flame, 'topDim', '내려다볼 때 어둡게')
  slider(flame, 'smokeAmount', '연기 양')
  slider(flame, 'flareSec', '불붙을 때 반짝임 시간(초)')
  slider(flame, 'flareLight', '불붙을 때 반짝임 밝기')

  const particle = gui.addFolder('파티클')
  slider(particle, 'particleCount', '조각 수')
  slider(particle, 'particleSize', '조각 크기')

  const light = gui.addFolder('빛과 화면')
  slider(light, 'lightIntensity', '불빛 세기')
  slider(light, 'emberGlow', '숯 빛 세기')
  slider(light, 'exposure', '노출')
  light.add(params, 'shadows').name('그림자')
  slider(light, 'fpsIdle', '쉴 때 초당 프레임')
  light.add(readout, 'mode').name('그리기 상태').listen().disable()

  const ashFolder = gui.addFolder('재').close()
  ashFolder.add(params, 'ashMaxHeight', 0, 0.08, 0.002).name('높이 상한')
  ashFolder.add(params.ashRadius, '1', 0.2, 0.6, 0.01).name('반지름 상한')
  ashFolder.add(params, 'ashScale', 20, 400, 5).name('자람(클수록 느림)')
  ashFolder.addColor(params, 'ashColor').name('색')

  const variantFolder = gui.addFolder('쪽지 변주').close()
  for (const v of variants) {
    variantFolder.addColor(v, 'flameColor').name(`${v.name} 불꽃`)
    variantFolder.addColor(v.smoke, 'color').name(`${v.name} 연기`)
    variantFolder.add(v.smoke, 'amount', 0, 2, 0.05).name(`${v.name} 연기 양`)
  }

  const soundFolder = gui.addFolder('소리')
  slider(soundFolder, 'volume', '음량')
  soundFolder.add(params, 'soundCrackle', 0, 2, 0.05).name('타닥 소리 크기')
  soundFolder.add(params, 'soundCrackleRate', 0.2, 3, 0.05).name('타닥 소리 잦기')
  soundFolder.add(params, 'soundBed', 0, 4, 0.05).name('바탕 소리 크기')

  const skyFolder = gui.addFolder('하늘')
  skyFolder.add(params, 'starCount', 0, 4000, 50).name('별의 수')
  skyFolder.add(params, 'starBrightness', 0, 4, 0.05).name('별 밝기')
  skyFolder.add(params, 'starTwinkle', 0, 1, 0.01).name('별 반짝임')
  skyFolder.add(params, 'starSize', 1, 5, 0.1).name('별 크기')
  skyFolder.addColor(params, 'skyZenith').name('하늘 꼭대기 색')
  skyFolder.addColor(params, 'skyHorizon').name('지평선 색')
  // 지금 보는 방향과 거리는 그대로 두고 높이만 바꾼다
  skyFolder
    .add(params, 'startElevationDeg', 2, 60, 1)
    .name('처음 카메라 높이(도)')
    .onChange((deg) => {
      const { camera, controls } = ctx
      const offset = camera.position.clone().sub(controls.target)
      const distance = offset.length()
      const azimuth = Math.atan2(offset.x, offset.z)
      const e = (deg * Math.PI) / 180
      camera.position.set(Math.sin(azimuth) * Math.cos(e), Math.sin(e), Math.cos(azimuth) * Math.cos(e)).multiplyScalar(distance).add(controls.target)
      controls.update()
    })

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
