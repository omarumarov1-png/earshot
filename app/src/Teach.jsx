// Teacher pack for a speaking unit: discussion questions, quick situations, role-play cards and phrase games.
// Everything is built to be shown on a projector; the teacher drives, students speak and use the unit's phrases.
import { useEffect, useMemo, useState } from "react";
import { useStore, update, shuffle, audio } from "./lib";
import { IMG, Banner } from "./ui";
import { epImg, spImg } from "./spimg";
import { DRILL_RU, BUSINESS } from "./meta";

const TABS = [["q", "Вопросы"], ["sit", "Ситуации"], ["role", "Ролевые"], ["games", "Игры"]];

function useTimer() {
  const [left, setLeft] = useState(0), [total, setTotal] = useState(0);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  return { left, total, start: (s) => { setTotal(s); setLeft(s); }, stop: () => setLeft(0) };
}
function TimerBar({ t, opts = [30, 60, 120] }) {
  return <div className="tbar">
    {opts.map((s) => <button key={s} className="chip" onClick={() => t.start(s)}>{s < 60 ? s + " с" : s / 60 + " мин"}</button>)}
    {t.left > 0 ? <><b className="tleft">{Math.floor(t.left / 60)}:{String(t.left % 60).padStart(2, "0")}</b><button className="chip" onClick={t.stop}>стоп</button></>
      : t.total > 0 && <b className="tleft over">Время!</b>}
  </div>;
}

// phrases from the unit's bank as tick-able chips: the teacher marks which ones the student actually used
function PhraseTicks({ bank, resetKey }) {
  const [used, setUsed] = useState({});
  useEffect(() => setUsed({}), [resetKey]);
  const all = bank.flatMap((b, i) => b.forms.slice(0, 3).map((f, j) => ({ k: i + ":" + j, f, g: b.name })));
  const n = Object.values(used).filter(Boolean).length;
  return <div className="ticks">
    <p className="muted small">Отмечайте фразы урока, которые ученик использовал в ответе · <b>{n}</b></p>
    <div className="chips">{all.map((x) => <button key={x.k} title={x.g} className={"chip " + (used[x.k] ? "right" : "")}
      onClick={() => setUsed((u) => ({ ...u, [x.k]: !u[x.k] }))}>{x.f}</button>)}</div>
  </div>;
}

function Carousel({ items, label, bank, hint, render }) {
  const order = useMemo(() => items.map((_, i) => i), [items]);
  const [mode, setMode] = useState("seq"), [k, setK] = useState(0), [seen, setSeen] = useState([0]);
  const t = useTimer();
  const idx = order[k];
  const step = (d) => {
    let nk;
    if (mode === "rnd") { const rest = order.filter((i) => !seen.includes(i)); nk = rest.length ? order.indexOf(shuffle(rest)[0]) : 0; setSeen(rest.length ? [...seen, order[nk]] : [order[nk]]); }
    else nk = (k + d + items.length) % items.length;
    setK(nk); t.stop();
  };
  if (!items.length) return <p className="muted">Нет материалов.</p>;
  return <div>
    <div className="filter"><button className={mode === "seq" ? "on" : ""} onClick={() => setMode("seq")}>По порядку</button><button className={mode === "rnd" ? "on" : ""} onClick={() => setMode("rnd")}>Вразброс</button><span className="muted small">{label} {k + 1} / {items.length}</span></div>
    <div className="card bigq">{render ? render(items[idx]) : <p>{items[idx]}</p>}</div>
    <div className="row"><button className="btn" onClick={() => step(-1)} disabled={mode === "rnd"}>← Назад</button><button className="btn primary" onClick={() => step(1)}>Дальше →</button></div>
    <TimerBar t={t} />
    {hint && <p className="tip">{hint}</p>}
    {bank && <PhraseTicks bank={bank} resetKey={idx} />}
  </div>;
}

