import {
  CanvasTexture,
  CircleGeometry,
  Color,
  Fog,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import { mulberry32 } from './rand.js'
import { createStones } from './stones.js'

// 숯의 빛나는 금. 검은 바탕에 밝은 금을 긋는다
function createCrackTexture(rand) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')
  g.fillStyle = '#000'
  g.fillRect(0, 0, 256, 256)
  g.lineCap = 'round'
  for (let i = 0; i < 46; i++) {
    let x = rand() * 256
    let y = rand() * 256
    g.strokeStyle = `rgba(255, 255, 255, ${0.35 + rand() * 0.65})`
    g.lineWidth = 1 + rand() * 3.5
    g.beginPath()
    g.moveTo(x, y)
    for (let k = 0; k < 4; k++) {
      x += (rand() - 0.5) * 60
      y += (rand() - 0.5) * 60
      g.lineTo(x, y)
    }
    g.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

// 나무껍질. 세로로 긴 어두운 줄무늬
function createBarkTexture(rand) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')
  g.fillStyle = '#b9b0a6'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 150; i++) {
    const x = rand() * 256
    let y = rand() * 256
    g.strokeStyle = `rgba(20, 12, 6, ${0.15 + rand() * 0.5})`
    g.lineWidth = 1 + rand() * 5
    g.beginPath()
    g.moveTo(x, y)
    let dx = 0
    for (let k = 0; k < 5; k++) {
      dx += (rand() - 0.5) * 8
      y += 12 + rand() * 30
      g.lineTo(x + dx, y)
    }
    g.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

const EMBER_LIGHT = new Color(0xff3a10)
const BLAZE_LIGHT = new Color(0xff8a3a)

export function createScene(ctx) {
  const { scene, params } = ctx
  const rand = mulberry32(20261223)
  scene.background = new Color(0x05070d)
  scene.fog = new Fog(0x05070d, 6, 22)

  const ground = new Mesh(new CircleGeometry(30, 64), new MeshStandardMaterial({ color: 0x1b1410, roughness: 1, dithering: true }))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  const sky = new HemisphereLight(0x27344f, 0x000000, params.skyIntensity)
  sky.name = 'sky'
  scene.add(sky)

  scene.add(createStones(rand, params))

  const emberMaterial = new MeshStandardMaterial({
    color: 0x15100d,
    roughness: 1,
    emissive: 0xff5a1a,
    emissiveMap: createCrackTexture(rand),
    emissiveIntensity: 0,
  })

  // 숯 조각. 조각마다 빛의 박자가 다르다
  const chunkGeometry = new IcosahedronGeometry(1, 0)
  const chunks = []
  for (let i = 0; i < params.emberChunks; i++) {
    const angle = rand() * Math.PI * 2
    const ring = Math.sqrt(rand()) * params.emberRadius
    const material = emberMaterial.clone()
    const chunk = new Mesh(chunkGeometry, material)
    chunk.position.set(Math.cos(angle) * ring, 0.03 + rand() * 0.03, Math.sin(angle) * ring)
    chunk.scale.setScalar(0.05 + rand() * 0.04)
    chunk.rotation.set(rand() * 6.28, rand() * 6.28, rand() * 6.28)
    chunk.receiveShadow = true
    scene.add(chunk)
    const [slow, fast] = params.emberPulseSpeed
    chunks.push({ material, speed: slow + (fast - slow) * rand(), phase: rand() * 6.28 })
  }

  const light = new PointLight(0xff7a2a, 0, 12, 2)
  light.name = 'fire'
  light.shadow.mapSize.setScalar(params.shadowMapSize)
  light.shadow.bias = params.shadowBias
  light.shadow.normalBias = params.shadowNormalBias
  light.shadow.radius = params.shadowRadius
  light.shadow.camera.near = 0.05
  light.shadow.camera.far = 12
  scene.add(light)

  function update(frame) {
    const { time, flame, height, blow, flare, params } = frame
    const glow = params.emberGlow
    emberMaterial.emissiveIntensity = glow * (0.35 + 0.65 * Math.min(flame, 1)) * (1 + 0.12 * Math.sin(time * 0.9)) + glow * params.blowEmberGlow * blow
    for (const chunk of chunks) chunk.material.emissiveIntensity = emberMaterial.emissiveIntensity * (1 + params.emberPulse * Math.sin(time * chunk.speed + chunk.phase))

    const t = time * params.swaySpeed
    const flicker = 1 + params.sway * 0.25 * (Math.sin(t * 11.3) * 0.5 + Math.sin(t * 7.1 + 1.7) * 0.3 + Math.sin(t * 23.7 + 0.4) * 0.2)
    light.position.set(0, 0.35 + 0.3 * height, 0)
    light.intensity = params.lightIntensity * (0.04 + 0.96 * Math.min(flame, 1.5)) * flicker * (1 + flare.level * params.flareLight)
    if (light.castShadow !== params.shadows) light.castShadow = params.shadows
    light.color.copy(EMBER_LIGHT).lerp(BLAZE_LIGHT, Math.min(flame, 1))
  }

  return { update, emberMaterial, barkTexture: createBarkTexture(rand) }
}
