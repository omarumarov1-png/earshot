import { useEffect, useState } from "react";
import { useStore, streak } from "./lib";
import Episode from "./Episode";
import { DrillHub, DrillRun } from "./Drills";
import { SpeakHub, SpeakRun, Phrasebook } from "./Speak";
import { STAGE_RU, FORMAT_RU, QTYPE_RU, DRILL_RU } from "./meta";

const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("?")[0];
const go = (r) => { location.hash = "#/" + r; };

export default function App() {
  const [r, setR] = useState(route());
  const [data, setData] = useState(null);
  useEffect(() => { const f = () => setR(route()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => {
    Promise.all([fetch("data/episodes.json").then((x) => x.json()), fetch("data/drills.json").then((x) => x.json()), fetch("data/speaking.json").then((x) => x.json())])
      .then(([eps, drills, sp]) => setData({ eps, drills, sp })).catch(() => setData({ eps: [], drills: [], sp: { units: [] }, err: true }));
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [r]);
  if (!data) return <div className="loading">Загрузка…</div>;
  const [p0, p1] = r.split("/");
  let body;
  if (p0 === "ep") {
    const i = data.eps.findIndex((e) => e.id === p1);
    body = i < 0 ? <Home data={data} /> : <Episode key={p1 + location.hash} ep={data.eps[i]} next={data.eps[i + 1]} go={go} />;
  } else if (p0 === "drills") body = <DrillHub drills={data.drills} go={go} />;
  else if (p0 === "drill") body = <DrillRun key={location.hash} drills={data.drills} kind={p1} go={go} />;
  else if (p0 === "speak" && p1) body = <SpeakRun key={p1} sp={data.sp} uid={p1} go={go} />;
  else if (p0 === "speak") body = <SpeakHub sp={data.sp} go={go} />;
  else if (p0 === "phrasebook") body = <Phrasebook sp={data.sp} go={go} />;
  else if (p0 === "progress") body = <Progress data={data} />;
  else body = <Home data={data} />;
  const tab = p0 === "drills" || p0 === "drill" ? "drills" : p0 === "speak" || p0 === "phrasebook" ? "speak" : p0 === "progress" ? "progress" : "";
  return (
    <div className="app">
      {body}
      {p0 !== "ep" && p0 !== "drill" && !(p0 === "speak" && p1) && <nav className="tabs">
        {[["", "Маршрут", "M4 6h16M4 12h10M4 18h6"], ["drills", "Тренажёры", "M5 9v6M9 6v12M13 9v6M17 4v16M21 10v4"], ["speak", "Говорим", "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"], ["progress", "Прогресс", "M4 20V10M10 20V4M16 20v-8M22 20H2"]].map(([k, n, d]) =>
          <button key={k} className={tab === k ? "on" : ""} onClick={() => go(k)}><svg viewBox="0 0 24 24"><path d={d} /></svg>{n}</button>)}
      </nav>}
    </div>
  );
}

function stagesOf(eps) {
  const out = [];
  eps.forEach((e) => {
    const last = out[out.length - 1];
    if (last && last.level === e.level && last.format === e.format) last.eps.push(e);
    else out.push({ level: e.level, format: e.format, eps: [e] });
  });
  return out;
}

function Home({ data }) {
  const st = useStore();
  const [area, setArea] = useState("all");
  const stages = stagesOf(data.eps);
  const nextEp = data.eps.find((e) => !st.eps[e.id]);
  const s = streak(st.days);
  return (
    <div className="screen">
      <header className="hero">
        <div className="brand"><svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"><path d="M18 22v20M28 14v36M38 24v16M48 18v28" /></g></svg>Earshot</div>
        <p>Аудирование A2 → B2: от коротких фраз до совещаний и лекций</p>
        <div className="stats"><span><b>{Object.keys(st.eps).length}</b> из {data.eps.length} эпизодов</span><span><b>{s}</b> {s === 1 ? "день" : s >= 2 && s <= 4 ? "дня" : "дней"} подряд</span><span><b>{Math.round(st.secs / 60)}</b> мин слушания</span></div>
        {nextEp && <button className="cta" onClick={() => go("ep/" + nextEp.id)}><span>{Object.keys(st.eps).length ? "Продолжить" : "Начать"}</span><b>{nextEp.title}</b><i>{nextEp.level} · {FORMAT_RU[nextEp.format]}</i></button>}
      </header>
      {data.err && <p className="warn">Не удалось загрузить материалы. Проверьте интернет и обновите страницу.</p>}
      <div className="filter" role="group" aria-label="Тема">{[["all", "Всё"], ["business", "Бизнес"], ["general", "Общий английский"]].map(([k, n]) =>
        <button key={k} className={area === k ? "on" : ""} onClick={() => setArea(k)}>{n}</button>)}</div>
      {stages.map((sg, si) => {
        const list = sg.eps.filter((e) => area === "all" || e.area === area);
        if (!list.length) return null;
        const done = sg.eps.filter((e) => st.eps[e.id]).length;
        return (
          <section key={si} className="stage">
            <div className="stagehead"><span className="snum">{si + 1}</span><div><h2>{STAGE_RU[sg.format][0]} <span className={"lvl " + sg.level}>{sg.level}</span></h2><p>{STAGE_RU[sg.format][1]}</p></div><em>{done}/{sg.eps.length}</em></div>
            <ul className="eplist">{list.map((e) => {
              const p = st.eps[e.id];
              return <li key={e.id}><button onClick={() => go("ep/" + e.id)} className={p ? "done" : e === nextEp ? "next" : ""}>
                <span className="dot">{p ? (p.best >= 85 ? "★" : "✓") : e.n}</span>
                <span className="et"><b>{e.title}</b><i>{e.area === "business" ? "Бизнес" : "Общий"} · {e.lines.length} реплик{e.audio ? ` · ${Math.max(1, Math.round(e.audio.dur / 60 * 2) / 2)} мин` : ""}</i></span>
                {p && <em className="best">{p.best}%</em>}
              </button></li>;
            })}</ul>
          </section>
        );
      })}
    </div>
  );
}

function Progress({ data }) {
  const st = useStore();
  const byLevel = ["A2", "B1", "B2"].map((l) => {
    const eps = data.eps.filter((e) => e.level === l), done = eps.filter((e) => st.eps[e.id]);
    const avg = done.length ? Math.round(done.reduce((a, e) => a + st.eps[e.id].best, 0) / done.length) : null;
    return { l, n: eps.length, d: done.length, avg };
  });
  const q = Object.entries(st.qtypes).filter(([, v]) => v.t);
  const weakest = q.length ? q.map(([k, v]) => [k, v.c / v.t]).sort((a, b) => a[1] - b[1])[0] : null;
  return (
    <div className="screen">
      <h1 className="h1">Прогресс</h1>
      <div className="kpis"><div><b>{streak(st.days)}</b><span>дней подряд</span></div><div><b>{Math.round(st.secs / 60)}</b><span>минут слушания</span></div><div><b>{Object.keys(st.eps).length}</b><span>эпизодов пройдено</span></div></div>
      <section className="card"><h3>По уровням</h3>
        {byLevel.map((x) => <div key={x.l} className="lvrow"><span className={"lvl " + x.l}>{x.l}</span><div className="bar"><i style={{ width: (x.d / Math.max(1, x.n)) * 100 + "%" }} /></div><span>{x.d}/{x.n}{x.avg !== null && ` · ${x.avg}%`}</span></div>)}
      </section>
      <section className="card"><h3>Навыки</h3>
        {q.length ? q.map(([k, v]) => <div key={k} className="lvrow"><span className="qlab">{QTYPE_RU[k] || k}</span><div className="bar"><i style={{ width: (v.c / v.t) * 100 + "%" }} /></div><span>{Math.round((v.c / v.t) * 100)}%</span></div>)
          : <p className="muted">Пройдите первый эпизод — здесь появится статистика.</p>}
        {weakest && weakest[1] < 0.8 && <p className="tip">Слабее всего: <b>{QTYPE_RU[weakest[0]]}</b>. {weakest[0] === "dict" ? "Попробуйте «Быструю речь» в тренажёрах." : weakest[0] === "gap" ? "Тренажёры с цифрами и именами помогут ловить детали." : "Слушайте сначала без текста, потом с текстом."}</p>}
      </section>
      <section className="card"><h3>Тренажёры</h3>
        {Object.keys(st.drills).length ? Object.entries(st.drills).map(([k, v]) => <div key={k} className="lvrow"><span className="qlab">{DRILL_RU[k][0]}</span><div className="bar"><i style={{ width: (v.c / v.t) * 100 + "%" }} /></div><span>{Math.round((v.c / v.t) * 100)}%</span></div>)
          : <p className="muted">Пока нет попыток.</p>}
      </section>
    </div>
  );
}
