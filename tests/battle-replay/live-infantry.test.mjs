import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {walkSpace} from "../../src/components/hero/replayObstacles.js";
import {pose,separate} from "../../src/components/hero/homeReplayInfantry.js";
import {rifleFire} from "../../src/components/hero/homeReplayDetail.js";

test("旋轉屋身、樹幹及院牆使用地面顯示尺度，避障不改動模型位置",()=>{
  const h={x:2,z:3,yaw:Math.PI,size:2,type:0};
  const scene=walkSpace([h],[{box:{min:{x:-1,z:-.5},max:{x:1,z:.5}}}],
    [{x:12,z:5,r:.32}],[[0,1,12]],.67);
  for(const [x,z] of [[2,3],[2,5.8],[12,5],[0,12]]){
    const a={x,z,r:.36};
    assert(scene.correct(a,false)>0);
    scene.resolve(a,()=>100,[]);
    assert(scene.correct(a,false)<.005);
  }
  assert.equal(scene.correct({x:3.6,z:3,r:.36},false),0);
  assert.deepEqual([h.x,h.z],[2,3]);
});

test("密集林地的步兵在跳時後可重現位置，不穿過固定樹幹",()=>{
  const trunks=Array.from({length:225},(_,i)=>({x:i%15*2-14,z:Math.floor(i/15)*2-14,r:.32}));
  const space=walkSpace([],[],trunks,[],.67);
  const group=new T.Group();
  group.scale.setScalar(.364);group.userData.heading=.4;
  for(let i=0;i<18;i++)group.add(new T.Group());
  const at=t=>{
    separate([{group,paths:[]}],[],()=>0,space,t);
    assert.equal(space.checked,18);
    assert(space.penetration<.005);
    return group.children.map(m=>m.position.toArray());
  };
  const a=at(32);at(84);assert.deepEqual(at(32),a);
});

test("三種動作的姿態有別，投降時一律切換放下武器的動作",()=>{
  const bones=Array.from({length:11},()=>new T.Bone());
  const unit={children:[{children:[{skeleton:{bones},geometry:{userData:{}}}]}]};
  const styles=new Set();
  for(let j=0;j<3;j++){
    pose(unit,21,1,true,j,false);
    styles.add(bones[4].rotation.x.toFixed(4)+","+bones[1].rotation.x.toFixed(4));
    pose(unit,84,0,true,j,false);
    assert.equal(bones[5].rotation.x,-.35);
  }
  assert.equal(styles.size,3);
});

test("槍口焰依敵我距離及時間啟動，投降後停止，倒帶可重現",()=>{
  const units=[true,false].map(enemy=>{
    const group=new T.Group(),man=new T.Group();
    for(let i=0;i<8;i++)man.add(new T.Group());
    group.add(man);group.position.x=enemy?0:20;
    return {group,enemy};
  });
  const shoot=rifleFire(T,new T.Scene(),units);
  function count(t){
    const flashes=[];
    shoot(t,{puff:(...args)=>flashes.push(args)},t);
    return flashes;
  }
  const start=count(20.42);
  assert(start.length>=2);
  assert.equal(count(83).length,0);
  assert.deepEqual(count(20.42),start);
  units[1].group.position.x=150;assert.equal(count(20.42).length,0);
});
