import assert from 'node:assert/strict'
import { game, initial, maximum, gain } from '../src/simulation.js'
import { starts, stageSize, terrain, symbols } from '../src/course.js'
for (const row of terrain)
  for (const k of row.keys) {
    assert(k.letter >= 0 && k.letter < symbols.length)
  }
const idle = { up: false, down: false, left: false, right: false }
const profile = initial()
const control = game(profile)
control.advance(1, idle)
assert.equal(profile.speed, 0)
control.advance(0.6, { ...idle, up: true })
assert(profile.speed > 0)
control.jump()
control.advance(0.3, idle)
assert(control.p.y > 1)
control.advance(0.7, idle)
assert(control.p.ground)
const bank = profile.speed
control.advance(3, { ...idle, left: true })
assert(profile.speed >= bank)
control.reset(0)
assert.equal(control.p.x, 0)
assert.equal(profile.wins, 0)
control.train(true)
const before = profile.speed
control.advance(0.9, idle)
assert(profile.speed > before)
assert.equal(control.p.s, 0)
assert.equal(gain({ ...initial(), trail: 1 }), 2)
const u = initial()
let complete = false,
  reason
const sim = game(u, (evt, dat) => {
  if (evt === 'complete') complete = true
  if (evt === 'lose') reason = dat
})
let input = { up: true, down: false, left: false, right: false }
function move(i) {
  const p = sim.p,
    s = p.s - starts[i],
    v = (maximum(u) * u.limit) / 100,
    look = Math.round(p.s + v * 0.17),
    r = terrain[look] || { mid: 0 }
  let x = r.mid
  if (i === 0) x = s < 22 ? -1.6 : 0
  if (i === 1) x = s < 16 ? 2 : -2
  if (i === 2) x += s < 30 ? -1 : 1
  if (i === 3) x = s < 23 ? 2 : -2
  if (i === 4) x = s < 19 ? -2.3 : 2.77
  if (i === 5) x = s < 17 ? -1.9 : s > 37 ? -2 : 0
  if (i === 6) x += s < 28 ? 0.96 : -1
  if (i === 7) x += s < 16 ? -1 : s < 26 ? 1 : -1
  if (i === 8) x = s < 17 ? -2 : 2
  if (i === 9) x = s < 19 ? 2.5 : s > 43 ? 1.7 : 0
  if (i === 10) x = s < 26 ? 1 : -2.5
  if (i === 11) x += s < 17 ? 1.34 : s < 35 ? 1 : 0
  if (i === 12) x = s < 42 ? r.mid : s < 49 ? 1.9 : -2
  if (i === 13) x = s < 32 ? 2 : -2
  if (i === 14) x = s < 28 ? 2.26 : s < 42 ? -2 : 2.06
  const jump = [
    [],
    [11, 20, 33],
    [26],
    [10, 40],
    [15, 33, 44, 50],
    [22, 30, 38],
    [19, 30, 40, 46],
    [20, 33],
    [14, 48],
    [19, 26, 36, 44, 54],
    [8, 14, 21, 28, 41],
    [20, 33, 40, 48, 54],
    [9, 18, 23, 30, 38, 47],
    [26, 31, 47, 52],
    [18, 37, 46, 54, 60],
  ][i]
  if (jump.some((a) => s > a - v * 0.366 && s < a - 0.2) && p.ground) sim.jump()
  let dx = x - p.x - p.vx * v * 0.006
  input.left = dx < -0.14
  input.right = dx > 0.14
  sim.advance(1 / 60, input)
}
for (let i = 0; i < 15; i++) {
  let start = u.speed,
    passed = false
  for (let j = 0; j < 80 && !passed; j++) {
    sim.reset(i)
    reason = ''
    u.speed = start
    sim.advance((0.105 * j) % 3, { up: false, down: false, left: false, right: false })
    for (let f = 0; f < 1199; f++) {
      move(i)
      if (reason) break
      if (sim.p.stage !== i || complete) {
        passed = true
        break
      }
    }
    if (passed) console.log('Stage', i + 1, 'cleared in', u.best[i].toFixed(2), 'seconds')
  }
}
assert(complete)
assert.equal(u.times, 1)
assert.equal(u.best.filter(Boolean).length, stageSize.length)
assert.equal(u.wins, 90)
assert.equal(u.unlocked, 14)
assert.equal(u.ghosts.filter(Boolean).length, 15)
sim.reset(0)
sim.advance(0.5, { ...idle, up: true })
assert(sim.rival().s > 0)
console.log('All course and progression checks passed')

const sandbox = game(initial())
for (const i of [7, 13]) {
  sandbox.reset(i)
  sandbox.p.s = starts[i] + 27
  sandbox.p.x = terrain[sandbox.p.s].mid
  if (i === 13) sandbox.p.x++
  sandbox.advance(2.1, idle)
  assert(sandbox.p.ground && !sandbox.p.loss)
  assert.equal(sandbox.p.s, starts[i] + 27)
}

const run = { ...idle, up: true }
sandbox.reset(1)
sandbox.p.s = starts[1] + 18.9
sandbox.advance(0.27, run)
assert(!sandbox.p.ground && !sandbox.p.loss)
sandbox.jump()
sandbox.advance(0.829, run)
assert(sandbox.p.ground && !sandbox.p.loss)
sandbox.reset(1)
sandbox.p.s = starts[1] + 18.9
sandbox.advance(0.54, run)
assert(sandbox.p.crash.drop && !sandbox.p.crash.side)
assert.equal(sandbox.p.crash.targetS, starts[1] + 20)
sandbox.advance(2, idle)
assert(sandbox.p.fresh && !sandbox.p.crash)
console.log('Stable key, late jump and drop camera checks passed')

import { fracture } from '../src/fracture.js'
import { hazards } from '../src/course.js'
let impacts = 0
for (const h of hazards.filter((h) => h.type === 'strike')) {
  const keys = terrain[h.s].keys
  const before = JSON.stringify(keys)
  const pieces = []
  const emit = (name, ...args) => {
    assert(args.every(Number.isFinite))
    pieces.push(name)
    return pieces.length - 1
  }
  const setter = { setXYZ() {}, setXYZW() {} }
  const attrs = { code: setter, walls: setter, glaze: setter }
  const hit = { x: h.cx, time: 1 }
  for (let k of keys) {
    const project = (t) => fracture(emit, attrs, k, h.s, hit, t, { r: 1, g: 1, b: 1 }, h.i === 4)
    assert.equal(project(0.9), 0)
    assert.equal(project(1.13), Math.abs(k.x - h.cx) <= 1 ? 1 : 0)
    assert.equal(project(2), 0)
  }
  assert(pieces.includes('Chip') && pieces.filter((x) => x === 'Fragment').length >= 3)
  assert.equal(JSON.stringify(keys), before)
  impacts++
}
assert.equal(impacts, 19)
console.log('All 19 boss strikes split and release the targeted keys without modifying course data')
