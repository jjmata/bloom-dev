// Each soundcheck starts from a fresh page. No experiment carries into the next.
(() => {
  'use strict';
  const dev = location.origin === 'https://jjmata.github.io' &&
    (location.pathname === '/bloom-dev/' || location.pathname === '/bloom-dev/index.html');
  if (!dev && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return;
  const $ = id => document.getElementById(id);
  const menu = $('testMenu');
  const selected = new URLSearchParams(location.search).get('test');
  const choice = ['timed','singer','frame','share'].includes(selected) ? selected : 'original';
  const tests = window.BloomTests = {
    choice, timed: choice === 'timed', share: choice === 'share', frame: choice === 'frame', singer: choice === 'singer',
    get shown() { return menu.open; }
  };
  const link = $('try-' + choice);
  link.setAttribute('aria-current','page');
  $('testName').textContent = choice === 'original' ? 'Tests' : link.querySelector('strong').textContent;
  $('labBtn').hidden = false;
  $('labBtn').onclick = () => { menu.showModal(); link.focus(); };
  $('labClose').onclick = () => menu.close();
  menu.addEventListener('keydown', e => e.stopPropagation());

  if (tests.singer) {
    $('testNote').hidden = false;
    $('mixTitle').textContent = 'Singer monitor';
    $('testNote').textContent = 'Hear your voice naturally, with a short room tail. At zero echo, there is no vocal playback.';
    $('levelLabel').textContent = 'Room level';
    $('echoLabel').textContent = 'Room echo';
  }
})();
