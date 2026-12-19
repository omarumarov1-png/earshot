#!/usr/bin/env python3
"""Parse content/speaking/*.txt (see speaking/FORMAT.md) → app/public/data/speaking.json + content/speaking_clips.json.
Teacher-led speaking: no audio; the teacher models and checks, the app shows prompts and reveals answers."""
import glob, hashlib, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RATE = {"A2": "-8%", "B1": "-3%", "B2": "+0%", "C1": "+0%", "C2": "+0%"}
VOICES = {"f-uk", "m-uk", "f-us", "m-us", "f-au", "m-au", "f-in", "m-in", "m-ie", "f-za", "m-za", "f-ca", "m-ca", "f-sg", "m-sg"}
KINDS = {"echo", "chain", "say", "reply", "up", "tf", "pick", "blitz", "talk", "role"}
clips = {}
errors = []


def clip(text, voice, level):
    # teacher-led: no audio is rendered; only guard against Russian leaking into English lines
    if re.search(r"[А-Яа-яЁё]", text):
        errors.append(f"Cyrillic in English text: {text[:60]}")
    return None


def strip(o):
    if isinstance(o, dict):
        return {k: strip(v) for k, v in o.items() if k not in ("clip", "clips", "qclip")}
    if isinstance(o, list):
        return [strip(x) for x in o]
    return o


def forms(s):
    return [x.strip() for x in s.split(" ; ") if x.strip()]


def split_note(s):
    if " ~ " in s:
        a, b = s.split(" ~ ", 1)
        return a.strip(), b.strip()
    return s.strip(), ""


def voice_tag(s, default):
    m = re.match(r"\[([a-z]-[a-z]{2})\]\s*(.*)", s)
    if m:
        if m.group(1) not in VOICES:
            errors.append(f"bad voice {m.group(1)}")
        return m.group(1), m.group(2)
    return default, s


