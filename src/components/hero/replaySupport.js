import * as T from "three";

// Map positions and impact timing are illustrative. Never derive a strike from screen coordinates.
export function createSupport(scene,posts,moving,ground){
  const rounds=[];
  for(const [start,end,unit] of [[36,46,moving[1]],[78,85,null]]){
    for(let n=0;n<6;n++)for(let i=0;i<3;i++){
      const at=start+1.32+i*.47+n*1.65;
      if(at>end)continue;
      const s=16+(at-16)*47/69;
      let x,z;
      if(unit){
        const path=unit.paths.find(p=>p.end>=s)??unit.paths.at(-1);
        const u=T.MathUtils.clamp((s-path.start)/(path.end-path.start),0,1);
        const pos=path.c.getPointAt(u*u*(3-2*u));
        x=pos.x+(i-1)*6+Math.sin(n*5+i)*3;
        z=pos.z-5+Math.cos(n*3+i)*4;
      }else{
        // Fixed plots beyond the two lanes of armour approaching Lin Cuo.
        x=195+i*4-2*n;
        z=114-3*n+1.5*Math.sin(n+i*2);
      }
      rounds.push({at,x,z,post:posts[i]});
    }
  }
  const lines=posts.slice(0,3).map(()=>{
    const m=new T.Mesh(new T.CylinderGeometry(.093,.025,1,6),new T.MeshBasicMaterial({color:0xffda85}));
    m.visible=false;
    scene.add(m);
    return m;
  });
  const axis=new T.Vector3(0,1,0);
  // Conform the scorched centre, broken rim and feathered edge to the terrain.
  function crater(x,z,r){
    const vertices=[],colors=[],indices=[];
    const bands=[[0,.045,0x201913,1],[.45,.06,0x37271e,1],[.67,.22,0x533e2c,1],[.77,.29,0x70573b,.74],[1,.04,0x5a3924,0]];
    for(const [k,[radius,rise,hex,opacity]] of bands.entries()){
      const c=new T.Color(hex);
      for(let j=0;j<32;j++){
        const a=j*Math.PI/16,d=r*radius*(1+.08*Math.sin(7*a+x)+.04*Math.cos(13*a+z));
        const px=x+d*Math.cos(a),pz=z+d*Math.sin(a)/scene.scale.z;
        vertices.push(px,(ground(px,pz)??0)+rise,pz);
        colors.push(c.r,c.g,c.b,opacity);
        const p=k*32+j,q=k*32+(j+1)%32;
        if(k)indices.push(p-32,q-32,p,p,q-32,q);
      }
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geom.setAttribute("color",new T.Float32BufferAttribute(colors,4));
    geom.setIndex(indices);
    const m=new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    scene.add(m);
    return m;
  }
  const air=[];
  return (t,s,hits,ignite,puff,cannon)=>{
    lines.forEach(m=>m.visible=false);
    for(const [i,b] of rounds.entries()){
      const age=t-b.at;
      if(b.mark)b.mark.visible=age>=0;
      if(age< -1.32 || age>3.2){b.sounded=false;continue}
      const {x,z,post}=b,y=ground(x,z)??0;
      if(age<0){
        b.sounded=false;
        const line=lines[i%3];
        const path=v=>new T.Vector3(T.MathUtils.lerp(post.x,x,v),T.MathUtils.lerp(post.gun.position.y+3,y,v)+130*v*(1-v),T.MathUtils.lerp(post.z,z,v));
        const u=1-Math.pow(-age/1.32,3.5);
        const p=path(Math.max(0,u-.055)),q=path(u);
        line.position.lerpVectors(p,q,.5);
        line.scale.y=p.distanceTo(q);
        line.quaternion.setFromUnitVectors(axis,q.sub(p).normalize());
        line.visible=true;
        continue;
      }
      b.mark??=crater(x,z,1.26);
      if(!b.sounded && age<.22)cannon();
      b.sounded=true;
      ignite({x,y,z},age*1.8,.205,i);
      for(let j=0;j<5;j++){
        const d=Math.sqrt(age)*1.6;
        puff(x+d*Math.cos(j*2.4)-age,y+.7+age*(1+j*.57),z+d*Math.sin(j*2.4),1.6+age*1.7,2+age*1.6,0x534338,.72*(1-age/3.2));
      }
    }
    hits.filter(([at])=>at>70).forEach(([at,x,z],i)=>{
      if(s>=at)air[i]??=crater(x,z,4.1);
      if(air[i])air[i].visible=s>=at;
    });
    for(const b of rounds)if(t>=b.at && !b.mark)b.mark=crater(b.x,b.z,1.26);
  };
}

export function locator(doc,scene,outline,posts){
  const map=doc.createElement("canvas");
  map.id="locator";
  map.width=360;map.height=204;
  doc.body.append(map);
  const ctx=map.getContext("2d"),dir=new T.Vector3();
  const coast=new Path2D();
  const bounds=outline.reduce(([a,b,c,d],[x,z])=>[Math.min(a,x),Math.max(b,x),Math.min(c,z),Math.max(d,z)],[Infinity,-Infinity,Infinity,-Infinity]);
  const [a,b,c,d]=bounds;
  const north=new T.Vector3(),eye=new T.Vector3();
  return (cam,t)=>{
    cam.updateMatrixWorld();
    cam.getWorldPosition(eye);
    dir.set(0,0,-.5).unproject(cam).sub(eye).normalize();
    // Use the camera's screen-up vector for a near-vertical map view.
    if(Math.hypot(dir.x,dir.z)<.001)dir.copy(north.set(0,1,0).transformDirection(cam.matrixWorld));
    const yaw=Math.atan2(dir.x,-dir.z),bearing=Math.round(yaw*180/Math.PI+360)%360;
    if(cam.isOrthographicCamera){
      const look=cam.getWorldDirection(north);
      eye.addScaledVector(look,-eye.y/Math.min(-.001,look.y));
    }
    const minX=Math.min(a,eye.x),maxX=Math.max(b,eye.x);
    const minZ=Math.min(c*scene.scale.z,eye.z),maxZ=Math.max(d*scene.scale.z,eye.z);
    const scale=Math.min(294/(maxX-minX),144/(maxZ-minZ));
    const project=(x,z)=>[180+(x-(minX+maxX)/2)*scale,105+(z*scene.scale.z-(minZ+maxZ)/2)*scale];
    const coast=new Path2D();
    for(const p of outline)coast.lineTo(...project(...p));
    coast.closePath();
    ctx.clearRect(0,0,360,204);
    ctx.fillStyle="#677959";ctx.fill(coast);
    ctx.strokeStyle="#dec395";ctx.lineWidth=2;ctx.stroke(coast);
    const [x,y]=project(eye.x,eye.z/scene.scale.z);
    const fov=cam.isPerspectiveCamera?Math.atan(1/cam.projectionMatrix.elements[0]):.36;
    const radius=Math.min(73,Math.max(26,Math.min((dir.x<0?x:360-x)/Math.max(.01,Math.abs(dir.x)),(dir.z<0?y:204-y)/Math.max(.01,Math.abs(dir.z)))-6));
    if ((t>=36&&t<46)||(t>=78&&t<85)) {
      for(const p of posts.slice(0,3)){
        ctx.fillStyle="#ff9754";ctx.beginPath();ctx.arc(...project(p.x,p.z),6,0,Math.PI*2);ctx.fill();
      }
    }
    ctx.save();ctx.translate(T.MathUtils.clamp(x,12,348),T.MathUtils.clamp(y,12,192));ctx.rotate(yaw);
    ctx.fillStyle="#ffca56ab";ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,radius,-Math.PI/2-fov,-Math.PI/2+fov);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#fff0bf";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-radius);ctx.stroke();ctx.beginPath();ctx.moveTo(0,-radius);ctx.lineTo(-6,11-radius);ctx.lineTo(6,11-radius);ctx.fillStyle='#fff5cb';ctx.fill();
    ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.fillStyle="#fff4cd";ctx.fill();ctx.restore();
    ctx.fillStyle="#ffe8b5";ctx.font="bold 24px system-ui";ctx.fillText("↑ 北",283,29);
    ctx.fillText(String(bearing).padStart(3,"0")+"°",12,191);
    map.setAttribute("aria-label","金門方位圖，鏡頭朝向 "+bearing+" 度");
  };
}
