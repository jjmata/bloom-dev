// Exercise the real mic and XR event handlers offline, without a headset or a microphone.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script, createContext } from 'node:vm'

const scripts = ['camera.js', 'walk.js'].map(filename =>
  new Script(readFileSync(new URL('../src/' + filename, import.meta.url), 'utf8'), {filename}))
const target = fields => Object.assign(new EventTarget(), fields)
const emit = (to, type, fields) => to.dispatchEvent(Object.assign(new Event(type), fields))

async function enterVR(arm = true, monitor, desk = {atMic() {}, paint() {}}) {
  let now = 0, nextFrame, pageFrame, requests = 0, monitoring = true
  let lamp = 0
  const timers = new Map()
  function advance(ms) {
    now += ms
    for (const [fn, at] of timers) if (at <= now) {
      timers.delete(fn)
      fn()
    }
  }
  const track = target({enabled: true, readyState: 'live', stop() { this.readyState = 'ended' }})
  const stream = {getTracks: () => [track], getAudioTracks: () => [track]}
  const graph = {
    track() {}, set() {}, level: () => 0,
    audible(on) { monitoring = on }, cut() { monitoring = false }
  }
  const session = target({
    visibilityState: 'visible', inputSources: [],
    requestReferenceSpace: async () => target(),
    updateRenderState(state) { this.renderState = state },
    requestAnimationFrame(fn) { nextFrame = fn }
  })
  const gl = {
    getContextAttributes: () => ({xrCompatible: true}),
    bindFramebuffer() {}, enable() {}, disable() {}, viewport() {}, scissor() {}
  }
  const ui = {}
  const page = target({
    console, innerWidth: 900, innerHeight: 600, devicePixelRatio: 1,
    performance: {now: () => now}, matchMedia: () => ({matches: false}),
    requestAnimationFrame(fn) { pageFrame = fn }, cancelAnimationFrame() {},
    setTimeout(fn, ms) { timers.set(fn, now + ms); return fn },
    clearTimeout: fn => timers.delete(fn),
    document: target({
      getElementById(id) {
        return ui[id] ||= target({children: [], style: {}, firstElementChild: {style: {}},
          getContext: () => gl, setAttribute() {}})
      }
    }),
    navigator: {
      xr: {isSessionSupported: async () => true, requestSession: async () => session},
      mediaDevices: {async getUserMedia() { requests++; return stream }}
    },
    Image: class { set src(url) { this.onload() } },
    AudioContext: class { async resume() {} async close() {} },
    XRWebGLLayer: class { getViewport() { return {x: 0, y: 0, width: 100, height: 100} } },
    createBloom: () => ({moods: [Array(3).fill([0, 0, 0])], render() {}, setMic(value) { lamp = value }}),
    hall: {},
    BloomPA: {pickup: () => ({d: 0}), mixGraph: () => graph},
    BloomDesk: {makeDesk: () => desk}
  })
  if (monitor) page.BloomMonitor = monitor
  page.window = page
  const context = createContext(page)
  for (const script of scripts) await script.runInContext(context)
  if (arm) await ui.micToggle.onclick()
  await ui.vr.onclick()

  const matrix = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,1.63,0,1]
  const transform = {matrix, position: {x: 0, y: 1.63, z: 0}, inverse: {matrix}}
  const pose = {transform, views: [{transform, projectionMatrix: matrix}]}
  function draw(tracked = true) {
    advance(16)
    nextFrame(now, {session, getViewerPose: () => tracked ? pose : null})
  }
  function visible(state) {
    session.visibilityState = state
    emit(session, 'visibilitychange')
  }
  function check(on) {
    assert.equal(track.readyState, 'live')
    assert.equal(track.enabled, on, 'microphone track')
    assert.equal(monitoring, on, 'PA monitor')
    assert.equal(lamp, on && !track.muted ? 1 : -1, 'on-stand mic status')
  }
  function stopped() {
    assert.equal(track.readyState, 'ended')
    assert.equal(monitoring, false)
    assert.equal(lamp, 0, 'unpowered mic has no indicator')
    assert.equal(requests, 1, 'no automatic mic reacquisition')
  }
  draw()
  if (arm) check(true)
  return {draw, visible, check, stopped, session, track, page, ui, requests: () => requests, desktop: () => pageFrame(now)}
}

