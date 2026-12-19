// Speaking: teacher-led. No audio, no microphone. The screen shows the task; the teacher models, the class speaks,
// the teacher reveals the acceptable forms and marks the answer.
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore, update, markDay, shuffle, getState } from "./lib";
import { IMG, Banner } from "./ui";
import { spImg } from "./spimg";

export const KIND_RU = {
  echo: ["Повтори", "учитель — класс повторяет"], chain: ["Наращивание", "длинная фраза с конца"], say: ["Скажи по-английски", "с русского"],
  reply: ["Ответь", "реплика → ответ"], up: ["Скажи лучше", "естественнее, вежливее…"], tf: ["Трансформация", "грамматика на скорости"],
  pick: ["Выбери тон", "что уместно сказать"], blitz: ["Блиц", "10 секунд на ответ"], talk: ["Монолог", "говорим на время"],
  role: ["Ролевая игра", "диалог в парах"],
};
const UP_RU = { natural: "Скажите естественнее", polite: "Скажите вежливее", casual: "Скажите разговорнее", formal: "Скажите официальнее",
  diplomatic: "Скажите дипломатичнее", soft: "Смягчите", confident: "Скажите увереннее", professional: "Скажите профессиональнее",
  phrasal: "Используйте фразовый глагол", idiomatic: "Скажите идиомой", plain: "Скажите простым английским", structured: "Скажите структурно",
  decisive: "Скажите решительно", persuasive: "Скажите убедительнее", specific: "Похвалите конкретно", constructive: "Скажите конструктивно",
  debate: "Скажите как в дебатах", concise: "Скажите коротко", certain: "Скажите уверенно", enthusiastic: "Скажите с энтузиазмом",
  responsible: "Возьмите ответственность", direct: "Скажите прямее", clear: "Скажите чётко", motivating: "Скажите мотивирующе",
  calm: "Скажите спокойно", precise: "Скажите точнее" };
const TF_RU = { question: "Сделайте вопрос", negative: "Сделайте отрицание", past: "В прошедшее время", future: "В будущее время", polite: "Вежливее",
  indirect: "Косвенный вопрос", passive: "Пассивный залог", "how about": "Начните с How about…", "why don't we": "Начните с Why don't we…",
  offer: "Предложите помощь", conditional: "Условное предложение", "third conditional": "Третий тип условных", wish: "Начните с I wish…",
  "if I were you": "Начните с If I were you…", soften: "Смягчите", clarify: "Уточните вопрос", signpost: "Связка для перехода",
  alternative: "Добавьте альтернативу", "pros and cons": "Плюсы и минусы", idiom: "Скажите идиомой", phrasal: "Фразовым глаголом",
  casual: "Разговорно", "present perfect continuous": "Present Perfect Continuous", "past continuous": "Past Continuous",
  exclamation: "Восклицание", describe: "Опишите слово", "would be better": "Начните с It would be even better if…", "question tag": "Добавьте хвостик-вопрос",
  keep: "Используйте keep …ing", "past simple": "В Past Simple", "I-statement": "Скажите о своих чувствах (I feel…)",
  "past deduction": "Вывод о прошлом: must have / can't have", "present perfect": "Present Perfect", imperative: "Инструкция: Make sure / Don't forget",
  noun: "Через существительное: There was a…", fancy: "Начните с Do you fancy…", must: "Скажите, что это обязательно",
  "used to": "Используйте used to", "not as … as": "Используйте not as … as", concession: "Признайте и возразите в одном предложении",
  "should have": "Используйте should have", hook: "Сделайте зацепку для питча", check: "Уточните у клиента", "polite request": "Вежливая просьба" };
