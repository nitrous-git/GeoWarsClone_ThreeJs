import { ARENA, clamp } from './rules.js';

export const SECTORS = ['First contact','Cross current','Fault line','Event horizon','Redshift','Critical mass'];
// Each score is a phrase of formations with a short window to gather flux.
const SCORES = [
  [[.3,'wing'],[4.4,'mirror'],[9,'bank'],[14,'wing'],[17,'rift']],
  [[.4,'cross'],[4,'file'],[8,'bank'],[10,'snake'],[12,'mirror'],[16,'pinch']],
  [[.4,'rift'],[3,'bank'],[7,'file'],[10,'wing'],[12,'snake'],[14,'cross'],[17,'file']],
  [[.3,'mirror'],[3,'rift'],[6,'pinch'],[9,'file'],[11,'snake'],[13,'bank'],[16,'cross']],
  [[.3,'pinch'],[3,'file'],[6,'cross'],[10,'rift'],[11,'snake'],[13,'bank'],[17,'mirror']],
  [[.3,'rift'],[2.8,'cross'],[6,'file'],[9,'pinch'],[12,'bank'],[13,'snake'],[15,'mirror'],[18,'file']]
];
// Special sectors alternate with the existing mixed scores. Both rush types
// recur every four sectors, growing in burst count and cadence within limits.
function encounter(sector) {
  if(sector%2===1){
    const index=Math.floor((sector-1)/2)%SCORES.length;
    return {name:SECTORS[index],score:SCORES[index]};
  }
  const snakes=sector%4===2, repetition=Math.floor((sector-2)/4);
  const bursts=Math.min(snakes?7:8,(snakes?3:4)+repetition);
  const interval=Math.max(snakes?1.55:1.35,(snakes?2.8:2.35)-repetition*(snakes?.2:.15));
  const kind=snakes?'snakeRush':'stalkerRush';
  return {
    name:snakes?'Snake Rush':'Stalker Rush',
    score:Array.from({length:bursts},(_,i)=>[.6+i*interval,kind])
  };
}

export class Director {
  constructor() { this.reset(); }
  reset() {this.sector=0;this.beat=0;this.score=[];}
  step(world) {
    const sector=1+Math.floor(world.time/22);
    if(sector!==this.sector) {
      this.sector=sector;this.beat=0;
      const next=encounter(sector);this.score=next.score;
      world.events.push({type:'sector',sector,name:next.name});
    }
    const phase=world.time-(sector-1)*22;
    while(this.beat<this.score.length && phase>=this.score[this.beat][0]) this.formation(world,this.score[this.beat++][1]);
  }
  cornerRush(w,type) {
    const {halfWidth:W,halfHeight:H}=ARENA;
    const start=Math.floor(w.random()*4);
    // One snake or two stalkers per corner per burst. Visit every corner before
    // spawning a second stalker, so the existing population cap stays fair.
    for(let i=0;i<(type==='snake'?1:2);i++){
      for(let k=0;k<4;k++){
        const corner=(start+k)%4,sx=corner%2?1:-1,sy=corner<2?1:-1;
        const x=sx*(W-3-i*5-w.random()*2.5);
        const y=sy*(H-3-(1-i)*3-w.random()*2.5);
        w.spawn(type,x,y,k*.06+i*.24);
      }
    }
  }
  formation(w,kind) {
    if(kind==='snakeRush'||kind==='stalkerRush'){
      this.cornerRush(w,kind==='snakeRush'?'snake':'stalker');return;
    }
    const {halfWidth:W,halfHeight:H}=ARENA;
    const side=Math.floor(w.random()*4), center=(w.random()-.5)*.65;
    const count=Math.min(7,3+Math.floor(this.sector/3));
    const edge=(s,t,inset=2)=>{
      t=clamp(t,-.9,.9);
      return [[-W+inset,t*H],[W-inset,t*H],[t*W,-H+inset],[t*W,H-inset]][s];
    };
    const line=(s,n,type,spacing,stagger=0)=>{
      for(let i=0;i<n;i++) w.spawn(type,...edge(s,center+(i-(n-1)/2)*spacing),i*stagger);
    };
    if(kind==='snake'){
      line(side,this.sector>=5?2:1,'snake',.58,.42);
    } else if(kind==='rift'){
      if(w.enemies.filter(e=>e.type==='well').length>=2) return;
      w.spawn('well',(w.random()-.5)*W*1.35,(w.random()-.5)*H*1.25,.25);
    } else if(kind==='wing'){
      for(let i=0;i<count+1;i++) w.spawn('hunter',...edge(side,center+(i-count/2)*.18,2+Math.abs(i-count/2)*1.5),i*.075);
    } else if(kind==='mirror'||kind==='pinch'){
      line(side,count,kind==='pinch'?'stalker':'hunter',.21,.075);
      line(side^1,count,'hunter',.21,.075);
    } else if(kind==='bank') line(side,count+1,'spinner',.31,.12);
    else if(kind==='file') line(side,count+1,'stalker',.07,.24);
    else {line(side,count,'spinner',.3,.08);line((side+2)%4,count,'hunter',.25,.09);}
  }
}
