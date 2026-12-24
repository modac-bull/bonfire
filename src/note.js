import { CanvasTexture, Color, DoubleSide, Mesh, Object3D, PlaneGeometry, SRGBColorSpace, ShaderMaterial, Vector2, Vector3 } from 'three'
import { burnPattern, burnSecOf, fuelOf, pickVariant } from './burn.js'
import { holdPose } from './drag.js'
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
uniform float uGlow; // 불 위에 들고 있을 때 더 받는 불빛
uniform vec2 uOrigin; // 불이 붙는 자리. 쪽지마다 다르다(src/burn.js의 burnPattern)
uniform vec3 uShape; // 종이의 가로/세로, 번지는 치우침, 가장 먼 모서리까지의 거리
uniform float uSeed;
uniform vec3 uEdge; // 타는 선의 색. 변주마다 다르다
varying vec2 vUv;
void main() {
  // 불은 한 점에서 둥글게 번진다. reach는 그 점에서 0, 가장 먼 모서리에서 1이다
  vec2 rel = vUv - uOrigin;
  float reach = length(vec2(rel.x * uShape.x * uShape.y, rel.y / uShape.y)) / uShape.z;
  // 타는 선은 울퉁불퉁하다
  float line = uBurn * 1.25 - 0.12 + (fbm(vec3(vUv * 6.0, uSeed)) - 0.5) * 0.18;
  float d = reach - line;
  if (d < 0.0) discard;
  vec3 color = texture(tPaper, vUv).rgb * (uLit.x + uLit.y * min(uFlame, 1.0)) * (1.0 + uGlow);
  color *= mix(0.04, 1.0, smoothstep(0.02, 0.13, d)); // 그을린 띠
  if (d < 0.02) color = uEdge * uBrightness;         // 타는 선. 더 밝게 하면 하얗게 날아 색이 안 보인다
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

// 쪽지. 다 쓰면 손에 들리고(화면 왼쪽 아래), 끌거나 눌러 불에 넣으면 더미에 기대어 타들어 간다
export function createNotes(ctx) {
  const { scene, camera, params } = ctx
  const geometry = new PlaneGeometry(params.noteWidth, params.noteHeight)
  const aspect = params.noteWidth / params.noteHeight
  const burning = [] // 불에 들어간 쪽지
  let hand = null // 손에 든 쪽지. 하나뿐이다
  let editing = false // 입력창에서 고치는 중이면 종이를 숨긴다
  let lastVariant = -1
  const helper = new Object3D()
  const spot = new Vector3()

  function make(text) {
    const canvas = drawPaper(text, params)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    const pattern = burnPattern(Math.random, aspect)
    // 변주는 만들 때 정한다. 타기 전에는 어느 것인지 보이지 않는다
    const { variants } = params.burnables.note
    lastVariant = params.noteVariant >= 0 ? Math.min(params.noteVariant, variants.length - 1) : pickVariant(Math.random, variants.length, lastVariant)
    const variant = variants[lastVariant]
    const uniforms = {
      ...shared,
      tPaper: { value: texture },
      uBurn: { value: 0 },
      uLit: { value: new Vector2(...params.noteLit) },
      uGlow: { value: 0 },
      uOrigin: { value: new Vector2(...pattern.origin) },
      uShape: { value: new Vector3(aspect, pattern.stretch, pattern.far) },
      uSeed: { value: pattern.seed },
      uEdge: { value: new Color(variant.flameColor) },
    }
    // 손에 있는 동안은 맨 위에 그린다. 카메라가 낮으면 종이가 땅이나 돌에 묻힌다
    const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: DoubleSide, depthTest: false })
    const mesh = new Mesh(geometry, material)
    mesh.renderOrder = 10
    scene.add(mesh)
    return { mesh, material, texture, canvas, uniforms, variant, chars: Array.from(text.trim()).length }
  }

  function dispose(note) {
    scene.remove(note.mesh)
    note.texture.dispose()
    note.material.dispose()
    note.canvas.width = note.canvas.height = 0
  }

  // 손에 든 쪽지의 자리. 카메라를 돌려도 화면의 같은 곳이다
  function holdSpot(out) {
    const pose = holdPose(camera.aspect, camera.fov, params)
    return out.set(pose.x, pose.y, pose.z).applyQuaternion(camera.quaternion).add(camera.position)
  }

  // 글을 종이로 만들어 손에 든다. 들고 있던 것은 없앤다. keep이 false면 태워도 기록하지 않는다
  function write(text, { keep = true } = {}) {
    discard()
    hand = { note: make(text), text, keep, dragging: false, over: false, target: new Vector3(), backFrom: new Vector3(), back: 0 }
    holdSpot(hand.note.mesh.position)
    hand.note.mesh.quaternion.copy(camera.quaternion)
  }

  // 태우지 않고 없앤다. 글도 메모리에서 지운다
  function discard() {
    if (!hand) return
    dispose(hand.note)
    hand.text = null
    hand = null
  }

  // 손으로 돌아온다
  function back(held) {
    if (hand !== held) return
    held.dragging = false
    held.over = false
    held.backFrom.copy(held.note.mesh.position)
    held.back = params.returnSec
  }

  // 불에 들어간다. 더미의 카메라 쪽에 기대어 선다. 앞면이 바깥을 보고 윗변이 더미 쪽으로 눕는다
  function release(held, flySec, arc) {
    if (hand !== held) return
    hand = null
    // 손을 떠나는 지금 기록한다. 날아가거나 타는 도중에 창을 닫아도 남는다
    if (held.keep) ctx.records.add(held.text.trim())
    held.text = null // 여기서부터는 글자 수만 남는다
    const note = held.note
    note.material.depthTest = true
    note.mesh.visible = true // 숨긴 채(H 키) 놓았어도 타는 모습은 보인다
    note.mesh.renderOrder = 0
    note.uniforms.uGlow.value = 0
    const out = new Vector3(camera.position.x, 0, camera.position.z)
    if (out.lengthSq() < 1e-6) out.set(0, 0, 1)
    out.normalize()
    const to = out.clone().multiplyScalar(0.3).setY(0.05 + params.noteHeight / 2)
    helper.position.copy(to)
    helper.lookAt(to.clone().add(out))
    helper.rotateX(-0.35)
    burning.push({
      ...note,
      age: 0,
      flySec: flySec ?? Math.min(params.noteDropFlySec[1], Math.max(params.noteDropFlySec[0], note.mesh.position.distanceTo(to) * 0.4)),
      arc,
      from: note.mesh.position.clone(),
      fromQuat: note.mesh.quaternion.clone(),
      to,
      toQuat: helper.quaternion.clone(),
      ignited: false,
    })
  }

  // 집었다. 끌거나(moveTo → drop) 눌러서(tap) 넣는다
  function grab() {
    const held = hand
    return {
      moveTo(target, over) {
        if (hand !== held) return
        held.dragging = true
        held.over = over
        held.target.copy(target)
      },
      drop: (over) => (over ? release(held, null, 0.03) : back(held)),
      tap: () => release(held, params.noteFlySec, 0.12),
      cancel: () => back(held),
    }
  }
  ctx.pickables.push({ meshes: () => (hand && hand.note.mesh.visible ? [hand.note.mesh] : []), grab })

  function updateHand(frame) {
    const { mesh, uniforms } = hand.note
    mesh.visible = !editing && !document.body.classList.contains('ui-hidden')
    mesh.quaternion.copy(camera.quaternion) // 늘 카메라를 본다
    if (hand.dragging) {
      mesh.position.lerp(hand.target, 1 - Math.exp(-frame.dtReal / params.dragFollowSec))
    } else if (hand.back > 0) {
      hand.back = Math.max(0, hand.back - frame.dtReal)
      const t = 1 - hand.back / params.returnSec
      mesh.position.lerpVectors(hand.backFrom, holdSpot(spot), t * t * (3 - 2 * t))
    } else {
      holdSpot(mesh.position)
    }
    const glow = hand.dragging && hand.over ? params.noteOverGlow : 0
    uniforms.uGlow.value += (glow - uniforms.uGlow.value) * (1 - Math.exp(-frame.dtReal / 0.15))
  }

  function update(frame) {
    if (hand) updateHand(frame)
    for (let i = burning.length - 1; i >= 0; i--) {
      const note = burning[i]
      note.age += frame.dtReal
      if (note.age < note.flySec) {
        const t = note.age / note.flySec
        const ease = t * t * (3 - 2 * t)
        note.mesh.position.lerpVectors(note.from, note.to, ease)
        note.mesh.position.y += note.arc * Math.sin(Math.PI * t)
        note.mesh.position.x += note.arc * 0.25 * Math.sin(t * 9) // 팔랑거린다
        note.mesh.quaternion.slerpQuaternions(note.fromQuat, note.toQuat, ease)
        continue
      }
      note.mesh.position.copy(note.to)
      note.mesh.quaternion.copy(note.toQuat)
      const igniteAt = note.flySec + params.burnables.note.igniteDelaySec
      if (note.age < igniteAt) continue
      if (!note.ignited) {
        note.ignited = true
        ctx.ignite('note', note.to, fuelOf('note', note.chars, params), note.variant)
      }
      const progress = (note.age - igniteAt) / burnSecOf('note', note.chars, params)
      if (progress >= 1) {
        dispose(note)
        burning.splice(i, 1)
      } else note.uniforms.uBurn.value = progress
    }
  }

  return { write, discard, heldText: () => hand?.text ?? null, heldKeep: () => hand?.keep ?? null, setEditing: (on) => (editing = on), update, burning, count: () => burning.length }
}

