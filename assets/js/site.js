// Razvan Stancu - personal site. Renders the game cards and the GitHub repositories.
// A game card gets "Play in browser" when games/<slug>/build.json exists (made by tools/build_games.py), and an
// embedded video when it has a YouTube id (the player loads only on click, from youtube-nocookie.com).

const GITHUB_USER = "razvanstancu13";

const GAMES = [
  {
    slug: "dachshund-dash", title: "Dachshund Dash", year: "2026",
    text: "Side-view 3D endless runner: a black & tan dachshund dashing through night streets, alleys and backyards. Every model, texture and sound was generated with my local asset pipeline.",
    tags: ["Unity 6", "URP", "Mobile + Web", "Procedural assets"],
    controls: "<b>Arrows</b> jump, crouch, change lane · <b>Esc</b> pause · <b>Tab</b> camera",
    image: "assets/img/games/dachshund-dash.jpg", repo: "dachshund-dash", video: "",
  },
  {
    slug: "the-stillness", title: "The Stillness", year: "In development",
    text: "Isometric survival-horror in a northern forest: a grieving man, his late wife's dog and a village that keeps a secret. Fishing, farming and foraging by day; dread by night. Drawn in a hand-made pencil style, and it never confirms what is real.",
    tags: ["Unity 6", "Pencil shader", "Survival horror", "Story-driven"],
    controls: "",
    image: "", repo: "", video: "f352O-0ZIik", heavy: true, badge: "IN DEVELOPMENT",
  },
  {
    slug: "clearings", kind: "prototype", title: "Clearings", year: "2026",
    text: "Outdoor adventure through forest levels, with treasure and danger waiting in the clearings. Built on NoAsset, my framework where every mesh, texture, sound, effect and level is generated at runtime from code and data, with no imported assets at all.",
    tags: ["Unity 6", "NoAsset framework", "Procedural", "Adventure"],
    controls: "",
    image: "", repo: "", video: "T_CNysp-uyo", heavy: true,
  },
  {
    slug: "great-heist-auto", kind: "prototype", title: "Great Heist Auto", year: "2026",
    text: "Realistic third-person arena shooter with driving, in a procedurally built city. Every model, texture, sound, music track and the menu video comes from my local asset generation pipeline.",
    tags: ["Unity 6", "URP", "Procedural city", "Vehicles"],
    controls: "",
    image: "assets/img/games/great-heist-auto.jpg", repo: "great-heist-auto", video: "VmeGnhYK64s",
    heavy: true,
  },
  {
    slug: "battle-blood", kind: "prototype", title: "Battle Blood", year: "2026",
    text: "Realistic medieval battle: 400 against 400 on new ground every time. Command the blue army from above, or drop into the fight as any one of its soldiers.",
    tags: ["Unity 6", "URP", "Large-scale AI", "Playables animation"],
    controls: "",
    image: "assets/img/games/battle-blood.jpg", repo: "battle-blood", video: "xMJvIb8ozG0",
    heavy: true,
  },
  {
    slug: "nils-adventure", kind: "prototype", title: "Nil's Adventure", year: "2009",
    text: "A point-and-click adventure demo I made in 2009 with Adventure Game Studio: hand-drawn rooms, a guitar-shaped inventory and a dog for a boss. Ported to Unity so it plays in the browser, with all 13 rooms of the original, new music and a new ending that makes it finishable.",
    tags: ["Adventure Game Studio", "Unity port", "Point & click"],
    controls: "<b>Left click</b> walk, use · <b>Right click</b> look · <b>Tab</b> inventory · <b>Esc</b> menu · <b>F5 / F7</b> save / load",
    image: "assets/img/games/nils-adventure.jpg", repo: "", video: "",
  },
  {
    slug: "bipolar-bear-remastered", title: "Bipolar Bear Remastered", year: "2026",
    text: "A 3D remaster of my 2014 game-jam winner. The bear's mood changes every few seconds and each mood brings a different ability. Same level and physics, every visual and sound remade.",
    tags: ["Unity 6", "Remaster", "Platformer"],
    controls: "<b>A / D</b> walk · <b>W</b> jump · <b>Space</b> mood ability · <b>Enter</b> pill · <b>Ctrl</b> pill ability",
    image: "assets/img/games/bipolar-bear-remastered.jpg", repo: "bipolar-bear-remastered", video: "",
  },
  {
    slug: "bipolar-bear", title: "Bipolar Bear", year: "2014",
    text: "Grand prize winner at the Ubisoft Bucharest Game Jam 2014: a 2D platformer made in 27 hours by a team of three: a game designer, a graphic designer and me as the programmer.",
    tags: ["Unity", "Game jam", "2D platformer"],
    controls: "<b>A / D</b> walk · <b>W</b> jump · <b>Space</b> mood ability · <b>Enter</b> pill · <b>Ctrl</b> pill ability",
    image: "assets/img/games/bipolar-bear.jpg", repo: "bipolar-bear", video: "", award: "GRAND PRIZE",
  },
  {
    slug: "twis-time", title: "TwisTime", year: "2012",
    text: "A match-3 game for iOS that I developed professionally at App Mobile Studio in 2012, where it was live on the App Store for a year. Restored to run on today's Unity.",
    tags: ["Unity", "Mobile", "Touch"],
    controls: "<b>Mouse / touch</b>",
    image: "assets/img/games/twis-time.jpg", repo: "twis-time", video: "",
  },
];