def parse_unit(block, fname):
    head, _, body = block.partition("\n--\n")
    lines = head.strip().split("\n")
    uid = lines[0].strip()
    u = {"id": uid, "bank": []}
    for l in lines[1:]:
        if not l.strip():
            continue
        k, _, v = l.partition(":")
        k, v = k.strip(), v.strip()
        if k == "bank":
            name, _, rest = v.partition(" = ")
            u["bank"].append({"name": name.strip(), "forms": forms(rest)})
        else:
            u[k] = v
    for k in ("level", "title", "ru"):
        if k not in u:
            errors.append(f"{uid}: missing {k}")
    lv, mv, ov = u.get("level", "B1"), u.get("voice", "f-uk"), u.get("other", "m-us")
    for b in u["bank"]:
        notes = [(re.match(r"(.*?)\s*\(([^)]*)\)\s*$", f) or None) for f in b["forms"]]
        b["notes"] = [m.group(2) if m else "" for m in notes]
        b["forms"] = [m.group(1) if m else f for m, f in zip(notes, b["forms"])]
        b["clips"] = [clip(f, mv, lv) for f in b["forms"]]
    steps = []
    it = iter(body.strip().split("\n"))
    for raw in it:
        raw = raw.rstrip()
        if not raw.strip() or raw.startswith("#"):
            continue
        m = re.match(r"(\w+)(?:\(([^)]*)\))?:\s*(.*)", raw)
        if not m or m.group(1) not in KINDS:
            errors.append(f"{uid}: bad line: {raw[:60]}"); continue
        kind, arg, rest = m.group(1), m.group(2), m.group(3)
        rest, note = split_note(rest)
        s = {"k": kind}
        if note:
            s["note"] = note
        if kind in ("echo", "chain"):
            en, _, ru = rest.partition(" | ")
            if kind == "chain":
                chunks = [c.strip() for c in en.split(" / ")]
                if len(chunks) < 2:
                    errors.append(f"{uid}: chain needs ' / ': {en}")
                s["steps"] = [" ".join(chunks[i:]) for i in range(len(chunks) - 1, -1, -1)]
                s["clips"] = [clip(x, mv, lv) for x in s["steps"]]
                en = " ".join(chunks)
            s["en"], s["ru"] = en.strip(), ru.strip()
            s["clip"] = clip(s["en"], mv, lv)
            if not s["ru"]:
                errors.append(f"{uid}: {kind} without RU: {en}")
        elif kind in ("say", "up", "tf", "reply", "blitz"):
            if " => " not in rest:
                errors.append(f"{uid}: {kind} needs =>: {rest[:60]}"); continue
            q, _, a = rest.partition(" => ")
            s["forms"] = forms(a)
            if kind in ("reply", "blitz"):
                v, q = voice_tag(q.strip(), ov)
                s["q"] = q.strip(); s["qclip"] = clip(s["q"], v, lv)
            else:
                s["q"] = q.strip()
            if arg:
                s["mode"] = arg
            if kind != "blitz":
                s["clips"] = [clip(f, mv, lv) for f in s["forms"]]
            if kind in ("up", "tf") and not arg:
                errors.append(f"{uid}: {kind} needs (mode)")
        elif kind == "pick":
            q, _, opts = rest.partition(" => ")
            o = []
            for x in opts.split(" | "):
                x = x.strip(); ok = x.startswith("*"); x = x.lstrip("*").strip()
                mm = re.match(r"(.*?)\s*\(([^)]*)\)\s*$", x)
                txt, why = (mm.group(1), mm.group(2)) if mm and not ok else (x, "")
                o.append({"t": txt, "ok": ok, "why": why})
            if sum(x["ok"] for x in o) != 1:
                errors.append(f"{uid}: pick needs exactly one *: {rest[:60]}")
            s["q"], s["opts"] = q.strip(), o
            s["clip"] = clip(next(x["t"] for x in o if x["ok"]), mv, lv) if any(x["ok"] for x in o) else None
        elif kind == "talk":
            secs, _, r2 = rest.partition(" | ")
            q, _, ph = r2.partition(" => ")
            s["secs"], s["q"], s["phrases"] = int(secs), q.strip(), forms(ph)
        elif kind == "role":
            en, _, ru = rest.partition(" | ")
            s["title"], s["ru"], s["turns"] = en.strip(), ru.strip(), []
            for rl in it:
                rl = rl.rstrip()
                if rl.strip() == "end":
                    break
                if not rl.strip():
                    continue
                mm = re.match(r"([AB])(?:\s*\[([a-z]-[a-z]{2})\])?:\s*(.*)", rl)
                if not mm:
                    errors.append(f"{uid}: bad role line: {rl[:60]}"); continue
                who, v, txt = mm.groups()
                txt, hint = split_note(txt)
                if who == "A":
                    s["turns"].append({"a": txt, "clip": clip(txt, v or ov, lv)})
                else:
                    f = forms(txt)
                    s["turns"].append({"b": f, "hint": hint, "clips": [clip(x, mv, lv) for x in f]})
                    if not hint:
                        errors.append(f"{uid}: B turn without ~ hint: {txt[:50]}")
            else:
                errors.append(f"{uid}: role without end")
        steps.append(s)
    u["steps"] = steps
    return u


