/* ---------------------------------------------------------------
   HOW TO ADD A MOVIE:
   Append an object to the DOWNLOADS array below.
   {
     title:  "Movie Name",
     year:   "2023",
     link:   "https://your-download-link.com/file.mp4"
   }
   --------------------------------------------------------------- */

const DOWNLOADS = [
  // example entry — replace with your own
  // { title: "Iron Man", year: "2008", link: "https://example.com/ironman.mp4" },
];

const $list   = document.getElementById("dlList");
const $search = document.getElementById("dlSearch");
const $status = document.getElementById("dlStatus");

function esc(s){ return String(s).replace(/[&<>"']/g, c => (
  {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function render(filter=""){
  $list.innerHTML = "";
  const f = filter.toLowerCase();
  const items = DOWNLOADS.filter(d =>
    d.title.toLowerCase().includes(f)
  );
  if(!items.length){
    $status.textContent = DOWNLOADS.length
      ? "No matches."
      : "No downloads yet. Add entries in downloads.js.";
    return;
  }
  $status.textContent = "";
  items.forEach(d => {
    const el = document.createElement("div");
    el.className = "dl-item";
    el.innerHTML = `
      <div class="dl-title">${esc(d.title)}</div>
      <div class="dl-year">${esc(d.year || "")}</div>
      <a href="${esc(d.link)}" target="_blank" rel="noopener">Download</a>`;
    $list.appendChild(el);
  });
}

$search.addEventListener("input", () => render($search.value));
render();
