// 끌어다 놓기의 판정과 계산. 순수 함수다. 벡터는 [x, y, z], dir은 단위 벡터, 숫자는 params에 있다

// 물체를 눌렀을 때: dragSlopPx 넘게 움직이면 끌기, 그 전에 떼면 누르기다
export function createDragTracker(p) {
  let x0 = 0
  let y0 = 0
  const tracker = {
    state: 'idle', // 'idle' | 'held' | 'dragging'
    down(x, y, hit) {
      tracker.state = hit ? 'held' : 'idle'
      x0 = x
      y0 = y
    },
    move(x, y) {
      if (tracker.state === 'held' && Math.hypot(x - x0, y - y0) > p.dragSlopPx) tracker.state = 'dragging'
    },
    // 뗐다. 'tap' 누르기, 'drop' 놓기, null 아무것도 아님
    up() {
      const was = tracker.state
      tracker.state = 'idle'
      return was === 'held' ? 'tap' : was === 'dragging' ? 'drop' : null
    },
    // 창이 뒤로 갔거나 포인터를 빼앗겼다. 쥐고 있었으면 참
    cancel() {
      const was = tracker.state
      tracker.state = 'idle'
      return was !== 'idle'
    },
  }
  return tracker
}

// 포인터가 가리키는 반직선과 불기둥(가운데 세로 선분, 바닥에서 불꽃 꼭대기 + dropHeadroom까지)이
// 가장 가까워지는 거리 dist와, 그때 반직선 위의 깊이 depth
export function nearFire(origin, dir, flameHeight, p) {
  const top = flameHeight + p.dropHeadroom
  const along = origin[0] * dir[0] + origin[1] * dir[1] + origin[2] * dir[2]
  const denom = 1 - dir[1] * dir[1]
  // 두 직선이 가장 가까운 곳의 기둥 쪽 높이. 나란하면 반직선이 시작하는 높이로 둔다
  let s = denom > 1e-9 ? (origin[1] - dir[1] * along) / denom : origin[1]
  s = Math.min(top, Math.max(0, s))
  const depth = Math.max(0, s * dir[1] - along) // 기둥의 그 점에 가장 가까운 반직선 위의 점
  const dist = Math.hypot(origin[0] + dir[0] * depth, origin[1] + dir[1] * depth - s, origin[2] + dir[2] * depth)
  return { dist, depth }
}

// 화면에서 불에 겹쳐 놓았는가
export function overFire(origin, dir, flameHeight, p) {
  return nearFire(origin, dir, flameHeight, p).dist <= p.dropRadius
}

// 끄는 물체의 자리. 선 위에 두고 깊이만 정한다: 불에서 멀면 집은 깊이, 불 위면 불의 깊이
export function dragPoint(origin, dir, grabDepth, flameHeight, p) {
  const near = nearFire(origin, dir, flameHeight, p)
  const t = Math.min(1, Math.max(0, (near.dist - p.dropRadius) / (p.dropRadius * (p.dropBlend - 1))))
  const toFire = 1 - t * t * (3 - 2 * t)
  const depth = grabDepth + (near.depth - grabDepth) * toFire
  return [origin[0] + dir[0] * depth, Math.max(p.dragMinY, origin[1] + dir[1] * depth), origin[2] + dir[2] * depth]
}

// 손에 든 쪽지의 가운데. 카메라 좌표다(오른쪽 +x, 위 +y, 앞 -z). aspect는 화면의 가로/세로
export function holdPose(aspect, fovDeg, p) {
  const h = p.noteHold
  const tan = 2 * Math.tan((fovDeg * Math.PI) / 360)
  let distance = p.noteHeight / (h.height * tan)
  const widthShare = p.noteWidth / (distance * tan * aspect)
  if (widthShare > h.maxWidth) distance *= widthShare / h.maxWidth // 세로로 긴 화면: 더 멀리 둬 작게 보이게
  const visH = distance * tan
  const visW = visH * aspect
  return { x: visW * (0.5 - h.right) - p.noteWidth / 2, y: visH * (h.bottom - 0.5) + p.noteHeight / 2, z: -distance }
}
