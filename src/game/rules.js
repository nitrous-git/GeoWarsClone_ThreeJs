// World coordinates are measured in arena units. Positive Y points up.
export const ARENA = Object.freeze({ halfWidth: 52, halfHeight: 31 });
export const STEP = 1 / 60;
export const TAU = Math.PI * 2;
export const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
export const N = Object.freeze({
  hunter: { radius: .88, hp: 1, value: 80, color: 0x45cfff },
  spinner: { radius: 1.02, hp: 2, value: 125, color: 0xfc54bc },
  stalker: { radius: .88, hp: 2, value: 180, color: 0xc1fc52 },
  snake: { radius: 1.04, hp: 4, value: 320, color: 0xffac31 },
  well: { radius: 1.75, hp: 10, value: 600, color: 0xff9055 }
});
export const WEAPONS = [
  { name: 'Pulse lance', score: 0, interval: .127, angles: [0] },
  { name: 'Twin lance', score: 1500, interval: .124, angles: [-.026, .026] },
  { name: 'Trident', score: 4500, interval: .118, angles: [-.135, 0, .135] },
  { name: 'Nova array', score: 12000, interval: .105, angles: [-.18, -.05, .05, .18] },
  // At 60 Hz Nova fires 34.3 shots/s. Trade coverage for accuracy or recovery.
  { name: 'Rail train', score: 24000, interval: .10, color: 0x59edff,
    fire(emit){ for(const speed of [88,70,54])emit(0,0,speed); } },
  { name: 'Grid lock', score: 42000, interval: .18, color: 0x7dffbc,
    fire(emit){ for(const lane of [-1.65,0,1.65]){emit(0,lane,76);emit(0,lane,59);} } },
  { name: 'Helix', score: 68000, interval: .115, color: 0xd895ff,
    fire(emit){ emit(-.037);emit(.037);emit(0,0,65,1);emit(0,0,65,-1); } },
  { name: 'Scissors', score: 102000, interval: .13, color: 0xff638a,
    fire(emit,n){
      const angle=n%2?.17:.085;
      emit(0);emit(-angle,1.8);emit(angle,-1.8);emit(n%2?.21:-.21);
    } },
  { name: 'Pinwheel', score: 145000, interval: .10, color: 0x79abff,
    fire(emit,n){
      const a=n*TAU/17;
      emit(-.035);emit(.035);emit(a);emit(a+Math.PI);
    } },
  { name: 'Star loom', score: 200000, interval: .16, color: 0xffca55,
    fire(emit,n){
      emit(0,0,80);emit(0,0,61);
      for(const side of [-1,1]){
        emit(side*(n%2?.085:.20));
        emit(side*(n%2?.32:.13),0,65,side);
      }
    } }
];
export const FIRST_ADVANCED = 4;
export const ROTATION_SCORE = 60000;
export const PULSE_RADIUS = ARENA.halfWidth * 1.36;
export const PULSE_DURATION = 1.08;
export const PULSE_TIME = 12;
export const clock = n => String(Math.floor(n / 60)).padStart(2,'0') + ':' + String(Math.floor(n % 60)).padStart(2,'0');
export const digits = n => String(Math.floor(n)).padStart(6,'0');
export function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
