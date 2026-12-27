import { MobileReplay, HistoryNotes } from "./MobileReplay";
import { useEffect, useRef, useState } from "react";
import HistoricalMapExperience from "../map/HistoricalMapExperience";
import template from "./homeReplay.html?raw";
import css from "./replayLive.css?raw";
import {liveLayout} from "./replayPage.js";
const layout=liveLayout(template,css);

interface Props {
  base?: string;
  lang?: string;
}

export default function HeroMap({
  base = "/1949-guningtou",
  lang = "zh-tw",
}: Props) {
  const labels = lang === "en" ? ["Video", "Load 3D model", "Interactive map"]
    : lang === "zh-cn" ? ["视频播放", "加载实时模型", "互动地图"]
    : ["影片播放", "載入即時模型", "互動地圖"];
  const [mode, setMode] = useState(0);
  const video = mode === 0;
  const replay = mode === 1;
  const [frame, setFrame] = useState<Window | null>(null);
  const fallback = useRef(false);

  useEffect(() => {
    if (!frame || !replay || video) return;
    const request = new AbortController();
    let stop: (() => void) | undefined;
    const recover = () => {
      if (request.signal.aborted) return;
      fallback.current = true;
      setMode(0);
    };
    const surface=frame.document.querySelector("canvas");
    surface?.addEventListener("webglcontextlost",recover);
    void import("./replayLive.js")
      .then(async ({startLiveReplay}) => {
        if(request.signal.aborted)return;
        stop = await startLiveReplay(frame,base,request.signal,recover);
        if(request.signal.aborted)stop?.();
      })
      .catch(recover);
    return () => {
      surface?.removeEventListener("webglcontextlost",recover);
      request.abort();
      stop?.();
    };
  }, [frame, replay, base, video]);

  return (
    <section style={{ position: "relative" }}>
      <div
        style={{ background: "#19241f", display:"flex",flexWrap:"wrap",justifyContent:"center", padding: "5px 3%" }}
      >
        {fallback.current && (
          <span role="status">{lang === "en" ? "3D unavailable. Showing video." : lang === "zh-cn" ? "模型加载失败，已切换至视频。" : "模型載入失敗，已切換至影片。"}</span>
        )}
        {labels.map((title,i)=>(
          <button key={title} type="button"
            aria-pressed={i===mode}
            style={{color:"#ffe1a4",cursor:"pointer",fontSize:14,padding:"5px 10px",borderBottom:i===mode?"2px solid #ffe1a4":"2px solid transparent"}}
            onClick={()=>{
              if(i===mode)return;
              fallback.current=false;
              setFrame(null);setMode(i);
            }}>{title}</button>
        ))}
      </div>
      {video ? <MobileReplay base={base} lang={lang} /> : replay ? (
        <iframe
          title="古寧頭戰役動態推演"
          srcDoc={layout}
          onLoad={(event) => setFrame(event.currentTarget.contentWindow)}
          style={{
            display: "block",
            width: "100%",
            height: "max(350px, calc(100svh - 148px))",
            border: 0,
          }}
        />
      ) : (
        <HistoricalMapExperience base={base} lang={lang} compact />
      )}
      {lang === "zh-tw" && <details className="mr-downloads">
        <summary>推演史料</summary>
        <HistoryNotes />
      </details>}
    </section>
  );
}
