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
  // Select once so turning a phone sideways does not unload the movie.
  const [mobile] = useState(
    () =>
      window.matchMedia(
        "(max-width: 820px), (pointer: coarse) and (hover: none)",
      ).matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent),
  );
  if (mobile && lang !== "zh-tw") return <MobileReplay base={base} lang={lang} />;
  return <DesktopReplay base={base} lang={lang} />;
}

function DesktopReplay({ base, lang }: Required<Props>) {
  const [replay, setReplay] = useState(lang === "zh-tw");
  const [video,setVideo]=useState(()=>new URLSearchParams(window.location.search).get("video")==="1");
  const [frame, setFrame] = useState<Window | null>(null);
  const fallback = useRef(false);

  useEffect(() => {
    if (!frame || !replay || video) return;
    const request = new AbortController();
    let stop: (() => void) | undefined;
    const recover = () => {
      if (request.signal.aborted) return;
      fallback.current = true;
      setVideo(true);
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

  if (lang !== "zh-tw")
    return <HistoricalMapExperience base={base} lang={lang} compact />;
  return (
    <section style={{ position: "relative" }}>
      <div
        style={{ background: "#19241f", textAlign: "right", padding: "5px 3%" }}
      >
        {fallback.current && (
          <span role="status">未能載入即時模型，已開啟舊版影片。 </span>
        )}
        {(["即時導覽","舊版影片","原版互動地圖"] as const).map((title,i)=>(
          <button key={title} type="button"
            aria-pressed={i===(video?1:replay?0:2)}
            style={{color:"#ffe1a4",cursor:"pointer",fontSize:14,padding:"5px 10px",borderBottom:i===(video?1:replay?0:2)?"2px solid #ffe1a4":"2px solid transparent"}}
            onClick={()=>{
              if(i===(video?1:replay?0:2))return;
              fallback.current=false;
              setFrame(null);setReplay(i===0);setVideo(i===1);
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
      <details className="mr-downloads">
        <summary>推演史料</summary>
        <HistoryNotes />
      </details>
    </section>
  );
}
