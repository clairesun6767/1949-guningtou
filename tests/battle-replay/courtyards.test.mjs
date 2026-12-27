import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { courtyardKit } from "../../src/components/hero/replayCourtyards.js";

test("courtyard meshes share an atlas, preserve footprint and use valid indexed triangles", () => {
  const noop = () => {};
  const ctx = { save:noop, restore:noop, translate:noop, beginPath:noop, rect:noop, clip:noop, fillRect:noop };
  const maps = [];
  const kit = courtyardKit(T, {createElement:()=>({getContext:()=>ctx})}, maps);
  assert.equal(kit.length,4);
  assert.equal(maps.length,1);
  const a=new T.Vector3(), b=a.clone(), c=a.clone();
  for(const {type,mat,box,o,mid} of kit){
    assert.equal(mat.map,maps[0]);
    assert.ok(mid.index.count < o.geometry.index.count);
    assert.ok(mid.boundingBox.equals(box));
    console.log(type, o.geometry.index.count/3, mid.index.count/3);
    for(const g of [mid,o.geometry]){
      const {position,uv}=g.attributes;
      assert.ok(uv.array.every(x=>x>=0 && x<=1));
      assert.equal(position.count,uv.count);
      const ix=g.index.array;
      assert.ok(ix.every(i=>i<position.count));
      for(let i=0;i<ix.length;i+=3){
        a.fromBufferAttribute(position,ix[i]);
        b.fromBufferAttribute(position,ix[i+1]);
        c.fromBufferAttribute(position,ix[i+2]);
        assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-15);
      }
    }
  }
});

test("兩種院落各有六套整棟屋頂，遠近皆切換，不套用到土房",()=>{
  const ctx=new Proxy({},{get:(o,key)=>o[key]??(()=>{})});
  const kit=courtyardKit(T,{createElement:()=>({getContext:()=>ctx})},[]);
  for(const home of kit){
    const variants=[home,...home.variants];
    assert.equal(variants.length,home.type<2?6:1);
    for(const models of [variants.map(v=>v.mid),variants.map(v=>v.o.geometry)]){
      assert.equal(new Set(models.map(g=>g.attributes.position.array.join(","))).size,variants.length);
      for(const g of models){
        assert.ok(g.attributes.position.array.every(Number.isFinite));
        assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
      }
    }
  }
});
