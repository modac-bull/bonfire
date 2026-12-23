import { AdditiveBlending, BackSide, BoxGeometry, DepthTexture, Group, Mesh, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three'
import { COMMON_GLSL, FIRE_GLSL, shared } from '../glsl.js'

const vertexShader = /* glsl */ `
varying vec3 vOrigin;   // 카메라 위치, 상자 좌표
varying vec3 vDir;      // 카메라에서 이 정점까지, 상자 좌표. 정규화하지 않는다
varying vec3 vWorldDir; // 같은 벡터, 월드 좌표
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vOrigin = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  vDir = position - vOrigin;
  vWorldDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const fragmentShader = /* glsl */ `
#include <packing>
${COMMON_GLSL}
${FIRE_GLSL}
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uNear;
uniform float uFar;
uniform int uSteps;
uniform float uDensity;
varying vec3 vOrigin;
varying vec3 vDir;
varying vec3 vWorldDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// p는 상자 좌표(-0.5~0.5). 0 이상의 밀도를 돌려준다
float flameDensity(vec3 p) {
  float y01 = (p.y + 0.5) * 1.25;
  if (y01 > 1.0) return 0.0;
  vec2 q = p.xz * 4.0 - flameSway(y01); // 밑동 반지름이 단위
  float r = length(q);
  float edge = (1.0 - pow(y01, 1.7)) * 1.2; // 높이에 따라 좁아진다
  float d = smoothstep(edge, edge * 0.15, r) * smoothstep(0.0, 0.06, y01);
  float n = fbm(vec3(q.x, y01 * 3.0 - uTime * uSwaySpeed * 1.4, q.y) * 1.5);
  return max(d - n * (0.15 + 0.7 * y01), 0.0);
}

void main() {
  // 광선이 상자와 만나는 구간 [t0, t1]. t는 vDir의 배수이고 카메라에서 0이다
  vec3 inv = 1.0 / vDir;
  vec3 a = (-0.5 - vOrigin) * inv;
  vec3 b = (0.5 - vOrigin) * inv;
  vec3 lo = min(a, b);
  vec3 hi = max(a, b);
  float t0 = max(max(lo.x, max(lo.y, lo.z)), 0.0);
  float t1 = min(hi.x, min(hi.y, hi.z));
  // 장면의 깊이에 닿으면 멈춘다
  float depth = texture(tDepth, gl_FragCoord.xy / uResolution).r;
  float viewZ = perspectiveDepthToViewZ(depth, uNear, uFar);
  t1 = min(t1, viewZ / (viewMatrix * vec4(vWorldDir, 0.0)).z);
  if (t1 <= t0) discard;
  float dt = (t1 - t0) / float(uSteps);
  float stepWorld = dt * length(vWorldDir);
  float t = t0 + dt * hash(gl_FragCoord.xy); // 화소마다 시작점을 어긋나게 해 줄무늬를 없앤다
  float sum = 0.0;
  for (int i = 0; i < uSteps; i++) {
    sum += flameDensity(vOrigin + vDir * t) * stepWorld;
    t += dt;
  }
  // 색을 걸음마다 더하지 않는다. 온도 하나로 바꿔야 색 띠가 듣는다
  float heat = 1.0 - exp(-sum * uDensity / max(uRadius, 0.001));
  gl_FragColor = vec4(fireRamp(heat) * uOpacity, 1.0);
}
`

export function create(ctx) {
  const { params } = ctx
  const uniforms = {
    ...shared,
    tDepth: { value: null },
    uResolution: { value: new Vector2(1, 1) },
    uNear: { value: 0.1 },
    uFar: { value: 50 },
    uSteps: { value: 48 },
    uDensity: { value: 1 },
  }
  // 안쪽 면을 그리므로 카메라가 상자 안에 들어가도 그려진다. 가려지는 것은 셰이더가 계산한다
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: BackSide,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), material)
  mesh.frustumCulled = false
  const object = new Group()
  object.add(mesh)

  const target = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) })
  uniforms.tDepth.value = target.depthTexture
  const size = new Vector2()

  function update(frame) {
    const sy = Math.max(frame.height * 1.25, 1e-4)
    mesh.scale.set(Math.max(frame.radius * 4, 1e-4), sy, Math.max(frame.radius * 4, 1e-4))
    mesh.position.y = 0.05 + sy / 2
    uniforms.uSteps.value = Math.round(params.volumeSteps)
    uniforms.uDensity.value = params.volumeDensity
  }

  // 불꽃을 뺀 장면의 깊이를 그린다
  function prepass(renderer, scene, camera) {
    renderer.getDrawingBufferSize(size)
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y)
    uniforms.uResolution.value.copy(size)
    uniforms.uNear.value = camera.near
    uniforms.uFar.value = camera.far
    object.visible = false
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    object.visible = true
  }

  return { object, update, prepass, target }
}
