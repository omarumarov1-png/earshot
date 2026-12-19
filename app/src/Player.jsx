import { audio, useAudio, useStore, fmt, noise } from "./lib";

export const RATES = [0.75, 0.9, 1, 1.15, 1.25];
const NOISE = ["Без шума", "Шум: офис", "Шум: кафе"];

export function Player({ src, compact }) {
  const a = useAudio();
  const st = useStore();
  const mine = a.src === src;
  const t = mine ? a.t : 0, dur = mine && a.dur ? a.dur : 0;
  const go = () => { audio.load(src); audio.toggle(); };
  return (
    <div className={"player" + (compact ? " compact" : "")}>
      <button className="pbtn" onClick={go} aria-label={mine && a.playing ? "Пауза" : "Слушать"}>
        {mine && a.playing ? <svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          : <svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" /></svg>}
      </button>
      <div className="ptrack">
        <input type="range" min="0" max={dur || 1} step="0.1" value={t} aria-label="Позиция"
          onChange={(e) => { audio.load(src); audio.seek(Number(e.target.value)); }} style={{ "--p": dur ? (t / dur) * 100 + "%" : "0%" }} />
        <div className="ptime"><span>{fmt(t)}</span>
          <button className="back5" onClick={() => { audio.load(src); audio.skip(-5); }}>↺ 5 с</button>
          <span>{dur ? fmt(dur) : "–:––"}</span></div>
      </div>
      {mine && a.blocked && <p className="blockedhint">Браузер не дал включить звук сам — нажмите ▶</p>}
      {!compact && <div className="rates" role="group" aria-label="Скорость">
        {RATES.map((r) => <button key={r} className={(st.rate || 1) === r ? "on" : ""} onClick={() => audio.setRate(r)}>{r}×</button>)}
        <button className={"noisebtn" + (st.noise ? " on" : "")} title="Фоновый шум — тренировка в реальных условиях"
          onClick={() => noise.set(((st.noise || 0) + 1) % 3)}>{NOISE[st.noise || 0]}</button>
      </div>}
    </div>
  );
}

export function LineBtn({ src, a, b, slow, children, className = "" }) {
  return <button className={"linebtn " + className} onClick={() => { audio.load(src); audio.range(a, b, slow ? 0.75 : undefined); }}>{children}</button>;
}
