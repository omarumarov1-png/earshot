# Episode format (content/episodes/*.txt)

Episodes are separated by a line `===`. Each has three parts separated by `--`:

```
id: a2-biz-01
level: A2                      # A2 | B1 | B2
area: business                 # business | general
format: micro                  # micro (2–4 lines) | dialogue | talk (monologue) | meeting (3–4 people) | lecture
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
07 B2 lectures / presentations (long monologue). Questions scale: 2 details for ≤6 lines, 4 for ≤14, 6 above.
