import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The shore group has already cancelled the vertical and north-south map scales.
function freightCycle(){
  const pieces=[];
  const steel=0x443c30,wood=0x806646;
  function part(g,x,y,z,tint){
    const c=new T.Color(tint),a=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3)c.toArray(a,i);
    g.setAttribute("color",new T.BufferAttribute(a,3));
    pieces.push(g.translate(x,y,z));
  }
  function rod(a,b,r=.012,tint=steel){
    const p=new T.Vector3(...a),q=new T.Vector3(...b);
    const d=q.clone().sub(p),m=q.add(p).multiplyScalar(.5);
    const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
    part(new T.CylinderGeometry(r,r,d.length(),6).applyQuaternion(rot),...m.toArray(),tint);
  }
  for(const [x,z] of [[0,.64],[-.35,-.35],[.35,-.35]]){
    part(new T.TorusGeometry(.19,.016,6,32).rotateY(Math.PI/2),x,.206,z,0x28251e);
    for(let i=0;i<14;i++)rod([x,.206,z],[x,.206+.19*Math.cos(i*.449),z+.19*Math.sin(i*.449)],.003);
  }
  rod([-.35,.206,-.35],[.35,.206,-.35]);
  rod([0,.206,-.35],[0,.18,.19]);
  rod([0,.18,.19],[0,.54,.07]);
  rod([0,.18,.19],[0,.46,.57]);
  rod([0,.45,.1],[0,.46,.57]);
  rod([0,.206,.64],[0,.64,.51]);
  rod([-.16,.64,.51],[.16,.64,.51]);
  part(new T.BoxGeometry(.15,.045,.15),0,.55,.07,0x463022);
  for(let i=0;i<6;i++)part(new T.BoxGeometry(.091,.03,.68),-.24+i*.096,.294,-.37,wood);
  for(const s of [-1,1]){
    part(new T.BoxGeometry(.02,.19,.68),s*.28,.4,-.37,wood);
    part(new T.BoxGeometry(.55,.19,.02),0,.4,-.37+s*.33,wood);
  }
  return new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,roughness:.96}));
}

export function provisionBank(group,items,relics,edge,surface,sy,sz,clear){
  if(!relics?.cart?.isMesh)return;
  const cycle=freightCycle();
  const sack=new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshStandardMaterial({color:0x98815b,roughness:1}));
  const v=sack.geometry.attributes.position;
  for(let i=0;i<v.count;i++){
    const f=x=>Math.sign(x)*Math.pow(Math.abs(x),.51);
    v.setXYZ(i,.245*f(v.getX(i)),.094*f(v.getY(i))+.1,.139*f(v.getZ(i)));
  }
  sack.geometry.computeVertexNormals();
  const used=[];
  for(let i=0;i<8;i++){
    const d=[7,11,6,9,5,12,8,6][i];
    let x,z;
    for(let n=0;n<32;n++){
      x=248+i*7.42+.38*d/sz+(n%2?1:-1)*n*.32;
      z=edge(x)-d/sz;
      if(clear(x,z)&&used.every(([u,w])=>Math.hypot(x-u,(z-w)*sz)>3.3))break;
      x=null;
    }
    if(x===null)continue;
    const y=surface(x,z);
    if(!Number.isFinite(y))continue;
    used.push([x,z]);
    const yaw=.73*Math.sin(i*7.81)-.45;
    function place(proto,u,w,turn,k,h=0){
      const a=x+u,b=z+w/sz,base=surface(a,b);
      if(!Number.isFinite(base))return;
      const o=proto.clone();
      o.position.set(a,base*sy+h-.008,b*sz);
      o.rotation.y=turn;o.scale.setScalar(k);
      o.castShadow=o.receiveShadow=true;
      group.add(o);
    }
    const id=["cycle","cart","barrow"][i%3];
    place(id==="cycle"?cycle:relics[id],-.59,0,yaw,.85);
    // Four stacks per load, with low pyramids of sacks beside staggered crates.
    for(let pile=0;pile<4;pile++){
      const u=.16+.41*(pile%2),w=-.5+.93*Math.floor(pile/2);
      for(let j=0;j<9;j++){
        const row=Math.floor(j/3);
        place(sack,u+.024*Math.sin(i+j*2),w+.222*(j%3-1),.09*Math.sin(j*7+i),.81,row*.149);
      }
      for(let j=0;j<5;j++){
        const base=1.02+.25*(pile%2);
        place(relics.crates,base,w+.335*(j%3-1),.032*Math.sin(i+pile),.49,Math.floor(j/3)*.173);
      }
    }
    items.push({id,x,y,z,sacks:36,crates:20});
  }
}
