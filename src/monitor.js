// The stage monitor can show a single local tab/window or a paired phone.
(() => {
  'use strict';
  const phone=!!window.BloomTests?.phone;
  const dedicated=phone||!!window.BloomTests?.share;
  if(!dedicated&&typeof navigator.mediaDevices?.getDisplayMedia!=='function')return;
  const $=id=>document.getElementById(id);
  const tools=$('monitorTools');
  tools.hidden=false;
  tools.addEventListener('keydown',e=>{
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.stopPropagation();
  });
  // Keep the phone low and angled toward the singer, even when it rotates.
  const phoneStand={x:-.80,y:.56,z:-8.55,tilt:37,yaw:35};
  const portrait={...phoneStand,width:.36,height:.74};
  const landscape=phone
    ? {...phoneStand,width:.65,height:.37}
    : {x:-.94,y:.94,z:-8.33,width:1.30,height:.74,tilt:22,yaw:35};
  const monitor=window.BloomMonitor={fit:phone?portrait:landscape,live:false,get active(){return dedicated||this.live}};
  $('monitorHelp').hidden=false;
  function updateKeys(){
    for(const row of document.querySelectorAll('.lyricKey'))row.hidden=monitor.active;
  }
  updateKeys();
  setupMirror();

  // Both video sources share one playback path. Its lifetime is independent of the mic.
  function setupMirror(){
    const button=$('shareButton'),status=$('shareStatus');
    const devices=navigator.mediaDevices,deskButton=$('deskMirror');
    if(!phone&&typeof devices?.getDisplayMedia!=='function'){
      button.hidden=true;
      $('monitorHelp').hidden=true;
      status.textContent='This browser cannot share a tab or window with Bloom. Choose Original in Tests to use manual lyrics.';
      return;
    }
    let stream=null,video=null,feed=null,request=0,pending=false,receiver=null,xrState='';
    const hint='Choose the Spotify tab if available. Video stays on this device. Protected content may appear blank.';
    function show(label,message='',sharing=false){
      $('shareLabel').textContent=deskButton.textContent=label;
      status.textContent=message;status.hidden=!message;
      tools.classList.toggle('sharing',sharing);
      tools.classList.toggle('compact',!dedicated&&!message);
    }
    const release=s=>s?.getTracks().forEach(t=>t.stop());
    function detach(reason){
      request++;
      pending=false;
      feed?.close(reason);feed=null;
      if(video){
        video.onerror=video.onresize=null;
        video.pause();video.srcObject=null;video.remove();
      }
      release(stream);stream=video=monitor.source=null;
      if(phone)monitor.fit=portrait;
      monitor.live=false;updateKeys();monitor.changed?.();monitor.invalidate?.();
    }
    function stop(message='',reason='Stopped'){
      if(pending||stream)detach(reason);
      else if(!phone)return;
      if(phone)receiver.stop(message);
      else show('Tab mirror',message||(dedicated?hint:''));
    }
    // Keep the full screen visible. Swap the mesh only when orientation changes.
    function fitPhone(){
      const w=monitor.source?.displayWidth||video.videoWidth;
      const h=monitor.source?.displayHeight||video.videoHeight;
      if(w&&h)monitor.fit=h>w?portrait:landscape;
    }
    monitor.stop=()=>{xrState='';stop('','VR ended')};
    monitor.xrState=state=>{xrState=state;feed?.xrState(state)};
    monitor.tick=()=>{feed?.tick();if(phone&&video)fitPhone()};
    monitor.toggleCopy=()=>feed?.toggleCopy();
    monitor.onUpload=()=>feed?.onUpload();
    monitor.failed=()=>feed?.failed();
    window.addEventListener('pagehide',()=>stop('','Page closed'));

    function attach(chosen,id){
      stream=chosen;
      const track=stream.getVideoTracks()[0];
      const valid=track&&track.readyState!=='ended'&&
        (phone?stream.getTracks().length===1:track.getSettings?.().displaySurface!=='monitor');
      if(!valid){
        stop(phone?'The phone did not send a single live video track. Pair again.':
          'Select a single tab or window. Full-screen sharing is disabled.');return;
      }
      const finish=reason=>{
        if(id!==request)return;
        const message=reason==='Source ended'?'The browser ended sharing.':
          reason==='Hidden timeout'?'Sharing ended while the headset was inactive.':
          phone?'Could not display this phone screen. Pair again.':'Could not display this source. Try a smaller tab or window.';
        stop(message,reason);
      };
      track.addEventListener('ended',()=>finish('Source ended'),{once:true});
      video=document.createElement('video');video.muted=true;video.playsInline=true;
      video.disablePictureInPicture=true;video.disableRemotePlayback=true;
      $('mirrorPreview').append(video);
      if(phone)video.onresize=fitPhone;
      video.srcObject=stream;
      const result=$('mirrorReport');
      result.hidden=true;
      feed=window.createMirrorFeed({monitor,track,video,finish,report:text=>{
        result.textContent=text;result.hidden=false;
      }});
      if(xrState)feed.xrState(xrState);
      pending=false;monitor.live=true;
      updateKeys();monitor.changed?.();monitor.invalidate?.();
    }
    if(phone){
      $('monitorHelp').textContent='Pair your phone before entering VR. Keep its screen unlocked. Squeeze the left grip to try the alternate picture. Exit VR to end sharing.';
      receiver=window.createPhoneReceiver({
        onStream(chosen){
          if(stream){if(chosen!==stream)release(chosen);return}
          try{attach(chosen,++request)}
          catch{stop('Could not display this phone screen. Pair again.')}
        },
        onStop(){if(stream)detach('Phone disconnected')}
      });
      return;
    }

    $('monitorHelp').textContent='Select Tab mirror and choose the Spotify tab before entering VR. Squeeze the left grip to try the alternate picture if the screen goes black. Exit VR to stop sharing.';
    deskButton.hidden=false;
    show('Tab mirror',dedicated?hint:'');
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
        attach(chosen,id);
        if(id===request)show('Stop sharing','Video only. If the picture goes black, squeeze the left grip. Exit VR to stop sharing, then open ? for the mirror report.',true);
      }catch(e){
        if(id!==request)return;
        stop(e.name==='NotAllowedError'||e.name==='AbortError'?'No window shared. Permission was declined or the picker was closed.':
          'This browser could not start a mirror. Try a different tab or window.');
      }
    };
  }
})();
