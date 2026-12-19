// No display chooser, network requests or actual media are used.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script, createContext } from 'node:vm'

const scripts = ['lab.js', 'mirror.js', 'monitor.js', 'desk.js'].map(filename =>
  new Script(readFileSync(new URL('../src/' + filename, import.meta.url), 'utf8'), {filename}))
function load(test, mediaDevices, site = 'https://jjmata.github.io/bloom-dev/') {
  const ui = {}
  const el = () => Object.assign(new EventTarget(), {
    classList: {toggle() {}}, append() {}, remove() {}, setAttribute() {}, querySelector: el,
    async play() {}, pause() {}
  })
  const page = Object.assign(new EventTarget(), {
    clearTimeout, setTimeout, performance,
    location: new URL(test ? site + '?test=' + test : site), URLSearchParams,
    document: {getElementById: id => ui[id] ||= el(), createElement: el, querySelectorAll: () => []},
    navigator: {mediaDevices}
  })
  page.window = page
  const ctx = createContext(page)
  for (const script of scripts) script.runInContext(ctx)
  return {page, ui, monitor: page.BloomMonitor}
}
for (const site of ['file:///tmp/index.html', 'https://jjmata.github.io/bloom/']) {
  for (const name of ['share', 'nod', 'jump']) assert.equal(load(name, {}, site).page.BloomTests, undefined)
}
for (const name of ['focus', 'original', 'unknown']) {
  assert.equal(load(name).monitor, undefined)
}
// Retired test bookmarks should load the regular stage without starting a mirror.
for (const name of ['frame', 'singer', 'timed']) {
  const {page, monitor} = load(name, {getDisplayMedia() { assert.fail('Unexpected capture') }})
  assert.equal(page.BloomTests.choice, 'original')
  assert.equal(page.BloomTests.share, false)
  assert.equal(monitor.active, false)
}

for (const name of ['nod', 'jump']) {
  const {page, monitor} = load(name, {getDisplayMedia() { assert.fail('Unexpected capture') }})
  assert.equal(page.BloomTests.nod, name === 'nod')
  assert.equal(page.BloomTests.jump, name === 'jump')
  assert.equal(page.BloomTests.share, false)
  assert.equal(monitor.active, false)
}
const unsupported = load('share', {}).ui
assert(unsupported.shareButton.hidden)
assert.match(unsupported.shareStatus.textContent, /manual lyrics/)
assert.equal(load('share').page.BloomTests.choice, 'share')
let pending, count = 0
const {page, ui, monitor} = load('share', {
  getDisplayMedia(options) {
    count++
    assert.equal(options.audio, false)
    assert.equal(options.video.displaySurface, 'browser')
    return new Promise((resolve, reject) => { pending = {resolve, reject} })
  }
})
const choose = ui.shareButton.onclick
function fakeStream(displaySurface = 'browser') {
  const track = Object.assign(new EventTarget(), {
    getSettings: () => ({displaySurface}), stop() { this.stopped = true }
  })
  pending.resolve({getTracks: () => [track], getVideoTracks: () => [track]})
  return track
}
assert.equal(count, 0)
let attempt = choose()
pending.reject(Object.assign(new Error(), {name: 'NotAllowedError'}))
await attempt
assert(!monitor.live)
attempt = choose()
const display = fakeStream('monitor')
await attempt
assert(display.stopped && !monitor.source)
attempt = choose()
await choose() // Cancel before a picker result.
const late = fakeStream()
await attempt
assert(late.stopped && !monitor.live)
for (const event of ['ended', 'button', 'failed', 'pagehide', 'exit']) {
  attempt = choose()
  const track = fakeStream()
  await attempt
  const video = monitor.source
  assert(monitor.live && video.muted && video.playsInline && video.srcObject)
  if (event === 'ended') track.dispatchEvent(new Event('ended'))
  if (event === 'pagehide') page.dispatchEvent(new Event('pagehide'))
  if (event === 'button') await choose()
  if (event === 'failed') monitor.failed()
  if (event === 'exit') monitor.stop()
  assert(track.stopped && !video.srcObject && !monitor.source && !monitor.live)
}
// The main stage switches between user cues and a live mirror without a page reload.
const main = load('', page.navigator.mediaDevices)
let moves = 0
const desk = main.page.BloomDesk.makeDesk({
  $: main.page.document.getElementById, go: () => { moves++; desk.atMic(true) }, redraw() {}
})
const savedLyrics = 'One line\nAnother line'
main.ui.cueText.value = savedLyrics
main.ui.cueText.oninput()
desk.step(1)
assert(desk.enabled && !main.monitor.active)
const before = count
main.ui.deskMirror.onclick()
assert.equal(count, before + 1)
const chosen = fakeStream()
await new Promise(resolve => setImmediate(resolve))
assert.equal(moves, 1)
assert(!desk.enabled && main.monitor.active && main.ui.cueBar.hidden)
assert.equal(main.ui.shareLabel.textContent, 'Stop sharing')
await main.ui.shareButton.onclick()
assert(chosen.stopped && !main.monitor.active && desk.enabled && !main.ui.cueBar.hidden)
assert.equal(main.ui.cueText.value, savedLyrics)
assert.equal(main.ui.cueCount.textContent, '2 / 2')
assert.equal(main.ui.shareLabel.textContent, 'Tab mirror')
assert.equal(count, before + 1, 'no automatic recapture')
console.log('Passed test fallback, mirror cleanup and restoration of stage lyrics')
