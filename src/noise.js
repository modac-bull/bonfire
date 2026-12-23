import { Data3DTexture, LinearFilter, RedFormat, RepeatWrapping } from 'three'

// 32×32×32, 값 하나짜리 난수 텍스처. 씨앗이 고정돼 있어 열 때마다 같다
export function createNoiseTexture() {
  const data = new Uint8Array(32 ** 3)
  let a = 1234567
  for (let i = 0; i < data.length; i++) {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    data[i] = (t ^ (t >>> 14)) >>> 24
  }
  const tex = new Data3DTexture(data, 32, 32, 32)
  tex.format = RedFormat
  tex.minFilter = tex.magFilter = LinearFilter
  tex.wrapS = tex.wrapT = tex.wrapR = RepeatWrapping
  tex.needsUpdate = true
  return tex
}
