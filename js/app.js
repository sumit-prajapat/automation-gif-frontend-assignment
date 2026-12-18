import { initTheme } from "./theme.js";
import { loadData, decorate, multiply, escapeHtml, formatLongDate } from "./data.js";
import {
  state, subscribe, update, toggleFocus, resetFilters, applyBaseFilters, applyFocus, VIEWS, inView,
} from "./state.js";
import {
  renderAnswers, renderWho, renderList, fillFilterOptions, syncFilterControls,
  renderResultLine, renderNoData, renderNoMatch, renderError, renderDetail, renderTeam, renderHiring,
} from "./render.js";

const $ = (id) => document.getElementById(id);
const dom = {
  answers: $("answers"), who: $("who"), list: $("list"), subtitle: $("subtitle"),
  title: $("title"), eyebrow: $("eyebrow"), blurb: $("blurb"), page: $("page"), triage: $("triage"),
  clientLinks: $("client-links"), drawer: $("drawer"), resultLine: $("result-line"), filterForm: $("filters"),
  filters: { query: $("f-query"), client: $("f-client"), owner: $("f-owner"), type: $("f-type") },
  viewLinks: document.querySelectorAll(".sidebar [data-view]"),
};

const CLEAR = {
  focus: { focus: null }, client: { client: "all" }, owner: { owner: "all" },
  type: { type: "all" }, query: { query: "" },
};

const DATASETS = ["real", "empty", "overloaded"];

/**
 * The URL carries the dataset (?state=empty|overloaded), the sidebar view
 * (?view=post) and a headline filter (?focus=late), so a reviewer or the
 * overview page can link straight to any of them.
 */
