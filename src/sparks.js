import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three'
import { COMMON_GLSL, FIRE_GLSL, shared } from './glsl.js'

const vertexShader = /* glsl */ `
uniform float uPixelScale;
uniform float uSize;
attribute float aLife;
varying float vLife;
void main() {
  vLife = aLife;
  vec4 mv = viewMatrix * vec4(position, 1.0);
  gl_PointSize = aLife > 0.0 ? uSize * (0.4 + 0.6 * aLife) * uPixelScale / -mv.z : 0.0;
  gl_Position = projectionMatrix * mv;
}
`

const fragmentShader = /* glsl */ `
${COMMON_GLSL}
${FIRE_GLSL}
varying float vLife;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0 || vLife <= 0.0) discard;
  gl_FragColor = vec4(fireRamp(vLife * 0.8) * (1.0 - d * d), 1.0);
}
`

export function createSparks(ctx) {
  const { params, renderer, camera } = ctx
  const max = params.sparkMax
  const position = new Float32Array(max * 3)
  const life = new Float32Array(max) // 남은 수명 0~1. 0이면 죽은 것
  const velocity = new Float32Array(max * 3)
  const lifeSec = new Float32Array(max)
  let next = 0 // 자리가 차면 가장 오래된 것부터 덮어쓴다
  let carry = 0

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('aLife', new BufferAttribute(life, 1))
  const uniforms = { ...shared, uPixelScale: { value: 1 }, uSize: { value: params.sparkSize } }
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: AdditiveBlending })
  const object = new Points(geometry, material)
  object.frustumCulled = false

  function spawn(x, y, z, vx, vy, vz) {
    const i = next
    next = (next + 1) % max
    position.set([x, y, z], i * 3)
    velocity.set([vx, vy, vz], i * 3)
    lifeSec[i] = params.sparkLife[0] + Math.random() * (params.sparkLife[1] - params.sparkLife[0])
    life[i] = 1
  }

  function update(frame) {
    const { dt, flame, radius, blow } = frame
    carry += (params.sparkRate * Math.min(flame, 1.5) + params.blowSparkRate * blow) * dt
    while (carry >= 1) {
      carry -= 1
      const angle = Math.random() * Math.PI * 2
      const ring = Math.sqrt(Math.random()) * Math.max(radius, 0.08)
      spawn(Math.cos(angle) * ring, 0.1 + Math.random() * 0.15, Math.sin(angle) * ring, (Math.random() - 0.5) * 0.3, 0.6 + Math.random(), (Math.random() - 0.5) * 0.3)
    }
    const drag = Math.exp(-0.6 * dt)
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) continue
      life[i] = Math.max(0, life[i] - dt / lifeSec[i])
      const k = i * 3
      velocity[k] = (velocity[k] + (Math.random() - 0.5) * 2.4 * dt) * drag
      velocity[k + 1] *= drag
      velocity[k + 2] = (velocity[k + 2] + (Math.random() - 0.5) * 2.4 * dt) * drag
      position[k] += velocity[k] * dt
      position[k + 1] += velocity[k + 1] * dt
      position[k + 2] += velocity[k + 2] * dt
    }
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.aLife.needsUpdate = true
    uniforms.uPixelScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360))
  }

  // origin에서 count개가 위쪽 반구로 speed 안팎의 속도로 한꺼번에 태어난다
  function burst(count, origin, speed) {
    for (let n = 0; n < count; n++) {
      const angle = Math.random() * Math.PI * 2
      const up = 0.3 + Math.random() * 0.7
      const side = Math.sqrt(1 - up * up)
      const v = speed * (0.6 + Math.random() * 0.8)
      spawn(origin.x, origin.y, origin.z, Math.cos(angle) * side * v, up * v, Math.sin(angle) * side * v)
    }
  }

  return { object, update, burst }
}
