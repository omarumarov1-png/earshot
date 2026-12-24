import { useEffect, useMemo, useRef, useState } from "react";
import { Tiles } from "./Tiles";
import { curLang, deckOf } from "./langs";
import { audio, update, useStore, markDay, checkAnswer, diffWords, shuffle, deckAdd, deckGrade, deckDue } from "./lib";
import { DRILL_RU, DRILL_GROUPS, BUSINESS } from "./meta";
import { IMG, Banner } from "./ui";
const GROUP_IMG = [IMG.numbers, IMG.sound, IMG.business];

const LEVELS = [["all", "Все"], ["A2", "A2"], ["B1", "B1"], ["B2", "B2"]];
const isText = (d) => d.kind === "fast" || d.kind === "link" || d.kind === "bdict";   // whole-sentence dictation

export function DrillHub({ drills, go }) {
  const st = useStore();
  const due = deckDue(st.deck || {}).length;
  const blvl = st.blvl || "all";
  const has = (k) => drills.some((d) => d.kind === k && d.has);
  const count = (k) => drills.filter((d) => d.kind === k && d.has && (!BUSINESS.includes(k) || blvl === "all" || d.level === blvl)).length;
  return (
    <div className="screen">
      <Banner img={IMG.cowork} kicker="2 000+ упражнений" title="Тренажёры" sub="Короткие серии по 10 заданий. Ошибки попадают в «Трудные фразы» и возвращаются через 1, 3, 7, 14 и 30 дней." />
      <button className="mixbtn" disabled={!due} onClick={() => go("review")}><b>Трудные фразы</b><span>{due ? `${due} на повторение сегодня` : "сегодня повторять нечего"}</span></button>
      {DRILL_GROUPS.map(([name, sub, kinds], gi) => {
        const ks = kinds.filter(has);
        if (!ks.length) return null;
        const bus = kinds === DRILL_GROUPS[2][2];
        return <div key={name} className="dgroup">
          <Banner img={GROUP_IMG[gi]} title={name} sub={sub} />
          {bus && <div className="filter">{LEVELS.map(([k, n]) => <button key={k} className={blvl === k ? "on" : ""} onClick={() => update(() => ({ blvl: k }))}>{n}</button>)}</div>}
          {bus && <button className="mixbtn teachcta" onClick={() => go("bteach/bfunc-" + (blvl === "all" ? "B1" : blvl))}><b>🎓 Для учителя</b><span>живой раунд для класса, вопросы, задания и ролевые карточки</span></button>}
          {bus && <button className="mixbtn" onClick={() => go("drill/bmix")}><b>Деловой микс</b><span>10 заданий из всех деловых тем{blvl !== "all" ? ` · ${blvl}` : ""}</span></button>}
          {kinds === DRILL_GROUPS[0][2] && <button className="mixbtn" onClick={() => go("drill/mix")}><b>Смешанная тренировка</b><span>10 заданий: цифры, даты, имена</span></button>}
          <div className="dgrid">{ks.map((k) => {
            const s = st.drills[k];
            return <button key={k} className="dcard" onClick={() => go("drill/" + k)}>
              <b>{DRILL_RU[k][0]}</b><span>{DRILL_RU[k][1]}</span>
              <em>{s ? `${Math.round((s.c / s.t) * 100)}% · ${s.t}` : `новое · ${count(k)}`}</em></button>;
          })}</div>
        </div>;
      })}
    </div>
  );
}

