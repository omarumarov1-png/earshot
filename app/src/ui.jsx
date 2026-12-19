// Shared visual pieces: photo banners and the animated brand mark.
export const IMG = {
  hero: "img/hero.webp", micro: "img/micro.webp", dialogue: "img/dialogue.webp", talk: "img/talk.webp", meeting: "img/meeting.webp",
  lecture: "img/lecture.webp", numbers: "img/numbers.webp", sound: "img/sound.webp", business: "img/business.webp",
  speak: "img/speak.webp", teach: "img/teach.webp", progress: "img/progress.webp", phone: "img/phone.webp",
  boardroom: "img/boardroom.webp", cowork: "img/cowork.webp",
  podcast: "img/podcast.webp", news: "img/news.webp", debate: "img/debate.webp",
};
export function Mark({ live }) {
  return <span className={"mark" + (live ? " live" : "")} aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ "--i": i }} />)}</span>;
}
export function Banner({ img, kicker, title, sub, children, tall }) {
  return <header className={"banner" + (tall ? " tall" : "")}>
    <img src={img} alt="" loading="lazy" decoding="async" />
    <div className="banner-in">
      {kicker && <span className="kicker">{kicker}</span>}
      {title && <h1>{title}</h1>}
      {sub && <p>{sub}</p>}
      {children}
    </div>
  </header>;
}
