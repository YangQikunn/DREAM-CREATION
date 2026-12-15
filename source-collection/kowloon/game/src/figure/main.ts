import './style.css'
import * as T from 'three'
import { languagePicker, pickLanguage } from '../i18n'
import { cast, motions, duration, type Motion } from './actor'
import { stage, textures, type Room } from './stage'

const labels = {
  stand: ['站立', 'Stand', '站立', '立つ', '서기'],
  walk: ['走路', 'Walk', '走路', '歩く', '걷기'],
  sit: ['坐下', 'Sit', '坐下', '座る', '앉기'],
  turn: ['回頭', 'Turn', '回头', '振り返る', '뒤돌기'],
  serve: ['遞飯', 'Serve', '递饭', '渡す', '건네기'],
  eat: ['食飯', 'Eat', '吃饭', '食べる', '먹기'],
  dinner: ['飯廳', 'Dining room', '饭厅', '食卓', '식탁'],
  studio: ['試身間', 'Fitting room', '试衣间', '試着室', '탈의실'],
  line: ['體型比較', 'Lineup', '体型比较', '体型比較', '체형 비교'],
  play: ['播放', 'Play', '播放', '再生', '재생'],
  pause: ['暫停', 'Pause', '暂停', '停止', '일시 정지'],
  previous: ['上一位', 'Previous figure', '上一位', '前の人形', '이전 인형'],
  next: ['下一位', 'Next figure', '下一位', '次の人形', '다음 인형'],
  opacity: ['不透明度', 'Opacity', '不透明度', '不透明度', '불투명도'],
  orbit: ['自動環繞', 'Auto orbit', '自动环绕', '自動回転', '자동 회전'],
  reset: ['重設視角', 'Reset camera', '重置视角', '視点を戻す', '시점 초기화'],
  full: ['全螢幕', 'Full screen', '全屏', '全画面', '전체 화면'],
  hide: ['隱藏介面', 'Hide controls', '隐藏界面', '表示を隠す', '메뉴 숨기기'],
  show: ['顯示介面', 'Show controls', '显示界面', '表示する', '메뉴 표시'],
  language: ['語言', 'Language', '语言', '言語', '언어'],
  seek: ['演出進度', 'Animation time', '动作进度', '再生位置', '재생 위치'],
  hint: [
    '拖曳轉動 · 滾輪或雙指縮放',
    'Drag to rotate · Scroll or pinch to zoom',
    '拖动旋转 · 滚轮或双指缩放',
    'ドラッグで回転 · スクロールでズーム',
    '드래그 회전 · 스크롤 확대',
  ],
  error: [
    '無法載入場景，請確認 WebGL 2 可用後重新整理。',
    'Could not load the room. Check WebGL 2 and reload.',
    '场景无法加载，请检查 WebGL 2 并刷新。',
    'WebGL 2 を確認して再読み込みしてください。',
    'WebGL 2 확인 후 새로 고침하세요.',
  ],
} as const
const names = [
  ['成年男子', 'Man', '成年男子', '男性', '남성'],
  ['成年女子', 'Woman', '成年女子', '女性', '여성'],
  ['婆婆', 'Granny', '婆婆', 'お婆さん', '할머니'],
  ['阿明', 'Ah Ming', '阿明', 'アミン', '아밍'],
] as const
const icons = {
  play: 'M7 4L20 12 7 20Z',
  pause: 'M8 5V19M16 5V19',
  previous: 'M15 5L8 12 15 19',
  next: 'M9 5L16 12 9 19',
  orbit: 'M6 8C-3 11 2 17 12 17S25 11 18 8M4 4L7 8 3 11M10 10V6A2 2 0 0 1 14 6V10M12 14V20',
  reset: 'M4 11A8 8 0 1 1 6 18M4 4V11H11',
  full: 'M9 4H4V9M15 4H20V9M4 15V20H9M20 15V20H15',
  hide: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 0 9 12A3 3 0 1 0 15 12M3 3L21 21',
  show: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 0 9 12A3 3 0 1 0 15 12',
  stand: 'M12 2a2 2 0 1 0 .01 4a2 2 0 1 0 -.01 -4M6 14L8 8H16L18 14M10 9V15L9 22M14 9V15L15 22M10 14H14',
  walk: 'M14 2a2 2 0 1 0 .01 4a2 2 0 1 0 -.01 -4M5 12L8 8 13 8 16 12 20 12M13 8L10 14 15 17 16 22M10 14L8 19 4 21',
  sit: 'M8 2a2 2 0 1 0 .01 4a2 2 0 1 0 -.01 -4M8 8V14H16L18 21M8 8L12 11H16M3 10V17H12M5 18V22',
  turn: 'M13 3a2 2 0 1 0 .01 4a2 2 0 1 0 -.01 -4M9 18L9 10 14 9 16 19M4 12Q-1 21 12 21T20 13M17 13H21V9',
  serve: 'M7 3a2 2 0 1 0 .01 4a2 2 0 1 0 -.01 -4M4 21L8 9 11 15 19 14M14 9H22Q18 17 14 9ZM6 16L11 21',
  eat: 'M9 3a2 2 0 1 0 .01 4a2 2 0 1 0 -.01 -4M5 21L7 10 12 16 16 10M12 7L20 5M12 8L20 9M11 18H21Q16 25 11 18Z',
}
const el = (id: string) => document.getElementById(id)!
const screen = el('screen') as HTMLCanvasElement
const range = (id: string) => el(id) as HTMLInputElement
const params = new URLSearchParams(location.search)
const rooms: Room[] = ['dinner', 'studio', 'line']
let room = rooms.find(k => k === params.get('room')) ?? 'dinner'
let motion = motions.find(k => k === params.get('motion')) ?? (room === 'dinner' ? 'eat' : 'stand')
let id = cast.findIndex((_, i) => i === Number(params.get('actor')))
if (id < 0) id = motion === 'serve' ? 2 : 0
let yaw = 0,
  tilt = 0,
  zoom = 1,
  u = 0.185,
  spin = false,
  clean = false
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
function icon(node: HTMLElement, key: keyof typeof icons) {
  node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[key] + '"/></svg>'
}
function label(node: HTMLElement, key: keyof typeof labels) {
  node.title = pickLanguage(labels[key])
  node.setAttribute('aria-label', node.title)
}
function reset() {
  yaw = tilt = 0
  zoom = 1
  spin = false
}
function choose(action: Motion) {
  motion = action
  u = 0
  reset()
  update()
}
function button(parent: string, key: string, onClick: () => void) {
  const b = document.createElement('button')
  b.id = key
  b.onclick = onClick
  el(parent).append(b)
}
for (const k of rooms)
  button('rooms', k, () => {
    room = k
    reset()
    update()
  })
