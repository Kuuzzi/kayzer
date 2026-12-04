/* ---------- POPUP (top-of-file, failsafe) ---------- */
(function initWelcome(){
  const KEY = "kayzer_welcome_v5";
  const show = () => {
    let modal = document.getElementById("welcomeModal");
    if(!modal){
      modal = document.createElement("div");
      modal.id = "welcomeModal";
      modal.className = "welcome-modal";
      modal.innerHTML = `
        <div class="welcome-sheet">
          <button class="welcome-close" id="welcomeClose">×</button>
          <div class="welcome-brand">Kay<span>zer</span></div>
          <h2>Welcome to Kayzer</h2>
          <p>Stream movies and TV shows free. Join our Telegram for updates.</p>
          <div class="welcome-actions">
            <a href="https://t.me/KayzerMov" target="_blank" rel="noopener" class="welcome-tg">Join Telegram</a>
            <a href="https://your-download-site.com" target="_blank" rel="noopener" class="welcome-dl">⬇ Download Movies Here</a>
          </div>
          <p class="welcome-credit">Powered by TMDB</p>
          <button class="welcome-skip" id="welcomeSkip">Maybe later</button>
        </div>`;
      document.body.appendChild(modal);
    }
    modal.hidden = false;
    const close = () => {
      modal.hidden = true;
      try { localStorage.setItem(KEY, "1"); } catch(e){}
    };
    document.getElementById("welcomeClose").onclick = close;
    document.getElementById("welcomeSkip").onclick = close;
    modal.onclick = (e) => { if(e.target === modal) close(); };
  };
  window.addEventListener("load", () => {
    let seen = false;
    try { seen = localStorage.getItem(KEY); } catch(e){}
    if(!seen) setTimeout(show, 400);
  });
})();

/* ---------- config ---------- */
const API_BASE = "https://api.themoviedb.org/3";
const API_KEY  = "a080860efc8d087144438676ae848c27"; // <-- if 401, replace with a live v3 key
const IMG_BASE = "https://image.tmdb.org/t/p/w500";
const BACK_BASE = "https://image.tmdb.org/t/p/w1280";
const WL_KEY   = "kayzer_watchlist";
const CW_KEY   = "kayzer_continue";
const THEME_KEY = "kayzer_theme";
const FONT_KEY  = "kayzer_font";
const TREND_KEY = "kayzer_trend_win";

const DOWNLOADS_URL = "https://your-download-site.com";
const FEATURED_ID = 693134;

