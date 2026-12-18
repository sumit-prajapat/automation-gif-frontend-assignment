import { initTheme } from "./theme.js";
import { loadData, decorate, multiply, escapeHtml, formatLongDate } from "./data.js";
import {
  state, subscribe, update, toggleFocus, resetFilters, applyBaseFilters, applyFocus,
} from "./state.js";
import {
  renderAnswers, renderWho, renderList, fillFilterOptions, syncFilterControls,
  renderResultLine, renderNoData, renderNoMatch, renderError, renderDetail,
} from "./render.js";

const $ = (id) => document.getElementById(id);
const dom = {
  answers: $("answers"), who: $("who"), list: $("list"), subtitle: $("subtitle"),
  clientLinks: $("client-links"), drawer: $("drawer"), resultLine: $("result-line"), filterForm: $("filters"),
  filters: { query: $("f-query"), client: $("f-client"), owner: $("f-owner"), type: $("f-type") },
};

const CLEAR = {
  focus: { focus: null }, client: { client: "all" }, owner: { owner: "all" },
  type: { type: "all" }, query: { query: "" },
};

const DATASETS = ["real", "empty", "overloaded"];

/** ?state=empty or ?state=overloaded opens straight into that state, so a reviewer can link to it. */
function datasetFromUrl() {
  const value = new URLSearchParams(location.search).get("state");
  return DATASETS.includes(value) ? value : "real";
}
function writeUrl(dataset) {
  const url = new URL(location.href);
  if (dataset === "real") url.searchParams.delete("state");
  else url.searchParams.set("state", dataset);
  history.replaceState(null, "", url);
}

async function main() {
  initTheme();
  let data;
  try {
    data = await loadData();
  } catch (error) {
    dom.list.removeAttribute("aria-busy");
    renderError(dom.list, error);
    return;
  }
  const { today, items, people, clients, names } = data;

  const sets = {
    real: decorate(items, today),
    empty: [],
    overloaded: decorate(multiply(items, 5), today),
  };
  let all = sets.real;
  let filledFor = null;

  function render() {
    all = sets[state.dataset];
    if (filledFor !== state.dataset) { fillFilterOptions(dom.filters, all, people); filledFor = state.dataset; }

    for (const b of document.querySelectorAll("[data-dataset]")) {
      b.setAttribute("aria-pressed", String(b.dataset.dataset === state.dataset));
    }
    const clientCount = new Set(all.map((i) => i.client)).size;
    const counts = all.length ? `${all.length} jobs across ${clientCount} clients` : "No jobs yet";
    dom.subtitle.innerHTML =
      `<time class="today" datetime="${escapeHtml(today)}">${escapeHtml(formatLongDate(today))}</time>` +
      `<span class="sep">·</span>${escapeHtml(counts)}`;

    const base = applyBaseFilters(all);
    const visible = applyFocus(base);
    renderAnswers(dom.answers, base);
    renderWho(dom.who, base, people);
    dom.list.removeAttribute("aria-busy");

    // With no data at all, filters have nothing to act on — hide them rather than offer dead controls.
    dom.filterForm.hidden = all.length === 0;
    dom.resultLine.hidden = all.length === 0;

    if (!all.length) renderNoData(dom.list);
    else {
      syncFilterControls(dom.filters);
      renderResultLine(dom.resultLine, visible.length, all.length, names);
      if (!visible.length) renderNoMatch(dom.list);
      else renderList(dom.list, visible, names);
    }

    dom.clientLinks.innerHTML = clients.map((c) =>
      `<a class="nav-link${state.client === c.name ? " is-active-client" : ""}" href="#" data-client="${escapeHtml(c.name)}"
          ${state.client === c.name ? 'aria-current="true"' : ""}>${escapeHtml(c.name)}</a>`).join("");
  }

  let timer;
  dom.filters.query.addEventListener("input", (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => update({ query: e.target.value, expanded: new Set() }), 120);
  });
  dom.filters.query.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.target.value = ""; update({ query: "" }); }
  });
  for (const key of ["client", "owner", "type"]) {
    dom.filters[key].addEventListener("change", (e) => update({ [key]: e.target.value, expanded: new Set() }));
  }

  document.addEventListener("click", (event) => {
    const t = event.target;
    const open = t.closest("[data-open]");
    if (open) {
      const item = all.find((i) => i.id === open.dataset.open);
      if (item) { renderDetail(dom.drawer, item, names); dom.drawer.showModal(); }
      return;
    }
    const ds = t.closest("[data-dataset]");
    if (ds) {
      writeUrl(ds.dataset.dataset);
      resetFilters();
      update({ dataset: ds.dataset.dataset });
      return;
    }
    const tile = t.closest("[data-focus]");
    if (tile) { toggleFocus(tile.dataset.focus); return; }
    const chip = t.closest("[data-owner]");
    if (chip) { update({ owner: state.owner === chip.dataset.owner ? "all" : chip.dataset.owner }); return; }
    const client = t.closest("[data-client]");
    if (client) {
      event.preventDefault();
      if (!all.length) return;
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

  // Clicking the dimmed page behind the panel closes it.
  dom.drawer.addEventListener("click", (e) => { if (e.target === dom.drawer) dom.drawer.close(); });

  subscribe(render);
  state.dataset = datasetFromUrl();
  // ?focus=late|today|stuck opens with that headline number already selected,
  // so the overview page can link straight to "what's late".
  const focus = new URLSearchParams(location.search).get("focus");
  if (["late", "today", "stuck"].includes(focus)) state.focus = focus;
  render();
}

main();
