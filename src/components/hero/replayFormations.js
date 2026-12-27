import { middleGeometry } from "./replayLod.js";
import * as T from "three";
import { correctBasis, displayMetre, projectedSpan } from "./replayWorld.js";

// Reserve only the pixels occupied by visible actors. A large rectangle around
// the entire squad would also block labels in the gaps between its columns.
export function formationFootprints(scene, moving, camera, width, height, s) {
  const out=[], p=new T.Vector3();
  for(const {group,enemy} of moving){
    if(!group.visible||(enemy&&s>=83))continue;
    for(const man of group.children){
      if(!man.visible)continue;
      p.copy(man.position).multiplyScalar(group.scale.x).add(group.position)
        .multiply(scene.scale).project(camera);
      if(Math.abs(p.z)>1||Math.abs(p.x)>1||Math.abs(p.y)>1)continue;
      const x=(1+p.x)*width*.5,y=(1-p.y)*height*.5;
      out.push({left:x-5,right:x+5,top:y-15,bottom:y+3});
    }
  }
  return out;
}

// On a crowded overview identify the nearest visible defending group for
// each approach. Screen proximity only affects labels, never combat events.
export function nearbyLabels(scene,moving,camera,width,height,s) {
  const selected = new Set();
  if(s>=83 || width<740)return selected;
  const dots = [];
  for(const u of moving){
    if(!u.group.visible)continue;
    const p=u.group.position.clone().multiply(scene.scale).project(camera);
    if(Math.abs(p.x)>.99||Math.abs(p.y)>.94||Math.abs(p.z)>1)continue;
    dots.push({u,x:p.x*width*.5,y:p.y*height*.5});
  }
  for(const a of dots){
    if(!a.u.enemy)continue;
    let nearest,limit=Math.min(146,height*.14)**2;
    for(const b of dots){
      if(b.u.enemy)continue;
      const d=(b.x-a.x)**2+(b.y-a.y)**2;
      if(d<limit){limit=d;nearest=b.u;}
    }
    if(nearest)selected.add(nearest);
    if(selected.size>=(width<1200?1:3))break;
  }
  return selected;
}

// Sample the same eased segment used by the simulation. Convert its tangent
// to the displayed ground plane before orienting the model or projecting it.
export function advanceDirection(paths, seconds, scale) {
  const leg = paths.find(p => seconds >= p.start && seconds < p.end);
  if (!leg || leg.c.getLength() <= 2) return null;
  const t = (seconds - leg.start) / (leg.end - leg.start);
  const v = leg.c.getTangentAt(t*t*(3-2*t));
  v.set(v.x * scale.x, 0, v.z * scale.z);
  return v.lengthSq() > 1e-10 ? v.normalize() : null;
}

export function overviewScale(pixels) {
  // Keep a readable silhouette in the overview and release exaggeration
  // continuously before the viewer reaches the ground camera.
  return T.MathUtils.clamp(13 / Math.max(.01,pixels),1,4.65);
}

