import test from "node:test";
import assert from "node:assert/strict";
import { Group, Vector3 } from "three";
import { boatStation, deckPlaces, waterEdge, floatAt, crossingStation, marchingKit } from "../../src/components/hero/replayCrossing.js";
import { readFileSync } from "node:fs";
import { taiwuOutcrops } from "../../src/components/hero/replayTaiwu.js";

function validMesh(g) {
  const {position, color} = g.attributes;
  assert.ok(position.count > 0);
  assert.equal(position.count, color.count);
  assert.ok(position.array.every(Number.isFinite));
}

test("三路各有前後兩排，每排五個獨立船位", () => {
  const stations = Array.from({length:30}, (_, i) => crossingStation(i));
  for (const lane of [0,1,2]) for (const rear of [true,false]) {
    const files = stations.filter(s => s.lane === lane && s.rear === rear).map(s => s.file);
    assert.deepEqual(files, [0,1,2,3,4]);
  }
});


test("逐路按船型排序、箭頭前端是小船、雙桅位於中央後方", () => {
  for (let lane=0; lane<3; lane++){
    const slots=Array.from({length:10},(_,i)=>boatStation(lane*5+i%5+(i>=5?15:0)));
    assert.equal(slots[0].model,"skiff");
    assert.equal(slots[9].model,"trader");
    assert.equal(slots[9].wing,0);
    assert.equal(new Set(slots.map(s=>[s.wing,s.depth].join())).size,10);
    assert.ok(slots.every((s,i)=>!i||s.scale>=slots[i-1].scale));
  }
  assert.equal(new Set(deckPlaces.map(x=>x.join())).size,12);
  validMesh(marchingKit().geometry);
});

test("大嶝島十艘船隨潮避開灘面，包含斜岸和突出部",()=>{
  const edge=x=>-653+Math.max(0,4-Math.abs(x-250))+.1*(x-270);
  for(let i=0;i<10;i++){
    const x=270+(i-4.5)*5.65,k=.528*boatStation(5+i%5+(i>=5?15:0)).scale;
    for(const reach of [5.5,13,22.2]){
      const cz=floatAt(edge,x,reach,k);
      assert.ok(cz-7.5*k>waterEdge(edge,x,reach)+2);
      for(const side of [-1,1])assert.ok(cz-7.5*k>waterEdge(edge,x+side*2.3*k,reach)+2);
    }
  }
});

test("新船與棚屋都使用含貼圖的 Tripo GLB",()=>{
  for(const name of ["earthHut","strawShelter","skiff","trader"]){
    const b=readFileSync(new URL("../../src/components/hero/replayModels/"+name+".glb",import.meta.url));
    assert.equal(b.toString("ascii",0,4),"glTF");
    assert.equal(b.length,b.readUInt32LE(8));
    const g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
    assert.ok(g.meshes.length && g.images.length);
    assert.ok(g.nodes.some(n=>n.name.startsWith("tripo_node_")));
  }
});

test("太武山岩體分塊，排除無效高程", () => {
  const root = new Group(), scale = new Vector3(1,.8,.67);
  assert.equal(taiwuOutcrops(root,scale,()=>NaN),0);
  const count = taiwuOutcrops(root,scale,()=>42);
  assert.ok(count > 1);
  assert.equal(root.children.at(-1).children.reduce((sum,m) => sum + m.count,0),count);
});

import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { infantryTier, middleGeometry } from "../../src/components/hero/replayLod.js";
import { bindInfantry, pose } from "../../src/components/hero/homeReplayInfantry.js";

test("視距分級保留迴差，跨鏡頭直接選擇對應精度",()=>{
  assert.equal(infantryTier(8,2),0);
  assert.equal(infantryTier(14,0),0);
  assert.equal(infantryTier(14,1),1);
  assert.equal(infantryTier(70,1),1);
  assert.equal(infantryTier(70,2),2);
  assert.equal(infantryTier(100,0),2);
});

