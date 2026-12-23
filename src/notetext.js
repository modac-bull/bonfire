// 쪽지 글의 줄바꿈과 글씨 크기. 순수하다.
// measure(글, 글씨 크기)는 폭(px)을 돌려준다. box는 { width, height, sizes(큰 것부터), lineHeight(배수) }
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

function wrap(text, measure, width, fontSize) {
  const lines = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const { segment } of graphemes.segment(paragraph)) {
      // 글자 하나가 폭보다 넓어도 그 글자는 한 줄에 둔다
      if (line !== '' && measure(line + segment, fontSize) > width) {
        lines.push(line)
        line = segment
      } else {
        line += segment
      }
    }
    lines.push(line)
  }
  return lines
}

export function layoutNote(text, measure, box) {
  const body = text.trim()
  let fit
  for (const fontSize of box.sizes) {
    const lineHeight = fontSize * box.lineHeight
    const lines = body === '' ? [] : wrap(body, measure, box.width, fontSize)
    fit = { fontSize, lineHeight, lines }
    if (lines.length * lineHeight <= box.height) return fit
  }
  // 어느 크기에도 담기지 않으면 가장 작은 크기로, 담기는 줄까지만 남긴다
  fit.lines = fit.lines.slice(0, Math.floor(box.height / fit.lineHeight))
  return fit
}

// 쪽지 캔버스(512×640, 여백 48)의 글 상자
export const NOTE_BOX = { width: 416, height: 544, sizes: [56, 48, 40, 34, 28, 24, 20, 16, 14, 12], lineHeight: 1.45 }