function readUrl() {
  const params = new URLSearchParams(location.search);
  const dataset = params.get("state");
  const view = params.get("view");
  const focus = params.get("focus");
  if (DATASETS.includes(dataset)) state.dataset = dataset;
  if (view in VIEWS) state.view = view;
  if (["late", "today", "stuck"].includes(focus)) state.focus = focus;
}
function writeUrl() {
  const url = new URL(location.href);
  const set = (key, value, fallback) => {
    if (value === fallback || value == null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  };
  set("state", state.dataset, "real");
  set("view", state.view, "all");
  set("focus", state.focus, null);
  url.hash = "";
  history.replaceState(null, "", url);
}

async function main() {
  initTheme();
  readUrl();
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

  function renderNav() {
    for (const link of dom.viewLinks) {
      const id = link.dataset.view;
      const active = id === state.view;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
      // Job views show how much of theirs is late, so you can see where the fire is before clicking.
      if (!VIEWS[id].page) {
        const late = inView(all, id).filter((i) => i.isLate).length;
        link.innerHTML = `${escapeHtml(VIEWS[id].label)}${late ? ` <span class="nav-count" title="${late} late">${late} late</span>` : ""}`;
      }
    }
    dom.clientLinks.innerHTML = clients.map((c) =>
      `<a class="nav-link${state.client === c.name ? " is-active-client" : ""}" href="#" data-client="${escapeHtml(c.name)}"
          ${state.client === c.name ? 'aria-current="true"' : ""}>${escapeHtml(c.name)}</a>`).join("");
  }

  function render() {
    all = sets[state.dataset];
    const view = VIEWS[state.view];
    const viewItems = inView(all, state.view);

    // The stage views only offer their own job types, so refill the selects per dataset and view.
    const fillKey = `${state.dataset}|${state.view}`;
    if (filledFor !== fillKey) { fillFilterOptions(dom.filters, viewItems, people); filledFor = fillKey; }

    for (const b of document.querySelectorAll("[data-dataset]")) {
      b.setAttribute("aria-pressed", String(b.dataset.dataset === state.dataset));
    }

    const title = view.title ?? view.label;
    dom.eyebrow.textContent = view.section;
    dom.title.innerHTML = escapeHtml(title) +
      (state.client !== "all" && !view.page ? ` <em class="h1-client">${escapeHtml(state.client)}</em>` : "");
    dom.blurb.textContent = view.blurb ?? "";
    dom.blurb.hidden = !view.blurb;
    document.title = `${title} · Workspace`;

    let note;
    if (view.page) note = view.page === "team" ? "who is carrying what" : "internal";
    else {
      const clientCount = new Set(viewItems.map((i) => i.client)).size;
      note = viewItems.length
        ? `${viewItems.length} jobs across ${clientCount} ${clientCount === 1 ? "client" : "clients"}`
        : "No jobs yet";
    }
    dom.subtitle.innerHTML =
      `<time class="today" datetime="${escapeHtml(today)}">${escapeHtml(formatLongDate(today))}</time>` +
      `<span class="sep">·</span>${escapeHtml(note)}`;

    renderNav();
    dom.list.removeAttribute("aria-busy");

    // Admin and Hiring are pages, not job lists: swap the triage screen out.
    dom.page.hidden = !view.page;
    dom.triage.hidden = Boolean(view.page);
    if (view.page === "team") { renderTeam(dom.page, all, people); return; }
    if (view.page === "hiring") { renderHiring(dom.page); return; }

    const base = applyBaseFilters(all);
    const visible = applyFocus(base);
    renderAnswers(dom.answers, base);
    renderWho(dom.who, base, people);

    // With no data at all, filters have nothing to act on — hide them rather than offer dead controls.
    dom.filterForm.hidden = viewItems.length === 0;
    dom.resultLine.hidden = viewItems.length === 0;

    if (!viewItems.length) renderNoData(dom.list);
    else {
      syncFilterControls(dom.filters);
      renderResultLine(dom.resultLine, visible.length, viewItems.length, names);
      if (!visible.length) renderNoMatch(dom.list);
      else renderList(dom.list, visible, names);
    }
  }

  /** Open a sidebar view. The headline filter and job type belong to the old view, so they reset. */
  function goTo(view, patch = {}) {
    update({ view, focus: null, type: "all", expanded: new Set(), ...patch });
    writeUrl();
    window.scrollTo({ top: 0 });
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
    const viewLink = t.closest("[data-view]");
    if (viewLink) {
      event.preventDefault();
      goTo(viewLink.dataset.view);
      return;
    }
    const person = t.closest("[data-person]");
    if (person) {
      goTo("all", { owner: person.dataset.person, client: "all" });
      return;
    }
    const open = t.closest("[data-open]");
    if (open) {
      const item = all.find((i) => i.id === open.dataset.open);
      if (item) { renderDetail(dom.drawer, item, names); dom.drawer.showModal(); }
      return;
    }
    const ds = t.closest("[data-dataset]");
    if (ds) {
      resetFilters();
      update({ dataset: ds.dataset.dataset });
      writeUrl();
      return;
    }
    const tile = t.closest("[data-focus]");
    if (tile) { toggleFocus(tile.dataset.focus); writeUrl(); return; }
    const chip = t.closest("[data-owner]");
    if (chip) { update({ owner: state.owner === chip.dataset.owner ? "all" : chip.dataset.owner }); return; }
    const client = t.closest("[data-client]");
    if (client) {
      event.preventDefault();
      const name = client.dataset.client;
      // A client filter only means something on a job list, so from Admin/Hiring it opens All work.
      if (VIEWS[state.view].page) { goTo("all", { client: name }); return; }
      if (!all.length) return;
      update({ client: state.client === name ? "all" : name });
      return;
    }
    const clear = t.closest("[data-clear]");
    if (clear) {
      if (clear.dataset.clear === "all") resetFilters();
      else update(CLEAR[clear.dataset.clear]);
      writeUrl();
      return;
    }
    if (t.closest("[data-toggle-done]")) { update({ showDone: !state.showDone }); return; }
    const more = t.closest("[data-expand]");
    if (more) { const e = new Set(state.expanded); e.add(more.dataset.expand); update({ expanded: e }); }
  });

  // Clicking the dimmed page behind the panel closes it.
  dom.drawer.addEventListener("click", (e) => { if (e.target === dom.drawer) dom.drawer.close(); });

  subscribe(render);
  render();
}

main();
