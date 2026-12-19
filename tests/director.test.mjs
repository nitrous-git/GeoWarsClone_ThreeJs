import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';
import { ARENA, STEP } from '../src/game/rules.js';
import { SECTORS, STANDARD_DURATION, BEAT_INTERVAL } from '../src/game/director.js';

const isRush=s=>s.name.endsWith('Rush');
const scheduled=s=>s.score.reduce((n,[,kind,budget])=>n+budget*(kind.endsWith('Rush')?4:1),0);
function at(w,time) {w.time=time;w.director.step(w);}
function planRun(w,seconds) {
  const plan=[];
  at(w,0);
  while(w.director.start<seconds){
    const d=w.director;
    plan.push({name:w.events.at(-1).name,start:d.start,end:d.end,score:d.score});
    w.events.length=0;
    at(w,d.end);
  }
  return plan;
}
function sampleSector(sector,seed=17) {
  const w=new World(seed),bursts=[];
  for(let i=0;i<(sector.end-sector.start)*60;i++){
    at(w,sector.start+i*STEP);
    if(w.enemies.length){
      bursts.push([...w.enemies]);w.enemies.length=0;
    }
  }
  return bursts;
}

test('two standard encounters open the run, then seeded gaps of two or three vary the alternating rushes',()=>{
  const plan=planRun(new World(17),1200),mixed=plan.filter(s=>!isRush(s)),rushes=plan.filter(isRush);
  assert.deepEqual(plan.slice(0,3).map(s=>s.name),[SECTORS[0],SECTORS[1],'Stalker Rush']);
  for(let i=0;i<mixed.length;i++)assert.equal(mixed[i].name,SECTORS[i%SECTORS.length]);
  for(let i=0;i<rushes.length;i++)assert.equal(rushes[i].name,i%2?'Snake Rush':'Stalker Rush');
  const gaps=[];let gap=0;
  for(const s of plan){
    if(isRush(s)){gaps.push(gap);gap=0;}else gap++;
  }
  assert.equal(gaps[0],2);
  assert.deepEqual(new Set(gaps),new Set([2,3]));
  for(let i=2;i<gaps.length;i++)assert.ok(!(gaps[i]===gaps[i-1]&&gaps[i]===gaps[i-2]));
  assert.notDeepEqual(plan.map(s=>s.name),planRun(new World(42),1200).map(s=>s.name));
});

test('early rushes are short peaks; around two minutes rushes extend to a full sector',()=>{
  const plan=planRun(new World(17),500),rushes=plan.filter(isRush);
  assert.equal(rushes[0].start,32);
  assert.equal(rushes[0].end-rushes[0].start,6);
  assert.equal(scheduled(rushes[0]),24);
  assert.ok(rushes[1].start<120);
  assert.ok(rushes[1].end-rushes[1].start<=10);
  for(let i=1;i<rushes.length;i++)assert.ok(rushes[i].score.length>=rushes[i-1].score.length);
  const afterTwoMinutes=rushes.find(s=>s.start>=120);
  assert.ok(afterTwoMinutes.end-afterTwoMinutes.start>=12);
  assert.ok(rushes.filter(s=>s.start>=140).every(s=>s.end-s.start===STANDARD_DURATION));
  assert.ok(plan.filter(s=>!isRush(s)).every(s=>s.end-s.start===STANDARD_DURATION));
});

test('all spawns stay on the two-second beat across short and long sectors',()=>{
  const w=new World(17),times=[];
  for(let i=0;i<300*60;i++){
    at(w,i*STEP);
    if(w.enemies.length){times.push(w.time);w.enemies.length=0;}
    w.events.length=0;
  }
  assert.equal(times.length,150);
  assert.ok(times[0]<.5);
  for(let i=1;i<times.length;i++)assert.ok(Math.abs(times[i]-times[i-1]-BEAT_INTERVAL)<=STEP+1e-8);
});

test('rushes remain four-corner formations as their length and density grow',()=>{
  const rushes=planRun(new World(17),5000).filter(isRush);
  for(const sector of [...rushes.slice(0,2),...rushes.slice(-2)]){
    const type=sector.name==='Stalker Rush'?'stalker':'snake';
    const bursts=sampleSector(sector);
    assert.equal(bursts.length,sector.score.length);
    assert.equal(bursts.reduce((n,b)=>n+b.length,0),scheduled(sector));
    const sizes=bursts.map(b=>b.length);
    assert.ok(Math.max(...sizes)-Math.min(...sizes)<=4);
    for(const enemies of bursts){
      assert.equal(enemies.length%4,0);
      assert.equal(new Set(enemies.map(e=>e.warn)).size,enemies.length);
      const corners=new Map();
      for(const e of enemies){
        assert.equal(e.type,type);
        assert.ok(Math.abs(e.x)>ARENA.halfWidth-15 && Math.abs(e.y)>ARENA.halfHeight-12);
        assert.ok(Math.abs(e.x)<ARENA.halfWidth && Math.abs(e.y)<ARENA.halfHeight);
        assert.ok(e.warn>=.95&&e.warn<BEAT_INTERVAL);
        const key=[Math.sign(e.x),Math.sign(e.y)].join(',');
        corners.set(key,(corners.get(key)||0)+1);
      }
      assert.equal(corners.size,4);
      assert.ok([...corners.values()].every(n=>n===enemies.length/4));
    }
  }
  for(const name of ['Stalker Rush','Snake Rush']){
    const totals=rushes.filter(s=>s.name===name).map(scheduled);
    assert.ok(totals[1]>totals[0]);
    for(let i=1;i<totals.length;i++)assert.ok(totals[i]>=totals[i-1]);
    assert.equal(totals.at(-1),name==='Stalker Rush'?320:160);
  }
});

