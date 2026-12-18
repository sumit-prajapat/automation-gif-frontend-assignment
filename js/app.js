import { initTheme } from "./theme.js";
import { loadData, decorate, escapeHtml } from "./data.js";
import {
  state, subscribe, update, toggleFocus, resetFilters, applyBaseFilters, applyFocus,
} from "./state.js";
import {
  renderAnswers, renderWho, renderList, fillFilterOptions, syncFilterControls, renderResultLine,
} from "./render.js";

const $ = (id) => document.getElementById(id);
const dom = {
  answers: $("answers"), who: $("who"), list: $("list"), subtitle: $("subtitle"),
  clientLinks: $("client-links"), resultLine: $("result-line"),
  filters: { query: $("f-query"), client: $("f-client"), owner: $("f-owner"), type: $("f-type") },
};

const CLEAR = {
  focus: { focus: null }, client: { client: "all" }, owner: { owner: "all" },
  type: { type: "all" }, query: { query: "" },
};

async function main() {
  initTheme();
  const { today, items, people, clients, names } = await loadData();
  const all = decorate(items, today);

  fillFilterOptions(dom.filters, all, people);

  function render() {
    const base = applyBaseFilters(all);
    const visible = applyFocus(base);
    renderAnswers(dom.answers, base);
    renderWho(dom.who, base, people);
    syncFilterControls(dom.filters);
    renderResultLine(dom.resultLine, visible.length, all.length, names);
    renderList(dom.list, visible, names);
    dom.subtitle.textContent = `${all.length} jobs across ${clients.length} clients`;
    // Sidebar client links act as filters too.
    dom.clientLinks.innerHTML = clients.map((c) =>
      `<a class="nav-link${state.client === c.name ? " is-active-client" : ""}" href="#" data-client="${escapeHtml(c.name)}"
          ${state.client === c.name ? 'aria-current="true"' : ""}>${escapeHtml(c.name)}</a>`).join("");
  }

  // Search: filter as you type, lightly debounced.
  let timer;
  dom.filters.query.addEventListener("input", (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => update({ query: e.target.value, expanded: new Set() }), 120);
  });
  for (const key of ["client", "owner", "type"]) {
    dom.filters[key].addEventListener("change", (e) => update({ [key]: e.target.value, expanded: new Set() }));
  }

  document.addEventListener("click", (event) => {
    const t = event.target;
    const tile = t.closest("[data-focus]");
    if (tile) { toggleFocus(tile.dataset.focus); return; }
    const chip = t.closest("[data-owner]");
    if (chip) { update({ owner: state.owner === chip.dataset.owner ? "all" : chip.dataset.owner }); return; }
    const client = t.closest("[data-client]");
    if (client) {
      event.preventDefault();
      update({ client: state.client === client.dataset.client ? "all" : client.dataset.client });
      return;
    }
    const clear = t.closest("[data-clear]");
    if (clear) {
      if (clear.dataset.clear === "all") resetFilters();
      else update(CLEAR[clear.dataset.clear]);
      return;
    }
    if (t.closest("[data-toggle-done]")) { update({ showDone: !state.showDone }); return; }
    const more = t.closest("[data-expand]");
    if (more) { const e = new Set(state.expanded); e.add(more.dataset.expand); update({ expanded: e }); }
  });

  // Escape clears the search box quickly.
  dom.filters.query.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.target.value = ""; update({ query: "" }); }
  });

  subscribe(render);
  render();
}

main();