function esc(s){ return String(s).replace(/[&<>"']/g, c => (
  {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function normalize(raw){
  return { id:raw.id, title:raw.title||raw.name||"Untitled",
    year:(raw.release_date||raw.first_air_date||"").slice(0,4),
    poster:raw.poster_path?IMG_BASE+raw.poster_path:null,
    backdrop:raw.backdrop_path?BACK_BASE+raw.backdrop_path:null,
    rating:raw.vote_average, overview:raw.overview||"No description.",
    type:raw.title?'movie':'tv' };
}

async function api(path, params={}){
  const url = new URL(API_BASE + path);
  url.searchParams.set("api_key", API_KEY);
  for (const k in params) url.searchParams.set(k, params[k]);
  const r = await fetch(url);
  if(!r.ok){
    const body = await r.json().catch(()=>({}));
    throw new Error(body.status_message || ("API " + r.status));
  }
  return r.json();
}

try {
  document.documentElement.setAttribute("data-theme", localStorage.getItem(THEME_KEY) || "dark");
  document.documentElement.style.setProperty("--font-scale", parseFloat(localStorage.getItem(FONT_KEY)) || 1);
} catch(e) {}

function loadWL(){ try{return JSON.parse(localStorage.getItem(WL_KEY))||[]}catch{return[]} }
function saveWL(l){ try { localStorage.setItem(WL_KEY, JSON.stringify(l)); } catch(e){} }
function toggleWL(m){
  const list = loadWL();
  const idx = list.findIndex(x=>x.id===m.id);
  if(idx>=0) list.splice(idx,1); else list.push({id:m.id,title:m.title,year:m.year,poster:m.poster,type:m.type});
  saveWL(list); return idx<0;
}
function isWL(id){ return loadWL().some(x=>x.id===id) }
function loadCW(){ try{return JSON.parse(localStorage.getItem(CW_KEY))||[]}catch{return[]} }
function addCW(m){
  let list = loadCW().filter(x=>x.id!==m.id);
  list.unshift({id:m.id,title:m.title,year:m.year,poster:m.poster,type:m.type,ts:Date.now(),progress:0});
  try { localStorage.setItem(CW_KEY, JSON.stringify(list.slice(0,10))); } catch(e){}
}
const prefetched = new Set();
function prefetchDetails(m){
  if(prefetched.has(m.id)) return;
  prefetched.add(m.id);
  api(`/${m.type}/${m.id}`).catch(()=>{});
}

const $viewBrowseRails = document.getElementById("viewBrowseRails");
const $viewBrowse      = document.getElementById("viewBrowse");
const $viewMyList      = document.getElementById("viewMyList");
const $grid             = document.getElementById("grid");
const $status           = document.getElementById("status");
const $prev             = document.getElementById("prev");
const $next             = document.getElementById("next");
const $form             = document.getElementById("searchForm");
const $q                = document.getElementById("q");
const $home             = document.getElementById("homeBtn");
const $backToTop        = document.getElementById("backToTop");
const $myListBtn        = document.getElementById("myListBtn");
const $myListGrid       = document.getElementById("myListGrid");
const $myListEmpty      = document.getElementById("myListEmpty");
const $ac               = document.getElementById("autocomplete");
const $continueSection  = document.getElementById("continueSection");
const $continueRail     = document.getElementById("continueRail");
const $becauseSection   = document.getElementById("becauseSection");
const $becauseTitle     = document.getElementById("becauseTitle");
const $becauseRail      = document.getElementById("becauseRail");
const $genreChips       = document.getElementById("genreChips");
const $yearFilter       = document.getElementById("yearFilter");
const $filterSection    = document.getElementById("filterSection");
const $filterTitle      = document.getElementById("filterTitle");
const $filterGrid       = document.getElementById("filterGrid");
const $filterPrev       = document.getElementById("filterPrev");
const $filterNext       = document.getElementById("filterNext");
const $themeBtn         = document.getElementById("themeBtn");
const $fontBtn          = document.getElementById("fontBtn");
const $downloadsBtn     = document.getElementById("downloadsBtn");
const $randomBtn        = document.getElementById("randomBtn");
const $trendToggle      = document.getElementById("trendToggle");
const $featuredBanner   = document.getElementById("featuredBanner");

let page = 1, query = "", totalPages = 1;

async function loadFeatured(){
  try{
    const d = await api(`/movie/${FEATURED_ID}`);
    const m = normalize(d);
    $featuredBanner.innerHTML = `
      <div class="featured-inner">
        ${m.poster ? `<img src="${m.poster}" alt="">` : ''}
        <div class="featured-info">
          <div class="featured-tag">Featured</div>
          <h2>${esc(m.title)}</h2>
          <p>${esc(d.overview || m.overview)}</p>
          <a href="stream.html?id=${m.id}&type=movie" class="featured-btn">▶ Watch Now</a>
        </div>
      </div>`;
    $featuredBanner.hidden = false;
  }catch(e){ console.error("featured:", e); }
}

const GENRES = [
  { id: 28, name: "Action" }, { id: 35, name: "Comedy" },
  { id: 27, name: "Horror" }, { id: 18, name: "Drama" },
  { id: 878, name: "Sci-Fi" }, { id: 16, name: "Animation" },
  { id: 10749, name: "Romance" }, { id: 53, name: "Thriller" },
];
let filterGenre = null, filterYear = "", filterPage = 1, filterTotal = 1;
for(let y = new Date().getFullYear(); y >= 1970; y--){
  const o = document.createElement("option");
  o.value = y; o.textContent = y;
  $yearFilter.appendChild(o);
}
GENRES.forEach(g => {
  const b = document.createElement("button");
  b.className = "chip";
  b.textContent = g.name;
  b.addEventListener("click", () => {
    if(filterGenre === g.id){ filterGenre = null; b.classList.remove("active"); }
    else {
      document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
      b.classList.add("active");
      filterGenre = g.id;
    }
    applyFilter();
  });
  $genreChips.appendChild(b);
});
$yearFilter.addEventListener("change", () => { filterYear = $yearFilter.value; applyFilter(); });
async function applyFilter(){
  if(!filterGenre && !filterYear){ $filterSection.hidden = true; return; }
  $filterSection.hidden = false; filterPage = 1; loadFiltered();
}
async function loadFiltered(){
  $filterSection.hidden = false; $filterTitle.textContent = "Results"; $filterGrid.innerHTML = "";
  const params = { page: filterPage };
  if(filterGenre) params.with_genres = filterGenre;
  if(filterYear) params.primary_release_year = filterYear;
  try{
    const data = await api("/discover/movie", params);
    filterTotal = Math.min(data.total_pages || 1, 500);
    const items = (data.results || []).map(normalize);
    if(!items.length){ $filterGrid.innerHTML = `<div class="status">No matches.</div>`; return; }
    items.forEach(m => $filterGrid.appendChild(posterCard(m)));
    $filterPrev.disabled = filterPage <= 1;
    $filterNext.disabled = filterPage >= filterTotal;
  }catch(e){
    console.error(e);
    $filterGrid.innerHTML = `<div class="status">API error: ${esc(e.message)}</div>`;
  }
}
$filterPrev.addEventListener("click", () => { if(filterPage>1){ filterPage--; loadFiltered(); } });
$filterNext.addEventListener("click", () => { if(filterPage<filterTotal){ filterPage++; loadFiltered(); } });

function showSkeletons(el, n=8){
  if(!el) return;
  el.innerHTML = "";
  for(let i=0;i<n;i++){
    const s = document.createElement("div"); s.className = "skeleton-card"; el.appendChild(s);
  }
}

function renderCWCard(m){
  const el = document.createElement("div");
  el.className = "strip-card";
  const ageH = (Date.now() - m.ts) / 3600000;
  const progress = Math.min(100, Math.round((ageH / 2) * 100));
  el.innerHTML = `
    ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">` : ''}
    <div class="cw-progress"><div class="bar" style="width:${progress}%"></div></div>
    <div class="t">${esc(m.title)}</div>
    <div class="y">${m.year || "—"}</div>`;
  el.addEventListener("click", () => { addCW(m); window.location.href = `stream.html?id=${m.id}&type=${m.type}`; });
  return el;
}

function makeStripCard(m){
  const el = document.createElement("div");
  el.className = "strip-card";
  el.innerHTML = `
    ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">`
               : `<div style="width:140px;height:210px;background:var(--skeleton);border-radius:10px"></div>`}
    <div class="t">${esc(m.title)}</div>
    <div class="y">${m.year || "—"}</div>`;
  el.addEventListener("mouseenter", () => prefetchDetails(m));
  el.addEventListener("click", () => {
    addCW(m);
    window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
  });
  return el;
}

// FIX: empty-state + error message so a dead API reads as a message, not a hung skeleton
function renderRail(id, items, err){
  const $rail = document.getElementById(id);
  if(!$rail) return;
  $rail.classList.remove("skeleton-row");
  $rail.innerHTML = "";
  if(err){
    $rail.innerHTML = `<div class="status" style="font-size:13px">API error: ${esc(err.message || err)}</div>`;
    return;
  }
  if(!items || !items.length){
    $rail.innerHTML = `<div class="status" style="font-size:13px">Nothing to show.</div>`;
    return;
  }
  items.forEach(m => $rail.appendChild(makeStripCard(m)));
}

function renderContinueRail(){
  const list = loadCW();
  if(!list.length){ if($continueSection) $continueSection.hidden = true; return; }
  if($continueSection) $continueSection.hidden = false;
  if($continueRail) $continueRail.innerHTML = "";
  list.forEach(m => { if($continueRail) $continueRail.appendChild(renderCWCard(m)); });
}

async function loadBecause(){
  const cw = loadCW();
  if(!cw.length){ if($becauseSection) $becauseSection.hidden = true; return; }
  const last = cw[0];
  try{
    const data = await api(`/${last.type}/${last.id}/recommendations`);
    const items = (data.results||[]).slice(0,15).map(normalize);
    if(!items.length){ if($becauseSection) $becauseSection.hidden = true; return; }
    if($becauseTitle) $becauseTitle.textContent = `Because You Watched ${last.title}`;
    if($becauseRail) $becauseRail.innerHTML = "";
    items.forEach(m => { if($becauseRail) $becauseRail.appendChild(makeStripCard(m)); });
    if($becauseSection) $becauseSection.hidden = false;
  }catch(e){ if($becauseSection) $becauseSection.hidden = true; }
}

let trendWindow = localStorage.getItem(TREND_KEY) || "day";
if($trendToggle) {
  $trendToggle.querySelectorAll("button").forEach(b => {
    b.classList.toggle("active", b.dataset.trend === trendWindow);
    b.addEventListener("click", () => {
      trendWindow = b.dataset.trend;
      try { localStorage.setItem(TREND_KEY, trendWindow); } catch(e){}
      $trendToggle.querySelectorAll("button").forEach(x =>
        x.classList.toggle("active", x.dataset.trend === trendWindow));
      loadTrending();
    });
  });
}

async function loadTrending(){
  showSkeletons(document.getElementById("trendingMovies"));
  try{
    const tM = await api(`/trending/movie/${trendWindow}`);
    renderRail("trendingMovies", (tM.results||[]).slice(0,20).map(normalize));
  }catch(e){
    console.error("trending:", e);
    renderRail("trendingMovies", null, e);
  }
}

async function loadRails(){
  loadTrending();
  ["trendingTV","upcoming","animeRail","nowPlaying","topRated"].forEach(id =>
    showSkeletons(document.getElementById(id)));

  try{
    const [tT, up, ani, np, tr] = await Promise.all([
      api("/trending/tv/day").catch(e=>({__err:e, results:[]})),
      api("/movie/upcoming", {page:1}).catch(e=>({__err:e, results:[]})),
      api("/discover/tv", {with_genres:16, with_origin_country:"JP", sort_by:"popularity.desc", page:1})
        .catch(() => api("/discover/tv", {with_genres:16, sort_by:"popularity.desc", page:1}))
        .catch(e=>({__err:e, results:[]})),
      api("/movie/now_playing", {page:1}).catch(e=>({__err:e, results:[]})),
      api("/movie/top_rated", {page:1}).catch(e=>({__err:e, results:[]}))
    ]);

    renderRail("trendingTV", (tT.results||[]).slice(0,20).map(normalize), tT.__err);
    renderRail("upcoming",   (up.results||[]).slice(0,20).map(normalize), up.__err);
    renderRail("animeRail",  (ani.results||[]).slice(0,20).map(normalize), ani.__err);
    renderRail("nowPlaying", (np.results||[]).slice(0,20).map(normalize), np.__err);
    renderRail("topRated",   (tr.results||[]).slice(0,20).map(normalize), tr.__err);

  } catch(e){
    console.error("Rail loading error", e);
    ["trendingTV","upcoming","animeRail","nowPlaying","topRated"].forEach(id =>
      renderRail(id, null, e));
  }
}

function posterCard(m){
  const card = document.createElement("div");
  card.className = "card";
  const saved = isWL(m.id);
  card.innerHTML = `
    <button class="wl-btn ${saved?'saved':''}" title="Watchlist">${saved?'✓':'+'}</button>
    <div class="poster">
      ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">`
                 : `<div class="noimg">no poster</div>`}
    </div>
    <div class="meta">
      <div class="title">${esc(m.title)}</div>
      <div class="year">${m.year || "—"}</div>
    </div>`;
  card.addEventListener("mouseenter", () => prefetchDetails(m));
  card.querySelector(".poster").addEventListener("click", () => {
    addCW(m); window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
  });
  card.querySelector(".title").addEventListener("click", () => {
    addCW(m); window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
  });
  card.querySelector(".wl-btn").addEventListener("click", e => {
    e.stopPropagation();
    const added = toggleWL(m);
    e.target.classList.toggle("saved", added);
    e.target.textContent = added ? "✓" : "+";
  });
  return card;
}

async function loadGrid(){
  $grid.classList.add("skeleton-grid"); showSkeletons($grid, 12); $status.textContent = "";
  try{
    const data = query
      ? await api("/search/multi", {query, page})
      : await api("/movie/popular", {page});
    totalPages = Math.min(data.total_pages || 1, 500);
    const items = (data.results||[]).filter(r=>r.media_type!=='person').map(normalize);
    $grid.classList.remove("skeleton-grid"); $grid.innerHTML = "";
    if(!items.length){ $status.textContent = "Nothing found."; return; }
    const frag = document.createDocumentFragment();
    items.forEach(m => frag.appendChild(posterCard(m)));
    $grid.appendChild(frag);
    $prev.disabled = page <= 1;
    $next.disabled = page >= totalPages;
  }catch(e){
    $grid.classList.remove("skeleton-grid"); $grid.innerHTML = "";
    $status.textContent = "Error: " + e.message;
  }
}

function showRailsView(){
  $viewBrowseRails.hidden = false;
  $viewBrowse.hidden = true;
  $viewMyList.hidden = true;
  renderContinueRail();
  loadBecause();
}
function showGridView(){
  $viewBrowseRails.hidden = true; $viewBrowse.hidden = false; $viewMyList.hidden = true;
}
function showMyListView(){
  $viewBrowseRails.hidden = true; $viewBrowse.hidden = true; $viewMyList.hidden = false;
  $myListGrid.innerHTML = ""; $myListEmpty.hidden = true;
  const list = loadWL();
  if(!list.length){ $myListEmpty.hidden = false; return; }
  list.forEach(m => $myListGrid.appendChild(posterCard(m)));
}

let acTimer;
$q.addEventListener("input", () => {
  clearTimeout(acTimer);
  const v = $q.value.trim();
  if(v.length < 2){ $ac.classList.remove("open"); $ac.innerHTML = ""; return; }
  acTimer = setTimeout(async () => {
    try{
      const data = await api("/search/multi", {query:v, page:1});
      const items = (data.results||[]).filter(r=>r.media_type!=='person').slice(0,5).map(normalize);
      if(!items.length){ $ac.classList.remove("open"); return; }
      $ac.innerHTML = "";
      items.forEach(m => {
        const el = document.createElement("div");
        el.className = "ac-item";
        el.innerHTML = `
          ${m.poster?`<img src="${m.poster}" alt="">`:''}
          <div class="ac-meta">
            <div class="ac-title">${esc(m.title)}</div>
            <div class="ac-year">${m.year||"—"} · ${m.type}</div>
          </div>`;
        el.addEventListener("click", () => {
          addCW(m); window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
        });
        $ac.appendChild(el);
      });
      $ac.classList.add("open");
    }catch(e){ console.error(e); }
  }, 300);
});
document.addEventListener("click", e => {
  if(!e.target.closest(".search")) $ac.classList.remove("open");
});

$form.addEventListener("submit", e => {
  e.preventDefault(); query = $q.value.trim(); page = 1;
  $ac.classList.remove("open");
  if(query){ showGridView(); loadGrid(); } else { showRailsView(); }
});
$prev.addEventListener("click", () => { if(page>1){ page--; loadGrid(); } });
$next.addEventListener("click", () => { if(page<totalPages){ page++; loadGrid(); } });
$home.addEventListener("click", () => { query = ""; page = 1; $q.value = ""; showRailsView(); });
$myListBtn.addEventListener("click", showMyListView);
$downloadsBtn.addEventListener("click", () => window.open(DOWNLOADS_URL, "_blank"));

$randomBtn.addEventListener("click", async () => {
  try{
    const data = await api("/trending/movie/day");
    const items = data.results || [];
    if(!items.length) return;
    const pick = items[Math.floor(Math.random() * items.length)];
    const m = normalize(pick);
    addCW(m);
    window.location.href = `stream.html?id=${m.id}&type=movie`;
  }catch(e){ console.error(e); }
});

$themeBtn.addEventListener("click", () => {
  const cur = document.documentElement.getAttribute("data-theme");
  const next = cur === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  try { localStorage.setItem(THEME_KEY, next); } catch(e){}
  $themeBtn.textContent = next === "light" ? "☾" : "☀";
});
$fontBtn.addEventListener("click", () => {
  let f = parseFloat(localStorage.getItem(FONT_KEY)) || 1;
  f = f >= 1.25 ? 0.9 : f + 0.1;
  try { localStor
