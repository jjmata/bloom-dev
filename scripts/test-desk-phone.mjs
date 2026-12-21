// Run the real desk, receiver and video lifecycle without a network, display picker or microphone.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script, createContext } from 'node:vm'

const scripts = ['mirror.js','monitor.js','phone.js','desk.js'].map(filename => {
  const source = readFileSync(new URL('../src/' + filename, import.meta.url), 'utf8')
  // Substitute the two module fetches only. The transport has its own paired-browser test.
  return new Script(source.replace(/\bimport\(/g,'loadModule('), {filename})
})

function stage(url = 'https://jjmata.github.io/bloom/', secure = true) {
  const ui = {}, links = [], imports = [], draws = []
  function element() {
    return Object.assign(new EventTarget(), {
      classList: {toggle() {}}, setAttribute(name, value) { this[name] = value },
      showModal() { this.open = true },
      close() { this.open = false; this.dispatchEvent(new Event('close')) },
      append(child) { this.child = child }, replaceChildren() {}, remove() { this.removed = true },
      async play() { this.paused = false }, pause() { this.paused = true },
      getContext: () => ({
        createLinearGradient: () => ({addColorStop() {}}), fillRect() {}, fillText() {},
        measureText: () => ({width: 100})
      })
    })
  }
  const $ = id => ui[id] ||= element()
  $('showPhone').hidden = true
  $('phoneQr').dataset = {url: qrUrl}
  const page = Object.assign(new EventTarget(), {
    URL, location: new URL(url), isSecureContext: secure, navigator: {},
    performance, clearTimeout, setTimeout, RTCPeerConnection: class {},
    document: {getElementById: $, createElement: element, querySelectorAll: () => []},
    async loadModule(path) { imports.push(path) },
    BloomPhoneLink(callbacks) {
      const link = {...callbacks, close() { this.closed = true }}
      links.push(link)
      return link
    },
    createCueScreen: () => ({render(vp, eye, source, fit) { draws.push({source, fit}) }})
  })
  page.window = page
  const context = createContext(page)
  for (const script of scripts) script.runInContext(context)
  const desk = page.BloomDesk.makeDesk({$, freeze() {}, redraw() {}, go(perform) { ui.perform = perform; desk.atMic(true) }})
  desk.atMic(true)
  function draw() {
    const count = draws.length
    desk.paint({createShader() {}}, [], [])
    assert.equal(draws.length, count + 1, 'exactly one display per view')
    return draws.at(-1)
  }
  return {ui, page, monitor: page.BloomMonitor, desk, links, imports, draw}
}

function stream(extra = []) {
  const track = Object.assign(new EventTarget(), {kind:'video', readyState:'live', stop() { this.readyState = 'ended' }})
  return {track, getVideoTracks: () => [track], getTracks: () => [track, ...extra]}
}

const markup = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8')
const qrUrl = markup.match(/<img id="phoneQr"[^>]*data-url="([^"]+)"[^>]*src="data:image\/png;base64,/)[1]
assert.equal(qrUrl, 'https://jjmata.github.io/bloom-dev/phone/')
const tabs = markup.match(/<div id="deskModes"[^>]*>([\s\S]*?)<\/div>/)[1]
assert.deepEqual([...tabs.matchAll(/<button\b[^>]*\bid="([^"]+)"/g)].map(m => m[1]),
  ['showPhone', 'showMusic', 'showCues'], 'Phone comes first in keyboard and display order')

for (const [url, secure] of [['file:///tmp/index.html',true], ['http://example.org/bloom/',false]]) {
  const {ui, imports, desk} = stage(url, secure)
  desk.open()
  assert(ui.showPhone.hidden && desk.enabled && !imports.length)
  assert.equal(ui.showMusic['aria-pressed'], 'true', 'Listen is the fallback when pairing is unavailable')
  assert(!ui.listenView.hidden && ui.phoneView.hidden && ui.lyricView.hidden)
}

for (const path of ['bloom/', 'bloom-dev/', 'bloom-dev/index.html?test=phone']) {
  const url = 'https://jjmata.github.io/' + path
  const {ui, imports, links, desk} = stage(url)
  desk.open()
  assert.equal(ui.phoneUrl.href, new URL('phone/', url).href)
  assert.equal(ui.phoneQr.hidden, ui.phoneUrl.href !== qrUrl, 'never show a QR for a different site')
  assert.equal(ui.scanHint.hidden, ui.phoneQr.hidden)
  assert(!ui.showPhone.hidden && !ui.phoneView.hidden && ui.listenView.hidden && ui.lyricView.hidden)
  assert.equal(ui.showPhone['aria-pressed'], 'true', 'Phone is selected on first open')
  assert(!imports.length && !links.length, 'opening Desk does not request a pairing code')
  ui.showMusic.onclick()
  ui.deskClose.onclick()
  desk.open()
  assert(!ui.listenView.hidden && ui.phoneView.hidden, 'reopening respects the last manual selection')
}
const {ui, page, monitor, desk, links, imports, draw} = stage('https://jjmata.github.io/bloom-dev/')
desk.open()
ui.showCues.onclick()
ui.cueText.value = 'First line\nSecond line'
ui.cueText.oninput()
desk.step(1)
ui.showPhone.onclick()
assert(!ui.phoneView.hidden && ui.lyricView.hidden && ui.listenView.hidden)
assert.equal(imports.length, 0, 'opening Phone never starts pairing')
assert.equal(links.length, 0)
assert(desk.enabled && !monitor.active && !draw().fit)

