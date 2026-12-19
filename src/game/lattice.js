import { ARENA, clamp } from './rules.js';

// The gravity field is visual only. Keep it independent of the small,
// spring-driven membrane displacements used by projectiles and shockwaves.
export const VORTEX_RADIUS = 34;
const smooth = t => t*t*(3-2*t);

// Pinned, anchored membrane. Stencil forces are evaluated from a complete
// displacement snapshot, then integrated together with semi-implicit Euler.
export class Lattice {
  constructor(cols = 83, rows = 51) {
    Object.assign(this, { cols, rows, sx: 2*ARENA.halfWidth/(cols-1), sy: 2*ARENA.halfHeight/(rows-1) });
    for (const key of ['x','y','vx','vy','warpX','warpY','compression',
      'targetX','targetY','targetCompression','weight']) this[key] = new Float32Array(cols*rows);
    this.reset();
  }
  reset() {
    for (const key of ['x','y','vx','vy','warpX','warpY','targetX','targetY','targetCompression','weight']) this[key].fill(0);
    this.compression.fill(1);
  }
  impulse(x,y,radius,strength,swirl=0) {
    const cx = (x+ARENA.halfWidth)/this.sx, cy = (y+ARENA.halfHeight)/this.sy;
    const left = Math.max(1,Math.floor(cx-radius/this.sx)), right = Math.min(this.cols-2,Math.ceil(cx+radius/this.sx));
    const bottom = Math.max(1,Math.floor(cy-radius/this.sy)), top = Math.min(this.rows-2,Math.ceil(cy+radius/this.sy));
    for (let j=bottom;j<=top;j++) for(let i=left;i<=right;i++) {
      const id = j*this.cols+i, dx=(i-cx)*this.sx, dy=(j-cy)*this.sy;
      const d = Math.hypot(dx,dy);
      if (d>=radius || d<.001) continue;
      const force = (1-d/radius)**1.4 / Math.max(d,.55);
      this.vx[id] += force*(dx*strength-dy*swirl);
      this.vy[id] += force*(dy*strength+dx*swirl);
    }
  }
  // Map a wide annulus into a tightly compressed spiral, with a smooth
  // falloff to the untouched lattice. Blend nearby wells by proximity.
  vortex(x,y,time){
    const {cols,rows,sx,sy}=this,radius=VORTEX_RADIUS;
    const cx=(x+ARENA.halfWidth)/sx,cy=(y+ARENA.halfHeight)/sy;
    const gain=smooth(clamp(time*1.8,0,1));
    const left=Math.max(1,Math.ceil(cx-radius/sx)),right=Math.min(cols-2,cx+radius/sx);
    const top=Math.min(rows-2,cy+radius/sy);
    for(let j=Math.max(1,Math.ceil(cy-radius/sy));j<=top;j++)for(let i=left;i<=right;i++){
      const dx=(i-cx)*sx,dy=(j-cy)*sy,d=Math.hypot(dx,dy);
      if(d>=radius)continue;
      const edge=smooth(clamp(Math.min(i*sx,(cols-1-i)*sx,j*sy,(rows-1-j)*sy)/8,0,1));
      const falloff=1-smooth(clamp((d/radius-.26)/.74,0,1));
      const warp=gain*edge*falloff;
      const scale=1-(.88+.018*Math.sin(d*.40+time*4))*warp;
      const twist=warp*(1.95+.10*Math.sin(d*.32+time*3));
      const c=Math.cos(twist)*scale,s=Math.sin(twist)*scale;
      const worldX=i*sx-ARENA.halfWidth,worldY=j*sy-ARENA.halfHeight;
      const tx=clamp(x+dx*c-dy*s,-ARENA.halfWidth,ARENA.halfWidth)-worldX;
      const ty=clamp(y+dx*s+dy*c,-ARENA.halfHeight,ARENA.halfHeight)-worldY;
      const weight=falloff*falloff/(d*d+9),k=j*cols+i;
      this.targetX[k]+=tx*weight;this.targetY[k]+=ty*weight;
      this.targetCompression[k]+=scale*weight;this.weight[k]+=weight;
    }
  }
  advanceVortex(dt){
    const {warpX,warpY,compression,targetX,targetY,targetCompression,weight}=this;
    const attack=1-Math.exp(-10*dt),release=1-Math.exp(-4.8*dt);
    for(let k=0;k<warpX.length;k++){
      const w=weight[k],a=w>0?attack:release;
      warpX[k]+=( (w>0?targetX[k]/w:0)-warpX[k])*a;
      warpY[k]+=( (w>0?targetY[k]/w:0)-warpY[k])*a;
      compression[k]+=( (w>0?targetCompression[k]/w:1)-compression[k])*a;
      targetX[k]=targetY[k]=targetCompression[k]=weight[k]=0;
    }
  }
  wake(x,y,vx,vy,dt){
    const speed=Math.hypot(vx,vy)||1;
    const radius=3.9;
    for(let j=Math.max(1,Math.ceil((y-radius+ARENA.halfHeight)/this.sy));j<=Math.min(this.rows-2,(y+radius+ARENA.halfHeight)/this.sy);j++){
      for(let i=Math.max(1,Math.ceil((x-radius+ARENA.halfWidth)/this.sx));i<=Math.min(this.cols-2,(x+radius+ARENA.halfWidth)/this.sx);i++){
        const dx=i*this.sx-ARENA.halfWidth-x,dy=j*this.sy-ARENA.halfHeight-y;
        const f=Math.max(0,1-Math.hypot(dx,dy)/radius)**2*dt*590/speed;
        const k=j*this.cols+i;this.vx[k]+=vx*f;this.vy[k]+=vy*f;
      }
    }
  }
  front(x,y,previous,radius){
    for(let j=1;j<this.rows-1;j++)for(let i=1;i<this.cols-1;i++){
      const dx=i*this.sx-ARENA.halfWidth-x,dy=j*this.sy-ARENA.halfHeight-y;
      const d2=dx*dx+dy*dy;
      if(d2<=previous*previous || d2>radius*radius)continue;
      const k=j*this.cols+i,d=Math.sqrt(d2),f=53/(d*(1+d*.013));
      this.vx[k]+=dx*f;this.vy[k]+=dy*f;
    }
  }
  step(dt) {
    const {cols,rows,x,y,vx,vy}=this, decay=Math.exp(-3.15*dt);
    for(let j=1;j<rows-1;j++) for(let i=1;i<cols-1;i++) {
      const k=j*cols+i;
      vx[k]=clamp((vx[k]+dt*(126*(x[k-1]+x[k+1]+x[k-cols]+x[k+cols]-4*x[k])-13*x[k]))*decay,-34,34);
      vy[k]=clamp((vy[k]+dt*(126*(y[k-1]+y[k+1]+y[k-cols]+y[k+cols]-4*y[k])-13*y[k]))*decay,-34,34);
    }
    for(let k=0;k<x.length;k++) { x[k]=clamp(x[k]+vx[k]*dt,-5,5); y[k]=clamp(y[k]+vy[k]*dt,-5,5); }
    this.advanceVortex(dt);
  }
}
