// Cover is generated in map coordinates. Model dimensions are in display
// units, with z corrected before computing crown spacing or slope.
export function islandWoodland({plants,scale,solid,coastal,road,route,homes,surface,forest}) {
  let state=78247;
  const rand=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  const cells=new Map();
  const key=(x,z)=>Math.floor(x/6)*10000+Math.floor(z*scale.z/6);
  function reserve(x,z,r){
    const id=key(x,z);
    if(!cells.has(id))cells.set(id,[]);
    cells.get(id).push([x,z,r]);
  }
  function crowded(x,z,r){
    const id=key(x,z);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const points=cells.get(id+10000*i+j);
      if(points && points.some(([a,b,d])=>(x-a)**2+((z-b)*scale.z)**2<(d+r)**2))return true;
    }
    return false;
  }
  for(const h of homes)reserve(h.x,h.z,h.size*.69+.48);
  for(const [x,,z] of plants)reserve(x,z,.88);
  const first=plants.length;
  // Stratification prevents the first part of the island exhausting a quota.
  for(let u=-80;u<1260;u+=18)for(let v=-510;v<1100;v+=26){
    const x=u+rand()*18,z=v+rand()*26;
    if(!solid(x,z,9))continue;
    if(x<500&&z>-35&&z<300&&rand()<.83)continue;
    const y=surface(x,z);
    if(!Number.isFinite(y)||y<.6||(coastal(x,z)&&y<2.5))continue;
    const wooded=forest(x,z);
    const hill=y>9;
    const belt=Math.sin(x*.031+Math.cos(z*.045))+Math.sin(z*.021+x*.024);
    if(rand()>(wooded ? .99 : hill ? .93 : .69)+belt*.16)continue;
    const a=rand()*Math.PI, c=Math.cos(a),s=Math.sin(a);
    const long=5+rand()*10,short=1.7+rand()*(wooded||hill?6:3.3);
    const count=Math.round(long*short*(wooded||hill ? .82 : .57));
    for(let j=0;j<count;j++){
      const k=Math.sqrt(rand()),t=j*2.39996+rand()*.45;
      const along=k*long*Math.cos(t);
      const cross=k*short*Math.sin(t)+1.45*Math.sin(along*.48);
      const px=x+c*along-s*cross,pz=z+(s*along+c*cross)/scale.z;
      if(!solid(px,pz,7)||road(px,pz)||route(px,pz))continue;
      const h=surface(px,pz);
      if(!Number.isFinite(h)||h<.6||(coastal(px,pz)&&h<2.5))continue;
      if(h>12){
        const tilt=Math.hypot(h-surface(px+2,pz),h-surface(px,pz+2/scale.z))*scale.y/2;
        if(!Number.isFinite(tilt)||tilt>.55||(h>39&&rand()<.72))continue;
      }
      const bush=k>.79 && rand()<.58;
      const size=bush ? .9+rand()*1.07 : 2.4+rand()*1.45+(1-k)*1.15;
      const radius=size*.255;
      if(crowded(px,pz,radius))continue;
      reserve(px,pz,radius);
      plants.push([px,h,pz,j%4,size]);
    }
  }
  return plants.length-first;
}
