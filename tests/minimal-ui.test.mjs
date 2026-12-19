import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Interface} from '../src/platform/ui.js';
import {World} from '../src/game/world.js';

// A small DOM contract fixture, kept dependency-free like the game.
function fixture(){
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const elements=new Map();
  const create=()=>({
    hidden:false,inert:false,children:[],style:{},attrs:{},classes:new Set(),
    setAttribute(key,value){this.attrs[key]=String(value);},
    focus(){document.activeElement=this;},
    replaceChildren(){this.children=[];},
    append(el){this.children.push(el);},
    classList:{remove(){},add(){}}
  });
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))elements.set(id,create());
  const get=id=>elements.get(id)||null;
  const hud=get('hull');
  hud.children=Array.from({length:5},()=>({classList:{toggle(name,on){this[name]=on;}}}));
  const pulse=get('pulse'),meter=create();pulse.querySelector=()=>meter;
  const dialog=get('dialog');dialog.dataset={};
  let dynamic=[];
  Object.defineProperty(dialog,'innerHTML',{set(markup){
    for(const id of dynamic)elements.delete(id);
    dynamic=[];
    for(const [,id] of markup.matchAll(/\bid="([^"]+)"/g)){elements.set(id,create());dynamic.push(id);}
    this.markup=markup;
  }});
  dialog.querySelector=selector=>selector==='.primary'?(get('resume')||get('retry')):get('d-close');
  globalThis.document={body:{dataset:{}},getElementById:get};
  globalThis.matchMedia=()=>({matches:false});
  const calls=[];
  const profile={best:1000,scores:[1000],settings:{steering:'thrust',muted:false,volume:70,camera:'static',quality:'high',bloom:true,shake:true,reduced:false}};
  const actions=Object.fromEntries(['start','pause','pulse','resume','end','back','mute','settings'].map(key=>[key,()=>calls.push(key)]));
  const ui=new Interface(profile,actions);
  return {html,get,ui,profile,calls,meter};
}
test('minimal UI has one entry action, no page chrome, and a playable five-point HUD',()=>{
  const {html,get,ui,calls,meter}=fixture();
  assert.doesNotMatch(html,/<(?:header|footer|nav)\b/i);
  assert.equal(html.match(/id="launch"/g).length,1);
  ui.setScene('menu');assert.equal(get('home').hidden,false);assert.equal(get('hud').hidden,true);
  get('launch').onclick();assert.deepEqual(calls,['start']);
  ui.setScene('play');assert.equal(get('home').hidden,true);assert.equal(get('hud').hidden,false);
  const w=new World(3);ui.tick(w,0,true);
  assert.equal(get('score').textContent,'000000');assert.equal(get('hull').attrs['aria-label'],'5 hull points');
  assert.ok(get('hull').children.every(el=>!el.classList.empty));
  get('pulse').onclick();assert.equal(calls.at(-1),'pulse');
  w.pulse();ui.tick(w,0,true);assert.equal(get('pulse').disabled,true);assert.equal(meter.style.transform,'scaleX(0)');
});
test('pause keeps settings available while results offer direct replay',()=>{
  const {get,ui,calls}=fixture();
  ui.setScene('play');get('pause-btn').onclick();assert.equal(calls.at(-1),'pause');
  ui.setScene('pause');ui.open('pause');
  assert.equal(get('hud').inert,true);assert.equal(get('screen').inert,true);
  assert.equal(document.activeElement,get('resume'));
  get('p-settings').onclick();assert.ok(get('opt-camera'));assert.ok(get('opt-steering'));
  get('d-close').onclick();assert.equal(calls.at(-1),'back');
  ui.open('pause');get('resume').onclick();assert.equal(calls.at(-1),'resume');
  ui.setScene('play');assert.equal(get('screen').inert,false);
  const w=new World(3);w.score=1000;
  ui.setScene('results');ui.results(w,1000);
  assert.match(get('dialog').markup,/Game over/);assert.match(get('dialog').markup,/001000/);
  assert.equal(document.activeElement,get('retry'));get('retry').onclick();assert.equal(calls.at(-1),'start');
  ui.setScene('play');w.reset(3);ui.tick(w,0,true);
  assert.equal(get('score').textContent,'000000');assert.equal(get('hull').attrs['aria-label'],'5 hull points');
});
