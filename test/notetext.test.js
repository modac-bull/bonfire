import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutNote, NOTE_BOX } from '../src/notetext.js'

const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const count = (s) => [...seg.segment(s)].length
const measure = (s, size) => count(s) * size
const box = { width: 400, height: 500, sizes: [50, 40, 20], lineHeight: 1.45 }

test('짧은 글은 가장 큰 글씨로 한 줄에 담긴다', () => {
  const r = layoutNote('안녕', measure, box)
  assert.equal(r.fontSize, 50)
  assert.equal(r.lineHeight, 72.5)
  assert.deepEqual(r.lines, ['안녕'])
})

test('긴 글은 글자 단위로 줄을 바꾼다', () => {
  const r = layoutNote('가'.repeat(20), measure, box)
  assert.equal(r.fontSize, 50)
  assert.deepEqual(r.lines.map(count), [8, 8, 4])
})

test('한 장에 담기지 않으면 글씨를 줄인다', () => {
  const r = layoutNote('가'.repeat(100), measure, box)
  assert.equal(r.fontSize, 20)
  assert.equal(r.lines.length, 5)
})

test('공백 없는 300자도 한 장에 담긴다', () => {
  const r = layoutNote('a'.repeat(300), measure, box)
  assert.equal(r.fontSize, 20)
  assert.equal(r.lines.length, 15)
  assert.equal(r.lines.join('').length, 300)
})

test('줄바꿈이 아주 많으면 가장 작은 글씨에서 넘치는 줄을 버린다', () => {
  const r = layoutNote(Array(300).fill('가').join('\n'), measure, box)
  assert.equal(r.fontSize, 20)
  assert.equal(r.lines.length, 17) // floor(500 / 29)
})

test('앞뒤 공백은 버리고 가운데 빈 줄은 살린다', () => {
  assert.deepEqual(layoutNote('  \n\n 안녕 \n\n', measure, box).lines, ['안녕'])
  assert.deepEqual(layoutNote('가\n\n나', measure, box).lines, ['가', '', '나'])
})

test('공백뿐인 글은 줄이 없다', () => {
  assert.deepEqual(layoutNote(' \n\t ', measure, box).lines, [])
})

test('이모지는 한 글자로 센다', () => {
  const r = layoutNote('👨‍👩‍👧'.repeat(9), measure, box)
  assert.deepEqual(r.lines.map(count), [8, 1])
})

test('실제 종이 크기에서 스무 자짜리 열 줄을 빈 줄로 띄워 써도 마지막 줄이 남는다', () => {
  const text = Array(10).fill('가'.repeat(20)).join('\n\n')
  const r = layoutNote(text, measure, NOTE_BOX)
  assert.equal(r.lines.length, 19)
  assert.equal(r.lines.at(-1), '가'.repeat(20))
})
