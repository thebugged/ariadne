import { $, img, data, state, HALF_LIVES, POP_LABELS, loadState, loadData, saveState, weight, halfLife, skipWeek, unsave, startAs, ageLabel, toast } from "./common.js";

function render() {
  const saves = [...state.saves].sort((a, b) => a.age - b.age);
  $("empty").hidden = saves.length > 0;
  $("saved").replaceChildren(...saves.map((s) => {
    const it = data.byId.get(s.id), w = weight(s.age);
    const li = document.createElement("li");
    li.className = "card";
    li.innerHTML = `
      <div class="tile"><img alt="" loading="lazy" width="320" height="480"><button type="button" class="save">Remove</button></div>
      <div class="meta"><p class="name"></p><p class="why"></p><div class="weight"><span></span></div></div>`;
    const im = li.querySelector("img");
    im.src = img(it.id);
    im.alt = it.name;
    im.style.opacity = (0.2 + 0.8 * w).toFixed(2);
    li.querySelector(".name").textContent = it.name;
    li.querySelector(".why").textContent = `${ageLabel(s.age)}, counts ${Math.round(w * 100)}%`;
    li.querySelector(".weight span").style.width = `${Math.round(w * 100)}%`;
    li.querySelector(".save").addEventListener("click", () => { unsave(it.id); render(); });
    return li;
  }));
  $("clock").textContent = state.weeksAhead ? `${state.weeksAhead} week${state.weeksAhead > 1 ? "s" : ""} later` : "Today";
  $("hl-out").textContent = `${halfLife()} days`;
  $("pw-out").textContent = POP_LABELS[state.pw];
}

async function init() {
  loadState();
  await loadData();
  $("hl").value = state.hl;
  $("pw").value = state.pw;
  $("hl").addEventListener("input", () => { state.hl = +$("hl").value; saveState(); render(); });
  $("pw").addEventListener("input", () => { state.pw = +$("pw").value; saveState(); render(); });
  $("skip").addEventListener("click", () => {
    skipWeek();
    render();
    toast(state.saves.length ? "A week passed. Your saves count for less, so Browse leans on what's selling." : "A week passed. Save something first to see it fade.");
  });
  $("clear").addEventListener("click", () => { startAs(-1); render(); toast("Saves cleared. Browse now shows what's selling."); });
  render();
}

init();
