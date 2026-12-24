import { Color, CylinderGeometry, Mesh, Quaternion, Vector3 } from 'three'
import { fuelOf } from './burn.js'
import { burnLook, describeLog } from './logshape.js'
import { burnDown, fillUp, fuelLeft, twigShares } from './pile.js'
import { mulberry32 } from './rand.js'

const UP = new Vector3(0, 1, 0)
const SPIN = new Vector3(1, 0, 0.3).normalize()
const TWIG_SMOKE = new Vector3(0, 0.15, 0)

// 씨앗이 정한 모양대로 원기둥의 꼭짓점을 옮긴다. 밑동이 아래(y 작은 쪽)다
export function buildGeometry(d) {
  const rings = 6
  const geometry = new CylinderGeometry(1, 1, 1, 10, rings)
  const rand = mulberry32(Math.floor(d.wobble * 4294967296))
  const lump = Array.from({ length: rings + 1 }, () => 1 + (rand() * 2 - 1) * d.wobbleAmount)
  const position = geometry.attributes.position
  for (let i = 0; i < position.count; i++) {
    const t = position.getY(i) + 0.5 // 0 밑동, 1 윗동
    const r = d.radius * (1 + (d.taper - 1) * t) * lump[Math.round(t * rings)]
    position.setXYZ(i, position.getX(i) * r + d.bend * Math.sin(Math.PI * t), (t - 0.5) * d.length, position.getZ(i) * r)
  }
  geometry.computeVertexNormals()
  return geometry
}