def parse_dialogues():
    """content/speaking/dialogues_*.txt: '=== uid | English title | Русское' then 'Name: text' lines ([[phrase]] = highlight), '(stage note)'."""
    out = {}
    for f in sorted(glob.glob(str(ROOT / "content" / "speaking" / "dialogues_*.txt"))):
        if f.endswith("_ru.txt"):
            continue
        for block in re.split(r"^=== ", Path(f).read_text(encoding="utf-8"), flags=re.M)[1:]:
            lines = [l.rstrip() for l in block.strip().split("\n") if l.strip()]
            uid, title, ru = [x.strip() for x in lines[0].split("|")]
            d = {"title": title, "ru": ru, "lines": []}
            for l in lines[1:]:
                if l.startswith("("):
                    d["lines"].append({"note": l.strip("() ")}); continue
                m = re.match(r"([^:]{1,24}):\s*(.+)", l)
                if not m:
                    errors.append(f"{uid}: bad dialogue line {l[:50]}"); continue
                t = m.group(2)
                if t.count("[[") != t.count("]]"):
                    errors.append(f"{uid}: unbalanced [[ ]] in {t[:50]}")
                if re.search(r"[А-Яа-яЁё]", t):
                    errors.append(f"{uid}: Cyrillic in dialogue: {t[:50]}")
                d["lines"].append({"who": m.group(1).strip(), "t": t})
            if uid in out:
                errors.append(f"duplicate dialogue {uid}")
            out[uid] = d
    # Russian translations: dialogues_*_ru.txt, '=== uid' then one line per dialogue line (same order)
    for f in sorted(glob.glob(str(ROOT / "content" / "speaking" / "dialogues_*_ru.txt"))):
        for block in re.split(r"^=== ", Path(f).read_text(encoding="utf-8"), flags=re.M)[1:]:
            lines = [l.rstrip() for l in block.strip().split("\n") if l.strip()]
            uid, tr = lines[0].strip(), lines[1:]
            if uid not in out:
                errors.append(f"translation for unknown dialogue {uid}"); continue
            dl = out[uid]["lines"]
            if len(tr) != len(dl):
                errors.append(f"{uid}: {len(tr)} translated lines vs {len(dl)} dialogue lines"); continue
            for l, r in zip(dl, tr):
                if l.get("note"):
                    l["ru"] = r.strip("() ")
                else:
                    if not re.search(r"[А-Яа-яЁё]", r):
                        errors.append(f"{uid}: translation looks untranslated: {r[:40]}")
                    l["ru"] = r
    for uid, d in out.items():
        if any("ru" not in l for l in d["lines"]):
            errors.append(f"{uid}: dialogue has no Russian translation")
    return out


def parse_teacher():
    """content/speaking/teacher/*.txt (see teacher/FORMAT.md) → {unit_id: {q:[], sit:[], role:[{t,a,b}]}}"""
    out, cur = {}, None
    for f in sorted(glob.glob(str(ROOT / "content" / "speaking" / "teacher" / "*.txt"))):
        for ln in Path(f).read_text(encoding="utf-8").splitlines():
            ln = ln.strip()
            if not ln:
                continue
            if ln.startswith("=== "):
                cur = out.setdefault(ln[4:].strip(), {"q": [], "sit": [], "role": []})
                continue
            k, _, v = ln.partition(":")
            v = v.strip()
            if re.search(r"[А-Яа-яЁё]", v):
                errors.append(f"teacher {f}: Cyrillic in {v[:50]}")
            if k == "role":
                parts = [x.strip() for x in v.split(" | ")]
                if len(parts) != 3:
                    errors.append(f"teacher role needs Title | A | B: {v[:60]}")
                    continue
                cur["role"].append({"t": parts[0], "a": parts[1], "b": parts[2]})
            elif k in ("q", "sit"):
                cur[k].append(v)
            else:
                errors.append(f"teacher: unknown line {ln[:60]}")
    return out


def main():
    units = []
    for f in sorted(glob.glob(str(ROOT / "content" / "speaking" / "[0-9]*.txt"))):
        for block in re.split(r"^=== ", Path(f).read_text(encoding="utf-8"), flags=re.M):
            if block.strip():
                units.append(parse_unit(block, f))
    dlg = parse_dialogues()
    for u in units:
        if u["id"] in dlg:
            u["dialogue"] = dlg.pop(u["id"])
        else:
            errors.append(f"{u['id']}: no example dialogue")
    for k in dlg:
        errors.append(f"dialogue for unknown unit {k}")
    teach = parse_teacher()
    for u in units:
        if u["id"] in teach:
            u["teach"] = teach.pop(u["id"])
        else:
            errors.append(f"{u['id']}: no teacher pack")
    for k in teach:
        errors.append(f"teacher pack for unknown unit {k}")
    ids = [u["id"] for u in units]
    if len(ids) != len(set(ids)):
        errors.append("duplicate unit ids")
    if errors:
        print("\n".join(errors)); sys.exit(1)
    units.sort(key=lambda u: ["A2", "B1", "B2", "C1", "C2"].index(u["level"]))   # stable: file order within a level
    for n, u in enumerate(units):
        u["n"] = n
    out = ROOT / "app" / "public" / "data" / "speaking.json"
    out.write_text(json.dumps({"units": strip(units)}, ensure_ascii=False, separators=(",", ":")))
    from collections import Counter
    c = Counter(s["k"] for u in units for s in u["steps"])
    print(f"{len(units)} units, {sum(c.values())} steps {dict(c)}")


if __name__ == "__main__":
    main()
