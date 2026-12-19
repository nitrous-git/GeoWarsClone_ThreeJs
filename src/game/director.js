import { ARENA, clamp } from './rules.js';

export const SECTORS = ['First contact','Cross current','Fault line','Event horizon','Redshift','Critical mass'];
export const BEAT_INTERVAL=2;
const BEATS=8, FIRST_BEAT=.4;
export const SECTOR_DURATION=BEAT_INTERVAL*BEATS;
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
function encounter(sector) {
  const schedule=formation=>Array.from({length:BEATS},(_,i)=>[FIRST_BEAT+i*BEAT_INTERVAL,...formation(i)]);
  if(sector%2===1){
    const level=Math.floor((sector-1)/2),index=level%SCORES.length;
    const phrase=SCORES[index], budget=Math.min(44,4+Math.floor(growth(level)));
    return {name:SECTORS[index],score:schedule(i=>[phrase[i%phrase.length],budget])};
  }
  const snakes=sector%4===0, repetition=Math.floor((sector-2)/4);
  // Every group contributes one enemy per corner. Distribute the increasing
  // sector budget evenly across all eight beats; never compress it into a spike.
  const groups=Math.min(BEATS*(snakes?5:10),(snakes?10:16)+Math.floor(2*growth(repetition)));
  const kind=snakes?'snakeRush':'stalkerRush';
  return {
    name:snakes?'Snake Rush':'Stalker Rush',
    score:schedule(i=>[kind,Math.floor((i+1)*groups/BEATS)-Math.floor(i*groups/BEATS)])
  };
}

export class Director {
  constructor() { this.reset(); }
  reset() {this.sector=0;this.beat=0;this.score=[];}
  step(world) {
    const sector=1+Math.floor(world.time/SECTOR_DURATION);
    if(sector!==this.sector) {
      this.sector=sector;this.beat=0;
      const next=encounter(sector);this.score=next.score;
      world.events.push({type:'sector',sector,name:next.name});
    }
    const phase=world.time-(sector-1)*SECTOR_DURATION;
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
    const line=(s,n,type,spacing,stagger=0,wing=false)=>{
      const ranks=Math.ceil(n/12);
      for(let r=0;r<ranks;r++){
        const size=Math.floor((r+1)*n/ranks)-Math.floor(r*n/ranks);
        const step=Math.min(spacing,1.7/Math.max(1,size-1));
        const span=(size-1)*step/2, mid=clamp(center,-.9+span,.9-span);
        const delay=Math.min(stagger,.75/Math.max(1,size-1));
        for(let i=0;i<size;i++){
          const offset=i-(size-1)/2;
          w.spawn(type,...edge(s,mid+offset*step,2+r*3.5+(wing?Math.abs(offset)*1.5:0)),i*delay+r*.04);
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
      line(side,budget,'hunter',.18,.075,true);
    } else if(kind==='mirror'||kind==='pinch'){
      line(side,split,kind==='pinch'?'stalker':'hunter',.21,.075);
      line(side^1,budget-split,'hunter',.21,.075);
    } else if(kind==='bank') line(side,budget,'spinner',.31,.12);
    else if(kind==='file') line(side,budget,'stalker',.07,.24);
    else {line(side,split,'spinner',.3,.08);line((side+2)%4,budget-split,'hunter',.25,.09);}
  }
}
