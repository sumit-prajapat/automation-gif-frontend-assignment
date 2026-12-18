import { escapeHtml, BUCKETS, triageSort } from "./data.js";
import { state } from "./state.js";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The three headline numbers: late, landing today, waiting on someone else.
 * Each one is a filter, so the number and the list behind it are never out of
 * step. Counts come from the base-filtered set, not the focused set.
 */
export function renderAnswers(target, items) {
  const late = items.filter((i) => i.isLate);
  const today = items.filter((i) => i.isToday);
  const stuck = items.filter((i) => i.isStuck);

  const oldest = late.reduce((worst, i) => Math.min(worst, i.days), 0);
  const urgentLate = late.filter((i) => i.priority === "urgent" || i.priority === "high").length;
  const urgentToday = today.filter((i) => i.priority === "urgent" || i.priority === "high").length;
  const blocked = stuck.filter((i) => i.isBlocked).length;
  const withClient = stuck.filter((i) => i.withClient).length;

  const tiles = [
    {
      id: "late",
      label: "Late",
      count: late.length,
      detail: late.length
        ? `oldest ${plural(Math.abs(oldest), "day")}${urgentLate ? ` · ${urgentLate} high or urgent` : ""}`
        : "nothing overdue",
    },
    {
      id: "today",
      label: "Due today",
      count: today.length,
      detail: today.length
        ? (urgentToday ? `${urgentToday} high or urgent` : "none urgent")
        : "nothing lands today",
    },
    {
      id: "stuck",
      label: "Waiting on someone",
      count: stuck.length,
      detail: stuck.length
        ? [blocked && `${blocked} blocked`, withClient && `${withClient} with client`]
            .filter(Boolean).join(" · ")
        : "nothing held up",
    },
  ];

  target.innerHTML = tiles.map((tile) => {
    const active = state.focus === tile.id;
    return `
      <button type="button" class="answer" data-tone="${tile.id}" data-focus="${tile.id}"
              aria-pressed="${active}">
        <span class="answer-figure">${tile.count}</span>
        <span class="answer-label">${escapeHtml(tile.label)}</span>
        <span class="answer-detail">${escapeHtml(tile.detail)}</span>
        <span class="answer-clear">${active ? "showing these — click to clear" : "&nbsp;"}</span>
      </button>`;
  }).join("");
}

/**
 * Who is carrying the open work, and how much of it is already late.
 * Answers the second half of "what's stuck, and who is holding it up".
 */
export function renderWho(target, items, people) {
  const open = items.filter((i) => i.isOpen);
  if (!open.length) { target.innerHTML = ""; target.hidden = true; return; }
  target.hidden = false;

  const rows = people
    .map((person) => {
      const mine = open.filter((i) => i.owners.includes(person.initials));
      return {
        ...person,
        open: mine.length,
        late: mine.filter((i) => i.isLate).length,
      };
    })
    .filter((p) => p.open > 0)
    .sort((a, b) => b.late - a.late || b.open - a.open);

  target.innerHTML =
    `<span class="who-label">Who's carrying it</span>` +
    rows.map((p) => {
      const active = state.owner === p.initials;
      const first = p.name.split(" ")[0];
      return `
        <button type="button" class="who-chip" data-owner="${escapeHtml(p.initials)}"
                aria-pressed="${active}"
                title="${escapeHtml(`${p.name} · ${p.role} · ${p.open} open, ${p.late} late`)}">
          <span class="avatar" aria-hidden="true">${escapeHtml(p.initials)}</span>
          <span>${escapeHtml(first)}</span>
          <span class="count">${p.open}</span>
          ${p.late ? `<span class="late-count">${p.late} late</span>` : ""}
        </button>`;
    }).join("");
}


// When a group is longer than this, show the top of it and a "show all" button.
// At normal volume nothing is hidden; in the 5x state the list stays scannable.
const CAP = 12;

function tagsFor(item) {
  const tags = [];
  if (item.priority !== "normal") {
    tags.push(`<span class="tag tag-priority-${item.priority}">${escapeHtml(item.priority === "urgent" ? "Urgent" : item.priority === "high" ? "High" : "Low")}</span>`);
  }
  tags.push(`<span class="tag tag-status-${item.status}">${escapeHtml(item.statusLabel)}</span>`);
  return tags.join("");
}

function ownersFor(item, names) {
  const full = item.owners.map((o) => names.get(o)?.name ?? o);
  return `
    <div class="owners-list" title="${escapeHtml(full.join(", "))}" aria-label="Owners: ${escapeHtml(full.join(", "))}">
      ${item.owners.map((o) => `<span class="avatar" aria-hidden="true">${escapeHtml(o)}</span>`).join("")}
    </div>`;
}

function renderJob(item, names) {
  return `
    <li class="job${item.isDone ? " is-done" : ""}" data-bucket="${item.bucket}">
      <div>
        <p class="job-title">${escapeHtml(item.title)}</p>
        <p class="job-meta">
          <span class="client-name">${escapeHtml(item.client)}</span><span class="sep">·</span>${escapeHtml(item.brand)}<span class="sep">·</span>${escapeHtml(item.type)}<span class="sep">·</span><span class="job-id">${escapeHtml(item.id)}</span>
        </p>
      </div>
      <div class="tags">${tagsFor(item)}</div>
      ${ownersFor(item, names)}
      <div class="job-due"><time datetime="${escapeHtml(item.due)}" title="Due ${escapeHtml(item.due)}">${escapeHtml(item.dueLabel)}</time></div>
    </li>`;
}

/** The list, grouped in the order a person deals with it. */
export function renderList(target, items, names) {
  const groups = BUCKETS.map((bucket) => ({
    ...bucket,
    items: items.filter((i) => i.bucket === bucket.id).sort(triageSort),
  })).filter((g) => g.items.length);

  target.innerHTML = groups.map((group) => {
    const isDone = group.id === "done";
    const open = isDone ? state.showDone : true;
    const expanded = state.expanded.has(group.id);
    const shown = !open ? [] : expanded ? group.items : group.items.slice(0, CAP);
    const hidden = group.items.length - shown.length;

    return `
      <section class="group" data-group="${group.id}" aria-labelledby="g-${group.id}">
        <header class="group-head">
          <h2 id="g-${group.id}">${escapeHtml(group.label)}</h2>
          <span class="group-count">${group.items.length}</span>
          ${group.hint ? `<p class="group-hint">${escapeHtml(group.hint)}</p>` : ""}
          ${isDone ? `<button type="button" class="group-toggle" data-toggle-done aria-expanded="${open}">${open ? "Hide" : "Show"}</button>` : ""}
        </header>
        ${shown.length ? `<ul class="jobs">${shown.map((i) => renderJob(i, names)).join("")}</ul>` : ""}
        ${open && hidden > 0 ? `<button type="button" class="more" data-expand="${group.id}">Show all ${group.items.length} ${escapeHtml(group.label.toLowerCase())}</button>` : ""}
      </section>`;
  }).join("");
}
