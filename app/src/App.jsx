import { useEffect, useState } from "react";
import { useStore, update, streak, deckDue, relistenDue } from "./lib";
import Episode from "./Episode";
import { DrillHub, DrillRun, Review } from "./Drills";
import { REFL } from "./Episode";
import { IMG, Mark, Banner } from "./ui";
import { epImg } from "./spimg";
import { SpeakHub, SpeakRun, Phrasebook } from "./Speak";
import { Teach, TeachMix, EpTeach, BTeach } from "./Teach";
import { LANGS, langOf, curLang, levelsOf, deckOf } from "./langs";
import { STAGE_RU, FORMAT_RU, QTYPE_RU, DRILL_RU } from "./meta";

const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("?")[0];
const go = (r) => { location.hash = "#/" + r; };

export default function App() {
  const [r, setR] = useState(route());
  const [data, setData] = useState(null);
  const lang = curLang(useStore());
  useEffect(() => { const f = () => setR(route()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => {
    Promise.all([fetch("data/episodes.json").then((x) => x.json()), fetch("data/drills.json").then((x) => x.json()), fetch("data/speaking.json").then((x) => x.json())])
      .then(([eps, drills, sp]) => setData({ eps, drills, sp })).catch(() => setData({ eps: [], drills: [], sp: { units: [] }, err: true }));
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [r]);
  useEffect(() => { if (LANGS[r]) { update(() => ({ lang: r })); location.replace("#/"); } }, [r]);   // links like #/it switch the language
  if (!data) return <div className="loading">Загрузка…</div>;
  const [p0, p1] = r.split("/");
  let body;
  const here = { ...data, eps: data.eps.filter((e) => langOf(e) === lang) };
  if (p0 === "ep") {
    const i = data.eps.findIndex((e) => e.id === p1);
    const cur = data.eps[i], nxt = data.eps[i + 1];
    const next = nxt && langOf(nxt) === langOf(cur) ? nxt : null;
    body = i < 0 ? <Home key={lang} data={here} lang={lang} /> : <Episode key={p1 + location.hash} ep={cur} next={next} go={go} all={data.eps} relisten={location.hash.includes("?re")} />;
  } else if (p0 === "drills") body = <DrillHub drills={data.drills} go={go} />;
  else if (p0 === "drill") body = <DrillRun key={location.hash} drills={data.drills} kind={p1} go={go} />;
  else if (p0 === "speak" && p1) body = <SpeakRun key={p1} sp={data.sp} uid={p1} go={go} />;
  else if (p0 === "speak") body = <SpeakHub sp={data.sp} go={go} />;
  else if (p0 === "teach" && p1 === "mix") body = <TeachMix sp={data.sp} go={go} />;
  else if (p0 === "teach" && p1) body = <Teach key={p1} sp={data.sp} uid={p1} go={go} />;
  else if (p0 === "bteach") body = <BTeach key={p1} drills={data.drills} id={p1} go={go} />;
  else if (p0 === "eteach" && p1) body = <EpTeach key={p1} eps={data.eps} id={p1} go={go} />;
  else if (p0 === "phrasebook") body = <Phrasebook sp={data.sp} go={go} />;
  else if (p0 === "review") body = <Review data={data} go={go} />;
  else if (p0 === "progress") body = <Progress data={here} lang={lang} />;
  else body = <Home key={lang} data={here} lang={lang} />;
  const tab = p0 === "drills" || p0 === "drill" || p0 === "bteach" ? "drills" : p0 === "speak" || p0 === "phrasebook" || p0 === "teach" ? "speak" : p0 === "progress" ? "progress" : "";
  return (
    <div className="app">
      {body}
      {p0 !== "ep" && p0 !== "eteach" && p0 !== "bteach" && p0 !== "drill" && p0 !== "review" && !(p0 === "speak" && p1) && !(p0 === "teach" && p1 !== "mix") && <nav className="tabs">
        {[["", "Маршрут", "M4 6h16M4 12h10M4 18h6"], ["drills", "Тренажёры", "M5 9v6M9 6v12M13 9v6M17 4v16M21 10v4"], ["speak", "Говорим", "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"], ["progress", "Прогресс", "M4 20V10M10 20V4M16 20v-8M22 20H2"]].filter(([k]) => lang === "en" || !["drills", "speak"].includes(k)).map(([k, n, d]) =>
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

function LangSwitch({ lang }) {
  return <div className="langs" role="group" aria-label="Язык">{Object.entries(LANGS).map(([k, l]) =>
    <button key={k} className={k === lang ? "on" : ""} aria-pressed={k === lang} title={l.name} lang={k} onClick={() => update(() => ({ lang: k }))}>{l.own}</button>)}</div>;
}

function Home({ data, lang }) {
  const st = useStore();
  const en = lang === "en";
  const [area, setArea] = useState("all");
  const stages = stagesOf(data.eps);
  const nextEp = data.eps.find((e) => !st.eps[e.id]);
  const s = streak(st.days);
  return (
    <div className="screen">
      <header className="hero">
        <img src={IMG.hero} alt="" fetchpriority="high" />
        <div className="brand"><Mark />Earshot</div>
        <LangSwitch lang={lang} />
        <h1>{LANGS[lang].h1}</h1>
        <p>{LANGS[lang].p}</p>
        <div className="stats"><span><b>{data.eps.filter((e) => st.eps[e.id]).length}</b> из {data.eps.length} эпизодов</span><span><b>{s}</b> {s === 1 ? "день" : s >= 2 && s <= 4 ? "дня" : "дней"} подряд</span><span><b>{Math.round(st.secs / 60)}</b> мин слушания</span></div>
        {nextEp && <button className="cta" onClick={() => go("ep/" + nextEp.id)}><span>{data.eps.some((e) => st.eps[e.id]) ? "Продолжить" : "Начать"}</span><b>{nextEp.title}</b><i>{nextEp.level} · {FORMAT_RU[nextEp.format]}</i></button>}
      </header>
      <Today data={data} st={st} nextEp={nextEp} lang={lang} />
      {data.err && <p className="warn">Не удалось загрузить материалы. Проверьте интернет и обновите страницу.</p>}
      <div className="filter" role="group" aria-label={en ? "Тема" : "Уровень"}>{(en ? [["all", "Всё"], ["business", "Бизнес"], ["general", "Общий английский"]] : [["all", "Всё"], ...levelsOf(data.eps).map((l) => [l, l])]).map(([k, n]) =>
        <button key={k} className={area === k ? "on" : ""} onClick={() => setArea(k)}>{n}</button>)}</div>
      {stages.map((sg, si) => {
        const list = sg.eps.filter((e) => area === "all" || (en ? e.area : e.level) === area);
        if (!list.length) return null;
        const done = sg.eps.filter((e) => st.eps[e.id]).length;
        return (
          <section key={si} className="stage">
            <div className="stagehead photo"><img src={IMG[sg.format]} alt="" loading="lazy" decoding="async" /><span className="snum">{si + 1}</span><div><h2>{STAGE_RU[sg.format][0]} <span className={"lvl " + sg.level}>{sg.level}</span></h2><p>{STAGE_RU[sg.format][1]}</p></div><em>{done}/{sg.eps.length}</em></div>
            <ul className="eplist">{list.map((e, ix) => {
              const p = st.eps[e.id];
              return <li key={e.id} style={{ "--i": ix }}><button onClick={() => go("ep/" + e.id)} className={p ? "done" : e === nextEp ? "next" : ""}>
                <span className="thumb"><img src={epImg(e.id)} alt="" loading="lazy" decoding="async" /><span className="dot">{p ? (p.best >= 85 ? "★" : "✓") : e.n}</span></span>
                <span className="et"><b>{e.title}</b><i>{en ? (e.area === "business" ? "Бизнес" : "Общий") + " · " : ""}{e.lines.length} реплик{e.audio ? ` · ${Math.max(1, Math.round(e.audio.dur / 60 * 2) / 2)} мин` : ""}</i></span>
                {p && <em className="best">{p.best}%</em>}
              </button></li>;
            })}</ul>
          </section>
        );
      })}
    </div>
  );
}

// "Today" plan: spaced review of missed lines, spaced re-listening of finished episodes, the next new episode,
// and one drill aimed at the learner's most frequent difficulty.
const REFL_DRILL = { speed: "fast", link: "link", accent: "pair", nums: "mix" };
function Today({ data, st, nextEp, lang }) {
  const due = deckOf(deckDue(st.deck || {}), data.eps, lang).length;
  const re = relistenDue(data.eps, st)[0];
  const top = Object.entries(st.refl || {}).filter(([k]) => REFL_DRILL[k]).sort((a, b) => b[1] - a[1])[0];
  const drill = top ? REFL_DRILL[top[0]] : "pair";
  const items = [
    due > 0 && ["review", "Трудные фразы", `${due} на повторение — 3–5 минут`],
    re && ["ep/" + re.ep.id + "?re", "Переслушать: " + re.ep.title, ["через день", "через 3 дня", "через неделю"][re.stage] + " — без текста, целиком"],
    nextEp && ["ep/" + nextEp.id, "Новый эпизод: " + nextEp.title, `${nextEp.level} · ${FORMAT_RU[nextEp.format]}`],
    lang === "en" && ["drill/" + drill, "Тренажёр: " + (drill === "mix" ? "цифры и имена" : DRILL_RU[drill][0]), top ? "по вашей главной трудности" : "звуки, которые чаще всего путают"],
  ].filter(Boolean);
  if (!items.length) return null;
  return <section className="card today"><h3>Сегодня</h3>
    <ol>{items.map(([r, t, sub]) => <li key={r}><button onClick={() => go(r)}><b>{t}</b><span>{sub}</span></button></li>)}</ol>
  </section>;
}

function Progress({ data, lang }) {
  const st = useStore();
  const rows = levelsOf(data.eps).map((l) => {
    const eps = data.eps.filter((e) => e.level === l), done = eps.filter((e) => st.eps[e.id]);
    const avg = done.length ? Math.round(done.reduce((a, e) => a + st.eps[e.id].best, 0) / done.length) : null;
    return { l, n: eps.length, d: done.length, avg };
  });
  const q = Object.entries(st.qtypes).filter(([, v]) => v.t);
  const weakest = q.length ? q.map(([k, v]) => [k, v.c / v.t]).sort((a, b) => a[1] - b[1])[0] : null;
  return (
    <div className="screen">
      <Banner img={IMG.progress} kicker="Ваш путь" title="Прогресс" sub="Сколько вы слушаете, что понимаете лучше и что пока мешает." />
      <div className="kpis"><div><b>{streak(st.days)}</b><span>дней подряд</span></div><div><b>{Math.round(st.secs / 60)}</b><span>минут слушания</span></div><div><b>{data.eps.filter((e) => st.eps[e.id]).length}</b><span>эпизодов пройдено</span></div></div>
      <LangSwitch lang={lang} />
      <section className="card"><h3>{LANGS[lang].name}: по уровням</h3>
        {rows.map((x) => <div key={x.l} className="lvrow"><span className={"lvl " + x.l}>{x.l}</span><div className="bar"><i style={{ width: (x.d / Math.max(1, x.n)) * 100 + "%" }} /></div><span>{x.d}/{x.n}{x.avg !== null && ` · ${x.avg}%`}</span></div>)}
      </section>
      <section className="card"><h3>Навыки</h3>
        {q.length ? q.map(([k, v]) => <div key={k} className="lvrow"><span className="qlab">{QTYPE_RU[k] || k}</span><div className="bar"><i style={{ width: (v.c / v.t) * 100 + "%" }} /></div><span>{Math.round((v.c / v.t) * 100)}%</span></div>)
          : <p className="muted">Пройдите первый эпизод — здесь появится статистика.</p>}
        {weakest && weakest[1] < 0.8 && <p className="tip">Слабее всего: <b>{QTYPE_RU[weakest[0]]}</b>. {lang !== "en" ? "Слушайте сначала без текста, потом с текстом." : weakest[0] === "dict" ? "Попробуйте «Быструю речь» в тренажёрах." : weakest[0] === "gap" ? "Тренажёры с цифрами и именами помогут ловить детали." : "Слушайте сначала без текста, потом с текстом."}</p>}
      </section>
      <Growth data={data} st={st} />
      {lang === "en" && <section className="card"><h3>Тренажёры</h3>
        {Object.keys(st.drills).length ? Object.entries(st.drills).map(([k, v]) => <div key={k} className="lvrow"><span className="qlab">{(DRILL_RU[k] || [k])[0]}</span><div className="bar"><i style={{ width: (v.c / v.t) * 100 + "%" }} /></div><span>{Math.round((v.c / v.t) * 100)}%</span></div>)
          : <p className="muted">Пока нет попыток.</p>}
      </section>}
    </div>
  );
}

function Growth({ data, st }) {
  const ids = new Set(data.eps.map((e) => e.id));
  const rated = Object.entries(st.selfr || {}).filter(([id, v]) => ids.has(id) && v.first != null && v.final != null);
  const avg = (k) => Math.round(rated.reduce((a, [, v]) => a + v[k], 0) / Math.max(1, rated.length));
  const refl = Object.entries(st.refl || {}).filter(([k]) => k !== "none").sort((a, b) => b[1] - a[1]);
  const maxR = refl.length ? refl[0][1] : 1;
  const deck = deckOf(Object.values(st.deck || {}), data.eps, curLang(st));
  return <section className="card"><h3>Как растёт понимание</h3>
    {rated.length ? <div className="growth"><div><span>Первое прослушивание</span><b>{avg("first")}%</b></div><span className="arrow">→</span><div><span>После разбора</span><b>{avg("final")}%</b></div>
      <p className="muted">Среднее по {rated.length} эпизодам — ваша собственная оценка понимания.</p></div>
      : <p className="muted">После эпизода здесь появится сравнение: сколько вы понимали с первого раза и после разбора.</p>}
    {refl.length > 0 && <><h4>Что мешает чаще всего</h4>{refl.map(([k, n]) => <div key={k} className="lvrow"><span className="qlab">{(REFL.find((x) => x[0] === k) || [k, k])[1]}</span><div className="bar"><i style={{ width: (n / maxR) * 100 + "%" }} /></div><span>{n}</span></div>)}</>}
    <p className="muted small">Трудные фразы: {deck.length} в колоде · выучено {st.deckDone || 0}</p>
  </section>;
}
