import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";

// Weathered ledges on the surveyed ridge. Work in displayed coordinates
// so that the local slope, burial depth and block aspect share one basis.
export function taiwuOutcrops(group, scale, surface, graniteFace) {
  const root = new T.Group();
  root.scale.set(1,1/scale.y,1/scale.z);
  group.add(root);
  let seed=19491025;
  const rand=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const height=(x,z)=>surface(x,z/scale.z)*scale.y;
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.94});
  material.onBeforeCompile=shader=>{
    shader.uniforms.rockFace={value:graniteFace};
    shader.vertexShader="varying vec3 stoneSite;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nstoneSite=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;");
    shader.fragmentShader=`
      uniform sampler2D rockFace;
      varying vec3 stoneSite;
      float mineralHash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
      float crystal(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(mineralHash(i),mineralHash(i+vec2(1,0)),f.x),mix(mineralHash(i+vec2(0,1)),mineralHash(i+1.),f.x),f.y);}
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 stoneUV=vec2(dot(stoneSite,vec3(.81,.19,.55)),dot(stoneSite,vec3(-.37,.96,.23)));
      float bands=crystal(stoneUV*vec2(.65,5.)+crystal(stoneUV*1.3)*1.7);
      float grit=crystal(stoneUV*24.);
      float inclusion=crystal(stoneUV*8.+bands*.82);
      vec3 n=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
      vec3 w=pow(n,vec3(4.));
      w/=max(.001,w.x+w.y+w.z);
      vec3 uv=stoneSite*.19;
      vec3 face=w.x*texture2D(rockFace,uv.zy).rgb+
                w.y*texture2D(rockFace,uv.xz).rgb+
                w.z*texture2D(rockFace,uv.xy).rgb;
      float quartz=crystal(stoneUV*vec2(.53,1.21)+.18*bands);
      diffuseColor.rgb*=mix(vec3(.56),mix(face,vec3(dot(face,vec3(.28,.59,.13))),.75)*2.28,.84)*(.51+.24*bands+.19*grit+.27*inclusion+.24*quartz);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.072,.037),smoothstep(.67,.88,quartz+.21*(inclusion-.5))*.68);
    `);
  };
  const bins=Array.from({length:6},()=>[]);
  const centres=[];
  for(let i=0;i<1700&&centres.length<42;i++){
    // Broken NE/SW exposure belts interpreted from the modern overhead view.
    const [cx,cz,len]=[[-82,34,63],[-28,-41,55],[16,-36,65],[6,35,43],[63,17,58],[92,-52,29]][i%6];
    const along=(rand()-.5)*len*2;
    const x=860+cx+along*.61+(rand()-.5)*16,z=225*scale.z+cz-along*.79+(rand()-.5)*13;
    const y=height(x,z);
    if(!Number.isFinite(y)||y<19 || centres.some(([a,b])=>Math.hypot(a-x,b-z)<9))continue;
    const dx=(height(x+2,z)-height(x-2,z))/4,dz=(height(x,z+2)-height(x,z-2))/4;
    if(!Number.isFinite(dx+dz)||Math.hypot(dx,dz)>.96)continue;
    centres.push([x,z]);
    const angle=-.92+.55*(rand()-.5);
    const extent=1.35+rand()*2.65;
    for(let j=0,n=4+Math.floor(rand()*7);j<n;j++){
      const theta=j*2.4+rand()*.81, radius=Math.sqrt(j)*extent*.94;
      const u=Math.cos(theta)*radius,v=Math.sin(theta)*radius*.46;
      const a=x+u*Math.cos(angle)-v*Math.sin(angle),b=z+u*Math.sin(angle)+v*Math.cos(angle);
      const h=height(a,b);
      if(!Number.isFinite(h)||h<15)continue;
      const k=extent*(j===0?1.07:.26+.59*rand());
      const obj=new T.Object3D();
      obj.position.set(a,h-.16*k,b);
      obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-dx,1,-dz).normalize());
      obj.rotateY(-angle+rand()*.51-.255);
      obj.rotateZ((rand()-.5)*.46);
      obj.scale.set(k,k*(.24+.22*rand()),k*(.36+.31*rand()));
      obj.updateMatrix();
      bins[Math.floor(rand()*bins.length)].push([obj.matrix,.54+.31*rand()]);
    }
  }
  for (const [i,bin] of bins.entries()){
    if(!bin.length)continue;
    const base=new T.IcosahedronGeometry(1,10);
    base.deleteAttribute("normal");
    base.deleteAttribute("uv");
    const geo=mergeVertices(base),p=geo.attributes.position,colour=[];
    base.dispose();
    const shape=x=>Math.sign(x)*Math.abs(x)**(.63+.075*i);
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const k=1+.023*Math.sin(17*x+8*y)*Math.cos(14*z+i)+.154*Math.sin(x*5+i+y*3)*Math.sin(4*z+y);
      p.setXYZ(j,shape(x)*k+.12*y,shape(y)*k+.08*z,shape(z)*k);
      const c=new T.Color(0xe4e0d7).lerp(new T.Color(0x847f74),.7*(1-y)*.5);
      colour.push(c.r,c.g,c.b);
    }
    geo.setAttribute("color",new T.Float32BufferAttribute(colour,3));
    geo.computeVertexNormals();
    const mesh=new T.InstancedMesh(geo,material,bin.length);
    bin.forEach(([matrix,brightness],n)=>{
      mesh.setMatrixAt(n,matrix);
      mesh.setColorAt(n,new T.Color().setScalar(brightness));
    });
    mesh.receiveShadow=mesh.castShadow=true;
    root.add(mesh);
  }
  return bins.reduce((n,bin)=>n+bin.length,0);
}
