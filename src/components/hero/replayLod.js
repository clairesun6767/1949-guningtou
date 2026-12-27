import { displayMetre, projectedSpan } from "./replayWorld.js";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";

// Index-only simplification retains the GLB texture seams and original skin weights.
// Keep a full mesh when WebAssembly is unavailable or the input format differs.
let ready = false;
if (MeshoptSimplifier.supported)
  MeshoptSimplifier.ready.then(
    () => {
      ready = true;
    },
    () => {},
  );
const midLevels=new WeakMap(),airLevels=new WeakMap();
export function middleGeometry(source, aerial=false) {
  const levels=aerial?airLevels:midLevels;
  if (!ready || !source.index || source.groups.length) return source;
  if (levels.has(source)) return levels.get(source);
  const pos = source.attributes.position;
  if (pos.itemSize !== 3) return source;
  let xyz = pos.array;
  if (pos.isInterleavedBufferAttribute || !(xyz instanceof Float32Array)) {
    xyz = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      xyz[3 * i] = pos.getX(i);
      xyz[3 * i + 1] = pos.getY(i);
      xyz[3 * i + 2] = pos.getZ(i);
    }
  }
  const [indices] = MeshoptSimplifier.simplify(
    source.index.array,
    xyz,
    3,
    3 * Math.floor(source.index.count / (aerial?75:15)),
    aerial?.064:.018,
    aerial?["Permissive"]:[],
  );
  if (indices.length >= source.index.count || !indices.length) {
    levels.set(source, source);
    return source;
  }
  const mid = source.clone();
  mid.setIndex(new source.index.constructor(indices, 1));
  levels.set(source, mid);
  source.addEventListener("dispose", () => {
    levels.delete(source);
    mid.dispose();
  });
  return mid;
}

const original = new WeakMap();
export function updateTankTier(tanks, camera, height, scale, canvas) {
  const meta = [];
  for (const tank of tanks) {
    const body = tank.userData.variants?.m5a1;
    if (!body || !tank.visible) continue;
    const p = tank.position;
    const distance = Math.hypot(
      camera.position.x - p.x,
      camera.position.y - p.y * scale.y,
      camera.position.z - p.z * scale.z,
    );
    const pixels = projectedSpan(camera, height, 4.8 * displayMetre, distance);
    const close = pixels > (tank.userData.closeTank ? 18 : 25);
    tank.userData.closeTank = close;
    let faces = 0;
    body.traverse((part) => {
      if (!part.isMesh) return;
      if (!original.has(part)) original.set(part, part.geometry);
      const full = original.get(part);
      part.geometry = close ? full : middleGeometry(full);
      faces +=
        (part.geometry.index ?? part.geometry.attributes.position).count / 3;
    });
    meta.push({ close, faces });
  }
  canvas.dataset.tankGeometry = JSON.stringify(meta);
}

export function infantryTier(pixels,previous){
  if(pixels<(previous===0?16:12))return 0;
  if(pixels<(previous===2?68:84))return 1;
  return 2;
}

// Choose on the individual actor, not the origin of its formation.
// The same skeleton, pose, UVs and ground anchor survive a camera cut.
export function infantryDetail(units,scale){
  const tier=new WeakMap(),original=new WeakMap();
  return (camera,height,canvas)=>{
    const counts=[0,0,0];
    for(const {group} of units){
      if(!group.visible)continue;
      for(const man of group.children){
        if(!man.visible)continue;
        const model=man.userData.variants?.[man.userData.model];
        const body=model?.children[0]?.children[0];
        if(!body?.isSkinnedMesh||!model.visible)continue;
        const p=man.position,g=group.position,k=group.scale.x;
        const distance=Math.hypot(g.x+k*p.x-camera.position.x,
          (g.y+k*p.y)*scale.y+.425-camera.position.y,(g.z+k*p.z)*scale.z-camera.position.z);
        const pixels=projectedSpan(camera,height,11*man.scale.x*k,distance);
        const level=infantryTier(pixels,tier.get(man));
        tier.set(man,level);
        if(!original.has(body))original.set(body,body.geometry);
        const full=original.get(body);
        body.geometry=level===2?full:middleGeometry(full,level===0);
        counts[level]++;
        for(const bag of [man.userData.bag,man.userData.pouches])if(bag){
          if(!original.has(bag))original.set(bag,bag.geometry);
          const pack=original.get(bag);
          bag.geometry=level===2?pack:middleGeometry(pack,level===0);
        }
        man.userData.detail=level;
      }
    }
    canvas.dataset.infantryLod=counts.join(',');
  }
}
