import { Color, Group, Mesh, Quaternion, Vector3 } from 'three'
import { buildGeometry } from './logs.js'
import { describeLog } from './logshape.js'
import { mulberry32 } from './rand.js'

const UP = new Vector3(0, 1, 0)
const SEEDS = [101, 102, 103, 104, 105, 106] // 더미의 장작 여섯 개. 늘 같은 모양이다
const ROWS = [3, 2, 1]
const GAP = 0.14 // 옆 장작과의 간격
const RISE = 0.105 // 한 층의 높이

// 화로 옆에 쌓아 둔 장작. 집어 가도 줄지 않는다
export function createWoodpile(ctx) {
  const { params } = ctx
  const [x, z] = params.pilePosition
  const object = new Group()
  object.position.set(x, 0, z)
  const out = new Vector3(x, 0, z).normalize() // 불에서 더미 쪽
  const along = new Vector3(-out.z, 0, out.x) // 장작이 누운 방향. 불을 향해 옆으로 눕는다
  const rand = mulberry32(20261224)
  const meshes = []
  let i = 0
  ROWS.forEach((count, row) => {
    for (let k = 0; k < count; k++) {
      const d = describeLog(SEEDS[i++], 'log', params)
      const material = ctx.world.emberMaterial.clone()
      material.map = ctx.world.barkTexture
      material.emissiveIntensity = 0
      material.color.copy(new Color(params.log.bark)).multiplyScalar(d.tint)
      const mesh = new Mesh(buildGeometry(d), material)
      mesh.position.copy(out).multiplyScalar((k - (count - 1) / 2) * GAP)
      mesh.position.y = (row === 0 ? d.radius : 0.058 + row * RISE) // 맨 아래는 제 굵기만큼 떠서 바닥에 닿는다
      const yaw = ((rand() * 2 - 1) * 8 * Math.PI) / 180
      mesh.quaternion.setFromUnitVectors(UP, along.clone().applyAxisAngle(UP, yaw))
      mesh.castShadow = true // 돌의 그림자는 받지 않는다. 받으면 잔불일 때 더미가 거의 보이지 않는다
      object.add(mesh)
      meshes.push(mesh)
    }
  })
  return { object, meshes, lieQuat: new Quaternion().setFromUnitVectors(UP, along) }
}
