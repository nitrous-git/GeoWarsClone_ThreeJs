import { clock,digits,PULSE_TIME,WEAPONS } from '../game/rules.js';
export const $=id=>document.getElementById(id);
const button=(id,label)=>'<button id="'+id+'">'+label+'</button>';
const titles=['I','II','III','IV','V','VI','VII','VIII','IX','X'];
export class Interface {
  constructor(profile,actions) {
    this.profile=profile;this.actions=actions;this.panel=null;this.toast=0;this.hudTime=0;
    this.dialog=$('dialog');this.layer=$('dialog-layer');
    $('launch').onclick=actions.start;$('pause-btn').onclick=actions.pause;$('pulse').onclick=actions.pulse;
    this.layer.onpointerdown=e=>{if(e.target===this.layer && ['settings','manual'].includes(this.panel))actions.back();};
    this.dialog.onkeydown=e=>{
      if(e.key!=='Tab')return;
      const focusable=[...this.dialog.querySelectorAll('button:not(:disabled),input,select')],first=focusable[0],last=focusable.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
    };
    this.refreshProfile();
  }
  refreshProfile(){
    const s=this.profile.settings;
    const steering=s.steering==='directional'?'WASD: move':'A/D: rotate · W: thrust';
    $('controls-hint').textContent=matchMedia('(pointer: coarse)').matches
      ?'Drag left to move · Drag right to shoot · Tap Nova pulse'
      :steering+' · Mouse / arrows: shoot · Space: pulse';
    if($('sound-btn')){
      $('sound-btn').textContent=s.muted?'Sound off':'Sound on';
      $('sound-btn').setAttribute('aria-pressed',!s.muted);
    }
  }
  setScene(state){
    document.body.dataset.view=state;
    $('home').hidden=state!=='menu';$('hud').hidden=state==='menu';
    $('notice').classList.remove('visible');$('notice').replaceChildren();this.toast=0;this.hudTime=0;
    this.close(false);
  }
  close(restore=true){
    this.panel=null;this.layer.hidden=true;this.dialog.innerHTML='';
    for(const el of [$('home'),$('hud'),$('screen')])el.inert=false;
    if(restore && this.returnFocus?.offsetParent)this.returnFocus.focus();
  }
  shell(name,title,body,close=true){
    if(this.layer.hidden)this.returnFocus=document.activeElement;
    this.panel=name;this.layer.hidden=false;this.dialog.dataset.panel=name;
    for(const el of [$('home'),$('hud'),$('screen')])el.inert=true;
    this.dialog.innerHTML=(close?'<button class="dialog-close" id="d-close" aria-label="Back">×</button>':'')+
      '<h2 id="dialog-title">'+title+'</h2>'+body;
    if(close)$('d-close').onclick=this.actions.back;
    (this.dialog.querySelector('.primary')||this.dialog.querySelector('button'))?.focus({preventScroll:true});
  }
  async fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{if($('fullscreen'))$('fullscreen').textContent='Fullscreen unavailable';}
  }
  open(name){
    const s=this.profile.settings;
    if(name==='manual'){
      const controls='<div class="entry"><b>Steering</b><kbd>'+(s.steering==='thrust'?'A / D rotate · W thrust':'W A S D move')+'</kbd></div><div class="entry"><b>Aim & fire</b><kbd>Mouse + LMB / Arrow keys</kbd></div><div class="entry"><b>Nova pulse</b><kbd>Space / RMB</kbd></div><div class="entry"><b>Switch camera</b><kbd>C</kbd></div><div class="entry"><b>Pause</b><kbd>Esc / P</kbd></div><p>Gamepad: left stick to move, right stick to shoot, bumper to pulse and Start to pause. Touch: drag on either half of the arena and tap Nova pulse.</p><p>Collect four gold flux shards to raise your multiplier. Hull damage resets it. Score unlocks weapons; health packs restore one hull point.</p>';
      this.shell(name,'Controls',controls);
    }else if(name==='settings'){
      const check=(key,label)=>'<div class="row"><label for="opt-'+key+'">'+label+'</label><input type="checkbox" id="opt-'+key+'" '+(s[key]?'checked':'')+'></div>';
      this.shell(name,'Settings',
        '<div class="row"><label for="opt-volume">Volume <small id="volume-value">'+s.volume+'%</small></label><input id="opt-volume" type="range" min="0" max="100" value="'+s.volume+'"></div>'+
        '<div class="row"><label for="opt-quality">Graphics</label><select id="opt-quality"><option value="high">High</option><option value="standard">Standard</option></select></div>'+
        '<div class="row"><label for="opt-steering">Steering</label><select id="opt-steering"><option value="thrust">Rotate + thrust</option><option value="directional">Directional WASD</option></select></div>'+
        '<div class="row"><label for="opt-camera">Camera</label><select id="opt-camera"><option value="static">Full arena</option><option value="follow">Follow player</option></select></div>'+
        check('bloom','Bloom')+check('shake','Camera shake')+check('reduced','Reduced effects'));
      $('opt-quality').value=s.quality;$('opt-steering').value=s.steering;$('opt-camera').value=s.camera;
      for(const key of ['volume','quality','steering','camera','bloom','shake','reduced']){
        const el=$('opt-'+key);el.oninput=()=>{
          s[key]=el.type==='checkbox'?el.checked:key==='volume'?Number(el.value):el.value;
          $('volume-value').textContent=s.volume+'%';this.actions.settings(key);
        };
      }
    }else if(name==='pause'){
      this.shell(name,'Paused',
        '<button class="primary" id="resume">Resume</button><div class="secondary">'+button('p-settings','Settings')+button('p-manual','Controls')+button('sound-btn','Sound')+button('fullscreen','Fullscreen')+button('exit','End run')+'</div>',false);
      $('resume').onclick=this.actions.resume;$('p-settings').onclick=()=>this.open('settings');$('p-manual').onclick=()=>this.open('manual');$('exit').onclick=this.actions.end;
      $('sound-btn').onclick=this.actions.mute;$('fullscreen').onclick=()=>this.fullscreen();
      this.refreshProfile();
    }
  }
  results(w,prior){
    this.shell('results','Game over',
      '<div class="result-score">'+digits(w.score)+'</div><div class="result-best">'+(w.score>prior?'NEW BEST':'BEST')+' <b>'+digits(this.profile.best)+'</b></div>'+
      '<button class="primary" id="retry">Replay</button>',false);
    $('retry').onclick=this.actions.start;
  }
  message(label,title,duration=1.5){
    const n=$('notice');n.replaceChildren(document.createTextNode(label));
    const h=document.createElement('strong');h.textContent=title;n.append(h);n.classList.add('visible');this.toast=duration;
  }
  tick(w,dt,force=false){
    if(this.toast>0){this.toast-=dt;if(this.toast<=0){$('notice').classList.remove('visible');$('notice').replaceChildren();}}
    this.hudTime-=dt;if(!force&&this.hudTime>0)return;this.hudTime=.08;
    $('score').textContent=digits(w.score);$('mult').textContent='×'+w.mult;$('time').textContent=clock(w.time);
    $('sector').textContent='Sector '+String(w.director.sector||1).padStart(2,'0');
    $('weapon').textContent=titles[w.tier]+' / '+WEAPONS[w.tier].name;$('flux').textContent=w.mult===9?'MAX':(w.chain%4)+' / 4';
    const h=$('hull');h.setAttribute('aria-label',w.player.hull+' hull '+(w.player.hull===1?'point':'points'));
    [...h.children].forEach((el,i)=>el.classList.toggle('empty',i>=w.player.hull));
    const cd=w.player.pulse;$('pulse-info').textContent=cd>0?cd.toFixed(1)+'s':'Ready · Space';
    $('pulse').disabled=cd>0;$('pulse').querySelector('span').style.transform='scaleX('+(1-cd/PULSE_TIME)+')';
  }
  stick(side,s){
    const el=$('touch-'+side);el.hidden=!s;if(!s)return;
    el.style.left=s.x+'px';el.style.top=s.y+'px';el.firstElementChild.style.transform='translate(calc(-50% + '+(s.dx*35)+'px),calc(-50% - '+(s.dy*35)+'px))';
  }
}
