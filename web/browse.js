import { $, img, data, state, DEPTS, loadState, loadData, saveState, rank, reason, save, startAs, toast } from "./common.js";

const PAGE = 24;          // cards added per scroll step
const grid = $("grid");
const tpl = $("card-t");
let ranked = [];
let shown = PAGE;
let lastTop = new Set();
let dept = new URLSearchParams(location.search).get("dept");

function card(e) {
  const li = tpl.content.firstElementChild.cloneNode(true);
  const im = li.querySelector("img");
  im.src = img(e.it.id);
  im.alt = `${e.it.name}, ${e.it.colour.toLowerCase()} ${e.it.type.toLowerCase()}`;
  li.querySelector(".name").textContent = e.it.name;
  li.querySelector(".why").textContent = reason(e);
  li.dataset.id = e.it.id;
  li.querySelector(".save").addEventListener("click", () => onSave(e.it.id));
  return li;
}

function render(markNew = false) {
  const before = new Set(ranked.slice(0, PAGE).map((e) => e.it.id));
  ranked = rank(dept);
  grid.replaceChildren(...ranked.slice(0, shown).map(card));
  let fresh = 0;
  if (markNew) {
    ranked.slice(0, PAGE).forEach((e, k) => {
      if (!before.has(e.it.id)) { fresh++; grid.children[k].classList.add("up"); }
    });
  }
  return fresh;
}

function more() {
  if (shown >= ranked.length) return;
  const from = shown;
  shown = Math.min(ranked.length, shown + PAGE);
  grid.append(...ranked.slice(from, shown).map(card));
}

function onSave(id) {
  save(id);
  const n = render(true);
  const it = data.byId.get(id);
  toast(`Saved <strong>${it.name}</strong>. ${n === 1 ? "1 new item" : `${n} new items`} in your top 24.`);
  $("status").innerHTML = `Feed re-ranked after you saved <strong>${it.name}</strong>. New arrivals are tagged.`;
}

function setStatus() {
  const p = state.persona;
  $("status").innerHTML = state.saves.length
    ? (p >= 0 && p !== null
      ? `Starting from a real H&amp;M shopper's last ${data.personas[p].history.length} purchases. Hover an item and press <strong>Save</strong> to steer it.`
      : `Ranked by your ${state.saves.length} save${state.saves.length > 1 ? "s" : ""}. Hover an item and press <strong>Save</strong> to steer it.`)
    : "Nothing saved yet, so this is what's selling. Hover an item and press <strong>Save</strong> to make it yours.";
}

async function init() {
  const hadState = loadState();
  await loadData();
  if (!hadState) startAs(0);

  const sel = $("persona");
  sel.add(new Option("New shopper", "-1"));
  const group = document.createElement("optgroup");
  group.label = "Real H&M customers";
  data.personas.forEach((p, k) => group.append(new Option(p.label, k)));
  sel.add(group);
  sel.value = state.persona === null ? "-1" : String(state.persona);
  sel.addEventListener("change", () => {
    startAs(+sel.value);
    shown = PAGE;
    render();
    setStatus();
    scrollTo({ top: 0 });
  });

  const tabs = $("tabs");
  for (const [label, key] of DEPTS) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.setAttribute("aria-pressed", key === dept);
    b.addEventListener("click", () => {
      dept = key;
      tabs.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      history.replaceState(null, "", key ? `?dept=${encodeURIComponent(key)}` : location.pathname);
      shown = PAGE;
      render();
    });
    tabs.append(b);
  }

  render();
  setStatus();
  saveState();
  new IntersectionObserver((es) => { if (es[0].isIntersecting) more(); }, { rootMargin: "800px" }).observe($("more"));
}

init();
