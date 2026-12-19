// Loaded by the stage, initialized only for the Mirror phone soundcheck.
window.createPhoneReceiver = function({onStream, onStop}) {
  const $ = id => document.getElementById(id);
  const tools = $('monitorTools'), button = $('shareButton'), desk = $('deskMirror');
  const status = $('shareStatus'), number = $('phoneNumber'), caption = $('phoneCaption');
  const monitor = window.BloomMonitor;
  const url = new URL('phone/', location.href);
  const address = url.host + url.pathname.replace(/\/$/, '');
  const intro = 'Use the same Wi-Fi. Pair before entering VR. Music stays on your phone.';
  let link = null, active = false, generation = 0;
  tools.classList.add('phone');
  $('phonePanel').hidden = desk.hidden = false;
  $('phoneUrl').textContent = address;
  $('phoneUrl').href = url.href;

  // A pre-show slate makes the pairing step legible on the actual stand too.
  const card = document.createElement('canvas');
  card.width = 720; card.height = 1480;
  function slate(label, value) {
    const ctx = card.getContext('2d');
    const g = ctx.createRadialGradient(370,520,1,370,520,910);
    g.addColorStop(0,'#502239'); g.addColorStop(1,'#100f1b');
    ctx.fillStyle = g; ctx.fillRect(0,0,720,1480);
    ctx.strokeStyle = '#ffc4de'; ctx.lineWidth = 3;
    for (let i=0;i<6;i++) {
      ctx.beginPath(); ctx.ellipse(360,490,62,205,i*Math.PI/6,0,Math.PI*2); ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffdfed'; ctx.font = 'italic 128px Georgia'; ctx.fillText('Bloom',360,857);
    ctx.font = '500 40px sans-serif'; ctx.fillText(label,360,1040);
    ctx.fillStyle = '#fff9fb'; ctx.font = 'bold 116px sans-serif'; ctx.fillText(value,360,1180,628);
    monitor.fit.revision = (monitor.fit.revision || 0) + 1;
    monitor.source = card; monitor.invalidate?.();
  }
  function show(action, message, title='', value='') {
    $('shareLabel').textContent = button.title = desk.textContent = action;
    status.textContent = message;
    caption.textContent = title;
    number.textContent = value;
    caption.hidden = number.hidden = !value;
    tools.classList.toggle('sharing',active);
    if (!monitor.live) slate(title || 'Phone monitor', value);
  }
  function reset(message='') {
    generation++; active = false;
    link?.close(); link = null;
    $('phonePanel').hidden = false;
    show('Get pairing code',message || intro);
  }
  function finish(message) {
    onStop();
    reset(message);
  }
  button.onclick = async () => {
    if (active) return finish();
    const id = ++generation;
    active = true;
    show('Cancel','Connecting to the pairing service…');
    try {
      // Keep the regular game offline and load the pinned library only on request.
      await Promise.all([import('./phone/peerjs-1.5.5.min.js'),import('./phone/link.js')]);
      if (generation !== id) return;
      link = window.BloomPhoneLink({
        onCode(pin) {
          show('Cancel','Enter this code on your phone within three minutes.', 'Pairing code', pin.slice(0,3)+' '+pin.slice(3));
        },
        onMatch(match) {
          show('Disconnect','Check the same number appears on your phone, then tap Share screen there.', 'Match number', match);
        },
        onVideo(stream) {
          onStream(stream);
          if (generation !== id) return;
          $('phonePanel').hidden = true;
          show('Stop mirroring','Waiting for your phone picture…');
          const video = $('mirrorPreview').querySelector('video');
          const ready = () => {
            if (generation === id) status.textContent = 'Phone connected. Open lyrics on your phone, then enter VR. Keep the phone unlocked.';
          };
          if (video?.readyState >= 2) ready();
          else video?.addEventListener('loadeddata',ready,{once:true});
        },
        onEnd:finish
      });
    } catch {
      if (generation === id) finish('Could not load pairing. Check your internet connection and reload the stage.');
    }
  };
  reset();
  return {stop:reset};
};
