import { ARENA, clamp, rng } from './rules.js';

export const SECTORS = ['First contact','Cross current','Fault line','Event horizon','Redshift','Critical mass'];
export const BEAT_INTERVAL=2;
const STANDARD_BEATS=8, FIRST_BEAT=.4;
export const STANDARD_DURATION=BEAT_INTERVAL*STANDARD_BEATS;
// Preserve the original formation order, but put every encounter on a shared
// rhythm. Shorter phrases loop to fill the sector rather than leaving silence.
const SCORES = [
  ['wing','mirror','bank','wing','rift'],
  ['cross','file','bank','snake','mirror','pinch'],
  ['rift','bank','file','wing','snake','cross','file'],
  ['mirror','rift','pinch','file','snake','bank','cross'],
  ['pinch','file','cross','rift','snake','bank','mirror'],
  ['rift','cross','file','pinch','bank','snake','mirror','file']
];
// Slightly convex, not exponential: steadily increasing pressure over many
// cycles, with a gentle acceleration and separate safety ceilings.
const growth=level=>level+.10*Math.pow(level,1.5);
const schedule=(beats,formation)=>Array.from({length:beats},(_,i)=>[FIRST_BEAT+i*BEAT_INTERVAL,...formation(i)]);
function standardEncounter(index,start) {
  const phrase=SCORES[index%SCORES.length];
  // Keep the previous density curve tied to elapsed time rather than
  // accelerating it just because a run contains more mixed sectors.
  const budget=Math.min(44,4+Math.floor(growth(start/32)));
  return {name:SECTORS[index%SECTORS.length],score:schedule(STANDARD_BEATS,i=>[phrase[i%phrase.length],budget])};
}
function rushEncounter(index,start) {
  const snakes=index%2===1,repetition=Math.floor(index/2);
  // Introduce rushes as brief peaks, then extend them toward the original
  // full-length sector after roughly two minutes. Density scales separately.
  const beats=Math.min(STANDARD_BEATS,3+Math.floor(Math.max(0,start-2*STANDARD_DURATION)/20));
  const groups=Math.min(beats*(snakes?5:10),Math.floor(beats*((snakes?1.25:2)+.25*growth(repetition))));
  const kind=snakes?'snakeRush':'stalkerRush';
  return {
    name:snakes?'Snake Rush':'Stalker Rush',
    score:schedule(beats,i=>[kind,Math.floor((i+1)*groups/beats)-Math.floor(i*groups/beats)])
  };
}