for (const k of motions) button('actions', k, () => choose(k))
const seconds = () => duration[motion] / (room === 'line' ? 1 : cast[id].tempo)
function fill(input: HTMLInputElement) {
  input.style.setProperty(
    '--fill',
    (100 * (input.valueAsNumber - Number(input.min))) / (Number(input.max) - Number(input.min)) + '%',
  )
}
function tick() {
  range('timeline').value = String(u * 1000)
  fill(range('timeline'))
  el('clock').textContent = (seconds() * u).toFixed(1) + 's'
}
function update() {
  for (const k of rooms) {
    el(k).textContent = pickLanguage(labels[k])
    el(k).setAttribute('aria-pressed', String(room === k))
  }
  for (const k of motions) {
    icon(el(k), k)
    el(k).append(pickLanguage(labels[k]))
    el(k).setAttribute('aria-pressed', String(motion === k))
  }
  for (const k of ['previous', 'next', 'orbit', 'reset', 'full', 'hide', 'play'] as const) {
    const key = k === 'play' && playing ? 'pause' : k === 'hide' && clean ? 'show' : k
    icon(el(k), key)
    label(el(k), key)
  }
  document.body.classList.toggle('clean', clean)
  el('orbit').setAttribute('aria-pressed', String(spin))
  el('count').textContent = room === 'line' ? '01 — 04' : '0' + (id + 1) + ' / 04'
  el('name').textContent = room === 'line' ? pickLanguage(labels.line) : pickLanguage(names[id])
  el('height').textContent = (room === 'line' ? '173 · 161 · 150 · 125' : cast[id].height) + ' cm'
  document.querySelector<HTMLElement>('.people')!.hidden = room === 'line'
  el('opacity').textContent = pickLanguage(labels.opacity)
  el('hint').textContent = pickLanguage(labels.hint)
  el('length').textContent = seconds().toFixed(1) + 's'
  label(document.querySelector('select')!, 'language')
  label(el('timeline'), 'seek')
  label(screen, 'hint')
  tick()
}
languagePicker(update)
el('previous').onclick = () => {
  id = (id + 3) % 4
  update()
}
el('next').onclick = () => {
  id = (id + 1) % 4
  update()
}
el('play').onclick = () => {
  playing = !playing
  update()
}
el('hide').onclick = () => {
  clean = !clean
  update()
}
el('orbit').onclick = () => {
  spin = !spin
  update()
}
el('reset').onclick = () => {
  reset()
  update()
}
el('full').hidden = !document.fullscreenEnabled
el('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
el('timeline').oninput = () => {
  playing = false
  u = range('timeline').valueAsNumber / 1000
  update()
}
function opacity() {
  fill(range('alpha'))
  el('percent').textContent = range('alpha').value + '%'
}
el('alpha').oninput = opacity
opacity()
const limit = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const rotate = (delta: number) => {
  if (spin) {
    spin = false
    update()
  }
  yaw = room === 'dinner' ? limit(yaw + delta, -1.23, 1.23) : yaw + delta
}
const magnify = (delta: number) => (zoom = limit(zoom * delta, 0.4, 1.29))
const pointers = new Map<number, T.Vector2>()
screen.onpointerdown = e => {
  screen.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
}
screen.onlostpointercapture = e => pointers.delete(e.pointerId)
screen.onpointermove = e => {
  const prev = pointers.get(e.pointerId)
  if (!prev) return
  const p = new T.Vector2(e.clientX, e.clientY)
  const other = [...pointers.values()].find(q => q !== prev)
  if (other) magnify(prev.distanceTo(other) / Math.max(1, p.distanceTo(other)))
  else {
    rotate((p.x - prev.x) * 0.009 * (room === 'dinner' ? -1 : 1))
    tilt = limit(tilt + (p.y - prev.y) * 0.003, -0.67, 0.87)
  }
  prev.copy(p)
}
screen.onwheel = e => {
  e.preventDefault()
  magnify(Math.exp(e.deltaY * 0.001))
}
screen.ondblclick = () => el('reset').click()
window.onkeydown = e => {
  if (
    e.target instanceof HTMLSelectElement ||
    e.target instanceof HTMLInputElement ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey
  )
    return
  if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    el('play').click()
  }
  if (e.code === 'KeyH' || (clean && e.code === 'Escape')) el('hide').click()
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') rotate(e.code === 'ArrowLeft' ? -0.19 : 0.19)
  if (e.code === 'KeyR') el('reset').click()
}
async function start() {
  const gl = new T.WebGLRenderer({ canvas: screen, antialias: true })
  gl.shadowMap.enabled = true
  gl.shadowMap.type = T.PCFShadowMap
  function resize() {
    gl.setPixelRatio(Math.min(devicePixelRatio, 1.75, Math.sqrt(2800000 / (innerHeight * innerWidth))))
    gl.setSize(innerWidth, innerHeight, false)
  }
  resize()
  window.addEventListener('resize', resize)
  const render = stage(await textures())
  let last = performance.now(),
    direction = 1,
    previous = ''
  function frame(now: number) {
    const dt = limit((now - last) * 0.001, 0, 0.1)
    last = now
    if (playing) {
      u = (u + dt / seconds()) % 1
      tick()
    }
    if (spin) {
      yaw += dt * 0.4 * direction
      if (room === 'dinner' && Math.abs(yaw) >= 1.22) direction = yaw > 0 ? -1 : 1
    }
    const state = [
      room,
      id,
      motion,
      u,
      range('alpha').value,
      yaw,
      tilt,
      zoom,
      screen.width,
      screen.height,
    ].join('/')
    if (state === previous) return
    previous = state
    render(gl, room, id, motion, u, range('alpha').valueAsNumber / 100, yaw, tilt, zoom)
  }
  frame(last)
  el('status').hidden = true
  gl.setAnimationLoop(frame)
}
start().catch(error => {
  console.error(error)
  el('status').textContent = pickLanguage(labels.error)
})
