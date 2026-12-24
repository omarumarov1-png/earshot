import { useEffect, useMemo, useState } from "react";
import { IMG } from "./ui";
import { epImg } from "./spimg";
import { audio, useAudio, update, getState, markDay, tallyQ, checkAnswer, diffWords, gapIndexes, shuffle, say, deckAdd, arHas } from "./lib";
import { Tiles, arProps } from "./Tiles";
import { Player, LineBtn } from "./Player";
import { FORMAT_RU } from "./meta";
import { LANGS, COMMON_TIPS, langOf } from "./langs";

// Metacognitive cycle (Vandergrift & Goh): predict → listen for gist → listen for detail → decode (dictation,
// line by line) → listen and read → final listen WITHOUT text → reflect on what made it hard.
const STEPS = [["prep", "Прогноз"], ["gist", "Смысл"], ["detail", "Детали"], ["dict", "Диктант"], ["parse", "Разбор"], ["script", "Текст"], ["final", "Финал"]];
const SELF = [[25, "Почти ничего"], [50, "Половину"], [75, "Большую часть"], [100, "Всё"]];

export function SelfRate({ value, onPick, label }) {
  return <div className="card selfrate"><p className="qtext">{label}</p><div className="opts four">{SELF.map(([v, n]) =>
    <button key={v} className={"opt " + (value === v ? "sel" : "")} onClick={() => onPick(v)}><b>{v}%</b><span>{n}</span></button>)}</div></div>;
}

export default function Episode({ ep, next, go, all, relisten }) {
  const [step, setStep] = useState(relisten ? "final" : "prep");
  const [res, setRes] = useState({ gist: null, detail: null, dict: [], self1: null, self2: null, parse: null });
  const src = `audio/${ep.id}.mp3`;
  const home = "";
  useEffect(() => { if (getState().lang !== langOf(ep)) update(() => ({ lang: langOf(ep) })); }, [ep.id]);   // opened from a link: the route list follows
  useEffect(() => { audio.load(src); return () => audio.stop(); }, [src]);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  const idx = STEPS.findIndex((s) => s[0] === step);
  const advance = () => setStep(idx < STEPS.length - 1 ? STEPS[idx + 1][0] : "done");

  return (
    <div className="screen ep">
      <header className="ephead">
        <button className="iconbtn" onClick={() => go(home)} aria-label="Назад">←</button>
        <div className="eptitle"><span className={"lvl " + ep.level}>{ep.level}</span><b>{ep.title}</b><i>{FORMAT_RU[ep.format]} · {ep.ru}</i></div>
        {ep.teach && <button className="chip teachchip" onClick={() => { audio.stop(); go("eteach/" + ep.id); }} title="Материалы для учителя">🎓</button>}
      </header>
      {step !== "done" && !relisten && <ol className="steps">{STEPS.map(([k, n], i) => <li key={k} className={i < idx ? "past" : i === idx ? "now" : ""}><span>{i < idx ? "✓" : i + 1}</span><em>{n}</em></li>)}</ol>}
      {!ep.audio && <p className="warn">Аудио для этого эпизода ещё готовится.</p>}
      {step === "prep" && <Prep ep={ep} all={all} onGo={(pred) => { setRes((r) => ({ ...r, pred })); advance(); }} />}
      {step === "gist" && <Gist ep={ep} src={src} pred={res.pred} onDone={(ok, self1) => { setRes((r) => ({ ...r, gist: ok, self1 })); advance(); }} />}
      {step === "detail" && <Detail ep={ep} src={src} onDone={(sc) => { setRes((r) => ({ ...r, detail: sc })); advance(); }} />}
      {step === "dict" && <Dict ep={ep} src={src} onDone={(arr) => { setRes((r) => ({ ...r, dict: arr })); advance(); }} />}
      {step === "parse" && <Parse ep={ep} src={src} onDone={(p) => { setRes((r) => ({ ...r, parse: p })); advance(); }} />}
      {step === "script" && <Script ep={ep} src={src} onDone={advance} />}
      {step === "final" && <Final ep={ep} src={src} relisten={relisten} first={getState().selfr[ep.id]?.first ?? res.self1}
        onDone={(self2) => { setRes((r) => ({ ...r, self2 })); if (relisten) { update((s) => ({ relisten: { ...s.relisten, [ep.id]: (s.relisten[ep.id] || 0) + 1 } })); markDay(); go(home); } else advance(); }} />}
      {step === "done" && <Done ep={ep} res={res} next={next} go={go} />}
    </div>
  );
}

