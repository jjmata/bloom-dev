// The stage monitor can mirror a single user-selected browser tab or window.
(() => {
  'use strict';
  const dedicated=!!window.BloomTests?.share;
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
  setupMirror();

  // Only a user gesture can request a surface. Track lifetime is independent of the mic.
  function setupMirror(){
    const button=$('shareButton'),status=$('shareStatus');
    const devices=navigator.mediaDevices,deskButton=$('deskMirror');
    $('monitorHelp').textContent='Select Tab mirror and choose the Spotify tab before entering VR. Squeeze the left grip to try the alternate picture if the screen goes black. Exit VR to stop sharing.';
    if(typeof devices?.getDisplayMedia!=='function'){
      button.hidden=true;
      $('monitorHelp').hidden=true;
      status.textContent='This browser cannot share a tab or window with Bloom. Choose Original in Tests to use manual lyrics.';
      return;
    }
    let stream=null,video=null,feed=null,request=0,pending=false;
    const hint='Choose the Spotify tab if available. Video stays on this device. Protected content may appear blank.';
    deskButton.hidden=false;
    function show(label,message='',sharing=false){
      $('shareLabel').textContent=deskButton.textContent=label;
      status.textContent=message;status.hidden=!message;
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
          'This browser could not start a mirror. Try a different tab or window.');
      }
    };
  }
})();
