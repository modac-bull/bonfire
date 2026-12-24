import { Color } from 'three'

// 모든 불꽃 재질이 같은 참조로 나눠 쓰는 유니폼. 재질을 clone()하면 참조가 끊긴다
export const shared = {
  uNoise: { value: null }, // createNoiseTexture()
  uTime: { value: 0 },
  uSway: { value: 0 },
  uSwaySpeed: { value: 1 },
  uCore: { value: new Color() },
  uOuter: { value: new Color() },
  uBrightness: { value: 1 },
  uFlame: { value: 0 },
  uHeight: { value: 0 },
  uRadius: { value: 0 },
  uOpacity: { value: 0 },
}

const tint = new Color()

export function updateShared(frame) {
  const { params } = frame
  shared.uTime.value = frame.time
  shared.uSway.value = params.sway
  shared.uSwaySpeed.value = params.swaySpeed
  shared.uCore.value.set(params.colorCore)
  shared.uOuter.value.set(params.colorOuter)
  // 방금 불이 붙은 물체의 색으로 잠깐 물든다
  // 속 색도 함께 물들인다. 겉 색만 섞으면 푸른빛이 주황과 섞여 분홍으로 보인다
  if (frame.flare.color) {
    const mix = Math.min(1, frame.flare.level * params.flareTint)
    shared.uOuter.value.lerp(tint.set(frame.flare.color), mix)
    shared.uCore.value.lerp(tint, mix)
  }
  shared.uBrightness.value = params.brightness
  shared.uFlame.value = frame.flame
  shared.uHeight.value = frame.height
  shared.uRadius.value = frame.radius
  shared.uOpacity.value = frame.opacity
}

export const COMMON_GLSL = /* glsl */ `
uniform sampler3D uNoise;
uniform float uTime;
uniform float uSway;
uniform float uSwaySpeed;
uniform float uFlame;
uniform float uHeight;
uniform float uRadius;
uniform float uOpacity;
// 값 노이즈 0..1. 좌표 1이 노이즈 한 칸, 주기는 32
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(uNoise, (i + f + 0.5) / 32.0).r;
}
float fbm(vec3 p) {
  return noise3(p) * 0.5 + noise3(p * 2.03 + 7.1) * 0.3 + noise3(p * 4.01 + 13.7) * 0.2;
}
// 높이 y01(0 밑동, 1 꼭대기)에서 불꽃 전체가 옆으로 쏠리는 양. 밑동 반지름이 단위다
vec2 flameSway(float y01) {
  float t = uTime * uSwaySpeed * 0.7;
  vec2 n = vec2(noise3(vec3(t, y01 * 1.5, 3.1)), noise3(vec3(9.4, y01 * 1.5, t))) - 0.5;
  return n * uSway * y01 * y01 * 1.6;
}
`

export const FIRE_GLSL = /* glsl */ `
uniform vec3 uCore;
uniform vec3 uOuter;
uniform float uBrightness;
// 온도 t(0..1)를 불꽃 색으로 바꾼다. 0은 검정, 1은 흰빛에 가까운 색. 선형 밝기 값이다
vec3 fireRamp(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = uOuter * smoothstep(0.0, 0.3, t);
  c = mix(c, uCore, smoothstep(0.25, 0.7, t));
  c = mix(c, vec3(1.0, 0.95, 0.85), smoothstep(0.7, 1.0, t) * 0.7);
  return c * uBrightness * (0.3 + 1.7 * t);
}
`
