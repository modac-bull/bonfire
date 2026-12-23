import { AdditiveBlending, DoubleSide, Group, LatheGeometry, Mesh, ShaderMaterial, Vector2 } from 'three'
import { COMMON_GLSL, FIRE_GLSL, shared } from '../glsl.js'

const vertexShader = /* glsl */ `
${COMMON_GLSL}
uniform float uShell; // 0 바깥 껍질, 1 안쪽 껍질
varying vec3 vLocal;
varying vec3 vNormalView;
varying vec3 vViewDir;
void main() {
  float scale = mix(1.0, 0.6, uShell);
  float y01 = position.y;
  vec3 p = vec3(position.x * uRadius, position.y * uHeight, position.z * uRadius) * scale;
  p.xz += flameSway(y01 * scale) * uRadius;
  // 노이즈를 따라 옆으로 더 움직인다. 위로 갈수록 많이 움직인다
  vec2 wobble = vec2(noise3(vec3(position.xz * 2.0 + 3.0, y01 * 3.0 - uTime * uSwaySpeed * 1.6)), noise3(vec3(position.zx * 2.0 + 11.0, y01 * 3.0 - uTime * uSwaySpeed * 1.6))) - 0.5;
  p.xz += wobble * uRadius * 0.7 * y01 * uSway * 2.0;
  p.y += 0.05;
  vLocal = position;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`

const fragmentShader = /* glsl */ `
${COMMON_GLSL}
${FIRE_GLSL}
uniform float uShell;
uniform float uNoiseScale;
uniform float uErosion;
varying vec3 vLocal;
varying vec3 vNormalView;
varying vec3 vViewDir;
void main() {
  float y01 = vLocal.y;
  // 무늬가 위로 흐른다
  float n = fbm(vec3(vLocal.x, vLocal.y * 1.6, vLocal.z) * uNoiseScale - vec3(0.0, uTime * uSwaySpeed * 1.4, 0.0));
  float heat = mix(0.62, 1.0, uShell) * (1.0 - 0.5 * y01) * smoothstep(0.0, 0.08, y01);
  heat -= uErosion * n * (0.2 + 0.9 * y01);
  // 시선과 비스듬한 면은 온도를 낮춰 윤곽을 옅게 한다
  float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  heat *= smoothstep(0.0, 0.6, facing);
  gl_FragColor = vec4(fireRamp(heat) * uOpacity, 1.0);
}
`

// 높이 0~1, 가장 넓은 곳의 반지름이 1인 물방울 옆모습
function teardrop() {
  const points = []
  for (let i = 0; i <= 32; i++) {
    const y = i / 32
    const r = Math.sin(Math.PI * Math.pow(y, 0.55)) * (1 - 0.35 * y) + 0.55 * (1 - y) ** 3
    points.push(new Vector2(Math.max(r, 0.0001) / 1.02, y))
  }
  return points
}

export function create(ctx) {
  const { params } = ctx
  const geometry = new LatheGeometry(teardrop(), 48)
  const own = { uNoiseScale: { value: 1 }, uErosion: { value: 0 } }
  const object = new Group()
  for (const shell of [0, 1]) {
    const material = new ShaderMaterial({
      uniforms: { ...shared, ...own, uShell: { value: shell } },
      vertexShader,
      fragmentShader,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    object.add(mesh)
  }

  function update(frame) {
    own.uNoiseScale.value = params.shaderNoiseScale
    own.uErosion.value = params.shaderErosion
  }

  return { object, update }
}
