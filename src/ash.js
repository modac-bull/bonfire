import { Color, Mesh, MeshStandardMaterial, SphereGeometry } from 'three'
import { ashShape } from './records.js'
import { mulberry32 } from './rand.js'

// 화로 바닥의 재. 납작한 둔덕 하나의 크기를 재의 양에 맞춘다
export function createAsh(ctx) {
  const { params } = ctx
  const geometry = new SphereGeometry(1, 40, 8, 0, Math.PI * 2, 0, Math.PI / 2) // 위쪽 반만. 밑면이 없어 땅과 겹쳐 깜박이지 않는다
  const rand = mulberry32(77)
  const at = geometry.attributes.position
  // 가장자리를 들쭉날쭉하게. 같은 자리의 꼭짓점(이음매, 꼭대기)이 갈라지지 않게 방향으로 정한다
  const bump = Array.from({ length: 9 }, () => rand())
  for (let i = 0; i < at.count; i++) {
    const angle = Math.atan2(at.getZ(i), at.getX(i))
    const k = 1 + 0.07 * Math.sin(angle * 3 + bump[0] * 6) + 0.05 * Math.sin(angle * 7 + bump[1] * 6) + 0.03 * Math.sin(angle * 13 + bump[2] * 6)
    at.setX(i, at.getX(i) * k)
    at.setZ(i, at.getZ(i) * k)
  }
  geometry.computeVertexNormals()
  const material = new MeshStandardMaterial({ color: params.ashColor, roughness: 1, dithering: true })
  const object = new Mesh(geometry, material)
  object.receiveShadow = true
  object.visible = false
  const color = new Color()
  let radius = -1 // 처음에는 자라는 모습 없이 바로 그 크기다
  let height = 0

  function update(frame, amount) {
    const to = ashShape(amount, params)
    const k = radius < 0 ? 1 : 1 - Math.exp((-3 * frame.dt) / params.ashGrowSec)
    radius = Math.max(radius, 0) + (to.radius - Math.max(radius, 0)) * k
    height += (to.height - height) * k
    object.visible = height > 1e-5
    object.scale.set(radius, Math.max(height, 1e-5), radius)
    material.color.copy(color.set(params.ashColor))
  }

  return { object, update }
}
