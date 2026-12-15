import { Life } from './life'
import { Turn } from './turn'
import './style.css'
import { isTailorItem } from './tailor'
import { isItem } from './flat'
import { Residents } from './residents'
import { landingPose } from './landing-render'
import { takes } from './takes'
import { languagePicker, t, pickLanguage, type Message } from './i18n'
import { Episode, clips } from './episode'
import { AlleyRenderer } from './renderer'
import { Soundscape } from './audio'
import { Walker, type Settings } from './walk'

type State = 'loading' | 'title' | 'playing' | 'pause' | 'error'
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const body = document.body,
  canvas = $<HTMLCanvasElement>('world')
const coarse = matchMedia('(any-pointer: coarse)').matches
const at204 = ['204', 'bridge'].includes(new URLSearchParams(location.search).get('start') ?? '')
const atDinner = new URLSearchParams(location.search).get('start') === 'dinner'
const atDoor = new URLSearchParams(location.search).get('start') === 'door'
const at207 = new URLSearchParams(location.search).get('start') === '207'
let photo = 0
let nextHint = 0,
  sawEnding = false
let lastCue: Message | undefined
const stairs = new URLSearchParams(location.search).get('start') === 'stairs'
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const review = import.meta.env.DEV && new URLSearchParams(location.search).has('inspect')
const prefs: Settings = {
  vol: 72,
  sens: 100,
  fov: 68,
  exp: 100,
  detail: coarse ? 0.8 : 1,
  sway: !reduce,
  steady: reduce,
  mute: false,
  subtitles: true,
}
const key = 'kowloon-alley-options-v1'
const witnessKey = 'kowloon-204-window'
let sawWindow = false
try {
  sawWindow = localStorage.getItem(witnessKey) === '1'
} catch {
  /* Session only. */
}
try {
  const saved = JSON.parse(localStorage.getItem(key) || '{}')
  for (const k of Object.keys(prefs) as (keyof Settings)[]) {
    if (typeof saved[k] === typeof prefs[k]) Object.assign(prefs, { [k]: saved[k] })
  }
} catch {
  /* Private browsers can disable storage. */
}
const sound = new Soundscape()
let view: AlleyRenderer, walk: Walker, episode: Episode, homes: Residents
let state: State = 'loading',
  sub = '',
  time = 2,
  previous = 0
let flyAt = 18,
  entered = false,
  guestAt = -100,
  cooldown = 0,
  helpUntil = 0
let reading = false
let helpID: Message = 'help'
let lastPrompt: Message | undefined
let spoken: string | undefined
let relayAt = -100,
  waitingForReturn = false
let locked = false,
  dragging = false,
  mouseDist = 0
let mx = 0,
  my = 0,
  panX = 0,
  panY = 0
let life: Life
const turn = new Turn($('hud'))
const promptText = $('prompt').querySelector('span')!
const stick = $('stick').querySelector('i')!
const inputEvents = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ControlLeft',
  'ControlRight',
  'KeyC',
  'ShiftLeft',
  'ShiftRight',
  'KeyF',
  'KeyE',
])

