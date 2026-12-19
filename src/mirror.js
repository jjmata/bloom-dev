// One already-authorized video track. No new picker, audio, recording or network.
// The XR render loop can outlive the browser's 2D video presentation loop.
window.createMirrorFeed = function(config) {
  'use strict';
  const {monitor,track,video,finish,report}=config;
  const now = () => performance.now();
  const waiting = {videoWidth:0,videoHeight:0,readyState:0};
  const stats = () => ({ms:0, mutedMs:0, direct:0, grabs:0, uploads:0, ticks:0, pausedMs:0, dark:0, checks:0});
  const focus=stats(), panel=stats();
  let state='', bucket=null, since=0, events=0, hidden=0, hiddenAt=0, hiddenTimer;
  let closed=false, silent=!!track.muted, frame=null, reader=null, grabber=null;
  let lastFrame=0, lastPlay=-Infinity, lastGrab=-Infinity, grabbing=false, failures=0;
  let videoBad=false, playing=false, epoch=0;
  const methods=new Set();
  let copyMode=false, buffer=null, probe=null, lastCopy=-Infinity, lastCheck=-Infinity;
  const sourceKind=track.getSettings?.().displaySurface;
  function surface(w,h,read=false){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d',{alpha:false,willReadFrequently:read});
  }
  // Dev diagnostics retain only counts of near-black inputs, never images.
  function checkSignal(input,t){
    if(!window.BloomTests||t-lastCheck<1000)return;
    lastCheck=t;
    try{
      probe??=surface(24,14,true);
      probe.drawImage(input,0,0,24,14);
      const data=probe.getImageData(0,0,24,14).data;
      bucket.checks++;
      for(let i=0;i<data.length;i+=4)if(Math.max(data[i],data[i+1],data[i+2])>12)return;
      bucket.dark++;
    }catch{lastCheck=Infinity}
    finally{probe?.clearRect(0,0,24,14)}
  }
  // An alternate upload path avoids handing a native video texture to WebGL.
  // The pink mark is drawn locally, so it remains visible even on a black input.
  function paintCopy(input,w,h,t){
    if(t-lastCopy<80)return;
    lastCopy=t;
    const scale=Math.min(1,1024/w,768/h);
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
    try{
      if(!buffer||buffer.label||buffer.canvas.width!==width||buffer.canvas.height!==height)
        buffer=surface(width,height);
      buffer.drawImage(input,0,0,width,height);
      buffer.fillStyle='#ffc2df';
      buffer.fillRect(0,0,Math.ceil(width*.07),Math.ceil(height*.014));
      monitor.fit.revision=(monitor.fit.revision||0)+1;
      monitor.source=buffer.canvas;
    }catch{toggleCopy()}
  }
  function waitingCard(label){
    if(!copyMode||buffer?.label===label&&monitor.source===buffer.canvas)return;
    try{
      buffer=surface(640,360);
      buffer.label=label;
      buffer.fillStyle='#17121f';buffer.fillRect(0,0,640,360);
      buffer.fillStyle='#ffc2df';buffer.fillRect(0,0,45,5);
      buffer.textAlign='center';buffer.font='32px sans-serif';
      buffer.fillText(label,320,185);
      monitor.source=buffer.canvas;
    }catch{toggleCopy()}
  }
  function toggleCopy(){
    if(!bucket||closed)return;
    copyMode=!copyMode;lastCopy=-Infinity;
    if(copyMode)methods.add('canvas');
    else{
      buffer=null;
      monitor.source=silent?waiting:frame||video;
    }
  }
  function count(t){
    if(bucket){
      const span=Math.max(0,t-since);
      bucket.ms+=span;
      if(silent)bucket.mutedMs+=span;
      if(video.paused)bucket.pausedMs+=span;
    }
    since=t;
  }
  function describe(label,b){
    const sec=ms=>(ms/1000).toFixed(1)+'s';
    return label+' '+sec(b.ms)+' · '+b.ticks+' XR frames\n'+
      b.direct+' direct · '+b.grabs+' snapshots · '+b.uploads+' uploads\n'+
      'Source muted '+sec(b.mutedMs)+' · Preview paused '+sec(b.pausedMs)+
      (b.checks?'\nBlack samples '+b.dark+' / '+b.checks:'');
  }
  function close(reason){
    if(closed)return;
    closed=true;epoch++;
    clearTimeout(hiddenTimer);
    count(now());
    cancelReader();
    frame?.close();frame=grabber=buffer=probe=null;
    track.removeEventListener('mute',onMute);
    track.removeEventListener('unmute',onUnmute);
    video.onerror=null;
    monitor.source=null;
    if(state){
      const source=({browser:'Tab',window:'Window'})[sourceKind]||'Video';
      const lines=[source+' mirror · '+(Array.from(methods).join(' / ')||'preview'),
        describe('In VR',focus)];
      if(panel.ms||panel.ticks)lines.push(describe('Switcher',panel));
      lines.push('Mute events '+events+' · Hidden '+hidden+' · '+reason);
      report(lines.join('\n'));
    }
  }
  function resume(){
    if(closed||silent||state==='hidden'||videoBad||playing)return;
    lastPlay=now();playing=true;
    try{
      Promise.resolve(video.play()).catch(e=>{
        if(!state&&!closed&&!silent&&e.name!=='AbortError')finish('Video unavailable');
      }).finally(()=>{playing=false});
    }catch{playing=false;videoBad=true}
  }
  function onMute(){
    count(now());silent=true;events++;
    // Do not replace the last valid texture with a temporary blank signal.
    monitor.source=waiting;
  }
  function onUnmute(){
    count(now());silent=false;
    if(state!=='hidden'){monitor.source=frame||video;resume()}
  }
  function present(next,kind){
    if(closed||silent||track.muted||state==='hidden'){next.close();return}
    frame?.close();frame=next;
    if(!copyMode)monitor.source=frame;
    if(bucket)bucket[kind]++;
  }
  function cancelReader(){
    const old=reader;reader=null;
    if(old)old.cancel().catch(()=>{});
  }
  async function readFrames(active){
    try{
      while(active===reader){
        const {done,value}=await active.read();
        if(done)break;
        if(active!==reader){value.close();break}
        lastFrame=now();
        present(value,'direct');
      }
    }catch{
      // A driver may expose the API but reject a display track.
    }finally{
      if(reader===active)reader=null;
      active.releaseLock();
    }
  }
  function beginXR(){
    lastFrame=now();
    if(typeof window.MediaStreamTrackProcessor==='function'){
      try{
        const processor=new window.MediaStreamTrackProcessor({track,maxBufferSize:1});
        reader=processor.readable.getReader();
        methods.add('direct');readFrames(reader);
      }catch{}
    }
    if(typeof window.ImageCapture==='function'){
      try{grabber=new window.ImageCapture(track)}catch{}
    }
    if(!reader&&!grabber)methods.add('preview');
  }
  // Only sample the same live track if direct frames aren't arriving.
  // At most one snapshot can be in flight, and a late result cannot take
  // precedence over a newer direct frame or survive a visibility change.
  async function grab(t){
    const current=epoch;
    grabbing=true;lastGrab=t;methods.add('snapshot');
    try{
      const bitmap=await grabber.grabFrame();
      if(current!==epoch||closed||(reader&&lastFrame>=t))bitmap.close();
      else{present(bitmap,'grabs');failures=0}
    }catch{
      if(current===epoch&&++failures>=3)grabber=null;
    }finally{grabbing=false}
  }
  function preview(){
    if(videoBad){finish('Video unavailable');return}
    if(frame){frame.close();frame=null}
    if(!copyMode||!buffer)monitor.source=video;
    methods.add('preview');
    if(video.paused)resume();
  }
  function tick(){
    if(closed||!bucket)return;
    const t=now();
    count(t);bucket.ticks++;
    if(track.readyState==='ended'){finish('Source ended');return}
    if(!!track.muted!==silent){if(track.muted)onMute();else onUnmute()}
    if(silent){waitingCard('Shared video paused');return}
    if(video.paused&&t-lastPlay>1200)resume();
    const input=frame||video;
    const w=input.displayWidth||input.width||input.videoWidth;
    const h=input.displayHeight||input.height||input.videoHeight;
    if(w&&h&&(frame||video.readyState>=2)){
      checkSignal(input,t);
      if(copyMode)paintCopy(input,w,h,t);
    }else waitingCard('Waiting for video');
    if(reader&&t-lastFrame<1250)return;
    if(grabber){
      if(!grabbing&&t-lastGrab>=80)grab(t);
      // A frozen grabFrame promise must never freeze rendering.
      if(!grabbing||t-lastGrab<1400)return;
      grabber=null;epoch++;
    }
    if(videoBad||(frame&&video.readyState>=2&&!video.paused))preview();
  }
  function xrState(next){
    if(closed||state===next)return;
    const t=now();count(t);epoch++;lastCheck=-Infinity;lastCopy=-Infinity;
    if(!state)beginXR();
    if(state==='hidden'){
      clearTimeout(hiddenTimer);
      if(t-hiddenAt>=15000){finish('Hidden timeout');return}
      track.enabled=true;
    }
    state=next;
    bucket=next==='visible'?focus:next==='visible-blurred'?panel:null;
    if(next==='hidden'){
      // No usable video while fully hidden. Allow short headset transitions
      // without discarding the user's source selection.
      hidden++;hiddenAt=t;track.enabled=false;
      monitor.source=waiting;
      hiddenTimer=setTimeout(()=>{if(!closed&&state==='hidden')finish('Hidden timeout')},15000);
    }else if(!silent){
      monitor.source=frame||video;
      if(video.paused)resume();
    }
  }
  function failed(){
    if(closed)return;
    if(copyMode&&monitor.source===buffer?.canvas){toggleCopy();return}
    if(frame){
      // A rejected VideoFrame may still work through ImageBitmap or video.
      if('displayWidth' in frame)cancelReader();
      else{grabber=null;epoch++}
      preview();
    }else finish('Upload failed');
  }
  track.addEventListener('mute',onMute);
  track.addEventListener('unmute',onUnmute);
  video.onerror=()=>{
    videoBad=true;
    if(!reader&&!grabber)finish('Video unavailable');
  };
  monitor.source=silent?waiting:video;
  resume();
  return {tick,xrState,toggleCopy,failed,close,onUpload(){if(bucket&&!closed)bucket.uploads++}};
};
