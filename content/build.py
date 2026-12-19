#!/usr/bin/env python3
"""Parse content/episodes/*.txt (+ drills) -> app/public/data/*.json, merging audio timings.
Exits 1 on any validation error."""
import glob, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "app" / "public" / "data"
TIMINGS = ROOT / "content" / "timings.json"
VOICES = {f"{g}-{a}" for g in "fm" for a in ("uk", "us", "au", "in", "ie", "za", "ca", "sg")} - {"f-ie"}
ACCENT = {"uk": "британский", "us": "американский", "au": "австралийский", "in": "индийский", "ie": "ирландский",
          "za": "южноафриканский", "ca": "канадский", "sg": "сингапурский"}
FORMATS = ("micro", "dialogue", "talk", "podcast", "news", "meeting", "lecture", "debate")
errors = []


def err(where, msg):
    errors.append(f"{where}: {msg}")


def parse_episode(block, where):
    parts = [p.strip() for p in re.split(r"^--\s*$", block, flags=re.M)]
    if len(parts) != 3:
        err(where, "needs header -- transcript -- tasks"); return None
    head, script, tasks = parts
    ep = {"vocab": [], "q": [], "dict": []}
    for line in head.splitlines():
        k, _, v = line.partition(":")
        ep[k.strip()] = v.strip()
    for k in ("id", "level", "area", "format", "title", "ru", "setting"):
        if not ep.get(k):
            err(where, f"missing {k}")
    where = ep.get("id", where)
    if ep.get("level") not in ("A2", "B1", "B2", "C1", "C2"):
        err(where, "level must be A2/B1/B2/C1/C2")
    if ep.get("format") not in FORMATS:
        err(where, f"format must be one of {FORMATS}")
    if ep.get("area") not in ("business", "general"):
        err(where, "area must be business/general")
    lines = []
    for line in script.splitlines():
        m = re.match(r"^(.+?) \[([fm]-[a-z]{2})\]: (.+)$", line.strip())
        if not m:
            err(where, f"bad transcript line: {line[:60]}"); continue
        if m.group(2) not in VOICES:
            err(where, f"unknown voice {m.group(2)}")
        lines.append({"who": m.group(1), "v": m.group(2), "t": m.group(3)})
    ep["lines"] = lines
    n = len(lines)
    for line in tasks.splitlines():
        line = line.strip()
        if not line:
            continue
        kind, _, rest = line.partition(":")
        kind, rest = kind.strip(), rest.strip()
        ev = None
        m = re.search(r"\s+#(\d+)\s*$", rest)
        if m:
            ev = int(m.group(1)) - 1; rest = rest[:m.start()].strip()
            if not 0 <= ev < n:
                err(where, f"evidence line #{ev + 1} out of range")
        if kind == "vocab":
            for item in rest.split(" | "):
                w, _, r = item.partition(" = ")
                if not r:
                    err(where, f"vocab needs 'word = перевод': {item}")
                ep["vocab"].append({"w": w.strip(), "r": r.strip()})
        elif kind in ("gist", "mcq"):
            bits = [b.strip() for b in rest.split(" | ")]
            opts = bits[1:]
            right = [i for i, o in enumerate(opts) if o.startswith("*")]
            if len(right) != 1 or len(opts) < 3:
                err(where, f"{kind} needs 3+ options with exactly one *: {rest[:50]}")
                continue
            if kind == "mcq" and ev is None:
                err(where, f"mcq needs #line: {bits[0]}")
            ep["q"].append({"k": kind, "q": bits[0], "o": [o.lstrip("*") for o in opts], "a": right[0], "ev": ev})
        elif kind == "tf":
            st, _, ans = rest.rpartition(" | ")
            if ans not in ("T", "F") or ev is None:
                err(where, f"tf needs 'statement | T/F #n': {rest[:50]}"); continue
            ep["q"].append({"k": "tf", "q": st, "a": ans == "T", "ev": ev})
        elif kind == "gap":
            m2 = re.search(r"\[\[([^\]]+)\]\]", rest)
            if not m2 or ev is None:
                err(where, f"gap needs [[answer]] and #n: {rest[:50]}"); continue
            ep["q"].append({"k": "gap", "q": rest[:m2.start()] + "_____" + rest[m2.end():], "a": m2.group(1).split("|"), "ev": ev})
        elif kind == "dict":
            for d in rest.split(","):
                i = int(d) - 1
                if not 0 <= i < n:
                    err(where, f"dict line {d} out of range")
                else:
                    wc = len(lines[i]["t"].split())
                    if wc > 32:
                        err(where, f"dict line {d} too long ({wc} words)")
                    ep["dict"].append(i)
        else:
            err(where, f"unknown task kind {kind}")
    if not any(q["k"] == "gist" for q in ep["q"]):
        err(where, "no gist question")
    need = 2 if n <= 6 else 4 if n <= 14 else 6
    if len([q for q in ep["q"] if q["k"] != "gist"]) < need:
        err(where, f"needs {need}+ detail questions for {n} lines")
    if len(ep["dict"]) < (1 if n <= 4 else 2):
        err(where, "needs dictation lines")
    ep["accents"] = sorted({ACCENT[l["v"][2:]] for l in lines})
    return ep


