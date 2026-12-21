// Pairing lives in the desk. Opening the tab alone starts no network activity.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const monitor = window.BloomMonitor;
  if (!window.isSecureContext || location.protocol === 'file:' || !window.RTCPeerConnection) return;
  const button = $('phoneAction'), status = $('phoneStatus'), number = $('phoneNumber');
  const caption = $('phoneCaption'), target = $('phoneUrl'), preview = $('phonePreview');
  const address = new URL('phone/', location.href);
  // The embedded QR contains only the public sender URL. A fork or other
  // host keeps its own relative link and never displays a mismatched QR.
  const qr = $('phoneQr'), canScan = qr.dataset?.url === address.href;
  target.href = address.href;
  target.textContent = address.host + address.pathname;
  $('showPhone').hidden = false;
  let link = null, pairing = false, matched = false, generation = 0;
  const report = $('mirrorReport');
  const portrait = {mount:'mic', width:.084, height:.18};
  const owner = monitor.phone = {
    fit: portrait, rotated: {mount:'mic', width:portrait.height, height:portrait.width}, preview,
    get pending() { return pairing },
    get matched() { return matched },
    report(text) { report.textContent = text; report.hidden = false },
    ended(reason) {
      const messages = {
        'Hidden timeout': 'Sharing stopped after 15 seconds with VR hidden.',
        'Source ended': 'The phone video track ended.',
        'Video unavailable': 'The phone preview could not play.',
        'Upload failed': 'The stage could not display the phone video.'
      };
      reset(reason === 'Stopped' ? '' : (messages[reason] || reason) + ' Get a new code to reconnect.');
    }
  };
  function show(action, message, title='', value='') {
    const live = monitor.owner === owner;
    button.textContent = action;
    status.textContent = message;
    number.textContent = value;
    caption.textContent = title;
    $('phoneDigits').hidden = !value;
    $('phoneArt').hidden = canScan || !!value || live;
    qr.hidden = !canScan || live || matched;
    $('scanHint').hidden = qr.hidden;
    preview.hidden = !live;
    $('phoneSteps').hidden = live;
    $('phoneLive').hidden = !live;
    $('phoneView').classList.toggle('connected', live);
    $('deskBtn').classList.toggle('phoneLive', live);
    $('showPhone').classList.toggle('phoneLive', live);
    button.classList.toggle('push', !live && !pairing);
    monitor.syncTabs?.();
  }
  function reset(message='') {
    generation++;
    pairing = matched = false;
    link?.close(); link = null;
    show('Get pairing code', message || 'Pairing codes are valid for three minutes.');
  }
  monitor.cancelPending = () => { if (pairing) reset() };
  button.onclick = async () => {
    if (monitor.owner === owner) { monitor.disconnect('Stopped'); return }
    if (pairing) { reset(); return }
    if (monitor.active) return;
    const id = ++generation;
    pairing = true;
    report.hidden = true;
    show('Cancel','Connecting to the pairing service…');
    try {
      await Promise.all([import('./phone/peerjs-1.5.5.min.js'), import('./phone/link.js')]);
      if (generation !== id) return;
      link = window.BloomPhoneLink({
        onCode(pin) {
          if (generation !== id) return;
          show('Cancel','Enter this code on your phone within three minutes.', 'Pairing code', pin.slice(0,3)+' '+pin.slice(3));
        },
        onMatch(match) {
          if (generation !== id) return;
          matched = true;
          show('Disconnect','If the numbers match, tap Share screen on your phone.', 'Match number', match);
        },
        onVideo(stream) {
          if (generation !== id || !pairing) { stream.getTracks().forEach(t => t.stop()); return }
          pairing = matched = false;
          const video = monitor.attach(stream, owner);
          if (!video || generation !== id) return;
          show('Stop mirroring','Waiting for the first picture…');
          const ready = () => {
            if (generation === id) status.textContent = 'Connected · Video only';
          };
          if (video.readyState >= 2) ready();
          else video.addEventListener('loadeddata', ready, {once:true});
        },
        onEnd(message) {
          if (generation !== id) return;
          if (monitor.owner === owner) monitor.disconnect(message);
          else reset(message);
        }
      });
    } catch {
      if (generation === id) reset('Could not start pairing. Check your connection and try again.');
    }
  };
  reset();
})();
