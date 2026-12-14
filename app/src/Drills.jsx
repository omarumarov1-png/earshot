import { useEffect, useMemo, useRef, useState } from "react";
import { audio, update, useStore, markDay, checkAnswer, diffWords, shuffle } from "./lib";
import { DRILL_RU } from "./meta";

export function DrillHub({ drills, go }) {
  const st = useStore();
  const kinds = Object.keys(DRILL_RU).filter((k) => drills.some((d) => d.kind === k && d.has));
  return (
    <div className="screen">
      <h1 className="h1">Тренажёры</h1>
      <p className="lead">Цифры, имена и адреса — то, что чаще всего теряется в деловом разговоре. 10 коротких заданий за раз.</p>
      <button className="mixbtn" onClick={() => go("drill/mix")}><b>Смешанная тренировка</b><span>10 заданий из всех тем</span></button>
      <div className="dgrid">{kinds.map((k) => {
        const s = st.drills[k];
        return <button key={k} className="dcard" onClick={() => go("drill/" + k)}>
          <b>{DRILL_RU[k][0]}</b><span>{DRILL_RU[k][1]}</span>
          <em>{s ? `${Math.round((s.c / s.t) * 100)}% · ${s.t}` : "новое"}</em></button>;
      })}</div>
    </div>
  );
}

export function DrillRun({ drills, kind, go }) {
  const pool = useMemo(() => drills.filter((d) => d.has && (kind === "mix" ? d.kind !== "fast" : d.kind === kind)), [kind]);
  const items = useMemo(() => {
    const st = JSON.parse(localStorage.getItem("earshot-seen") || "{}");
    return shuffle(pool).sort((a, b) => (st[a.id] || 0) - (st[b.id] || 0)).slice(0, 10);
  }, [pool]);
  const [k, setK] = useState(0), [txt, setTxt] = useState(""), [v, setV] = useState(null), [right, setRight] = useState(0);
  const inp = useRef(null);
  const d = items[k];
  const play = (slow) => { audio.load(`audio/${d.id}.mp3`); audio.seek(0); slow ? audio.range(0, 999, 0.75) : audio.play(); };
  useEffect(() => { if (d) { setTxt(""); setV(null); setTimeout(() => play(), 250); setTimeout(() => inp.current && inp.current.focus(), 300); } }, [k]);
  useEffect(() => () => audio.stop(), []);
  if (!d) return <div className="screen"><p>Нет заданий.</p></div>;
  const fast = d.kind === "fast";
  const check = () => {
    let ok, diff = null;
    if (fast) { diff = diffWords(txt, d.say); ok = diff.score >= 0.9 ? "ok" : "no"; }
    else ok = checkAnswer(txt, d.a);
    setV({ ok, diff });
    if (ok !== "no") setRight((r) => r + 1);
    update((s) => { const t = s.drills[d.kind] || { c: 0, t: 0 }; return { drills: { ...s.drills, [d.kind]: { c: t.c + (ok !== "no" ? 1 : 0), t: t.t + 1 } } }; });
    try { const st = JSON.parse(localStorage.getItem("earshot-seen") || "{}"); st[d.id] = (st[d.id] || 0) + 1; localStorage.setItem("earshot-seen", JSON.stringify(st)); } catch { /* */ }
  };
  const nextItem = () => { if (k < items.length - 1) setK(k + 1); else { markDay(); setK(items.length); } };
  if (k >= items.length) return (
    <div className="screen"><section className="card done">
      <div className="ring" style={{ "--v": Math.round((right / items.length) * 100) }}><b>{right}/{items.length}</b></div>
      <h2>{right >= 9 ? "Блестяще!" : right >= 7 ? "Хорошо!" : "Нужно ещё потренироваться"}</h2>
      <div className="row"><button className="btn primary" onClick={() => go("drill/" + kind + "?" + Date.now())}>Ещё 10</button><button className="btn" onClick={() => go("drills")}>Все тренажёры</button></div>
    </section></div>
  );
  return (
    <div className="screen">
      <header className="ephead"><button className="iconbtn" onClick={() => go("drills")} aria-label="Назад">←</button>
        <div className="eptitle"><b>{kind === "mix" ? "Смешанная тренировка" : DRILL_RU[kind][0]}</b><i>{k + 1} из {items.length} · {DRILL_RU[d.kind][0]}</i></div></header>
      <div className="bar"><i style={{ width: (k / items.length) * 100 + "%" }} /></div>
      <section className="card drill">
        <p className="instr">{d.ru}</p>
        <div className="row"><button className="linebtn big" onClick={() => play()}>▶ Слушать</button><button className="linebtn" onClick={() => play(true)}>🐢 Медленно</button></div>
        {fast ? <textarea ref={inp} className="dictin" rows="2" value={txt} disabled={!!v} onChange={(e) => setTxt(e.target.value)} placeholder="Запишите фразу…" autoCorrect="off" spellCheck="false" />
          : <input ref={inp} className="gapin big" value={txt} disabled={!!v} onChange={(e) => setTxt(e.target.value)} placeholder="ответ" autoCapitalize="off" autoCorrect="off" spellCheck="false"
            onKeyDown={(e) => { if (e.key === "Enter" && txt.trim()) check(); }} />}
        {v && <>
          {v.diff && <p className="diff">{v.diff.words.map((w, i) => <span key={i} className={"w " + w.s}>{w.w} </span>)}</p>}
          <p className={"fb " + (v.ok === "no" ? "bad" : "good")}>{v.ok === "ok" ? "Верно!" : v.ok === "typo" ? "Почти — небольшая опечатка" : <>Правильно: <b>{d.a[0]}</b></>}</p>
          {!fast && <p className="said">«{d.say}»</p>}
        </>}
      </section>
      {!v ? <button className="btn primary" disabled={!txt.trim()} onClick={check}>Проверить</button>
        : <button className="btn primary" autoFocus onClick={nextItem}>{k < items.length - 1 ? "Дальше" : "Итог"}</button>}
    </div>
  );
}
