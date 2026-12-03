// shared by every page: data loading, the ranking model, and saved state
export const HALF_LIVES = [3, 7, 14, 30, 60, 90];
export const POP_WEIGHTS = [0, 0.25, 0.5, 0.75, 1];
export const POP_LABELS = ["not at all", "a little", "some", "a lot", "fully"];
export const DEPTS = [["All", null], ["Ladieswear", "Ladieswear"], ["Divided", "Divided"],
  ["Menswear", "Menswear"], ["Kids", "Baby/Children"], ["Sport", "Sport"]];

export const $ = (id) => document.getElementById(id);
// bump IMG_VERSION whenever the photos are regenerated, so browsers don't reuse old copies
const IMG_VERSION = 5;
export const img = (id) => `img/${id}.webp?v=${IMG_VERSION}`;

export const data = { items: [], byId: new Map(), temp: 0.05, halfLife: 7, personas: [] };

// state lives in localStorage so it carries across pages; every access is guarded
const KEY = "ariadne-v1";
export const state = { saves: [], weeksAhead: 0, persona: null, hl: 1, pw: 2 };
export function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s) Object.assign(state, s);
    return !!s;
  } catch { return false; }
}
export function saveState() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: state lasts this page only */ }
  updateNavCount();
}

// H&M names carry suffixes like " (1)" and some are in capitals
function cleanName(name) {
  const n = name.replace(/\s*\(\d+\)\s*$/, "").replace(/\s+/g, " ").trim();
  return n === n.toUpperCase() ? n.charAt(0) + n.slice(1).toLowerCase() : n;
}

export async function loadData() {
  const [itemData, personas] = await Promise.all([
    fetch("data/items.json").then((r) => r.json()),
    fetch("data/customers.json").then((r) => r.json()),
  ]);
  data.temp = itemData.temp;
  data.halfLife = itemData.half_life;
  data.items = itemData.items.map((it) => ({ ...it, name: cleanName(it.name), v: Float32Array.from(it.v) }));
  data.byId = new Map(data.items.map((it) => [it.id, it]));
  data.personas = personas;
  state.saves = state.saves.filter((s) => data.byId.has(s.id));
  updateNavCount();
}

export const halfLife = () => HALF_LIVES[state.hl];
export const popWeight = () => POP_WEIGHTS[state.pw];
export const weight = (age) => Math.pow(0.5, age / halfLife());
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

export function startAs(k) {
  state.weeksAhead = 0;
  state.persona = k;
  state.saves = k < 0 ? [] : data.personas[k].history
    .filter((h) => data.byId.has(h.id)).map((h) => ({ id: h.id, age: h.age }));
  saveState();
}

export function save(id) {
  if (!state.saves.some((s) => s.id === id)) state.saves.push({ id, age: 0 });
  saveState();
}

export function unsave(id) {
  state.saves = state.saves.filter((s) => s.id !== id);
  saveState();
}

export function skipWeek() {
  state.weeksAhead += 1;
  state.saves.forEach((s) => (s.age += 7));
  saveState();
}

// taste: recency-weighted average of saved item vectors; confidence grows with
// how much recent saving there is, so faded saves count for less
function taste() {
  if (!state.saves.length) return null;
  const dim = data.items[0].v.length;
  const u = new Float32Array(dim);
  let total = 0;
  for (const s of state.saves) {
    const w = weight(s.age), v = data.byId.get(s.id).v;
    total += w;
    for (let i = 0; i < dim; i++) u[i] += w * v[i];
  }
  const n = Math.hypot(...u) || 1;
  for (let i = 0; i < dim; i++) u[i] /= n;
  return { u, confidence: total / (total + 1) };
}

// same score as the offline retrieval: similarity to taste plus weighted popularity
export function rank(dept = null) {
  const t = taste();
  const saved = new Set(state.saves.map((s) => s.id));
  const scored = [];
  for (const it of data.items) {
    if (saved.has(it.id) || (dept && it.dept !== dept)) continue;
    const tasteScore = t ? t.confidence * dot(t.u, it.v) / data.temp : 0;
    const trend = popWeight() * Math.log1p(it.pop);
    scored.push({ it, tasteScore, trend, score: tasteScore + trend });
  }
  scored.sort((a, b) => b.score - a.score);
  // one colour per design, so the feed isn't the same blouse three times
  const seen = new Set();
  return scored.filter((e) => !seen.has(e.it.name) && seen.add(e.it.name));
}

export function reason(e) {
  if (!state.saves.length || e.tasteScore < e.trend) return "Selling fast this week";
  let best = null, bestC = -Infinity;
  for (const s of state.saves) {
    const c = weight(s.age) * dot(data.byId.get(s.id).v, e.it.v);
    if (c > bestC) { bestC = c; best = data.byId.get(s.id); }
  }
  return `Like your ${best.name.toLowerCase()}`;
}

export function trending(n, dept = null) {
  return data.items.filter((it) => !dept || it.dept === dept).sort((a, b) => b.pop - a.pop).slice(0, n);
}

export function ageLabel(age) {
  if (age < 1) return "Today";
  if (age < 2) return "Yesterday";
  if (age < 14) return `${Math.round(age)} days ago`;
  return `${Math.round(age / 7)} weeks ago`;
}

function updateNavCount() {
  const el = document.getElementById("nav-count");
  if (el) el.textContent = `(${state.saves.length})`;
}

export function toast(html) {
  let t = document.getElementById("toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    t.setAttribute("role", "status");
    document.body.append(t);
  }
  t.innerHTML = html;
  t.classList.add("show");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove("show"), 4200);
}

// back-to-top button, shown once the page has scrolled a screen down
function backToTop() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "to-top";
  b.setAttribute("aria-label", "Back to top");
  b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  b.addEventListener("click", () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  document.body.append(b);
  const update = () => b.classList.toggle("show", scrollY > innerHeight * 0.8);
  addEventListener("scroll", update, { passive: true });
  update();
}
backToTop();
