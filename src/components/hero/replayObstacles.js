// Index fixed footprints in the displayed horizontal plane. Terrain z is
// compressed, while the rendered model basis is corrected to physical size.
export function walkSpace(homes, recipes, trunks, walls, zScale) {
  const cells = new Map();
  const key = (x,z) => x*65536+z;
  function add(item, radius) {
    const span=radius+.65;
    for(let i=Math.floor((item.x-span)/6);i<=Math.floor((item.x+span)/6);i++)
      for(let j=Math.floor((item.z-span)/6);j<=Math.floor((item.z+span)/6);j++){
        const id=key(i,j);
        if(!cells.has(id))cells.set(id,[]);
        cells.get(id).push(item);
      }
  }
  for(const h of homes){
    const {min,max}=recipes[h.type].box;
    const c=Math.cos(h.yaw-Math.PI/2), s=Math.sin(h.yaw-Math.PI/2);
    const w=(max.x-min.x)*h.size/2,d=(max.z-min.z)*h.size/2;
    const u=(max.x+min.x)*h.size/2,v=(max.z+min.z)*h.size/2;
    add({x:h.x+c*u+s*v,z:h.z*zScale-s*u+c*v,c,s,w,d},Math.hypot(w,d));
  }
  for(const {x,z,r} of trunks)add({x,z:z*zScale,r},r);
  for(const [x,,z] of walls)add({x,z:z*zScale,r:.27},.27);

  function correct(a, apply=true) {
    let worst=0;
    const near=cells.get(key(Math.floor(a.x/6),Math.floor(a.z*zScale/6)));
    if(!near)return 0;
    for(const b of near){
      let x=a.x-b.x,z=a.z*zScale-b.z;
      let depth;
      if(b.r){
        const length=Math.hypot(x,z);
        depth=b.r+a.r-length;
        if(depth<=0)continue;
        x=length?x/length:1;
        z=length?z/length:0;
      }else{
        const u=b.c*x-b.s*z,v=b.s*x+b.c*z;
        const du=b.w+a.r-Math.abs(u),dv=b.d+a.r-Math.abs(v);
        depth=Math.min(du,dv);
        if(depth<=0)continue;
        const sign=(du<dv?u:v)<0?-1:1;
        x=sign*(du<dv?b.c:b.s);
        z=sign*(du<dv?-b.s:b.c);
      }
      worst=Math.max(worst,depth);
      if(apply){a.x+=x*depth;a.z+=z*depth/zScale}
    }
    return worst;
  }
  // Concave corners can trap a projection between a wall and a trunk.
  function resolve(a,dry,others){
    if(correct(a,false)<.005)return;
    for(let i=0;i<12;i++)if(correct(a)<.005)return;
    const p={r:a.r};
    for(let ring=1;ring<=32;ring++)for(let j=0;j<16;j++){
      const angle=j*Math.PI/8;
      p.x=a.x+.25*ring*Math.cos(angle);
      p.z=a.z+.25*ring*Math.sin(angle)/zScale;
      if(correct(p,false)>.001||dry(p.x,p.z)<3)continue;
      if(others.some(b=>b!==a&&Math.hypot(b.x-p.x,(b.z-p.z)*zScale)<b.r+a.r))continue;
      a.x=p.x;a.z=p.z;return;
    }
  }
  return {correct,resolve};
}
