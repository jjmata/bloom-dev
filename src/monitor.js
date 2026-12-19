// The frame stays in the XR room. Only its dimensions and pose are saved.
(() => {
  'use strict';
  const tests=window.BloomTests;
  if(tests?.timed)return;
  const dedicated=!!(tests?.frame||tests?.share);
  if(!dedicated&&typeof navigator.mediaDevices?.getDisplayMedia!=='function')return;
  const $=id=>document.getElementById(id);
  const tools=$('monitorTools');
  tools.hidden=false;
  tools.addEventListener('keydown',e=>{
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.stopPropagation();
  });
  const fit={x:-.94,y:.94,z:-8.33,width:1.30,height:.74,tilt:22,yaw:35};
  const monitor=window.BloomMonitor={fit,live:false,get active(){return dedicated||this.live}};
  $('monitorHelp').hidden=false;
  function updateKeys(){
    for(const row of document.querySelectorAll('.lyricKey'))row.hidden=monitor.active;
  }
  updateKeys();
  if(!tests?.frame){setupMirror();return}
  $('monitorHelp').textContent='Left grip switches between adjusting the frame and walking. When adjusting, move it with the left stick and resize with the right. Hold the left trigger for turn and depth on the left stick and tilt on the right.';
  const key='bloom-dev.window-frame.v1';
  const axes=[
    ['right','Across',-2.5,2.5],['up','Level',.32,2.2],['depth','Depth',.65,3],
    ['width','Width',.48,2.6],['height','Height',.28,1.6],
    ['yaw','Turn',-70,70],['tilt','Tilt',-25,65]
  ];
  const defaults={right:.045-fit.x,up:fit.y,depth:fit.z+9.665,width:fit.width,height:fit.height,yaw:fit.yaw,tilt:fit.tilt};
  const pose={...defaults},controls={};
  const note=$('fitNote');
  let saved=false,guide;
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(data&&axes.every(([name])=>Number.isFinite(data[name]))){
      for(const [name] of axes)pose[name]=data[name];
      saved=true;
    }
  }catch{}
  function drawGuide(){
    const sheet=document.createElement('canvas');
    sheet.width=1280;sheet.height=720;
    const c=sheet.getContext('2d');
    c.fillStyle='#110e19';c.fillRect(0,0,1280,720);
    c.strokeStyle='#ffadce';c.lineWidth=8;
    for(const x of [24,1256])for(const y of [24,696]){
      c.beginPath();c.moveTo(x+(x===24?80:-80),y);c.lineTo(x,y);c.lineTo(x,y+(y===24?80:-80));c.stroke();
    }
    c.textAlign='center';c.fillStyle='#ffd5e6';c.font='italic 82px Georgia, serif';
    c.fillText('Fit your window',640,143);
    c.font='500 48px sans-serif';c.fillStyle='#fff7fc';
    c.fillText('Left stick moves  ·  Right stick resizes',640,271);
    c.fillText('Hold left trigger for angles and depth',640,354);
    c.font='44px sans-serif';c.fillStyle='#c7bbcf';
    c.fillText('Left stick turns and moves in or out',640,436);
    c.fillText('Right stick tilts up or down',640,499);
    c.font='bold 52px sans-serif';c.fillStyle='#ffc7dd';
    c.fillText('Left grip to lock',640,634);
    return sheet;
  }
  function apply(){
    for(const [name,,lo,hi] of axes)pose[name]=Math.min(hi,Math.max(lo,pose[name]));
    pose.up=Math.max(pose.up,.09+(pose.height/2+.03)*Math.cos(pose.tilt*Math.PI/180));
    Object.assign(fit,{x:.045-pose.right,y:pose.up,z:pose.depth-9.665,
      width:pose.width,height:pose.height,yaw:pose.yaw,tilt:pose.tilt});
    monitor.invalidate?.();
  }
  function sync(){
    for(const [name] of axes){
      const [input,out]=controls[name];
      input.value=pose[name];
      out.textContent=input.step==='1'?Math.round(pose[name])+'°':pose[name].toFixed(2)+' m';
    }
  }
  function expand(open){
    $('fitControls').hidden=!open;
    $('adjust').setAttribute('aria-expanded',String(open));
    $('adjust').textContent=open?'Hide sliders':(monitor.editing?'Adjust':'Fit frame');
  }
  function edit(on){
    monitor.editing=fit.guide=on;
    monitor.source=on?(guide||=drawGuide()):null;
    $('fitLock').hidden=!on;
    note.textContent=on?'Left grip locks the frame in VR. Position your Quest window over it.':'Frame locked. Left grip to adjust in VR.';
    sync();expand(false);monitor.invalidate?.();
  }
  monitor.toggle=()=>{
    if(!monitor.editing){edit(true);return}
    edit(false);
    try{localStorage.setItem(key,JSON.stringify(pose))}
    catch{note.textContent='Frame locked for this session. Storage unavailable.'}
  };
  function axis(v){return Math.abs(v)>.16?Math.sign(v)*(Math.abs(v)-.16)/.84:0}
  monitor.adjust=(sources,dt)=>{
    let lx=0,ly=0,rx=0,ry=0,angles=false;
    for(const c of sources){
      const pad=c.gamepad,a=pad?.axes;
      if(c.handedness==='left')angles=!!pad?.buttons?.[0]?.pressed;
      if(!a||a.length<2)continue;
      const j=a.length>=4?2:0;
      if(c.handedness==='left'){lx=axis(a[j]);ly=-axis(a[j+1])}
      if(c.handedness==='right'){rx=axis(a[j]);ry=-axis(a[j+1])}
    }
    if(!dt||!(lx||ly||rx||ry))return;
    if(angles){
      pose.yaw+=lx*dt*50;pose.depth+=ly*dt*.95;pose.tilt+=ry*dt*45;
    }else{
      pose.right+=lx*dt*.85;pose.up+=ly*dt*.7;
      pose.width+=rx*dt*.85;pose.height+=ry*dt*.7;
    }
    apply();
  };
  monitor.sync=sync;
  for(const [name,title,min,max] of axes){
    const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
    row.textContent=title;input.type='range';input.min=min;input.max=max;
    input.step=['yaw','tilt'].includes(name)?'1':'.01';
    input.id='fit-'+name;out.setAttribute('for',input.id);
    input.oninput=()=>{pose[name]=input.valueAsNumber;apply();sync()};
    controls[name]=[input,out];
    row.append(input,out);$('sliders').append(row);
  }
  $('adjust').onclick=()=>{if(!monitor.editing)edit(true);expand($('fitControls').hidden)};
  $('fitReset').onclick=()=>{Object.assign(pose,defaults);apply();sync()};
  $('fitLock').onclick=monitor.toggle;
  $('frameTools').hidden=false;apply();edit(!saved);

  // Only a user gesture can request a surface. Track lifetime is independent of the mic.
  function setupMirror(){
    const button=$('shareButton'),status=$('shareStatus'),fallback=$('frameFallback');
    const devices=navigator.mediaDevices,deskButton=$('deskMirror');
    $('shareTools').hidden=false;
    fallback.hidden=!dedicated;
    $('monitorHelp').textContent='Select Tab mirror and choose the Spotify tab before entering VR. Squeeze the left grip to try the alternate picture if the screen goes black. Exit VR to stop sharing.';
    if(typeof devices?.getDisplayMedia!=='function'){
      button.hidden=true;
      $('monitorHelp').hidden=true;
      status.textContent='This browser cannot share a tab or window with Bloom. You can still position a separate Quest window over a frame.';
      return;
    }
    fit.video=true;
    let stream=null,video=null,feed=null,request=0,pending=false;
    const hint='Choose the Spotify tab if available. Video stays on this device. Protected content may appear blank.';
    deskButton.hidden=false;
    function show(label,message='',sharing=false){
      $('shareLabel').textContent=deskButton.textContent=label;
      status.textContent=message;status.hidden=!message;
      fallback.hidden=!dedicated||sharing;
      tools.classList.toggle('sharing',sharing);
      tools.classList.toggle('compact',!dedicated&&!message);
    }
    show('Tab mirror',dedicated?hint:'');
    const release=s=>s?.getTracks().forEach(t=>t.stop());
    function stop(message='',reason='Stopped'){
      request++;
      if(!pending&&!stream)return;
      pending=false;
      feed?.close(reason);feed=null;
      if(video){
        video.onerror=null;
        video.pause();video.srcObject=null;video.remove();
      }
      release(stream);stream=video=monitor.source=null;
      monitor.live=false;updateKeys();monitor.changed?.();monitor.invalidate?.();
      show('Tab mirror',message||(dedicated?hint:''));
    }
    monitor.stop=()=>stop('','VR ended');
    monitor.xrState=state=>feed?.xrState(state);
    monitor.tick=()=>feed?.tick();
    monitor.toggleCopy=()=>feed?.toggleCopy();
    monitor.onUpload=()=>feed?.onUpload();
    monitor.failed=()=>feed?.failed();
    window.addEventListener('pagehide',()=>stop('','Page closed'));
    button.onclick=async()=>{
      if(pending||stream){stop();return}
      const id=++request;
      pending=true;
      show('Cancel sharing','Choose the Spotify tab or another window in the browser picker.',true);
      try{
        const chosen=await devices.getDisplayMedia({
          video:{displaySurface:'browser',frameRate:{ideal:24,max:30},width:{ideal:1280,max:1920}},
          audio:false,monitorTypeSurfaces:'exclude',selfBrowserSurface:'exclude'
        });
        if(id!==request){release(chosen);return}
        stream=chosen;
        const track=stream.getVideoTracks()[0];
        if(!track||track.readyState==='ended'||track.getSettings?.().displaySurface==='monitor'){
          stop('Select a single tab or window. Full-screen sharing is disabled.');return;
        }
        const finish=reason=>{
          if(id!==request)return;
          const message=reason==='Source ended'?'The browser ended sharing.':
            reason==='Hidden timeout'?'Sharing ended while the headset was inactive.':
            'Could not display this source. Try a smaller tab or window.';
          stop(message,reason);
        };
        track.addEventListener('ended',()=>finish('Source ended'),{once:true});
        video=document.createElement('video');video.muted=true;video.playsInline=true;
        video.disablePictureInPicture=true;video.disableRemotePlayback=true;
        $('mirrorPreview').append(video);
        video.srcObject=stream;
        const result=$('mirrorReport');
        result.hidden=true;
        feed=window.createMirrorFeed({monitor,track,video,finish,report:text=>{
          result.textContent=text;result.hidden=false;
        }});
        pending=false;monitor.live=true;
        updateKeys();monitor.changed?.();monitor.invalidate?.();
        show('Stop sharing','Video only. If the picture goes black, squeeze the left grip. Exit VR to stop sharing, then open ? for the mirror report.',true);
      }catch(e){
        if(id!==request)return;
        stop(e.name==='NotAllowedError'||e.name==='AbortError'?'No window shared. Permission was declined or the picker was closed.':
          'This browser could not start a mirror. Try a different tab or use Window frame.');
      }
    };
  }
})();
