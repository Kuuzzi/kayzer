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

const PROVIDERS = [
  { name: "Stream #1", url: id => `https://vidlink.pro/movie/${id}?primaryColor=ff4d5a&autoplay=false` },
  { name: "Stream #2", url: id => `https://vidsrc.sh/embed/movie/${id}` },
  { name: "Stream #3", url: id => `https://vidsrc.cc/v2/embed/movie/${id}` },
  { name: "Stream #4", url: id => `https://vidsrc.to/embed/movie/${id}` },
  { name: "Stream #5", url: id => `https://2embed.cc/embed/${id}` },
];

const urlParams = new URLSearchParams(window.location.search);
const movieId = urlParams.get('id');
const mediaType = urlParams.get('type') || 'movie';

const $playerFrame = document.getElementById("playerFrame");
const $sourceBar   = document.getElementById("sourceBar");
const $recRail     = document.getElementById("recRail");
const $recWrap     = document.getElementById("recRailWrap");
const $topRail     = document.getElementById("topRail");
const $form        = document.getElementById("searchForm");
const $q           = document.getElementById("q");
const $backToTop   = document.getElementById("backToTop");

let currentProvider = 0;

/* header search → back to index with query */
$form.addEventListener("submit", e => {
  e.preventDefault();
  const q = $q.value.trim();
  window.location.href = `index.html?q=${encodeURIComponent(q)}`;
});

/* skeletons */
function skeletonRail(n=8){
  $topRail.innerHTML = "";
  $topRail.classList.add("skeleton-row");
  for(let i=0;i<n;i++){
    const s = document.createElement("div");
    s.className = "skeleton-card";
    $topRail.appendChild(s);
  }
}
function skeletonRec(n=6){
  $recRail.innerHTML = "";
  $recWrap.classList.add("skeleton-rail");
  for(let i=0;i<n;i++){
    const s = document.createElement("div");
    s.className = "rec-skel";
    s.innerHTML = `<div class="thumb"></div>
      <div class="lines"><div></div><div></div></div>`;
    $recRail.appendChild(s);
  }
}

function renderPlayer(id){
  const p = PROVIDERS[currentProvider];
  $playerFrame.innerHTML = `
    <iframe src="${p.url(id)}" allowfullscreen allow="autoplay; fullscreen"></iframe>`;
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
      if (movieId) renderPlayer(movieId);
    });
    $sourceBar.appendChild(btn);
  });
}

async function loadWatchPage(){
  if(!movieId){
    $playerFrame.innerHTML = `<div class="player-placeholder">No movie selected.</div>`;
    return;
  }

  buildSourceBar();
  renderPlayer(movieId);
  skeletonRec(6);
  skeletonRail(8);

  try{
    const d = await api(`/${mediaType}/${movieId}`);
    const m = normalize(d);
    document.getElementById("wTitle").textContent = m.title;
    document.getElementById("wSub").textContent =
      `${m.year || "—"}${m.rating ? " · ★ " + Number(m.rating).toFixed(1) : ""}${d.runtime ? " · " + d.runtime + " min" : ""}`;
    document.getElementById("wOverview").textContent = d.overview || m.overview;
    document.getElementById("wGenres").innerHTML =
      (d.genres || []).map(g => `<span class="tag">${esc(g.name)}</span>`).join("");
  }catch(e){
    console.error("Failed to load details", e);
  }

  try{
    const [recs, top] = await Promise.all([
      api(`/${mediaType}/${movieId}/recommendations`).catch(()=>({results:[]})),
      api("/movie/top_rated", {page:1}).catch(()=>({results:[]})),
    ]);
    renderRecRail((recs.results || []).slice(0,10).map(normalize));
    renderTopRail((top.results || []).slice(0,12).map(normalize));
  }catch(e){
    console.error("Failed to load rails", e);
  }
}

function renderRecRail(items){
  $recWrap.classList.remove("skeleton-rail");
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
    el.addEventListener("click", () => {
      window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
    });
    $recRail.appendChild(el);
  });
}

function renderTopRail(items){
  $topRail.classList.remove("skeleton-row");
  if(!items.length){ $topRail.innerHTML = ""; return; }
  $topRail.innerHTML = "";
  items.forEach(m => {
    const el = document.createElement("div");
    el.className = "strip-card";
    el.innerHTML = `
      ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">` : ``}
      <div class="t">${esc(m.title)}</div>
      <div class="y">${m.year || "—"}</div>`;
    el.addEventListener("click", () => {
      window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
    });
    $topRail.appendChild(el);
  });
}

/* 29: back to top */
window.addEventListener("scroll", () => {
  $backToTop.classList.toggle("visible", window.scrollY > 400);
});
$backToTop.addEventListener("click", () => {
  window.scrollTo({top:0, behavior:"smooth"});
});

loadWatchPage();
