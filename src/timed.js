// The headset owns the lyric clock. Music continues independently in its own app.
(function(G){
 'use strict';
 const headings={ready:'READY',playing:'PLAYING',paused:'PAUSED',ended:'FINISHED'};
 const actions={ready:'Start lyrics',playing:'Pause',paused:'Resume',ended:'Restart'};
 const help={
  ready:'Left grip to start on the first word',
  playing:'Left grip to pause     ·     A +0.25 s     B −0.25 s',
  paused:'Left grip to resume     ·     Right stick to change lines',
  ended:'Left grip to restart'
 };
 function draw(cues,{state,index},notice){
  const canvas=document.createElement('canvas');
  canvas.width=1280;canvas.height=640;
  const g=canvas.getContext('2d'),bg=g.createLinearGradient(0,0,310,690);
  bg.addColorStop(0,'#291928');bg.addColorStop(.55,'#140f19');bg.addColorStop(1,'#0d0a10');
  g.fillStyle=bg;g.fillRect(0,0,1280,640);
  g.textBaseline='middle';
  function font(size,weight){g.font=weight+' '+size+'px system-ui, -apple-system, Arial, sans-serif'}
  function label(text,x,y,size,ink,align='center'){
   font(size,600);g.fillStyle=ink;g.textAlign=align;g.fillText(text,x,y,1160);
  }
  function lyric(text,y,size,ink,weight){
   if(!text)return;
   font(size,weight);
   let rows=[text];
   if(g.measureText(text).width>1150){
    const mid=Math.floor(text.length/2),left=text.lastIndexOf(' ',mid),right=text.indexOf(' ',mid);
    const split=right<0||(left>=0&&mid-left<=right-mid)?left:right;
    if(split>0)rows=[text.slice(0,split),text.slice(split+1)];
   }
   const longest=Math.max(...rows.map(row=>g.measureText(row).width));
   size=Math.max(16,Math.min(size,Math.floor(size*1150/longest)));
   font(size,weight);g.fillStyle=ink;g.textAlign='center';
   rows.forEach((line,i)=>g.fillText(line,640,y+(i-(rows.length-1)/2)*size*1.1,1150));
  }
  const accent=state==='playing'?'#94f3ce':'#ffb8d3';
  g.fillStyle=accent;g.beginPath();g.arc(68,66,10,0,2*Math.PI);g.fill();
  label(cues.length?headings[state]:'NO LYRICS',97,67,35,accent,'left');
  label(cues.length?(index+1)+'   /   '+cues.length:'',1222,67,35,'#dfd4de','right');
  g.fillStyle='#51404e';g.fillRect(58,116,1164,2);
  lyric(cues[index]?.text||'Load lyrics at the desk',245,94,'#fffaf5',700);
  lyric(cues[index+1]?.text,423,59,'#ffb8d3',500);
  if(cues.length)label(notice||help[state],640,547,35,notice?'#94f3ce':'#d5cbd5');
  return canvas;
 }

 G.createTimedLyrics=function({$,redraw,demo}){
  const {parse,createClock}=G.BloomTimeline;
  const text=$('cueText'),pace=$('cueSeconds');
  const fit={x:-.94,y:.94,z:-8.33,width:1.30,height:.65,tilt:22,yaw:35,guide:true,progress:0};
  let cues,clock,snapshot,canvas,notice='',expires=0,seconds=-1;
  function card(){return canvas||(canvas=draw(cues,snapshot,notice))}
  function refresh(){
   const {index,state}=snapshot,empty=!cues.length;
   $('timePrev').disabled=$('previewPrev').disabled=index<=0;
   $('timeNext').disabled=$('previewNext').disabled=index>=cues.length-1;
   $('timePlay').disabled=$('timeReset').disabled=empty;
   $('timeBack').disabled=$('timeAhead').disabled=state==='ready'||state==='ended';
   $('timePlay').textContent=actions[state];
   $('timeHint').textContent=empty?'Load lyrics or try the sample.':
    state==='ready'?'Start on the first word of the selected line. In VR, squeeze the left grip.':
    state==='ended'?'The lyrics have ended. Restart on the first word.':
    'Use A or B in VR to adjust timing. The music plays independently.';
   $('previewCount').textContent=(empty?0:index+1)+' / '+cues.length;
   if($('desk').open&&!$('lyricView').hidden)$('cuePreview').replaceChildren(card());
   redraw();
  }
  function update(next,message=''){
   const changed=!snapshot||snapshot.index!==next.index||snapshot.state!==next.state||message!==notice;
   snapshot=next;notice=message;
   fit.progress=cues.length?next.progress:-1;
   if(seconds!==Math.floor(next.position)){
    seconds=Math.floor(next.position);
    $('timeValue').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
   }
   if(changed){canvas=null;refresh()}
   else if(next.state==='playing')redraw();
  }
  function tick(){
   if(snapshot.state!=='playing'&&!notice)return;
   const now=performance.now(),next=clock.read(now);
   update(next,now<expires&&next.state!=='ended'?notice:'');
  }
  function toggle(){update(clock.toggle(performance.now()))}
  function reset(){update(clock.reset())}
  function step(n){
   const now=performance.now(),current=clock.read(now),target=current.index+n;
   if(target>=0&&target<cues.length)update(clock.seek(target,now));
  }
  function nudge(delta){
   const now=performance.now(),current=clock.read(now);
   if(current.state!=='playing'&&current.state!=='paused')return;
   const next=clock.nudge(delta,now);
   expires=now+950;
   const change=next.position-current.position;
   update(next,change?(change>0?'+':'−')+Math.abs(change).toFixed(2)+' s':'First line');
  }
  function load(value,sample=false){
   const parsed=parse(value,Number(pace.value));
   cues=parsed.cues;clock=createClock(cues);snapshot=null;
   const timed=parsed.format==='lrc';
   $('timeFormat').textContent=sample?'Sample':!cues.length?'Empty':timed?'LRC':'Plain text';
   $('cuePace').hidden=timed||!cues.length;
   $('paceLabel').textContent=pace.value+' s';
   const status=!cues.length?'Add lyrics or try the sample.':
    cues.length+(cues.length===1?' line':' lines')+(timed?' with timestamps.':' at a steady pace.');
   $('cueMessage').textContent=[status,parsed.warning].filter(Boolean).join(' ');
   reset();
  }
  function sample(){
   const times=['00.00','03.25','06.50','09.50','13.00','16.25','19.50','23.00'];
   text.value=demo.map((line,i)=>'[00:'+times[i]+'] '+line).join('\n');
   load(text.value,true);
  }
  $('cueIntro').textContent='Paste your own or licensed lyrics. Use [mm:ss.xx] timestamps or one line per cue. Lyrics stay on this page.';
  $('cueDirections').textContent='Play music separately. Squeeze the left grip on the first word of the selected line. Use the right stick to skip lines and A or B to fine-tune timing.';
  $('showCues').textContent='Timed lyrics';
  $('showScreenLabel').hidden=true;
  $('timingHelp').hidden=false;
  $('cueImport').textContent='Import .lrc or .txt';
  $('cueFile').accept='.lrc,.txt,text/plain';
  pace.oninput=()=>load(text.value);
  $('timePrev').onclick=()=>step(-1);$('timeNext').onclick=()=>step(1);
  $('timeBack').onclick=()=>nudge(-.25);$('timeAhead').onclick=()=>nudge(.25);
  $('timePlay').onclick=toggle;$('timeReset').onclick=reset;
  sample();
  return {tick,toggle,nudge,reset,step,refresh,card,fit,load,sample,get count(){return cues.length}};
 };
})(globalThis);
