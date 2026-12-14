import { useEffect, useMemo, useState } from "react";
import { audio, useAudio, update, getState, markDay, tallyQ, checkAnswer, diffWords, gapIndexes, shuffle, say } from "./lib";
import { Player, LineBtn } from "./Player";
import { FORMAT_RU } from "./meta";

const STEPS = [["prep", "Слова"], ["gist", "Смысл"], ["detail", "Детали"], ["dict", "Диктант"], ["script", "Текст"]];

export default function Episode({ ep, next, go }) {
  const [step, setStep] = useState("prep");
  const [res, setRes] = useState({ gist: null, detail: null, dict: [] });
  const src = `audio/${ep.id}.mp3`;
  useEffect(() => { audio.load(src); return () => audio.stop(); }, [src]);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  const idx = STEPS.findIndex((s) => s[0] === step);
  const advance = () => setStep(idx < STEPS.length - 1 ? STEPS[idx + 1][0] : "done");

  return (
    <div className="screen ep">
      <header className="ephead">
        <button className="iconbtn" onClick={() => go("")} aria-label="Назад">←</button>
        <div className="eptitle"><span className={"lvl " + ep.level}>{ep.level}</span><b>{ep.title}</b><i>{FORMAT_RU[ep.format]} · {ep.ru}</i></div>
      </header>
      {step !== "done" && <ol className="steps">{STEPS.map(([k, n], i) => <li key={k} className={i < idx ? "past" : i === idx ? "now" : ""}><span>{i + 1}</span>{n}</li>)}</ol>}
      {!ep.audio && <p className="warn">Аудио для этого эпизода ещё готовится.</p>}
      {step === "prep" && <Prep ep={ep} onGo={advance} />}
      {step === "gist" && <Gist ep={ep} src={src} onDone={(ok) => { setRes((r) => ({ ...r, gist: ok })); advance(); }} />}
      {step === "detail" && <Detail ep={ep} src={src} onDone={(sc) => { setRes((r) => ({ ...r, detail: sc })); advance(); }} />}
      {step === "dict" && <Dict ep={ep} src={src} onDone={(arr) => { setRes((r) => ({ ...r, dict: arr })); advance(); }} />}
      {step === "script" && <Script ep={ep} src={src} onDone={advance} />}
      {step === "done" && <Done ep={ep} res={res} next={next} go={go} />}
    </div>
  );
}

