import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';
import { ARENA, STEP } from '../src/game/rules.js';
import { SECTORS, SECTOR_DURATION, BEAT_INTERVAL } from '../src/game/director.js';

function at(w,sector,phase) {
  w.time=(sector-1)*SECTOR_DURATION+phase;
  w.director.step(w);
}
function sampleSector(sector) {
  const w=new World(17),bursts=[];
  for(let i=0;i<SECTOR_DURATION*60;i++){
    const t=i*STEP;
    at(w,sector,t);
    if(w.enemies.length){
      bursts.push({t,enemies:[...w.enemies]});
      w.enemies.length=0;
    }
  }
  return {name:w.events[0].name,bursts};
}
const total=result=>result.bursts.reduce((n,b)=>n+b.enemies.length,0);

test('normal sectors rotate all six original formation phrases between Stalker and Snake rushes',()=>{
  for(let i=0;i<6;i++){
    const mixed=sampleSector(i*2+1);
    assert.equal(mixed.name,SECTORS[i]);
    assert.ok(new Set(mixed.bursts.flatMap(b=>b.enemies.map(e=>e.type))).size>=3);
    assert.equal(sampleSector(i*2+2).name,i%2===0?'Stalker Rush':'Snake Rush');
  }
  assert.equal(sampleSector(13).name,SECTORS[0]);
});

test('every sector has eight beats with no extra delay between standard and rush sectors',()=>{
  const w=new World(17),times=[];
  for(let i=0;i<SECTOR_DURATION*60*16;i++){
    w.time=i*STEP;
    w.director.step(w);
    if(w.enemies.length){times.push(w.time);w.enemies.length=0;}
  }
  assert.equal(times.length,16*8);
  assert.ok(times[0]<.5);
  for(let i=1;i<times.length;i++){
    assert.ok(Math.abs(times[i]-times[i-1]-BEAT_INTERVAL)<=STEP+1e-8);
  }
});

test('every rush beat uses all four corners and distinct existing warning staggers',()=>{
  for(const [sector,type,expectedTotal] of [[2,'stalker',64],[4,'snake',40],[402,'stalker',320],[404,'snake',160]]){
    const result=sampleSector(sector);
    assert.equal(result.bursts.length,8);assert.equal(total(result),expectedTotal);
    const sizes=result.bursts.map(b=>b.enemies.length);
    assert.ok(Math.max(...sizes)-Math.min(...sizes)<=4);
    for(const burst of result.bursts){
      assert.equal(burst.enemies.length%4,0);
      assert.equal(new Set(burst.enemies.map(e=>e.warn)).size,burst.enemies.length);
      const corners=new Map();
      for(const e of burst.enemies){
        assert.equal(e.type,type);
        assert.ok(Math.abs(e.x)>ARENA.halfWidth-15 && Math.abs(e.y)>ARENA.halfHeight-12);
        assert.ok(Math.abs(e.x)<ARENA.halfWidth && Math.abs(e.y)<ARENA.halfHeight);
        assert.ok(e.warn>=.95&&e.warn<BEAT_INTERVAL);
        const key=[Math.sign(e.x),Math.sign(e.y)].join(',');
        corners.set(key,(corners.get(key)||0)+1);
      }
      assert.equal(corners.size,4);
      assert.ok([...corners.values()].every(n=>n===burst.enemies.length/4));
    }
  }
});

test('regular pressure grows after every early and middle rush, with a gentle convex trend and a late ceiling',()=>{
  const totals=Array.from({length:23},(_,i)=>total(sampleSector(i*2+1)));
  assert.deepEqual(totals.slice(0,5),[32,40,48,56,64]);
  for(let i=1;i<totals.length;i++)assert.ok(totals[i]>totals[i-1]);
  assert.ok(totals[20]-totals[15]>totals[5]-totals[0]);
  assert.equal(total(sampleSector(401)),44*8);
});

test('both rushes scale on every return while keeping the same beat interval',()=>{
  for(const [first,maximum] of [[2,320],[4,160]]){
    const early=Array.from({length:11},(_,i)=>total(sampleSector(first+4*i)));
    for(let i=1;i<early.length;i++)assert.ok(early[i]>early[i-1]);
    assert.ok(early[10]-early[5]>early[5]-early[0]);
    assert.equal(total(sampleSector(first+400)),maximum);
  }
});

test('a full well quota does not interrupt the mixed beat',()=>{
  const w=new World(27);
  w.spawn('well',-20,10);w.spawn('well',20,10);
  at(w,5,.5);
  assert.equal(w.enemies.filter(e=>e.type==='well').length,2);
  assert.equal(w.enemies.filter(e=>e.type==='hunter').length,6);
});

test('rushes preserve player-safe placement, the population cap and existing enemies',()=>{
  const w=new World(27);
  w.player.x=ARENA.halfWidth-1;w.player.y=ARENA.halfHeight-1;
  at(w,2,.5);
  assert.equal(w.enemies.length,8);
  assert.ok(w.enemies.every(e=>Math.hypot(e.x-w.player.x,e.y-w.player.y)>=15));
  while(w.enemies.length<83)w.spawn('hunter',-20,0);
  at(w,2,2.5);assert.equal(w.enemies.length,84);
  at(w,2,4.5);assert.equal(w.enemies.length,84);
  assert.equal(w.enemies.filter(e=>e.type==='hunter').length,75);
});

test('rush timings are consumed once and reset with the run',()=>{
  const w=new World(711);
  at(w,4,.5);assert.equal(w.enemies.length,4);
  at(w,4,.5);assert.equal(w.enemies.length,4);
  w.reset(711);
  at(w,1,.5);assert.equal(w.events[0].name,SECTORS[0]);
  assert.equal(w.enemies.length,4);
  assert.ok(w.enemies.every(e=>e.type==='hunter'));
  at(w,2,.5);assert.equal(w.enemies.filter(e=>e.type==='stalker').length,8);
});