function epText(ep) { return " " + ep.lines.map((l) => l.t).join(" ").toLowerCase().replace(/[^a-z0-9' -]/g, " ") + " "; }
function heardIn(ep, w) { if (ep.lang === "ar") return ep.lines.some((l) => arHas(l.t, w)); if (ep.lang === "it") { const f = (x) => " " + (x.toLowerCase().match(/[a-zà-ÿ0-9]+/g) || []).join(" ") + " "; return f(ep.lines.map((l) => l.t).join(" ")).includes(f(w)); } const t = epText(ep), x = w.toLowerCase(); return t.includes(" " + x + " ") || t.includes(" " + x.split(" ")[0]); }
// word spotting: the episode's key words + key words of other episodes that do NOT occur here
function spotWords(ep, all) {
  const own = ep.vocab.map((v) => v.w).filter((w) => heardIn(ep, w)).slice(0, 4);
  const pool = shuffle((all || []).filter((e) => e.id !== ep.id && e.level === ep.level && e.lang === ep.lang).flatMap((e) => e.vocab.map((v) => v.w)), ep.n / 97);
  const other = [...new Set(pool)].filter((w) => !heardIn(ep, w) && !own.includes(w)).slice(0, Math.max(3, own.length));
  return shuffle([...own, ...other], ep.n / 31);
}

function Prep({ ep, all, onGo }) {
  const words = useMemo(() => spotWords(ep, all), [ep.id]);
  const [pred, setPred] = useState([]);
  const tog = (w) => setPred(pred.includes(w) ? pred.filter((x) => x !== w) : [...pred, w]);
  return (
    <section className="card">
      <div className="epphoto"><img src={epImg(ep.id)} alt="" onError={(x) => { x.currentTarget.src = IMG[ep.format] || IMG.dialogue; }} /></div>
      <p className="setting">{ep.setting}</p>
      <p className="who">{[...new Set(ep.lines.map((l) => l.who))].length === 1 ? "Говорит 1 человек" : `Говорят: ${[...new Set(ep.lines.map((l) => l.who))].join(", ")}`}{ep.lang !== "it" && <> · акцент: {ep.accents.join(", ")}</>}</p>
      {ep.vocab.length > 0 && <>
        <h3>Ключевые слова</h3>
        <ul className="vocab">{ep.vocab.map((v) => <li key={v.w}><button className="say" onClick={() => say(v.w, LANGS[langOf(ep)].say)} aria-label={"Произнести " + v.w}>🔊</button><b {...arProps(ep)}>{v.w}</b><span>{v.r}</span></li>)}</ul>
      </>}
      {words.length > 2 && <>
        <h3>Прогноз</h3>
        <p className="muted">Как вы думаете, какие из этих слов прозвучат? Отметьте — после прослушивания проверим.</p>
        <div {...arProps(ep, "chips")}>{words.map((w) => <button key={w} className={"chip " + (pred.includes(w) ? "on" : "")} onClick={() => tog(w)}>{w}</button>)}</div>
      </>}
      <p className="tip">Прогноз включает «ожидание» — так мозг легче узнаёт слова в потоке речи. В первый раз слушаем только ради общего смысла.</p>
      <button className="btn primary" onClick={() => onGo({ words, pred })}>Начать слушать</button>
    </section>
  );
}

function Options({ q, pick, setPick, shown, order }) {
  return (
    <div className="opts">{order.map((i) => {
      const cls = shown ? (i === q.a ? "right" : i === pick ? "wrong" : "") : i === pick ? "sel" : "";
      return <button key={i} className={"opt " + cls} disabled={shown} onClick={() => setPick(i)}>{q.o[i]}</button>;
    })}</div>
  );
}

function Gist({ ep, src, pred, onDone }) {
  const q = ep.q.find((x) => x.k === "gist");
  const order = useMemo(() => shuffle(q.o.map((_, i) => i)), [q]);
  const [pick, setPick] = useState(null), [shown, setShown] = useState(false), [self, setSelf] = useState(null), [heard, setHeard] = useState([]);
  const ok = pick === q.a;
  const words = pred?.words || [];
  const tog = (w) => !shown && setHeard(heard.includes(w) ? heard.filter((x) => x !== w) : [...heard, w]);
  const spotOk = words.filter((w) => heard.includes(w) === heardIn(ep, w)).length;
  return (
    <section>
      <p className="instr">Прослушайте запись целиком — один раз, не останавливая. Затем ответьте на вопрос.</p>
      <Player src={src} />
      <div className="card q"><p className="qtext">{q.q}</p><Options q={q} pick={pick} setPick={setPick} shown={shown} order={order} />
        {shown && <p className={"fb " + (ok ? "good" : "bad")}>{ok ? "Верно! Вы поняли главное." : "Не совсем. Главное здесь — выделенный вариант. Послушайте ещё раз на следующем шаге."}</p>}
      </div>
      {words.length > 2 && <div className="card q"><p className="qtext">Какие слова вы <b>услышали</b>?</p>
        <div {...arProps(ep, "chips")}>{words.map((w) => {
          const real = heardIn(ep, w), mine = heard.includes(w);
          const cls = shown ? (real ? (mine ? "right" : "miss") : mine ? "wrong" : "") : mine ? "on" : "";
          return <button key={w} className={"chip " + cls} onClick={() => tog(w)}>{w}{shown && real ? " ✓" : ""}{shown && pred.pred.includes(w) ? " ·прогноз" : ""}</button>;
        })}</div>
        {shown && <p className="muted">Узнано верно: {spotOk} из {words.length}. Слова с ✓ действительно звучали.</p>}
      </div>}
      {!shown && <SelfRate value={self} onPick={setSelf} label="Сколько вы поняли с первого раза?" />}
      {!shown ? <button className="btn primary" disabled={pick === null || self === null} onClick={() => {
        setShown(true); tallyQ("gist", ok);
        if (words.length > 2) tallyQ("spot", spotOk / words.length >= 0.8);
        update((s) => ({ selfr: { ...s.selfr, [ep.id]: { ...(s.selfr[ep.id] || {}), first: s.selfr[ep.id]?.first ?? self } } }));
      }}>Проверить</button>
        : <button className="btn primary" onClick={() => onDone(ok, self)}>Дальше: детали</button>}
    </section>
  );
}

function Detail({ ep, src, onDone }) {
  const qs = ep.q.filter((x) => x.k !== "gist");
  const orders = useMemo(() => qs.map((q) => (q.o ? shuffle(q.o.map((_, i) => i)) : null)), [ep.id]);
  const [ans, setAns] = useState({}), [shown, setShown] = useState(false);
  const verdict = (q, i) => {
    const a = ans[i];
    if (q.k === "gap") return checkAnswer(a || "", q.a);
    if (q.k === "tf") return a === q.a ? "ok" : "no";
    return a === q.a ? "ok" : "no";
  };
  const score = shown ? qs.filter((q, i) => verdict(q, i) !== "no").length : 0;
  const check = () => { setShown(true); qs.forEach((q, i) => tallyQ(q.k, verdict(q, i) !== "no")); };
  const tm = ep.audio;
  return (
    <section>
      <p className="instr">Прослушайте ещё раз и ответьте на вопросы. Можно останавливать и перематывать.</p>
      <Player src={src} />
      {qs.map((q, i) => {
        const v = shown ? verdict(q, i) : null;
        return (
          <div key={i} className={"card q " + (v ? (v === "no" ? "is-bad" : "is-good") : "")}>
            <p className="qtext"><span className="qn">{i + 1}</span>{q.k === "tf" ? <>Верно или нет? <em>{q.q}</em></> : q.q}</p>
            {q.k === "gap" && <input className="gapin" value={ans[i] || ""} disabled={shown} placeholder="впишите ответ"
              onChange={(e) => setAns({ ...ans, [i]: e.target.value })} autoCapitalize="off" autoCorrect="off" spellCheck="false" />}
            {q.k === "tf" && <div className="opts two">{[[true, "True — верно"], [false, "False — неверно"]].map(([val, lab]) =>
              <button key={lab} className={"opt " + (shown ? (val === q.a ? "right" : ans[i] === val ? "wrong" : "") : ans[i] === val ? "sel" : "")}
                disabled={shown} onClick={() => setAns({ ...ans, [i]: val })}>{lab}</button>)}</div>}
            {q.k === "mcq" && <Options q={q} pick={ans[i]} setPick={(p) => setAns({ ...ans, [i]: p })} shown={shown} order={orders[i]} />}
            {shown && <div className="evid">
              {q.k === "gap" && v !== "ok" && <p className="fb bad">Ответ: <b>{q.a[0]}</b>{v === "typo" && " (засчитано: опечатка)"}</p>}
              {tm && <LineBtn src={src} a={tm.starts[q.ev] - 0.15} b={tm.ends[q.ev]}>▶ Где ответ</LineBtn>}
              {ep.lines[q.ev].en ? <><p {...arProps(ep, "evline")}>{ep.lines[q.ev].t}</p><p className="tr"><b>{ep.lines[q.ev].who}:</b> {ep.lines[q.ev].en}</p></>
                : <p className="evline"><b>{ep.lines[q.ev].who}:</b> {ep.lines[q.ev].t}</p>}
            </div>}
          </div>
        );
      })}
      {!shown ? <button className="btn primary" onClick={check}>Проверить ответы</button>
        : <div className="sticky"><p className="score">{score} из {qs.length}</p><button className="btn primary" onClick={() => onDone(score / qs.length)}>Дальше: диктант</button></div>}
    </section>
  );
}

function Dict({ ep, src, onDone }) {
  const ar = ep.lang === "ar";
  const [k, setK] = useState(0), [txt, setTxt] = useState(""), [gaps, setGaps] = useState({}), [out, setOut] = useState(null), [scores, setScores] = useState([]);
  const li = ep.dict[k], line = ep.lines[li], tm = ep.audio;
  const words = line.t.split(/\s+/);
  const long = !ar && words.length > 14;
  const gi = useMemo(() => (long ? gapIndexes(line.t, Math.min(6, Math.ceil(words.length / 5))) : []), [li]);
  useEffect(() => { setTxt(""); setGaps({}); setOut(null); if (tm) setTimeout(() => audio.range(tm.starts[li] - 0.1, tm.ends[li]), 300); }, [k]);
  const check = () => {
    let sc;
    if (long) {
      const res = gi.map((i) => checkAnswer(gaps[i] || "", [words[i].replace(/[.,!?;:"—]+$/, "").replace(/^["—]+/, "")]));
      sc = res.filter((r) => r !== "no").length / gi.length;
      setOut({ long: true, res });
    } else {
      const d = diffWords(txt, line.t); sc = d.score; setOut(d);
    }
    grade(sc);
  };
  const grade = (sc) => {
    tallyQ("dict", sc >= 0.8);
    if (sc < 0.85) deckAdd({ t: "line", ep: ep.id, li });
    setScores([...scores, sc]);
  };
  return (
    <section>
      {out && scores[k] < 0.85 && <p className="muted small">Фраза добавлена в «Трудные фразы» — она вернётся для повторения.</p>}
      <p className="instr">{ar ? "Прослушайте фразу и соберите её из слов." : long ? "Прослушайте фрагмент и впишите пропущенные слова." : "Прослушайте фразу и запишите её полностью."} Фраза {k + 1} из {ep.dict.length}.</p>
      <div className="card">
        {tm && <div className="row">
          <LineBtn src={src} a={tm.starts[li] - 0.1} b={tm.ends[li]} className="big">▶ Ещё раз</LineBtn>
          <LineBtn src={src} a={tm.starts[li] - 0.1} b={tm.ends[li]} slow>🐢 Медленно</LineBtn>
        </div>}
        <p className="who small">{line.who}</p>
        {ar ? <Tiles key={li} ep={ep} li={li} onCheck={(sc) => { setOut({ tiles: true }); grade(sc); }} />
          : long ? <p className="gapline">{words.map((w, i) => {
          if (!gi.includes(i)) return <span key={i}>{w} </span>;
          const r = out ? out.res[gi.indexOf(i)] : null;
          return <span key={i}><input className={"gapw " + (r ? (r === "no" ? "bad" : "good") : "")} disabled={!!out} value={gaps[i] || ""}
            style={{ width: Math.max(4, w.length + 1) + "ch" }} onChange={(e) => setGaps({ ...gaps, [i]: e.target.value })}
            autoCapitalize="off" autoCorrect="off" spellCheck="false" />{r === "no" && <em className="fix">{w}</em>} </span>;
        })}</p>
          : <textarea className="dictin" rows="3" value={txt} disabled={!!out} onChange={(e) => setTxt(e.target.value)} placeholder="Пишите, что слышите…"
            autoCapitalize="sentences" autoCorrect="off" spellCheck="false" />}
        {out && !ar && !out.long && <p className="diff">{out.words.map((w, i) => <span key={i} className={"w " + w.s}>{w.w} </span>)}</p>}
        {out && !ar && line.en && <p className="tr">{line.en}</p>}
        {out && !ar && <p className={"fb " + (scores[k] >= 0.8 ? "good" : "bad")}>{Math.round(scores[k] * 100)}% {scores[k] === 1 ? "— идеально!" : scores[k] >= 0.8 ? "— отлично" : "— послушайте ещё раз и сравните"}</p>}
        {out && !out.long && <p className="legend"><span className="w ok">верно</span> <span className="w typo">почти</span> <span className="w missing">пропущено</span></p>}
      </div>
      {!out ? !ar && <button className="btn primary" onClick={check}>Проверить</button>
        : k < ep.dict.length - 1 ? <button className="btn primary" onClick={() => { setOut(null); setK(k + 1); }}>Следующая фраза</button>
          : <button className="btn primary" onClick={() => onDone(scores)}>Дальше: разбор по фразам</button>}
    </section>
  );
}

// Intensive line-by-line decoding: hear a line, say honestly whether you caught it; if not, replay,
// slow it down, and only then look at the text. Lines that needed the text go to the review deck.
function Parse({ ep, src, onDone }) {
  const tm = ep.audio;
  const [k, setK] = useState(0), [st, setSt] = useState("listen"), [res, setRes] = useState([]), [plays, setPlays] = useState(1);
  const n = ep.lines.length;
  const play = (slow) => { if (tm) { audio.load(src); audio.range(tm.starts[k] - 0.1, tm.ends[k], slow ? 0.75 : undefined); setPlays((p) => p + 1); } };
  useEffect(() => { setSt("listen"); setPlays(1); if (tm && k < n) setTimeout(() => { audio.load(src); audio.range(tm.starts[k] - 0.1, tm.ends[k]); }, 250); }, [k]);
  if (!tm) return <section><p className="warn">Для разбора нужно аудио.</p><button className="btn primary" onClick={() => onDone(null)}>Дальше</button></section>;
  const finish = (r) => { const all = [...res, r]; setRes(all); if (k < n - 1) setK(k + 1); else onDone(all.filter((x) => x === "ok").length / all.length); };
  const l = ep.lines[k];
  return (
    <section>
      <p className="instr">Пофразово: прослушайте реплику и честно отметьте, поняли ли вы её <b>без текста</b>. Реплика {k + 1} из {n}.</p>
      <div className="bar"><i style={{ width: (k / n) * 100 + "%" }} /></div>
      <div className="card parse">
        <p className="who small">{l.who}</p>
        <div className="row"><button className="linebtn big" onClick={() => play()}>▶ Ещё раз</button><button className="linebtn" onClick={() => play(true)}>🐢 Медленно</button><span className="muted small">прослушиваний: {plays}</span></div>
        {st === "text" ? <><p {...arProps(ep, "evline big")}>{l.t}</p>{l.en && <p className="tr">{l.en}</p>}</>
          : <p {...arProps(ep, "masked")}>{l.t.split(/\s+/).map((w, i) => <span key={i}>{"•".repeat(Math.min(w.length, 9))} </span>)}</p>}
        {st === "text" && <p className="muted small">Прослушайте ещё раз, глядя в текст, — а потом ещё раз без него.</p>}
      </div>
      {st === "listen" && <div className="row">
        <button className="btn primary" onClick={() => finish(plays > 2 ? "replay" : "ok")}>✓ Понял(а)</button>
        <button className="btn" onClick={() => setSt("text")}>Показать текст</button>
      </div>}
      {st === "text" && <button className="btn primary" onClick={() => { deckAdd({ t: "line", ep: ep.id, li: k }); finish("text"); }}>Дальше</button>}
      {k < n - 1 && n > 8 && <button className="btn ghost" onClick={() => onDone(res.length ? res.filter((x) => x === "ok").length / res.length : null)}>Пропустить остальные реплики</button>}
    </section>
  );
}

// Final listen with the text hidden — the goal is to understand the audio alone, not to read.
function Final({ ep, src, first, relisten, onDone }) {
  const [self, setSelf] = useState(null), [shown, setShown] = useState(false);
  useEffect(() => { audio.load(src); }, [src]);
  return (
    <section>
      <p className="instr">{relisten ? "Переслушивание через несколько дней: слушайте целиком, без текста. Повторное прослушивание знакомого материала — один из самых надёжных способов развить восприятие на слух." : "Финальное прослушивание — без текста, целиком. Теперь, после разбора, вы должны понимать намного больше."}</p>
      <Player src={src} />
      <SelfRate value={self} onPick={(v) => { setSelf(v); setShown(true); }} label="Сколько вы поняли теперь?" />
      {shown && first != null && <div className="card growth"><div><span>Первое прослушивание</span><b>{first}%</b></div><span className="arrow">→</span><div><span>Сейчас</span><b>{self}%</b></div>
        <p className="muted">{self > first ? "Понимание выросло — именно так работает многократное слушание." : "Попробуйте переслушать ещё раз через день-два."}</p></div>}
      <button className="btn primary" disabled={self === null} onClick={() => {
        update((s) => ({ selfr: { ...s.selfr, [ep.id]: { ...(s.selfr[ep.id] || {}), first: s.selfr[ep.id]?.first ?? first, final: self } } }));
        audio.stop(); onDone(self);
      }}>{relisten ? "Готово" : "Завершить эпизод"}</button>
    </section>
  );
}

function Script({ ep, src, onDone }) {
  const a = useAudio(), tm = ep.audio;
  const [hide, setHide] = useState(false), [tr, setTr] = useState(false), [shadow, setShadow] = useState(null);
  const active = a.src === src && tm ? tm.starts.findLastIndex((s, i) => a.t >= s - 0.05 && a.t <= (tm.ends[i] || 1e9) + 0.6) : -1;
  // shadowing: play line i, then wait (line length × 1.3) for the learner to repeat
  useEffect(() => {
    if (shadow === null || !tm) return;
    if (shadow >= ep.lines.length) { setShadow(null); return; }
    const len = tm.ends[shadow] - tm.starts[shadow];
    audio.range(tm.starts[shadow] - 0.1, tm.ends[shadow]);
    const t = setTimeout(() => setShadow((s) => (s === null ? null : s + 1)), (len / (getState().rate || 1) * 2.3 + 0.8) * 1000);
    return () => clearTimeout(t);
  }, [shadow]);
  useEffect(() => () => setShadow(null), []);
  return (
    <section>
      <p className="instr">Слушайте и читайте. Нажмите на строку, чтобы прослушать её. Режим «Повторяйте за диктором» оставляет паузу после каждой фразы.</p>
      <Player src={src} />
      <div className="row tools">
        <button className={"chip " + (hide ? "on" : "")} onClick={() => setHide(!hide)}>{hide ? "Показать текст" : "Скрыть текст"}</button>
        {ep.lines[0].en && <button className={"chip " + (tr ? "on" : "")} onClick={() => setTr(!tr)}>{tr ? "Скрыть перевод" : "Показать перевод"}</button>}
        {tm && <button className={"chip " + (shadow !== null ? "on" : "")} onClick={() => { if (shadow === null) setShadow(Math.max(0, active)); else { setShadow(null); audio.stop(); } }}>
          {shadow !== null ? "■ Остановить" : "🗣 Повторяйте за диктором"}</button>}
      </div>
      <ol className={"script" + (hide ? " hidden" : "")}>{ep.lines.map((l, i) =>
        <li key={i} className={(i === active ? "on " : "") + (shadow === i ? "sh" : "")} onClick={() => { if (tm) { audio.load(src); audio.seek(tm.starts[i] - 0.1); audio.play(); } }}>
          <span className="who">{l.who}</span><span><span {...arProps(ep, "t")}>{l.t}</span>{tr && l.en && <span className="tr">{l.en}</span>}</span></li>)}</ol>
      <button className="btn primary" onClick={() => { audio.stop(); onDone(); }}>Дальше: финал без текста</button>
    </section>
  );
}

export const REFL = [["speed", "Слишком быстро"], ["link", "Слова сливаются"], ["vocab", "Незнакомые слова"], ["accent", "Акцент"],
  ["nums", "Цифры и имена"], ["lost", "Терял(а) нить"], ["none", "Ничего не мешало"]];
export const REFL_TIP = {
  speed: ["Скорость", "Слушайте на 0.9×, затем на 1×, затем на 1.15×: «лестница скорости» приучает к темпу.", "drill/fast"],
  link: ["Связная речь", "Тренажёр «Связная речь» учит узнавать gonna, didja, tur-ni-toff.", "drill/link"],
  vocab: ["Слова", "Перед прослушиванием учите ключевые слова и делайте прогноз.", ""],
  accent: ["Акценты", "Тренажёр «Различение звуков» — одни и те же слова разными голосами.", "drill/pair"],
  nums: ["Цифры", "Смешанная тренировка с цифрами, датами и именами.", "drill/mix"],
  lost: ["Структура", "Во время слушания отмечайте для себя «сигналы»: first, however, so, finally.", ""],
};
function Done({ ep, res, next, go }) {
  const dictAvg = res.dict.length ? res.dict.reduce((a, b) => a + b, 0) / res.dict.length : 0;
  const score = Math.round(((res.gist ? 1 : 0) * 0.15 + (res.detail || 0) * 0.6 + dictAvg * 0.25) * 100);
  const [refl, setRefl] = useState([]), [saved, setSaved] = useState(false);
  useEffect(() => {
    markDay();
    update((s) => { const p = s.eps[ep.id] || {}; return { eps: { ...s.eps, [ep.id]: { best: Math.max(p.best || 0, score), last: score, n: (p.n || 0) + 1, at: Date.now() } }, relisten: { ...s.relisten, [ep.id]: 0 } }; });
  }, []);
  const tog = (k) => setRefl(refl.includes(k) ? refl.filter((x) => x !== k) : k === "none" ? ["none"] : [...refl.filter((x) => x !== "none"), k]);
  const save = () => { setSaved(true); update((s) => { const r = { ...s.refl }; refl.forEach((k) => { r[k] = (r[k] || 0) + 1; }); return { refl: r }; }); };
  const TIP = LANGS[langOf(ep)].tips ? { ...COMMON_TIPS, ...LANGS[ep.lang].tips } : REFL_TIP;
  const tips = refl.filter((k) => TIP[k]);
  return (
    <section className="card done">
      <div className="ring" style={{ "--v": score }}><b>{score}%</b></div>
      <h2>{score >= 85 ? "Отличная работа!" : score >= 60 ? "Хороший результат" : "Стоит повторить"}</h2>
      <ul className="rlist">
        <li><span>Общий смысл</span><b>{res.gist ? "✓" : "✗"}</b></li>
        <li><span>Детали</span><b>{Math.round((res.detail || 0) * 100)}%</b></li>
        <li><span>Диктант</span><b>{Math.round(dictAvg * 100)}%</b></li>
        {res.parse != null && <li><span>Понято без текста (разбор)</span><b>{Math.round(res.parse * 100)}%</b></li>}
        {res.self1 != null && res.self2 != null && <li><span>Понимание: первое → финальное</span><b>{res.self1}% → {res.self2}%</b></li>}
      </ul>
      <div className="refl"><h3>Что мешало понимать?</h3>
        <div className="chips">{REFL.map(([k, n]) => <button key={k} className={"chip " + (refl.includes(k) ? "on" : "")} disabled={saved} onClick={() => tog(k)}>{n}</button>)}</div>
        {!saved ? <button className="btn" disabled={!refl.length} onClick={save}>Сохранить</button>
          : tips.length > 0 && <ul className="tips">{tips.map((k) => <li key={k}><b>{TIP[k][0]}:</b> {TIP[k][1]} {TIP[k][2] && <button className="link" onClick={() => go(TIP[k][2])}>Открыть →</button>}</li>)}</ul>}
      </div>
      <p className="tip">Этот эпизод вернётся для переслушивания через 1, 3 и 7 дней — так закрепляется восприятие.</p>
      {ep.teach && <button className="btn dcard teachcta" onClick={() => go("eteach/" + ep.id)}><b>🎓 Обсудить с учителем</b><span className="muted"> — вопросы, фразы из записи, задания и ролевая игра</span></button>}
      <div className="row">
        {next && <button className="btn primary" onClick={() => go("ep/" + next.id)}>Следующий: {next.title}</button>}
        <button className="btn" onClick={() => go("")}>К маршруту</button>
      </div>
    </section>
  );
}
