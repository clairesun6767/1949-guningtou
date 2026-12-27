import * as T from "three";

// Single-mesh GLBs, normalized around their base. Expand quantized positions
// before rotating and rescaling, so signed short attributes cannot saturate.
export async function loadRelics(loader, urls, maps) {
  const sizes = {
    pack:[2.48,3.26,1.56,Math.PI/2], jar:[.51,.54,.51], bench:[.94,.31,.39],
    mill:[.68,.51,.51], plow:[.74,.36,.29], door:[.185,.27,.032,-Math.PI/2],
    corbel:[.022,.065,.056],pouches:[2.08,.85,.51,-Math.PI/2],
    cart:[1.68,.58,.69],barrow:[.58,.46,1.04],basket:[.29,.28,.29],winnow:[.39,.036,.39],
    bucket:[.31,.46,.31],well:[1.12,.39,1.12],grind:[.56,.82,.68],rake:[.38,.1,1.35],hoe:[.21,.32,.73],
    fishnet:[.58,.65,.86],fishpot:[.84,.29,.28],coil:[.58,.086,.58],anchor:[.47,.27,.72],
    sail:[1.21,.21,.69],urn:[.44,.52,.44],canteen:[.13,.24,.18],roll:[.25,.24,.58],
    satchel:[.17,.23,.36],crates:[.43,.36,.68],stretcher:[1.97,.26,.59],lamp:[.14,.31,.17],
    stove:[.69,.57,.77],table:[.83,.64,.83],chair:[.41,.79,.43]
  };
  const relics = {};
  const entries=Object.entries(sizes);
  for(let offset=0;offset<entries.length;offset+=5) await Promise.all(entries.slice(offset,offset+5).map(async ([id,[w,h,d,a=0]])=>{
    const {scene}=await loader.loadAsync(urls['./replayModels/'+id+'.glb']??urls['../../../data/kinmen-props/'+id+'.glb']);
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(!o.isMesh)return;
      const geo=o.geometry, p=geo.attributes.position;
      const v=new T.Float32BufferAttribute(new Float32Array(p.count*3),3);
      for(let i=0;i<p.count;i++)v.setXYZ(i,p.getX(i),p.getY(i),p.getZ(i));
      geo.setAttribute('position',v);
      geo.applyMatrix4(o.matrixWorld).rotateY(a);
      if(id==='coil')geo.rotateZ(Math.PI/2);
      if(['anchor','rake'].includes(id))geo.rotateX(Math.PI/2);
      geo.center().computeBoundingBox();
      const size=geo.boundingBox.getSize(new T.Vector3());
      geo.scale(w/size.x,h/size.y,d/size.z).translate(0,h/2,0);
      if(id==='pouches'){
        for(let i=0;i<v.count;i++){
          const x=v.getX(i);
          v.setZ(i,v.getZ(i)-.245*x*x);
        }
        geo.deleteAttribute('normal');
        geo.computeVertexNormals();
      }
      const map=o.material.map;
      if(!['pack','pouches','jar','bench','mill','plow'].includes(id)){
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=768;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(map.image,0,0,768,768);
        map.image.close?.();
        map.image=canvas;map.needsUpdate=true;
      }
      map.anisotropy=8;
      maps.push(map);
      const mat=new T.MeshStandardMaterial({map,roughness:.97,color:0xc5bfb1,side:T.DoubleSide});
      mat.customProgramCacheKey=()=>id==='pouches'?'belt-67':id==='pack'?'pack-cloth':'yard-worn';
      mat.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float luma=dot(diffuseColor.rgb,vec3(.25,.65,.1));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.03,1.,.91)*luma,.66);
          vec2 wear=floor(vMapUv*377.);
          diffuseColor.rgb*=.88+.22*fract(sin(dot(wear,vec2(13.09,39.4)))*4716.7);
          ${id==='pack'?`
            float canvas=clamp(pow(max(.001,luma),.47)*1.65,.09,.72);
            float fibre=fract(52.982*fract(dot(floor(vMapUv*1690.),vec2(.06711,.005837))));
            diffuseColor.rgb=vec3(.89,.76,.51)*canvas*(.83+.34*fibre);
          `:''}
        `);
        if(id==='pouches')s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight+=vec3(.105,.087,.061)*pow(max(.001,luma),.55);
          #include <opaque_fragment>
        `);
      };
      relics[id]=new T.Mesh(geo,mat);
    });
  }));
  return relics;
}

export function ornamentBatches(group, relics, capacity) {
  const parts={};
  for(const id of ['door','corbel']){
    const {geometry,material}=relics[id];
    const mesh=new T.InstancedMesh(geometry,material,2*capacity);
    mesh.count=0;
    group.add(mesh);
    parts[id]=mesh;
  }
  const transform=new T.Matrix4();
  function put(id,matrix,x,y,z,angle=0){
    const mesh=parts[id];
    transform.makeRotationY(angle).setPosition(x,y,z).premultiply(matrix);
    mesh.setMatrixAt(mesh.count++,transform);
  }
  return {
    reset(){for(const mesh of Object.values(parts))mesh.count=0},
    add(matrix,h,style){
      for(const side of [-1,1]){

        put('corbel',matrix,side*.125,.241,.001);
      }
      if(style%2===0){
        put('door',matrix,0,.016,-.012);
      }
    },
    finish(){
      for(const mesh of Object.values(parts)){
        mesh.visible=mesh.count>0;
        if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()}
      }
    }
  };
}
