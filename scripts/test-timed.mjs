// Integrate the real test menu, desk, timed canvas and clock without media devices.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script, createContext } from 'node:vm'

let now = 0, painted
function el() {
  const words = []
  return Object.assign(new EventTarget(), {
    words, hidden:true, open:false, focus() {}, setAttribute() {},
    replaceChildren(child) { this.child = child }, querySelector: el,
    showModal() { this.open = true }, close() { this.open = false },
    getContext: () => ({
      fillRect() {}, arc() {}, fill() {}, beginPath() {},
      fillText(text) { words.push(text) }, measureText: text => ({width:text.length * 30}),
      createLinearGradient: () => ({addColorStop() {}})
    })
  })
}
const markup = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8')
const ui = Object.fromEntries([...markup.matchAll(/\bid="([^"]+)"/g)].map(([,id]) => [id,el()]))
ui.cueSeconds.value = '4'
const $ = id => { assert.ok(ui[id], 'Missing element ' + id); return ui[id] }
const page = Object.assign(new EventTarget(), {
  document:{getElementById:$, createElement:el}, URLSearchParams,
  location:new URL('https://jjmata.github.io/bloom-dev/?test=timed'),
  performance:{now:() => now},
  navigator:{mediaDevices:{getDisplayMedia() { assert.fail('Unexpected display picker') }}},
  createCueScreen:() => ({render(vp,eye,card,fit) { painted = {card,progress:fit.progress} }})
})
page.window = page
const ctx = createContext(page)
for (const filename of ['lab.js','mirror.js','monitor.js','timeline.js','timed.js','desk.js']) {
  new Script(readFileSync(new URL('../src/' + filename, import.meta.url),'utf8'),{filename}).runInContext(ctx)
}
assert(page.BloomTests.timed && !page.BloomMonitor)
const desk = page.BloomDesk.makeDesk({$,redraw(){},freeze(){},go(){}})
function frame(elapsed=0) {
  now+=elapsed
  desk.timed.tick()
  desk.paint({createShader(){}},[],[])
  return painted.card.words
}
desk.atMic(true)
assert(desk.enabled && !ui.timePanel.hidden && ui.cueBar.hidden && ui.monitorTools.hidden)
assert(frame().includes('READY'))
assert.equal(ui.timeFormat.textContent,'Sample')
ui.timePlay.onclick()
assert(frame().includes('PLAYING'))
const first = painted.card
frame(1625)
assert.equal(painted.card,first)
assert.equal(painted.progress,.5)
assert(frame(12000).includes(page.BloomDesk.demo[4]),'Catch up after a long absence of XR frames')
ui.timePlay.onclick()
assert(frame(53000).includes('PAUSED'))
assert.equal(ui.timeValue.textContent,'0:13')
ui.timeNext.onclick()
assert(frame().includes(page.BloomDesk.demo[5]))
ui.timeReset.onclick()
assert(frame().includes('READY'))
ui.editLyrics.onclick()
assert(desk.shown && !ui.lyricView.hidden && ui.cuePace.hidden)
const file = {size:80,text:async ()=>'[00:19.25]The bell\n[00:21.00]The last train\n[00:25]Home'}
await ui.cueFile.onchange({target:{files:[file]}})
assert.equal(ui.timeValue.textContent,'0:19')
assert(ui.cuePreview.child.words.includes('The bell'))
ui.toMic.onclick()
assert(!desk.shown)
desk.timed.toggle()
assert(frame(1600).includes('The bell'))
ui.timeAhead.onclick()
assert(!frame().includes('The bell'))
ui.timeBack.onclick()
assert(frame().includes('The bell'))
assert(frame(10000).includes('FINISHED'))
desk.timed.toggle()
assert(frame().includes('The bell'))
ui.cueText.value='One\nTwo\nThree'
ui.cueText.oninput()
assert(!ui.cuePace.hidden && frame().includes('READY'))
ui.cueSeconds.value='2.5'
ui.cueSeconds.oninput()
desk.timed.toggle()
assert(frame(2499).includes('One'))
assert(!frame(1).includes('One'))
ui.clearCues.onclick()
assert(!desk.enabled && ui.timePlay.disabled && frame().includes('NO LYRICS'))
ui.demoCues.onclick()
assert(desk.enabled && frame().includes('READY') && ui.cuePace.hidden)
desk.atMic(false)
assert(ui.timePanel.hidden)
console.log('Passed timed lyrics desk, stage render, clock recovery, imports and isolation')
