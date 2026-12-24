#!/usr/bin/env python3
"""Earshot audio: edge-tts neural voices, same quality rules as the IELTSmindset pipeline.

Per line: synthesise, check the word count the voice reports against the text, reject stray
pauses > 1.5 s, cut by the voice's own word timings (never by silence detection), retry up to 4x.
Lines are joined with natural, speaker-aware pauses; loudness EBU R128 -16 LUFS, mono 96 kbps.
Pace by level: A2 slower, B1 a little slower, B2 natural speed.
Writes app/public/audio/<id>.mp3 and content/timings.json {id: {dur, starts, ends, rate, hash, voices}}.
Skips items whose text+voices have not changed (hash).

Usage: python3 scripts/tts.py            # everything missing/changed
       python3 scripts/tts.py m01 m02    # only these ids
"""
import asyncio, hashlib, json, random, re, subprocess, sys, tempfile
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "content"))
AUDIO = ROOT / "app" / "public" / "audio"
TIMINGS = ROOT / "content" / "timings.json"
SR = 24000
POOLS = {
    "f-uk": ["en-GB-SoniaNeural", "en-GB-LibbyNeural", "en-GB-MaisieNeural"],
    "m-uk": ["en-GB-RyanNeural", "en-GB-ThomasNeural"],
    "f-us": ["en-US-AvaNeural", "en-US-EmmaNeural", "en-US-JennyNeural", "en-US-AriaNeural", "en-US-MichelleNeural"],
    "m-us": ["en-US-AndrewNeural", "en-US-BrianNeural", "en-US-GuyNeural", "en-US-ChristopherNeural", "en-US-EricNeural"],
    "f-au": ["en-AU-NatashaNeural", "en-NZ-MollyNeural"],
    "m-au": ["en-AU-WilliamMultilingualNeural", "en-NZ-MitchellNeural"],
    "f-in": ["en-IN-NeerjaNeural"], "m-in": ["en-IN-PrabhatNeural"],
    "m-ie": ["en-IE-ConnorNeural"],
    "f-za": ["en-ZA-LeahNeural"], "m-za": ["en-ZA-LukeNeural"],
    "f-ca": ["en-CA-ClaraNeural"], "m-ca": ["en-CA-LiamNeural"],
    "f-sg": ["en-SG-LunaNeural"], "m-sg": ["en-SG-WayneNeural"],
    # Arabic track (MSA/فصحى reading voices, by country code)
    "f-sa": ["ar-SA-ZariyahNeural"], "m-sa": ["ar-SA-HamedNeural"],
    "f-eg": ["ar-EG-SalmaNeural"], "m-lb": ["ar-LB-RamiNeural"],   # no m-eg: ar-EG-ShakirNeural mostly returns no audio
    "f-jo": ["ar-JO-SanaNeural"], "m-jo": ["ar-JO-TaimNeural"],
    "f-ae": ["ar-AE-FatimaNeural"], "m-ae": ["ar-AE-HamdanNeural"],
    # Italian track
    "f-it": ["it-IT-IsabellaNeural", "it-IT-ElsaNeural"], "m-it": ["it-IT-DiegoNeural", "it-IT-GiuseppeNeural"],
}
RATE = {"A1": "-16%", "A1+": "-14%", "A2": "-12%", "A2+": "-9%", "B1": "-5%", "B2": "+0%", "C1": "+4%", "C2": "+8%"}
LEAD, TAIL, MAX_INNER_GAP = 0.12, 0.35, 1.5
NUM = {str(i): w for i, w in enumerate(["oh", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"])}


def say_digits(g):
    out, i = [], 0
    while i < len(g):
        if i + 1 < len(g) and g[i] == g[i + 1] and (i + 2 >= len(g) or g[i + 2] != g[i]):
            out.append("double " + NUM[g[i]]); i += 2
        else:
            out.append(NUM[g[i]]); i += 1
    return " ".join(out)


def speakable(text):
    # phone numbers: 0 + 9-11 digits, optionally in groups
    text = re.sub(r"\b0\d(?:[ ]?\d){8,10}\b", lambda m: ", ".join(say_digits(g) for g in m.group(0).split()), text)
    text = re.sub(r"\b([A-Z]{1,3})-(\d{2,6})\b", lambda m: ", ".join(m.group(1)) + ", " + say_digits(m.group(2)), text)
    text = re.sub(r"\b(?:[A-Z]-){2,}[A-Z]\b", lambda m: ", ".join(m.group(0).split("-")), text)

    def email(m):
        def part(s, sep):
            return sep.join(w.upper() if len(w) == 1 else w for w in s.split("."))
        return part(m.group(1), ", dot, ") + ", at " + part(m.group(2), " dot ")
    text = re.sub(r"\b([A-Za-z0-9][\w.]*)@([\w-]+(?:\.[\w-]+)+)", email, text)
    return text


def expected_words(t):
    return re.findall(r"[A-Za-zÀ-ÿ0-9]+(?:[-'’][A-Za-zÀ-ÿ0-9]+)*|[ء-ي٠-٩\u064b-\u0652\u0670]+", t)


def ff(*a):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *a], check=True)


def duration(p):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                                capture_output=True, text=True, check=True).stdout.strip())


