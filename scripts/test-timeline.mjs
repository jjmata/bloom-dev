// Exercise the actual browser engine with a synthetic monotonic clock.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'

const page = {window:{}}
new Script(readFileSync(new URL('../src/timeline.js', import.meta.url), 'utf8')).runInNewContext(page)
const {parse, createClock} = page.window.BloomTimeline
const rows = result => Array.from(result.cues, c => [c.time,c.text])

const song = parse('\uFEFF[ar:Bloom]\r\n[ti:Test]\r\n[00:11.123]Third\n[00:07:25] [00:03.00]First\n' +
  '[00:07.25]Second <00:08.52>voice\n[00:07.25]First\n[00:01.00]   \n[offset:+125]')
assert.equal(song.format,'lrc')
assert.equal(song.warning,'')
assert.deepEqual(rows(song),[[2.875,'First'],[7.125,'First / Second voice'],[10.998,'Third']])
assert.deepEqual(rows(parse('[offset:-500]\n[01:02]Time')),[[62.5,'Time']])
assert.deepEqual(rows(parse('[00:00]One\n[00:00.5]Two\n[offset:1000]')),[[0,'One / Two']])
assert.match(parse('[00:03]First\nMissing timing').warning,/skipped/)
assert.match(parse('[00:88.123]Broken').warning,/malformed/)
const oversized = parse('[00:05]'.repeat(500)+'x'.repeat(10000))
assert(oversized.warning && !oversized.cues.length)
const plain = parse(' A  verse\r\n\nA chorus\rSing again ',2.5)
assert.equal(plain.format,'plain')
assert.deepEqual(rows(plain),[[0,'A verse'],[2.5,'A chorus'],[5,'Sing again']])
assert.deepEqual(rows(parse('One\nTwo',0)),[[0,'One'],[4,'Two']])

const clock = createClock(song.cues)
assert.deepEqual({...clock.read(5000)},{state:'ready',position:2.875,index:0,progress:0})
assert.equal(clock.toggle(6000).state,'playing')
assert.equal(clock.read(8125).progress,.5)
assert.equal(clock.read(10249).index,0)
assert.equal(clock.read(10250).index,1)
assert.equal(clock.toggle(10500).state,'paused')
assert.equal(clock.read(30000).position,7.375)
assert.equal(clock.nudge(-.25,30000).position,7.125)
assert.equal(clock.seek(0,31000).state,'paused')
assert.equal(clock.toggle(32000).position,2.875)
assert.equal(clock.seek(1,33000).state,'playing')
assert.equal(clock.nudge(.25,33000).position,7.375)
assert.equal(clock.read(36623).index,2)
assert.equal(clock.read(40622).state,'playing')
assert.deepEqual({...clock.read(90000)},{state:'ended',position:14.998,index:2,progress:1})
assert.equal(clock.toggle(100000).position,2.875)
assert.equal(clock.reset().state,'ready')
assert.equal(clock.seek(99,110000).index,2)
assert.equal(clock.toggle(120000).position,10.998)
assert.equal(clock.read(130000).state,'ended')
assert.equal(clock.seek(-1,140000).state,'ready')

const empty = createClock([])
assert.deepEqual({...empty.toggle(10)},{index:0,position:0,state:'ready',progress:0})
assert.equal(empty.seek(4,30).index,0)
const one = createClock(parse('Solo').cues)
one.toggle(100)
assert.equal(one.read(2100).progress,.5)
assert.equal(one.read(4100).state,'ended')

const precise = createClock(parse('[00:00]One\n[00:02.007]Two').cues)
precise.toggle(100)
assert.equal(precise.read(2107).index,1)
assert.equal(precise.toggle(2107).progress,0)
assert.equal(precise.toggle(2207).progress,0)

const jump = createClock(parse('Line\n'.repeat(1200),1).cues)
jump.toggle(1000)
assert.equal(jump.read(1101000).index,1100)
console.log('Passed local LRC parsing, lyric timing, pause, seek, resync and end checks')
