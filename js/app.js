import { initTheme } from "./theme.js";
import { loadData, decorate, triageSort, escapeHtml } from "./data.js";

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
  const { today, items, clients } = await loadData();
  const decorated = decorate(items, today).sort(triageSort);

  const late = decorated.filter((i) => i.isLate).length;
  document.getElementById("subtitle").textContent =
    `${items.length} items across ${clients.length} clients · ${late} late`;
  document.getElementById("client-links").innerHTML = clients
    .map((c) => `<a class="nav-link" href="#">${escapeHtml(c.name)}</a>`)
    .join("");
  document.getElementById("rows").innerHTML = decorated.map(renderRow).join("");
}

main();
