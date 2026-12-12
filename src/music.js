// Background music via Suno's official embed player (the song stays hosted on Suno).
// Browsers and the cross-origin player don't allow sound to start on its own, so the
// visitor presses play inside the player. The dock can be closed; the choice is kept,
// and the "음악" button in the nav brings it back.
const SONG_ID = "98ee3992-5a15-46b4-aa4b-0b3a8076be21";
const KEY = "viewboard.music.dock";

export function setupMusic(slot, refreshIcons) {
  const dock = document.createElement("aside");
  dock.className = "music-dock";
  dock.setAttribute("aria-label", "배경음악");
  dock.innerHTML = `
    <div class="music-dock-head">
      <span>배경음악 · Suno</span>
      <button type="button" class="music-dock-close" aria-label="플레이어 닫기"><i data-lucide="x" width="14" height="14"></i></button>
    </div>
    <iframe title="Morning Clarity — Suno 플레이어" loading="lazy" allow="autoplay; encrypted-media" src="https://suno.com/embed/${SONG_ID}"></iframe>`;
  document.body.append(dock);

  slot.innerHTML = `<button class="music-btn" type="button" aria-pressed="true" aria-label="배경음악 플레이어 열기/닫기"><i data-lucide="music-2" width="14" height="14"></i><span>음악</span></button>`;
  const btn = slot.firstElementChild;

  const show = (on) => {
    dock.hidden = !on;
    btn.setAttribute("aria-pressed", on);
    localStorage.setItem(KEY, on ? "open" : "closed");
  };
  dock.querySelector(".music-dock-close").addEventListener("click", () => show(false));
  btn.addEventListener("click", () => show(dock.hidden));
  show(localStorage.getItem(KEY) !== "closed");
  refreshIcons();
}