// One drill item: listen → answer (type or choose) → feedback. Used by drill runs and by the review deck.
export function DrillItem({ d, onAnswer, answered }) {
  const [txt, setTxt] = useState(""), [v, setV] = useState(null), [pick, setPick] = useState(null);
  const inp = useRef(null);
  const opts = useMemo(() => (d.o ? shuffle(d.o) : null), [d.id]);
  const play = (slow, id = d.id) => { audio.load(`audio/${id}.mp3`); audio.seek(0); slow ? audio.range(0, 999, 0.75) : audio.play(); };
  useEffect(() => { setTxt(""); setV(null); setPick(null); const t = setTimeout(() => play(), 250); setTimeout(() => inp.current && inp.current.focus(), 300); return () => clearTimeout(t); }, [d.id]);
  const done = (ok, diff) => {
    setV({ ok, diff });
    update((s) => { const t = s.drills[d.kind] || { c: 0, t: 0 }; return { drills: { ...s.drills, [d.kind]: { c: t.c + (ok !== "no" ? 1 : 0), t: t.t + 1 } } }; });
    try { const st = JSON.parse(localStorage.getItem("earshot-seen") || "{}"); st[d.id] = (st[d.id] || 0) + 1; localStorage.setItem("earshot-seen", JSON.stringify(st)); } catch { /* */ }
    onAnswer(ok);
  };
  const check = () => {
    if (isText(d)) { const diff = diffWords(txt, d.say); done(diff.score >= 0.9 ? "ok" : "no", diff); }
    else done(checkAnswer(txt, d.a));
  };
  const choose = (o) => { if (v) return; setPick(o); done(o === d.a[0] ? "ok" : "no"); };
  const bact = d.kind === "bact";
  return (
    <section className="card drill">
      {bact ? <p className="qtext">{d.ru}</p> : <p className="instr">{d.ru}</p>}
      {bact && !v && <p className="muted small">Сначала прочитайте вопрос — потом слушайте: так слушают на работе и на экзамене.</p>}
      <div className="row"><button className="linebtn big" onClick={() => play()}>▶ Слушать</button><button className="linebtn" onClick={() => play(true)}>🐢 Медленно</button></div>
      {opts ? <div className="opts">{opts.map((o) => {
        const cls = v ? (o === d.a[0] ? "right" : o === pick ? "wrong" : "") : "";
        return <button key={o} className={"opt " + cls} disabled={!!v} onClick={() => choose(o)}>{o}</button>;
      })}</div>
        : isText(d) ? <textarea ref={inp} className="dictin" rows="2" value={txt} disabled={!!v} onChange={(e) => setTxt(e.target.value)} placeholder="Запишите фразу…" autoCorrect="off" spellCheck="false" />
          : <input ref={inp} className="gapin big" value={txt} disabled={!!v} onChange={(e) => setTxt(e.target.value)} placeholder="ответ" autoCapitalize="off" autoCorrect="off" spellCheck="false"
            onKeyDown={(e) => { if (e.key === "Enter" && txt.trim()) check(); }} />}
      {!v && !opts && <button className="btn primary" disabled={!txt.trim()} onClick={check}>Проверить</button>}
      {v && <>
        {v.diff && <p className="diff">{v.diff.words.map((w, i) => <span key={i} className={"w " + w.s}>{w.w} </span>)}</p>}
        <p className={"fb " + (v.ok === "no" ? "bad" : "good")}>{v.ok === "ok" ? "Верно!" : v.ok === "typo" ? "Почти — небольшая опечатка" : opts ? <>Правильно: <b>{d.a[0]}</b></> : !v.diff && <>Правильно: <b>{d.a[0]}</b></>}</p>
        {(opts || !isText(d)) && <p className="said">«{d.say}»</p>}
        {d.hint && <p className="tip">{d.hint}</p>}
        {d.kind === "pair" && d.mate && <div className="pairplay"><span className="muted small">Сравните, тот же голос:</span>
          <button className="linebtn" onClick={() => play(false)}>▶ {d.say}</button>
          <button className="linebtn" onClick={() => play(false, d.mate)}>▶ {d.o.find((x) => x !== d.say)}</button></div>}
        {d.kind === "pair" && <p className="muted small">Контраст: {d.cl}</p>}
      </>}
      {answered}
    </section>
  );
}

export function DrillRun({ drills, kind, go }) {
  const st = useStore();
  const blvl = st.blvl || "all";
  const pool = useMemo(() => drills.filter((d) => d.has && (
    kind === "mix" ? DRILL_GROUPS[0][2].includes(d.kind)
      : kind === "bmix" ? BUSINESS.includes(d.kind) && (blvl === "all" || d.level === blvl)
        : d.kind === kind && (!BUSINESS.includes(kind) || blvl === "all" || d.level === blvl))), [kind]);
  const items = useMemo(() => {
    let seen = {}; try { seen = JSON.parse(localStorage.getItem("earshot-seen") || "{}"); } catch { /* */ }
    return shuffle(pool).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0)).slice(0, 10);
  }, [pool]);
  const [k, setK] = useState(0), [ans, setAns] = useState(null), [right, setRight] = useState(0);
  useEffect(() => () => audio.stop(), []);
  useEffect(() => setAns(null), [k]);
  const d = items[k];
  if (!items.length) return <div className="screen"><p>Нет заданий.</p><button className="btn" onClick={() => go("drills")}>Назад</button></div>;
  const onAnswer = (ok) => { setAns(ok); if (ok !== "no") setRight((r) => r + 1); else deckAdd({ t: "drill", id: d.id }); };
  const nextItem = () => { if (k < items.length - 1) setK(k + 1); else { markDay(); setK(items.length); } };
  const title = kind === "mix" ? "Смешанная тренировка" : kind === "bmix" ? "Деловой микс" : DRILL_RU[kind][0];
  if (k >= items.length) return (
    <div className="screen"><section className="card done">
      <div className="ring" style={{ "--v": Math.round((right / items.length) * 100) }}><b>{right}/{items.length}</b></div>
      <h2>{right >= 9 ? "Блестяще!" : right >= 7 ? "Хорошо!" : "Нужно ещё потренироваться"}</h2>
      {right < items.length && <p className="muted">Ошибки добавлены в «Трудные фразы» — завтра они вернутся.</p>}
      <div className="row"><button className="btn primary" onClick={() => go("drill/" + kind + "?" + Date.now())}>Ещё 10</button><button className="btn" onClick={() => go("drills")}>Все тренажёры</button></div>
    </section></div>
  );
  return (
    <div className="screen">
      <header className="ephead"><button className="iconbtn" onClick={() => go("drills")} aria-label="Назад">←</button>
        <div className="eptitle"><b>{title}</b><i>{k + 1} из {items.length} · {DRILL_RU[d.kind][0]}{d.level && BUSINESS.includes(d.kind) ? " · " + d.level : ""}</i></div></header>
      <div className="bar"><i style={{ width: (k / items.length) * 100 + "%" }} /></div>
      <DrillItem key={d.id} d={d} onAnswer={onAnswer} />
      {ans && <button className="btn primary" autoFocus onClick={nextItem}>{k < items.length - 1 ? "Дальше" : "Итог"}</button>}
    </div>
  );
}