// Parked until it is more polished (Razvan, 2026-12-02): move back into GAMES, un-hide the repo, rebuild with
// tools/build_games.py cat-on-a-wire (enable it there) and remake its card image.
const PARKED = [  {
    slug: "cat-on-a-wire", kind: "prototype", title: "Cat on a Wire", year: "2016",
    text: "Game-jam platformer about a cat keeping its balance on a wire high above the city.",
    tags: ["Unity", "Game jam", "2D"],
    controls: "<b>A / D</b> move · <b>W</b> jump · <b>P / L</b> balance · <b>Space</b> action",
    image: "assets/img/games/cat-on-a-wire.jpg", repo: "cat-on-a-wire", video: "",
  }
];
const HIDDEN_REPOS = ["cat-on-a-wire"];

// "Other Works": older projects ported to run in the browser. A card gets "Open in browser" when
// works/<slug>/work.json exists (copied by tools/add_works.py).
const WORKS = [
  {
    slug: "iguana-photo-editor", title: "Iguana Photo Editor", year: "2010",
    text: "An online image editor I wrote as a Java applet for my graduation thesis, now ported to plain JavaScript so it runs in today's browsers. Resize, rotate, shear, edge detection, oil painting, colour correction, sepia, anaglyph and more, each one the original algorithm.",
    tags: ["Java applet", "JavaScript port", "Image processing", "Graduation thesis"],
    controls: "<b>Options &gt; Load Image</b> opens your own picture · <b>Ctrl+Z</b> undo · drag to select a crop",
    image: "assets/img/works/iguana-photo-editor.jpg",
  },
  {
    slug: "home3d", title: "Home 3D", year: "2026",
    text: "A 3D twin of my apartment that runs on Windows and Android: walk through the rooms, and every lamp, door, TV, air conditioner and sensor shows its live state from Home Assistant; tap one to switch it. Even the dog keeps its own daily routine. The model is exported from the smart-home dashboard I built, so the two always match.",
    tags: ["Unity 6", "Home Assistant", "Digital twin", "Windows + Android"],
    controls: "",
    image: "assets/img/works/home3d.jpg", poster: "assets/img/works/home3d.jpg", video: "elCnoNg2-Ns",
  },
];

// Shown when the GitHub API cannot be reached (rate limit, offline).
const REPO_FALLBACK = [
  { name: "dachshund-dash", description: "Mobile/Web game made with a custom local asset generation pipeline", language: "C#" },
  { name: "great-heist-auto", description: "1st/3rd person Action/Driving game made using local asset generation pipeline", language: "C#" },
  { name: "battle-blood", description: "Medieval Action/RTS game made using local asset generation pipeline", language: "C#" },
  { name: "bipolar-bear-remastered", description: "3D remaster of Bipolar Bear using custom local asset generation pipeline", language: "C#" },
  { name: "zha-custom-quirks", description: "Quirks for devices i couldn't find anywhere else", language: "Python" },
  { name: "bipolar-bear", description: "Winner of grand prize at Ubisoft Bucharest Game Jam 2014", language: "C#" },
  { name: "twis-time", description: "mobile game developed in 2012", language: "C#" },
  { name: "Unity3dUtils", description: "Extensions & Utility functions for Unity3d", language: "C#" },
];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function shotHtml(g) {
  const badge = g.award ? `<span class="badge award">★ ${esc(g.award)}</span>`
    : g.badge ? `<span class="badge">${esc(g.badge)}</span>`
    : (g.heavy ? `<span class="badge">VIDEO</span>` : "");
  if (g.video) {
    return `<button class="game-shot video" data-video="${esc(g.video)}" aria-label="Play the ${esc(g.title)} video">
      <img src="${g.poster ? esc(g.poster) : `https://i.ytimg.com/vi/${esc(g.video)}/hqdefault.jpg`}" alt="${esc(g.title)} video" loading="lazy">
      <span class="play-icon" aria-hidden="true">▶</span>${badge}</button>`;
  }
  return `<div class="game-shot">
    <img src="${esc(g.image)}" alt="${esc(g.title)} screenshot" loading="lazy" onerror="this.remove()">
    <div class="placeholder">${esc(g.title)}</div>${badge}</div>`;
}

function cardHtml(g) {
  return `
    <article class="game" id="game-${esc(g.slug)}">
      ${shotHtml(g)}
      <div class="game-body">
        <div class="game-head"><h3>${esc(g.title)}</h3><span class="year">${esc(g.year)}</span></div>
        <p>${esc(g.text)}</p>
        <div class="tags">${g.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        ${g.controls ? `<div class="controls">${g.controls}</div>` : ""}
        <div class="game-actions">
          <a class="btn small primary play" href="games/${esc(g.slug)}/" hidden>▶ Play in browser</a>
          ${g.repo ? `<a class="btn small" href="https://github.com/${GITHUB_USER}/${esc(g.repo)}" target="_blank" rel="noopener">Source code</a>` : ""}
          ${g.video ? `<a class="btn small" href="https://youtu.be/${esc(g.video)}" target="_blank" rel="noopener">YouTube</a>` : ""}
          ${g.heavy && !g.video ? `<span class="note">Desktop game - video coming</span>` : ""}
        </div>
      </div>
    </article>`;
}

function renderGames() {
  document.getElementById("game-list").innerHTML = GAMES.filter((g) => g.kind !== "prototype").map(cardHtml).join("");
  document.getElementById("prototype-list").innerHTML = GAMES.filter((g) => g.kind === "prototype").map(cardHtml).join("");
  const list = document.getElementById("games");

  // the placeholder hides behind a real screenshot once it loads
  list.querySelectorAll(".game-shot img").forEach((img) => img.addEventListener("load", () => {
    const ph = img.parentElement.querySelector(".placeholder");
    if (ph) ph.remove();
  }));

  // "Play" only where a build was published
  GAMES.forEach((g) => {
    fetch(`games/${g.slug}/build.json`, { method: "HEAD", cache: "no-store" })
      .then((r) => { if (r.ok) document.querySelector(`#game-${g.slug} .play`).hidden = false; })
      .catch(() => {});
  });

  bindVideos(list);
}

