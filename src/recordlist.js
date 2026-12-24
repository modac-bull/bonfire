// 태운 것의 목록 창. 닫혀 있는 동안에는 글을 DOM에 두지 않는다

const DATE = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeStyle: 'short' })

export function wireRecordList(ctx, cancelDrag) {
  const dialog = document.querySelector('#records-dialog')
  const list = document.querySelector('#records-list')
  const note = document.querySelector('#records-note')
  const empty = document.querySelector('#records-empty')
  const broken = document.querySelector('#records-broken')
  const opener = document.querySelector('#btn-records')
  let armed = null // 한 번 눌린 지우기 단추

  // 여는 단추는 기록이 있을 때만 보인다
  const refresh = () => (opener.hidden = ctx.records.list().length === 0)
  for (const name of ['add', 'clearAll']) {
    const run = ctx.records[name]
    ctx.records[name] = (...args) => {
      run(...args)
      refresh()
    }
  }
  addEventListener('storage', refresh) // 다른 창에서 태우거나 지웠다
  refresh()

  const disarm = () => {
    if (armed) armed.textContent = '지우기'
    armed = null
  }

  // 되돌릴 수 없어 두 번 눌러야 지운다
  function twice(button, erase) {
    button.addEventListener('click', () => {
      if (armed === button) {
        armed = null
        erase()
        render()
        return
      }
      disarm()
      armed = button
      button.textContent = '정말 지우기'
    })
  }

  function render() {
    armed = null
    const records = ctx.records.list()
    list.replaceChildren(
      ...records.map(({ id, at, text }) => {
        const li = document.createElement('li')
        const time = document.createElement('time')
        time.dateTime = new Date(at).toISOString()
        time.textContent = DATE.format(at)
        const p = document.createElement('p')
        p.textContent = text // 글자로만 넣는다. HTML로 해석하지 않는다
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = '지우기'
        twice(button, () => ctx.records.remove(id, at))
        li.append(time, p, button)
        return li
      }),
    )
    note.hidden = !ctx.records.failed()
    empty.hidden = records.length > 0
    broken.hidden = !ctx.records.hasBroken()
    broken.querySelector('button').textContent = '지우기'
  }

  twice(broken.querySelector('button'), () => ctx.records.clearBroken())
  document.querySelector('#records-close').addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close() // 창 바깥
    else if (e.target !== armed) disarm()
  })
  dialog.addEventListener('close', () => {
    list.replaceChildren()
    refresh()
  })
  opener.addEventListener('click', () => {
    cancelDrag()
    render()
    dialog.showModal()
  })
}
