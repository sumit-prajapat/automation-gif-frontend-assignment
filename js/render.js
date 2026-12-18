import { escapeHtml } from "./data.js";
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
