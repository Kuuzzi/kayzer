const API_BASE = "https://api.themoviedb.org/3";
const API_KEY  = "a080860efc8d087144438676ae848c27";
const IMG_BASE = "https://image.tmdb.org/t/p/w500";
const WL_KEY   = "kayzer_watchlist";
const CW_KEY   = "kayzer_continue";
const THEME_KEY = "kayzer_theme";
const FONT_KEY  = "kayzer_font";
const WELCOME_KEY = "kayzer_welcome_seen_v2";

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
  const r = await fetch(url); if(!r.ok) throw new Error("API "+r.status);
  return r.json();
}

/* theme + font */
document.documentElement.setAttribute("data-theme", localStorage.getItem(THEME_KEY) || "dark");
document.documentElement.style.setProperty("--font-scale", parseFloat(localStorage.getItem(FONT_KEY)) || 1);

/* localstorage */
function loadWL(){ try{return JSON.parse(localStorage.getItem(WL_KEY))||[]}catch{return[]} }
function saveWL(l){ localStorage.setItem(WL_KEY, JSON.stringify(l)) }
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
  list.unshift({id:m.id,title:m.title,year:m.year,poster:m.poster,type:m.type,ts:Date.now()});
  localStorage.setItem(CW_KEY, JSON.stringify(list.slice(0,10)));
}

/* elements */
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
const $welcomeModal     = document.getElementById("welcomeModal");
const $welcomeClose     = document.getElementById("welcomeClose");
const $welcomeSkip      = document.getElementById("welcomeSkip");
const $randomBtn        = document.getElementById("randomBtn");
const $trendToggle      = document.getElementById("trendToggle");

let page = 1, query = "", totalPages = 1;
let currentTrend = "day";

/* genre + year */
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
$yearFilter.addEventListener("change", () => {
  filterYear = $yearFilter.value;
  applyFilter();
});

async function applyFilter(){
  if(!filterGenre && !filterYear){
    $filterSection.hidden = true;
    return;
  }
  $filterSection.hidden = false;
  filterPage = 1;
  loadFiltered();
}

async function loadFiltered(){
  $filterSection.hidden = false;
  $filterTitle.textContent = "Results";
  $filterGrid.innerHTML = "";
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
  }catch(e){ console.error(e); }
}
$filterPrev.addEventListener("click", () => { if(filterPage>1){ filterPage--; loadFiltered(); } });
$filterNext.addEventListener("click", () => { if(filterPage<filterTotal){ filterPage++; loadFiltered(); } });

/* skeletons */
function showSkeletons(el, n=8){
  el.innerHTML = "";
  el.classList.add("skeleton-row");
  for(let i=0;i<n;i++){
    const s = document.createElement("div");
    s.className = "skeleton-card";
    el.appendChild(s);
  }
}

