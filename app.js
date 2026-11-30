/* ---------- CONFIG ---------- */
const API_BASE = "https://api.themoviedb.org/3";
const API_KEY  = "eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI5NjEzMzRjZTQzZTBhZGNhYTcxNGZkZGVjODlmY2ZkOSIsIm5iZiI6MTc0NTQxODU5MC44LCJzdWIiOiI2ODA4Zjk1ZWM5NmUwZGNjMDVlZTRiNTEiLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0.cUguhrGBMKex-ZBCotXHKfHZeLLUmoGb3qk9DBHHLnc";
const IMG_BASE = "https://image.tmdb.org/t/p/w500";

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
const $modal  = document.getElementById("modal");
const $sheet  = document.getElementById("sheet");
const $form   = document.getElementById("searchForm");
const $q      = document.getElementById("q");

function esc(s){ return s.replace(/[&<>"']/g, c => (
  {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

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
  card.addEventListener("click", () => openDetail(m));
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

async function openDetail(m){
  $sheet.innerHTML = `<div class="hero"><div>
      <h2>${esc(m.title)}</h2>
      <div class="sub">${m.year || "—"} ${m.rating ? "· ★ " + m.rating.toFixed(1) : ""}</div>
      <div class="overview">${esc(m.overview)}</div>
    </div></div>`;
  $modal.classList.add("open");
  try{
    const d = await api("/movie/" + m.id);
    const genres = (d.genres || []).map(g =>
      `<span class="tag">${esc(g.name)}</span>`).join("");
    const runtime = d.runtime ? d.runtime + " min" : "";
    $sheet.innerHTML = `
      <button class="close" aria-label="close">×</button>
      <div class="hero">
        ${m.poster ? `<img src="${m.poster}" alt="">` : ""}
        <div>
          <h2>${esc(m.title)}</h2>
          <div class="sub">${m.year || "—"} ${runtime ? "· " + runtime : ""}
            ${d.vote_average ? "· ★ " + d.vote_average.toFixed(1) : ""}</div>
          <div class="overview">${esc(d.overview || m.overview)}</div>
          <div style="margin-top:12px">${genres}</div>
        </div>
      </div>`;
    $sheet.querySelector(".close").addEventListener("click", closeModal);
  }catch(_){}
}

function closeModal(){ $modal.classList.remove("open"); }

$form.addEventListener("submit", e => {
  e.preventDefault();
  query = $q.value.trim();
  page = 1;
  load();
});
$prev.addEventListener("click", () => { if(page>1){ page--; load(); } });
$next.addEventListener("click", () => { if(page<totalPages){ page++; load(); } });
$modal.addEventListener("click", e => { if(e.target === $modal) closeModal(); });
document.addEventListener("keydown", e => { if(e.key === "Escape") closeModal(); });

load();
