// Store, audio player, answer checking. No dependencies.
import { useSyncExternalStore } from "react";

/* ---------- store (localStorage) ---------- */
const KEY = "earshot-v1";
const blank = () => ({ eps: {}, drills: {}, days: {}, secs: 0, rate: 1, qtypes: {}, deck: {}, refl: {}, selfr: {}, relisten: {}, noise: 0, lang: "en" });
let state = (() => { try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return blank(); } })();
const subs = new Set();
export const getState = () => state;
export function update(fn) {
  state = { ...state, ...fn(state) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
  subs.forEach((f) => f());
}
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getState);
export const today = () => { const d = new Date(Date.now() - 4 * 3600e3); return d.toISOString().slice(0, 10); };
export function markDay() { update((s) => ({ days: { ...s.days, [today()]: true } })); }
export function streak(days) {
  let n = 0; const d = new Date(Date.now() - 4 * 3600e3);
  if (!days[d.toISOString().slice(0, 10)]) d.setDate(d.getDate() - 1);
  while (days[d.toISOString().slice(0, 10)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function addSecs(s) { if (s > 0) update((st) => ({ secs: st.secs + s })); }
export function tallyQ(kind, ok) {
  update((s) => { const t = s.qtypes[kind] || { c: 0, t: 0 }; return { qtypes: { ...s.qtypes, [kind]: { c: t.c + (ok ? 1 : 0), t: t.t + 1 } } }; });
}

/* ---------- audio ---------- */
// One <audio> element for the whole app. playLine/playFrom stop exactly at a time using rAF.
const el = typeof Audio !== "undefined" ? new Audio() : null;
let stopAt = null, raf = 0, listeners = new Set(), cur = { src: "", playing: false, t: 0, dur: 0 };
let lastTick = 0, pendingSeek = null, unlocked = false, reqId = 0;
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const emit = () => {
  if (typeof document !== "undefined") document.body.toggleAttribute("data-blocked", !!cur.blocked);
  listeners.forEach((f) => f({ ...cur }));
};
function tick() {
  if (!el) return;
  cur.t = el.currentTime;
  if (stopAt !== null && el.currentTime >= stopAt) { el.pause(); stopAt = null; }
  const now = performance.now();
  if (!el.paused && lastTick) addSecsBuffered((now - lastTick) / 1000);
  lastTick = el.paused ? 0 : now;
  emit();
  if (!el.paused) raf = requestAnimationFrame(tick);
}
let buf = 0;
function addSecsBuffered(s) { buf += s; if (buf > 10) { addSecs(Math.round(buf)); buf = 0; } }
if (el) {
  el.preload = "auto";
  el.addEventListener("play", () => { cur.playing = true; lastTick = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); emit(); });
  el.addEventListener("pause", () => { cur.playing = false; muteNoise(); emit(); });
  el.addEventListener("ended", () => { cur.playing = false; stopAt = null; muteNoise(); emit(); });
  el.addEventListener("loadedmetadata", () => {
    cur.dur = el.duration;
    if (pendingSeek !== null) { el.currentTime = pendingSeek; cur.t = pendingSeek; pendingSeek = null; }
    el.muted = false; emit();
  });
  el.addEventListener("error", () => { pendingSeek = null; el.muted = false; });
  el.addEventListener("play", () => { if (cur.blocked) { cur.blocked = false; emit(); } });
  // iOS only lets an element play from code after it has played once inside a tap. If a tap didn't start audio itself,
  // play the shared element muted for a moment (still inside that tap) so later automatic plays are allowed.
  let downTok = -1;
  window.addEventListener("pointerdown", () => { downTok = reqId; }, { capture: true, passive: true });
  const unlock = () => {
    if (unlocked) return;
    if (reqId !== downTok || !el.paused) { unlocked = true; return; }   // this tap started playback: already unlocked
    unlocked = true;
    const tok = reqId, empty = !el.getAttribute("src");
    if (empty) el.src = SILENT;
    el.muted = true;
    Promise.resolve(el.play()).then(() => {
      if (reqId === tok) { el.pause(); if (empty) { el.removeAttribute("src"); el.load(); } }
      el.muted = false;
    }).catch(() => { el.muted = false; unlocked = false; });
  };
  window.addEventListener("click", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}
// Seeking before the file's metadata has loaded is ignored by Safari (it then plays from 0), so remember the time and apply it on load.
function setTime(t) {
  t = Math.max(0, t);
  if (el.readyState >= 1) { el.currentTime = t; pendingSeek = null; }
  else { pendingSeek = t; if (t > 0.05) el.muted = true; }
  cur.t = t;
}
function start() {
  reqId++;
  return el.play().catch((e) => { if (e && e.name === "NotAllowedError") { cur.blocked = true; emit(); } });
}
export const audio = {
  load(src) { if (cur.src !== src) { el.src = src; cur = { src, playing: false, t: 0, dur: 0 }; stopAt = null; pendingSeek = null; el.muted = false; emit(); } },
  play() { stopAt = null; if (getState().noise) noise.set(getState().noise); el.playbackRate = getState().rate || 1; return start(); },
  pause() { el.pause(); },
  toggle() { return el.paused ? this.play() : this.pause(); },
  seek(t) { setTime(t); emit(); },
  skip(d) { this.seek((pendingSeek ?? el.currentTime) + d); },
  range(a, b, rate) { if (getState().noise) noise.set(getState().noise); setTime(a); stopAt = b; el.playbackRate = rate || getState().rate || 1; return start(); },
  stop() { el.pause(); stopAt = null; },
  setRate(r) { el.playbackRate = r; update(() => ({ rate: r })); },
  sub(f) { listeners.add(f); f({ ...cur }); return () => listeners.delete(f); },
};
export function useAudio() {
  return useSyncExternalStore((f) => audio.sub(f), () => snap(), () => snap());
}
let snapCache = null;
function snap() { if (!snapCache || snapCache.t !== cur.t || snapCache.playing !== cur.playing || snapCache.dur !== cur.dur || snapCache.src !== cur.src || snapCache.blocked !== cur.blocked) snapCache = { ...cur }; return snapCache; }

/* ---------- checking ---------- */
const ORD = /\b(\d+)(st|nd|rd|th)\b/g;
const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "");   // è → e, so accents are never marked wrong
export function norm(s) {
  return plain(s).toLowerCase().replace(/[’`]/g, "'").replace(ORD, "$1")
    .replace(/[£$€%]/g, "").replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/(\d),(\d{1,2})\b/g, "$1.$2")
    .replace(/\b(the|of|o'clock)\b/g, " ").replace(/[^a-z0-9@.:'\- ]/g, " ").replace(/\s*-\s*/g, "-")
    .replace(/\.(?=\s|$)/g, "").replace(/\s+/g, " ").trim();
}
const bag = (s) => norm(s).split(" ").sort().join(" ");
const compact = (s) => norm(s).replace(/[\s-]/g, "");
export function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
// ok | typo | no
export function checkAnswer(input, answers) {
  if (!norm(input)) return "no";
  for (const a of answers) {
    if (norm(input) === norm(a) || compact(input) === compact(a) || bag(input) === bag(a)) return "ok";
  }
  for (const a of answers) {
    const x = compact(input), y = compact(a);
    if (/\d/.test(y)) continue;               // numbers must be exact
    if (y.length >= 5 && lev(x, y) <= 1) return "typo";
  }
  return "no";
}

// word-level diff for dictation: returns [{w, s: ok|typo|wrong|missing}], plus score 0..1
const wnorm = (w) => plain(w).toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9@.'%£$€:-]/g, "").replace(/\.$/, "");
export function diffWords(typed, target, wn = wnorm) {
  const T = target.split(/\s+/).filter(Boolean), U = typed.split(/\s+/).filter(Boolean).map(wn).filter(Boolean);
  const tn = T.map(wn);
  // LCS alignment
  const n = tn.length, m = U.length, L = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  const eq = (a, b) => a === b || (a.length > 4 && lev(a, b) <= 1);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    L[i][j] = eq(tn[i], U[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n) {
    if (j < m && eq(tn[i], U[j])) { out.push({ w: T[i], s: tn[i] === U[j] ? "ok" : "typo" }); i++; j++; }
    else if (j < m && L[i][j + 1] >= L[i + 1][j]) { j++; }
    else { out.push({ w: T[i], s: "missing" }); i++; }
  }
  const good = out.filter((x) => x.s !== "missing").length;
  const extra = Math.max(0, m - good);
  return { words: out, score: n ? Math.max(0, (good - extra * 0.5) / n) : 0 };
}

/* ---------- Arabic ---------- */
export const arNorm = (s) => s.replace(/[\u064b-\u0652\u0670\u0640]/g, "").replace(/[^\u0621-\u064a ]/g, " ").replace(/\s+/g, " ").trim();
const AR_PRE = ["", "و", "ف", "ب", "ل", "ك", "وب", "ول"].flatMap((c) => [c, c + "ال", c + "ل"]);
const AR_SUF = new Set(["", "ا", "ه", "ها", "ك", "ي", "نا", "هم", "كم"]);
// does the phrase occur, allowing attached particles, the article and pronoun endings? (same rule as ar_has in content/build.py)
export function arHas(text, phrase) {
  const T = arNorm(text).split(" "), W = arNorm(phrase).split(" ");
  const same = (t, w) => AR_PRE.some((p) => t.startsWith(p + w) && AR_SUF.has(t.slice((p + w).length)));
  return T.some((_, i) => i + W.length <= T.length && W.every((w, j) => same(T[i + j], w)));
}

// which words to blank in a long line (gap dictation): content words, spread out
const STOP = new Set("a an the and or but if so to of in on at by for with from as is are was were be been it its this that these those i you he she we they my your our their me him her us them not do does did have has had will would can could should may might must there here what which who when where how than then just very also about into over up out sono della delle degli dello nella nelle alla alle dalla dalle questo questa quello quella anche pero perche quando".split(" "));
export function gapIndexes(text, k = 5) {
  const w = text.split(/\s+/);
  const cand = w.map((x, i) => ({ i, x: wnorm(x) })).filter((o) => o.x.length > 3 && !STOP.has(o.x) || /\d/.test(o.x));
  if (cand.length <= k) return cand.map((o) => o.i);
  const step = cand.length / k;
  return Array.from({ length: k }, (_, j) => cand[Math.floor(j * step + step / 2)].i);
}

export const shuffle = (a, seed = Math.random()) => {
  const b = [...a]; let s = Math.floor(seed * 2 ** 31) || 1;
  const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
export const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
export function say(text, lang = "en-GB") {   // device voice for single vocabulary words
  try { const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* none */ }
}

/* ---------- spaced review deck (Leitner) ----------
   Lines the learner could not catch (dictation < 85%, "needed the text" in line-by-line work)
   and missed drill items come back after 1, 3, 7, 14, 30 days; a miss sends them back to box 0. */
const BOX_DAYS = [1, 3, 7, 14, 30];
const dayMs = 864e5;
export function deckAdd(item) {   // item: {t:"line", ep, li} | {t:"drill", id}
  const key = item.t === "line" ? `l:${item.ep}:${item.li}` : `d:${item.id}`;
  update((s) => {
    const old = s.deck[key];
    return { deck: { ...s.deck, [key]: { ...item, box: 0, due: Date.now() + (old ? 0 : dayMs * 0.5), n: (old?.n || 0), miss: (old?.miss || 0) + 1 } } };
  });
}
export function deckGrade(key, ok) {
  update((s) => {
    const it = s.deck[key]; if (!it) return {};
    const box = ok ? it.box + 1 : 0;
    const deck = { ...s.deck };
    if (ok && box >= BOX_DAYS.length) delete deck[key];       // learned
    else deck[key] = { ...it, box, n: it.n + 1, due: Date.now() + dayMs * (ok ? BOX_DAYS[box - 1] ?? 1 : 1) - 3600e3 * 4 };
    return { deck, deckDone: (s.deckDone || 0) + (ok ? 1 : 0) };
  });
}
export const deckDue = (deck) => Object.entries(deck).filter(([, v]) => v.due <= Date.now()).map(([k, v]) => ({ key: k, ...v }));

/* ---------- spaced re-listening of finished episodes: day 1, 3, 7 ---------- */
const RE_DAYS = [1, 3, 7];
export function relistenDue(eps, st) {
  const out = [];
  for (const e of eps) {
    const p = st.eps[e.id]; if (!p?.at) continue;
    const stage = st.relisten[e.id] || 0; if (stage >= RE_DAYS.length) continue;
    if (Date.now() - p.at >= RE_DAYS[stage] * dayMs - 3600e3 * 6) out.push({ ep: e, stage });
  }
  return out.sort((a, b) => st.eps[a.ep.id].at - st.eps[b.ep.id].at);
}

/* ---------- background noise (listening in realistic conditions) ---------- */
let actx = null, ngain = null;
function muteNoise() { try { if (ngain) ngain.gain.setTargetAtTime(0, actx.currentTime, 0.15); } catch { /* */ } }
export const noise = {
  set(level) {   // 0 off, 1 quiet office, 2 busy café
    update(() => ({ noise: level }));
    try {
      if (!actx) {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        const len = actx.sampleRate * 4, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;                 // pink-ish noise with slow "babble" swells
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048;
          d[i] = (b0 + b1 + b2) * (0.75 + 0.25 * Math.sin(i / actx.sampleRate * 2.3) * Math.sin(i / actx.sampleRate * 0.7));
        }
        const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
        const lp = actx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400;
        ngain = actx.createGain(); ngain.gain.value = 0;
        src.connect(lp).connect(ngain).connect(actx.destination); src.start();
      }
      actx.resume();
      ngain.gain.setTargetAtTime([0, 0.18, 0.4][level] || 0, actx.currentTime, 0.2);
    } catch { /* no WebAudio */ }
  },
};
