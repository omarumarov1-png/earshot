#!/usr/bin/env python3
"""Generate content/drills.json: short listen-and-type drills.
kinds: price, big (large numbers), pct, time, date, phone, spell, email, ref, year, fast (fast natural speech dictation).
Each: {id, kind, level, v, say, a:[accepted answers], ru (what to type)}"""
import json, random
from pathlib import Path

R = random.Random(42)
VOICES = ["f-uk", "m-uk", "f-us", "m-us", "f-au", "m-au", "f-in", "m-in", "m-ie", "f-za", "m-za", "f-ca", "m-ca", "f-sg", "m-sg"]
CLEAR = ["f-uk", "m-uk", "f-us", "m-us"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
out = []


def add(kind, level, say, answers, ru, v=None):
    n = sum(1 for d in out if d["kind"] == kind) + 1
    out.append({"id": f"{kind}{n:03d}", "kind": kind, "level": level, "v": v or R.choice(CLEAR if level == "A2" else VOICES),
                "say": say, "a": answers, "ru": ru})


def ordinal(n):
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


# prices
items = ["The ticket costs {}.", "That comes to {}, please.", "The invoice total is {}.", "Each unit costs {}.",
         "The delivery charge is {}.", "We can offer it for {}.", "The room is {} a night.", "Your balance is {}."]
for i in range(18):
    cur = R.choice(["£", "$", "€"])
    lvl = "A2" if i < 8 else "B1"
    amt = R.choice([R.randint(2, 99) + R.choice([0, 0.5, 0.99, 0.25, 0.75]), R.randint(100, 999)] if lvl == "A2" else
                   [R.randint(100, 9999) + R.choice([0, 0.5, 0.2]), R.randint(1000, 25000)])
    s = f"{amt:,.2f}".replace(".00", "")
    add("price", lvl, R.choice(items).format(cur + s), [cur + s, s, s.replace(",", "")], "Цена (только число)")
# big numbers
for i in range(12):
    m = R.choice([1.2, 2.5, 3.4, 4.8, 6.25, 7.5, 12.3, 15, 18.6, 250, 1.75, 9.9])
    unit = R.choice(["million", "billion"])
    cur = R.choice(["$", "€", "£"])
    say = R.choice(["Revenue reached {} last year.", "The project will cost about {}.", "The company was sold for {}.",
                    "Profits rose to {} this quarter."]).format(f"{cur}{m:g} {unit}")
    add("big", "B2", say, [f"{m:g} {unit}", f"{cur}{m:g} {unit}", f"{m:g}{unit[0]}", f"{m:g}"], "Сумма (число + million/billion)")
# percentages
for i in range(12):
    p = R.choice([3, 7, 12, 15, 18, 20, 25, 30, 40, 13, 14, 16, 17, 50, 60, 70, 80, 90, 2.5, 4.5])
    lvl = "B1" if i < 8 else "B2"
    say = R.choice(["Sales went up by {}%.", "Costs fell by {}% this year.", "About {}% of customers shop online.",
                    "We can give you a {}% discount.", "Unemployment rose to {}%."]).format(f"{p:g}")
    add("pct", lvl, say, [f"{p:g}", f"{p:g}%"], "Процент (число)")
# times
for i in range(14):
    h, m = R.randint(1, 12), R.choice([0, 5, 10, 15, 20, 30, 40, 45, 50])
    lvl = "A2" if i < 9 else "B1"
    say = R.choice(["The meeting starts at {}.", "The train leaves at {}.", "Can we meet at {}?", "The shop closes at {}.",
                    "Your appointment is at {}."]).format(f"{h}:{m:02d}" if m else f"{h} o'clock")
    add("time", lvl, say, [f"{h}:{m:02d}", f"{h}.{m:02d}"] + ([str(h)] if not m else []), "Время (например 9:30)")
# dates
for i in range(14):
    d, mo = R.randint(1, 28), R.choice(MONTHS)
    lvl = "A2" if i < 6 else "B1"
    say = R.choice(["The conference is on the {} of {}.", "The deadline is {} {}.", "I'm flying out on the {} of {}.",
                    "The contract ends on {} {}."]).format(ordinal(d), mo)
    add("date", lvl, say, [f"{d} {mo}", f"{mo} {d}", f"{ordinal(d)} {mo}"], "Дата (например 14 May)")
# phone numbers (UK style written in groups; tts reads digit by digit with oh/double)
for i in range(12):
    num = "07" + "".join(str(R.randint(0, 9)) for _ in range(9))
    g = f"{num[:5]} {num[5:8]} {num[8:]}"
    say = R.choice(["My mobile number is {}.", "You can reach me on {}.", "Call us on {}."]).format(g)
    add("phone", "B1" if i < 6 else "B2", say, [num, g], "Номер телефона (цифры)")
# spelled names
names = ["Kowalski", "Nguyen", "Fitzgerald", "Okafor", "Brennan", "Haddad", "Lindqvist", "Moreau", "Yamamoto", "Petrovic",
         "Gallagher", "Chaudhry", "Whitmore", "Delgado", "Szabo", "Rasmussen"]
for i, nm in enumerate(names):
    say = R.choice(["My surname is {}. That's {}.", "It's {}, spelled {}.", "The contact name is {}. {}."]).format(nm, "-".join(nm.upper()))
    add("spell", "A2" if i < 6 else "B1", say, [nm], "Фамилия (по буквам)")
# emails
users = ["j.ross", "anna.k", "m.silva", "t.okoye", "laura.b", "sam.lee", "p.novak", "k.white"]
doms = ["fastmail.com", "brightco.com", "nova-trade.com", "mailbox.org", "gmail.com", "westbridge.co.uk"]
for i in range(10):
    e = f"{R.choice(users)}@{R.choice(doms)}"
    add("email", "B1", R.choice(["Please send it to {}.", "My email is {}.", "You can contact her at {}."]).format(e), [e], "Email")
# references / codes
for i in range(10):
    ref = f"{R.choice(['AB', 'PO', 'SN', 'HR', 'TX', 'KL'])}-{R.randint(1000, 99999)}"
    add("ref", "B1", R.choice(["Your booking reference is {}.", "The order number is {}.", "Please quote reference {}."]).format(ref),
        [ref, ref.replace("-", "")], "Номер заказа / код")
# years
for i in range(8):
    y = R.choice([1999, 2004, 2008, 2011, 2015, 2019, 2020, 2023, 1987, 1995])
    add("year", "A2", R.choice(["The company was founded in {}.", "I moved here in {}.", "The building opened in {}."]).format(y),
        [str(y)], "Год")
# fast natural speech: whole-sentence dictation, at natural or faster pace
FAST = [
    ("B1", "What are you going to do about it?"), ("B1", "Do you want me to give you a hand?"),
    ("B1", "I'll let you know as soon as I hear from them."), ("B1", "Could you send it over by the end of the day?"),
    ("B1", "I haven't had a chance to look at it yet."), ("B1", "We should have it ready by Friday."),
    ("B1", "Sorry, I didn't catch your name."), ("B1", "Let's touch base next week."),
    ("B1", "I'm afraid he's not available at the moment."), ("B1", "Would you mind if I opened the window?"),
    ("B1", "I was wondering if you could help me with something."), ("B1", "It depends on how much it costs."),
    ("B2", "To be honest, I'm not sure it's worth it."), ("B2", "We're running a bit behind schedule."),
    ("B2", "I'd rather we didn't make a decision today."), ("B2", "If I'd known, I would have told you."),
    ("B2", "Let's put that on the agenda for next time."), ("B2", "I'm not saying it's a bad idea, but it's risky."),
    ("B2", "That's not what we agreed on the phone."), ("B2", "Can you walk me through the numbers?"),
    ("B2", "We'll need to get sign-off from finance first."), ("B2", "It's going to be tight, but we'll manage."),
    ("B2", "I should have checked it before I sent it."), ("B2", "They're bound to ask about the budget."),
    ("B2", "What do you reckon we should do?"), ("B2", "As far as I know, nothing's been decided yet."),
    ("B2", "Let me get back to you on that one."), ("B2", "He must have forgotten about the meeting."),
    ("B2", "We might as well start without him."), ("B2", "I'd have thought they'd be happy with that."),
]
for i, (lvl, s) in enumerate(FAST):
    out.append({"id": f"fast{i + 1:03d}", "kind": "fast", "level": lvl, "v": VOICES[i % len(VOICES)], "say": s, "a": [s],
                "ru": "Запишите всю фразу", "rate": "+8%" if lvl == "B2" else "+0%"})

# connected speech: phrases whose written form hides how they sound (Field: decoding practice)
LINK = [
 ("weak", "Слабые формы: to, for, of, and, can звучат как [тə], [фə], [əв], [ən], [кən]", [
  "I need to go now.", "This one's for you.", "Can I have a cup of tea?", "We had fish and chips.", "I can help you with that.", "Most of them agreed."]),
 ("gonna", "going to → gonna, want to → wanna, got to → gotta, have to → hafta", [
  "I'm going to call her later.", "Do you want to come with us?", "I've got to leave early today.", "You have to sign it here.", "We're going to need more time.", "I don't want to be late."]),
 ("link", "Сцепление: согласный в конце слова «перетекает» в гласную следующего — turn it off → tur-ni-toff", [
  "Could you turn it off?", "Can you pick it up?", "Hold on a minute.", "Not at all.", "Just take it easy.", "Let me check it out."]),
 ("elide", "Выпадение звуков: t и d между согласными почти не слышны — next day → nex' day", [
  "I'll see you next week.", "I don't know what happened.", "Just one more thing.", "It must be the last one.", "We left the old building.", "I'll send the report tomorrow."]),
 ("yod", "Слияние: d + you → «джу», t + you → «чу» — did you → didja, got you → gotcha", [
  "Did you see the email?", "Would you like some coffee?", "What do you mean?", "Don't you think so?", "Nice to meet you.", "Could you send it to me?"]),
 ("have", "Модальные + have: should have → «шудəв», must have → «мастəв», could have → «кудəв»", [
  "You should have told me.", "He must have missed the train.", "We could have done better.", "I would have called you.", "She might have left already.", "They can't have finished yet."]),
 ("h", "Выпадение h в местоимениях: tell him → tell 'im, give her → give 'er; them → 'em", [
  "Tell him I called.", "Give her the file, please.", "Ask them to wait.", "Did you see his car?", "I'll let them know.", "Has he arrived yet?"]),
 ("flap", "Американское «мягкое t» между гласными: water → «вóдэр», a lot of → «əлáдəв»", [
  "Put it over there.", "That's a lot of water.", "It's getting better.", "Let it go.", "What are you doing?", "I'll get it later."]),
]
LVOICES = ["f-uk", "m-us", "f-au", "m-uk", "f-us", "m-ca", "f-ca", "m-au"]
n = 0
for feat, hint, phrases in LINK:
    for s in phrases:
        n += 1
        v = "m-us" if feat == "flap" and n % 2 else ("f-us" if feat == "flap" else LVOICES[n % len(LVOICES)])
        out.append({"id": f"link{n:03d}", "kind": "link", "level": "B1", "v": v, "say": s, "a": [s], "feat": feat, "hint": hint,
                    "ru": "Запишите фразу полностью", "rate": "+5%"})

# minimal pairs, many voices (High Variability Phonetic Training) for contrasts hard for Russian speakers
PAIRS = [
 ("ii", "долгий [iː] — краткий [ɪ]", [("sheep", "ship"), ("feel", "fill"), ("seat", "sit"), ("cheap", "chip"), ("sleep", "slip"), ("heat", "hit")]),
 ("ae_e", "[æ] bad — [e] bed", [("bad", "bed"), ("man", "men"), ("sat", "set"), ("pan", "pen"), ("bag", "beg"), ("land", "lend")]),
 ("ae_uh", "[æ] cap — [ʌ] cup", [("cap", "cup"), ("cat", "cut"), ("hat", "hut"), ("match", "much"), ("ran", "run"), ("bag", "bug")]),
 ("th_s", "[θ] think — [s] sink", [("think", "sink"), ("thick", "sick"), ("mouth", "mouse"), ("path", "pass"), ("thumb", "sum"), ("faith", "face")]),
 ("th_t", "[θ] three — [t] tree", [("three", "tree"), ("thin", "tin"), ("thank", "tank"), ("both", "boat"), ("thought", "taught"), ("theme", "team")]),
 ("w_v", "[w] wet — [v] vet", [("wet", "vet"), ("west", "vest"), ("wine", "vine"), ("wheel", "veal"), ("worse", "verse"), ("while", "vile")]),
 ("final", "звонкий — глухой в конце слова", [("bed", "bet"), ("card", "cart"), ("need", "neat"), ("ride", "right"), ("bag", "back"), ("prize", "price")]),
 ("ur_or", "[ɜː] work — [ɔː] walk", [("work", "walk"), ("firm", "form"), ("bird", "board"), ("shirt", "short"), ("burn", "born"), ("word", "ward")]),
 ("n_ng", "[n] sin — [ŋ] sing", [("sin", "sing"), ("thin", "thing"), ("ban", "bang"), ("ran", "rang"), ("win", "wing"), ("ton", "tongue")]),
]
PV = [("f-uk", "en-GB-SoniaNeural"), ("m-uk", "en-GB-RyanNeural"), ("f-us", "en-US-AvaNeural"), ("m-us", "en-US-AndrewNeural"),
      ("f-au", "en-AU-NatashaNeural"), ("m-au", "en-AU-WilliamMultilingualNeural"), ("m-ca", "en-CA-LiamNeural"), ("f-us", "en-US-EmmaNeural"),
      ("m-ie", "en-IE-ConnorNeural"), ("f-ca", "en-CA-ClaraNeural")]
n = 0
for ci, (c, label, pairs) in enumerate(PAIRS):
    for pi, (w1, w2) in enumerate(pairs):
        for k in range(3):
            tag, voice = PV[(ci * 7 + pi * 3 + k) % len(PV)]
            ids = [f"pair{n + 1:03d}", f"pair{n + 2:03d}"]
            for j, w in enumerate((w1, w2)):
                out.append({"id": ids[j], "kind": "pair", "level": "A2", "v": tag, "voice": voice, "say": w, "a": [w], "o": [w1, w2],
                            "mate": ids[1 - j], "c": c, "cl": label, "ru": "Какое слово прозвучало?", "rate": "+0%"})
            n += 2

# business listening: 1000 exercises from content/business/*.txt (see content/business/FORMAT.md)
FUNCS = {"agree": "Согласие", "disagree": "Вежливое несогласие", "clarify": "Просьба уточнить", "suggest": "Предложение идеи",
         "decline": "Вежливый отказ", "postpone": "Перенос / отсрочка", "apologise": "Извинение", "complain": "Жалоба",
         "interrupt": "Вежливо перебить", "summarise": "Подведение итогов", "confirm": "Подтверждение договорённости",
         "request": "Просьба", "offer": "Предложение помощи", "thank": "Благодарность", "badnews": "Плохая новость",
         "topic": "Смена темы", "opinion": "Мнение", "check": "Проверка понимания"}
BRATE = {"A2": "-8%", "B1": "+0%", "B2": "+5%"}
BV = {"A2": CLEAR, "B1": VOICES, "B2": VOICES}
BUS = Path(__file__).with_name("business")
def bus_lines(name):
    lvl = "B1"
    for raw in (BUS / name).read_text(encoding="utf-8").splitlines():
        if raw.startswith("# "): lvl = raw[2:].strip(); continue
        if raw.strip(): yield lvl, [x.strip() for x in raw.split("||")]
BR = random.Random(7)
def badd(kind, lvl, say, a, ru, **kw):
    n = sum(1 for d in out if d["kind"] == kind) + 1
    out.append({"id": f"{kind}{n:03d}", "kind": kind, "level": lvl, "v": BR.choice(BV[lvl]), "say": say, "a": a, "ru": ru,
                "rate": BRATE[lvl], **kw})
keys = list(FUNCS)
for lvl, (u, k) in bus_lines("func.txt"):
    assert k in FUNCS, k
    others = BR.sample([x for x in keys if x != k], 2)
    badd("bfunc", lvl, u, [FUNCS[k]], "Что делает говорящий?", o=[FUNCS[k]] + [FUNCS[x] for x in others])
for lvl, (u, right, *wrong) in bus_lines("meaning.txt"):
    badd("bmean", lvl, u, [right], "Что на самом деле имеется в виду?", o=[right, *wrong])
for lvl, (u, q, right, *wrong) in bus_lines("action.txt"):
    badd("bact", lvl, u, [right], q, o=[right, *wrong])
for lvl, (u, right, *wrong) in bus_lines("reply.txt"):
    badd("breply", lvl, u, [right], "Выберите лучший ответ на реплику", o=[right, *wrong])
for lvl, (u,) in bus_lines("dict.txt"):
    badd("bdict", lvl, u, [u], "Запишите фразу полностью")

Path(__file__).with_name("drills.json").write_text(json.dumps(out, ensure_ascii=False, indent=0))
from collections import Counter
print(len(out), Counter(d["kind"] for d in out))
