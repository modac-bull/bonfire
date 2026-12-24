// 합성 소리. 소리 파일은 없다. 반복 재생하는 버퍼가 소리를 잇고 update는 음량과 필터만 고친다
export function createSound(params) {
  const sound = { audio: null, gains: null, start, update, thud, whoosh }
  let bedFilter = null
  let noise = null
  let boostUntil = 0

  function noiseBuffer(audio, sec) {
    const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * sec), audio.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    return buffer
  }

  // 짧은 잡음 터짐(2~10밀리초에 사그라든다)을 무작위 자리에 박은 버퍼
  function crackleBuffer(audio, sec, perSec) {
    const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * sec), audio.sampleRate)
    const data = buffer.getChannelData(0)
    for (let n = 0; n < sec * perSec; n++) {
      const at = Math.floor(Math.random() * (data.length - 600))
      const len = Math.floor(audio.sampleRate * (0.002 + Math.random() * 0.008))
      const amp = 0.3 + Math.random() * 0.7
      for (let i = 0; i < len; i++) data[at + i] += (Math.random() * 2 - 1) * amp * Math.exp((-5 * i) / len)
    }
    return buffer
  }

  function loop(audio, buffer, into) {
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(into)
    source.start()
  }

  function gain(audio, value, into) {
    const node = audio.createGain()
    node.gain.value = value
    node.connect(into)
    return node
  }

  // 사용자가 조작하기 전에 AudioContext를 만들면 브라우저가 경고를 낸다
  function start() {
    if (sound.audio) return
    const audio = (sound.audio = new AudioContext())
    const master = gain(audio, params.volume, audio.destination)
    noise = noiseBuffer(audio, 3)

    const bed = gain(audio, 0, master)
    bedFilter = audio.createBiquadFilter()
    bedFilter.type = 'lowpass'
    bedFilter.frequency.value = 300
    bedFilter.connect(bed)
    loop(audio, noise, bedFilter)

    const crackleFilter = audio.createBiquadFilter()
    crackleFilter.type = 'highpass'
    crackleFilter.frequency.value = 900
    crackleFilter.connect(master)
    const crackleA = gain(audio, 0, crackleFilter)
    const crackleB = gain(audio, 0, crackleFilter)
    loop(audio, crackleBuffer(audio, 23, 1), crackleA)
    loop(audio, crackleBuffer(audio, 31, 7), crackleB)

    const blow = gain(audio, 0, master)
    const blowFilter = audio.createBiquadFilter()
    blowFilter.type = 'bandpass'
    blowFilter.frequency.value = 700
    blowFilter.Q.value = 0.7
    blowFilter.connect(blow)
    loop(audio, noise, blowFilter)

    sound.gains = { master, bed, crackleA, crackleB, blow }
  }

  function update(frame) {
    const { audio, gains } = sound
    if (!audio) return
    const now = audio.currentTime
    const f = Math.min(frame.flame, 1.5)
    const boost = now < boostUntil ? 0.5 : 0
    gains.master.gain.setTargetAtTime(params.volume, now, 0.05)
    gains.bed.gain.setTargetAtTime(0.03 + 0.2 * f, now, 0.3)
    bedFilter.frequency.setTargetAtTime(250 + 900 * f, now, 0.3)
    gains.crackleA.gain.setTargetAtTime(0.5 * (1 - 0.5 * Math.min(f, 1)), now, 0.3)
    gains.crackleB.gain.setTargetAtTime(0.45 * Math.min(f, 1) + boost, now, 0.15)
    gains.blow.gain.setTargetAtTime(0.35 * frame.blow, now, 0.08)
  }

  // 장작이 얹힐 때: 둔탁한 소리, 잦은 타닥 소리를 1.5초 키운다
  function thud() {
    const { audio, gains } = sound
    if (!audio) return
    const now = audio.currentTime
    const osc = audio.createOscillator()
    const env = gain(audio, 0.6, gains.master)
    osc.frequency.setValueAtTime(110, now)
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.18)
    env.gain.setValueAtTime(0.6, now)
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
    osc.connect(env)
    osc.start(now)
    osc.stop(now + 0.25)
    boostUntil = now + 1.5
  }

  // 쪽지에 불이 붙을 때: 화르륵. 높낮이(Hz)와 길이(초)는 쪽지의 변주가 정한다
  function whoosh({ from = 400, to = 1800, sec = 0.7 } = {}) {
    const { audio, gains } = sound
    if (!audio) return
    const now = audio.currentTime
    const source = audio.createBufferSource()
    source.buffer = noise
    const filter = audio.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.8
    filter.frequency.setValueAtTime(from, now)
    filter.frequency.exponentialRampToValueAtTime(to, now + sec)
    const env = gain(audio, 0, gains.master)
    env.gain.setValueAtTime(0.001, now)
    env.gain.exponentialRampToValueAtTime(0.4, now + 0.12)
    env.gain.exponentialRampToValueAtTime(0.001, now + sec)
    source.connect(filter)
    filter.connect(env)
    source.start(now)
    source.stop(now + sec + 0.05)
  }

  return sound
}
