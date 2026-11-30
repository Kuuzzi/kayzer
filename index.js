const API_BASE = "https://api.themoviedb.org/3";
const API_KEY  = "961334ce43e0adcaa714fddec89fcfd9";
const IMG_BASE = "https://image.tmdb.org/t/p/w500";

function esc(s){ return String(s).replace(/[&<>"']/g, c => (
  {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function normalize(raw){
  return {
    id:       raw.id,
    title:    raw.title || raw.name || "Untitled",
    year:     (raw.release_date || raw.first_air_date || "").slice(0,4),
    poster:   raw.poster_path ? IMG_BASE + raw.poster_path : null,
    rating:   raw.vote_average,
    overview: raw.overview || "No description.",
    type:     raw.title ? 'movie' : 'tv'
  };
}

async function api(path, params={}){
  const url = new URL(API_BASE + path);
  url.searchParams.set("api_key", API_KEY);
  for (const k in params) url.searchParams.set(k, params[k]);
  const r = await fetch(url);
  if(!r.ok) throw new Error("API " + r.status);
  return r.json();
}

const $viewBrowseRails = document.getElementById("viewBrowseRails");
const $viewBrowse      = document.getElementById("viewBrowse");
const $grid             = document.getElementById("grid");
const $status           = document.getElementById("status");
const $prev             = document.getElementById("prev");
const $next             = document.getElementById("next");
const $form             = document.getElementById("searchForm");
const $q                = document.getElementById("q");
const $home             = document.getElementById("homeBtn");
const $backToTop        = document.getElementById("backToTop");

let page = 1, query = "", totalPages = 1;

/* 21: skeleton fillers */
function showSkeletons(el, n=8){
  el.innerHTML = "";
  for(let i=0;i<n;i++){
    const s = document.createElement("div");
    s.className = "skeleton-card";
    el.appendChild(s);
  }
}

/* ---------- Rails ---------- */
function makeStripCard(m){
  const el = document.createElement("div");
  el.className = "strip-card";
  el.innerHTML = `
    ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">`
               : `<div style="width:150px;height:225px;background:#0a0c0f;border-radius:10px"></div>`}
    <div class="t">${esc(m.title)}</div>
    <div class="y">${m.year || "—"}</div>`;
  el.addEventListener("click", () => {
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

async function loadRails(){
  showSkeletons(document.getElementById("trendingMovies"));
  showSkeletons(document.getElementById("trendingTV"));
  showSkeletons(document.getElementById("nowPlaying"));
  showSkeletons(document.getElementById("topRated"));
  try {
    const [trendingM, trendingT, nowPlaying, topRated] = await Promise.all([
      api("/trending/movie/day"),
      api("/trending/tv/day"),
      api("/movie/now_playing"),
      api("/movie/top_rated")
    ]);
    renderRail("trendingMovies", (trendingM.results || []).slice(0, 20).map(normalize));
    renderRail("trendingTV",     (trendingT.results || []).slice(0, 20).map(normalize));
    renderRail("nowPlaying",     (nowPlaying.results || []).slice(0, 20).map(normalize));
    renderRail("topRated",       (topRated.results || []).slice(0, 20).map(normalize));
  } catch(e) {
    console.error("Rails failed", e);
  }
}

/* ---------- Grid / Search ---------- */
function posterCard(m){
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <div class="poster">
      ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">`
                 : `<div class="noimg">no poster</div>`}
    </div>
    <div class="meta">
      <div class="title">${esc(m.title)}</div>
      <div class="year">${m.year || "—"}</div>
    </div>`;
  card.addEventListener("click", () => {
    window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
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
    const items = (data.results || []).filter(r => r.media_type !== 'person').map(normalize);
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

function showGridView() {
  $viewBrowseRails.hidden = true;
  $viewBrowse.hidden = false;
}

function showRailsView() {
  $viewBrowseRails.hidden = false;
  $viewBrowse.hidden = true;
}

/* ---------- Events ---------- */
$form.addEventListener("submit", e => {
  e.preventDefault();
  query = $q.value.trim();
  page = 1;
  if (query) { showGridView(); loadGrid(); }
  else { showRailsView(); }
});
$prev.addEventListener("click", () => { if(page>1){ page--; loadGrid(); } });
$next.addEventListener("click", () => { if(page<totalPages){ page++; loadGrid(); } });
$home.addEventListener("click", () => {
  query = ""; page = 1; $q.value = "";
  showRailsView();
});

/* 29: back to top */
window.addEventListener("scroll", () => {
  $backToTop.classList.toggle("visible", window.scrollY > 400);
});
$backToTop.addEventListener("click", () => {
  window.scrollTo({top:0, behavior:"smooth"});
});

const urlParams = new URLSearchParams(window.location.search);
if(urlParams.has('q')) {
  query = urlParams.get('q');
  $q.value = query;
  showGridView();
  loadGrid();
} else {
  showRailsView();
  loadRails();
}