function change(s: State) {
  state = s
  body.dataset.state = s
  $('front').inert = s === 'playing' || s === 'loading' || s === 'error' || !!sub
  $('tools').inert = s === 'playing' || s === 'loading' || !!sub
}
function help(msg: Message, seconds = 3.15, inspecting = false) {
  reading = inspecting
  helpID = msg
  $('help').textContent = t(msg)
  helpUntil = time + seconds
  $('help').classList.add('show')
}
function syncLabels() {
  const muted = prefs.mute || prefs.vol === 0
  $('mute').classList.toggle('active', muted)
  for (const [id, key] of [
    ['full', document.fullscreenElement ? 'small' : 'full'],
    ['mute', muted ? 'unmute' : 'mute'],
  ] as const) {
    $(id).title = t(key)
    $(id).setAttribute('aria-label', t(key))
  }
  $('go').querySelector('span')!.textContent = t(
    state === 'pause'
      ? 'resume'
      : atDinner
        ? 'enterDinner'
        : atDoor
          ? 'enterDoor'
          : at204
            ? 'enter204'
            : 'start',
  )
  $('help').textContent = t(helpID)
  lastPrompt = undefined
  spoken = undefined
}
function prefsChanged() {
  try {
    localStorage.setItem(key, JSON.stringify(prefs))
  } catch {}
  syncLabels()
  view.reducedFlicker = prefs.steady
  sound.setVolume(prefs.vol / 100, prefs.mute)
  if (view.quality !== prefs.detail) {
    view.quality = prefs.detail
    view.resize()
  }
}
function bindSettings() {
  for (const id of ['vol', 'sens', 'exp', 'fov'] as const) {
    const input = $<HTMLInputElement>(id)
    input.value = String(prefs[id])
    const set = () => {
      prefs[id] = input.valueAsNumber
      $(id + 'Text').textContent = input.value + (id === 'fov' ? '°' : '%')
    }
    set()
    input.oninput = () => {
      set()
      if (id === 'vol') prefs.mute = false
      prefsChanged()
    }
  }
  for (const id of ['sway', 'steady', 'subtitles'] as const) {
    const input = $<HTMLInputElement>(id)
    input.checked = prefs[id]
    input.onchange = () => {
      prefs[id] = input.checked
      prefsChanged()
    }
  }
  const quality = $<HTMLSelectElement>('detail')
  quality.value = String(prefs.detail)
  if (!quality.value) quality.value = '1'
  prefs.detail = Number(quality.value)
  quality.onchange = () => {
    prefs.detail = Number(quality.value)
    prefsChanged()
  }
  $('mute').onclick = () => {
    if (!prefs.vol) {
      const slider = $<HTMLInputElement>('vol')
      slider.value = '72'
      slider.dispatchEvent(new Event('input'))
    } else prefs.mute = !prefs.mute
    prefsChanged()
  }
  prefsChanged()
}
function panel(name = '') {
  const source = sub
  sub = name
  body.classList.toggle('sub', !!name)
  $('panel').hidden = !name
  $('front').inert = !!name
  $('tools').inert = !!name
  for (const p of ['instructions', 'settings']) $(p).hidden = p !== name
  if (name) {
    $('panel').scrollTop = 0
    $('close').focus({ preventScroll: true })
  } else if (source) $(source === 'instructions' ? 'guide' : 'options').focus({ preventScroll: true })
}
function pause() {
  if (state !== 'playing') return
  change('pause')
  syncLabels()
  sound.pause()
  walk.stop()
  dragging = false
  stick.style.translate = ''
  if (document.pointerLockElement) document.exitPointerLock()
}
function title() {
  life.reset()
  turn.reset()
  change('title')
  syncLabels()
  episode = new Episode(view.market.pose, sound, sawWindow)
  view.landing.pose = landingPose()
  homes = new Residents(view.landing.pose, sound)
  $('speech').classList.remove('show')
  $('help').classList.remove('show', 'reading')
  helpUntil = 0
  reading = false
  photo = 0
  nextHint = 0
  sawEnding = false
  lastCue = undefined
  body.classList.remove('finale')
  $('keepsake').hidden = true
  $('keepsake').classList.remove('turned')
  sound.reset()
  walk.reset()
  time = 2
  flyAt = 18
  entered = false
  guestAt = -100
  cooldown = 0
  view.visitor = -10
  view.fly = 10
  view.channel = 1
  view.cut = 0
  waitingForReturn = false
  relayAt = -100
  $('prompt').classList.remove('show')
}
function lockFallback() {
  if (state === 'playing' && !locked) help('drag', 5.9)
}
function enter(door = atDoor, dinner = atDinner) {
  const fresh = state === 'title'
  if (!fresh && state !== 'pause') return
  if (fresh) {
    view.eye.position.set(0.026, stairs ? 3.52 : 1.542, stairs ? -32.56 : 0.247)
    Object.assign(view.landing.pose, landingPose())
    walk.reset(stairs)
    if (stairs) entered = true
    walk.bridge = view.landing.pose.bridge
    $('duckTouch').setAttribute('aria-pressed', 'false')
    walk.meal = view.landing.pose.meal
    if (dinner) {
      entered = true
      walk.startDinner()
      homes.start204(time)
      homes.crossing.startDoor(time)
      Object.assign(walk.bridge, { next: true, closed: true, supper: true, stop: 43.6 })
      Object.assign(view.landing.pose.sewing, {
        closed: 1,
        leaf: 1,
        ink: 1,
        markY: 1.665,
        ready: true,
        nail: 1.42,
      })
    } else if (door) {
      entered = true
      walk.startDoor()
      homes.start204(time)
      homes.crossing.startDoor(time)
    } else if (at204) {
      entered = true
      walk.start204()
      homes.start204(time)
    } else if (at207) {
      entered = true
      walk.start207()
      homes.start207(time)
    }
    flyAt = time + 1e5
  }
  change('playing')
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  if (!view.landing.pose.bridge.done) sound.resume()
  if (fresh && !dinner)
    help(door ? 'doorHint' : at204 ? 'goBack' : at207 ? 'faceBack' : coarse ? 'touch' : 'help', 5.75)
  if (!coarse) {
    if (canvas.requestPointerLock) {
      try {
        const request = canvas.requestPointerLock()
        request?.catch(lockFallback)
      } catch {
        lockFallback()
      }
    } else lockFallback()
  }
}
function promptFor(id: NonNullable<ReturnType<Walker['target']>>['id']) {
  if (id === 'redMarks' || id === 'farDoor') return homes.crossing.prompt(id)
  if (isTailorItem(id)) return homes.tailor.prompt(id)
  if (isItem(id)) return homes.flat.prompt(id)
  if (id === 'landing' && homes.opening) return
  if (homes.answered && !homes.flat.open && view.eye.position.z < -33.5) return
  if (id === 'fan' && !view.landing.pose.fanOn) return 'fanStart'
  if (id === 'lastDoor' && homes.answered) return
  return episode.prompt(id, view.eye.position.z)
}
function inspectPhoto(side: number) {
  photo = side
  const photoUI = $('keepsake')
  photoUI.hidden = !side
  photoUI.classList.toggle('turned', side === 2)
  walk.stop()
  helpUntil = 0
  cooldown = time + 0.267
  if (!side) homes.flat.readPhoto(time)
}
function act() {
  if (turn.active || state !== 'playing' || cooldown > time) return
  if (view.landing.pose.bridge.done) {
    if (document.pointerLockElement) document.exitPointerLock()
    title()
    return
  }
  if (photo) {
    inspectPhoto(photo === 1 ? 2 : 0)
    return
  }
  if (walk.bridge.supper) {
    homes.dinner.act(time)
    cooldown = time + 0.23
    return
  }
  if (life.act(time)) {
    cooldown = time + 0.3
    return
  }
  const spot = walk.target()
  if (!spot || !promptFor(spot.id)) return
  const id = spot.id
  if (reading) helpUntil = 0
  cooldown = time + 0.138
  if (id === 'redMarks' || id === 'farDoor') {
    const msg = homes.crossing.act(id, time)
    helpUntil = 0
    if (msg) help(msg, 2.75, true)
    cooldown = time + 0.84
    return
  }
  if (isTailorItem(id)) {
    const msg = homes.tailor.act(id, time)
    helpUntil = 0
    if (msg) help(msg, id === 'peekGap' ? 2.85 : 3.73, true)
    cooldown = time + 0.42
    return
  }
  if (isItem(id)) {
    if (id === 'portrait') {
      inspectPhoto(1)
      return
    }
    const clue = homes.flat.act(id, time)
    if (clue) help(clue, 3.74, true)
    cooldown = time + 0.49
    return
  }
  const depth = -view.eye.position.z
  if (id === 'tv' || id === 'upTv') {
    view.channel = sound.tune(id === 'upTv')
    episode.retune(time)
  }
  if (id === 'pipe' || id === 'tv' || id === 'upTv' || id === 'cord' || id === 'bell' || id === 'fan')
    homes.touch(id, time, depth, view.channel)
  if (id === 'pipe') {
    if (depth < 30) sound.knockPipe(time)
  } else if (id === 'directory' || id === 'memo') {
    help(id === 'directory' ? 'directoryText' : 'memoText', 4.64, true)
    cooldown = time + 0.577
  } else if (id === 'bell' || id === 'fan' || id === 'upTv' || id === 'tv') {
    cooldown = time + (id === 'tv' ? 0.18 : 0.578)
  } else if (id === 'flat' || id === 'landing' || id === 'unit' || id === 'lastDoor') {
    sound.knockDoor(spot.position)
    if (id === 'landing') {
      homes.knock(time)
      guestAt = time
      waitingForReturn = true
    } else if (id === 'lastDoor') {
      if (!homes.answered) {
        turn.begin(walk, time)
        helpUntil = 0
      }
      homes.knockLast(time)
    } else homes.door(spot.position, time)
    cooldown = time + (id === 'landing' ? 2.686 : 1.1)
  } else {
    const message = episode.act(id, time)
    cooldown = time + (id === 'curtain' ? 0.743 : 0.512)
    if (message) help(message, id === 'notice' || id === 'note' ? 4.58 : 2.786, true)
  }
}
function hud() {
  const spot = walk.bridge.supper ? undefined : walk.target()
  const prompt = walk.bridge.supper
    ? homes.dinner.prompt
    : photo === 1
      ? 'turnPhoto'
      : photo === 2
        ? 'closePhoto'
        : (life.prompt() ?? (spot && promptFor(spot.id)))
  if (
    !photo &&
    !homes.crossing.active &&
    !sawEnding &&
    time >= helpUntil &&
    (homes.flat.finished || time >= nextHint) &&
    !homes.caption
  ) {
    const hint = homes.flat.hint(time, view.eye.position.x, view.eye.position.z)
    if (hint && (!prompt || hint === 'endRoom')) {
      sawEnding = hint === 'endRoom'
      help(hint, sawEnding ? 6.5 : 4.12, sawEnding)
      nextHint = time + 13
    }
  }
  if (homes.crossing.active && !photo) {
    const hint = walk.bridge.supper
      ? homes.dinner.hint
      : walk.bridge.next
        ? homes.tailor.hint(time, view.eye.position.x, view.eye.position.y, coarse)
        : homes.crossing.hint(time, view.eye.position.x, view.eye.position.z)
    if (hint !== lastCue && !reading) helpUntil = 0
    if (hint && (time >= helpUntil || hint === 'endFit') && (hint !== lastCue || time >= nextHint)) {
      sawEnding = hint === 'endFit'
      if (sawEnding) {
        if (!body.classList.contains('finale')) {
          body.classList.add('finale')
          sound.pause()
        }
      }
      help(hint, sawEnding ? Infinity : hint === 'overhead' ? 2.73 : 4.65, sawEnding)
      nextHint = time + 7.4
    }
    lastCue = hint
  }
  if (prompt !== lastPrompt) {
    lastPrompt = prompt
    promptText.textContent = prompt ? t(prompt) : ''
  }
  const activeHelp = time < helpUntil
  const showReading = activeHelp && reading
  const main = prefs.subtitles ? episode.caption : undefined
  const resident = prefs.subtitles ? homes.caption : undefined
  const line = main ?? resident?.id
  const speaker = main ? clips[main].speaker : resident?.speaker
  const cue = line ? speaker + '-' + line : undefined
  if (cue !== spoken) {
    spoken = cue
    $('speaker').textContent = speaker ? t(speaker) : ''
    $('line').textContent = !line
      ? ''
      : line in takes
        ? pickLanguage(takes[line as keyof typeof takes].lines)
        : t(line as Message)
  }
  $('speech').classList.toggle('show', !!line)
  $('prompt').classList.toggle('show', !!prompt && cooldown < time && !showReading)
  $('help').classList.toggle('reading', showReading)
  $('help').classList.toggle('show', activeHelp && (reading || (!line && !prompt)))
}
function events() {
  bindSettings()
  $('go').onclick = () => enter()
  $('chapter').hidden = at207 || at204 || atDoor || atDinner
  $('chapter').onclick = () => enter(false, true)
  $('leave').onclick = title
  $('backToTitle').onclick = act
  $('guide').onclick = () => panel('instructions')
  $('options').onclick = () => panel('settings')
  $('close').onclick = () => panel()
  $('prompt').onclick = act
  $('pauseTouch').onclick = pause
  $('torchTouch').onclick = () => walk.toggle()
  $('duckTouch').onclick = () => {
    walk.duck = !walk.duck
    $('duckTouch').setAttribute('aria-pressed', String(walk.duck))
  }
  if (!document.fullscreenEnabled) $('full').hidden = true
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      $('full').hidden = true
    }
  }
  document.addEventListener('fullscreenchange', () => {
    $('full').classList.toggle('active', !!document.fullscreenElement)
    syncLabels()
    view.resize()
  })
  window.addEventListener('resize', () => view.resize())
  document.addEventListener('pointerlockchange', () => {
    const prev = locked
    locked = document.pointerLockElement === canvas
    body.classList.toggle('locked', locked)
    if (prev && !locked) pause()
  })
  document.addEventListener('pointerlockerror', lockFallback)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  window.addEventListener('blur', pause)
  document.addEventListener('keydown', event => {
    const code = event.code
    if (code === 'Escape') {
      if (sub) panel()
      else if (state === 'playing') pause()
      return
    }
    if (state !== 'playing') {
      if (!sub && code === 'Enter' && !event.repeat && document.activeElement === body) enter()
      return
    }
    if (!inputEvents.has(code) || event.metaKey || event.altKey) return
    event.preventDefault()
    if (event.repeat || turn.active) return
    walk.held.add(code)
    if (view.landing.pose.bridge.done && code !== 'KeyE') return
    if (code === 'KeyF') walk.toggle()
    if (code === 'KeyE') act()
  })
  document.addEventListener('keyup', e => walk.held.delete(e.code))
  document.addEventListener('mousemove', e => {
    if (state === 'playing' && !photo && (locked || dragging)) {
      const { movementX: x, movementY: y } = e
      if (Math.abs(x) > 620 || Math.abs(y) > 620) return
      mouseDist += Math.abs(x) + Math.abs(y)
      if (!turn.active) walk.look(x, y)
    } else if (state === 'title') {
      mx = e.clientX / innerWidth - 0.5
      my = e.clientY / innerHeight - 0.5
    }
  })
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('mousedown', e => {
    if (state !== 'playing') return
    if (e.button === 0) {
      if (locked) act()
      else {
        dragging = true
        mouseDist = 0
      }
    }
    if (e.button === 2) walk.zoom = true
  })
  window.addEventListener('mouseup', e => {
    if (e.button === 0 && dragging) {
      if (mouseDist < 4) act()
      dragging = false
    }
    if (e.button === 2) walk.zoom = false
  })
  let move = -1,
    look = -1,
    lx = 0,
    ly = 0,
    sx = 0,
    sy = 0
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || state !== 'playing' || photo) return
    canvas.setPointerCapture(event.pointerId)
    if (event.clientX < innerWidth * 0.43 && move < 0) {
      move = event.pointerId
      sx = event.clientX
      sy = event.clientY
      $('stick').style.left = sx + 'px'
      $('stick').style.bottom = innerHeight - sy + 'px'
    } else {
      look = event.pointerId
      lx = event.clientX
      ly = event.clientY
    }
  })
  canvas.addEventListener('pointermove', event => {
    if (state !== 'playing' || photo) return
    if (move === event.pointerId) {
      const x = event.clientX - sx,
        y = event.clientY - sy,
        len = Math.max(41, Math.hypot(x, y))
      walk.movingX = x / len
      walk.movingY = -y / len
      stick.style.translate = (x * 32) / len + 'px ' + (y * 32) / len + 'px'
    }
    if (look === event.pointerId) {
      if (!turn.active) walk.look((event.clientX - lx) * 2.18, (event.clientY - ly) * 2.18)
      lx = event.clientX
      ly = event.clientY
    }
  })
  canvas.addEventListener('lostpointercapture', event => {
    if (move === event.pointerId) {
      move = -1
      walk.movingX = walk.movingY = 0
      stick.style.translate = ''
      $('stick').style.left = $('stick').style.bottom = ''
    }
    if (look === event.pointerId) look = -1
  })
}
function run(now: number) {
  if (state === 'error') return
  requestAnimationFrame(run)
  if (document.hidden) return
  const idle = state !== 'playing'
  if (idle && now - previous < (state === 'pause' ? 96 : 31)) return
  const dt = Math.min(0.065, (now - previous) / 1000)
  previous = now
  if (state === 'title') {
    time += dt
    panX += (mx - panX) * dt * 2.2
    panY += (my - panY) * dt * 2.2
    const drift = reduce ? 0 : Math.sin(time * 0.217)
    const aspect = innerWidth / innerHeight
    const portrait = aspect <= 1
    const wide = Math.min(1, Math.max(0, (aspect - 1.3) / 0.65))
    view.eye.position.set(
      45.261 + 0.033 * drift,
      (portrait ? 4.849 : 4.742) + 0.013 * drift,
      portrait ? -40.99 : -41.71,
    )
    view.eye.rotation.set(
      (portrait ? -0.31 : -0.304) - (reduce ? 0 : panY * 0.035),
      (portrait ? -1.619 : -1.719 + 0.062 * wide) - 0.011 * drift - (reduce ? 0 : panX * 0.044),
      -0.003,
      'YXZ',
    )
    const w = view.landing.pose.sewing
    view.landing.pose.bridge.supper = true
    view.landing.pose.meal.open = view.landing.pose.meal.fall = 1
    w.nail = 1.42
    w.air = 0.136
    w.closed = 1
    w.part = [0.616 + 0.042 * drift, 0.247]
    w.blade = time * 2.08
    view.landing.pose.door = 1
    view.landing.pose.gate = 1
    view.landing.pose.rotation = time * 11.27
    view.landing.pose.red = 1
    view.landing.pose.visitor = -2
    view.eye.fov = portrait ? 84 : 58
    view.eye.updateProjectionMatrix()
  } else if (state === 'playing') {
    time += dt
    if (!entered && view.eye.position.z < -24.77) {
      // The flyover crosses the opening while the player is under it.
      flyAt = time + (walk.held.has('ShiftLeft') || walk.held.has('ShiftRight') ? 1.42 : 2.42)
      entered = true
    }
    if (time - flyAt > 19) flyAt = time + 45
    view.fly = view.eye.position.x > 4 ? -20 : Math.max(-20, time - flyAt)
    if (!turn.active && !photo && !view.landing.pose.bridge.done) walk.update(dt, time, view.fly)
    const { x, z } = view.eye.position
    episode.tick(time, dt, x, z, view.channel)
    view.programme = episode.caption ?? ''
    walk.passageOpen = episode.passageOpen
    homes.pitch = walk.pitch
    homes.tailor.yaw = walk.yaw
    homes.tick(
      time,
      dt,
      x,
      view.eye.position.y,
      z,
      walk.strides,
      !!episode.caption,
      episode.running,
      view.channel,
    )
    if (turn.active) turn.update(walk, time, view.landing.pose, reduce || !prefs.sway)
    life.tick(
      time,
      dt,
      homes,
      turn.active || !!episode.caption || !!photo || (x > 7.9 && x < 24.1),
      prefs.steady,
    )
    if (!sawWindow && view.landing.pose.bridge.done) {
      sawWindow = true
      try {
        localStorage.setItem(witnessKey, '1')
      } catch {
        /* Session only. */
      }
    }
    walk.upstairsOpen = homes.passable
    walk.homeOpen = homes.flat.open
    walk.bucketOnFloor = view.landing.pose.bucket === 'floor'
    sound.tick(
      view.eye,
      time,
      view.fly,
      view.market.pose.flow,
      view.market.pose.open,
      walk.homeOpen,
      view.landing.pose.tv,
      life.blade,
      view.room.z,
    )
    hud()
    const elapsed = time - guestAt
    if (waitingForReturn && elapsed > 2.65 && Math.cos(view.eye.rotation.y) < -0.36) {
      waitingForReturn = false
      relayAt = time
      sound.relay()
    }
    view.cut = time - relayAt < 13 ? time - relayAt : 0
    view.visitor =
      elapsed < 2.92
        ? Math.max(-2, Math.min(-0.142, (elapsed - 1.69) * 0.993)) + Math.max(0, elapsed - 2.21) * 2.12
        : -10
  }
  view.draw(time, walk.strength, (prefs.exp / 100) * (state === 'title' ? 0.89 : 1), walk.beam)
}
function failure(e: unknown) {
  console.error(e)
  change('error')
  $('error').hidden = false
  $('tools').inert = false
  sound.pause()
}
async function boot() {
  view = new AlleyRenderer(canvas)
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    failure('WebGL context lost')
  })
  await view.init(frac => {
    document.documentElement.style.setProperty('--progress', Math.round(frac * 100) + '%')
    $('percent').textContent = Math.round(frac * 100) + '%'
    if (frac > 0.8) $('loadTitle').textContent = t('warm')
  })
  life = new Life(view, sound)
  walk = new Walker(view.eye, prefs, view.layout.solids, sound)
  $<HTMLImageElement>('family').src =
    window.kowloonFiles?.['photographs/family.webp'] ??
    import.meta.env.BASE_URL + (coarse ? 'compact/' : '') + 'photographs/family.webp'
  events()
  title()
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('qa'))
    Object.assign(window, { view, walk, sound, life, turn, getResidents: () => homes })
  if (review) {
    Object.assign(window, { view, walk, sound, life, turn, episode, homes })
    return
  }
  run(performance.now())
}
languagePicker(syncLabels)
boot().catch(failure)
