import {
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three'

// 씨앗이 고정된 난수. 새로 열 때마다 배치가 같아야 화면을 견줄 수 있다
function mulberry32(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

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

const EMBER_LIGHT = new Color(0xff3a10)
const BLAZE_LIGHT = new Color(0xff8a3a)
const UP = new Vector3(0, 1, 0)

export function createScene(ctx) {
  const { scene } = ctx
  const rand = mulberry32(20261223)
  scene.background = new Color(0x05070d)
  scene.fog = new Fog(0x05070d, 6, 22)

  const ground = new Mesh(new CircleGeometry(30, 64), new MeshStandardMaterial({ color: 0x1b1410, roughness: 1, dithering: true }))
  ground.rotation.x = -Math.PI / 2
  scene.add(ground)

  const sky = new HemisphereLight(0x27344f, 0x000000, 1.2)
  sky.name = 'sky'
  scene.add(sky)

  const stones = new Group()
  stones.name = 'stones'
  const stoneGeometry = new DodecahedronGeometry(1, 0)
  const stoneMaterial = new MeshStandardMaterial({ color: 0x3a3632, roughness: 0.95, flatShading: true })
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + (rand() - 0.5) * 0.2
    const ring = 0.62 + (rand() - 0.5) * 0.06
    const size = 0.11 + rand() * 0.06
    const stone = new Mesh(stoneGeometry, stoneMaterial)
    stone.position.set(Math.cos(angle) * ring, size * 0.45, Math.sin(angle) * ring)
    stone.scale.set(size, size * 0.7, size)
    stone.rotation.set(rand() * 6.28, rand() * 6.28, rand() * 6.28)
    stones.add(stone)
  }
  scene.add(stones)

  const emberMaterial = new MeshStandardMaterial({
    color: 0x15100d,
    roughness: 1,
    emissive: 0xff5a1a,
    emissiveMap: createCrackTexture(rand),
    emissiveIntensity: 0,
  })

  // 장작 넷: 밑동은 원 위에, 윗동은 가운데 위에서 만난다
  const logGeometry = new CylinderGeometry(0.055, 0.065, 0.62, 10)
  const top = new Vector3(0, 0.42, 0)
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4
    const base = new Vector3(Math.cos(angle) * 0.24, 0.03, Math.sin(angle) * 0.24)
    const tip = top.clone().add(new Vector3((rand() - 0.5) * 0.06, 0, (rand() - 0.5) * 0.06))
    const log = new Mesh(logGeometry, emberMaterial)
    log.position.copy(base).lerp(tip, 0.5)
    log.quaternion.setFromUnitVectors(UP, tip.sub(base).normalize())
    scene.add(log)
  }

  const chunkGeometry = new IcosahedronGeometry(1, 0)
  for (let i = 0; i < 7; i++) {
    const angle = rand() * Math.PI * 2
    const ring = Math.sqrt(rand()) * 0.2
    const chunk = new Mesh(chunkGeometry, emberMaterial)
    chunk.position.set(Math.cos(angle) * ring, 0.03 + rand() * 0.03, Math.sin(angle) * ring)
    chunk.scale.setScalar(0.05 + rand() * 0.04)
    chunk.rotation.set(rand() * 6.28, rand() * 6.28, rand() * 6.28)
    scene.add(chunk)
  }

  const light = new PointLight(0xff7a2a, 0, 12, 2)
  light.name = 'fire'
  scene.add(light)

  function update(frame) {
    const { time, flame, height, blow, params } = frame
    const glow = params.emberGlow
    emberMaterial.emissiveIntensity = glow * (0.35 + 0.65 * Math.min(flame, 1)) * (1 + 0.12 * Math.sin(time * 0.9)) + glow * 1.5 * blow

    const t = time * params.swaySpeed
    const flicker = 1 + params.sway * 0.25 * (Math.sin(t * 11.3) * 0.5 + Math.sin(t * 7.1 + 1.7) * 0.3 + Math.sin(t * 23.7 + 0.4) * 0.2)
    light.position.set(0, 0.35 + 0.3 * height, 0)
    light.intensity = params.lightIntensity * (0.04 + 0.96 * Math.min(flame, 1.5)) * flicker
    light.color.copy(EMBER_LIGHT).lerp(BLAZE_LIGHT, Math.min(flame, 1))
  }

  return { update, emberMaterial }
}
