/* ---------- CONFIG ---------- */
const API_BASE = "https://api.themoviedb.org/3";
const API_KEY  = "961334ce43e0adcaa714fddec89fcfd9";
const IMG_BASE = "https://image.tmdb.org/t/p/w500";

/* ---------- streaming providers ---------- */
/* only sources confirmed alive in search results */
const PROVIDERS = [
  { name: "Stream #1", url: id => `https://vidlink.pro/movie/${id}?primaryColor=ff4d5a&autoplay=false` },
  { name: "Stream #2", url: id => `https://vidsrc.sh/embed/movie/${id}` },
  { name: "Stream #3", url: id => `https://vidsrc.cc/v2/embed/movie/${id}` },
  { name: "Stream #4", url: id => `https://vidsrc.to/embed/movie/${id}` },
  { name: "Stream #5", url: id => `https://2embed.cc/embed/${id}` },
];

let currentProvider = 0;
let currentMovieId = null;

/* ---------- helpers ---------- */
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

/* ---------- state ---------- */
let page = 1, query = "", totalPages = 1;

/* ---------- elements ---------- */
const $grid        = document.getElementById("grid");
const $status      = document.getElementById("status");
const $prev        = document.getElementById("prev");
const $next        = document.getElementById("next");
const $form        = document.getElementById("searchForm");
const $q           = document.getElementById("q");
const $home        = document.getElementById("homeBtn");
const $viewBrowse  = document.getElementById("viewBrowse");
const $viewWatch   = document.getElementById("viewWatch");
const $playerFrame = document.getElementById("playerFrame");
const $sourceBar   = document.getElementById("sourceBar");
const $recRail     = document.getElementById("recRail");
const $topRail     = document.getElementById("topRail");
const $back        = document.getElementById("backBtn");

/* ---------- views ---------- */
function showView(name){
  $viewBrowse.hidden = name !== "browse";
  $viewWatch.hidden  = name !== "watch";
  window.scrollTo({top:0,behavior:"smooth"});
}

/* ---------- player ---------- */
function renderPlayer(id){
  const p = PROVIDERS[currentProvider];
  $playerFrame.innerHTML = `
    <iframe src="${p.url(id)}" allowfullscreen allow="autoplay; fullscreen"></iframe>`;
  // update active button
  document.querySelectorAll("#sourceBar button").forEach((b, i) => {
    b.classList.toggle("active", i === currentProvider);
  });
}

function buildSourceBar(){
  $sourceBar.innerHTML = "";
  PROVIDERS.forEach((p, i) => {
    const btn = document.createElement("button");
    btn.textContent = p.name;
    btn.addEventListener("click", () => {
      currentProvider = i;
      if (currentMovieId) renderPlayer(currentMovieId);
    });
    $sourceBar.appendChild(btn);
  });
}

function switchSource(index){
  currentProvider = index;
  if (currentMovieId) renderPlayer(currentMovieId);
}

/* ---------- browse ---------- */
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
  card.addEventListener("click", () => watchDashboard(m));
  return card;
}

async function load(){
  $status.textContent = "Loading…";
  $grid.innerHTML = "";
  try{
    const data = query
      ? await api("/search/movie", {query, page})
      : await api("/movie/popular", {page});
    totalPages = Math.min(data.total_pages || 1, 500);
    const items = (data.results || []).map(normalize);
    if(!items.length){ $status.textContent = "Nothing found."; return; }
    $status.textContent = "";
    const frag = document.createDocumentFragment();
    items.forEach(m => frag.appendChild(posterCard(m)));
    $grid.appendChild(frag);
    $prev.disabled = page <= 1;
    $next.disabled = page >= totalPages;
  }catch(e){
    $status.textContent = "Error: " + e.message;
  }
}

/* ---------- watch dashboard ---------- */
async function watchDashboard(m){
  currentMovieId = m.id;
  currentProvider = 0;
  showView("watch");
  $playerFrame.innerHTML = `<div class="player-placeholder">Loading player…</div>`;
  document.getElementById("wTitle").textContent = m.title;
  document.getElementById("wSub").textContent =
    `${m.year || "—"}${m.rating ? " · ★ " + Number(m.rating).toFixed(1) : ""}`;
  document.getElementById("wOverview").textContent = m.overview || "";
  document.getElementById("wGenres").innerHTML = "";

  // build source buttons then render player
  buildSourceBar();
  renderPlayer(m.id);

  try{
    const d = await api("/movie/" + m.id);
    document.getElementById("wGenres").innerHTML =
      (d.genres || []).map(g =>
        `<span class="tag">${esc(g.name)}</span>`).join("");
    if (d.runtime) {
      document.getElementById("wSub").textContent += ` · ${d.runtime} min`;
    }
    if (d.overview) {
      document.getElementById("wOverview").textContent = d.overview;
    }
  }catch(_){}

  const [recs, top] = await Promise.all([
    api(`/movie/${m.id}/recommendations`).catch(()=>({results:[]})),
    api("/movie/top_rated", {page:1}).catch(()=>({results:[]})),
  ]);
  renderRecRail((recs.results || []).slice(0,10).map(normalize));
  renderTopRail((top.results || []).slice(0,12).map(normalize));
}

function renderRecRail(items){
  if(!items.length){
    $recRail.innerHTML = `<div class="y">No recommendations.</div>`;
    return;
  }
  $recRail.innerHTML = "";
  items.forEach(m => {
    const el = document.createElement("div");
    el.className = "rec-item";
    el.innerHTML = `
      ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">`
                 : `<img alt="">`}
      <div class="meta">
        <div class="t">${esc(m.title)}</div>
        <div class="y">${m.year || "—"}</div>
      </div>`;
    el.addEventListener("click", () => watchDashboard(m));
    $recRail.appendChild(el);
  });
}

function renderTopRail(items){
  if(!items.length){ $topRail.innerHTML = ""; return; }
  $topRail.innerHTML = "";
  items.forEach(m => {
    const el = document.createElement("div");
    el.className = "strip-card";
    el.innerHTML = `
      ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">` : ``}
      <div class="t">${esc(m.title)}</div>
      <div class="y">${m.year || "—"}</div>`;
    el.addEventListener("click", () => watchDashboard(m));
    $topRail.appendChild(el);
  });
}

/* ---------- events ---------- */
$form.addEventListener("submit", e => {
  e.preventDefault();
  query = $q.value.trim();
  page = 1;
  showView("browse");
  load();
});
$prev.addEventListener("click", () => { if(page>1){ page--; load(); } });
$next.addEventListener("click", () => { if(page<totalPages){ page++; load(); } });
$home.addEventListener("click", () => {
  query = ""; page = 1; $q.value = "";
  showView("browse"); load();
});
$back.addEventListener("click", () => {
  $playerFrame.innerHTML = `<div class="player-placeholder">Press ▶ Watch to start</div>`;
  $sourceBar.innerHTML = "";
  currentMovieId = null;
  showView("browse");
});

load();