const firstLetters = (s) => s.split(" ").map((w) => w.replace(/^([^A-Za-z]*[A-Za-z])([A-Za-z']*)/, (_, a, b) => a + "·".repeat(Math.min(b.length, 6)))).join(" ");
const spSet = () => getState().spSet || {};
const setSp = (k, v) => update((s) => ({ spSet: { ...(s.spSet || {}), [k]: v } }));

/* ---------- pieces ---------- */
function Forms({ forms, title = "Как можно сказать" }) {
  return <div className="forms"><h4>{title}</h4>{forms.map((f, i) => <div key={i} className={"form" + (i === 0 ? " main" : "")}><span>{f}</span></div>)}</div>;
}
function Hints({ form }) {
  const [h, setH] = useState(false);
  return <div className="hints">{h ? <p className="hintline">{firstLetters(form)}</p> : <button className="chip" onClick={() => setH(true)}>💡 Подсказка: первые буквы</button>}</div>;
}
// teacher marks the answer
function Mark({ onDone, value }) {
  if (value) return <div className={"verdict " + (value === "ok" ? "good" : value === "close" ? "mid" : "bad")}><b>{value === "ok" ? "✓ Верно" : value === "close" ? "≈ Почти" : "✗ Повторим потом"}</b></div>;
  return <div className="marks">
    <button className="mk ok" onClick={() => onDone("ok")}>✓ Верно</button>
    <button className="mk close" onClick={() => onDone("close")}>≈ Почти</button>
    <button className="mk no" onClick={() => onDone("no")}>✗ Ещё нет</button>
  </div>;
}
function Reveal({ label = "Показать ответ", children, onShow }) {
  const [on, setOn] = useState(false);
  return on ? children : <button className="bigbtn" onClick={() => { setOn(true); onShow && onShow(); }}>{label}</button>;
}
function Timer({ secs, onEnd, autostart, label = "Старт" }) {
  const [left, setLeft] = useState(autostart ? secs : null);
  useEffect(() => {
    if (left === null || left <= 0) { if (left === 0) onEnd && onEnd(); return; }
    const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t);
  }, [left]);
  if (left === null) return <button className="bigbtn" onClick={() => setLeft(secs)}>⏱ {label} — {secs} с</button>;
  return <div className={"timer" + (left === 0 ? " over" : "")}><i style={{ width: (left / secs) * 100 + "%" }} /><span>{left ? `${left} с` : "Время!"}</span></div>;
}

/* ---------- steps ---------- */
function StepEcho({ s, done, v }) {
  const [hide, setHide] = useState(false);
  return <>
    <p className="task">Учитель произносит — класс повторяет с той же интонацией. Потом — по одному, по памяти.</p>
    <div className="phrase">{hide ? <button className="link" onClick={() => setHide(false)}>показать текст</button> : <p className="en">{s.en}</p>}<p className="ru">{s.ru}</p></div>
    {!hide && !v && <button className="chip" onClick={() => setHide(true)}>🙈 Скрыть текст — повторить по памяти</button>}
    {s.note && <p className="note">{s.note}</p>}
    <Mark value={v} onDone={done} />
  </>;
}
function StepChain({ s, done, v }) {
  const [k, setK] = useState(0);
  const last = k === s.steps.length - 1;
  return <>
    <p className="task">Наращиваем с конца: учитель говорит кусочек, класс повторяет, потом фраза становится длиннее</p>
    <div className="ladder">{s.steps.map((x, i) => <div key={i} className={i < k ? "past" : i === k ? "cur" : "next"}>{i <= k ? x : "…"}</div>)}</div>
    <p className="ru">{s.ru}</p>
    {!last ? <button className="bigbtn" onClick={() => setK(k + 1)}>Длиннее ↑ ({k + 1}/{s.steps.length})</button> : <Mark value={v} onDone={done} />}
  </>;
}
function StepForms({ s, kind, done, v }) {
  const title = kind === "say" ? "Скажите по-английски" : kind === "up" ? UP_RU[s.mode] || "Скажите лучше" : TF_RU[s.mode] || "Преобразуйте";
  return <>
    <p className="task">{title}</p>
    <div className="phrase">{kind === "say" ? <p className="ru big">{s.q}</p> : <p className={"en" + (kind === "up" ? " strike" : "")}>{s.q}</p>}</div>
    {s.note && <p className="note">{s.note}</p>}
    <Hints form={s.forms[0]} />
    <Reveal><Forms forms={s.forms} title={s.forms.length > 1 ? "Все варианты верны — попробуйте сказать каждый" : "Ответ"} /><Mark value={v} onDone={done} /></Reveal>
  </>;
}
function StepReply({ s, done, v }) {
  return <>
    <p className="task">Учитель (или партнёр) читает реплику — ученик отвечает сразу, без подготовки</p>
    <div className="bubble them"><span>{s.q}</span></div>
    {s.note && <p className="note">{s.note}</p>}
    <Reveal label="Показать готовые ответы"><Forms forms={s.forms} title="Готовые ответы — любой подходит" /><Mark value={v} onDone={done} /></Reveal>
  </>;
}
function StepPick({ s, done, v }) {
  const opts = useMemo(() => shuffle(s.opts), []);
  const [chosen, setChosen] = useState(null), [first, setFirst] = useState(null);
  return <>
    <p className="task">Что уместно сказать? Класс голосует, потом проверяем</p>
    <p className="situation">{s.q}</p>
    <div className="opts">{opts.map((o, i) => <button key={i} disabled={!!chosen && chosen.ok}
      className={"opt" + (!chosen ? "" : o.ok ? " right" : chosen === o ? " wrong" : "")}
      onClick={() => { setChosen(o); if (first === null) setFirst(o.ok); }}>
      <span>{o.t}</span>{chosen && !o.ok && (chosen === o || chosen.ok) && o.why && <em>{o.why}</em>}</button>)}</div>
    {chosen && chosen.ok && <><p className="task">Теперь скажите правильный вариант вслух — с нужной интонацией</p>
      <Mark value={v} onDone={(x) => done(first ? x : x === "ok" ? "close" : x)} /></>}
  </>;
}
function StepBlitz({ s, done, v }) {
  const [over, setOver] = useState(false);
  return <>
    <p className="task">Блиц: учитель задаёт вопрос — 10 секунд на ответ полным предложением</p>
    <div className="bubble them"><span>{s.q}</span></div>
    <Timer secs={10} onEnd={() => setOver(true)} />
    <Reveal label="Показать, как можно начать"><Forms forms={s.forms} title="Как можно начать ответ" /><Mark value={v} onDone={done} /></Reveal>
    {over && !v && <p className="muted small">Время вышло — но договорить можно.</p>}
  </>;
}
function StepTalk({ s, done, v }) {
  const [used, setUsed] = useState({}), [end, setEnd] = useState(false);
  const n = Object.values(used).filter(Boolean).length, need = Math.ceil(s.phrases.length / 2);
  return <>
    <p className="task">Монолог на {s.secs} секунд. Учитель отмечает фразы, когда ученик их использует</p>
    <p className="situation">{s.q}</p>
    <div className="targets">{s.phrases.map((p, i) => <button key={i} className={"chip" + (used[i] ? " on" : "")} onClick={() => setUsed((o) => ({ ...o, [i]: !o[i] }))}>{used[i] ? "✓ " : ""}{p}</button>)}</div>
    <Timer secs={s.secs} onEnd={() => setEnd(true)} label="Начать монолог" />
    {(end || n > 0) && !v && <>
      <p className="muted small">Использовано {n} из {s.phrases.length}. Цель — хотя бы {need}.</p>
      <div className="row2"><button className="btn" onClick={() => done(n >= need ? "ok" : n ? "close" : "no")}>Готово</button></div>
    </>}
  </>;
}
function StepRole({ s, done }) {
  const [ti, setTi] = useState(0), [marks, setMarks] = useState([]);
  const shown = s.turns.slice(0, ti + 1);
  const t = s.turns[ti];
  const advance = () => setTi((x) => x + 1);
  useEffect(() => { if (t && t.a) { const id = setTimeout(advance, 0); return () => clearTimeout(id); } }, [ti]);
  const fin = ti >= s.turns.length;
  const box = useRef(null);
  useEffect(() => { box.current && box.current.lastElementChild && box.current.lastElementChild.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [ti]);
  return <>
    <p className="task">Ролевая игра «{s.ru}». Работайте в парах: один читает реплики A, второй отвечает как B. Потом поменяйтесь ролями.</p>
    <div className="dialog" ref={box}>
      {shown.map((x, i) => x.a
        ? <div key={i} className="bubble them"><b>A</b><span>{x.a}</span></div>
        : i < ti
          ? <div key={i} className="bubble me"><span>{x.b[0]}</span>{x.b.length > 1 && <small>или: {x.b.slice(1).join(" / ")}</small>}</div>
          : <div key={i} className="myturn"><p className="hint">B: {x.hint}</p><Hints form={x.b[0]} />
            <Reveal label="Показать ответ"><Forms forms={x.b} title="Как может ответить B" />
              <Mark onDone={(m) => { setMarks([...marks, m]); advance(); }} /></Reveal></div>)}
    </div>
    {fin && <div className="row2">
      <button className="btn ghost" onClick={() => { setTi(0); setMarks([]); }}>Ещё раз (поменяйтесь ролями)</button>
      <button className="btn" onClick={() => { const ok = marks.filter((m) => m === "ok").length; done(ok === marks.length ? "ok" : ok >= marks.length / 2 ? "close" : "no"); }}>Готово</button>
    </div>}
  </>;
}
function Step({ s, onResult, v }) {
  const p = { s, done: onResult, v };
  switch (s.k) {
    case "echo": return <StepEcho {...p} />;
    case "chain": return <StepChain {...p} />;
    case "say": case "up": case "tf": return <StepForms {...p} kind={s.k} />;
    case "reply": return <StepReply {...p} />;
    case "pick": return <StepPick {...p} />;
    case "blitz": return <StepBlitz {...p} />;
    case "talk": return <StepTalk {...p} />;
    case "role": return <StepRole {...p} />;
    default: return null;
  }
}

/* ---------- unit runner ---------- */
const PTS = { ok: 1, close: 0.5, no: 0 };
export function SpeakRun({ sp, uid, go }) {
  const st = useStore();
  const hardMode = uid === "hard";
  const unit = useMemo(() => {
    if (!hardMode) return sp.units.find((u) => u.id === uid);
    const keys = shuffle(Object.keys(st.spHard || {})).slice(0, 12);
    const steps = keys.map((k) => { const [u, i] = k.split(":"); const un = sp.units.find((x) => x.id === u); return un && un.steps[+i] && { ...un.steps[+i], _key: k }; }).filter(Boolean);
    return { id: "hard", title: "Трудные фразы", ru: "Повторяем то, что не получилось", level: "B1", bank: [], steps };
  }, [uid]);
  const [i, setI] = useState(hardMode ? 0 : -1), [res, setRes] = useState([]), [cur, setCur] = useState(null), [book, setBook] = useState(false), [dlg, setDlg] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); setCur(null); }, [i]);
  if (!unit) return <div className="screen"><p>Урок не найден.</p></div>;
  const n = unit.steps.length;
  const keyOf = (j) => unit.steps[j]._key || `${unit.id}:${j}`;
  const next = (vv) => {
    const v = vv || cur || "no"; const r = [...res, v]; setRes(r);
    update((s) => { const h = { ...(s.spHard || {}) }; const k = keyOf(i); if (v === "ok") delete h[k]; else if (unit.steps[i].k !== "talk") h[k] = 1; return { spHard: h }; });
    if (i + 1 >= n) {
      const pct = r.reduce((a, x) => a + PTS[x], 0) / n;
      if (!hardMode) update((s) => { const old = (s.sp || {})[unit.id]; return { sp: { ...(s.sp || {}), [unit.id]: { pct: Math.max(pct, old ? old.pct : 0), last: pct, at: Date.now() } } }; });
      markDay();
    }
    setI(i + 1);
  };
  const s = unit.steps[i];
  const auto = s && (s.k === "talk" || s.k === "role");
  return <div className={"screen speak" + (st.spSet && st.spSet.big ? " bigtext" : "")}>
    <div className="runhead">
      <button className="x" onClick={() => go("speak")} aria-label="Закрыть">✕</button>
      <div className="bar"><i style={{ width: (Math.max(0, i) / n) * 100 + "%" }} /></div>
      <button className="chip" onClick={() => setSp("big", !(st.spSet && st.spSet.big))} title="Крупный шрифт для проектора">Aa</button>
      {unit.dialogue && <button className="chip" onClick={() => { setDlg(!dlg); setBook(false); }} title="Пример диалога">💬</button>}
      {unit.bank.length > 0 && <button className="chip" onClick={() => { setBook(!book); setDlg(false); }} title="Фразы урока">📖</button>}
      {unit.teach && <button className="chip" onClick={() => go("teach/" + unit.id)} title="Материалы для учителя: вопросы, ролевые карточки, игры">🎓</button>}
    </div>
    {dlg && <Dialogue d={unit.dialogue} onClose={() => setDlg(false)} />}
    {book && <Bank unit={unit} onClose={() => setBook(false)} />}
    {i === -1 && <div className="intro">
      {!hardMode && <div className="epphoto introphoto"><img src={spImg(unit.id)} alt="" /></div>}
      <span className={"lvl " + unit.level}>{unit.level}</span>
      <h1 className="h1">{unit.title}</h1><p className="lead">{unit.ru}</p>
      <p>{unit.intro}</p>
      <Dialogue d={unit.dialogue} />
      <Bank unit={unit} />
      <p className="muted small">Порядок: прочитайте диалог по ролям → проговорите фразы урока хором → задания.</p>
      {unit.teach && <button className="dcard teachcta" onClick={() => go("teach/" + unit.id)}><b>🎓 Для учителя: живая практика</b><span>{unit.teach.q.length} вопросов · {unit.teach.sit.length} ситуаций · {unit.teach.role.length} ролевые карточки · 6 игр с фразами урока</span></button>}
      <button className="cta" onClick={() => setI(0)}><b>Начать · {n} заданий</b><span>{[...new Set(unit.steps.map((x) => KIND_RU[x.k][0]))].join(" · ")}</span></button>
    </div>}
    {s && <div className="stepcard" key={i}>
      <div className="kind"><b>{KIND_RU[s.k][0]}</b><span>{i + 1} / {n}</span></div>
      <Step s={s} v={auto ? null : cur} onResult={(v) => (auto ? next(v) : setCur(v))} />
      {cur && !auto && <button className="cta next" onClick={() => next()}><b>Дальше</b></button>}
      {!cur && <button className="link skip" onClick={() => next("no")}>пропустить задание</button>}
    </div>}
    {i >= n && <Done unit={unit} res={res} go={go} sp={sp} hardMode={hardMode} />}
  </div>;
}

// example dialogue: key phrases highlighted; "gaps" mode hides them for recall (tap a gap to reveal it)
// example dialogue: key phrases highlighted. Modes: text · with translation · gaps (recall phrases) · from Russian (say it in English)
const DMODES = [["text", "Текст"], ["tr", "Перевод"], ["gaps", "Скрыть фразы"], ["ru", "С русского"]];
const DHINT = { text: "Прочитайте по ролям, затем «Скрыть фразы» и восстановите их, а в конце разыграйте сцену своими словами.",
  tr: "Перевод — под каждой репликой. Сначала понять, потом читать по ролям.",
  gaps: "Восстановите фразы по памяти, нажмите на пропуск, чтобы проверить.",
  ru: "Видна только русская версия: скажите реплику по-английски, затем нажмите на неё, чтобы проверить." };
function Dialogue({ d, onClose }) {
  const [mode, setMode] = useState("text"), [open, setOpen] = useState({});
  useEffect(() => setOpen({}), [mode]);
  if (!d) return null;
  const who = [...new Set(d.lines.filter((l) => l.who).map((l) => l.who))];
  let k = 0;
  const render = (t) => t.split(/(\[\[.*?\]\])/).map((part, i) => {
    const m = part.match(/^\[\[(.*)\]\]$/);
    if (!m) return part;
    const id = "g" + k++;
    if (mode === "gaps" && !open[id]) return <button key={i} className="gap" onClick={() => setOpen((o) => ({ ...o, [id]: true }))}>{"_".repeat(Math.min(14, Math.max(5, m[1].length / 2)))}</button>;
    return <mark key={i}>{m[1]}</mark>;
  });
  return <div className="dlg">
    <div className="bankhead"><h3>💬 {d.title}</h3>{onClose && <button className="x" onClick={onClose}>✕</button>}</div>
    <p className="muted small">{d.ru}</p>
    <div className="filter dlgmodes">{DMODES.map(([v, l]) => <button key={v} className={mode === v ? "on" : ""} onClick={() => setMode(v)}>{l}</button>)}</div>
    <div className="dlglines">{d.lines.map((l, i) => {
      if (l.note) return <p key={i} className="dnote">{mode === "ru" || mode === "tr" ? l.ru : l.note}</p>;
      const showEn = mode !== "ru" || open["l" + i];
      return <div key={i} className={"dline s" + (who.indexOf(l.who) % 3)}><b>{l.who}</b>
        {mode === "ru" && !open["l" + i]
          ? <button className="ruline" onClick={() => setOpen((o) => ({ ...o, ["l" + i]: true }))}>{l.ru}</button>
          : <span>{showEn && render(l.t)}{(mode === "tr" || mode === "ru") && l.ru && <small className="tr">{l.ru}</small>}</span>}
      </div>;
    })}</div>
    <p className="muted small">{DHINT[mode]}</p>
  </div>;
}

function Bank({ unit, onClose }) {
  return <div className="bank">
    <div className="bankhead"><h3>Фразы урока</h3>{onClose && <button className="x" onClick={onClose}>✕</button>}</div>
    {unit.bank.map((b, i) => <div key={i} className="bgroup"><h4>{b.name}</h4>
      <div className="bforms">{b.forms.map((f, j) => <span key={j} className="bform">{f}{b.notes[j] && <em>{b.notes[j]}</em>}</span>)}</div></div>)}
  </div>;
}

function Done({ unit, res, go, sp, hardMode }) {
  const n = res.length, pct = res.reduce((a, x) => a + PTS[x], 0) / Math.max(1, n);
  const stars = pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : 1;
  const nextU = !hardMode && sp.units[sp.units.findIndex((u) => u.id === unit.id) + 1];
  const missed = unit.steps.map((s, j) => ({ s, v: res[j] })).filter((x) => x.v !== "ok" && x.s.k !== "talk" && x.s.k !== "role");
  const sample = (s) => s.en || (s.forms && s.forms[0]) || (s.opts && s.opts.find((o) => o.ok).t) || s.q;
  return <div className="done">
    <div className="stars">{[1, 2, 3].map((k) => <span key={k} className={k <= stars ? "on" : ""}>★</span>)}</div>
    <h1 className="h1">{pct >= 0.9 ? "Блестяще!" : pct >= 0.7 ? "Хорошая работа!" : "Урок пройден"}</h1>
    <p className="lead">{Math.round(pct * 100)}% · {res.filter((x) => x === "ok").length} из {n} заданий — верно</p>
    {missed.length > 0 && <div className="forms"><h4>Повторить в начале следующего занятия (уже в «Трудных фразах»)</h4>
      {missed.map((x, j) => <div key={j} className="form"><span>{sample(x.s)}</span></div>)}</div>}
    <div className="row2">
      <button className="btn ghost" onClick={() => go("speak")}>К урокам</button>
      {unit.teach && <button className="btn ghost" onClick={() => go("teach/" + unit.id)}>🎓 Живая практика</button>}
      {nextU ? <button className="btn" onClick={() => go("speak/" + nextU.id)}>Следующий: {nextU.title}</button> : <button className="btn" onClick={() => go("speak")}>Готово</button>}
    </div>
  </div>;
}

/* ---------- hub & phrasebook ---------- */
export function SpeakHub({ sp, go }) {
  const st = useStore();
  const prog = st.sp || {}; const hard = Object.keys(st.spHard || {}).length;
  const nextU = sp.units.find((u) => !prog[u.id]);
  const groups = ["A2", "B1", "B2", "C1", "C2"].map((l) => ({ l, us: sp.units.filter((u) => u.level === l) })).filter((g) => g.us.length);
  const STAGE = { A2: ["Первые фразы", "короткие ответы, просьбы, small talk"], B1: ["Живой разговор", "мнения, истории, совещания, реакции"], B2: ["Деловая речь", "переговоры, дипломатия, презентации"], C1: ["Убедительная речь", "аргументы, тактичное несогласие, трудные вопросы"], C2: ["Мастерство", "нюансы, ирония, медиация, речь без подготовки"] };
  return <div className="screen speak">
    <Banner img={IMG.speak} tall kicker="С учителем" title="Говорим" />
    <p className="lead">{sp.units.length} уроков говорения для занятия с учителем: от первых фраз до дебатов и медиации. 10 видов упражнений — повторение, наращивание, перевод, быстрые ответы, «скажи лучше», выбор тона, блиц, монологи на время и ролевые игры.</p>
    {nextU && <button className="cta" onClick={() => go("speak/" + nextU.id)}><span>{Object.keys(prog).length ? "Продолжить" : "Начать"}</span><b>{nextU.title}</b><i>{nextU.ru}</i></button>}
    <div className="sprow">
      <button className="dcard" disabled={!hard} onClick={() => go("speak/hard")}><b>Трудные фразы</b><span>{hard ? `${hard} на повтор` : "пока пусто"}</span></button>
      <button className="dcard" onClick={() => go("phrasebook")}><b>Разговорник</b><span>все фразы уроков</span></button>
      <button className="dcard" onClick={() => go("teach/mix")}><b>🎓 Банк вопросов</b><span>{sp.units.reduce((a, u) => a + (u.teach ? u.teach.q.length : 0), 0)} вопросов для разминки</span></button>
    </div>
    {groups.map((g) => <div key={g.l} className="stage">
      <div className="stagehead"><span className={"lvl " + g.l}>{g.l}</span><div><h2>{STAGE[g.l][0]}</h2><p>{STAGE[g.l][1]}</p></div>
        <em>{g.us.filter((u) => prog[u.id]).length}/{g.us.length}</em></div>
      <div className="ulist">{g.us.map((u) => { const p = prog[u.id]; const stars = p ? (p.pct >= 0.9 ? 3 : p.pct >= 0.7 ? 2 : 1) : 0;
        return <button key={u.id} className={"ucard" + (p ? " done" : "")} onClick={() => go("speak/" + u.id)}>
          <span className="uthumb"><img src={spImg(u.id)} alt="" loading="lazy" decoding="async" /><span className="unum">{u.n + 1}</span></span><div><b>{u.title}</b><span>{u.ru}</span></div>
          <em>{p ? "★".repeat(stars) + "☆".repeat(3 - stars) : `${u.steps.length} заданий`}</em></button>; })}</div>
    </div>)}
  </div>;
}
export function Phrasebook({ sp, go }) {
  const [q, setQ] = useState("");
  const qq = q.trim().toLowerCase();
  return <div className="screen speak">
    <div className="runhead"><button className="x" onClick={() => go("speak")}>←</button><h1 className="h1" style={{ margin: 0 }}>Разговорник</h1></div>
    <input className="search" placeholder="Поиск: «извините», «agree», «встреча»…" value={q} onChange={(e) => setQ(e.target.value)} />
    {sp.units.map((u) => {
      const bank = u.bank.map((b) => ({ ...b, idx: b.forms.map((_, j) => j).filter((j) => !qq || b.name.toLowerCase().includes(qq) || b.forms[j].toLowerCase().includes(qq) || u.ru.toLowerCase().includes(qq)) })).filter((b) => b.idx.length);
      if (!bank.length) return null;
      return <div key={u.id} className="bank"><div className="bankhead"><h3><span className={"lvl " + u.level}>{u.level}</span> {u.ru}</h3><button className="link" onClick={() => go("speak/" + u.id)}>урок →</button></div>
        {bank.map((b, i) => <div key={i} className="bgroup"><h4>{b.name}</h4><div className="bforms">{b.idx.map((j) =>
          <span key={j} className="bform">{b.forms[j]}{b.notes[j] && <em>{b.notes[j]}</em>}</span>)}</div></div>)}
      </div>;
    })}
  </div>;
}