/* ---------- review deck: missed episode lines + missed drill items ---------- */
function LineItem({ ep, li, onAnswer }) {
  const [txt, setTxt] = useState(""), [v, setV] = useState(null);
  const tm = ep.audio, l = ep.lines[li];
  const play = (slow) => { audio.load(`audio/${ep.id}.mp3`); audio.range(tm.starts[li] - 0.1, tm.ends[li], slow ? 0.75 : undefined); };
  useEffect(() => { setTxt(""); setV(null); const t = setTimeout(() => play(), 300); return () => clearTimeout(t); }, [ep.id, li]);
  const check = () => { const diff = diffWords(txt, l.t); setV(diff); onAnswer(diff.score >= 0.85 ? "ok" : "no"); };
  const ar = ep.lang === "ar";
  return <section className="card drill">
    <p className="instr">Фраза из эпизода «{ep.title}». {ar ? "Соберите её из слов." : "Запишите, что слышите."}</p>
    <div className="row"><button className="linebtn big" onClick={() => play()}>▶ Слушать</button><button className="linebtn" onClick={() => play(true)}>🐢 Медленно</button></div>
    {ar ? <Tiles key={ep.id + li} ep={ep} li={li} onCheck={(sc) => onAnswer(sc >= 0.85 ? "ok" : "no")} />
      : <textarea className="dictin" rows="2" value={txt} disabled={!!v} onChange={(e) => setTxt(e.target.value)} placeholder="Запишите фразу…" autoCorrect="off" spellCheck="false" />}
    {!ar && v && l.en && <p className="tr">{l.en}</p>}
    {ar ? null : !v ? <button className="btn primary" disabled={!txt.trim()} onClick={check}>Проверить</button>
      : <p className="diff">{v.words.map((w, i) => <span key={i} className={"w " + w.s}>{w.w} </span>)}</p>}
  </section>;
}

export function Review({ data, go }) {
  const st = useStore();
  const queue = useMemo(() => shuffle(deckOf(deckDue(st.deck || {}), data.eps, curLang(st))).slice(0, 15), []);
  const [k, setK] = useState(0), [ans, setAns] = useState(null), [right, setRight] = useState(0);
  useEffect(() => setAns(null), [k]);
  useEffect(() => () => audio.stop(), []);
  const it = queue[k];
  const resolve = (x) => x.t === "line" ? { ep: data.eps.find((e) => e.id === x.ep) } : { d: data.drills.find((d) => d.id === x.id) };
  if (!queue.length) return <div className="screen"><section className="card done"><h2>На сегодня всё повторено</h2>
    <p className="muted">Трудные фразы появляются здесь после ошибок в диктантах, разборе и тренажёрах.</p><button className="btn" onClick={() => go("")}>На главную</button></section></div>;
  if (k >= queue.length) return <div className="screen"><section className="card done">
    <div className="ring" style={{ "--v": Math.round((right / queue.length) * 100) }}><b>{right}/{queue.length}</b></div>
    <h2>Повторение закончено</h2><p className="muted">Верные ответы вернутся позже (интервал растёт), ошибки — завтра.</p>
    <div className="row"><button className="btn primary" onClick={() => go("")}>На главную</button></div></section></div>;
  const r = resolve(it);
  const onAnswer = (ok) => { setAns(ok); deckGrade(it.key, ok !== "no"); if (ok !== "no") setRight((x) => x + 1); };
  const skip = !r.ep && !r.d;
  return <div className="screen">
    <Banner img={IMG.phone} kicker="Интервальное повторение" title="Трудные фразы" />
    <header className="ephead"><button className="iconbtn" onClick={() => go("")} aria-label="Назад">←</button>
      <div className="eptitle"><b>Повторение</b><i>{k + 1} из {queue.length} · уровень {it.box + 1} из 5</i></div></header>
    <div className="bar"><i style={{ width: (k / queue.length) * 100 + "%" }} /></div>
    {skip ? <p className="muted">Задание больше не найдено.</p>
      : r.ep ? (r.ep.audio ? <LineItem key={it.key} ep={r.ep} li={it.li} onAnswer={onAnswer} /> : <p className="muted">Нет аудио.</p>)
        : <DrillItem key={it.key} d={r.d} onAnswer={onAnswer} />}
    {(ans || skip) && <button className="btn primary" autoFocus onClick={() => { if (skip) deckGrade(it.key, true); setK(k + 1); }}>Дальше</button>}
  </div>;
}
