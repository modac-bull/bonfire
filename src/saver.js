// 절전 판정. 순수 함수다. 시간은 모두 밀리초이고 같은 시계(performance.now)다

// 창이 앞에 있고 방금 조작했으면 'active', 아니면 'idle'
export function saverMode(now, lastInput, focused, p) {
  return focused && now - lastInput < p.idleAfterSec * 1000 ? 'active' : 'idle'
}

// 이번 화면 갱신에 그릴 차례인가. 쉴 때는 fpsIdle에 맞춰 건너뛴다
export function frameDue(now, lastRender, lastInput, focused, p) {
  if (saverMode(now, lastInput, focused, p) === 'active') return true
  return now - lastRender >= 1000 / p.fpsIdle - 2 // 2ms: 갱신 시각의 떨림 때문에 한 박자 더 밀리지 않게
}
