import { Color, CylinderGeometry, Mesh, Quaternion, Vector3 } from 'three'
import { addFuel } from './firepower.js'

const UP = new Vector3(0, 1, 0)
const CHARRED = new Color(0x050403)
const OLD = { burnMin: 3, fadeSec: 10 }

// 던져 넣는 장작. 날아와 얹히고, 타면서 검어지고, 사라진다
export function createLogs(ctx) {
  const { scene, camera, params, fire } = ctx
  const geometry = new CylinderGeometry(0.05, 0.06, 0.55, 10)
  const logs = []

  function throwLog() {
    const material = ctx.world.emberMaterial.clone()
    const mesh = new Mesh(geometry, material)
    const angle = Math.random() * Math.PI * 2
    const base = new Vector3(Math.cos(angle) * 0.3, 0.04, Math.sin(angle) * 0.3)
    const tip = new Vector3((Math.random() - 0.5) * 0.08, 0.38, (Math.random() - 0.5) * 0.08)
    const log = {
      mesh,
      material,
      baseColor: material.color.clone(),
      from: camera.position.clone().multiplyScalar(0.5).add(new Vector3(0, 0.9, 0)),
      to: base.clone().lerp(tip, 0.5),
      fromQuat: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0.3).normalize(), Math.random() * 6.28),
      toQuat: new Quaternion().setFromUnitVectors(UP, tip.sub(base).normalize()),
      flying: true,
      age: 0, // 날아가는 동안은 난 시간, 얹힌 뒤에는 탄 시간(초)
    }
    mesh.position.copy(log.from)
    scene.add(mesh)
    logs.push(log)
  }

  function land(log) {
    log.flying = false
    addFuel(fire, params.logFuel, params)
    ctx.sparks.burst(24, log.to, 1.4)
    ctx.sound.thud()
  }

  function update(frame) {
    const burnSec = OLD.burnMin * 60
    const fadeSec = Math.min(OLD.fadeSec, burnSec)
    for (let i = logs.length - 1; i >= 0; i--) {
      const log = logs[i]
      log.age += frame.dtReal
      if (log.flying) {
        const t = log.age / params.logFlySec
        if (t < 1) {
          log.mesh.position.lerpVectors(log.from, log.to, t)
          log.mesh.position.y += 0.5 * Math.sin(Math.PI * t)
          log.mesh.quaternion.slerpQuaternions(log.fromQuat, log.toQuat, t)
          continue
        }
        log.age -= params.logFlySec // 한 프레임이 길어도 남은 시간은 타는 데 쓴다
        land(log)
      }
      if (log.age >= burnSec) {
        scene.remove(log.mesh)
        log.material.dispose()
        logs.splice(i, 1)
        continue
      }
      const k = log.age / burnSec
      const fade = Math.min(1, (burnSec - log.age) / fadeSec)
      log.mesh.position.copy(log.to)
      log.mesh.quaternion.copy(log.toQuat)
      log.mesh.scale.setScalar((1 - 0.2 * k) * fade)
      log.material.color.copy(log.baseColor).lerp(CHARRED, k)
      log.material.emissiveIntensity = ctx.world.emberMaterial.emissiveIntensity * (1 - 0.7 * k)
    }
  }

  return { throwLog, update, count: () => logs.length }
}
