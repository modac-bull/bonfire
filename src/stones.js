import { Group, IcosahedronGeometry, Mesh, MeshStandardMaterial } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// 화로의 돌. 모양, 크기, 간격, 기울기가 제각각이다. 숫자는 params.stone에 있다

// 공 모양 다면체를 느린 잡음으로 밀고 당겨 울퉁불퉁하게 만든다. 이웃 꼭짓점이 비슷하게 움직여 뾰족해지지 않는다
function createShape(rand, lump) {
  let geometry = new IcosahedronGeometry(1, 1)
  geometry.deleteAttribute('uv')
  geometry.deleteAttribute('normal')
  geometry = mergeVertices(geometry) // 꼭짓점을 합쳐야 법선이 매끄럽게 이어진다
  const waves = Array.from({ length: 3 }, () => ({
    k: [(rand() * 2 - 1) * 2.2, (rand() * 2 - 1) * 2.2, (rand() * 2 - 1) * 2.2],
    phase: rand() * 6.28,
  }))
  const position = geometry.attributes.position
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    let n = 0
    for (const w of waves) n += Math.sin(w.k[0] * x + w.k[1] * y + w.k[2] * z + w.phase)
    const r = 1 + (lump * n) / waves.length
    position.setXYZ(i, x * r, y * r, z * r)
  }
  geometry.computeVertexNormals()
  return geometry
}

export function createStones(rand, p) {
  const c = p.stone
  const pick = ([lo, hi]) => lo + (hi - lo) * rand()
  const group = new Group()
  group.name = 'stones'
  const shapes = Array.from({ length: c.shapes }, () => createShape(rand, c.lump))
  const materials = c.colors.map((color) => new MeshStandardMaterial({ color, roughness: 0.95 }))

  function place(size, angle, ring) {
    const height = pick(c.height)
    const stone = new Mesh(shapes[Math.floor(rand() * shapes.length)], materials[Math.floor(rand() * materials.length)])
    stone.scale.set(size * pick(c.width), size * height, size)
    stone.rotation.set((rand() * 2 - 1) * c.tilt, rand() * 6.28, (rand() * 2 - 1) * c.tilt)
    stone.position.set(Math.cos(angle) * ring, size * height * 0.4, Math.sin(angle) * ring) // 조금 묻힌다
    stone.castShadow = stone.receiveShadow = true
    group.add(stone)
  }

  // 둘레를 한 바퀴 돈다. 간격이 1보다 작으면 겹치고 크면 틈이 생긴다
  const ringSize = () => c.size[0] + (c.size[1] - c.size[0]) * rand() ** 1.6 // 큰 돌은 드물다
  const first = ringSize()
  let size = first
  let angle = 0
  for (;;) {
    place(size, angle, c.ring + (rand() * 2 - 1) * c.ringJitter)
    const next = ringSize()
    angle += ((size + next) * pick(c.gap)) / c.ring
    // 한 바퀴를 채웠거나, 첫 돌과 크게 겹칠 자리면 그만 놓는다
    if (angle >= Math.PI * 2 || (Math.PI * 2 - angle) * c.ring < (next + first) * 0.6) break
    size = next
  }

  for (let i = 0; i < c.strays; i++) place(pick(c.straySize), rand() * Math.PI * 2, pick(c.strayRing))
  return group
}
