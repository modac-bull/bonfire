import { CanvasTexture, DoubleSide, Mesh, Object3D, PlaneGeometry, Quaternion, SRGBColorSpace, ShaderMaterial, Vector2, Vector3 } from 'three'
import { burnSecOf, fuelOf } from './burn.js'
import { addFuel } from './firepower.js'
import { COMMON_GLSL, FIRE_GLSL, shared } from './glsl.js'
import { layoutNote, NOTE_BOX } from './notetext.js'

const CANVAS_W = 512
const CANVAS_H = 640
const MARGIN = 48
const FONT = 'system-ui, sans-serif'

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

// 불투명하다. 장면의 불빛 계산을 쓰지 않고 밝기를 스스로 정한다
const fragmentShader = /* glsl */ `
${COMMON_GLSL}
${FIRE_GLSL}
uniform sampler2D tPaper;
uniform float uBurn; // 0 온전, 1 전부 탐
uniform vec2 uLit; // 어두울 때 밝기, 불꽃이 더하는 밝기
varying vec2 vUv;
void main() {
  // 타는 선은 아래에서 위로 오르고 울퉁불퉁하다
  float line = uBurn * 1.25 - 0.12 + (fbm(vec3(vUv * 6.0, 1.7)) - 0.5) * 0.18;
  float d = vUv.y - line;
  if (d < 0.0) discard;
  vec3 color = texture(tPaper, vUv).rgb * (uLit.x + uLit.y * min(uFlame, 1.0));
  color *= mix(0.04, 1.0, smoothstep(0.02, 0.13, d)); // 그을린 띠
  if (d < 0.02) color = fireRamp(0.8);               // 타는 선
  gl_FragColor = vec4(color, 1.0);
}
`

function drawPaper(text, params) {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_W
  canvas.height = CANVAS_H
  const g = canvas.getContext('2d')
  g.fillStyle = params.notePaper
  g.fillRect(0, 0, CANVAS_W, CANVAS_H)
  const measure = (s, size) => {
    g.font = `${size}px ${FONT}`
    return g.measureText(s).width
  }
  const { fontSize, lineHeight, lines } = layoutNote(text, measure, NOTE_BOX)
  g.font = `${fontSize}px ${FONT}`
  g.fillStyle = params.noteInk
  g.textBaseline = 'top'
  lines.forEach((line, i) => g.fillText(line, MARGIN, MARGIN + i * lineHeight + (lineHeight - fontSize) / 2))
  return canvas
}

export function createNotes(ctx) {
  const { scene, camera, params, fire } = ctx
  const geometry = new PlaneGeometry(params.noteWidth, params.noteHeight)
  const notes = []
  const forward = new Vector3()
  const helper = new Object3D()

  function burn(text) {
    const canvas = drawPaper(text, params)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    const uniforms = { ...shared, tPaper: { value: texture }, uBurn: { value: 0 }, uLit: { value: new Vector2(...params.noteLit) } }
    const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: DoubleSide })
    const mesh = new Mesh(geometry, material)
    scene.add(mesh)
    // 글 자체는 남기지 않는다. 글자 수만 남긴다
    notes.push({
      mesh,
      material,
      texture,
      canvas,
      uniforms,
      chars: Array.from(text.trim()).length,
      age: 0,
      from: new Vector3(),
      fromQuat: new Quaternion(),
      to: null,
      toQuat: new Quaternion(),
      ignited: false,
    })
  }

  function showPose(note) {
    camera.getWorldDirection(forward)
    note.from.copy(camera.position).addScaledVector(forward, params.noteShowDistance)
    note.fromQuat.copy(camera.quaternion)
  }

  // 더미의 카메라 쪽에 기대어 선다. 앞면이 바깥을 보고 윗변이 더미 쪽으로 눕는다
  function restPose(note) {
    const out = new Vector3(camera.position.x, 0, camera.position.z)
    if (out.lengthSq() < 1e-6) out.set(0, 0, 1)
    out.normalize()
    note.to = out.clone().multiplyScalar(0.3).setY(0.05 + params.noteHeight / 2)
    helper.position.copy(note.to)
    helper.lookAt(note.to.clone().add(out))
    helper.rotateX(-0.35)
    note.toQuat.copy(helper.quaternion)
  }

  function remove(note, i) {
    scene.remove(note.mesh)
    note.texture.dispose()
    note.material.dispose()
    note.canvas.width = note.canvas.height = 0
    notes.splice(i, 1)
  }

  function update(frame) {
    for (let i = notes.length - 1; i >= 0; i--) {
      const note = notes[i]
      note.age += frame.dtReal
      const flyAt = params.noteShowSec
      const landAt = flyAt + params.noteFlySec
      const igniteAt = landAt + params.burnables.note.igniteDelaySec
      if (note.age < flyAt) {
        // 카메라 앞에 글이 카메라를 향한 채 머문다
        showPose(note)
        note.mesh.position.copy(note.from)
        note.mesh.quaternion.copy(note.fromQuat)
        continue
      }
      if (!note.to) {
        if (note.from.lengthSq() === 0) showPose(note) // 첫 프레임이 길어 보여 주는 단계를 건너뛴 경우
        restPose(note)
      }
      if (note.age < landAt) {
        const t = (note.age - flyAt) / params.noteFlySec
        const ease = t * t * (3 - 2 * t)
        note.mesh.position.lerpVectors(note.from, note.to, ease)
        note.mesh.position.y += 0.12 * Math.sin(Math.PI * t)
        note.mesh.position.x += 0.03 * Math.sin(t * 9)
        note.mesh.quaternion.slerpQuaternions(note.fromQuat, note.toQuat, ease)
        continue
      }
      note.mesh.position.copy(note.to)
      note.mesh.quaternion.copy(note.toQuat)
      if (note.age < igniteAt) continue
      if (!note.ignited) {
        note.ignited = true
        addFuel(fire, fuelOf('note', note.chars, params), params)
        ctx.sound.whoosh()
      }
      const progress = (note.age - igniteAt) / burnSecOf('note', note.chars, params)
      if (progress >= 1) remove(note, i)
      else note.uniforms.uBurn.value = progress
    }
  }

  return { burn, update, count: () => notes.length }
}

// 쪽지 입력창. 글을 변수나 저장소에 남기지 않고 콘솔에 찍지 않는다
export function wireNoteDialog(params, onBurn) {
  const dialog = document.querySelector('#note-dialog')
  const form = document.querySelector('#note-form')
  const textarea = document.querySelector('#note-text')
  textarea.maxLength = params.noteMaxChars

  document.querySelector('#btn-note').addEventListener('click', () => dialog.showModal())
  document.querySelector('#note-cancel').addEventListener('click', () => dialog.close()) // 쓰던 글은 그대로 둔다

  form.addEventListener('submit', (e) => {
    if (textarea.value.trim() === '') {
      e.preventDefault() // 닫지 않고, 아무것도 태우지 않는다
      return
    }
    const text = textarea.value
    textarea.value = ''
    onBurn(text)
  })

  textarea.addEventListener('keydown', (e) => {
    if (e.isComposing) return // 한글 조합이 끝나기 전의 이벤트다
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      form.requestSubmit()
    }
  })
}