async def synth(text, voice, path, rate):
    words = []
    comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    with open(path, "wb") as f:
        async for ch in comm.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append((ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7, ch["text"]))
    return words


async def line_clip(text, voice, rate, raw, clean):
    want = len(expected_words(text))
    problem = ""
    for attempt in range(4):
        try:
            words = await asyncio.wait_for(synth(text, voice, raw, rate), 90)
        except Exception as e:
            problem = f"network: {e}"; await asyncio.sleep(2 * (attempt + 1)); continue
        total = duration(raw) if raw.stat().st_size > 1000 else 0
        got = sum(len(expected_words(w[2])) or 1 for w in words)
        gaps = [b[0] - a[1] for a, b in zip(words, words[1:])]
        if not words or total == 0:
            problem = "no audio"
        elif abs(got - want) > max(1, want // 20):
            problem = f"word count {got} vs {want}"
        elif words[-1][1] > total - 0.02:
            problem = "last word runs to the end"
        elif gaps and max(gaps) > MAX_INNER_GAP:
            problem = f"pause {max(gaps):.1f}s inside line"
        else:
            s, e = max(0.0, words[0][0] - LEAD), min(total, words[-1][1] + TAIL)
            ff("-i", str(raw), "-af", f"atrim=start={s:.3f}:end={e:.3f},asetpts=PTS-STARTPTS,"
               "afade=t=in:d=0.02,areverse,afade=t=in:d=0.06,areverse", "-ac", "1", "-ar", str(SR), str(clean))
            return duration(clean)
        await asyncio.sleep(1)
    raise RuntimeError(f"line failed 4x ({problem}): {voice}: {text[:70]}")


def cast(item_id, lines):
    rng = random.Random(item_id)
    voices, used = {}, set()
    for l in lines:
        if l["who"] in voices:
            continue
        if l.get("voice"):
            voices[l["who"]] = l["voice"]; used.add(l["voice"]); continue
        pool = POOLS[l["v"]][:]
        rng.shuffle(pool)
        v = next((x for x in pool if x not in used), pool[0])
        voices[l["who"]] = v; used.add(v)
    return voices


def gap_after(prev, cur, rng, monologue):
    if monologue or prev["who"] == cur["who"]:
        return rng.uniform(0.45, 0.7) if monologue else rng.uniform(0.3, 0.45)
    g = rng.uniform(0.35, 0.5) if len(prev["t"].split()) <= 3 else rng.uniform(0.5, 0.75)
    return g + (0.1 if prev["t"].rstrip().endswith("?") else 0)


async def build(item, tmp, rate):
    lines = item["lines"]
    voices = cast(item["id"], lines)
    rng = random.Random(item["id"] + "gap")
    mono = len({l["who"] for l in lines}) == 1
    parts, starts, ends, t, prev = [], [], [], 0.6, None
    for i, l in enumerate(lines):
        raw, clean = tmp / f"{i:03d}.mp3", tmp / f"{i:03d}.wav"
        clip = await line_clip(speakable(l["t"]), voices[l["who"]], rate, raw, clean)
        if prev is not None:
            g = gap_after(prev, l, rng, mono)
            sil = tmp / f"{i:03d}g.wav"
            ff("-f", "lavfi", "-i", f"anullsrc=r={SR}:cl=mono", "-t", f"{g:.3f}", str(sil))
            parts.append(sil); t += g
        starts.append(round(t, 2)); parts.append(clean); t += clip; ends.append(round(t, 2)); prev = l
    lead = tmp / "lead.wav"
    ff("-f", "lavfi", "-i", f"anullsrc=r={SR}:cl=mono", "-t", "0.6", str(lead))
    (tmp / "list.txt").write_text("".join(f"file '{p}'\n" for p in [lead, *parts, lead]))
    out = AUDIO / f"{item['id']}.mp3"
    ff("-f", "concat", "-safe", "0", "-i", str(tmp / "list.txt"), "-af", "loudnorm=I=-16:LRA=11:TP=-1.5",
       "-ar", "44100", "-ac", "1", "-b:a", "96k", str(out))
    return voices, starts, ends, round(duration(out), 2)


def items():
    import build as B
    import glob
    out = []
    for f in sorted(glob.glob(str(ROOT / "content" / "episodes" / "*.txt"))):
        for block in re.split(r"^===\s*$", Path(f).read_text(encoding="utf-8"), flags=re.M):
            if block.strip():
                ep = B.parse_episode(block.strip(), f)
                if ep:
                    out.append({"id": ep["id"], "level": ep["level"], "lines": ep["lines"]})
    dj = ROOT / "content" / "drills.json"
    if dj.exists():
        for d in json.loads(dj.read_text()):
            out.append({"id": d["id"], "level": d.get("level", "B1"), "lines": [{"who": "x", "v": d["v"], "t": d["say"], **({"voice": d["voice"]} if d.get("voice") else {})}],
                        "rate": d.get("rate")})
    return out, B.text_hash


async def main():
    AUDIO.mkdir(parents=True, exist_ok=True)
    todo, text_hash = items()
    force = "--force" in sys.argv
    only = set(a for a in sys.argv[1:] if a != "--force")
    tm = json.loads(TIMINGS.read_text()) if TIMINGS.exists() else {}
    done = fail = 0
    for it in todo:
        h = text_hash(it)
        if only and it["id"] not in only:
            continue
        if not force and tm.get(it["id"], {}).get("hash") == h and (AUDIO / f"{it['id']}.mp3").exists():
            continue
        rate = it.get("rate") or RATE[it["level"]]
        try:
            with tempfile.TemporaryDirectory() as d:
                voices, starts, ends, dur = await build(it, Path(d), rate)
        except Exception as e:
            print("FAIL", it["id"], e, flush=True); fail += 1; continue
        words = sum(len(expected_words(l["t"])) for l in it["lines"])
        tm[it["id"]] = {"dur": dur, "starts": starts, "ends": ends, "rate": rate, "hash": h, "voices": voices}
        TIMINGS.write_text(json.dumps(tm, indent=0))
        done += 1
        print(f"{it['id']:10s} {dur:6.1f}s {words / max(dur - 1.2, 1) * 60:4.0f} wpm {rate:>5s} "
              + ", ".join(f"{k}={v.split('-')[2].replace('Neural', '')}" for k, v in voices.items()), flush=True)
    print(f"done {done}, failed {fail}")


if __name__ == "__main__":
    asyncio.run(main())