test("五款步兵同一套骨架支援三段網格及跨步接地",async()=>{
  await MeshoptSimplifier.ready;
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const oldSelf=globalThis.self, oldBitmap=globalThis.createImageBitmap;
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  try{
    for(const id of ["pla","pla1","pla2","pla3","roc"]){
      const bytes=readFileSync(new URL("../../src/components/hero/replayModels/"+id+".glb",import.meta.url));
      const asset=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),"");
      const unit=new Group();
      unit.add(bindInfantry(asset.scene,id!=="roc"));
      const mesh=unit.children[0].children[0],g=mesh.geometry;
      const low=middleGeometry(g,true),mid=middleGeometry(g);
      assert.ok(low.index.count<mid.index.count&&mid.index.count<g.index.count,id);
      for(const level of [g,mid,low]){
        mesh.geometry=level;
        assert.equal(level.attributes.skinIndex.count,g.attributes.position.count);
        for(let i=0;i<9;i++){
          pose(unit,i*.077,1,id!=="roc",1,false);
          unit.updateMatrixWorld(true);
          let min=Infinity;
          const v=new Vector3();
          for(let n=0;n<g.attributes.position.count;n++){
            if(g.attributes.position.getY(n)>.044)continue;
            mesh.getVertexPosition(n,v);
            min=Math.min(min,v.y);
          }
          assert.ok(Math.abs(min)<.003,id+" "+min);
        }
      }
    }
  }finally{
    if(oldSelf===undefined)delete globalThis.self;else globalThis.self=oldSelf;
    if(oldBitmap===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=oldBitmap;
  }
});
import { marchPose } from "../../src/components/hero/replayCrossing.js";


test("三款步兵的內嵌貼圖升為 4K，九項新裝具及民生模型使用 2K",async()=>{
  for(const id of ["pla1","pla2","pla3","pack","jar","mill","bench","plow","window","ridge","tile","gable"]){
    const bytes=readFileSync(new URL("../../src/components/hero/replayModels/"+id+".glb",import.meta.url));
    const len=bytes.readUInt32LE(12),g=JSON.parse(bytes.subarray(20,20+len));
    assert.equal(g.meshes.length,1,id);
    const v=g.bufferViews[g.images[0].bufferView],start=28+len+(v.byteOffset||0);
    const jpg=bytes.subarray(start,start+v.byteLength);
    assert.equal(jpg.readUInt16BE(0),0xffd8);
    let p=2;
    while(p+9<jpg.length && ![0xffc0,0xffc2].includes(jpg.readUInt16BE(p))){
      p+=2+jpg.readUInt16BE(p+2);
    }
    assert.ok(p+9<jpg.length,id);
    const image={width:jpg.readUInt16BE(p+7),height:jpg.readUInt16BE(p+5)};
    const side=id.startsWith("pla")?4096:2048;
    assert.deepEqual([image.width,image.height],[side,side],id);
  }
});

test("五套登船姿態的上肢有差異，裝具跟隨胸椎、不會重複掛載",()=>{
  const man=new Group(),bones=Array.from({length:11},()=>new Group());
  bones[0].position.y=.49;
  bones[1].rotation.set(.11,.07,.02);
  man.userData.model="pla2";
  man.userData.sling=new Group();
  man.add(...Array.from({length:8},()=>new Group()));
  const poses=new Set();
  for(let i=0;i<5;i++){
    man.children[7].quaternion.identity();
    marchPose(man,bones,new Group(),1.5,i,.14,0,new Group());
    const sling=man.userData.sling;
    assert.equal(sling.children.length,2);
    assert.equal(man.userData.pouches.parent,sling);
    assert.ok(sling.quaternion.equals(bones[1].quaternion));
    const pivot=new Vector3(0,6.16,0).applyQuaternion(sling.quaternion).add(sling.position);
    assert.ok(pivot.distanceTo(new Vector3(0,6.27,0))<1e-5);
    poses.add([5,6,9,10].map(j=>bones[j].rotation.toArray().slice(0,3).map(v=>v.toFixed(2))).join());
  }
  assert.equal(poses.size,5);
});

test("太武山岩體使用平滑共頂點網格，單塊超過兩千面",()=>{
  const root=new Group();
  taiwuOutcrops(root,new Vector3(1,.8,.67),()=>42);
  for(const m of root.children[0].children){
    const g=m.geometry;
    assert.ok(g.index.count/3>2000);
    assert.ok(g.attributes.position.count<g.index.count/3);
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
  }
});

test("最後一排沿舷側繞過後艙才向內移動",async()=>{
  const {deckStep}=await import("../../src/components/hero/replayCrossing.js");
  for(const side of [-1,1]){
    for(let i=0;i<=100;i++){
      const [x,z]=deckStep("junk",side,side*.68,-4.74,i/100);
      if(z>=-4.42)assert.ok(Math.abs(x)>1.56);
    }
    assert.deepEqual(deckStep("junk",side,side*.68,-4.74,1),[side*.68,-4.74]);
  }
});
