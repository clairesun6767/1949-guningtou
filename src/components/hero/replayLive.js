import {loadReplay,startReplay} from "./homeReplay.js";

export async function startLiveReplay(win,base,signal,failed){
  const notice=win.document.querySelector("#loading");
  function progress(percent,stage){
    notice.querySelector("progress").value=percent;
    notice.querySelector("span").textContent=stage+"　"+percent+"%";
  }
  const data=await loadReplay(base,signal,progress);
  // Some static hosts ignore byte ranges. Blob URLs keep seeking local to the browser.
  const musicFiles=["descent-continuous.mp3","battlefield.mp3","flyby.mp3"];
  let completed=0;
  data.audioSources=Object.fromEntries(await Promise.all(musicFiles.map(async file=>{
    const url=data.audio+file;
    try {
      const response=await fetch(url,{signal});
      if(!response.ok) throw Error(file);
      const bytes=await response.arrayBuffer();
      return [file,URL.createObjectURL(new Blob([bytes],{type:"audio/mpeg"}))];
    } catch(error) {
      console.warn("音檔預載失敗",file,error);
      return [file,url];
    } finally {
      progress(30+2*++completed,"準備配樂與戰場音效");
    }
  })));
  data.progress=progress;
  data.live=true;
  data.compact=win.matchMedia("(pointer:coarse), (max-width:800px)").matches;

  if(signal?.aborted)return;
  return startReplay(win,data,failed);
}
