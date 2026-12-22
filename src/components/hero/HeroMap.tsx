import { MobileReplay, HistoryNotes } from "./MobileReplay";
import { useEffect, useRef, useState } from "react";
import HistoricalMapExperience from "../map/HistoricalMapExperience";
import layout from "./homeReplay.html?raw";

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
  if (mobile) return <MobileReplay base={base} lang={lang} />;
  return <DesktopReplay base={base} lang={lang} />;
}

function DesktopReplay({ base, lang }: Required<Props>) {
  const [replay, setReplay] = useState(lang === "zh-tw");
  const [frame, setFrame] = useState<Window | null>(null);
  const fallback = useRef(false);

  useEffect(() => {
    if (!frame || !replay) return;
    const request = new AbortController();
    let stop: (() => void) | undefined;
    const recover = () => {
      if (request.signal.aborted) return;
      fallback.current = true;
      setReplay(false);
    };
    void import("./homeReplay.js")
      .then(async ({ loadReplay, startReplay }) => {
        const data = await loadReplay(base, request.signal);
        if (!request.signal.aborted) stop = startReplay(frame, data, recover);
      })
      .catch(recover);
    return () => {
      request.abort();
      stop?.();
    };
  }, [frame, replay, base]);

  if (lang !== "zh-tw")
    return <HistoricalMapExperience base={base} lang={lang} compact />;
  return (
    <section style={{ position: "relative" }}>
      <div
        style={{ background: "#19241f", textAlign: "right", padding: "5px 3%" }}
      >
        {fallback.current && (
          <span role="status">未能載入推演，已開啟原地圖。 </span>
        )}
        <button
          type="button"
          style={{ color: "#ead2a3", cursor: "pointer", fontSize: "14px" }}
          onClick={() => {
            fallback.current = false;
            setFrame(null);
            setReplay(!replay);
          }}
        >
          {replay ? "切換至原版互動地圖" : "開啟戰役推演"}
        </button>
      </div>
      {replay ? (
        <iframe
          title="古寧頭戰役動態推演"
          srcDoc={layout}
          onLoad={(event) => setFrame(event.currentTarget.contentWindow)}
          style={{
            display: "block",
            width: "100%",
            height: "max(660px, calc(100svh - 164px))",
            border: 0,
          }}
        />
      ) : (
        <HistoricalMapExperience base={base} lang={lang} compact />
      )}
      <details className="mr-downloads">
        <summary>下載影片與推演史料</summary>
        <nav aria-label="下載 MP4 影片">
          {["immersive", "flat", "angle"].map((v, i) => (
            <a
              key={v}
              download={"Guningtou-" + v + "-1080p30.mp4"}
              href={base + "/media/replay/" + v + "-1080p30.mp4"}
            >
              {["沉浸", "平面", "45°"][i]} · 1080p · 30 fps · MP4
            </a>
          ))}
        </nav>
        <HistoryNotes />
      </details>
    </section>
  );
}
