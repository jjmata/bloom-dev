// Exercise the real mic and XR event handlers offline, without a headset or a microphone.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script, createContext } from 'node:vm'

const scripts = ['camera.js', 'walk.js'].map(filename =>
  new Script(readFileSync(new URL('../src/' + filename, import.meta.url), 'utf8'), {filename}))
const target = fields => Object.assign(new EventTarget(), fields)
const emit = (to, type, fields) => to.dispatchEvent(Object.assign(new Event(type), fields))

async function enterVR(focus) {
  let now = 0, nextFrame, requests = 0, monitoring = true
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
    requestAnimationFrame() {}, cancelAnimationFrame() {},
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
    createBloom: () => ({moods: [Array(3).fill([0, 0, 0])], render() {}}),
    hall: {}, BloomTests: {focus},
    BloomPA: {pickup: () => ({d: 0}), mixGraph: () => graph},
    BloomDesk: {makeDesk: () => ({atMic() {}, paint() {}})}
  })
  page.window = page
  const context = createContext(page)
  for (const script of scripts) await script.runInContext(context)
  await ui.micToggle.onclick()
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
  }
  function stopped() {
    assert.equal(track.readyState, 'ended')
    assert.equal(monitoring, false)
    assert.equal(requests, 1, 'no automatic mic reacquisition')
  }
  draw()
  check(true)
  return {draw, advance, visible, check, stopped, session, track, page, ui}
}

for (const focus of [false, true]) {
  const {draw, advance, visible, check, stopped, session, track, ui} = await enterVR(focus)
  const grip = () => emit(session, 'squeezestart', {inputSource: {handedness: 'right'}})
  visible('visible-blurred')
  draw(false)
  advance(500)
  check(focus)
  draw()
  check(focus)
  visible('visible')
  draw()
  check(true)

  draw(false)
  advance(150)
  check(focus)
  draw()
  advance(300)
  check(true) // Returning tracking cancels the pending mute.
  draw(false)
  advance(260)
  check(false) // Long loss must mute even if XR frames stop entirely.
  draw()
  check(true)

  grip()
  check(false)
  visible('visible-blurred')
  draw(false)
  visible('visible')
  draw()
  check(false)
  grip()
  check(true)
  emit(track, 'mute')
  visible('hidden')
  stopped()
  visible('visible')
  draw()
  stopped()
  emit(session, 'end')
  const report = ui.focusReport.textContent
  assert.match(report, /Focus losses 2 · Tracking gaps 2/)
  assert.match(report, focus ? /Bloom mic pauses 2/ : /Bloom mic pauses 4/)
  assert.match(report, /Device mutes 1/)
}

for (const [source, event] of [['session', 'end'], ['page', 'pagehide'], ['track', 'ended']]) {
  const test = await enterVR(true)
  test.visible('visible-blurred')
  emit(test[source], event)
  test.stopped()
}
console.log('Passed standard and continuity mic tests')
