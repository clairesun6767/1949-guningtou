export function liveLayout(template,css,gallery=false){
  const cameras=[["troops","低空跟隨"],["guide","導覽"],["wide","三路全景"],["flat","平面"],["angle","45°"]]
    .map(([key,label])=>`<button data-camera="${key}">${label}</button>`).join("");
  return template.replace("</style>",css+"</style>")
    .replace("<header>","<header>"+cameras+(gallery?'<a href="gallery.html">比對圖</a>':""))
    .replace("士兵與戰車光圈","士兵光圈")
    .replace("<title>","<link rel=icon href=data:,><title>即時模型｜")
    .replace("戰況示意","戰況示意 · 拖曳旋轉，雙指縮放")
    .replace("max=120 step","max=150 step")
    .replace('<details id="attribution">','<div id="loading"><span>載入古寧頭戰場　0%</span><progress aria-label="載入進度" max="100" value="0"></progress></div><details id="attribution">');
}
