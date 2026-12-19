import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';
import { Lattice, VORTEX_RADIUS } from '../src/game/lattice.js';
import { ARENA, STEP, WEAPONS } from '../src/game/rules.js';

const idle={mx:0,my:0,a:0,fire:false};
function arena(tier=0){
  const w=new World(71);
  w.director.step=()=>{};
  w.tier=tier;
  return w;
}

test('score unlocks once, rotates through advanced patterns and resets',()=>{
  const w=arena();
  for(const [i,score] of [0,1500,4500,12000,24000,42000,68000,102000,145000,200000,
    260000,320000,380000,440000,500000,560000,620000].entries()){
    const tier=i<10?i:4+(i-10)%6;
    if(i){w.score=score-1;w.step(STEP,idle);assert.notEqual(w.tier,tier);}
    w.events.length=0;w.score=score;w.step(STEP,idle);w.step(STEP,idle);
    assert.equal(w.tier,tier);
    assert.equal(w.events.filter(e=>e.type==='upgrade').length,i?1:0);
  }
  w.volley();w.reset();
  assert.deepEqual([w.tier,w.rotation,w.volleyIndex,w.shots.length],[0,0,0,0]);
});

test('advanced volleys keep a bounded fire rate and expire cleanly',()=>{
  for(let i=4;i<WEAPONS.length;i++){
    const w=arena(i);
    for(let n=0;n<600;n++){
      w.step(STEP,{...idle,fire:true});
      assert.ok(w.shots.length<80);
      for(const b of w.shots)assert.ok(Number.isFinite(b.x+b.y));
    }
    const count=w.volleyIndex*[3,6,4,4,4,6][i-4];
    assert.ok(count>=250 && count<=410,WEAPONS[i].name+' '+count);
    for(let n=0;n<115;n++)w.step(STEP,idle);
    assert.equal(w.shots.length,0);
  }
});

test('line, grid, crossing fire and rotating pairs have distinct trajectories',()=>{
  function fire(i){const w=arena(i);w.player.aim=0;w.volley();return w;}
  assert.deepEqual(fire(4).shots.map(b=>b.vx),[88,70,54]);
  const grid=fire(5).shots;
  assert.equal(new Set(grid.map(b=>b.y)).size,3);
  assert.equal(new Set(grid.map(b=>b.vx)).size,2);
  const scissors=fire(7).shots;
  assert.ok(scissors[1].y>0 && scissors[1].vy<0 && scissors[2].vy>0);
  const spin=fire(8);spin.volley();
  assert.ok(spin.shots[6].vy>0 && spin.shots[7].vy<0);
  const loom=fire(9);loom.volley();
  assert.notEqual(loom.shots[2].vy,loom.shots[8].vy);
});

test('weaving shots cross the aim line and hit on their curved path',()=>{
  const w=arena(6);w.player.aim=0;w.volley();
  const b=w.shots[2];
  for(let i=0;i<6;i++)w.advanceShot(b,STEP,[]);
  assert.ok(b.y>2.5);
  for(let i=0;i<13;i++)w.advanceShot(b,STEP,[]);
  assert.ok(b.y < -2.4);
  const e=w.spawn('hunter',b.x+1,b.y);e.warn=0;w.bins.build([e]);
  w.advanceShot(b,STEP,[]);
  assert.ok(b.dead && e.dead);
});


test('vortex compresses a wide region and winds tightly into the core',()=>{
  const g=new Lattice(),center=25*g.cols+41;
  for(let i=1;i<=180;i++){g.vortex(0,0,i*STEP);g.step(STEP);}
  const distance=i=>Math.hypot(i*g.sx+g.warpX[center+i],g.warpY[center+i]);
  const outer=Math.ceil(VORTEX_RADIUS/g.sx);
  assert.ok(distance(8)<1.6); // ten units of grid compress to just outside the core
  assert.ok(distance(16)<12); // substantial pull even twenty units away
  assert.ok(g.warpY[center+16]>7); // spiral rather than radial shrinking alone
  assert.ok(distance(24)<24*g.sx); // visible even thirty units away
  assert.equal(g.warpX[center+outer],0);
  assert.equal(g.warpY[center+outer],0);
  assert.ok(g.compression[center+8]<.18);
  assert.ok(g.x.every(x=>x===0)&&g.y.every(y=>y===0)); // no membrane interference
});

test('two competing vortex fields keep geometry finite, inside the arena and pinned at the boundary',()=>{
  const g=new Lattice();
  for(let i=1;i<=180;i++){
    g.vortex(44,24,i*STEP);g.vortex(35,19,i*STEP);g.step(STEP);
  }
  for(let j=0;j<g.rows;j++)for(let i=0;i<g.cols;i++){
    const k=j*g.cols+i;
    const x=i*g.sx-ARENA.halfWidth+g.warpX[k],y=j*g.sy-ARENA.halfHeight+g.warpY[k];
    assert.ok(Number.isFinite(x+y));
    assert.ok(Math.abs(x)<=ARENA.halfWidth+1e-5);
    assert.ok(Math.abs(y)<=ARENA.halfHeight+1e-5);
    assert.ok(g.compression[k]>.08&&g.compression[k]<=1);
    if(i===0||i===g.cols-1||j===0||j===g.rows-1){
      assert.equal(g.warpX[k],0);
      assert.equal(g.warpY[k],0);
      assert.equal(g.compression[k],1);
    }
  }
  // The field dissipates while the existing spring grid can still rebound.
  g.impulse(40,20,24,150);
  g.step(STEP);
  assert.ok(g.x.some(x=>x!==0));
  for(let i=0;i<240;i++)g.step(STEP);
  assert.ok(Math.max(...g.warpX.map(Math.abs),...g.warpY.map(Math.abs))<.001);
  assert.ok(Math.max(...g.x.map(Math.abs),...g.y.map(Math.abs))<.05);
  g.vortex(0,0,1);g.step(STEP);g.reset();
  assert.ok(g.warpX.every(x=>x===0)&&g.warpY.every(y=>y===0));
  assert.ok(g.compression.every(x=>x===1));
});

test('activation waits for the warning and destruction releases the wide field',()=>{
  const w=arena();
  w.player.x=-30;w.player.y=-15;
  const well=w.spawn('well',12,4);
  w.step(STEP,idle);
  assert.ok(w.grid.warpX.every(x=>x===0));
  well.warn=0;
  for(let i=0;i<120;i++)w.step(STEP,idle);
  const peak=Math.max(...w.grid.warpX.map(Math.abs));
  assert.ok(peak>10);
  w.destroy(well,false);
  for(let i=0;i<120;i++)w.step(STEP,idle);
  assert.ok(Math.max(...w.grid.warpX.map(Math.abs))<peak*.001);
});
