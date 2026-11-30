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

let page = 1, query = "", totalPages = 1;
const $grid   = document.getElementById("grid");
const $status = document.getElementById("status");
const $prev   = document.getElementById("prev");
const $next   = document.getElementById("next");
const $form   = document.getElementById("searchForm");
const $q      = document.getElementById("q");
const $home   = document.getElementById("homeBtn");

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
    window.location.href = `stream.html?id=${m.id}`;
  });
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

$form.addEventListener("submit", e => {
  e.preventDefault();
  query = $q.value.trim();
  page = 1;
  load();
});
$prev.addEventListener("click", () => { if(page>1){ page--; load(); } });
$next.addEventListener("click", () => { if(page<totalPages){ page++; load(); } });
$home.addEventListener("click", () => {
  query = ""; page = 1; $q.value = "";
  load();
});

const urlParams = new URLSearchParams(window.location.search);
if(urlParams.has('q')) {
  query = urlParams.get('q');
  $q.value = query;
}

load();
