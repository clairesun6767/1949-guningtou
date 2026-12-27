import { features } from "../../../data/kinmen-water.json";

// The island atlas uses the replay east/south grid at half-unit resolution.
// Red is the historical reconstruction, blue the modern reference layer.
export function waterAtlas(doc,outline,compact=false){
  const canvas=doc.createElement("canvas");
  const density=compact?1:2;
  canvas.width=2048*density;canvas.height=1536*density;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.scale(density,density);ctx.translate(550,412);
  function fill(paths,colour){
    ctx.beginPath();
    for(const path of paths){
      ctx.moveTo(...path[0]);
      for(let i=1;i<path.length;i++)ctx.lineTo(...path[i]);
      ctx.closePath();
    }
    ctx.fillStyle=colour;ctx.fill("evenodd");
  }
  // An unclassified modern pond is not evidence of a 1949 waterline.
  for(const f of features)fill(f.paths,"#0000ff");
  fill([outline],"#ff00ff");
  // Only the lake can affect historical plant placement. Cache its bounds.
  const xs=outline.map(p=>(p[0]+550)*density),zs=outline.map(p=>(p[1]+412)*density);
  const left=Math.floor(Math.min(...xs)),top=Math.floor(Math.min(...zs));
  const width=Math.ceil(Math.max(...xs))-left,height=Math.ceil(Math.max(...zs))-top;
  const mask=ctx.getImageData(left,top,width,height).data;
  function wet(x,z){
    const u=Math.floor((x+550)*density)-left,v=Math.floor((z+412)*density)-top;
    if(u<0||v<0||u>=width||v>=height)return false;
    return mask[4*(u+width*v)]>64;
  }
  return {canvas,wet};
}
