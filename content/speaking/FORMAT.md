# Speaking units (content/speaking/*.txt → app/public/data/speaking.json)

Units are separated by a line `=== <id>`. Header lines, then the phrase bank, then `--`, then steps.

```
=== u01
level: A2
title: How's it going?
ru: Приветствия и small talk
voice: f-uk            model voice (what the learner imitates)
other: m-us            default voice for the partner's lines
intro: Русский текст на экране перед началом.

bank: Как дела? = How's it going? ; How are you doing? ; How's things?
--
echo: How's it going? | Как дела?                                  listen → repeat (+ record & compare)
chain: I'm doing / pretty well, / thanks for asking. | перевод     back-chaining: last chunk → … → whole
say: Неплохо, а у тебя? => Not bad, you? ; Pretty good, how about you?     RU → speak EN, any form accepted
reply: [m-au] How was your weekend? => Great, thanks. ; Pretty quiet. ~ подсказка   hear a line → answer
up(casual): I am fine, thank you. => I'm good, thanks. ; Pretty good.     make it casual/polite/formal/natural…
tf(question): You live near here. => Do you live near here?          grammar transformation at speed
pick: Ситуация по-русски => *Right phrase. | Wrong phrase. (почему) | Wrong. (почему)   choose the register, then say it
blitz: [f-us] Where are you from? => I'm from… ; I grew up in…     quick personal question, 10 s to answer
talk: 40 | Тема по-русски => I'm from ; I work as ; I'm really into   timed monologue, target phrases tick off
role: English title | Русское название                               role-play, learner is B
A [f-uk]: Hi, is this seat taken?
B: No, go ahead. ; No, help yourself. ~ Скажите, что место свободно
end
```

Alternatives are separated by ` ; `. The first form is the model (it gets audio and is shown first).
`~ text` at the end of a step is a Russian hint/note. `[voice]` before a partner line overrides `other`.