// 쪽지 입력창. 글을 저장소에 남기지 않고 콘솔에 찍지 않는다. 손에 든 쪽지가 있으면 그 글을 고친다
export function wireNoteDialog(params, notes, cancelDrag) {
  const dialog = document.querySelector('#note-dialog')
  const form = document.querySelector('#note-form')
  const textarea = document.querySelector('#note-text')
  const noKeep = document.querySelector('#note-nokeep')
  textarea.maxLength = params.noteMaxChars
  let fixing = false // 손에 든 쪽지를 고치는 중
  let done = false // 종이로 만들었거나 지웠다

  document.querySelector('#btn-note').addEventListener('click', () => {
    cancelDrag() // 끌던 것이 있으면 제자리로
    const held = notes.heldText()
    fixing = held !== null
    done = false
    if (fixing) textarea.value = held
    // 새 쪽지는 늘 기록하는 쪽에서 시작한다. 켠 것이 다음 쪽지로 넘어가 모르는 새 기록이 빠지지 않게
    // 다만 취소해 둔 쓰던 글이 남아 있으면 그때 고른 값을 지킨다. 남기지 않으려던 글이 기록되면 안 된다
    if (fixing) noKeep.checked = !notes.heldKeep()
    else if (textarea.value === '') noKeep.checked = false
    notes.setEditing(true)
    dialog.showModal()
  })
  // 새로 쓰던 글은 그대로 둔다. 고치던 글은 아래 close에서 버린다
  document.querySelector('#note-cancel').addEventListener('click', () => dialog.close())
  document.querySelector('#note-erase').addEventListener('click', () => {
    textarea.value = ''
    notes.discard()
    done = true
    dialog.close()
  })

  form.addEventListener('submit', (e) => {
    if (textarea.value.trim() === '') {
      e.preventDefault() // 닫지 않고, 아무것도 만들지 않는다
      return
    }
    const text = textarea.value
    textarea.value = ''
    notes.write(text, { keep: !noKeep.checked })
    done = true
  })

  // 취소, Esc, 만들기, 지우기 모두 여기를 지난다
  dialog.addEventListener('close', () => {
    if (fixing && !done) textarea.value = '' // 고친 것을 버린다. 종이는 원래 글 그대로다
    fixing = false
    notes.setEditing(false)
  })

  textarea.addEventListener('keydown', (e) => {
    if (e.isComposing) return // 한글 조합이 끝나기 전의 이벤트다
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      form.requestSubmit()
    }
  })
}
