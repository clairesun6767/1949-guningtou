import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { replayGrid, correctBasis, projectedSpan } from "../../src/components/hero/replayWorld.js";
import { formationLayer } from "../../src/components/hero/replayFormations.js";

test("terrain metres and geographic coordinates preserve the five settlement anchors", () => {
  const grid = replayGrid(15.09, 10.15);
  for (const [x,z] of [[150,54],[127,65],[166,84],[244,202],[426,238]]) {
    const p = {x,y:1.3,z};
    const a=grid.fromMetres(grid.toMetres(p));
    const b=grid.fromLonLat(grid.toLonLat(p));
    assert.ok(Math.hypot(a.x-x,a.y-p.y,a.z-z,b.x-x,b.z-z)<1e-8);
  }
  assert.throws(()=>replayGrid(0,1),RangeError);
});

test("nonuniform terrain basis does not distort models or scale foot positions",()=>{
  const parent=new T.Vector3(1,.8,.67);
  const m=new T.Matrix4().makeRotationY(.75).setPosition(8,7,6);
  correctBasis(m,parent);
  assert.deepEqual(m.elements.slice(12),[8,7,6,1]);
  const world=new T.Matrix4().makeScale(...parent).multiply(m);
  for(let i=0;i<3;i++)assert.ok(Math.abs(new T.Vector3().setFromMatrixColumn(world,i).length()-1)<1e-9);
});

test("perspective and orthographic projected span use different distance rules",()=>{
  const p=new T.PerspectiveCamera(49,16/9,.35,7200);
  const o=new T.OrthographicCamera(-200,200,100,-100);
  assert.equal(projectedSpan(p,1080,5,80),2*projectedSpan(p,1080,5,160));
  assert.equal(projectedSpan(o,1080,5,80),projectedSpan(o,1080,5,160));
  o.zoom=3;
  o.updateProjectionMatrix();
  assert.ok(Math.abs(projectedSpan(o,1080,5,160)-81)<1e-6);
});

test("far proxy batches follow the original squad and restore actors after drawing",()=>{
  const scene=new T.Scene();
  scene.scale.set(1,.8,.67);
  const group=new T.Group(), man=new T.Group(), hidden=new T.Group();
  group.position.set(42,2,22);
  group.scale.setScalar(.36);
  man.position.set(4,-1,7);
  hidden.visible=false;
  group.add(man,hidden);
  const view=formationLayer(scene,[{group,enemy:true,paths:[]}]);
  const camera=new T.PerspectiveCamera(49,16/9,.35,7200);
  const run=(distance,t=41.32,enabled=true)=>{
    camera.position.copy(group.position).multiply(scene.scale);
    camera.position.z+=distance;
    view.prepare(camera,1080,t,enabled);
    const n=view.count();
    assert.equal(man.visible,n===0);
    assert.equal(hidden.visible,false);
    if(n){
      const matrix=new T.Matrix4();
      scene.children[0].children[0].getMatrixAt(0,matrix);
      assert.ok(Math.abs(matrix.elements[12]-(42+4*.36))<1e-5);
    }
    view.restore();
    assert.equal(man.visible,true);
    assert.equal(hidden.visible,false);
    return n;
  };
  assert.equal(run(350),1);
  assert.equal(run(190),1);
  assert.equal(run(100),0);
  assert.equal(run(190),0);
  assert.equal(run(350,84),0);
  assert.equal(run(350,41,false),0);
  view.dispose();
  assert.equal(scene.children.length,0);
});

test("overview scale and label protection follow actors without altering the next draw", async () => {
  const { overviewScale, formationFootprints } = await import("../../src/components/hero/replayFormations.js");
  assert.equal(overviewScale(80), 1);
  assert.equal(overviewScale(0), 4.65);
  assert.equal(overviewScale(6.5),2);
  const scene=new T.Scene(),group=new T.Group(),man=new T.Group();
  group.scale.setScalar(.364);
  group.add(man);
  const camera=new T.PerspectiveCamera(49,16/9,.35,7200);
  camera.position.z=146;
  camera.updateMatrixWorld();
  const moving=[{group,enemy:true,paths:[]}];
  const view=formationLayer(scene,moving);
  const [region]=formationFootprints(scene,moving,camera,1920,1080,43);
  assert.ok(region.left<960 && region.right>960 && region.top<540 && region.bottom>540);
  assert.equal(formationFootprints(scene,moving,camera,1920,1080,83).length,0);
  const before=man.matrix.clone();
  for(let i=0;i<2;i++){
    view.prepare(camera,1080,43,true,true);
    assert.ok(man.matrix.elements[0]>1);
    view.restore();
    assert.ok(man.matrix.equals(before));
  }
  man.visible=false;
  assert.equal(formationFootprints(scene,moving,camera,1920,1080,43).length,0);
  view.dispose();
});
