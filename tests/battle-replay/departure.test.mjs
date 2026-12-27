import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { departureBank, shoreDistance } from "../../src/components/hero/replayHabitat.js";
import { formationLayer } from "../../src/components/hero/replayFormations.js";

test("大嶝候船隊列可倒帶，保持在岸上，出航後不加入戰鬥", () => {
  const scene = new T.Scene();
  scene.scale.set(1, .8, .67);
  const edge = x => -640 + (x - 270) * .28;
  const surface = (x,z) => .42 + (edge(x)-z)*.063;
  const bank = departureBank(scene,edge,surface);
  const sample = s => {
    const rows = [];
    bank.queue(s,(x,y,z) => {
      assert.ok(edge(x)>z);
      assert.equal(y,surface(x,z));
      rows.push([x,z]);
    });
    return rows;
  };
  const initial=sample(0), waiting=sample(5);
  assert.equal(initial.length,120);
  assert.deepEqual(initial,sample(0));
  assert.ok(waiting.every(([x,z],i)=>edge(x)-z < edge(initial[i][0])-initial[i][1]));
  const units=formationLayer(scene,[]);
  for (const [s,count] of [[0,120],[16,0],[2,120]]) {
    units.prepare(new T.PerspectiveCamera(),720,s,true,false,bank);
    assert.equal(units.count(),count);
    units.restore();
  }
  units.dispose();
});

test("離岸距離按整條岸線量度，包含最後一條閉合邊和地圖縱軸比例", () => {
  const coast = [[0,0],[200,0],[200,200],[0,200]];
  assert.equal(shoreDistance(100,40,coast,.5),20);
  assert.equal(shoreDistance(9,100,coast,.5),9);
  assert.equal(shoreDistance(100,100,coast,.5),50);
});

test("候船方向沿彎道改變，灌木不進入裸灘",()=>{
  const scene=new T.Scene();
  scene.scale.set(1,.8,.67);
  const edge=x=>-640+(x-270)*.28;
  const bank=departureBank(scene,edge,(x,z)=>.42+(edge(x)-z)*.063);
  const headings=[];
  for (const t of [0,1.5,3]) {
    let slot=0;
    bank.queue(t,(x,y,z,yaw)=>(headings[slot++]??=[]).push(yaw));
  }
  const turns = Array.from({length:5},(_,i)=>{
    const file=headings.slice(i*24,i*24+6).flat();
    return Math.max(...file)-Math.min(...file);
  });
  assert.ok(turns.every(turn=>turn>.2));
  assert.ok(turns.filter(turn=>turn>.55).length>=3);
  const mat=new T.Matrix4();
  for(const mesh of bank.group.children.slice(1)){
    assert.ok(mesh.count>0);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,mat);
      assert.ok(edge(mat.elements[12])*.67-mat.elements[14]>7.69);
    }
  }
});

test("候船漁具及行李落在乾岸，地面缺資料時略過",()=>{
  const scene=new T.Scene();
  scene.scale.set(1,.795,.6724);
  const edge=x=>-660+.02*(x-240);
  const height=(x,z)=>.42+(edge(x)-z)*.063;
  const props=Object.fromEntries("fishnet fishpot coil anchor sail crates canteen roll satchel stretcher lamp".split(" ").map(id=>[id,new T.Group()]));
  const staged=surface=>departureBank(scene,edge,surface,props).group.userData.staging;
  const items=staged(height);
  for(const id of ["fishpot","crates"])assert.ok(items.some(item=>item.id===id));
  for(const {x,y,z} of items){
    assert.ok((edge(x)-z)*scene.scale.z>=5);
    assert.equal(y,height(x,z));
  }
  assert.deepEqual(staged(()=>NaN),[]);
});

test("補給車組避開保留區，地形缺值時不擺放",async()=>{
  const {provisionBank}=await import("../../src/components/hero/replaySupply.js");
  const group=new T.Group(),sites=[],mesh=new T.Mesh();
  const props={barrow:mesh,cart:mesh,crates:mesh};
  const lay=(floor,clear)=>provisionBank(group,sites,props,()=>-670,floor,.795,.67,clear);
  lay(()=>NaN,()=>true);
  lay(()=>1,()=>false);
  assert.equal(group.children.length,0);
  lay(()=>1,()=>true);
  assert.equal(sites.length,8);
  assert.ok(sites.every(s=>s.sacks===36&&s.crates===20));
  assert.equal(group.children.length,8*57);
  assert.deepEqual(new Set(sites.map(p=>p.id)),new Set(["cart","barrow","cycle"]));
});
