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

/* providers: support both movie and TV */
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

const params   = new URLSearchParams(window.location.search);
const mediaId  = params.get('id');
const mediaType= params.get('type') || 'movie';

const $playerFrame = document.getElementById("playerFrame");
const $sourceBar   = document.getElementById("sourceBar");
const $recRail     = document.getElementById("recRail");
const $recWrap     = document.getElementById("recRailWrap");
const $topRail     = document.getElementById("topRail");
const $form        = document.getElementById("searchForm");
const $q           = document.getElementById("q");
const $backToTop   = document.getElementById("backToTop");
const $playerPanel = document.getElementById("playerPanel");
const $tvBar       = document.getElementById("tvBar");
const $seasonSel   = document.getElementById("seasonSel");
const $episodeIn   = document.getElementById("episodeInput");
const $episodeGo   = document.getElementById("episodeGo");
const $miniPlayer  = document.getElementById("miniPlayer");
const $miniContent = document.getElementById("miniContent");
const $miniClose   = document.getElementById("miniClose");
const $actions     = document.getElementById("actions");

let currentProvider = 0;
let currentSeason = 1, currentEpisode = 1;
let currentMovie = null;
let miniActive = false;
let playerHidden = false;

/* ---------- localstorage ---------- */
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
  list.unshift({id:m.id,title:m.title,year:m.year,poster:m.poster,type:m.type,ts:Date.now()});
  localStorage.setItem(CW_KEY, JSON.stringify(list.slice(0,10)));
}

/* ---------- player ---------- */
function renderPlayer(){
  if(!mediaId) return;
  const p = PROVIDERS[currentProvider];
  let url;
  if(mediaType === 'tv') url = p.tv(mediaId, currentSeason, currentEpisode);
  else url = p.movie(mediaId);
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

/* ---------- TV bar ---------- */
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

/* ---------- details ---------- */
async function loadDetails(){
  try{
    const d = await api(`/${mediaType}/${mediaId}`);
    const m = normalize(d);
    currentMovie = m;
    document.getElementById("wTitle").textContent = m.title;
    const runtime = mediaType==='movie' && d.runtime ? ` · ${d.runtime} min` : '';
    document.getElementById("wSub").textContent =
      `${m.year || "—"}${m.rating ? " · ★ " + Number(m.rating).toFixed(1) : ""}${runtime}`;
    document.getElementById("wOverview").textContent = d.overview || m.overview;
    document.getElementById("wGenres").innerHTML =
      (d.genres || []).map(g => `<span class="tag">${esc(g.name)}</span>`).join("");
    const saved = isWL(m.id);
    $actions.innerHTML = `
      <button class="action-btn ${saved?'active':''}" id="wlBtn">
        ${saved?'✓ In Watchlist':'+ Add to Watchlist'}
      </button>`;
    document.getElementById("wlBtn").addEventListener("click", e => {
      const added = toggleWL(m);
      e.target.classList.toggle("active", added);
      e.target.textContent = added ? '✓ In Watchlist' : '+ Add to Watchlist';
    });
  }catch(e){ console.error(e); }
}

/* ---------- rails ---------- */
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

async function loadRails(){
  skeletonRec(6);
  skeletonRail(8);
  try{
    const [recs, top] = await Promise.all([
      api(`/${mediaType}/${mediaId}/recommendations`).catch(()=>({results:[]})),
      api("/movie/top_rated", {page:1}).catch(()=>({results:[]})),
    ]);
    renderRecRail((recs.results || []).slice(0,10).map(normalize));
    renderTopRail((top.results || []).slice(0,12).map(normalize));
  }catch(e){ console.error(e); }
}

function renderRecRail(items){
  $recWrap.classList.remove("skeleton-rail");
  if(!items.length){ $recRail.innerHTML = `<div style="color:var(--dim);font-size:13px">No recommendations.</div>`; return; }
  $recRail.innerHTML = "";
  items.forEach(m => {
    const el = document.createElement("div");
    el.className = "rec-item";
    el.innerHTML = `
      ${m.poster ? `<img loading="lazy" src="${m.poster}" alt="">` : `<img alt="">`}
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
      addCW(m);
      window.location.href = `stream.html?id=${m.id}&type=${m.type}`;
    });
    $topRail.appendChild(el);
  });
}

/* ---------- sticky + mini player ---------- */
window.addEventListener("scroll", () => {
  $backToTop.classList.toggle("visible", window.scrollY > 400);

  // sticky player on mobile
  if(window.innerWidth <= 860){
    const rect = $playerPanel.getBoundingClientRect();
    $playerPanel.classList.toggle("sticky", window.scrollY > 200 && rect.bottom < 200);
  }

  // mini player: if scrolled past player and scroll > 600
  if(!mediaId) return;
  const shouldMini = window.scrollY > 800 && !miniActive;
  if(shouldMini){
    miniActive = true;
    $miniPlayer.hidden = false;
    const iframe = document.getElementById("playerIframe");
    if(iframe) $miniContent.innerHTML = `<iframe src="${iframe.src}" allowfullscreen allow="autoplay"></iframe>`;
  }
});

$miniClose.addEventListener("click", () => {
  miniActive = false;
  $miniPlayer.hidden = true;
  $miniContent.innerHTML = "";
});

/* ---------- header search ---------- */
$form.addEventListener("submit", e => {
  e.preventDefault();
  window.location.href = `index.html?q=${encodeURIComponent($q.value.trim())}`;
});

/* ---------- back-to-top ---------- */
$backToTop.addEventListener("click", () => window.scrollTo({top:0, behavior:"smooth"}));

/* ---------- init ---------- */
async function init(){
  if(!mediaId){
    $playerFrame.innerHTML = `<div class="player-placeholder">No movie selected.</div>`;
    return;
  }
  buildSourceBar();
  renderPlayer();
  addCW({id:Number(mediaId),title:"Loading...",year:"",poster:null,type:mediaType});
  await buildTVBar();
  await loadDetails();
  await loadRails();
}

init();
