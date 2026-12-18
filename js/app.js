import { initTheme } from "./theme.js";
import { loadData, decorate, triageSort, escapeHtml } from "./data.js";
import { state, subscribe, update, toggleFocus, applyBaseFilters, applyFocus } from "./state.js";
import { renderAnswers, renderWho } from "./render.js";

const dom = {
  answers: document.getElementById("answers"),
  who: document.getElementById("who"),
  rows: document.getElementById("rows"),
  subtitle: document.getElementById("subtitle"),
  clientLinks: document.getElementById("client-links"),
};

function renderRow(item) {
  return `
    <tr class="${item.isDone ? "is-done" : ""}">
      <td class="id">${escapeHtml(item.id)}</td>
      <td class="title">${escapeHtml(item.title)}</td>
      <td class="client">${escapeHtml(item.client)}</td>
      <td class="brand-cell">${escapeHtml(item.brand)}</td>
      <td class="type">${escapeHtml(item.type)}</td>
      <td><span class="status">${escapeHtml(item.statusLabel)}</span></td>
      <td><span class="priority ${item.priority}">${escapeHtml(item.priority)}</span></td>
      <td class="owners">${item.owners.map(escapeHtml).join(" · ")}</td>
      <td class="due ${item.isLate ? "is-overdue" : ""}">${escapeHtml(item.dueLabel)}</td>
    </tr>`;
}

async function main() {
  initTheme();
  const { today, items, people, clients } = await loadData();
  const all = decorate(items, today);

  dom.clientLinks.innerHTML = clients
    .map((c) => `<a class="nav-link" href="#">${escapeHtml(c.name)}</a>`)
    .join("");

  function render() {
    const base = applyBaseFilters(all);
    renderAnswers(dom.answers, base);
    renderWho(dom.who, base, people);

    const visible = applyFocus(base).sort(triageSort);
    dom.subtitle.textContent =
      `${items.length} items across ${clients.length} clients · ${base.filter((i) => i.isLate).length} late`;
    dom.rows.innerHTML = visible.map(renderRow).join("");
  }

  document.addEventListener("click", (event) => {
    const tile = event.target.closest("[data-focus]");
    if (tile) { toggleFocus(tile.dataset.focus); return; }
    const chip = event.target.closest("[data-owner]");
    if (chip) {
      const owner = chip.dataset.owner;
      update({ owner: state.owner === owner ? "all" : owner });
    }
  });

  subscribe(render);
  render();
}

main();
