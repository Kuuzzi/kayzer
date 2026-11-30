const API_BASE = "https://api.themoviedb.org/3";
const API_KEY  = "961334ce43e0adcaa714fddec89fcfd9";
const IMG_BASE = "https://image.tmdb.org/t/p/w500";
const WL_KEY   = "kayzer_watchlist";
const CW_KEY   = "kayzer_continue";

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

/* ---------- localStorage helpers ---------- */
function loadWL(){ try{return JSON.parse(localStorage.getItem(WL_KEY))||[]}catch{return[]} }
function saveWL(list){ localStorage.setItem(WL_KEY, JSON.stringify(list)) }
function toggleWL(m){
  const list = loadWL();
  const idx = list.findIndex(x=>x.id===m.id);
  if(idx>=0) list.splice(idx,1); else list.push({id:m.id,title:m.title,year:m.year,poster:m.poster,type:m.type});
  saveWL(list);
  return idx<0;
}
function isWL(id){ return loadWL().some(x=>x.id===id) }

function loadCW(){ try{return JSON.parse(localStorage.getItem(CW_KEY))||[]}catch{return[]} }
function addCW(m){
  let list = loadCW().filter(x=>x.id!==m.id);
  list.unshift({id:m.id,title:m.title,year:m.year,poster:m.poster,type:m.type,ts:Date.now()});
  if(list.length>10) list = list.slice(0,10);
  localStorage.setItem(CW_KEY, JSON.stringify(list));
}

/* ---------- elements ---------- */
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
const $myListStatus     = document.getElementById("myListStatus");
const $ac               = document.getElementById("autocomplete");
const $continueSection  = document.getElementById("continueSection");
const $continueRail     = document.getElementById("continueRail");

let page = 1, query = "", totalPages = 1;

/* ---------- skeletons ---------- */
function showSkeletons(el, n=8){
  el.innerHTML = "";
  for(let i=0;i<n;i++){
    const s = document.createElement("div");
    s.className = "skeleton-card";
    el.appendChild(s);
  }
}

/* ---------- rails ---------- */
function makeStripCard(m){
  const el = document.createElement("div");
  el.className = "strip-card";
  el.innerHTML = `
    ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">`
               : `<div style="width:150px;height:225px;background:#0a0c0f;border-radius:10px"></div>`}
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
  showSkeletons(document.getElementById("trendingMovies"));
  showSkeletons(document.getElementById("trendingTV"));
  showSkeletons(document.getElementById("nowPlaying"));
  showSkeletons(document.getElementById("topRated"));
  try {
    const [tM, tT, np, tr] = await Promise.all([
      api("/trending/movie/day"),
      api("/trending/tv/day"),
      api("/movie/now_playing"),
      api("/movie/top_rated")
    ]);
    renderRail("trendingMovies", (tM.results||[]).slice(0,20).map(normalize));
    renderRail("trendingTV",     (tT.results||[]).slice(0,20).map(normalize));
    renderRail("nowPlaying",     (np.results||[]).slice(0,20).map(normalize));
    renderRail("topRated",       (tr.results||[]).slice(0,20).map(normalize));
  } catch(e){ console.error(e); }
}

/* ---------- grid ---------- */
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

/* ---------- views ---------- */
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
  if(!list.length){ $myListStatus.textContent = "Your watchlist is empty."; return; }
  $myListStatus.textContent = "";
  list.forEach(m => $myListGrid.appendChild(posterCard(m)));
}

/* ---------- autocomplete ---------- */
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

/* ---------- events ---------- */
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

window.addEventListener("scroll", () => {
  $backToTop.classList.toggle("visible", window.scrollY > 400);
});
$backToTop.addEventListener("click", () => window.scrollTo({top:0, behavior:"smooth"}));

/* ---------- init ---------- */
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
