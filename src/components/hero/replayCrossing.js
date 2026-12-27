import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

export const deckPlaces = Array.from({length:12},(_,j)=>[
  (j%2 ? 1 : -1)*(.86-.27*(j<2||j>=10)), 1.13, (Math.floor(j/2)-2.5)*1.83
]);
export function crossingStation(i){
  return {lane:Math.floor(i%15/5),file:i%5,rear:i>=15};
}
// Sorted by displacement along the strand; small craft form the point.
export function boatStation(i){
  const {file,rear}=crossingStation(i);
  const rank=file+(rear?5:0);
  const wing=[0,-1,1,-2,2,-3,3,-1,1,0][rank];
  const depth=[0,1,1,2,2,3,3,4,4,5][rank];
  return {rank,wing,depth,model:rank<3?'skiff':rank<7?'junk':'trader',scale:rank<3?.86:rank<7?1:1.18};
}
// Stern passengers stay outboard until both feet have cleared the raised cabin.
export function deckStep(model,side,x,z,t){
  const stern=model==="junk"&&z<-4;
  const inward=stern?T.MathUtils.smoothstep(t,.8,1):t;
  const along=stern?Math.min(1,t/.84):t;
  return [T.MathUtils.lerp(side*1.68,x,inward),T.MathUtils.lerp(-.35,z,along)];
}
function timber(){
  const parts=[];
  const add=(g,c)=>{
    const col=new T.Color(c), colors=[];
    for(let i=0;i<g.attributes.position.count;i++)colors.push(col.r,col.g,col.b);
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.deleteAttribute('uv');parts.push(g.index?g.toNonIndexed():g);
  };
  const box=(x,y,z,w,h,d,c,angle=0)=>add(new T.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z),c);
  function rod(a,b,r,c){
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.CylinderGeometry(r*.94,r,dir.length(),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    add(g.translate(...a.map((x,i)=>(x+b[i])*.5)),c);
  }
  function finish(){
    const m=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide}));
    m.castShadow=m.receiveShadow=true;
    return m;
  }
  function webbing(points,r,c){
    const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    add(new T.TubeGeometry(path,20,r,6,false),c);
  }
  return {rod,box,finish,webbing};
}

// Shared mesh in the eleven-unit rig coordinates. Separate cartridge flaps,
// shoulder webbing and a rolled blanket follow the torso, not the gun.
export function marchingKit(rise=0){
  const {rod,box,finish,webbing}=timber();
  const cloth=0x83775a, strap=0x504127,flap=0x998869;
  for(const side of [-1,1]){
    const path=[[side*.87,6.3,-1.2],[side*.91,8.51,-1.12],[side*.89,9.04+rise,-.81],
      [side*.88,9.23+rise,-.39],[side*.88,9.18+rise,-.03],
      [side*.88,8.94+rise,.36],[side*.86,8.36,.79],[side*.84,7.45,.95],[side*.96,5.81,.98]];
    webbing(path,.098,cloth);
  }
  const band=[[-.99,8.76,.48],[-.82,8.18,.92],[-.42,7.58,1.05],[.03,7.04,1.11],[.48,6.46,1.14],[.91,5.98,1.02],[1.18,5.71,.48]];
  webbing(band,.096,strap);
  return finish();
}

const strapShapes=new Map();
// Keep all local offsets in the eleven-unit bind pose, then pivot around
// the animated thorax and follow the sole correction applied at the hips.
export function marchPose(man,bones,pack,t,serial,stride,board,pouches){
  const sling=man.userData.sling;
  const webbing=sling.isMesh?sling:sling.children[0];
  if(webbing?.isMesh){
    const id=man.userData.model;
    if(!strapShapes.has(id)){
      const sample=marchingKit(({pla2:.1,pla3:-.13,pla1:0,pla:-.04})[id]||0);
      strapShapes.set(id,sample.geometry);
      sample.material.dispose();
    }
    webbing.geometry=strapShapes.get(id);
  }
  if(!sling.userData.loaded && pack){
    if(pouches){
      const belt=pouches.clone();
      belt.position.set(0,5.39,1.29);
      belt.castShadow=true;
      sling.add(belt);
      man.userData.pouches=belt;
    }
    const bag=pack.clone();
    bag.position.set(0,5.56,-1.63);
    bag.castShadow=true;
    sling.add(bag);
    sling.userData.loaded=true;
    man.userData.bag=bag;
  }
  const fit=({pla1:.94,pla2:1.09,pla3:1,pla:1.02})[man.userData.model]||1;
  sling.scale.z=fit;
  sling.quaternion.copy(bones[1].quaternion);
  sling.position.set(0,-6.16,0).applyQuaternion(sling.quaternion);
  sling.position.y+=11*(bones[0].position.y+.08);
  const gun=man.children[7];
  gun.position.set(-.07,7.05,-2.54*fit).applyQuaternion(sling.quaternion).add(sling.position);
  gun.quaternion.premultiply(sling.quaternion);
  const style=serial%5;
  const breath=Math.sin(t*2.31+serial*1.7);
  bones[2].rotation.y=.11*breath+(style===1?.35:style===2?-.34:0);
  bones[2].rotation.x=(style===3?.21:style===4?-.08:.05)+.036*breath;
  for(const side of [-1,1]){
    const n=side<0?5:9;
    const hold=(style===1&&side===1)||(style===2&&side===-1);
    const balance=style===4||board>.12&&board<.93;
    const swing=side*stride*(1-board);
    bones[n].rotation.set(hold?-.13:-.045+swing*(style===3?.97:.78)+.056*breath,0,
      -side*(balance?.32:hold?.47:.45));
    bones[n+1].rotation.set(hold?-.49:style===3?-.34:-.19+.06*breath,hold?-.22*side:0,side*(hold?-.09:.04));
  }
}
// Offset the entire sampled shoreline, including headlands at either end.
// The tidal canvas measures Euclidean grid distance before scene scaling.
export function waterEdge(edge,x,reach){
  let z=edge(x)+reach;
  for(let i=-Math.ceil(reach);i<=reach;i++){
    if(Math.abs(i)>reach)continue;
    z=Math.max(z,edge(x+i)+Math.sqrt(reach*reach-i*i));
  }
  return z;
}
export function floatAt(edge,x,reach,k){
  let z=-Infinity;
  for(const u of [-2.3,0,2.3])z=Math.max(z,waterEdge(edge,x+u*k,reach));
  return z+7.5*k+2.1;
}