def parse_teacher(eps):
    """content/episodes/teacher/*.txt (see teacher/FORMAT.md) -> ep["teach"] = {pre, post, lang:[{p, task, li}], task, role:[{t,a,b}]}"""
    byid = {e["id"]: e for e in eps}
    cur = None
    for f in sorted(glob.glob(str(ROOT / "content" / "episodes" / "teacher" / "*.txt"))):
        for ln in Path(f).read_text(encoding="utf-8").splitlines():
            ln = ln.strip()
            if not ln or ln.startswith("#"):
                continue
            if ln.startswith("=== "):
                eid = ln[4:].strip()
                if eid not in byid:
                    err(f"teacher {eid}", "unknown episode"); cur = None; continue
                cur = byid[eid].setdefault("teach", {"pre": [], "post": [], "lang": [], "task": [], "role": []})
                continue
            if cur is None:
                continue
            k, _, v = ln.partition(":")
            k, v = k.strip(), v.strip()
            if re.search(r"[А-Яа-яЁё]", v):
                err(f"teacher {eid}", f"Cyrillic: {v[:50]}")
            if k in ("pre", "post", "task"):
                cur[k].append(v)
            elif k == "lang":
                phrase, _, task = [x.strip() for x in v.partition(" | ")]
                li = next((i for i, l in enumerate(byid[eid]["lines"]) if phrase.lower() in l["t"].lower()), None)
                if li is None or not task:
                    err(f"teacher {eid}", f"lang phrase not in transcript or no task: {phrase[:50]}"); continue
                cur["lang"].append({"p": phrase, "task": task, "li": li})
            elif k == "role":
                parts = [x.strip() for x in v.split(" | ")]
                if len(parts) != 3:
                    err(f"teacher {eid}", "role needs Title | A | B"); continue
                cur["role"].append({"t": parts[0], "a": parts[1], "b": parts[2]})
            else:
                err(f"teacher {eid}", f"unknown line {ln[:40]}")
    for e in eps:
        t = e.get("teach")
        if t and (len(t["pre"]) < 2 or len(t["post"]) < 4 or len(t["lang"]) < 2):
            err(f"teacher {e['id']}", "needs 2+ pre, 4+ post, 2+ lang")


def parse_bteach(drills):
    """content/business/teacher.txt -> {"bfunc-B1": {pre, post, task, role}}; one pack per business drill kind + level"""
    f = ROOT / "content" / "business" / "teacher.txt"
    packs, cur, key = {}, None, ""
    if not f.exists():
        return packs
    have = {f"{d['kind']}-{d['level']}" for d in drills if d["kind"].startswith("b") and d["kind"] != "big"}
    for ln in f.read_text(encoding="utf-8").splitlines():
        ln = ln.strip()
        if not ln or ln.startswith("#"):
            continue
        if ln.startswith("=== "):
            key = "-".join(ln[4:].split())
            if key not in have:
                err(f"bteach {key}", "no drills of this kind/level"); cur = None; continue
            cur = packs.setdefault(key, {"pre": [], "post": [], "task": [], "role": []}); continue
        if cur is None:
            continue
        k, _, v = ln.partition(":"); k, v = k.strip(), v.strip()
        if re.search(r"[А-Яа-яЁё]", v):
            err(f"bteach {key}", f"Cyrillic: {v[:50]}")
        if k in ("pre", "post", "task"):
            cur[k].append(v)
        elif k == "role":
            parts = [x.strip() for x in v.split(" | ")]
            if len(parts) != 3:
                err(f"bteach {key}", "role needs Title | A | B"); continue
            cur["role"].append({"t": parts[0], "a": parts[1], "b": parts[2]})
        else:
            err(f"bteach {key}", f"unknown line {ln[:40]}")
    for k in sorted(have - set(packs)):
        err(f"bteach {k}", "missing pack")
    return packs


def main():
    eps, seen = [], set()
    for f in sorted(glob.glob(str(ROOT / "content" / "episodes" / "*.txt"))):
        for i, block in enumerate(re.split(r"^===\s*$", Path(f).read_text(encoding="utf-8"), flags=re.M)):
            if not block.strip():
                continue
            ep = parse_episode(block.strip(), f"{Path(f).name}#{i + 1}")
            if not ep:
                continue
            if ep["id"] in seen:
                err(ep["id"], "duplicate id")
            seen.add(ep["id"])
            eps.append(ep)
    parse_teacher(eps)
    timings = json.loads(TIMINGS.read_text()) if TIMINGS.exists() else {}
    for ep in eps:
        t = timings.get(ep["id"])
        if t and len(t["starts"]) == len(ep["lines"]) and t.get("hash") == text_hash(ep):
            ep["audio"] = {"dur": t["dur"], "starts": t["starts"], "ends": t["ends"], "rate": t["rate"]}
    drills = json.loads((ROOT / "content" / "drills.json").read_text()) if (ROOT / "content" / "drills.json").exists() else []
    for d in drills:
        t = timings.get(d["id"])
        d["has"] = bool(t and t.get("hash") == text_hash({"lines": [{"t": d["say"], "v": d["v"]}]}))
    if errors:
        print("\n".join(errors)); sys.exit(1)
    OUT.mkdir(parents=True, exist_ok=True)
    for i, e in enumerate(eps):          # file order = learning order (short -> long)
        e["n"] = i + 1
    (OUT / "episodes.json").write_text(json.dumps(eps, ensure_ascii=False, separators=(",", ":")))
    (OUT / "bteach.json").write_text(json.dumps(parse_bteach(drills), ensure_ascii=False, separators=(",", ":")))
    (OUT / "drills.json").write_text(json.dumps(drills, ensure_ascii=False, separators=(",", ":")))
    from collections import Counter
    c = Counter((e["level"], e["format"]) for e in eps)
    print(f"{len(eps)} episodes ({sum('audio' in e for e in eps)} with audio), {len(drills)} drills ({sum(d['has'] for d in drills)} with audio)")
    print(dict(sorted(c.items())))


def text_hash(ep):
    import hashlib
    return hashlib.md5(json.dumps([[l["v"], l["t"]] for l in ep["lines"]]).encode()).hexdigest()[:10]


if __name__ == "__main__":
    main()
