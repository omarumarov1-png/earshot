# Episode format (content/episodes/*.txt)

Episodes are separated by a line `===`. Each has three parts separated by `--`:

```
id: a2-biz-01
level: A2                      # A2 | B1 | B2 | C1 | C2
area: business                 # business | general
format: micro                  # micro (2–4 lines) | dialogue | talk (monologue) | podcast | news | meeting (3–4 people) | lecture | debate
title: Visitor at reception
ru: Посетитель на ресепшене
setting: A visitor arrives at an office for a meeting.
--
Receptionist [f-uk]: Good morning. How can I help you?
Visitor [m-us]: Hi, I have a meeting with Ms Clarke at ten.
--
vocab: appointment = встреча (по записи) | badge = пропуск
gist: Why is the visitor here? | *He has a meeting | He wants a job | He is delivering a parcel
mcq: Who is he meeting? | *Ms Clarke | Mr Clark | Ms Park  #2
tf: The meeting is at eleven. | F  #2
gap: The meeting is at [[ten|10|10:00|ten o'clock]].  #2
dict: 2, 5
```

- Voice tags: f-/m- + uk, us, au, in, ie, za, ca, sg (no f-ie: that voice returns no audio).
- `*` marks the right option (options are shuffled in the app).
- `#n` = transcript line (1-based) where the answer is heard. Required for mcq/tf/gap.
- `[[a|b]]` = gap answer with accepted variants.
- `dict:` = lines used for dictation (keep them 5–14 words).
- Numbers, names and references are written the way they are SHOWN in the transcript;
  scripts/tts.py turns them into what is SAID (phone numbers digit by digit, spelled names letter by letter, emails).

## Progression (file order = learning order)
01–02 A2 micro exchanges (2–4 lines) → 03 A2 short dialogues (6–8) → 04 B1 dialogues (10–14) →
05 B1 talks (voicemail, announcement, briefing) → 06 B2 business meetings (20–30 lines, 3–4 speakers) →
07 B2 lectures / presentations (long monologue).
Files with a letter suffix (03b, 04b, 05b, 05c, 06b) slot in after their number. Then 07 C1 podcasts → 08 C1 meetings →
09 C1 lectures → 10 C2 debates → 11 C2 lectures. C1/C2 questions test stance, implication and attitude, not just facts.
TTS pace: A2 -12%, B1 -5%, B2 0, C1 +4%, C2 +8%. tts.py skips finished items unless run with --force. Questions scale: 2 details for ≤6 lines, 4 for ≤14, 6 above.

## Other languages (Arabic, Italian)
Same files and fields, plus `lang: ar` or `lang: it` in the header. Files: 20–24 Italian, 90–94 Arabic.
- Every transcript line ends with its English translation: `Khalid [m-sa]: صباح الخير. || Good morning.`
- `title`, `ru`, `setting`, questions, options and vocab glosses are in English; only lines and vocab words are in the language.
- Levels also include A1, A1+ and A2+.
- Voices: Arabic f-/m-sa, f-/m-jo, f-/m-ae, f-eg, m-lb (one voice each, so two speakers need different tags); Italian f-it, m-it (two voices each).
- Every vocab word must occur in the transcript. Arabic lines contain no Latin letters or digits: write numbers as words.
- Arabic dictation is "tap the words in order" (dict lines of 2–16 words); Italian is typed, accents are not checked.
