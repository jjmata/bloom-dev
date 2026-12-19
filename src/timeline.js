// Page-local cue times. No player, timers or animation loop are required.
(() => {
  'use strict';
  function parse(text, secondsPerLine = 4) {
    const plain = [], timed = new Map();
    const stamp = /\[(\d{1,4}):([0-5]\d)(?:[.:](\d{1,3}))?\]\s*/y;
    const header = /^\[(?:ar|artist|al|album|ti|title|au|by|length|lang|la|id|re|ve|tool)\s*:[^\]]*\]$/i;
    let offset = 0, count = 0, chars = 0, invalid = false;
    const tooLarge = format => ({cues:[],format,warning:'Too many lyrics or repeated timestamps. Shorten the file and try again.'});
    if (typeof text !== 'string') text = '';
    if (text.length > 128000) return tooLarge('plain');
    for (const raw of text.split(/\r\n?|\n/)) {
      let line = raw.trim();
      if (!line || header.test(line)) continue;
      const adjust = /^\[offset\s*:\s*([+-]?\d{1,9})\s*\]$/i.exec(line);
      if (adjust) { offset = Number(adjust[1]); continue; }
      const times = [];
      let start = 0;
      stamp.lastIndex = 0;
      for (let match; (match = stamp.exec(line));) {
        const [,min,sec,frac=''] = match;
        times.push((Number(min)*60 + Number(sec))*1000 + Number(frac.padEnd(3,'0')));
        start = stamp.lastIndex;
      }
      if (/^\[\d+:/.test(line.slice(start))) invalid = true;
      line = line.slice(start).replace(/<\d{1,4}:[0-5]\d(?:[.:]\d{1,3})?>/g,'').trim().replace(/\s+/g,' ');
      if (!line) continue;
      if (!times.length) { plain.push(line); continue; }
      // Bound repeated tags before expanding a single long line into many cues.
      count += times.length;
      chars += line.length * times.length;
      if (count > 4096 || chars > 128000) return tooLarge('lrc');
      for (const time of times) {
        if (!timed.has(time)) timed.set(time,new Set());
        timed.get(time).add(line);
      }
    }
    const warnings = [];
    if (invalid) warnings.push('Check malformed timestamps. Use [mm:ss.xx].');
    if (!timed.size) {
      if (plain.length > 4096) return tooLarge('plain');
      const step = Number.isFinite(secondsPerLine) && secondsPerLine >= .001 ? secondsPerLine : 4;
      const cues = plain.map((line,i) => ({time:i*step,text:line}));
      return {cues,format:'plain',warning:warnings.join(' ')};
    }
    if (plain.length) warnings.push('Lines without timestamps were skipped.');
    const cues = [];
    // A positive LRC offset brings cues earlier. Keep simultaneous translations together.
    for (const [ms,lines] of [...timed].sort((a,b) => a[0]-b[0])) {
      const time = Math.max(0,ms-offset)/1000, text = [...lines].join(' / ');
      if (cues.length && cues.at(-1).time === time) cues.at(-1).text += ' / ' + text;
      else cues.push({time,text});
    }
    return {cues,format:'lrc',warning:warnings.join(' ')};
  }

  function createClock(cues) {
    // Anchor once per user action. Any number of skipped frames costs no time.
    const times = cues.map(cue => Math.round(cue.time*1000)), first = times[0] ?? 0;
    const end = times.length ? times.at(-1)+4000 : 0;
    let state = 'ready', base = first, anchor = 0;
    function positionAt(nowMs) {
      const elapsed = state === 'playing' ? Math.max(0,nowMs-anchor) : 0;
      const pos = Math.min(end,base+elapsed);
      if (times.length && pos >= end) { state = 'ended'; base = end; }
      return pos;
    }
    function read(nowMs) {
      const pos = positionAt(nowMs);
      let index = 0, hi = times.length;
      while (index+1 < hi) {
        const mid = (index+hi) >> 1;
        if (times[mid] <= pos) index = mid;
        else hi = mid;
      }
      const next = times[index+1] ?? end;
      const progress = times.length ? (pos-times[index])/(next-times[index]) : 0;
      return {index,position:pos/1000,state,progress};
    }
    function reset() {
      state = 'ready'; base = first; anchor = 0;
      return read(0);
    }
    function toggle(nowMs) {
      if (!times.length) return reset();
      const pos = positionAt(nowMs);
      base = state === 'ended' ? first : pos;
      state = state === 'playing' ? 'paused' : 'playing';
      anchor = nowMs;
      return read(nowMs);
    }
    function seek(index,nowMs) {
      if (!times.length) return reset();
      if (state === 'ended') state = 'ready';
      base = times[Math.max(0,Math.min(times.length-1,Math.trunc(index)))] ?? first;
      anchor = nowMs;
      return read(nowMs);
    }
    function nudge(deltaSeconds,nowMs) {
      if (!times.length || !Number.isFinite(deltaSeconds)) return read(nowMs);
      base = Math.max(first,positionAt(nowMs) + deltaSeconds*1000);
      if (state === 'ended' && base < end) state = 'paused';
      anchor = nowMs;
      return read(nowMs);
    }
    return {read,toggle,seek,nudge,reset};
  }
  window.BloomTimeline = {parse,createClock};
})();