function Prep({ ep, onGo }) {
  return (
    <section className="card">
      <p className="setting">{ep.setting}</p>
      <p className="who">{[...new Set(ep.lines.map((l) => l.who))].length === 1 ? "Говорит 1 человек" : `Говорят: ${[...new Set(ep.lines.map((l) => l.who))].join(", ")}`} · акцент: {ep.accents.join(", ")}</p>
      {ep.vocab.length > 0 && <>
        <h3>Ключевые слова</h3>
        <ul className="vocab">{ep.vocab.map((v) => <li key={v.w}><button className="say" onClick={() => say(v.w)} aria-label={"Произнести " + v.w}>🔊</button><b>{v.w}</b><span>{v.r}</span></li>)}</ul>
      </>}
      <p className="tip">Сначала слушаем целиком и понимаем общий смысл. Не переживайте, если не поняли каждое слово.</p>
      <button className="btn primary" onClick={onGo}>Начать слушать</button>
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

function Gist({ ep, src, onDone }) {
  const q = ep.q.find((x) => x.k === "gist");
  const order = useMemo(() => shuffle(q.o.map((_, i) => i)), [q]);
  const [pick, setPick] = useState(null), [shown, setShown] = useState(false);
  const ok = pick === q.a;
  return (
    <section>
      <p className="instr">Прослушайте запись целиком и ответьте на вопрос.</p>
      <Player src={src} />
      <div className="card q"><p className="qtext">{q.q}</p><Options q={q} pick={pick} setPick={setPick} shown={shown} order={order} />
        {shown && <p className={"fb " + (ok ? "good" : "bad")}>{ok ? "Верно! Вы поняли главное." : "Не совсем. Главное здесь — выделенный вариант. Послушайте ещё раз на следующем шаге."}</p>}
      </div>
      {!shown ? <button className="btn primary" disabled={pick === null} onClick={() => { setShown(true); tallyQ("gist", ok); }}>Проверить</button>
        : <button className="btn primary" onClick={() => onDone(ok)}>Дальше: детали</button>}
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
              <p className="evline"><b>{ep.lines[q.ev].who}:</b> {ep.lines[q.ev].t}</p>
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
  const [k, setK] = useState(0), [txt, setTxt] = useState(""), [gaps, setGaps] = useState({}), [out, setOut] = useState(null), [scores, setScores] = useState([]);
  const li = ep.dict[k], line = ep.lines[li], tm = ep.audio;
  const words = line.t.split(/\s+/);
  const long = words.length > 14;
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
    tallyQ("dict", sc >= 0.8);
    setScores([...scores, sc]);
  };
  return (
    <section>
      <p className="instr">{long ? "Прослушайте фрагмент и впишите пропущенные слова." : "Прослушайте фразу и запишите её полностью."} Фраза {k + 1} из {ep.dict.length}.</p>
      <div className="card">
        {tm && <div className="row">
          <LineBtn src={src} a={tm.starts[li] - 0.1} b={tm.ends[li]} className="big">▶ Ещё раз</LineBtn>
          <LineBtn src={src} a={tm.starts[li] - 0.1} b={tm.ends[li]} slow>🐢 Медленно</LineBtn>
        </div>}
        <p className="who small">{line.who}</p>
        {long ? <p className="gapline">{words.map((w, i) => {
          if (!gi.includes(i)) return <span key={i}>{w} </span>;
          const r = out ? out.res[gi.indexOf(i)] : null;
          return <span key={i}><input className={"gapw " + (r ? (r === "no" ? "bad" : "good") : "")} disabled={!!out} value={gaps[i] || ""}
            style={{ width: Math.max(4, w.length + 1) + "ch" }} onChange={(e) => setGaps({ ...gaps, [i]: e.target.value })}
            autoCapitalize="off" autoCorrect="off" spellCheck="false" />{r === "no" && <em className="fix">{w}</em>} </span>;
        })}</p>
          : <textarea className="dictin" rows="3" value={txt} disabled={!!out} onChange={(e) => setTxt(e.target.value)} placeholder="Пишите, что слышите…"
            autoCapitalize="sentences" autoCorrect="off" spellCheck="false" />}
        {out && !out.long && <p className="diff">{out.words.map((w, i) => <span key={i} className={"w " + w.s}>{w.w} </span>)}</p>}
        {out && <p className={"fb " + (scores[k] >= 0.8 ? "good" : "bad")}>{Math.round(scores[k] * 100)}% {scores[k] === 1 ? "— идеально!" : scores[k] >= 0.8 ? "— отлично" : "— послушайте ещё раз и сравните"}</p>}
        {out && !out.long && <p className="legend"><span className="w ok">верно</span> <span className="w typo">почти</span> <span className="w missing">пропущено</span></p>}
      </div>
      {!out ? <button className="btn primary" onClick={check}>Проверить</button>
        : k < ep.dict.length - 1 ? <button className="btn primary" onClick={() => setK(k + 1)}>Следующая фраза</button>
          : <button className="btn primary" onClick={() => onDone(scores)}>Дальше: транскрипт</button>}
    </section>
  );
}

function Script({ ep, src, onDone }) {
  const a = useAudio(), tm = ep.audio;
  const [hide, setHide] = useState(false), [shadow, setShadow] = useState(null);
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
        {tm && <button className={"chip " + (shadow !== null ? "on" : "")} onClick={() => { if (shadow === null) setShadow(Math.max(0, active)); else { setShadow(null); audio.stop(); } }}>
          {shadow !== null ? "■ Остановить" : "🗣 Повторяйте за диктором"}</button>}
      </div>
      <ol className={"script" + (hide ? " hidden" : "")}>{ep.lines.map((l, i) =>
        <li key={i} className={(i === active ? "on " : "") + (shadow === i ? "sh" : "")} onClick={() => { if (tm) { audio.load(src); audio.seek(tm.starts[i] - 0.1); audio.play(); } }}>
          <span className="who">{l.who}</span><span className="t">{l.t}</span></li>)}</ol>
      <button className="btn primary" onClick={() => { audio.stop(); onDone(); }}>Завершить эпизод</button>
    </section>
  );
}

function Done({ ep, res, next, go }) {
  const dictAvg = res.dict.length ? res.dict.reduce((a, b) => a + b, 0) / res.dict.length : 0;
  const score = Math.round(((res.gist ? 1 : 0) * 0.15 + (res.detail || 0) * 0.6 + dictAvg * 0.25) * 100);
  useEffect(() => {
    markDay();
    update((s) => { const p = s.eps[ep.id] || {}; return { eps: { ...s.eps, [ep.id]: { best: Math.max(p.best || 0, score), last: score, n: (p.n || 0) + 1, at: Date.now() } } }; });
  }, []);
  return (
    <section className="card done">
      <div className="ring" style={{ "--v": score }}><b>{score}%</b></div>
      <h2>{score >= 85 ? "Отличная работа!" : score >= 60 ? "Хороший результат" : "Стоит повторить"}</h2>
      <ul className="rlist">
        <li><span>Общий смысл</span><b>{res.gist ? "✓" : "✗"}</b></li>
        <li><span>Детали</span><b>{Math.round((res.detail || 0) * 100)}%</b></li>
        <li><span>Диктант</span><b>{Math.round(dictAvg * 100)}%</b></li>
      </ul>
      {score < 60 && <p className="tip">Совет: послушайте запись ещё раз с текстом, затем без текста — и пройдите эпизод снова завтра.</p>}
      <div className="row">
        {next && <button className="btn primary" onClick={() => go("ep/" + next.id)}>Следующий: {next.title}</button>}
        <button className="btn" onClick={() => go("")}>К маршруту</button>
      </div>
    </section>
  );
}
