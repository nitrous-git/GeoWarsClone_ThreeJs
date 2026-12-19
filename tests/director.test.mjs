import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';
import { ARENA } from '../src/game/rules.js';
import { SECTORS } from '../src/game/director.js';

function at(w,sector,phase) {
  w.time=(sector-1)*22+phase;
  w.director.step(w);
}
function sampleSector(sector) {
  const w=new World(17),bursts=[];
  for(let i=0;i<440;i++){
    const t=i/20;
    at(w,sector,t);
    if(w.enemies.length){
      bursts.push({t,enemies:[...w.enemies]});
      w.enemies.length=0;
    }
  }
  return {name:w.events[0].name,bursts};
}

test('normal sectors retain all six mixed formation scores between alternating rushes',()=>{
  for(let i=0;i<6;i++){
    const mixed=sampleSector(i*2+1);
    assert.equal(mixed.name,SECTORS[i]);
    assert.ok(new Set(mixed.bursts.flatMap(b=>b.enemies.map(e=>e.type))).size>=3);
    assert.equal(sampleSector(i*2+2).name,i%2===0?'Snake Rush':'Stalker Rush');
  }
  assert.equal(sampleSector(13).name,SECTORS[0]);
});

test('every rush burst uses all four corners with the existing arrival warnings',()=>{
  for(const [sector,type,count,bursts] of [[2,'snake',4,3],[4,'stalker',8,4]]){
    const result=sampleSector(sector);
    assert.equal(result.bursts.length,bursts);
    for(const burst of result.bursts){
      assert.equal(burst.enemies.length,count);
      assert.equal(new Set(burst.enemies.map(e=>e.warn)).size,count);
      const corners=new Map();
      for(const e of burst.enemies){
        assert.equal(e.type,type);
        assert.ok(Math.abs(e.x)>ARENA.halfWidth-12 && Math.abs(e.y)>ARENA.halfHeight-10);
        assert.ok(Math.abs(e.x)<ARENA.halfWidth && Math.abs(e.y)<ARENA.halfHeight);
        assert.ok(e.warn>=.95);
        const key=[Math.sign(e.x),Math.sign(e.y)].join(',');
        corners.set(key,(corners.get(key)||0)+1);
      }
      assert.equal(corners.size,4);
      assert.ok([...corners.values()].every(n=>n===count/4));
    }
  }
});

test('each returning rush grows in size and arrives faster, with bounded late pressure',()=>{
  for(const first of [2,4]){
    const early=sampleSector(first).bursts,next=sampleSector(first+4).bursts;
    assert.equal(next.length,early.length+1);
    assert.ok(next[1].t-next[0].t<early[1].t-early[0].t);
    const late=sampleSector(first+400).bursts;
    assert.equal(late.length,first===2?7:8);
    assert.ok(late.at(-1).t<15,'leave time before the next normal sector');
  }
});

test('rushes preserve player-safe placement and the population limit',()=>{
  const w=new World(27);
  w.player.x=ARENA.halfWidth-1;w.player.y=ARENA.halfHeight-1;
  at(w,2,1);
  assert.equal(w.enemies.length,4);
  assert.ok(w.enemies.every(e=>Math.hypot(e.x-w.player.x,e.y-w.player.y)>=15));
  while(w.enemies.length<83)w.spawn('hunter',-20,0);
  at(w,2,4);assert.equal(w.enemies.length,84);
  at(w,2,8);assert.equal(w.enemies.length,84);
  assert.equal(w.enemies.filter(e=>e.type==='hunter').length,79);
});

test('rush timings are consumed once and reset with the run',()=>{
  const w=new World(711);
  at(w,4,1);assert.equal(w.enemies.length,8);
  at(w,4,1);assert.equal(w.enemies.length,8);
  w.reset(711);
  at(w,1,1);assert.equal(w.events[0].name,SECTORS[0]);
  assert.ok(w.enemies.length>0&&w.enemies.every(e=>e.type==='hunter'));
  at(w,2,1);assert.equal(w.enemies.filter(e=>e.type==='snake').length,4);
});
