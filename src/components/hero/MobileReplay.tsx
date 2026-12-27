import { useRef, useState } from "react";
import "./MobileReplay.css";
import { reviewSeconds } from "./replayTiming.js";

const cameras = ["immersive", "flat", "angle"] as const;
type Camera = (typeof cameras)[number];
const chapters = [0, 8, 16, 26.5, 36.9, 47.3, 60.6, 74, 85.8, 96, 109.5].map(reviewSeconds);
const copy = {
  "zh-tw": {
    title: "戰役推演",
    views: ["導覽", "平面", "45°"],
    chapter: "章節",
    labels:
      "三地登船|渡海偏航|接岸交火|滿潮登陸|退潮擱淺|海空支援|低潮與反擊|林厝爭奪|夜間增援|北山攻防|崖下集結與投降",
    credit: "史料與音樂",
    retry: "影片載入失敗，點此重試",
    note: "地景與戰況為示意。配樂及音效經剪輯、混音。",
  },
  "zh-cn": {
    title: "战役推演",
    views: ["导览", "平面", "45°"],
    chapter: "章节",
    labels:
      "三地登船|渡海偏航|接岸交火|满潮登陆|退潮搁浅|海空支援|低潮与反击|林厝争夺|夜间增援|北山攻防|崖下集结与投降",
    credit: "素材来源",
    retry: "视频加载失败，点击重试",
    note: "地景与战况为示意。配乐及音效经剪辑、混音。",
  },
  en: {
    title: "Battle replay",
    views: ["Guided", "Map", "45°"],
    chapter: "Chapter",
    labels:
      "Boarding|Crossing|Shore fire|Landing|Stranded|Naval and air support|Counterattack|Lincuo|Reinforcements|Beishan|Assembly and surrender",
    credit: "Credits",
    retry: "Video unavailable. Tap to retry",
    note: "Illustrative reconstruction with Chinese labels. Music and effects edited and mixed.",
  },
};
export function HistoryNotes() {
  return (
    <div className="mr-notes">
      <p>
        <a href="https://www.mnd.gov.tw/en/File/51284#page=30">
          《金門古寧頭之戰：從戡亂到保臺》
        </a>
        記載東路預定在蘭厝、瓊口至后沙間登陸，中、西路另有灘頭。開場金色虛線用於比較三路若同往瓊林方向的情形。
      </p>
      <p>
        <a href="https://epaper.vac.gov.tw/zh-tw/C/100%7C1/7590/1/Publish.htm">
          參戰砲手陳雅山回憶
        </a>
        ，砲兵第十四團一部配屬第201師，以4.2吋重迫擊砲掩護反擊。
        <a href="https://www.kmdn.gov.tw/1117/1271/1274/214353?cprint=pt">
          岳天口述紀錄
        </a>
        提到增援的105公厘野砲在馬山向大、小嶝射擊，後移沙美。沙美、瓊林與料羅方向的砲位、火線及落點均為假設推演。其餘砲型與配屬依《國軍參戰部隊火砲配置明細》示意。
      </p>
      <p>
        <a href="https://www.mnd.gov.tw/EN/File/51284#page=73">
          第十二兵團司令官抵料羅灣
        </a>
        與<a href="https://www.mnd.gov.tw/en/File/51284#page=36">轉水頭登岸</a>
        分屬兩天。夜間增援依
        <a href="https://www.mnd.gov.tw/NewUpload/201910/7.張銘全-1949年共軍金門登陸戰之研究-全文_031257.pdf#page=8">
          張銘全研究
        </a>
        呈現第246、259團各派兩連，實際登陸約十個排。
        <a href="https://www.mnd.gov.tw/EN/File/51284#page=72">另一軍史研究</a>
        則記載第246團兩連及迫擊砲連一部。民裕輪採商輪外形示意，船型尚待考證。植被疏密參考
        <a href="https://forestry.kinmen.gov.tw/cp.aspx?n=6A52EF026D288C8D">
          金門縣林務所沿革
        </a>
        ，不代表逐株分布。
      </p>
    </div>
  );
}
export function MobileReplay({ base, lang }: { base: string; lang: string }) {
  const t = copy[lang as keyof typeof copy] ?? copy["zh-tw"];
  const player = useRef<HTMLVideoElement>(null);
  const pending = useRef<number | null>(null);
  const [initialCamera] = useState<Camera>(() =>
    new URLSearchParams(window.location.search).get("view") === "flat" ? "flat" : "immersive",
  );
  const [camera, setCamera] = useState<Camera>(initialCamera);
  const [chapter, setChapter] = useState(0);
  const [error, setError] = useState(false);
  const url = (view: Camera) => base + "/media/replay/" + view + "-1080p30.mp4?v=150";
  function seek(time: number) {
    const video = player.current!;
    setChapter(chapters.findLastIndex((start) => start <= time));
    if (video.readyState >= 1) {
      pending.current = time;
      video.currentTime = time;
    } else {
      pending.current = time;
      video.preload = "auto";
    }
  }
  function change(view: Camera) {
    const video = player.current!;
    if (view === camera && !error) return;
    const resume = !video.paused && !video.ended;
    pending.current = video.ended ? 0 : (pending.current ?? video.currentTime);
    const rate = video.playbackRate;
    setCamera(view);
    setError(false);
    // Keep the same media element and switch within the tap gesture for mobile Safari.
    video.src = url(view);
    video.load();
    video.playbackRate = rate;
    if (resume)
      void video.play().catch(() => {
        /* Native play remains available. */
      });
  }
  return (
    <section className="mobile-replay" aria-label={t.title}>
      <div className="mr-views" role="group" aria-label={t.title}>
        {cameras.map((view, i) => (
          <button
            type="button"
            key={view}
            aria-pressed={camera === view}
            onClick={() => change(view)}
          >
            {t.views[i]}
          </button>
        ))}
      </div>
      <video
        ref={player}
        src={url(initialCamera)}
        poster={base + "/media/replay/" + camera + "-1080p30-poster.jpg?v=150"}
        controls
        playsInline
        preload="metadata"
        aria-label={t.title + " · " + t.views[cameras.indexOf(camera)]}
        onError={() => setError(true)}
        onLoadedMetadata={() => {
          if (pending.current !== null) seek(pending.current);
        }}
        onSeeked={(event) => {
          const el = event.currentTarget;
          if (
            pending.current !== null &&
            el.currentTime === 0 &&
            pending.current > 0
          ) {
            const resume = pending.current;
            pending.current = null;
            el.currentTime = resume;
          } else pending.current = null;
        }}
        onTimeUpdate={(event) => {
          if (pending.current === null)
            setChapter(
              chapters.findLastIndex(
                (start) => start <= event.currentTarget.currentTime,
              ),
            );
        }}
      />
      {error && (
        <button
          className="mr-error"
          type="button"
          onClick={() => change(camera)}
        >
          {t.retry}
        </button>
      )}
      <div className="mr-meta">
        <label>
          {t.chapter}{" "}
          <select
            value={chapter}
            onChange={(event) => seek(chapters[Number(event.target.value)])}
          >
            {t.labels.split("|").map((label, i) => (
              <option key={label} value={i}>
                {String(i + 1).padStart(2, "0")}　{label}
              </option>
            ))}
          </select>
        </label>
        <a href={url(camera)} download={"Guningtou-" + camera + "-150s-1080p30.mp4"}>
          {lang === "en"
            ? "Download MP4 · 2:30 · 1080p · 30 fps"
            : lang === "zh-cn"
              ? "下载影片 · 2:30 · 1080p · 30 fps"
              : "下載影片 · 2:30 · 1080p · 30 fps"}
        </a>
        <details>
          <summary>{t.credit}</summary>
          <div>
            {t.note}
            <br />© OpenStreetMap contributors · OpenFreeMap · Mapzen / USGS ·
            Sentinel-2
            <br />
            <a href="https://commons.wikimedia.org/wiki/File:The_Descent_by_Kevin_MacLeod.ogg">
              The Descent — Kevin MacLeod
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
            <br />
            <a href="https://freesound.org/people/alanmcki/sounds/326442/">
              alanmcki
            </a>{" "}
            · John Veit (CC0) · Fg2 (PD)
          </div>
          {lang === "zh-tw" && <HistoryNotes />}
        </details>
      </div>
    </section>
  );
}
