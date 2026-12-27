import { projectedSpan } from "./replayWorld.js";

// The shaft spans roughly one small house. Limit it in close-ups and
// shorten the head on new legs so the tip stays on the current position.
export function routeArrow(points, camera, width, height, thin=false) {
  if(points.length<2)return null;
  const tip=points.at(-1);
  const length=tip.distance;
  if(length<3)return null;
  const size=thin ? Math.min(6,Math.max(3,width/240),length/3.6) : Math.min(
    Math.max(5,projectedSpan(camera,height,3.6,tip.depth)),
    width*.135,height*.108,length/3.6,
  );
  const baseDistance=length-size*1.55;
  let i=points.length-1;
  while(i>1 && points[i-1].distance>baseDistance)i--;
  const a=points[i-1],b=points[i];
  const t=(baseDistance-a.distance)/(b.distance-a.distance);
  const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
  const dx=tip.x-x,dy=tip.y-y;
  const scale=size*1.1/Math.max(.01,Math.hypot(dx,dy));
  const xy=(x,y)=>x.toFixed(1)+" "+y.toFixed(1);
  let shaft="M"+xy(points[0].x,points[0].y);
  for(let j=1;j<i;j++)shaft+="L"+xy(points[j].x,points[j].y);
  shaft+="L"+xy(x+dx*.05,y+dy*.05);
  const head="M"+xy(x-dy*scale,y+dx*scale)+"L"+xy(tip.x,tip.y)+"L"+xy(x+dy*scale,y-dx*scale)+"Z";
  return {shaft,head,size};
}
