// Sample short windows throughout the decoded theme. Goertzel bins measure
// note energy across four octaves, then compare centered major/minor profiles.
export function themeKey(buffer){
  const samples=buffer.getChannelData(0),rate=buffer.sampleRate;
  const stride=Math.max(1,Math.floor(rate/5000)),n=Math.floor(.36*rate/stride);
  if(samples.length<n*stride)return null;
  const chroma=new Float64Array(12),frame=new Float32Array(n);
  const bins=Array.from({length:48},(_,i)=>2*Math.cos(2*Math.PI*65.4064*2**(i/12)*stride/rate));
  for(let k=0;k<48;k++){
    const start=Math.floor((samples.length-n*stride)*(k+.5)/48);
    for(let j=0;j<n;j++){
      let sum=0;
      for(let m=0;m<stride;m++)sum+=samples[start+j*stride+m];
      frame[j]=sum*(1-Math.cos(2*Math.PI*j/n));
    }
    for(let i=0;i<bins.length;i++){
      const a=bins[i];let x=0,y=0;
      for(let j=0;j<n;j++){const next=frame[j]+a*x-y;y=x;x=next;}
      chroma[i%12]+=Math.sqrt(Math.max(0,x*x+y*y-a*x*y));
    }
  }
  const profiles=[
    [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],
    [6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17]
  ];
  let best=0,key=null;
  for(const [mode,profile] of profiles.entries()){
    const mean=profile.reduce((a,b)=>a+b)/12;
    const norm=Math.sqrt(profile.reduce((a,b)=>a+(b-mean)**2,0));
    for(let root=0;root<12;root++){
      const score=profile.reduce((a,b,i)=>a+(b-mean)*chroma[(root+i)%12],0)/norm;
      if(score>best){best=score;key={root,minor:mode===1};}
    }
  }
  return key;
}

