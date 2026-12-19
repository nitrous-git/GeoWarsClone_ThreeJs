import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';
import { Lattice } from '../src/game/lattice.js';
import { STEP, WEAPONS } from '../src/game/rules.js';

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

test('vortex pulls and twists locally, with pinned edges and recovery',()=>{
  const g=new Lattice(),k=25*g.cols+48;
  for(let i=1;i<=180;i++){g.vortex(0,0,i*STEP,STEP);g.step(STEP);}
  assert.ok(g.x[k]<-3 && g.y[k]>1.8);
  assert.ok(Math.abs(g.x[k+17])<.1);
  for(let i=1;i<=120;i++){
    g.vortex(48,25,i*STEP,STEP);g.vortex(47,26,i*STEP,STEP);g.step(STEP);
  }
  for(const arr of [g.x,g.y])arr.forEach((value,i)=>{
    assert.ok(Math.abs(value)<=5);
    if(i%g.cols===0 || i%g.cols===g.cols-1 || i<g.cols || i>=arr.length-g.cols)assert.equal(value,0);
  });
  for(let i=0;i<240;i++)g.step(STEP);
  assert.ok(Math.max(...g.x.map(Math.abs),...g.y.map(Math.abs))<.05);
});
