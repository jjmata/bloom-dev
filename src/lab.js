// Each soundcheck starts from a fresh page. No experiment carries into the next.
(() => {
  'use strict';
  const dev = location.origin === 'https://jjmata.github.io' &&
    (location.pathname === '/bloom-dev/' || location.pathname === '/bloom-dev/index.html');
  if (!dev && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return;
  const $ = id => document.getElementById(id);
  const menu = $('testMenu');
  const selected = new URLSearchParams(location.search).get('test');
  const choice = ['focus','singer','frame','share'].includes(selected) ? selected : 'original';
  const tests = window.BloomTests = {
    choice, share: choice === 'share', frame: choice === 'frame', focus: choice === 'focus', singer: choice === 'singer',
    get shown() { return menu.open; }
  };
  const link = $('try-' + choice);
  link.setAttribute('aria-current','page');
  $('testName').textContent = choice === 'original' ? 'Tests' : link.querySelector('strong').textContent;
  $('labBtn').hidden = false;
  $('labBtn').onclick = () => { menu.showModal(); link.focus(); };
  $('labClose').onclick = () => menu.close();
  menu.addEventListener('keydown', e => e.stopPropagation());

  if (tests.focus || tests.singer) {
    $('testNote').hidden = false;
    $('mixTitle').textContent = tests.focus ? 'Mic continuity' : 'Singer monitor';
    $('testNote').textContent = tests.focus
      ? 'Your mic stays live while a Quest panel has focus. Hiding Bloom or leaving VR turns it off. Check ? after VR for a session report.'
      : 'Hear your voice naturally, with a short room tail. At zero echo, there is no vocal playback.';
    if (tests.singer) {
      $('levelLabel').textContent = 'Room level';
      $('echoLabel').textContent = 'Room echo';
    }
  }
})();
