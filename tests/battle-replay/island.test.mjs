import test from "node:test";
import assert from "node:assert/strict";
import { islandWoodland } from "../../src/components/hero/replayIsland.js";

test("主島林群覆蓋東西南北，避開村宅、低灘和行軍路線，重載時位置固定",()=>{
  const options={
    scale:{y:.795,z:.67},solid:(x,z)=>x>0&&x<1200&&z>-400&&z<1000,
    coastal:x=>x<50,road:(x,z)=>Math.abs(z-330)<3,
    route:x=>Math.abs(x-560)<10,homes:[{x:888,z:500,size:5}],
    surface:x=>x<50?1:5,forest:x=>x>790,
  };
  const plants=[],again=[];
  assert.equal(islandWoodland({...options,plants}),plants.length);
  islandWoodland({...options,plants:again});
  assert.deepEqual(plants,again);
  for(const [x,y,z,id,h] of plants){
    assert.ok([x,y,z,id,h].every(Number.isFinite));
    assert.ok(x>=50&&!options.road(x,z)&&!options.route(x));
    assert.ok(Math.hypot(x-888,(z-500)*.67)>3.9);
  }
  for(const x of [150,600,1020])for(const z of [-200,250,750])
    assert.ok(plants.some(([u,,v])=>Math.abs(x-u)<110&&Math.abs(z-v)<135));
});