// videos: swap the thumbnail for the player on click
function bindVideos(list) {
  list.querySelectorAll(".game-shot.video").forEach((btn) => btn.addEventListener("click", () => {
    const id = btn.dataset.video;
    const frame = document.createElement("iframe");
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
    frame.title = btn.getAttribute("aria-label");
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    const box = document.createElement("div");
    box.className = "game-shot";
    box.appendChild(frame);
    btn.replaceWith(box);
  }));
}

function workHtml(w) {
  return `
    <article class="game" id="work-${esc(w.slug)}">
      ${shotHtml(w)}
      <div class="game-body">
        <div class="game-head"><h3>${esc(w.title)}</h3><span class="year">${esc(w.year)}</span></div>
        <p>${esc(w.text)}</p>
        <div class="tags">${w.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        ${w.controls ? `<div class="controls">${w.controls}</div>` : ""}
        <div class="game-actions">
          ${w.video ? "" : `<a class="btn small primary open" href="works/${esc(w.slug)}/" hidden>▶ Open in browser</a>`}
          ${w.video ? `<a class="btn small" href="https://youtu.be/${esc(w.video)}" target="_blank" rel="noopener">YouTube</a>` : ""}
          ${w.note ? `<span class="note">${esc(w.note)}</span>` : ""}
        </div>
      </div>
    </article>`;
}

function renderWorks() {
  const box = document.getElementById("work-list");
  box.innerHTML = WORKS.map(workHtml).join("");
  box.querySelectorAll(".game-shot img").forEach((img) => img.addEventListener("load", () => {
    const ph = img.parentElement.querySelector(".placeholder");
    if (ph) ph.remove();
  }));
  bindVideos(box);
  WORKS.filter((w) => !w.video && !w.note).forEach((w) => {
    fetch(`works/${w.slug}/work.json`, { method: "HEAD", cache: "no-store" })
      .then((r) => { if (r.ok) document.querySelector(`#work-${w.slug} .open`).hidden = false; })
      .catch(() => {});
  });
}

function repoCard(r) {
  const updated = r.pushed_at ? new Date(r.pushed_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "";
  return `<a class="repo" href="https://github.com/${GITHUB_USER}/${esc(r.name)}" target="_blank" rel="noopener">
    <strong>${esc(r.name)}</strong>
    <p>${esc(r.description || "")}</p>
    <div class="meta">${r.language ? `<span class="lang">${esc(r.language)}</span>` : ""}${updated ? `<span>Updated ${updated}</span>` : ""}</div>
  </a>`;
}

function renderRepos() {
  const box = document.getElementById("repo-list");
  const show = (repos) => { box.innerHTML = repos.map(repoCard).join(""); };
  fetch(`https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=pushed`)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((repos) => show(repos.filter((r) => !r.fork && r.name !== `${GITHUB_USER}.github.io` && !HIDDEN_REPOS.includes(r.name))))
    .catch(() => show(REPO_FALLBACK));
}

function photo() {
  // assets/img/photo.jpg (pencil portrait in The Stillness style, made with LAGP) replaces the RS monogram
  const img = new Image();
  img.onload = () => { const a = document.querySelector(".avatar"); a.innerHTML = ""; img.alt = "Razvan Stancu"; a.appendChild(img); };
  img.src = "assets/img/photo.jpg";
}

function konami() {
  const code = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let pos = 0;
  window.addEventListener("keydown", (e) => {
    pos = e.key === code[pos] ? pos + 1 : (e.key === code[0] ? 1 : 0);
    if (pos === code.length) { document.body.classList.toggle("party"); pos = 0; }
  });
}

document.getElementById("year").textContent = new Date().getFullYear();
renderGames();
renderWorks();
renderRepos();
photo();
konami();