test('normal density grows with elapsed time rather than the random number of sectors',()=>{
  for(const seed of [17,42]){
    const mixed=planRun(new World(seed),1800).filter(s=>!isRush(s));
    assert.deepEqual(mixed.slice(0,3).map(scheduled),[32,32,40]);
    for(let i=1;i<mixed.length;i++)assert.ok(scheduled(mixed[i])>=scheduled(mixed[i-1]));
    for(const s of mixed){
      const level=s.start/32;
      assert.equal(scheduled(s),8*Math.min(44,4+Math.floor(level+.10*level**1.5)));
    }
    assert.equal(scheduled(mixed.at(-1)),44*8);
  }
});

test('a full well quota does not interrupt the first normal beat after a rush',()=>{
  const w=new World(27);
  at(w,0);w.spawn('well',-20,10);w.spawn('well',20,10);
  at(w,38.5);
  assert.equal(w.enemies.filter(e=>e.type==='well').length,2);
  assert.equal(w.enemies.filter(e=>e.type==='hunter').length,5);
});

test('rushes preserve player-safe placement, the population cap and existing enemies',()=>{
  const w=new World(27);
  w.player.x=ARENA.halfWidth-1;w.player.y=ARENA.halfHeight-1;
  at(w,32.5);
  assert.equal(w.enemies.length,8);
  assert.ok(w.enemies.every(e=>Math.hypot(e.x-w.player.x,e.y-w.player.y)>=15));
  while(w.enemies.length<83)w.spawn('hunter',-20,0);
  at(w,34.5);assert.equal(w.enemies.length,84);
  at(w,36.5);assert.equal(w.enemies.length,84);
  assert.equal(w.enemies.filter(e=>e.type==='hunter').length,75);
});

test('rush beats are consumed once, end on time, and reset with the run',()=>{
  const w=new World(711);
  at(w,32.5);assert.equal(w.enemies.length,8);
  at(w,32.5);assert.equal(w.enemies.length,8);
  at(w,34.5);at(w,36.5);assert.equal(w.enemies.length,24);
  at(w,38.5);assert.equal(w.director.sector,4);
  assert.equal(w.enemies.filter(e=>e.type==='stalker').length,24);
  w.reset(711);
  at(w,.5);
  assert.equal(w.events[0].name,SECTORS[0]);
  assert.equal(w.enemies.length,4);
  assert.ok(w.enemies.every(e=>e.type==='hunter'));
  at(w,32.5);assert.equal(w.enemies.filter(e=>e.type==='stalker').length,8);
  w.reset(711);const first=planRun(w,500);
  w.reset(711);assert.deepEqual(planRun(w,500),first);
});

test('consuming combat randomness does not change the seeded encounter schedule',()=>{
  const a=new World(17),b=new World(17);
  at(a,0);at(b,0);
  for(let i=0;i<40;i++){
    for(let j=0;j<100;j++)b.random();
    at(a,a.director.end);at(b,b.director.end);
    assert.equal(a.events.at(-1).name,b.events.at(-1).name);
    assert.equal(a.director.end,b.director.end);
    assert.deepEqual(a.director.score,b.director.score);
  }
});

test('redline spinners alternate from the opening encounter independently of other enemy IDs',()=>{
  const w=new World(71);
  const variants=[];
  for(let i=0;i<8;i++){
    for(let j=0;j<i%3;j++)w.spawn('hunter',-30,-10);
    variants.push(Boolean(w.spawn('spinner',30,10).redline));
  }
  assert.deepEqual(variants,[false,true,false,true,false,true,false,true]);
  // An explicitly placed escort doesn't consume a regular spinner slot.
  assert.equal(w.spawn('spinner',30,10,0,true).redline,true);
  assert.equal(Boolean(w.spawn('spinner',30,10).redline),false);
  w.reset(71);
  assert.equal(Boolean(w.spawn('spinner',30,10).redline),false);
  assert.equal(w.spawn('spinner',30,10).redline,true);
});

test('mixed formations feature one redline escort without raising the arrival budget',()=>{
  for(const kind of ['mirror','pinch']){
    for(const budget of [4,5,17,44]){
      const w=new World(31);
      w.director.formation(w,kind,budget);
      assert.equal(w.enemies.length,budget);
      const red=w.enemies.filter(e=>e.redline);
      assert.equal(red.length,1);
      assert.equal(red[0].type,'spinner');
      assert.ok(red[0].nextDash>=1.1&&red[0].nextDash<=2.5);
      assert.equal(red[0].charge,0);
      assert.equal(red[0].dash,0);
    }
  }
});

test('the first normal encounter includes redlines and other formations retain their counts',()=>{
  const first=planRun(new World(17),1)[0];
  const bursts=sampleSector(first);
  assert.equal(bursts.flat().length,scheduled(first));
  assert.equal(bursts.flat().filter(e=>e.redline).length,6);
  assert.equal(bursts[0].filter(e=>e.redline).length,0);
  assert.equal(bursts[1].filter(e=>e.redline).length,1);
  assert.equal(bursts[2].filter(e=>e.redline).length,2);
});