function Roles({ roles }) {
  const [k, setK] = useState(0), [show, setShow] = useState(null);
  const t = useTimer();
  const r = roles[k];
  if (!r) return null;
  return <div>
    <div className="filter">{roles.map((x, i) => <button key={i} className={k === i ? "on" : ""} onClick={() => { setK(i); setShow(null); }}>{x.t}</button>)}</div>
    <p className="muted small">Покажите карточку A ученику A (B не смотрит), потом карточку B. Затем пары играют сцену, и роли меняются.</p>
    <div className="rolecards">
      {["a", "b"].map((s) => <div key={s} className={"card rolecard " + s}>
        <h3>Студент {s.toUpperCase()}</h3>
        {show === s || show === "both" ? <p>{r[s]}</p> : <button className="btn" onClick={() => setShow(s)}>Показать карточку {s.toUpperCase()}</button>}
      </div>)}
    </div>
    <div className="row"><button className="btn ghost" onClick={() => setShow(show === "both" ? null : "both")}>{show === "both" ? "Скрыть обе" : "Показать обе"}</button></div>
    <TimerBar t={t} opts={[120, 180, 300]} />
    <div className="tip"><b>После сцены:</b> 1) какие фразы урока прозвучали? 2) одна фраза, которую можно сказать лучше; 3) поменяйтесь ролями и сыграйте ещё раз — быстрее и без карточки.</div>
  </div>;
}

/* ---------- games built from the unit's phrase bank ---------- */
const GAMES = [
  ["pong", "Пинг-понг фраз", "Учитель называет функцию (по-русски) — ученики по очереди называют разные способы её сказать. Кто не может добавить новую фразу за 5 секунд — выбывает. Последний — победитель."],
  ["another", "Скажи по-другому", "На экране одна фраза. Ученик должен сказать то же самое другой фразой урока — и использовать её в своём мини-предложении."],
  ["bingo", "Бинго фраз", "Каждая пара получает карточку с 6 фразами. Пара разговаривает на тему урока 3 минуты; каждая использованная к месту фраза зачёркивается. Кто первым зачеркнёт все — «Бинго!»."],
  ["hot", "Горячий стул", "Один ученик садится на «горячий стул». Класс задаёт вопросы урока 2 минуты; он отвечает, используя фразы урока. Учитель считает фразы — побеждает рекорд."],
  ["chain", "Цепочка вопросов", "Ученик отвечает на вопрос с экрана (30 секунд), затем сам задаёт следующему ученику новый вопрос — свой или с экрана. Цепочка идёт по кругу."],
  ["speed", "Спид-дейтинг", "Пары садятся друг напротив друга. Каждые 2 минуты новый вопрос и смена партнёра. В конце каждый рассказывает самое интересное, что узнал."],
];
function Games({ unit }) {
  const [g, setG] = useState(null), [seed, setSeed] = useState(1);
  const t = useTimer();
  const forms = unit.bank.flatMap((b) => b.forms.map((f) => ({ f, g: b.name })));
  const pick = (arr, n, s) => shuffle(arr, s).slice(0, n);
  const [reveal, setReveal] = useState(false);
  useEffect(() => setReveal(false), [seed, g]);
  if (!g) return <div className="games">{GAMES.map(([k, n, d]) => <button key={k} className="card game" onClick={() => setG(k)}><b>{n}</b><span>{d}</span></button>)}</div>;
  const [, name, desc] = GAMES.find((x) => x[0] === g);
  const grp = unit.bank[(seed - 1) % Math.max(1, unit.bank.length)];
  const one = forms.length ? shuffle(forms, seed / 7)[0] : null;
  const qs = unit.teach.q;
  return <div>
    <button className="link" onClick={() => setG(null)}>← Все игры</button>
    <h2>{name}</h2><p className="muted">{desc}</p>
    {g === "pong" && grp && <div className="card bigq"><p>{grp.name}</p>
      {reveal ? <div className="chips">{grp.forms.map((f) => <span key={f} className="chip">{f}</span>)}</div> : <button className="btn" onClick={() => setReveal(true)}>Показать фразы</button>}</div>}
    {g === "another" && one && <div className="card bigq"><p>{one.f}</p><p className="muted small">{one.g}</p>
      {reveal ? <div className="chips">{unit.bank.find((b) => b.name === one.g).forms.filter((f) => f !== one.f).map((f) => <span key={f} className="chip">{f}</span>)}</div> : <button className="btn" onClick={() => setReveal(true)}>Варианты</button>}</div>}
    {g === "bingo" && <div className="bingo">{[1, 2, 3, 4].map((c) => <div key={c} className="card bcard"><h4>Карточка {c}</h4>
      <ul>{pick(forms, 6, seed * 10 + c).map((x) => <li key={x.f}>{x.f}</li>)}</ul></div>)}</div>}
    {(g === "hot" || g === "chain" || g === "speed") && <div className="card bigq"><p>{shuffle(qs, seed / 3)[0]}</p></div>}
    <div className="row"><button className="btn primary" onClick={() => setSeed(seed + 1)}>{g === "bingo" ? "Новые карточки" : "Следующий"}</button></div>
    <TimerBar t={t} opts={g === "pong" ? [5, 30, 60] : g === "speed" ? [120, 180] : [30, 120, 180]} />
    {g === "hot" && <PhraseTicks bank={unit.bank} resetKey={seed} />}
  </div>;
}

