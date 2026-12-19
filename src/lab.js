// Each soundcheck starts from a fresh page. No experiment carries into the next.
(() => {
  'use strict';
  const dev = location.origin === 'https://jjmata.github.io' &&
    (location.pathname === '/bloom-dev/' || location.pathname === '/bloom-dev/index.html');
  if (!dev && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return;
  const $ = id => document.getElementById(id);
  const menu = $('testMenu');
  const requested = new URLSearchParams(location.search).get('test');
  const choice = ['share', 'nod', 'jump', 'phone'].includes(requested) ? requested : 'original';
  window.BloomTests = {
    choice, phone: choice === 'phone', share: choice === 'share', nod: choice === 'nod', jump: choice === 'jump',
    get shown() { return menu.open; }
  };
  const link = $('try-' + choice);
  link.setAttribute('aria-current','page');
  $('testName').textContent = choice === 'original' ? 'Tests' : link.querySelector('strong').textContent;
  $('nodHelp').hidden = !window.BloomTests.nod;
  $('jumpHelp').hidden = !window.BloomTests.jump;
  $('labBtn').hidden = false;
  $('labBtn').onclick = () => { menu.showModal(); link.focus(); };
  $('labClose').onclick = () => menu.close();
  menu.addEventListener('keydown', e => e.stopPropagation());
})();
