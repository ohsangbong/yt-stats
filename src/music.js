// Background music. Browsers block sound autoplay until the visitor interacts,
// so we try to play on load, and if that is refused, start on the first click,
// key press or scroll. The nav button always pauses/resumes, and the choice is
// remembered.
const SRC = `${import.meta.env.BASE_URL}music/theme.mp3`;
const KEY = "viewboard.music";

export function setupMusic(slot, refreshIcons) {
  const audio = new Audio(SRC);
  audio.loop = true;
  audio.volume = 0.35;
  audio.preload = "auto";

  slot.innerHTML = `<button class="music-btn" type="button" aria-pressed="false" aria-label="배경음악 재생"><i data-lucide="play" width="14" height="14"></i><span>음악</span></button>`;
  const btn = slot.firstElementChild;
  const render = () => {
    const on = !audio.paused;
    btn.setAttribute("aria-pressed", on);
    btn.setAttribute("aria-label", on ? "배경음악 일시정지" : "배경음악 재생");
    btn.querySelector("i, svg").outerHTML = `<i data-lucide="${on ? "pause" : "play"}" width="14" height="14"></i>`;
    refreshIcons();
  };
  audio.addEventListener("play", render);
  audio.addEventListener("pause", render);
  audio.addEventListener("error", () => { slot.hidden = true; });

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    disarm();
    if (audio.paused) { localStorage.setItem(KEY, "on"); audio.play(); }
    else { localStorage.setItem(KEY, "off"); audio.pause(); }
  });

  const kick = () => { disarm(); audio.play().catch(() => {}); };
  const events = ["pointerdown", "keydown", "scroll", "touchstart"];
  const arm = () => events.forEach((e) => window.addEventListener(e, kick, { once: true, passive: true }));
  const disarm = () => events.forEach((e) => window.removeEventListener(e, kick));

  if (localStorage.getItem(KEY) !== "off") {
    audio.play().catch(arm);
  }
}
