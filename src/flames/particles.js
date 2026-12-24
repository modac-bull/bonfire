import { AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { topFade } from '../firepower.js'
import { COMMON_GLSL, FIRE_GLSL, shared } from '../glsl.js'

const vertexShader = /* glsl */ `
${COMMON_GLSL}
uniform float uSize;
attribute vec4 aSeed;
varying vec2 vUv;
varying float vAge;
void main() {
  // 수명은 조각마다 고정이다. 유니폼을 곱하면 값이 바뀔 때 조각이 순간 이동한다
  float life = mix(0.7, 1.3, aSeed.y);
  float age = fract(uTime / life + aSeed.x);
  float angle = aSeed.z * 6.2831853;
  float ring = sqrt(aSeed.w);
  // 밑동 원판에서 태어나 가운데로 모이며 오른다. 가장자리에서 태어난 조각은 낮게 오른다
  vec3 center = vec3(cos(angle), 0.0, sin(angle)) * ring * uRadius * (1.0 - 0.85 * age);
  center.y = 0.05 + age * uHeight * mix(1.0, 0.45, ring);
  center.xz += flameSway(age) * uRadius;
  center.xz += (vec2(noise3(vec3(aSeed.xy * 9.0, uTime * 1.3)), noise3(vec3(aSeed.zw * 9.0, uTime * 1.3 + 5.0))) - 0.5) * uRadius * 0.6 * age;
  float size = uSize * (0.45 + 0.9 * smoothstep(0.0, 0.25, age)) * (1.0 - 0.75 * age);
  vec4 mv = viewMatrix * vec4(center, 1.0);
  mv.xy += position.xy * size * vec2(1.0, 1.5);
  vUv = uv;
  vAge = age;
  gl_Position = projectionMatrix * mv;
}
`

const fragmentShader = /* glsl */ `
${COMMON_GLSL}
${FIRE_GLSL}
uniform float uCount;
uniform float uDim;
varying vec2 vUv;
varying float vAge;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float heat = (1.0 - smoothstep(0.0, 1.0, d)) * mix(1.0, 0.2, vAge);
  // 조각 수를 바꿔도 전체 밝기가 크게 달라지지 않게 한다
  gl_FragColor = vec4(fireRamp(heat) * uOpacity * uDim * 0.3 * (800.0 / uCount), 1.0);
}
`

export function create(ctx) {
  const { params, camera, controls } = ctx
  const quad = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = quad.index
  geometry.setAttribute('position', quad.getAttribute('position'))
  geometry.setAttribute('uv', quad.getAttribute('uv'))
  const seeds = new Float32Array(params.particleMax * 4)
  let a = 99
  for (let i = 0; i < seeds.length; i++) {
    a = (Math.imul(a, 1664525) + 1013904223) | 0
    seeds[i] = (a >>> 8) / 16777216
  }
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4))

  const uniforms = { ...shared, uSize: { value: 0 }, uCount: { value: 1 }, uDim: { value: 1 } }
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: AdditiveBlending })
  const object = new Mesh(geometry, material)
  object.frustumCulled = false

  function update(frame) {
    const count = Math.min(Math.round(params.particleCount), params.particleMax)
    geometry.instanceCount = count
    uniforms.uSize.value = params.particleSize * params.flameSize
    uniforms.uCount.value = count
    // 카메라가 불을 내려다보는 각(수평 0°, 바로 위 90°)
    const rise = camera.position.y - controls.target.y
    const elevation = Math.asin(rise / camera.position.distanceTo(controls.target)) * (180 / Math.PI)
    uniforms.uDim.value = topFade(elevation, params)
  }

  return { object, update }
}