function BankMini({ unit }) {
  return <div className="bank">{unit.bank.map((b, i) => <div key={i} className="bgroup"><h4>{b.name}</h4>
    <div className="bforms">{b.forms.map((f, j) => <span key={j} className="bform">{f}</span>)}</div></div>)}</div>;
}

export function Teach({ sp, uid, go }) {
  const st = useStore();
  const [tab, setTab] = useState("q"), [bank, setBank] = useState(false);
  const unit = sp.units.find((u) => u.id === uid);
  if (!unit || !unit.teach) return <div className="screen"><p>Материалы не найдены.</p></div>;
  const tp = unit.teach;
  const big = st.spSet && st.spSet.big;
  return <div className={"screen speak teach" + (big ? " bigtext" : "")}>
    <div className="runhead">
      <button className="x" onClick={() => go("speak/" + unit.id)} aria-label="Назад">←</button>
      <h1 className="h1" style={{ margin: 0, fontSize: "1.1rem" }}><span className={"lvl " + unit.level}>{unit.level}</span> {unit.title}</h1>
      <button className="chip" onClick={() => update((s) => ({ spSet: { ...(s.spSet || {}), big: !big } }))} title="Крупный шрифт для проектора">Aa</button>
      <button className={"chip" + (bank ? " on" : "")} onClick={() => setBank(!bank)} title="Фразы урока">📖</button>
    </div>
    <Banner img={spImg(unit.id)} kicker="Для учителя" title={unit.title} sub={unit.ru} />
    <p className="lead">Живая практика: {tp.q.length} вопросов, {tp.sit.length} ситуаций, {tp.role.length} ролевые пары, {GAMES.length} игр</p>
    {bank && <BankMini unit={unit} />}
    <div className="filter tabs2">{TABS.map(([k, n]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{n}</button>)}</div>
    {tab === "q" && <Carousel key="q" items={tp.q} label="Вопрос" bank={unit.bank}
      hint="Ученик отвечает 30–60 секунд, используя фразы урока. Затем один уточняющий вопрос от класса: Why? / What happened? / Can you give an example?" />}
    {tab === "sit" && <Carousel key="sit" items={tp.sit} label="Ситуация" bank={unit.bank}
      hint="Быстрый темп: ситуация → ученик сразу реагирует фразой. Если запнулся — откройте 📖 и выберите фразу вместе, затем следующий ученик повторяет ту же ситуацию по-другому." />}
    {tab === "role" && <Roles roles={tp.role} />}
    {tab === "games" && <Games unit={unit} />}
  </div>;
}

// mixed question bank across units — warm-up / review of earlier lessons
export function TeachMix({ sp, go }) {
  const st = useStore();
  const [lvl, setLvl] = useState("done");
  const doneIds = Object.keys(st.sp || {});
  const units = sp.units.filter((u) => u.teach && (lvl === "done" ? doneIds.includes(u.id) : u.level === lvl));
  const items = useMemo(() => shuffle(units.flatMap((u) => u.teach.q.map((q) => ({ q, u }))), Math.random()), [lvl, units.length]);
  return <div className="screen speak teach">
    <div className="runhead"><button className="x" onClick={() => go("speak")}>←</button></div>
    <Banner img={IMG.teach} kicker="Разминка" title="Банк вопросов" />
    <p className="lead">Разминка и повторение: случайные вопросы из уроков. Ученик отвечает, используя фразы того урока, из которого вопрос.</p>
    <div className="filter">{[["done", "Пройденные уроки"], ["A2", "A2"], ["B1", "B1"], ["B2", "B2"], ["C1", "C1"], ["C2", "C2"]].map(([k, n]) => <button key={k} className={lvl === k ? "on" : ""} onClick={() => setLvl(k)}>{n}</button>)}</div>
    {items.length ? <Carousel key={lvl} items={items} label="Вопрос" render={(x) => <>
      <p>{x.q}</p><button className="link small" onClick={() => go("teach/" + x.u.id)}>{x.u.level} · {x.u.title} — фразы →</button></>} />
      : <p className="muted">Пока нет пройденных уроков — выберите уровень.</p>}
  </div>;
}

// Teacher pack for a listening episode: lead-in, discussion, language focus (plays the line), classroom tasks, role cards.
const ETABS = [["pre", "До прослушивания"], ["post", "Обсуждение"], ["lang", "Язык"], ["task", "Задания"]];
function Mark({ text, phrase }) {
  const i = text.toLowerCase().indexOf(phrase.toLowerCase());
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + phrase.length)}</mark>{text.slice(i + phrase.length)}</>;
}
function LangFocus({ ep }) {
  const tm = ep.audio, src = `audio/${ep.id}.mp3`;
  const [show, setShow] = useState({});
  useEffect(() => () => audio.stop(), []);
  const play = (li) => { if (!tm) return; audio.load(src); audio.range(tm.starts[li] - 0.1, tm.ends[li]); };
  return <div className="langfocus">
    <p className="muted small">Включите реплику, класс находит фразу на слух и объясняет её смысл. Затем — задание с этой фразой, по кругу.</p>
    {ep.teach.lang.map((x, i) => <div key={i} className="card lf" style={{ "--i": i }}>
      <h3>«{x.p}»</h3>
      <div className="row">
        {tm && <button className="btn" onClick={() => play(x.li)}>▶ Реплика</button>}
        <button className="btn ghost" onClick={() => setShow({ ...show, [i]: !show[i] })}>{show[i] ? "Скрыть текст" : "Показать текст"}</button>
      </div>
      {show[i] && <p className="lfline"><b>{ep.lines[x.li].who}:</b> <Mark text={ep.lines[x.li].t} phrase={x.p} /></p>}
      <p className="tip"><b>Задание:</b> {x.task}</p>
    </div>)}
  </div>;
}
export function EpTeach({ eps, id, go }) {
  const st = useStore();
  const [tab, setTab] = useState("pre");
  const ep = eps.find((e) => e.id === id);
  if (!ep || !ep.teach) return <div className="screen"><p>Материалы не найдены.</p></div>;
  const tp = ep.teach;
  const big = st.spSet && st.spSet.big;
  return <div className={"screen speak teach" + (big ? " bigtext" : "")}>
    <div className="runhead">
      <button className="x" onClick={() => go("ep/" + ep.id)} aria-label="Назад">←</button>
      <h1 className="h1" style={{ margin: 0, fontSize: "1.1rem" }}><span className={"lvl " + ep.level}>{ep.level}</span> {ep.title}</h1>
      <button className="chip" onClick={() => update((s) => ({ spSet: { ...(s.spSet || {}), big: !big } }))} title="Крупный шрифт для проектора">Aa</button>
    </div>
    <Banner img={epImg(ep.id)} kicker="Для учителя" title={ep.title} sub={ep.ru} />
    <p className="lead">Урок вокруг записи: {tp.pre.length} вопроса для разогрева, {tp.post.length} для обсуждения, {tp.lang.length} фразы в фокусе, {tp.task.length + tp.role.length} задания.</p>
    <div className="filter tabs2">{ETABS.map(([k, n]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{n}</button>)}</div>
    {tab === "pre" && <Carousel key="pre" items={tp.pre} label="Вопрос"
      hint="Перед первым прослушиванием: 2–3 минуты в парах, затем 2–3 ответа на весь класс. Запишите на доске предположения — после прослушивания проверьте их." />}
    {tab === "post" && <Carousel key="post" items={tp.post} label="Вопрос"
      hint="После эпизода: ученик отвечает 60–90 секунд и ссылается на то, что сказал говорящий (According to…, She argued that…). Класс задаёт один уточняющий вопрос." />}
    {tab === "lang" && <LangFocus ep={ep} />}
    {tab === "task" && <div>
      <ol className="tasks">{tp.task.map((t, i) => <li key={i} className="card">{t}</li>)}</ol>
      {tp.role.length > 0 && <><h2 className="h2">Ролевая игра</h2><Roles roles={tp.role} /></>}
    </div>}
  </div>;
}

// Teacher pack for a business drill set (kind + level): live class round built from the real drills, warm-up, discussion, tasks, roles.
const FOLLOW = {
  bfunc: "Скажите ту же функцию другими словами — ещё две фразы. Затем кто-то отвечает на неё.",
  bmean: "Как сказать это прямо? А как ещё мягче? В какой ситуации эта фраза уместна?",
  bact: "Перескажите сообщение коллеге своими словами (She said that…). Что сделать, кому и к какому сроку?",
  breply: "Почему другие ответы не подходят: грамматика, смысл или тон? Придумайте свой ответ и продолжите диалог ещё на две реплики.",
  bdict: "Один ученик пишет фразу на доске, класс исправляет. Затем замените одно слово так, чтобы смысл изменился.",
};
const BTABS = [["live", "Живой раунд"], ["pre", "Разогрев"], ["post", "Обсуждение"], ["task", "Задания"]];
function LiveRound({ items, kind }) {
  const order = useMemo(() => shuffle(items.map((_, i) => i)), [items]);
  const [k, setK] = useState(0), [opts, setOpts] = useState(false), [ans, setAns] = useState(false);
  useEffect(() => () => audio.stop(), []);
  const d = items[order[k]];
  const shown = useMemo(() => (d && d.o ? shuffle(d.o) : null), [d]);
  const play = (slow) => { audio.load(`audio/${d.id}.mp3`); audio.seek(0); slow ? audio.range(0, 999, 0.75) : audio.play(); };
  const go = (dir) => { setK((k + dir + items.length) % items.length); setOpts(false); setAns(false); audio.stop(); };
  if (!d) return <p className="muted">Нет заданий.</p>;
  return <div>
    <p className="muted small">Включите запись для всего класса. Ученики отвечают устно или на мини-досках, потом откройте ответ. {kind === "bact" ? "Сначала прочитайте вопрос вслух." : ""}</p>
    <div className="card bigq live">
      <span className="muted small">Задание {k + 1} / {items.length}</span>
      <p className="lq">{kind === "bact" ? d.ru : DRILL_RU[kind][0]}</p>
      <div className="row"><button className="btn primary" onClick={() => play(false)}>▶ Слушать</button><button className="btn" onClick={() => play(true)}>Медленно</button></div>
      {d.o && <button className="btn ghost" onClick={() => setOpts(!opts)}>{opts ? "Скрыть варианты" : "Показать варианты"}</button>}
      {opts && shown && <ol className="lopts">{shown.map((o, i) => <li key={i} className={ans && o === d.a[0] ? "ok" : ""}>{o}</li>)}</ol>}
      <button className="btn ghost" onClick={() => setAns(!ans)}>{ans ? "Скрыть ответ" : "Показать ответ"}</button>
      {ans && <div className="lans"><p className="lsay">«{d.say}»</p>{kind !== "bdict" && <p><b>Ответ:</b> {d.a[0]}</p>}</div>}
    </div>
    <div className="row"><button className="btn" onClick={() => go(-1)}>← Назад</button><button className="btn primary" onClick={() => go(1)}>Дальше →</button></div>
    <p className="tip"><b>После ответа:</b> {FOLLOW[kind]}</p>
  </div>;
}
export function BTeach({ drills, id, go }) {
  const st = useStore();
  const [pk, setPk] = useState(null), [tab, setTab] = useState("live");
  let [kind, lvl] = (id || "bfunc-B1").split("-");
  if (!BUSINESS.includes(kind)) kind = "bfunc";
  const levels = ["A2", "B1", "B2"].filter((l) => drills.some((d) => d.kind === kind && d.level === l));
  if (!levels.includes(lvl)) lvl = levels.includes("B1") ? "B1" : levels[0];
  useEffect(() => { fetch("data/bteach.json").then((r) => r.json()).then(setPk).catch(() => setPk({})); }, []);
  const items = useMemo(() => drills.filter((d) => d.kind === kind && d.level === lvl && d.has), [drills, kind, lvl]);
  const big = st.spSet && st.spSet.big;
  const tp = pk && pk[kind + "-" + lvl];
  const to = (k, l) => { const ls = ["A2", "B1", "B2"].filter((x) => drills.some((d) => d.kind === k && d.level === x)); go("bteach/" + k + "-" + (ls.includes(l) ? l : ls[0])); };
  return <div className={"screen speak teach" + (big ? " bigtext" : "")}>
    <div className="runhead">
      <button className="x" onClick={() => go("drills")} aria-label="Назад">←</button>
      <h1 className="h1" style={{ margin: 0, fontSize: "1.1rem" }}><span className={"lvl " + lvl}>{lvl}</span> {DRILL_RU[kind][0]}</h1>
      <button className="chip" onClick={() => update((s) => ({ spSet: { ...(s.spSet || {}), big: !big } }))} title="Крупный шрифт для проектора">Aa</button>
    </div>
    <Banner img={IMG.business} kicker="Для учителя" title={DRILL_RU[kind][0]} sub={DRILL_RU[kind][1]} />
    <div className="filter">{BUSINESS.map((k) => <button key={k} className={k === kind ? "on" : ""} onClick={() => to(k, lvl)}>{DRILL_RU[k][0]}</button>)}</div>
    <div className="filter">{levels.map((l) => <button key={l} className={l === lvl ? "on" : ""} onClick={() => to(kind, l)}>{l}</button>)}<span className="muted small">{items.length} заданий с аудио</span></div>
    <div className="filter tabs2">{BTABS.map(([k, n]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{n}</button>)}</div>
    {tab === "live" && <LiveRound key={kind + lvl} items={items} kind={kind} />}
    {tab !== "live" && !tp && <p className="muted">{pk ? "Материалы не найдены." : "Загрузка…"}</p>}
    {tab === "pre" && tp && <Carousel key={"pre" + kind + lvl} items={tp.pre} label="Вопрос" hint="Перед тренажёром: 2–3 минуты в парах, затем несколько ответов на весь класс." />}
    {tab === "post" && tp && <Carousel key={"post" + kind + lvl} items={tp.post} label="Вопрос" hint="После раунда: обсудите, что было трудно услышать и почему. Ученик отвечает 30–60 секунд с примером." />}
    {tab === "task" && tp && <div>
      <ol className="tasks">{tp.task.map((t, i) => <li key={i} className="card">{t}</li>)}</ol>
      {tp.role.length > 0 && <><h2 className="h2">Ролевая игра</h2><Roles key={kind + lvl} roles={tp.role} /></>}
    </div>}
  </div>;
}
