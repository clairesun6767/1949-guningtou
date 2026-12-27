import test from "node:test";
import assert from "node:assert/strict";
import {PerspectiveCamera} from "three";
import {routeArrow} from "../../src/components/hero/replayArrow.js";
import {projectedSpan} from "../../src/components/hero/replayWorld.js";

const camera=new PerspectiveCamera(49,16/9,.35,7200);
const line=(distance,depth)=>[{x:0,y:40,distance:0,depth},{x:distance,y:40,distance,depth}];

test("行軍箭身依屋寬投影，近景和短路段不遮滿畫面",()=>{
  const near=routeArrow(line(500,50),camera,1920,1080);
  const far=routeArrow(line(500,100),camera,1920,1080);
  assert.equal(near.size,projectedSpan(camera,1080,3.6,50));
  assert.equal(near.size,2*far.size);
  assert(near.head.includes("L500.0 40.0L"));
  assert(routeArrow(line(500,1),camera,360,800).size<50);
  assert(routeArrow(line(36,1),camera,360,800).size<=10);
  assert.equal(routeArrow(line(1,20),camera,360,800),null);
  assert.equal(routeArrow([],camera,360,800),null);
});

test("箭頭沿彎道轉向，箭尖停在當前路徑端點",()=>{
  const path=line(100,100);
  path.push({x:100,y:140,distance:200,depth:100});
  const arrow=routeArrow(path,camera,1920,1080);
  assert(arrow.shaft.startsWith("M0.0 40.0L100.0 40.0"));
  assert(arrow.head.includes("L100.0 140.0L"));
  assert(!arrow.head.includes("NaN"));
});
