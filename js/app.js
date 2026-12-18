import { initTheme } from "./theme.js";
import { loadData, decorate, escapeHtml } from "./data.js";
import { state, subscribe, update, toggleFocus, applyBaseFilters, applyFocus } from "./state.js";
import { renderAnswers, renderWho, renderList } from "./render.js";

const dom = {
  answers: document.getElementById("answers"),
  who: document.getElementById("who"),
  list: document.getElementById("list"),
  subtitle: document.getElementById("subtitle"),
  clientLinks: document.getElementById("client-links"),
};

async function main() {
  initTheme();
  const { today, items, people, clients, names } = await loadData();
  const all = decorate(items, today);

  dom.clientLinks.innerHTML = clients
    .map((c) => `<a class="nav-link" href="#">${escapeHtml(c.name)}</a>`)
    .join("");

  function render() {
    const base = applyBaseFilters(all);
    renderAnswers(dom.answers, base);
    renderWho(dom.who, base, people);
    dom.subtitle.textContent = `${items.length} jobs across ${clients.length} clients`;
    renderList(dom.list, applyFocus(base), names);
  }

  document.addEventListener("click", (event) => {
    const t = event.target;
    const tile = t.closest("[data-focus]");
    if (tile) { toggleFocus(tile.dataset.focus); return; }
    const chip = t.closest("[data-owner]");
    if (chip) { update({ owner: state.owner === chip.dataset.owner ? "all" : chip.dataset.owner }); return; }
    if (t.closest("[data-toggle-done]")) { update({ showDone: !state.showDone }); return; }
    const more = t.closest("[data-expand]");
    if (more) { const e = new Set(state.expanded); e.add(more.dataset.expand); update({ expanded: e }); }
  });

  subscribe(render);
  render();
}

main();
