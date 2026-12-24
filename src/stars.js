import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, Group, Mesh, Points, ShaderMaterial, SphereGeometry } from 'three'
import { mulberry32 } from './rand.js'

const MAX_STARS = 4000
const RADIUS = 40 // 카메라가 가장 멀리 가도(7) 별이 움직여 보이지 않을 만큼 멀다. 카메라의 far(50) 안이다

// 밤하늘. 지평선 쪽이 조금 밝은 하늘 반구와 코드로 흩은 별
export function createStars(ctx) {
  const { scene, renderer, params } = ctx
  const rand = mulberry32(1224)
  const position = new Float32Array(MAX_STARS * 3)
  const look = new Float32Array(MAX_STARS * 3) // 크기(0~1), 반짝임 박자, 반짝임 위상
  const tint = new Float32Array(MAX_STARS * 3)
  for (let i = 0; i < MAX_STARS; i++) {
    // 위쪽 반구에 고르게
    const y = rand()
    const angle = rand() * Math.PI * 2
    const ring = Math.sqrt(1 - y * y)
    position.set([Math.cos(angle) * ring * RADIUS, y * RADIUS, Math.sin(angle) * ring * RADIUS], i * 3)
    look.set([rand() ** 4, 0.3 + rand() * 1.2, rand() * Math.PI * 2], i * 3) // 희미한 별이 많고 밝은 별이 적다
    const warm = rand()
    tint.set([0.85 + 0.15 * warm, 0.9, 0.85 + 0.15 * (1 - warm)], i * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('aLook', new BufferAttribute(look, 3))
  geometry.setAttribute('aTint', new BufferAttribute(tint, 3))
  const uniforms = { uTime: { value: 0 }, uSize: { value: 1 }, uBrightness: { value: 1 }, uTwinkle: { value: 0 } }
  const points = new Points(
    geometry,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aLook;
        attribute vec3 aTint;
        uniform float uTime, uSize, uBrightness, uTwinkle;
        varying vec3 vColor;
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          float twinkle = 1.0 + uTwinkle * sin(uTime * aLook.y + aLook.z);
          float low = smoothstep(0.02, 0.2, normalize(position).y); // 지평선 가까이에서는 흐려진다
          gl_PointSize = uSize * (0.45 + 0.55 * aLook.x);
          vColor = aTint * uBrightness * (0.25 + 0.75 * aLook.x) * twinkle * low;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(vColor * smoothstep(0.5, 0.1, d), 1.0);
        }`,
    }),
  )
  points.frustumCulled = false

  const skyUniforms = { uZenith: { value: new Color() }, uHorizon: { value: new Color() } }
  const sky = new Mesh(
    new SphereGeometry(RADIUS + 5, 32, 16),
    new ShaderMaterial({
      uniforms: skyUniforms,
      side: BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying float vUp;
        void main() {
          vUp = normalize(position).y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith, uHorizon;
        varying float vUp;
        void main() {
          gl_FragColor = vec4(mix(uHorizon, uZenith, smoothstep(0.0, 0.45, vUp)), 1.0);
        }`,
    }),
  )
  sky.renderOrder = -2 // 하늘, 별, 그다음 나머지
  points.renderOrder = -1

  const object = new Group()
  object.add(sky, points)

  function update(frame) {
    uniforms.uTime.value = frame.time
    uniforms.uSize.value = params.starSize * renderer.getPixelRatio()
    uniforms.uBrightness.value = params.starBrightness
    uniforms.uTwinkle.value = params.starTwinkle
    geometry.setDrawRange(0, Math.min(MAX_STARS, Math.max(0, Math.round(params.starCount))))
    skyUniforms.uZenith.value.set(params.skyZenith)
    skyUniforms.uHorizon.value.set(params.skyHorizon)
    scene.fog.color.set(params.skyHorizon)
    scene.background.set(params.skyHorizon)
  }

  return { object, update, points }
}