const right = {handedness: 'right'}
const start = (session, inputSource = right) => emit(session, 'squeezestart', {inputSource})
const end = (session, inputSource = right) => emit(session, 'squeezeend', {inputSource})
{
  const {draw, visible, check, stopped, session, track, ui} = await enterVR()
  start(session, {handedness: 'left'})
  check(true)
  visible('visible-blurred')
  draw(false)
  check(false)
  start(session)
  visible('visible')
  draw()
  check(true)
  draw(false)
  draw(false)
  check(false)
  draw()
  check(true)
  start(session)
  start(session)
  end(session)
  check(false)
  visible('visible-blurred')
  draw(false)
  visible('visible')
  draw()
  check(false) // Manual mute survives restoring focus and tracking.
  start(session)
  end(session)
  check(true)
  track.muted = true
  emit(track, 'mute')
  check(true)
  track.muted = false
  emit(track, 'unmute')
  check(true)
  visible('hidden')
  stopped()
  visible('visible')
  draw()
  start(session)
  stopped()
  emit(session, 'end')
  const report = ui.focusReport.textContent
  assert.match(report, /Right grip toggles 2 · Focus losses 2 · Tracking gaps 1/)
  assert.match(report, /Bloom mic pauses 3/)
  assert.match(report, /Device mutes 1/)
}
{
  const {draw, session, check, visible, ui} = await enterVR()
  const button = {pressed: false, value: 0}
  const pad = {handedness: 'right', gamepad: {mapping: 'xr-standard', buttons: [{pressed: true}, button]}}
  session.inputSources = [pad]
  function analog(value) {
    button.value = value
    button.pressed = value >= .9
    draw()
  }
  analog(1) // Already held on controller connection.
  check(true)
  analog(0)
  check(true) // The index trigger never mutes.
  analog(.82)
  check(false)
  analog(.55)
  analog(.95)
  start(session, pad) // Delayed squeeze event after the physical press.
  check(false)
  end(session, pad)
  analog(1)
  check(false)
  analog(0)
  start(session, pad) // Event before button data.
  check(true)
  draw()
  analog(1)
  draw()
  check(true)
  analog(0)
  end(session, pad)
  analog(1) // Button only.
  check(false)
  visible('visible-blurred')
  visible('visible')
  draw()
  check(false)
  analog(0)
  analog(1)
  check(true)
  analog(0)
  start(session, pad)
  check(false)
  analog(0)
  analog(0) // No squeezeend delivered. Neutral readings re-arm the button.
  start(session, pad)
  check(true)
  end(session, pad)
  emit(session, 'end')
  assert.match(ui.focusReport.textContent, /Right grip toggles 6/)
}
{
  const {session, requests} = await enterVR(false)
  start(session)
  end(session)
  assert.equal(requests(), 0, 'grip never requests unarmed mic access')
}
{
  // Quest can change XR visibility without delivering a frame in between.
  const events = []
  const {draw, session, visible, check, stopped} = await enterVR(true, {
    active: true, live: true,
    xrState(state) { events.push(state) },
    tick() { events.push('tick') },
    toggleCopy() { events.push('copy') },
    stop() { events.push('stop') }
  })
  assert.deepEqual(events.splice(0), ['visible', 'tick'])
  start(session, {handedness:'left'})
  assert.deepEqual(events.splice(0), ['copy'])
  check(true)
  visible('visible-blurred')
  check(false)
  draw()
  draw(false) // The mirror can receive frames even while head tracking is lost.
  visible('visible')
  draw()
  check(true)
  assert.deepEqual(events.splice(0), ['visible-blurred', 'tick', 'tick', 'visible', 'tick'])
  visible('visible-blurred')
  visible('hidden')
  stopped() // Hidden XR ends the mic but leaves sharing under the mirror's control.
  draw()
  visible('visible')
  assert.deepEqual(events.splice(0), ['visible-blurred', 'hidden', 'visible'])
  draw()
  stopped()
  emit(session, 'end')
  assert.deepEqual(events, ['tick', 'stop'])
}
{
  const actions = [], cameras = []
  let ticks = 0
  const desk = {
    enabled: true,
    atMic(here) { cameras.push(here) },
    paint() {},
    step(delta) { actions.push(delta) },
    timed: {
      tick() { ticks++ },
      toggle() { actions.push('toggle') },
      nudge(delta) { actions.push(delta) }
    }
  }
  const {session, page, draw, check, visible, desktop} = await enterVR(true, null, desk)
  assert.equal(cameras[1], true, 'start on stage before arming the mic or entering VR')
  assert.equal(ticks, 1)
  const pad = handedness => ({handedness, gamepad: {mapping: 'xr-standard', axes: [0, 0, 0, 0],
    buttons: Array.from({length: 6}, () => ({pressed: false}))}})
  const left = pad('left'), right = pad('right')
  session.inputSources = [left, right]
  const grip = left.gamepad.buttons[1], [a, b] = right.gamepad.buttons.slice(4)
  grip.pressed = a.pressed = true // Held on connection.
  draw()
  grip.pressed = a.pressed = false
  draw()
  start(session, left)
  grip.pressed = true
  draw()
  start(session, left)
  draw()
  check(true)
  grip.pressed = false
  end(session, left)
  draw()
  assert.deepEqual(actions.splice(0), ['toggle'], 'event and polling share one grip latch')
  a.pressed = true
  draw()
  draw()
  a.pressed = false
  b.pressed = true
  draw()
  draw()
  b.pressed = false
  right.gamepad.axes[3] = 1
  draw()
  draw()
  right.gamepad.axes[3] = 0
  draw()
  assert.deepEqual(actions.splice(0), [.25, -.25, 1], 'one nudge or cue per press')
  start(session, right)
  check(false)
  const before = ticks
  visible('visible-blurred')
  grip.pressed = a.pressed = true
  draw(false)
  visible('visible')
  start(session, left)
  draw()
  check(false)
  assert.equal(ticks, before + 2, 'clock keeps ticking through tracking and focus loss')
  assert.deepEqual(actions, [], 'no held presses on refocus')
  grip.pressed = a.pressed = false
  draw()
  grip.pressed = a.pressed = true
  draw()
  assert.deepEqual(actions.splice(0), ['toggle', .25], 'polling re-arms after release')
  desk.enabled = false
  grip.pressed = a.pressed = false
  draw()
  grip.pressed = b.pressed = true
  draw()
  assert.deepEqual(actions, [])
  emit(session, 'end')

  desk.enabled = true
  desk.shown = true
  const after = ticks
  const key = (code, repeat = false) => emit(page, 'keydown', {code, repeat})
  desktop()
  assert.equal(ticks, after + 1, 'desktop clock resumes even with the desk open')
  key('KeyT')
  desk.shown = false
  page.matches = () => true // Simulated focus in an input.
  key('Comma')
  delete page.matches
  key('KeyT')
  key('KeyT', true)
  key('Comma')
  key('Period')
  key('Digit1')
  key('KeyT')
  assert.deepEqual(actions, ['toggle', -.25, .25], 'shortcuts apply on stage only')
}
for (const [source, event] of [['session', 'end'], ['page', 'pagehide'], ['track', 'ended']]) {
  const test = await enterVR()
  test.visible('visible-blurred')
  emit(test[source], event)
  test.stopped()
}
console.log('Passed grip toggles, lamp state, mic gating, XR mirror lifecycle and timed lyric controls')
