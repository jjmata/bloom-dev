// Exercise the real stage monitor with a mock GPU and synthetic camera inputs.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script, createContext } from 'node:vm'

const page = {}
page.window = page
const context = createContext(page)
for (const filename of ['camera.js', 'scene.js']) {
  const source = readFileSync(new URL('../src/' + filename, import.meta.url), 'utf8')
  new Script(source, {filename}).runInContext(context)
}

let unit, aspect, progress, probes = 0, error = 0, mipmaps = 0
const copies = [], uploads = []
function copy(kind, source) {
  assert.equal(unit, 4)
  if (source.throws) throw new TypeError('Unsupported media source')
  if (source.invalid) error = 0x0502
  copies.push(kind)
}
const gl = new Proxy({
  TEXTURE0: 0,
  getParameter: () => 4096,
  getShaderParameter: () => true, getProgramParameter: () => true,
  activeTexture(n) { unit = n },
  texImage2D(...args) { copy(args.length === 9 ? 'clear' : 'allocate', args.at(-1)) },
  texSubImage2D(...args) { copy('update', args.at(-1)) },
  generateMipmap() { mipmaps++ },
  getError() { probes++; const result = error; error = 0; return result },
  uniform1f(location, value) { progress = value },
  uniform2f(location, x, y) { aspect = [x, y] }
}, {get: (obj, key) => obj[key] ?? (() => {})})

const screen = page.createCueScreen(gl)
const fit = {x: -1, y: 1, z: -8, width: 2, height: 1, tilt: 15, yaw: 30, video: true}
const frame = {displayWidth: 1280, displayHeight: 720, timestamp: 77}
const bitmap = {width: 1280, height: 720}
const video = {videoWidth: 1280, videoHeight: 720, currentTime: 1, readyState: 4}
function pair(source, expectedCopy, panel = fit, ok = true) {
  const start = copies.length, count = uploads.length
  for (const eye of [-.032, .032]) {
    const result = screen.render([], [eye, 1.6, 0], source, panel, input => uploads.push(input))
    assert.equal(result, ok)
    assert.equal(unit, 3, 'stage texture unit restored')
  }
  if (ok) assert.deepEqual(copies.slice(start), expectedCopy ? [expectedCopy] : [])
  const uploaded = ok && panel?.video && expectedCopy && expectedCopy !== 'clear'
  assert.equal(uploads.length, count + (uploaded ? 1 : 0))
  if (uploaded) assert.equal(uploads.at(-1), source)
}

pair(frame, 'allocate')
assert.deepEqual(aspect, [1.125, 1])
pair(frame)
pair({...frame}, 'update') // New object, identical timestamp.
const initialProbes = probes
for (let n = 0; n < 20; n++) pair({...frame}, 'update')
assert.equal(probes, initialProbes, 'no GPU error queries during steady playback')
pair({...frame, displayWidth: 2880}, 'allocate')
assert.deepEqual(aspect, [1, 2])
pair(bitmap, 'allocate')
pair({...bitmap}, 'update')
const canvas = {width:1280, height:720, getContext() {}}
fit.revision = 1
pair(canvas, 'update')
pair(canvas)
fit.revision++
pair(canvas, 'update')
pair(video, 'allocate')
video.readyState = 1
video.videoWidth = 0
pair(video)
assert.deepEqual(aspect, [1.125, 1], 'keep last frame and aspect through transient stalls')
video.readyState = 4
video.videoWidth = 1280
pair(video, 'update')
video.currentTime++
pair(video, 'update')
pair(null, 'clear')
pair(null)
assert.equal(mipmaps, 0)
pair({...frame, invalid: true}, null, fit, false)
pair(frame, 'allocate')
pair({...frame, invalid: true}, null, fit, false)
pair({...bitmap, throws: true}, null, fit, false)
pair({...frame, displayWidth: 5000}, null, fit, false)
pair(video, 'allocate')
const card = {width: 1280, height: 640}
pair(card, 'allocate', null)
pair(card, null, null)
pair(card, 'clear', {...fit, video: false, guide: false})
pair(card, 'allocate', {...fit, video: false, guide: true})
assert.equal(progress, -1)
for (const next of [0, .5, 1]) {
  pair(card, null, {...fit, video:false, guide:true, progress:next})
  assert.equal(progress, next, 'stereo timer advances without uploading the card again')
}
assert.equal(mipmaps, 2, 'only static cue cards and calibration guides get mipmaps')
console.log('Passed stereo mirror uploads, frame retention, fallback and texture cleanup')