// 장작 더미. 날아와 얹히고, 화력을 따라 가늘어지고 내려앉고 사라진다
export function createLogs(ctx) {
  const { scene, camera, params, fire } = ctx
  const list = [] // 더미. src/pile.js의 항목에 화면용 view를 붙인 것
  const flying = []
  const bark = new Color()
  const charred = new Color()
  const a = new Vector3()
  const b = new Vector3()
  let seq = 0
  let held = null // 손에 든 장작 { view, target }

  function createView(seed, kind) {
    const d = describeLog(seed, kind, params)
    const material = ctx.world.emberMaterial.clone()
    material.map = ctx.world.barkTexture
    const mesh = new Mesh(buildGeometry(d), material)
    const base = new Vector3(...d.stand.base)
    const tip = new Vector3(...d.stand.tip)
    const lieBase = new Vector3(...d.lie.base)
    const lieTip = new Vector3(...d.lie.tip)
    mesh.receiveShadow = true // 불빛이 더미 안에 있어, 장작이 드리우면 바닥 절반이 검게 덮인다
    scene.add(mesh)
    return {
      d,
      mesh,
      material,
      base,
      half: tip.clone().sub(base).multiplyScalar(0.5), // 밑동에서 가운데까지
      standQuat: new Quaternion().setFromUnitVectors(UP, tip.clone().sub(base).normalize()),
      lieMid: lieBase.clone().lerp(lieTip, 0.5),
      lieQuat: new Quaternion().setFromUnitVectors(UP, lieTip.clone().sub(lieBase).normalize()),
      bShown: 0,
      drop: 0, // 위에서 내려오는 중이면 남은 시간(초)
    }
  }

  const burnt = (log) => (log.full > 0 ? 1 - log.left / log.full : 1)

  function place(view) {
    const look = burnLook(view.bShown, params)
    // 밑동이 바닥에서 뜨지 않게, 짧아질 때 밑동 쪽으로 줄어든다
    a.copy(view.base).addScaledVector(view.half, look.long)
    view.mesh.position.lerpVectors(a, view.lieMid, look.slump)
    if (view.drop > 0) view.mesh.position.y += params.twigDropHeight * (view.drop / params.twigDropSec) ** 2
    view.mesh.quaternion.slerpQuaternions(view.standQuat, view.lieQuat, look.slump)
    view.mesh.scale.set(look.thick * look.scale, look.long * look.scale, look.thick * look.scale)
    bark.set(params.log.bark).multiplyScalar(view.d.tint)
    view.material.color.copy(bark).lerp(charred.set(params.log.charred), look.char)
    view.material.emissiveIntensity = ctx.world.emberMaterial.emissiveIntensity * look.glow
  }

  function discard(view) {
    scene.remove(view.mesh)
    view.mesh.geometry.dispose()
    view.material.dispose()
  }

  // 더미에 넣는다. settled면 지금 탄 정도 그대로 바로 놓인다
  function add(entry, view, settled) {
    entry.view = view ?? createView(entry.seed, entry.kind)
    if (settled) entry.view.bShown = burnt(entry)
    list.push(entry)
    place(entry.view)
    return entry
  }

  // 아직 더미에 얹히지 않은 새 장작
  function fresh(position, quaternion) {
    const view = createView(seq++, 'log')
    view.mesh.position.copy(position)
    view.mesh.quaternion.copy(quaternion)
    bark.set(params.log.bark).multiplyScalar(view.d.tint)
    view.material.color.copy(bark)
    view.material.emissiveIntensity = 0
    return view
  }

  // 지금 자리에서 to까지 sec초에 날아간다. landing이면 제 선 자세로 더미에 얹히고, 아니면 사라진다
  function fly(view, to, sec, arc, landing) {
    const stand = view.base.clone().add(view.half)
    flying.push({
      view,
      from: view.mesh.position.clone(),
      to: landing ? stand : to.clone(),
      fromQuat: view.mesh.quaternion.clone(),
      toQuat: landing ? view.standQuat : view.mesh.quaternion.clone(),
      age: 0,
      sec,
      arc,
      landing,
    })
  }

  // '장작 넣기' 버튼: 카메라 쪽에서 날아온다
  function throwLog() {
    const from = camera.position.clone().multiplyScalar(0.5).add(new Vector3(0, 0.9, 0))
    fly(fresh(from, new Quaternion().setFromAxisAngle(SPIN, Math.random() * 6.28)), null, params.logFlySec, 0.5, true)
  }

  // 장작더미에서 하나를 집는다. point는 누른 자리다. 한 번에 하나만 든다
  function pickUp(point) {
    held?.hand.cancel()
    const view = fresh(point, ctx.woodpile.lieQuat)
    const home = point.clone()
    const hand = {
      moveTo: (target) => held.target.copy(target),
      // 불 위에 놓으면 얹히고, 아니면 집은 자리로 돌아가 사라진다
      drop(over) {
        held = null
        if (!over) return fly(view, home, params.returnSec, 0, false)
        const [fast, slow] = params.dropFlySec
        const reach = view.mesh.position.distanceTo(a.copy(view.base).add(view.half))
        fly(view, null, Math.min(slow, Math.max(fast, reach * 0.4)), 0.05, true)
      },
      // 끌지 않고 눌렀다: 더미에서 불로 날아간다
      tap() {
        held = null
        fly(view, null, params.logFlySec, 0.5, true)
      },
      cancel: () => hand.drop(false),
    }
    held = { view, target: point.clone(), hand }
    return hand
  }
  ctx.pickables.push({ meshes: () => ctx.woodpile.meshes, grab: pickUp })

  function land(flight) {
    const share = Math.max(ctx.ignite('log', flight.to, fuelOf('log', 0, params)), params.logFuelMin)
    add({ seed: flight.view.d.seed, kind: 'log', full: share, left: share }, flight.view, false)
    ctx.sparks.burst(params.landSparks, flight.to, params.landSparkSpeed)
  }

  // 되살리기: 모자란 만큼 잔가지 셋을 얹는다
  function addTwigs() {
    // 짧게 누르기를 되풀이해도 잔가지가 끝없이 쌓이지 않는다
    if (list.filter((log) => log.kind === 'twig' && log.left > 0).length >= params.twigMax) return
    const shares = twigShares(list, params)
    for (const share of shares) {
      const entry = add({ seed: seq++, kind: 'twig', full: share, left: share }, null, false)
      entry.view.drop = params.twigDropSec
    }
    if (shares.length) ctx.ignite('twig', TWIG_SMOKE, 0) // 연료는 되살리기가 올린다
  }

  // 조절 패널이 화력을 바꿨을 때와 처음 열 때: 넘치면 덜고 모자라면 채운다
  function match() {
    const x = fuelLeft(fire, params)
    burnDown(list, x, params)
    const before = list.length
    const fresh = []
    seq = fillUp(fresh, x - list.reduce((sum, log) => sum + log.left, 0), params, seq)
    for (const entry of fresh) add(entry, null, true)
    return list.length - before
  }

  // 저장에서 읽은 더미를 지금 화력에 맞춰 덜어 낸 모습으로 바로 놓는다. 채우지는 않는다
  function load(entries) {
    const kept = entries.map(({ seed, kind, full, left }) => ({ seed, kind, full, left }))
    burnDown(kept, fuelLeft(fire, params), params)
    for (const entry of kept) if (entry.left > 0) add(entry, null, true)
    seq = entries.length ? Math.max(...entries.map((entry) => entry.seed)) + 1 : Date.now() % 100000
  }

  function update(frame) {
    if (!frame.blowing) burnDown(list, fuelLeft(fire, params), params)

    for (let i = flying.length - 1; i >= 0; i--) {
      const flight = flying[i]
      flight.age += frame.dtReal
      const t = flight.age / flight.sec
      if (t < 1) {
        const mesh = flight.view.mesh
        mesh.position.lerpVectors(flight.from, flight.to, t)
        mesh.position.y += flight.arc * Math.sin(Math.PI * t)
        mesh.quaternion.slerpQuaternions(flight.fromQuat, flight.toQuat, t)
        continue
      }
      flying.splice(i, 1)
      if (flight.landing) land(flight)
      else discard(flight.view)
    }
    if (held) held.view.mesh.position.lerp(held.target, 1 - Math.exp(-frame.dtReal / params.dragFollowSec))

    const ease = 1 - Math.exp(-frame.dtReal / params.logSmoothSec)
    for (let i = list.length - 1; i >= 0; i--) {
      const log = list[i]
      const view = log.view
      view.bShown += (burnt(log) - view.bShown) * ease
      view.drop = Math.max(0, view.drop - frame.dtReal)
      if (log.left === 0 && view.bShown > 0.995) {
        discard(view)
        list.splice(i, 1)
        continue
      }
      place(view)
    }
  }

  return { throwLog, pickUp, addTwigs, match, load, update, list, count: () => list.length + flying.length + (held ? 1 : 0) }
}
