import { BufferAttribute, BufferGeometry, Color, NormalBlending, Points, ShaderMaterial } from 'three'
import { COMMON_GLSL, shared } from './glsl.js'

const vertexShader = /* glsl */ `
${COMMON_GLSL}
uniform float uPixelScale;
uniform float uSize;
attribute float aLife;
attribute vec3 aColor;
varying float vLife;
varying vec3 vColor;
void main() {
  vLife = aLife;
  vColor = aColor;
  vec3 pos = position;
  // 불꽃이 쏠리는 쪽으로 함께 밀린다
  pos.xz += flameSway(clamp(pos.y / max(uHeight, 0.4), 0.0, 1.0)) * max(uRadius, 0.1);
  vec4 mv = viewMatrix * vec4(pos, 1.0);
  // 오르면서 커진다
  gl_PointSize = aLife > 0.0 ? uSize * (0.35 + 0.65 * (1.0 - aLife)) * uPixelScale / -mv.z : 0.0;
  gl_Position = projectionMatrix * mv;
}
`

const fragmentShader = /* glsl */ `
${COMMON_GLSL}
uniform float uAlpha;
varying float vLife;
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0 || vLife <= 0.0) discard;
  float fade = smoothstep(0.0, 0.12, 1.0 - vLife) * vLife; // 피어오르며 나타나고 흐려진다
  // 불빛을 받은 만큼만 밝고, 불빛의 색이 묻는다
  vec3 color = vColor * vec3(1.0, 0.8, 0.62) * (0.03 + 0.25 * min(uFlame, 1.0));
  gl_FragColor = vec4(color, uAlpha * fade * (1.0 - d * d));
}
`

// 물체에 불이 붙는 순간 피어오르는 연기. 불티(src/sparks.js)와 같은 꼴이고 덮는 방식으로 그린다
export function createSmoke(ctx) {
  const { params, renderer, camera } = ctx
  const max = params.smokeMax
  const position = new Float32Array(max * 3)
  const life = new Float32Array(max) // 남은 수명 0~1. 0이면 죽은 것
  const color = new Float32Array(max * 3)
  const velocity = new Float32Array(max * 3)
  const lifeSec = new Float32Array(max)
  const tint = new Color()
  let next = 0 // 자리가 차면 가장 오래된 것부터 덮어쓴다

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('aLife', new BufferAttribute(life, 1))
  geometry.setAttribute('aColor', new BufferAttribute(color, 3))
  const uniforms = { ...shared, uPixelScale: { value: 1 }, uSize: { value: params.smokeSize }, uAlpha: { value: params.smokeAlpha } }
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: NormalBlending })
  const object = new Points(geometry, material)
  object.frustumCulled = false
  object.renderOrder = 1 // 불꽃 뒤에 그려, 불꽃 앞을 지나는 연기가 불꽃을 살짝 가린다

  // kind의 연기가 origin에서 한꺼번에 피어오른다
  function burst(kind, origin) {
    const smoke = params.burnables[kind].smoke
    const count = Math.round(smoke.amount * params.smokePerUnit * params.smokeAmount)
    tint.set(smoke.color)
    const [slow, fast] = params.smokeRise
    const [short, long] = params.smokeLife
    for (let n = 0; n < count; n++) {
      const i = next
      next = (next + 1) % max
      position.set([origin.x + (Math.random() - 0.5) * 0.12, origin.y + Math.random() * 0.1, origin.z + (Math.random() - 0.5) * 0.12], i * 3)
      velocity.set([(Math.random() - 0.5) * 0.16, slow + Math.random() * (fast - slow), (Math.random() - 0.5) * 0.16], i * 3)
      color.set([tint.r, tint.g, tint.b], i * 3)
      lifeSec[i] = short + Math.random() * (long - short)
      life[i] = 1
    }
    geometry.attributes.aColor.needsUpdate = true
  }

  function update(frame) {
    const { dt } = frame
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) continue
      life[i] = Math.max(0, life[i] - dt / lifeSec[i])
      const k = i * 3
      velocity[k] += (Math.random() - 0.5) * 0.3 * dt
      velocity[k + 2] += (Math.random() - 0.5) * 0.3 * dt
      position[k] += velocity[k] * dt
      position[k + 1] += velocity[k + 1] * dt
      position[k + 2] += velocity[k + 2] * dt
    }
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.aLife.needsUpdate = true
    uniforms.uPixelScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360))
  }

  return { object, burst, update, alive: () => life.reduce((n, v) => n + (v > 0 ? 1 : 0), 0) }
}
