import * as T from "three";
import {clone} from "three/addons/utils/SkeletonUtils.js";

// Derived from tevy, Dairy Cow v2 (CC0). Retain its walk and grazing skeleton.
// Coat and horn details are illustrative, not a documented historical breed.
export async function cattle(loader,url,group,scale,sites,surface,clear){
  const {scene,animations}=await loader.loadAsync(url);
  const herd=[];
  scene.updateMatrixWorld(true);
  const head=scene.getObjectByName("head");
  for(const side of [-1,1]){
    const horn=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(side*.07,.025,.024),new T.Vector3(side*.16,.06,.04),new T.Vector3(side*.21,.066,.11)
    ]),8,.019,7,false),new T.MeshStandardMaterial({color:0xb7a480}));
    const p=horn.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const t=Math.floor(i/8)/8;
      const center=horn.geometry.parameters.path.getPointAt(t);
      const v=new T.Vector3().fromBufferAttribute(p,i).lerp(center,t*.95);
      p.setXYZ(i,v.x,v.y,v.z);
    }
    head.add(horn);
  }
  scene.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    const g=m.geometry,p=g.attributes.position,colors=[];
    const v=new T.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);m.applyBoneTransform(i,v);v.applyMatrix4(m.matrixWorld);
      const {x,y,z}=v;
      let shade=.73+.12*Math.cos(x*14+z*4)+.1*Math.sin(17*y+z*8)+.08*Math.sin(90*z+60*x);
      const eye=y>1.21&&y<1.36&&z>1.18&&z<1.27&&Math.abs(x)>.087;
      const c=new T.Color(y<.12||z>1.39||eye?0x34281e:y<.32?0x735236:0xb48350);
      colors.push(...c.multiplyScalar(shade).toArray());
    }
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    m.material.vertexColors=true;
  });
  const moves=Object.fromEntries(animations.map(c=>[c.name,c]));
  for(const h of sites.filter(h=>h.kind==="tools")){
    for(let trial=0;trial<14;trial++){
      const a=h.yaw+trial*2.4,x=h.x+2.1*Math.cos(a),z=h.z-2.1*Math.sin(a)/scale.z;
      const path=t=>[x+Math.sin(a)*t,z+Math.cos(a)*t/scale.z];
      const y=surface(x,z);
      if(!Number.isFinite(y)||Array.from({length:13},(_,i)=>path((i-6)*.32)).some(([u,v])=>{
        const floor=surface(u,v);
        return !Number.isFinite(floor)||Math.abs(floor-y)>.19||!clear(u,v);
      }))continue;
      const root=new T.Group(),model=clone(scene);
      root.scale.set(1,1/scale.y,1/scale.z);
      model.scale.setScalar(.48+.024*(herd.length%3));
      root.add(model);group.add(root);
      const mixer=new T.AnimationMixer(model),walk=mixer.clipAction(moves.walk).play(),graze=mixer.clipAction(moves.graze).play();
      herd.push({root,model,path,a,mixer,walk,graze,x,y,z});break;
    }
  }
  group.userData.grazing=herd.map(({x,y,z,a})=>({x,y,z,yaw:a}));
  return seconds=>herd.forEach(({root,model,path,a,mixer,walk,graze},i)=>{
    const t=(seconds+i*4.1)%24,back=t>=12,phase=t%12;
    const blend=T.MathUtils.smoothstep(phase,0,.6)*(1-T.MathUtils.smoothstep(phase,5.3,6));
    const turn=T.MathUtils.smoothstep(phase,10,12);
    const [x,z]=path((back?-1:1)*(Math.min(phase,6)*.5-1.5));
    root.position.set(x,surface(x,z),z);
    model.rotation.y=a+(Number(back)+turn)*Math.PI;
    walk.setEffectiveWeight(blend);graze.setEffectiveWeight(1-blend);
    mixer.setTime(seconds+i*.37);
  });
}
