/** [原導覽秒數, 私人驗收版秒數]。戰史時鐘和模型都沿用原時間軸。 */
const previous = [[0,0],[10,10],[13.5,15.5],[51,53],[60,68],[61,69],[84,102],[96,114],
  [97,114+15/13],[100,114+9*15/13],[104,129],[105,130],[112,142],[120,150]];
const revision = [[0,0],[18,18],[31,23],[54,46],[69,65],[70,66],[102,102],[150,150]];
function interpolate(keys,t,axis=0){
  if(t<=0)return 0;
  const out=1-axis;
  for(let i=1;i<keys.length;i++){
    const a=keys[i-1],b=keys[i];
    if(t<=b[axis])return a[out]+(b[out]-a[out])*(t-a[axis])/(b[axis]-a[axis]);
  }
  return keys.at(-1)[out];
}
export const revisedSeconds=t=>interpolate(revision,t);
const cuts=[...new Set([...previous.map(p=>p[1]),...revision.map(p=>p[0])])]
  .sort((a,b)=>a-b).map(t=>[interpolate(previous,t,1),revisedSeconds(t)]);
export const duration = cuts.at(-1)[1];
export const reviewSeconds = t => interpolate(cuts,t);
export const originalSeconds = t => interpolate(cuts,t,1);