// A view of the existing squads, never an additional source of troops.
// Each proxy shares its actor's anchor after terrain and collision correction.
export function formationLayer(scene, moving) {
  const root = new T.Group();
  scene.add(root);
  const capacity = 240 + moving.reduce((n, u) => n + u.group.children.length, 0);
  const trunk = new T.BoxGeometry(),
    head = new T.IcosahedronGeometry(0.5, 0);
  const cloth = new T.MeshLambertMaterial();
  function batch(geometry, max) {
    const m = new T.InstancedMesh(geometry, cloth, max);
    m.frustumCulled = false;
    m.castShadow = true;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(m);
    return m;
  }
  const kit = batch(trunk, capacity * 7),
    helmets = batch(head, capacity);
  const local = new T.Object3D(),
    actor = new T.Object3D(),
    pos = new T.Vector3();
  const colors = [
    0x314839, 0x946442, 0x30261f, 0x596048, 0xb48756, 0x24231e, 0xc39164,
  ].map((c) => new T.Color(c));
  function part(m, c, x, y, z, w, h, d, tilt = 0) {
    local.position.set(x, y, z);
    local.scale.set(w, h, d);
    local.rotation.x = tilt;
    local.updateMatrix();
    m.setMatrixAt(m.count, local.matrix.premultiply(actor.matrix));
    m.setColorAt(m.count++, colors[c]);
  }
  function soldier(column, stride, waiting=false) {
    part(kit, column, 0, 0.62, 0.03, 0.26, 0.41, 0.2, 0.13);
    part(kit, 2, 0, 0.64, -0.105, 0.24, 0.26, 0.11, 0.13);
    for (const side of [-1, 1]) {
      part(
        kit,
        column,
        side * 0.081,
        0.23,
        side * 0.2 * Math.sin(stride),
        0.102,
        0.46,
        0.105,
        side * stride,
      );
      if(waiting) part(kit,column,side*.162,.592,.047,.074,.34,.085,-.16+side*stride*.55);
      else part(kit, column, side * 0.16, 0.65, 0.118, 0.078, 0.29, 0.09, -0.91);
    }
    if(waiting) part(kit,5,.118,.71,-.183,.034,.036,.735,-1.36);
    else part(kit, 5, 0.105, 0.65, 0.24, 0.04, 0.045, 0.73, -0.21);
    part(helmets, 3 + column, 0, 0.899, 0.055, 0.228, 0.212, 0.235);
  }
  const reduced = [], hidden = [], scaled = [],
    distant = new WeakMap();
  function prepare(camera, viewport, s, enabled, panoramic = true, bank) {
    kit.count = helmets.count = 0;
    root.visible = enabled;
    if (!enabled) return;
    for (const { group, enemy, paths } of moving) {
      if (!group.visible || (enemy && s >= 83)) continue;
      if(group.children.some(man=>man.userData.variants?.[man.userData.model]?.children[0]?.children[0]?.isSkinnedMesh))continue;
      const distance = pos
        .copy(group.position)
        .multiply(scene.scale)
        .distanceTo(camera.position);
      const pixels = projectedSpan(
        camera,
        viewport,
        1.7 * displayMetre,
        distance,
      );
      const far = pixels < (panoramic ? (distant.get(group) ? 6 : 4.8) : (distant.get(group) ? 10 : 8));
      distant.set(group, far);
      const scale = panoramic ? overviewScale(pixels) : 1;
      if (!far) {
        for (const man of group.children) {
          if (scale!==1) {
            scaled.push(man,man.matrix.clone());
            man.matrix.scale(pos.setScalar(scale));
          }
          const rig = man.userData.variants?.[enemy ? "pla" : "roc"];
          const body = rig?.children[0]?.children[0];
          if (pixels < 50 && body?.isSkinnedMesh && rig.visible) {
            reduced.push(body, body.geometry);
            body.geometry = middleGeometry(body.geometry);
          }
        }
        continue;
      }
      const dir = advanceDirection(paths, s, scene.scale);
      const walking = !!dir;
      const yaw = dir ? Math.atan2(dir.x, dir.z) : enemy ? 0 : Math.PI;
      const column = enemy ? 1 : 0;
      for (const [j, man] of group.children.entries()) {
        if (!man.visible) continue;
        hidden.push(man);
        man.visible = false;
        actor.position
          .copy(man.position)
          .multiplyScalar(group.scale.x)
          .add(group.position);
        actor.rotation.y = yaw;
        actor.scale.setScalar(scale * displayMetre * 1.7);
        actor.updateMatrix();
        correctBasis(actor.matrix, scene.scale);
        const stride = walking ? 0.58 * Math.sin(s * 10 + j * 2.41) : 0.12;
        soldier(column, stride);
      }
    }
    if (bank && s < 16) bank.queue(s, (x,y,z,yaw,stride) => {
      actor.position.set(x,y,z);
      actor.rotation.y = yaw;
      actor.scale.setScalar(displayMetre * 1.7);
      actor.updateMatrix();
      correctBasis(actor.matrix, scene.scale);
      soldier(1, stride, true);
    });
    for (const mesh of root.children) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  function restore() {
    for(let i=0;i<scaled.length;i+=2)scaled[i].matrix.copy(scaled[i+1]);
    scaled.length=0;
    for (let i = 0; i < reduced.length; i += 2)
      reduced[i].geometry = reduced[i + 1];
    reduced.length = 0;
    for (const g of hidden) g.visible = true;
    hidden.length = 0;
    root.visible = false;
  }
  return {
    prepare,
    restore,
    count: () => helmets.count,
    dispose() {
      scene.remove(root);
      for (const m of root.children) m.dispose();
      trunk.dispose();
      head.dispose();
      cloth.dispose();
    },
  };
}
