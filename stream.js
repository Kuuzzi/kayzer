const API_BASE = "https://api.themoviedb.org/3";
const API_KEY  = "a080860efc8d087144438676ae848c27"; // same working key as index.js
const IMG_BASE = "https://image.tmdb.org/t/p/w500";
const WL_KEY   = "kayzer_watchlist";
const CW_KEY   = "kayzer_continue";
const THEME_KEY = "kayzer_theme";
const FONT_KEY  = "kayzer_font";

function esc(s){ return String(s).replace(/[&<>"']/g, c => (
  {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function normalize(raw){
  return { id:raw.id, title:raw.title||raw.name||"Untitled",
    year:(raw.release_date||raw.first_air_date||"").slice(0,4),
    poster:raw.poster_path?IMG_BASE+raw.poster_path:null,
    rating:raw.vote_average, overview:raw.overview||"No description.",
    type:raw.title?'movie':'tv' };
}

async function api(path, params={}){
  const url = new URL(API_BASE + path);
  url.searchParams.set("api_key", API_KEY);
  for (const k in params) url.searchParams.set(k, params[k]);
  const r = await fetch(url);
  if(!r.ok) throw new Error("API " + r.status);
  return r.json();
}

document.documentElement.setAttribute("data-theme", localStorage.getItem(THEME_KEY) || "dark");
document.documentElement.style.setProperty("--font-scale", parseFloat(localStorage.getItem(FONT_KEY)) || 1);

const PROVIDERS = [
  { name: "Stream #1",
    movie: id => `https://vidlink.pro/movie/${id}?primaryColor=ff4d5a&autoplay=false`,
    tv: (id,s,e) => `https://vidlink.pro/tv/${id}/${s}/${e}?primaryColor=ff4d5a&autoplay=false` },
  { name: "Stream #2",
    movie: id => `https://vidsrc.sh/embed/movie/${id}`,
    tv: (id,s,e) => `https://vidsrc.sh/embed/tv/${id}/${s}/${e}` },
  { name: "Stream #3",
    movie: id => `https://vidsrc.cc/v2/embed/movie/${id}`,
    tv: (id,s,e) => `https://vidsrc.cc/v2/embed/tv/${id}/${s}/${e}` },
  { name: "Stream #4",
    movie: id => `https://vidsrc.to/embed/movie/${id}`,
    tv: (id,s,e) => `https://vidsrc.to/embed/tv/${id}/${s}/${e}` },
  { name: "Stream #5",
    movie: id => `https://2embed.cc/embed/${id}`,
    tv: (id,s,e) => `https://2embed.cc/embedtv/${id}&s=${s}&e=${e}` },
];

const params    = new URLSearchParams(window.location.search);
const mediaId   = params.get('id');
const mediaType = params.get('type') || 'movie';

const $playerFrame = document.getElementById("playerFrame");
const $sourceBar   = document.getElementById("sourceBar");
const $recRail     = document.getElementById("recRail");
const $recWrap     = document.getElementById("recRailWrap");
const $topRail     = document.getElementById("topRail");
const $form        = document.getElementById("searchForm");
const $q           = document.getElementById("q");
const $backToTop   = document.getElementById("backToTop");
const $tvBar       = document.getElementById("tvBar");
const $seasonSel   = document.getElementById("seasonSel");
const $episodeIn   = document.getElementById("episodeInput");
const $episodeGo   = document.getElementById("episodeGo");
const $miniPlayer  = document.getElementById("miniPlayer");
const $miniContent = document.getElementById("miniContent");
const $miniClose   = document.getElementById("miniClose");
const $actions     = document.getElementById("actions");
const $themeBtn    = document.getElementById("themeBtn");
const $fontBtn     = document.getElementById("fontBtn");
const $dlModal     = document.getElementById("dlModal");
const $dlClose     = document.getElementById("dlClose");
const $dlTitle     = document.getElementById("dlModalTitle");
const $dlLink      = document.getElementById("dlModalLink");
const $trailerModal = document.getElementById("trailerModal");
const $trailerClose = document.getElementById("trailerClose");
const $trailerWrap  = document.getElementById("trailerFrameWrap");
const $castRow      = document.getElementById("castRow");
const $castStrip    = document.getElementById("castStrip");
const $providersRow = document.getElementById("providersRow");
const $providersStrip = document.getElementById("providersStrip");

let currentProvider = 0;
let currentSeason = 1, currentEpisode = 1;
let miniActive = false;

function loadWL(){ try{return JSON.parse(localStorage.getItem(WL_KEY))||[]}catch{return[]} }
function saveWL(l){ localStorage.setItem(WL_KEY, JSON.stringify(l)) }
function toggleWL(m){
  const list = loadWL();
  const idx = list.findIndex(x=>x.id===m.id);
  if(idx>=0) list.splice(idx,1); else list.push({id:m.id,title:m.title,year:m.year,poster:m.poster,type:m.type});
  saveWL(list); return idx<0;
}
function isWL(id){ return loadWL().some(x=>x.id===id) }
function addCW(m){
  let list = JSON.parse(localStorage.getItem(CW_KEY)) || [];
  list = list.filter(x=>x.id!==m.id);
  list.unshift({id:m.id,title:m.title,year:m.year,poster:m.poster,type:m.type,ts:Date.now(),progress:0});
  localStorage.setItem(CW_KEY, JSON.stringify(list.slice(0,10)));
}

function renderPlayer(){
  if(!mediaId) return;
  const p = PROVIDERS[currentProvider];
  let url = mediaType === 'tv' ? p.tv(mediaId, currentSeason, currentEpisode) : p.movie(mediaId);
  $playerFrame.innerHTML = `
    <iframe id="playerIframe" src="${url}" allowfullscreen allow="autoplay; fullscreen"></iframe>`;
  document.querySelectorAll("#sourceBar button").forEach((b,i) => {
    b.classList.toggle("active", i === currentProvider);
  });
}

function buildSourceBar(){
  $sourceBar.innerHTML = "";
  PROVIDERS.forEach((p, i) => {
    const btn = document.createElement("button");
    btn.textContent = p.name;
    btn.addEventListener("click", () => { currentProvider = i; renderPlayer(); });
    $sourceBar.appendChild(btn);
  });
}

async function buildTVBar(){
  if(mediaType !== 'tv'){ $tvBar.hidden = true; return; }
  $tvBar.hidden = false;
  try{
    const d = await api(`/tv/${mediaId}`);
    const seasons = (d.seasons || []).filter(s => s.season_number > 0);
    $seasonSel.innerHTML = seasons.map(s =>
      `<option value="${s.season_number}">Season ${s.season_number}</option>`).join("");
    currentSeason = seasons[0]?.season_number || 1;
    $seasonSel.value = currentSeason;
    $seasonSel.addEventListener("change", () => {
      currentSeason = Number($seasonSel.value);
      currentEpisode = 1;
      $episodeIn.value = 1;
      renderPlayer();
    });
    $episodeGo.addEventListener("click", () => {
      currentEpisode = Math.max(1, Number($episodeIn.value) || 1);
      renderPlayer();
    });
  }catch(e){ console.error(e); }
}

function findDownload(m){
  if(typeof DOWNLOADS === "undefined" || !Array.isArray(DOWNLOADS)) return null;
  const norm = (str) => (str || "").trim().toLowerCase();
  const target = norm(m.title);
  return DOWNLOADS.find(d => {
    const tMatch = norm(d.title) === target;
    const yMatch = !d.year || !m.year || String(d.year) === String(m.year);
    return tMatch && yMatch;
  }) || null;
}

async function loadExtras(){
  try{
    // Credits (cast + crew)
    const credits = await api(`/${mediaType}/${mediaId}/credits`).catch(() => null);

    if(credits){
      // Cast
      if(credits.cast && credits.cast.length){
        $castStrip.innerHTML = credits.cast.slice(0, 12).map(c => `
          <div class="cast-card">
            ${c.profile_path
              ? `<img src="${IMG_BASE}${c.profile_path}" alt="" loading="lazy">`
              : `<div style="width:90px;height:120px;background:var(--skeleton);border-radius:8px"></div>`}
            <div class="name">${esc(c.name)}</div>
            <div class="role">${esc(c.character || "")}</div>
          </div>`).join("");
        $castRow.hidden = false;

        const starsStr = credits.cast.slice(0, 5).map(c => c.name).join(", ");
        document.getElementById("iStars").textContent = starsStr || "—";
      }

      // Director / Creator
      if(credits.crew && credits.crew.length){
        let director = credits.crew.find(c => c.job === "Director");
        if(!director && mediaType === "tv"){
          // For TV shows, fall back to Creator / Executive Producer
          director = credits.crew.find(c => c.job === "Creator" || c.job === "Executive Producer");
        }
        if(director){
          document.getElementById("iDirector").textContent = director.name;
        }
      }
    }

    // Trailer
    const videos = await api(`/${mediaType}/${mediaId}/videos`).catch(() => null);
    if(videos && videos.results){
      const tr = videos.results.find(v => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser"));
      if(tr) window._trailerKey = tr.key;
    }

    // Watch providers
    const providers = await api(`/${mediaType}/${mediaId}/watch/providers`).catch(() => null);
    if(providers && providers.results && providers.results.US){
      const p = providers.results.US;
      const all = [...(p.flatrate||[]), ...(p.free||[]), ...(p.rent||[]), ...(p.buy||[])].slice(0, 8);
      if(all.length){
        $providersStrip.innerHTML = all.map(x => `
          <div class="provider-card">
            ${x.logo_path ? `<img src="https://image.tmdb.org/t/p/w92${x.logo_path}" alt="">` : ''}
            ${esc(x.provider_name)}
          </div>`).join("");
        $providersRow.hidden = false;
      }
    }
  }catch(e){
    console.error("loadExtras error:", e);
  }
}

function openTrailer(){
  if(!window._trailerKey) return;
  $trailerWrap.innerHTML = `<iframe src="https://www.youtube.com/embed/${window._trailerKey}?autoplay=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
  $trailerModal.hidden = false;
}
$trailerClose.addEventListener("click", () => {
  $trailerModal.hidden = true;
  $trailerWrap.innerHTML = "";
});
$trailerModal.addEventListener("click", e => {
  if(e.target === $trailerModal){
    $trailerModal.hidden = true;
    $trailerWrap.innerHTML = "";
  }
});

async function loadDetails(){
  try{
    const d = await api(`/${mediaType}/${mediaId}`);
    const m = normalize(d);

    // Add to Continue Watching with correct poster
    addCW(m);

    // Title + basic meta
    document.getElementById("wTitle").textContent = m.title;

    let runtimeText = "";
    if(mediaType === "movie" && d.runtime){
      runtimeText = ` · ${d.runtime} min`;
    } else if(mediaType === "tv" && d.episode_run_time && d.episode_run_time.length){
      runtimeText = ` · ${d.episode_run_time[0]} min/ep`;
    }

    document.getElementById("wSub").textContent =
      `${m.year || "—"}${m.rating ? " · ★ " + Number(m.rating).toFixed(1) : ""}${runtimeText}`;

    if(d.tagline){
      document.getElementById("wTagline").textContent = `"${d.tagline}"`;
    }

    document.getElementById("wOverview").textContent = d.overview || m.overview;

    // Info table
    const genresStr = (d.genres || []).map(g => g.name).join(", ");
    document.getElementById("iGenre").textContent = genresStr || "—";

    document.getElementById("iRelease").textContent =
      (d.release_date || d.first_air_date) || "—";

    // Duration
    if(mediaType === "movie" && d.runtime){
      document.getElementById("iDuration").textContent = `${d.runtime} min`;
    } else if(mediaType === "tv" && d.episode_run_time && d.episode_run_time.length){
      document.getElementById("iDuration").textContent = `${d.episode_run_time[0]} min / episode`;
    } else {
      document.getElementById("iDuration").textContent = "—";
    }

    // Country
    let countries = "";
    if(d.production_countries && d.production_countries.length){
      countries = d.production_countries.map(c => c.name).join(", ");
    } else if(d.origin_country && d.origin_country.length){
      countries = d.origin_country.join(", ");
    }
    document.getElementById("iCountry").textContent = countries || "—";

    // Stars & Director are filled in loadExtras (credits call)

    // Action buttons
    const saved = isWL(m.id);
    const dl = findDownload(m);

    $actions.innerHTML = `
      <button class="action-btn ${saved ? 'active' : ''}" id="wlBtn">
        ${saved ? '✓ In Watchlist' : '+ Add to Watchlist'}
      </button>
      <button class="action-btn" id="shareBtn">↗ Share</button>
      <button class="action-btn" id="trailerBtn">▶ Trailer</button>
      ${dl
        ? `<button class="action-btn" id="dlBtn">⬇ Download</button>`
        : `<button class="action-btn" id="dlBtn" disabled title="No download link added yet">⬇ Download (Not Available)</button>`
      }`;

    document.getElementById("wlBtn").addEventListener("click", e => {
      const added = toggleWL(m);
      e.target.classList.toggle("active", added);
      e.target.textContent = added ? '✓ In Watchlist' : '+ Add to Watchlist';
    });

    document.getElementById("shareBtn").addEventListener("click", async () => {
      const url = window.location.href;
      try{
        await navigator.clipboard.writeText(url);
        const btn = document.getElementById("shareBtn");
        btn.textContent = "✓ Copied!";
        setTimeout(() => btn.textContent = "↗ Share", 1500);
      }catch{
        prompt("Copy this link:", url);
      }
    });

    document.getElementById("trailerBtn").addEventListener("click", openTrailer);

    if(dl){
      document.getElementById("dlBtn").addEventListener("click", () => {
        $dlTitle.textContent = `${m.title}${m.year ? ' (' + m.year + ')' : ''}`;
        $dlLink.href = dl.link;
        $dlModal.hidden = false;
      });
    }

    // Load cast, director, trailer key, providers
    await loadExtras();

  }catch(e){
    console.error("loadDetails error:", e);
    document.getElementById("wTitle").textContent = "Error loading details";
    document.getElementById("wOverview").textContent = e.message;
  }
}

$dlClose.addEventListener("click", () => $dlModal.hidden = true);
$dlModal.addEventListener("click", e => {
  if(e.target === $dlModal) $dlModal.hidden = true;
});
document.addEventListener("keydown", e => {
  if(e.key === "Escape"){
    $dlModal.hidden = true;
    $trailerModal.hidden = true;
    $trailerWrap.innerHTML = "";
  }
});

function skeletonRail(n = 8){
  $topRail.innerHTML = "";
  $topRail.classList.add("skeleton-row");
  for(let i = 0; i < n; i++){
    const s = document.createElement("div");
    s.className = "skeleton-card";
    $topRail.appendChild(s);
  }
}
function skeletonRec(n = 6){
  $recRail.innerHTML = "";
  $recWrap.classList.add("skeleton-rail");
  for(let i = 0; i < n; i++){
    const s = document.createElement("div");
    s.className = "rec-skel";
    s.innerHTML = `<div class="thumb"></div><div class="lines"><div></div><div></div></div>`;
    $recRail.appendChild(s);
  }
}

async function loadRails(){
  skeletonRec(6);
  skeletonRail(8);

  try{
    const [recs, top] = await Promise.all([
      api(`/${mediaType}/${mediaId}/recommendations`).catch(() => ({ results: [] })),
      api("/movie/top_rated", { page: 1 }).catch(() => ({ results: [] })),
    ]);

    renderRecRail((recs.results || []).slice(0, 12).map(normalize));
    renderTopRail((top.results || []).slice(0, 15).map(normalize));
  }catch(e){
    console.error("loadRails error:", e);
  }
}

function renderRecRail(items){
  $recWrap.classList.remove("skeleton-rail");
  if(!items.length){
    $recRail.innerHTML = `<div style="color:var(--dim);font-size:13px;padding:8px">No recommendations.</div>`;
    return;
  }
  $recRail.innerHTML = "";
  items.forEach(m => {
    const el = document.createElement("div");
    el.className = "rec-item";
    el.innerHTML = `
      ${m.poster
        ? `<img loading="lazy" src="${m.poster}" alt="">`
        : `<div style="width:44px;height:66px;background:var(--skeleton);border-radius:6px"></div>`}
      <div class="meta">
        <div class="t">${esc(m.title)}</div>
        <div class="y">${m.year || "—"}</div>
      </div>`;
    el.addEventListener("click", () => {
      addCW(m);
      window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
    });
    $recRail.appendChild(el);
  });
}

function renderTopRail(items){
  $topRail.classList.remove("skeleton-row");
  if(!items.length){
    $topRail.innerHTML = "";
    return;
  }
  $topRail.innerHTML = "";
  items.forEach(m => {
    const el = document.createElement("div");
    el.className = "strip-card";
    el.innerHTML = `
      ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">` : ``}
      <div class="t">${esc(m.title)}</div>
      <div class="y">${m.year || "—"}</div>`;
    el.addEventListener("click", () => {
      addCW(m);
      window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
    });
    $topRail.appendChild(el);
  });
}

window.addEventListener("scroll", () => {
  $backToTop.classList.toggle("visible", window.scrollY > 400);

  if(!mediaId) return;
  const shouldMini = window.scrollY > 800 && !miniActive;
  if(shouldMini){
    miniActive = true;
    $miniPlayer.hidden = false;
    const iframe = document.getElementById("playerIframe");
    if(iframe){
      $miniContent.innerHTML = `<iframe src="${iframe.src}" allowfullscreen allow="autoplay"></iframe>`;
    }
  }
});
$miniClose.addEventListener("click", () => {
  miniActive = false;
  $miniPlayer.hidden = true;
  $miniContent.innerHTML = "";
});

$form.addEventListener("submit", e => {
  e.preventDefault();
  window.location.href = `index.html?q=${encodeURIComponent($q.value.trim())}`;
});
$backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

$themeBtn.addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-theme");
  const next = cur === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(THEME_KEY, next);
  $themeBtn.textContent = next === "light" ? "☾" : "☀";
});
$fontBtn.addEventListener("click", () => {
  let f = parseFloat(localStorage.getItem(FONT_KEY)) || 1;
  f = f >= 1.25 ? 0.9 : f + 0.1;
  localStorage.setItem(FONT_KEY, f);
  document.documentElement.style.setProperty("--font-scale", f);
});

async function init(){
  if(!mediaId){
    $playerFrame.innerHTML = `<div class="player-placeholder">No movie selected.</div>`;
    return;
  }
  buildSourceBar();
  renderPlayer();
  await buildTVBar();
  await loadDetails();   // fills Genre, Release, Duration, Country + calls loadExtras for Stars/Director
  await loadRails();     // Recommended + Top Rated
}
init();

$themeBtn.textContent = document.documentElement.getAttribute("data-theme") === "light" ? "☾" : "☀";