// Gesture-unlocked signal path. Short voices disconnect on completion.
export class Synth {
  constructor(settings){this.settings=settings;this.voices=new Set();this.last={};this.key={root:0,minor:false};}
  tune(hz){
    const {root,minor}=this.key;
    const scale=minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
    const midi=69+12*Math.log2(hz/440);
    let note=Math.round(midi);
    if(!scale.includes((note-root+120)%12))note+=midi>note?1:-1;
    return 440*2**((note-69)/12);
  }
  start(){
    // Browsers may suspend the context until a trusted gesture.
    this.gestures=new AbortController();
    const resume=()=>{
      this.unlock();
      if(this.ctx?.state==='running')this.gestures.abort();
    };
    for(const type of ['pointerdown','keydown','touchend','click'])
      window.addEventListener(type,resume,{capture:true,signal:this.gestures.signal});
    resume();
  }
  unlock(){
    if(!this.ctx){
      const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
      this.ctx=new C();const c=this.ctx;
      this.master=c.createGain();const limiter=c.createDynamicsCompressor();
      limiter.threshold.value=-14;limiter.ratio.value=7;this.master.connect(limiter);limiter.connect(c.destination);
      this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
      const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      this.drone=c.createOscillator();this.drone.type='sine';this.drone.frequency.value=43.65;
      this.air=c.createGain();this.air.gain.value=0;this.drone.connect(this.air);this.air.connect(this.master);this.drone.start();
      this.master.gain.value=0;
      this.volume();
      this.music=c.createGain();this.music.gain.value=.68;this.music.connect(this.master);
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    if(!this.track && !this.loading)this.startTheme();
  }
  async startTheme(){
    // One decoded buffer loops independently of run resets and menu transitions.
    const c=this.ctx;
    this.loading=true;
    try{
      const response=await fetch(new URL('../audio/ThemeSong.mp3',import.meta.url));
      if(!response.ok)throw new Error('Theme HTTP '+response.status);
      const buffer=await c.decodeAudioData(await response.arrayBuffer());
      if(c.state==='closed')return;
      const track=c.createBufferSource();
      track.buffer=buffer;track.loop=true;track.connect(this.music);track.start();
      this.track=track;
      const key=themeKey(buffer);
      if(key){
        this.key=key;
        this.drone.frequency.setTargetAtTime(this.tune(this.ambientState==='well'?38.89:43.65),c.currentTime,.1);
      }
    }catch(error){console.warn('Theme playback unavailable',error);}
    finally{this.loading=false;}
  }
  volume(){
    if(this.ctx)this.master.gain.setTargetAtTime(this.settings.muted?0:.46*this.settings.volume/100,this.ctx.currentTime,.02);
  }
  ambience(active,well){
    if(!this.ctx)return;
    const state=active?(well?'well':'flight'):'idle';
    if(this.ambientState===state)return;
    this.ambientState=state;
    this.air.gain.setTargetAtTime(active&&well?.047:0,this.ctx.currentTime,.32);
    this.drone.frequency.setTargetAtTime(this.tune(well?38.89:43.65),this.ctx.currentTime,.25);
  }
  tone(from,to,len,amp,wave='sine',delay=0,pan=0){
    const c=this.ctx;if(!c || this.settings.muted || this.voices.size>64)return;
    const t=c.currentTime+delay,g=c.createGain(),p=c.createStereoPanner();p.pan.value=Math.max(-.8,Math.min(.8,pan));
    const hiss=wave==='noise'||wave==='band',src=hiss?c.createBufferSource():c.createOscillator();
    let envelope=src,filter;
    if(hiss){src.buffer=this.noise;filter=c.createBiquadFilter();filter.type=wave==='band'?'bandpass':'lowpass';filter.Q.value=wave==='band'?1.4:.7;src.connect(filter);envelope=filter;}
    else src.type=wave;
    if(!hiss){from=this.tune(from);to=this.tune(to);}
    const freq=hiss?filter.frequency:src.frequency;
    freq.setValueAtTime(from,t);freq.exponentialRampToValueAtTime(Math.max(15,to),t+len);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp,t+(hiss?.0015:.004));
    g.gain.exponentialRampToValueAtTime(amp*.26,t+len*.32);
    g.gain.exponentialRampToValueAtTime(.0001,t+len);
    envelope.connect(g);g.connect(p);p.connect(this.master);if(hiss)src.start(t,Math.random()*(1-len));else src.start(t);src.stop(t+len+.012);this.voices.add(src);
    src.onended=()=>{this.voices.delete(src);src.disconnect();filter?.disconnect();g.disconnect();p.disconnect();};
  }
  chirp(){this.tone(620,610,.12,.1);this.tone(1246,1240,.065,.035);}
  event(e){
    if(!this.ctx || this.settings.muted)return;
    const t=this.ctx.currentTime,pan=(e.x||0)/60;
    const key=e.type==='burst'&&e.kind==='well'?'collapse':e.type;
    if(t-(this.last[key]??-1)<({shot:.035,arrive:.13,impact:.045,burst:.045,flux:.065,wall:.2}[key]??0))return;
    this.last[key]=t;
    const tone=(f,to,d,v,w='sine',delay=0)=>this.tone(f,to,d,v,w,delay,pan);
    // Vary the attack and resonance together while keeping musical cues in tune.
    const pitch=.94+Math.random()*.12;
    const hit=(f,to,d,v,w='sine',delay=0)=>{
      const jitter=w==='noise'||w==='band'?pitch:1;
      tone(f*jitter,to*jitter,d,v*(.9+.2*Math.random()),w,delay);
    };
    const chime=(f,v,delay=0)=>{
      f=this.tune(f);
      tone(f,f,.34,v,'sine',delay);
      tone(f*2,f*2,.13,v*.26,'sine',delay);
      tone(3400,1300,.039,v*.33,'band',delay);
    };
    switch(key){
      case 'shot':{
        const tier=e.tier||0;
        hit(4900,1300,.035,.16,'band');
        hit(195+tier*16,71,.105,.19,'triangle');
        hit(1450+tier*220,320,.15,.14,'noise',.006);
        hit(510+tier*61,225,.115,.055,'sine',.012);
        break;
      }
      case 'impact':
        hit(5300,810,.068,.23,'noise');hit(310,89,.12,.16);
        hit(1250,1160,.13,.046,'sine',.007);break;
      case 'wall':hit(2400,780,.085,.056,'band');break;
      case 'burst':
        hit(6100,510,.074,.24,'noise');
        hit(e.kind==='spinner'?184:132,46,.28,.29);
        hit(1060,95,.41,.48,'noise',.012);
        hit(3200,540,.16,.13,'band',.04+Math.random()*.045);break;
      case 'pulse':
        hit(4700,370,.21,.46,'noise');hit(117,32,1.12,.67);
        hit(1300,95,.96,.7,'noise',.025);hit(340,2200,.68,.2,'band',.1);break;
      case 'collapse':case 'death':{
        const delay=key==='collapse'?.18:0;
        if(delay)hit(240,3900,.24,.42,'band');
        hit(139,32,.93,.64,'sine',delay);
        hit(3600,90,.93,.65,'noise',delay);
        hit(600,120,.75,.4,'band',delay+.09);
        hit(85,39,.72,.27,'triangle',delay+.15);break;
      }
      case 'damage':
        hit(3100,220,.23,.44,'noise');hit(176,51,.32,.41,'triangle');
        hit(630,430,.21,.12,'band',.055);break;
      case 'lock':chime(440,.13);chime(554,.13,.13);break;
      case 'arrive':hit(e.kind==='well'?680:1600,240,.24,.11,'band');break;
      case 'flux':chime(784+(e.mult||1)*44,.065);break;
      case 'heal':chime(660,.16);chime(990,.15,.09);break;
      case 'upgrade':{
        const base=440*2**((this.key.root-9)/12);
        [0,this.key.minor?3:4,7,12].forEach((n,i)=>chime(base*2**(n/12),.14,i*.07));break;
      }
      case 'sector':chime(220,.105);chime(330,.09,.12);break;
    }
  }
  dispose(){this.gestures?.abort();this.track?.stop();this.drone?.stop();this.ctx?.close().catch(()=>{});}
}
