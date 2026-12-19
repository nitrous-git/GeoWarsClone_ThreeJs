import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { World } from '../src/game/world.js';

test('five starting hull points are represented in the HUD and restored on restart',()=>{
  const w=new World(71);
  assert.equal(w.player.hull,5);
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const hull=html.match(/<div id="hull" aria-label="(\d+) hull points">([\s\S]*?)<\/div>/);
  assert.equal(Number(hull[1]),w.player.hull);
  assert.equal(hull[2].match(/<i><\/i>/g).length,w.player.hull);
  for(let remaining=4;remaining>=0;remaining--){
    w.player.grace=0;
    w.hurt();
    assert.equal(w.player.hull,remaining);
    assert.equal(w.over,remaining===0);
    assert.equal(w.events.at(-1).type,remaining?'damage':'death');
    w.hurt();
    assert.equal(w.player.hull,remaining);
  }
  w.reset(71);
  assert.equal(w.player.hull,5);
  assert.equal(w.over,false);
});
