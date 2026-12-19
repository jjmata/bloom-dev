// Exercise the real mic and XR event handlers offline, without a headset or a microphone.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script, createContext } from 'node:vm'

const scripts = ['camera.js', 'rhythm.js', 'jump.js', 'walk.js'].map(filename =>
  new Script(readFileSync(new URL('../src/' + filename, import.meta.url), 'utf8'), {filename}))
const target = fields => Object.assign(new EventTarget(), fields)
const emit = (to, type, fields) => to.dispatchEvent(Object.assign(new Event(type), fields))

const settle = () => new Promise(resolve => setImmediate(resolve))

async function enterVR({arm = true, muted, monitor, nod, jump, denyXR, micError, waitForMic, delayTracking} = {}) {
  let now = 0, nextFrame, requests = 0, monitoring = false
  const rhythm = [], hops = []
  const stats = {vrEntered: 0, micEnabled: 0, vrWithMic: 0}
  const contexts = new Set()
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
      xr: {
        isSessionSupported: async () => true,
        async requestSession() {
          if (denyXR) throw Object.assign(new Error(), {name: 'NotAllowedError'})
          return session
        }
      },
      mediaDevices: {async getUserMedia() {
        requests++
        if (micError) throw Object.assign(new Error(), {name: micError})
        if (waitForMic) await waitForMic
        return stream
      }}
    },
    Image: class { set src(url) { this.onload() } },
    AudioContext: class {
      constructor() { contexts.add(this); this.state = 'suspended' }
      async resume() { this.state = 'running' }
      async close() { contexts.delete(this); this.state = 'closed' }
    },
    XRWebGLLayer: class { getViewport() { return {x: 0, y: 0, width: 100, height: 100} } },
    createBloom: () => ({
      moods: [Array(3).fill([0, 0, 0])], render() {}, setMic(value) { lamp = value },
      jumpCrowd: {reset() {}, cue(time, x, z) { hops.push({time, x, z}) }},
      setRhythm(beat, strength) { rhythm.push({beat, strength}) }
    }),
    hall: {},
    BloomPA: {pickup: () => ({d: 0}), mixGraph() { monitoring = true; return graph }},
    BloomStats: {
      micEnabled() { stats.micEnabled++ },
      vrEntered() { stats.vrEntered++ },
      vrWithMic() { stats.vrWithMic++ }
    },
    BloomDesk: {makeDesk: () => ({atMic() {}, paint() {}})}
  })
  if (nod || jump) page.BloomTests = {nod, jump}
  if (monitor) page.BloomMonitor = monitor
  page.window = page
  const context = createContext(page)
  for (const script of scripts) await script.runInContext(context)
  assert.equal(requests, 0, 'page load never opens the mic')
  if (arm) await ui.micToggle.onclick()
  if (muted) ui.micMute.onclick()
  await ui.vr.onclick()

  const matrix = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,1.63,0,1]
  const transform = {matrix, position: {x: 0, y: 1.63, z: 0}, inverse: {matrix}}
  const pose = {transform, views: [{transform, projectionMatrix: matrix}]}
  function draw(tracked = true, pitch = 0, height = 1.63, emulated = false) {
    matrix[13] = transform.position.y = height
    pose.emulatedPosition = emulated
    matrix[9] = -Math.sin(pitch)
    matrix[6] = -matrix[9]
    matrix[5] = matrix[10] = Math.cos(pitch)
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
  if (delayTracking) {
    await settle()
    assert.equal(requests, 0, 'no mic before the first XR frame')
    visible('visible-blurred')
    draw()
    await settle()
    assert.equal(requests, 0, 'wait for XR focus')
    visible('visible')
    draw(false)
    await settle()
    assert.equal(requests, 0, 'wait for valid tracking')
  }
  if (!denyXR) {
    draw()
    if (arm) check(!muted)
    else {
      // A permission prompt must not hold up the XR render loop.
      await settle()
      draw()
      await settle()
    }
  }
  function off() {
    assert.equal(monitoring, false)
    assert.equal(lamp, 0)
    assert.equal(stats.micEnabled, 0)
    assert.equal(stats.vrWithMic, 0)
  }
  return {draw, visible, rhythm, hops, check, stopped, off, session, track, page, ui, stats, contexts, requests: () => requests}
}

// Feed the actual WebXR pose path, including when the switcher holds input focus.
for (const nod of [false, true]) {
  const {draw, visible, session, rhythm, ui} = await enterVR({nod, muted: true})
  visible('visible-blurred')
  for (let i = 0; i < 250; i++) draw(true, -.06 * Math.cos(i * .016 * Math.PI * 4))
  if (nod) {
    assert.equal(rhythm.at(-1).strength, 1)
    assert(Math.abs(rhythm.at(-1).beat - rhythm.at(-63).beat - 2) < .1)
    for (let i = 0; i < 180; i++) draw(false)
    assert.equal(rhythm.at(-1).strength, 0)
  } else assert.equal(rhythm.length, 0, 'no rhythm in the regular stage')
  emit(session, 'end')
  if (nod) assert.match(ui.xrReport.textContent, /Last nod tempo (119|120|121) BPM/)
}