/* rails */
function makeStripCard(m){
  const el = document.createElement("div");
  el.className = "strip-card";
  el.innerHTML = `
    ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">`
               : `<div style="width:140px;height:210px;background:var(--skeleton);border-radius:10px"></div>`}
    <div class="t">${esc(m.title)}</div>
    <div class="y">${m.year || "—"}</div>`;
  el.addEventListener("click", () => {
    addCW(m);
    window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
  });
  return el;
}

function renderRail(id, items){
  const $rail = document.getElementById(id);
  if(!$rail) return;
  $rail.classList.remove("skeleton-row");
  $rail.innerHTML = "";
  items.forEach(m => $rail.appendChild(makeStripCard(m)));
}

function renderContinueRail(){
  const list = loadCW();
  if(!list.length){ $continueSection.hidden = true; return; }
  $continueSection.hidden = false;
  $continueRail.innerHTML = "";
  list.forEach(m => $continueRail.appendChild(makeStripCard(m)));
}

async function loadRails(){
  // skeletons for every rail
  showSkeletons(document.getElementById("trendingMovies"));
  showSkeletons(document.getElementById("trendingTV"));
  showSkeletons(document.getElementById("upcoming"));
  showSkeletons(document.getElementById("animeRail"));
  showSkeletons(document.getElementById("nowPlaying"));
  showSkeletons(document.getElementById("topRated"));

  try {
    const [tM, tT, upcoming, anime, np, tr] = await Promise.all([
      api(`/trending/movie/${currentTrend}`),
      api(`/trending/tv/${currentTrend}`),
      api("/movie/upcoming"),
      // Anime = Animation genre + Japanese language
      api("/discover/tv", {
        with_genres: 16,
        with_original_language: "ja",
        sort_by: "popularity.desc"
      }),
      api("/movie/now_playing"),
      api("/movie/top_rated")
    ]);

    renderRail("trendingMovies", (tM.results||[]).slice(0,20).map(normalize));
    renderRail("trendingTV",     (tT.results||[]).slice(0,20).map(normalize));
    renderRail("upcoming",       (upcoming.results||[]).slice(0,20).map(normalize));
    renderRail("animeRail",      (anime.results||[]).slice(0,20).map(normalize));
    renderRail("nowPlaying",     (np.results||[]).slice(0,20).map(normalize));
    renderRail("topRated",       (tr.results||[]).slice(0,20).map(normalize));
  } catch(e){
    console.error("loadRails error:", e);
  }
}

/* trend day / week toggle */
if($trendToggle){
  $trendToggle.addEventListener("click", e => {
    const btn = e.target.closest("button[data-trend]");
    if(!btn) return;
    currentTrend = btn.dataset.trend;
    $trendToggle.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === btn));
    showSkeletons(document.getElementById("trendingMovies"));
    showSkeletons(document.getElementById("trendingTV"));
    Promise.all([
      api(`/trending/movie/${currentTrend}`),
      api(`/trending/tv/${currentTrend}`)
    ]).then(([tM, tT]) => {
      renderRail("trendingMovies", (tM.results||[]).slice(0,20).map(normalize));
      renderRail("trendingTV",     (tT.results||[]).slice(0,20).map(normalize));
    }).catch(console.error);
  });
}

/* grid */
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
  card.querySelector(".poster").addEventListener("click", () => {
    addCW(m);
    window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
  });
  card.querySelector(".title").addEventListener("click", () => {
    addCW(m);
    window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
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
  $grid.classList.add("skeleton-grid");
  showSkeletons($grid, 12);
  $status.textContent = "";
  try{
    const data = query
      ? await api("/search/multi", {query, page})
      : await api("/movie/popular", {page});
    totalPages = Math.min(data.total_pages || 1, 500);
    const items = (data.results||[]).filter(r=>r.media_type!=='person').map(normalize);
    $grid.classList.remove("skeleton-grid");
    $grid.innerHTML = "";
    if(!items.length){ $status.textContent = "Nothing found."; return; }
    const frag = document.createDocumentFragment();
    items.forEach(m => frag.appendChild(posterCard(m)));
    $grid.appendChild(frag);
    $prev.disabled = page <= 1;
    $next.disabled = page >= totalPages;
  }catch(e){
    $grid.classList.remove("skeleton-grid");
    $grid.innerHTML = "";
    $status.textContent = "Error: " + e.message;
  }
}

/* views */
function showRailsView(){
  $viewBrowseRails.hidden = false;
  $viewBrowse.hidden = true;
  $viewMyList.hidden = true;
  renderContinueRail();
}
function showGridView(){
  $viewBrowseRails.hidden = true;
  $viewBrowse.hidden = false;
  $viewMyList.hidden = true;
}
function showMyListView(){
  $viewBrowseRails.hidden = true;
  $viewBrowse.hidden = true;
  $viewMyList.hidden = false;
  $myListGrid.innerHTML = "";
  const list = loadWL();
  if(!list.length){
    $myListEmpty.hidden = false;
    return;
  }
  $myListEmpty.hidden = true;
  list.forEach(m => $myListGrid.appendChild(posterCard(m)));
}

/* autocomplete */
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
          addCW(m);
          window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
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

/* events */
$form.addEventListener("submit", e => {
  e.preventDefault();
  query = $q.value.trim();
  page = 1;
  $ac.classList.remove("open");
  if(query){ showGridView(); loadGrid(); } else { showRailsView(); }
});
$prev.addEventListener("click", () => { if(page>1){ page--; loadGrid(); } });
$next.addEventListener("click", () => { if(page<totalPages){ page++; loadGrid(); } });
$home.addEventListener("click", () => {
  query = ""; page = 1; $q.value = "";
  showRailsView();
});
$myListBtn.addEventListener("click", showMyListView);
$downloadsBtn.addEventListener("click", () => window.location.href = "downloads.html");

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

/* random button */
if($randomBtn){
  $randomBtn.addEventListener("click", async () => {
    try{
      const data = await api("/movie/popular", { page: Math.floor(Math.random()*20)+1 });
      const items = (data.results||[]).map(normalize);
      if(items.length){
        const m = items[Math.floor(Math.random()*items.length)];
        addCW(m);
        window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
      }
    }catch(e){ console.error(e); }
  });
}

window.addEventListener("scroll", () => {
  $backToTop.classList.toggle("visible", window.scrollY > 400);
});
$backToTop.addEventListener("click", () => window.scrollTo({top:0, behavior:"smooth"}));

/* welcome popup */
window.addEventListener("load", () => {
  const hasSeen = localStorage.getItem(WELCOME_KEY);
  if(!hasSeen){
    $welcomeModal.hidden = false;
    const close = () => {
      $welcomeModal.hidden = true;
      localStorage.setItem(WELCOME_KEY, "1");
    };
    $welcomeClose.addEventListener("click", close);
    $welcomeSkip.addEventListener("click", close);
    $welcomeModal.addEventListener("click", e => {
      if(e.target === $welcomeModal) close();
    });
  }
});

/* init */
const urlParams = new URLSearchParams(window.location.search);
if(urlParams.has('q')){
  query = urlParams.get('q');
  $q.value = query;
  showGridView();
  loadGrid();
} else {
  showRailsView();
  loadRails();
}
$themeBtn.textContent = document.documentElement.getAttribute("data-theme") === "light" ? "☾" : "☀";
