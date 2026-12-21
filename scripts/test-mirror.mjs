// Drive a synthetic track directly, including Quest switcher transitions.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'
const script = new Script(readFileSync(new URL('../src/mirror.js', import.meta.url), 'utf8'))
const settle = () => new Promise(resolve => setImmediate(resolve))
function image(bitmap = false) {
  return {
    ...(bitmap ? {width: 1280, height: 720} : {displayWidth: 1280, displayHeight: 720}),
    close() { assert(!this.closed); this.closed = true }
  }
}
function open({direct = true, snapshots = false, phone = false} = {}) {
  const track = Object.assign(new EventTarget(), {
    readyState:'live', muted:false, enabled:true, getSettings: () => ({displaySurface:'browser'})
  })
  const video = {
    paused:false, readyState:4, videoWidth:1280, videoHeight:720, plays:0,
    async play(){ this.plays++; this.paused = false }
  }
  const monitor = {}
  let time = 0, timer, deliver, release, grabs = 0, cancelled = false
  const window = {
    performance: {now: () => time},
    setTimeout(fn, ms) { timer = {fn, at:time + ms} },
    clearTimeout() { timer = null }
  }
  if (direct) window.MediaStreamTrackProcessor = class {
    constructor(opts) {
      assert.equal(opts.track, track)
      assert.equal(opts.maxBufferSize, 1)
      this.readable = {getReader: () => ({
        read() { return new Promise(resolve => { deliver = resolve }) },
        async cancel() { cancelled = true; deliver({done:true}) },
        releaseLock() {}
      })}
    }
  }
  if (snapshots) window.ImageCapture = class {
    constructor(input) { assert.equal(input, track) }
    grabFrame() { grabs++; return new Promise(resolve => { release = resolve }) }
  }
  window.window = window
  script.runInNewContext(window)
  const reports = []
  const feed = window.createMirrorFeed({
    monitor, track, video, phone, report: text => reports.push(text), finish: msg => feed.close(msg)
  })
  return {monitor, track, video, feed, reports, get cancelled(){return cancelled}, get grabs(){return grabs},
    async send(frame) { deliver({value:frame}); await settle() },
    async grab(bitmap) { release(bitmap); await settle() },
    advance(ms=20) { time+=ms; if (timer?.at<=time) timer.fn(); feed.tick() },
    mute(value) { track.muted = value; track.dispatchEvent(new Event(value?'mute':'unmute')) }
  }
}
{
  // A bad HTML video upload must not cut off a phone before the first
  // direct frame arrives. One rejected direct frame must also be recoverable.
  const s = open({phone:true})
  s.feed.xrState('visible')
  s.feed.failed()
  assert.equal(s.monitor.source.readyState, 0)
  const bad = image(), fresh = image()
  await s.send(bad)
  s.feed.failed()
  assert(bad.closed && !s.cancelled)
  await s.send(fresh)
  s.feed.onUpload()
  s.video.onerror()
  s.advance(550)
  assert.equal(s.monitor.source, fresh, 'a preview retry cannot displace direct video')
  assert.equal(s.reports.length, 0)
  s.feed.close('Stopped')
  assert(fresh.closed && s.cancelled)
  assert.match(s.reports[0], /Failed uploads 2 · Preview errors 1/)
}
{
  const s = open({phone:true, direct:false})
  const stream = s.video.srcObject = {}
  await settle()
  s.video.onerror()
  s.advance(249)
  assert.notEqual(s.monitor.source, s.video)
  s.advance(1)
  assert.equal(s.monitor.source, s.video)
  assert.equal(s.video.srcObject, stream)
  assert.equal(s.video.plays, 2)
  s.feed.xrState('visible')
  s.feed.failed()
  s.feed.xrState('hidden')
  s.advance(600)
  assert(!s.track.enabled && s.monitor.source !== s.video)
  s.feed.xrState('visible')
  s.advance()
  assert.equal(s.monitor.source, s.video)
  s.feed.failed()
  s.track.readyState = 'ended'
  s.advance()
  assert(!s.monitor.source)
  assert.match(s.reports[0], /Source ended/)
}
{
  const s = open(), {feed, monitor, video, reports} = s
  feed.xrState('visible-blurred')
  const visible = image(), focused = image(), resumed = image()
  await s.send(visible)
  s.advance()
  assert.equal(monitor.source,visible)
  feed.onUpload()
  feed.xrState('visible')
  video.paused = true
  await s.send(focused)
  assert(visible.closed)
  s.advance()
  feed.onUpload()
  assert.equal(monitor.source,focused)
  s.mute(true)
  const muted = image()
  await s.send(muted)
  assert(muted.closed)
  assert.equal(monitor.source.readyState,0)
  s.advance(1100)
  s.mute(false)
  feed.xrState('visible-blurred')
  await s.send(resumed)
  s.advance()
  assert(focused.closed)
  assert.equal(monitor.source,resumed)
  feed.close('VR ended')
  assert(resumed.closed && s.cancelled && !monitor.source)
  assert.match(reports[0],/In VR.*\n1 direct.*1 uploads\nSource muted 1.1s/)
  assert.match(reports[0],/Switcher.*\n2 direct/)
}
{
  const s = open({snapshots:true})
  s.feed.xrState('visible')
  s.advance(1300)
  s.advance(300)
  assert.equal(s.grabs,1)
  const first=image(), late=image(true)
  s.advance(20)
  await s.send(first)
  await s.grab(late)
  assert(late.closed && s.monitor.source===first)
  s.feed.failed()
  assert(s.cancelled && first.closed)
  s.advance(100)
  const bitmap=image(true)
  await s.grab(bitmap)
  assert.equal(s.monitor.source,bitmap)
  s.feed.failed()
  assert(bitmap.closed && s.monitor.source===s.video)
  s.feed.close('VR ended')
}
{
  const s = open({direct:false, snapshots:true})
  s.feed.xrState('visible')
  s.advance()
  s.feed.close('VR ended')
  const late=image(true)
  await s.grab(late)
  assert(late.closed && !s.monitor.source)
}
{
  const s = open({direct:false})
  await settle()
  s.feed.xrState('visible-blurred')
  s.video.paused = true
  s.feed.xrState('visible')
  assert.equal(s.video.plays,2)
  s.feed.xrState('hidden')
  assert.equal(s.track.enabled,false)
  s.advance(5400)
  s.feed.xrState('visible')
  assert(s.track.enabled && s.monitor.source===s.video)
  s.feed.xrState('hidden')
  s.advance(15100)
  assert(!s.monitor.source)
  assert.match(s.reports[0],/Hidden 2 · Hidden timeout/)
}
console.log('Passed XR focus, fallback, delayed frame and timeout checks')