for (const jump of [false, true]) {
  const {draw, visible, session, hops, rhythm, ui} = await enterVR({jump, muted: true})
  function hop(emulated = false) {
    for (let i = 0; i < 90; i++) {
      const t = i * .016 - .8
      draw(true, 0, 1.63 + Math.max(0, 4.905 * t * (.32-t)), emulated)
    }
  }
  hop(true)
  assert.equal(hops.length, 0, 'ignore emulated headset height')
  hop()
  assert.equal(hops.length, jump ? 1 : 0)
  visible('visible-blurred')
  hop()
  assert.equal(hops.length, jump ? 2 : 0)
  assert.equal(rhythm.length, 0, 'jump mode leaves the nod detector off')
  emit(session, 'end')
  if (jump) assert.match(ui.xrReport.textContent, /Jumps detected 2/)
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
  const {session, check, stopped, draw, requests, stats} = await enterVR({arm: false})
  assert.equal(requests(), 1, 'entering VR starts the mic automatically')
  check(true)
  start(session)
  end(session)
  draw()
  check(false)
  start(session)
  end(session)
  draw()
  check(true)
  assert.equal(requests(), 1, 'right grip toggles without opening a second stream')
  assert.deepEqual(stats, {vrEntered: 1, micEnabled: 1, vrWithMic: 1})
  emit(session, 'end')
  stopped()
}
{
  const {session, check, draw, requests, stats} = await enterVR({muted: true})
  check(false)
  assert.equal(stats.vrWithMic, 0, 'a pre-muted mic stays muted on entry')
  start(session)
  end(session)
  draw()
  check(true)
  assert.equal(requests(), 1, 'reuse the manually enabled microphone')
  assert.deepEqual(stats, {vrEntered: 1, micEnabled: 1, vrWithMic: 1})
  emit(session, 'end')
}
{
  const {check, requests, session} = await enterVR({arm: false, delayTracking: true})
  assert.equal(requests(), 1, 'capture starts with focused tracking')
  check(true)
  emit(session, 'end')
}
{
  const {requests, off, stats, contexts} = await enterVR({arm: false, denyXR: true})
  await settle()
  assert.equal(requests(), 0, 'no capture when VR entry fails')
  assert.equal(contexts.size, 0, 'failed VR entry releases any prepared audio context')
  assert.equal(stats.vrEntered, 0)
  off()
}
for (const micError of ['NotAllowedError', 'NotFoundError']) {
  const {draw, visible, requests, session, stats, off, contexts} = await enterVR({arm: false, micError})
  assert.equal(stats.vrEntered, 1, 'VR still works without a microphone')
  visible('visible-blurred')
  visible('visible')
  draw()
  start(session)
  end(session)
  draw()
  await settle()
  assert.equal(requests(), 1, 'refocusing and squeezing do not retry a failed request')
  off()
  assert.equal(contexts.size, 0, 'a failed microphone request releases the audio context')
  emit(session, 'end')
}
for (const action of ['end', 'hidden', 'grip', 'visible-blurred']) {
  let grant
  const waitForMic = new Promise(resolve => { grant = resolve })
  const {session, off, visible, draw, check, stopped, requests, stats, contexts} =
    await enterVR({arm: false, waitForMic})
  assert.equal(requests(), 1)
  assert.equal(stats.vrEntered, 1, 'VR renders while permission is pending')
  off()
  if (action === 'end') emit(session, 'end')
  else if (action === 'grip') {
    start(session)
    end(session)
  } else visible(action)
  grant()
  await settle()
  if (action === 'end' || action === 'hidden') {
    off()
  } else {
    // A late grant cannot undo a grip mute or bypass the focus gate.
    check(false)
    draw()
    check(false)
    assert.equal(stats.vrWithMic, 0)
    if (action === 'grip') {
      start(session)
      end(session)
    } else {
      visible('visible')
      draw(false)
      check(false)
    }
    draw()
    check(true)
    assert.equal(stats.vrWithMic, 1)
    emit(session, 'end')
  }
  stopped()
  assert.equal(contexts.size, 0)
}
{
  // Quest can change XR visibility without delivering a frame in between.
  const events = []
  const monitor = {
    active: true, live: true,
    xrState(state) { events.push(state) },
    tick() { events.push('tick') },
    toggleCopy() { events.push('copy') },
    stop() { events.push('stop') }
  }
  const {draw, session, visible, check, stopped} = await enterVR({monitor})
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
for (const [source, event] of [['session', 'end'], ['page', 'pagehide'], ['track', 'ended']]) {
  const test = await enterVR()
  test.visible('visible-blurred')
  emit(test[source], event)
  test.stopped()
}
console.log('Passed VR mic startup, permission failures, right-grip toggles, lamp state, mic gating and XR mirror lifecycle tests')
