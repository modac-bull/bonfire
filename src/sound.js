const smooth = (lo, hi, x) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

// 타는 소리의 겹마다 음량. 순수 함수다. 타닥 소리가 중심이고 바탕 소리는 낮고 작다.
// 화력이 오르면 드문 겹 위에 보통 겹, 잦은 겹이 차례로 올라온다. boost는 장작을 얹은 직후 1
export function soundMix(flame, boost, p) {
  const f = Math.min(flame, 1.5)
  const rate = p.soundCrackleRate * (0.3 + f)
  return {
    bed: p.soundBed * (0.02 + 0.05 * f),
    bedHz: 120 + 160 * Math.min(f, 1), // 이보다 높으면 물 흐르는 소리가 된다
    sparse: p.soundCrackle * 0.6,
    mid: p.soundCrackle * 0.5 * smooth(0.3, 0.9, rate),
    dense: p.soundCrackle * (0.45 * smooth(0.8, 1.6, rate) + 0.5 * boost),
  }
}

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
    const room = Math.floor(audio.sampleRate * 0.03)
    for (let n = 0; n < sec * perSec; n++) {
      // 소리마다 길이, 크기, 밝기가 다르다. 작은 것이 많고, 25개에 하나쯤은 길고 큰 '딱' 소리다
      const snap = Math.random() < 0.04
      const at = Math.floor(Math.random() * (data.length - room))
      const len = Math.floor(audio.sampleRate * (snap ? 0.008 + Math.random() * 0.012 : 0.001 + Math.random() * 0.005))
      const amp = snap ? 1 : 0.12 + 0.6 * Math.random() ** 3
      const bright = snap ? 0.25 + Math.random() * 0.3 : 0.2 + Math.random() * 0.75 // 1에 가까울수록 날카롭다
      let y = 0
      for (let i = 0; i < len; i++) {
        y += bright * (Math.random() * 2 - 1 - y)
        data[at + i] += y * amp * Math.exp((-6 * i) / len)
      }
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
    crackleFilter.frequency.value = 500 // 낮은 웅웅거림만 걷어 낸다. '딱' 소리의 몸통은 남긴다
    crackleFilter.connect(master)
    // 길이가 서로 다른 세 겹. 겹쳐도 같은 무늬가 되풀이되지 않는다
    const sparse = gain(audio, 0, crackleFilter)
    const mid = gain(audio, 0, crackleFilter)
    const dense = gain(audio, 0, crackleFilter)
    loop(audio, crackleBuffer(audio, 23, 1.5), sparse)
    loop(audio, crackleBuffer(audio, 31, 5), mid)
    loop(audio, crackleBuffer(audio, 37, 14), dense)

    const blow = gain(audio, 0, master)
    const blowFilter = audio.createBiquadFilter()
    blowFilter.type = 'bandpass'
    blowFilter.frequency.value = 700
    blowFilter.Q.value = 0.7
    blowFilter.connect(blow)
    loop(audio, noise, blowFilter)

    sound.gains = { master, bed, sparse, mid, dense, blow }
  }

  function update(frame) {
    const { audio, gains } = sound
    if (!audio) return
    const now = audio.currentTime
    const mix = soundMix(frame.flame, now < boostUntil ? 1 : 0, params)
    gains.master.gain.setTargetAtTime(params.volume, now, 0.05)
    gains.bed.gain.setTargetAtTime(mix.bed, now, 0.3)
    bedFilter.frequency.setTargetAtTime(mix.bedHz, now, 0.3)
    gains.sparse.gain.setTargetAtTime(mix.sparse, now, 0.3)
    gains.mid.gain.setTargetAtTime(mix.mid, now, 0.3)
    gains.dense.gain.setTargetAtTime(mix.dense, now, 0.15)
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
