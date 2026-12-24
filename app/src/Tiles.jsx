import { useMemo, useState } from "react";
import { shuffle, diffWords, arNorm } from "./lib";

const bare = (w) => w.replace(/[،؛؟.!:«»…]/g, "");
export const arProps = (ep, cls = "") => ep.lang === "ar" ? { className: (cls + " art").trim(), dir: "rtl", lang: "ar" } : { className: cls || undefined, lang: ep.lang };

// Arabic dictation without a keyboard: hear the line, tap its words in order. From A2 on, two words from other lines are mixed in.
export function Tiles({ ep, li, onCheck }) {
  const line = ep.lines[li];
  const tiles = useMemo(() => {
    const own = line.t.split(/\s+/).map(bare).filter(Boolean), has = new Set(own.map(arNorm));
    const other = ep.level === "A1" ? [] : shuffle([...new Set(ep.lines.filter((_, i) => i !== li).flatMap((l) => l.t.split(/\s+/).map(bare)))]
      .filter((w) => w.length > 2 && !has.has(arNorm(w)))).slice(0, 2);
    return shuffle([...own, ...other]);
  }, [ep.id, li]);
  const [put, setPut] = useState([]), [out, setOut] = useState(null);
  const check = () => { const d = diffWords(put.map((i) => tiles[i]).join(" "), line.t, arNorm); setOut(d); onCheck(d.score); };
  return <>
    {!out ? <>
      <div className="tileline art" dir="rtl" lang="ar">{put.length ? put.map((i, p) => <button key={i} className="chip on" onClick={() => setPut(put.filter((_, x) => x !== p))}>{tiles[i]}</button>)
        : <span className="muted small" dir="ltr" lang="ru">Нажимайте на слова в том порядке, в котором слышите</span>}</div>
      <div className="chips tiles art" dir="rtl" lang="ar">{tiles.map((w, i) => <button key={i} className="chip" disabled={put.includes(i)} onClick={() => setPut([...put, i])}>{w}</button>)}</div>
      <button className="btn primary" disabled={!put.length} onClick={check}>Проверить</button>
    </> : <>
      <p className="diff art" dir="rtl" lang="ar">{out.words.map((w, i) => <span key={i}><span className={"w " + w.s}>{w.w}</span> </span>)}</p>
      <p className="tr">{line.en}</p>
      <p className={"fb " + (out.score >= 0.8 ? "good" : "bad")}>{Math.round(out.score * 100)}% {out.score === 1 ? "— идеально!" : out.score >= 0.8 ? "— отлично" : "— послушайте ещё раз и сравните"}</p>
    </>}
  </>;
}