export class Director {
  constructor() { this.reset(); }
  reset() {
    this.sector=0;this.beat=0;this.score=[];this.start=0;this.end=0;
    this.standardIndex=0;this.rushIndex=0;this.remaining=2;
    this.lastGap=2;this.sameGap=1;this.scheduleRandom=null;
  }
  nextGap() {
    let gap=2+(this.scheduleRandom()<.5?0:1);
    // Seeded variation, without long streaks of identical gaps.
    if(gap===this.lastGap&&this.sameGap>=2)gap=5-gap;
    this.sameGap=gap===this.lastGap?this.sameGap+1:1;this.lastGap=gap;
    return gap;
  }
  begin(world,start) {
    let next;
    if(this.remaining>0){
      next=standardEncounter(this.standardIndex++,start);this.remaining--;
    }else{
      next=rushEncounter(this.rushIndex++,start);this.remaining=this.nextGap();
    }
    this.sector++;this.beat=0;this.score=next.score;
    this.start=start;this.end=start+this.score.length*BEAT_INTERVAL;
    world.events.push({type:'sector',sector:this.sector,name:next.name});
  }
  step(world) {
    if(this.sector===0){
      // Independent schedule seed: combat RNG usage or hitting the population
      // cap cannot change the encounter order for the same run seed.
      this.scheduleRandom=rng(Math.floor(world.random()*4294967296));
      this.begin(world,0);
    }
    // Variable-length rush sectors share the same global beat grid.
    // If the clock is advanced past a sector, never queue its old arrivals.
    while(world.time>=this.end)this.begin(world,this.end);
    const phase=world.time-this.start;
    while(this.beat<this.score.length && phase>=this.score[this.beat][0]){
      const [,kind,budget]=this.score[this.beat++];
      this.formation(world,kind,budget);
    }
  }
  cornerRush(w,type,groups) {
    const {halfWidth:W,halfHeight:H}=ARENA;
    const start=Math.floor(w.random()*4);
    // Round-robin corners keeps constrained batches fair near the live cap.
    // Additional groups fill a small corner grid, not the exact same point.
    for(let i=0;i<groups;i++){
      for(let k=0;k<4;k++){
        const corner=(start+k)%4,sx=corner%2?1:-1,sy=corner<2?1:-1;
        const x=sx*(W-3-(i%4)*3.5-w.random()*1.2);
        const y=sy*(H-3-Math.floor(i/4)*3.5-w.random()*1.2);
        w.spawn(type,x,y,k*.025+i*.10);
      }
    }
  }
  formation(w,kind,budget) {
    if(kind==='snakeRush'||kind==='stalkerRush'){
      this.cornerRush(w,kind==='snakeRush'?'snake':'stalker',budget);return;
    }
    const {halfWidth:W,halfHeight:H}=ARENA;
    const side=Math.floor(w.random()*4), center=(w.random()-.5)*.65;
    const edge=(s,t,inset=2)=>[
      [-W+inset,t*H],[W-inset,t*H],[t*W,-H+inset],[t*W,H-inset]
    ][s];
    // Large late-game formations use multiple ranks with an even spread
    // instead of piling up at a clamped edge coordinate.
    const line=(s,n,type,spacing,stagger=0,{wing=false,redlineEscort=false}={})=>{
      const ranks=Math.ceil(n/12);
      for(let r=0;r<ranks;r++){
        const size=Math.floor((r+1)*n/ranks)-Math.floor(r*n/ranks);
        const step=Math.min(spacing,1.7/Math.max(1,size-1));
        const span=(size-1)*step/2, mid=clamp(center,-.9+span,.9-span);
        const delay=Math.min(stagger,.75/Math.max(1,size-1));
        for(let i=0;i<size;i++){
          const offset=i-(size-1)/2;
          // Replace a single hunter slot with a charging spinner so
          // mixed formations can feature redlines beyond spinner banks.
          const escort=redlineEscort&&r===0&&i===Math.floor(size/2);
          w.spawn(escort?'spinner':type,...edge(s,mid+offset*step,2+r*3.5+(wing?Math.abs(offset)*1.5:0)),i*delay+r*.04,escort);
        }
      }
    };
    const split=Math.floor(budget/2);
    if(kind==='snake'){
      const snakes=this.sector>=5?2:1;
      line(side,snakes,'snake',.58,.42);
      line(side^1,budget-snakes,'hunter',.18,.075);
    } else if(kind==='rift'){
      const wellRoom=w.enemies.filter(e=>e.type==='well').length<2;
      if(wellRoom)w.spawn('well',(w.random()-.5)*W*1.35,(w.random()-.5)*H*1.25,.25);
      // A full well quota must not create an empty beat.
      line(side,budget-(wellRoom?1:0),'hunter',.18,.075);
    } else if(kind==='wing'){
      line(side,budget,'hunter',.18,.075,{wing:true});
    } else if(kind==='mirror'||kind==='pinch'){
      line(side,split,kind==='pinch'?'stalker':'hunter',.21,.075);
      line(side^1,budget-split,'hunter',.21,.075,{redlineEscort:true});
    } else if(kind==='bank') line(side,budget,'spinner',.31,.12);
    else if(kind==='file') line(side,budget,'stalker',.07,.24);
    else {line(side,split,'spinner',.3,.08);line((side+2)%4,budget-split,'hunter',.25,.09);}
  }
}
