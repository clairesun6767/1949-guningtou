import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {cattle} from "../../src/components/hero/replayCattle.js";

test("兩島水域均含完整邊界與後建水庫分層",()=>{
 const {features}=JSON.parse(readFileSync("data/kinmen-water.json"));
 for(const island of [0,1]){
   assert.ok(features.some(f=>f.island===island&&f.recent));
   assert.ok(features.some(f=>f.island===island&&!f.recent));
 }
 for(const f of features){
   if(f.name.includes("水庫"))assert.equal(f.recent,true);
   for(const p of f.paths){
     assert.deepEqual(p[0],p.at(-1));
     assert.ok(p.flat().every(Number.isFinite));
   }
 }
});

test("黃牛沿農地起伏行走，倒帶回到相同位置",async()=>{
 const b=readFileSync("src/components/hero/replayModels/ox.glb");
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 const asset=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),"");
 const g=new T.Group(),surface=(x,z)=>.02*z;
 const update=await cattle({loadAsync:async()=>asset},"",g,{y:.795,z:.67},[{kind:"tools",x:12,z:4,yaw:0}],surface,()=>true);
 const cow=g.children[0];
 update(0);const start=cow.position.clone();
 update(5);assert.ok(cow.position.distanceTo(start)>1);
 assert.equal(cow.position.y,surface(cow.position.x,cow.position.z));
 update(0);assert.ok(start.equals(cow.position));
});
