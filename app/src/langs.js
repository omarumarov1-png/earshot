// One entry per language track. Episodes carry `lang` (absent = English); drills and speaking units exist only for English.
export const LANGS = {
  en: { name: "Английский", own: "English", say: "en-GB", h1: "Понимать английский с первого раза",
    p: "Аудирование A2 → C2: от коротких фраз до новостей, дебатов и лекций. Прогноз, разбор по фразам, интервальные повторы." },
  it: { name: "Итальянский", own: "Italiano", say: "it-IT", h1: "Понимать итальянский на слух",
    p: "Аудирование A2+ → C2: от бара и вокзала до репортажей, лекций и дебатов. Вопросы и перевод каждой фразы — на английском.",
    tips: {
      link: ["Слитная речь", "Гласные на стыке слов сливаются: l'ho, c'era, un'altra, dell'anno. Слушайте фразу целиком, а не слово за словом."],
      nums: ["Цифры", "Обращайте внимание на слитные числа: ventotto (28), quarantatré (43), settantotto (78)."],
      lost: ["Структура", "Ловите связки: però (но), quindi (поэтому), invece (зато, напротив), infatti (действительно), purché (при условии что)."],
    } },
  ar: { name: "Арабский", own: "العربية", say: "ar-SA", h1: "Понимать арабский на слух",
    p: "Аудирование A1 → C1 на литературном арабском (فصحى): от коротких приветствий до новостей, лекций и дебатов. Вопросы и перевод каждой фразы — на английском.",
    tips: {
      link: ["Слитная речь", "Предлоги и союзы звучат слитно со словом: و، ف، ب، ل، ك, а «л» артикля часто не слышна: الشمس — «аш-шамс»."],
      nums: ["Цифры", "В арабском единицы называют раньше десятков: خمسة وعشرون — «пять и двадцать»."],
      lost: ["Структура", "Ловите связки: ثم (затем), لكن (но), لأن (потому что), أما (что касается), لذلك (поэтому)."],
    } },
};
// tips that do not depend on the language; the English ones in Episode.jsx link to English drills
export const COMMON_TIPS = {
  speed: ["Скорость", "Слушайте на 0.9×, затем на 1×, затем на 1.15×: «лестница скорости» приучает к темпу."],
  vocab: ["Слова", "Перед прослушиванием учите ключевые слова и делайте прогноз."],
  accent: ["Голоса", "Переслушайте эпизод через день: к новому голосу быстро привыкаешь."],
};
export const langOf = (e) => e?.lang || "en";
export const curLang = (st) => (LANGS[st.lang] ? st.lang : "en");
export const levelsOf = (eps) => ["A1", "A1+", "A2", "A2+", "B1", "B2", "C1", "C2"].filter((l) => eps.some((e) => e.level === l));
// review-deck items of one language (drill items are always English)
export const deckOf = (items, eps, lang) => { const by = new Map(eps.map((e) => [e.id, langOf(e)])); return items.filter((x) => (x.t === "line" ? by.get(x.ep) || "en" : "en") === lang); };
