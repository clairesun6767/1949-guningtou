import test from "node:test";
import assert from "node:assert/strict";
import {reviewSeconds,originalSeconds,revisedSeconds,duration} from "../../src/components/hero/replayTiming.js";
test("即時驗收導覽依原鏡頭延長，片尾切換固定在新版 142 秒",()=>{
  assert.equal(duration,150);
  for(const [a,b,len] of [[18,31,5],[54,69,19],[70,102,36]])
    assert.equal(revisedSeconds(b)-revisedSeconds(a),len);
  for(const [a,b,span] of [[10,13.5,5.5],[96,104,15],[105,112,12]])
    assert.equal(reviewSeconds(b)-reviewSeconds(a),span);
  for(const [a,b] of [[16,18],[29,23],[46,40],[85,103],[95,113],[96,114],[105,130],[112,142],[114,144],[120,150]])
    assert.equal(reviewSeconds(a),b);
});
test("新時間軸逐幀可逆，拖曳不跳過事件",()=>{
  for(let i=1;i<=duration*60;i++){
    const t=i/60;
    assert(originalSeconds(t)>originalSeconds(t-1/60));
    assert(Math.abs(reviewSeconds(originalSeconds(t))-t)<1e-9);
  }
});
import * as T from "three";
import {createSupport} from "../../src/components/hero/replaySupport.js";
test("砲火由三個地圖位置出發，拖曳可還原彈坑與空襲",()=>{
  const scene=new T.Scene();
  scene.scale.z=.67;
  const posts=[[553,320],[832,32],[927,610]].map(([x,z])=>({x,z,gun:{position:{y:1}}}));
  const unit={paths:[{start:16,end:42,c:new T.LineCurve3(new T.Vector3(289,0,170),new T.Vector3(284,0,263))}]};
  const draw=createSupport(scene,posts,[null,unit],()=>2);
  const noop=()=>{};
  const seek=(t,s=20)=>draw(t,s,[[71.65,182,54],[72.45,182,41]],noop,noop,noop);
  for(let i=0;i<3;i++){
    seek(36+.47*i+.0001);
    const line=scene.children[i];
    assert(line.visible);
    assert(Math.abs(line.position.x-posts[i].x)<1 && Math.abs(line.position.z-posts[i].z)<1);
  }
  const marks=()=>scene.children.slice(3).filter(m=>m.visible).length;
  seek(37.33);
  assert.equal(marks(),1);
  seek(36);
  assert.equal(marks(),0);
  seek(96,70);
  const baseline=marks();
  seek(99,72.6);
  assert.equal(marks(),baseline+2);
  seek(98,71.8);
  assert.equal(marks(),baseline+1);
  seek(15,15);
  assert.equal(marks(),0);
});