const pending = ui.phoneAction.onclick()
ui.showMusic.onclick()
await pending
assert.deepEqual(imports, ['./phone/peerjs-1.5.5.min.js','./phone/link.js'])
assert(!links.length && !monitor.phone.pending, 'cancel while loading cannot start a late connection')
ui.showPhone.onclick()
await ui.phoneAction.onclick()
const stale = links.at(-1)
stale.onCode('123456')
assert.equal(ui.phoneNumber.textContent, '123 456')
ui.deskClose.onclick()
assert(stale.closed && !monitor.active && !ui.phoneNumber.textContent)
desk.open()
ui.showPhone.onclick()
await ui.phoneAction.onclick()
const live = links.at(-1)
live.onCode('345678')
stale.onMatch('1111')
assert.equal(ui.phoneNumber.textContent, '345 678')
assert(!ui.phoneQr.hidden && !ui.phoneDigits.hidden && ui.phoneArt.hidden, 'scan even after requesting a code')
live.onMatch('2345')
assert.equal(ui.phoneNumber.textContent, '2345')
assert(ui.phoneQr.hidden && ui.scanHint.hidden, 'focus on the four-digit match')
assert(!ui.phoneDigits.hidden && desk.enabled)
const first = stream()
live.onVideo(first)
const video = monitor.source
assert(monitor.live && video.muted && video.playsInline && video.srcObject === first)
assert(ui.phoneQr.hidden && ui.phoneArt.hidden)
assert(ui.phonePreview.child === video && !ui.phonePreview.hidden && ui.phoneDigits.hidden)
assert(!desk.enabled && ui.cueBar.hidden)
const late = stream()
stale.onVideo(late)
stale.onEnd('timeout')
assert(late.track.readyState === 'ended' && monitor.source === video)
assert(!ui.perform, 'the pairing preview only positions the camera')
ui.toMic.onclick()
assert.equal(ui.perform, true, 'Go to mic starts the desktop performance')
assert(!desk.shown && monitor.live)
Object.assign(video, {videoWidth:1170, videoHeight:2532, readyState:4})
video.onresize()
const portrait = draw()
assert(portrait.source === video && portrait.fit.mount === 'mic' && portrait.fit.width < portrait.fit.height)
monitor.xrState('visible')
Object.assign(video, {videoWidth:2532, videoHeight:1170})
monitor.tick()
const landscape = draw()
assert(landscape.source === video && landscape.fit.mount === 'mic' && landscape.fit.width > landscape.fit.height)
desk.open()
ui.showPhone.onclick()
await ui.phoneAction.onclick()
assert(!ui.phoneQr.hidden && !ui.scanHint.hidden, 'ready to pair again')
assert(live.closed && video.removed && !video.srcObject && first.track.readyState === 'ended')
assert(!monitor.active && !monitor.source && desk.enabled && !ui.cueBar.hidden && !draw().fit)
assert.equal(ui.cueText.value, 'First line\nSecond line')
assert.equal(ui.cueCount.textContent, '2 / 2')

await ui.phoneAction.onclick()
const audio = {stop() { this.stopped = true }}
const mixed = stream([audio])
links.at(-1).onVideo(mixed)
assert(audio.stopped && mixed.track.readyState === 'ended' && !monitor.active)
for (const event of ['remote','ended','exit','pagehide']) {
  await ui.phoneAction.onclick()
  const link = links.at(-1), input = stream()
  link.onVideo(input)
  first.track.dispatchEvent(new Event('ended'))
  assert(monitor.live, 'a stale ended event cannot disconnect the new phone')
  if (event === 'remote') link.onEnd('Phone disconnected.')
  if (event === 'ended') input.track.dispatchEvent(new Event('ended'))
  if (event === 'exit') monitor.stop()
  if (event === 'pagehide') page.dispatchEvent(new Event('pagehide'))
  assert(link.closed && input.track.readyState === 'ended' && !monitor.active && desk.enabled)
  assert.equal(ui.cueCount.textContent, '2 / 2')
}
ui.screenOn.checked = false
ui.screenOn.onchange()
await ui.phoneAction.onclick()
links.at(-1).onVideo(stream())
assert.equal(draw().fit.mount, 'mic', 'phone display is independent of the floor screen preference')
monitor.stop()
assert(!desk.enabled && !ui.screenOn.checked && ui.cueBar.hidden)
console.log('Passed hosted Phone tab, pairing, cancellation, rotation, cue preservation and disconnect checks')
