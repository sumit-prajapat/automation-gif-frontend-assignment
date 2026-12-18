import { escapeHtml, BUCKETS, sortFor, formatLongDate } from "./data.js";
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

  target.classList.toggle("is-empty", items.length === 0);
  target.innerHTML = tiles.map((tile) => {
    const active = state.focus === tile.id;
    return `
      <button type="button" class="answer" data-tone="${tile.id}" data-focus="${tile.id}"
              aria-pressed="${active}"${items.length === 0 ? " disabled" : ""}>
        ${active ? `<span class="answer-clear" aria-hidden="true">✕ clear</span>` : ""}
        <span class="answer-figure">${tile.count}</span>
        <span class="answer-label">${escapeHtml(tile.label)}</span>
        <span class="answer-detail">${escapeHtml(tile.detail)}</span>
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
    <div class="owners-list" role="img" title="${escapeHtml(full.join(", "))}" aria-label="Owners: ${escapeHtml(full.join(", "))}">
      ${item.owners.map((o) => `<span class="avatar" aria-hidden="true">${escapeHtml(o)}</span>`).join("")}
    </div>`;
}

function renderJob(item, names) {
  return `
    <li class="job${item.isDone ? " is-done" : ""}" data-bucket="${item.bucket}">
      <div>
        <p class="job-title"><button type="button" class="job-open" data-open="${escapeHtml(item.id)}">${escapeHtml(item.title)}</button></p>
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
    items: items.filter((i) => i.bucket === bucket.id).sort(sortFor(bucket.id)),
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

const FOCUS_LABELS = { late: "Late", today: "Due today", stuck: "Waiting on someone" };

/** Fill the selects once per dataset; options come from the data, not a list in the code. */
export function fillFilterOptions(dom, items, people) {
  const uniq = (key) => [...new Set(items.map((i) => i[key]))].sort();
  const opt = (value, label, current) =>
    `<option value="${escapeHtml(value)}"${value === current ? " selected" : ""}>${escapeHtml(label)}</option>`;
  dom.client.innerHTML = opt("all", "All clients", state.client) + uniq("client").map((c) => opt(c, c, state.client)).join("");
  dom.type.innerHTML = opt("all", "All types", state.type) + uniq("type").map((t) => opt(t, t, state.type)).join("");
  const owners = new Set(items.flatMap((i) => i.owners));
  dom.owner.innerHTML = opt("all", "Everyone", state.owner) + people
    .filter((p) => owners.has(p.initials))
    .map((p) => opt(p.initials, `${p.name} (${p.role})`, state.owner)).join("");
}

/** Keep the controls in step with state when something else (a tile, a chip) changed it. */
export function syncFilterControls(dom) {
  if (dom.query !== document.activeElement) dom.query.value = state.query;
  for (const key of ["client", "owner", "type"]) {
    dom[key].value = state[key];
    dom[key].classList.toggle("is-set", state[key] !== "all");
  }
}

/** "Showing 12 of 50" plus one removable chip per active filter. */
export function renderResultLine(target, shown, total, names) {
  const chips = [];
  if (state.focus) chips.push(["focus", FOCUS_LABELS[state.focus]]);
  if (state.client !== "all") chips.push(["client", state.client]);
  if (state.owner !== "all") chips.push(["owner", names.get(state.owner)?.name ?? state.owner]);
  if (state.type !== "all") chips.push(["type", state.type]);
  if (state.query.trim()) chips.push(["query", `“${state.query.trim()}”`]);

  const count = chips.length
    ? `Showing ${shown} of ${total}`
    : `${total} jobs · open work first, done is folded away`;
  target.innerHTML =
    `<span>${count}</span>` +
    chips.map(([key, label]) =>
      `<button type="button" class="chip" data-clear="${key}" aria-label="Remove filter: ${escapeHtml(label)}">${escapeHtml(label)}<span aria-hidden="true">×</span></button>`,
    ).join("") +
    (chips.length > 1 ? `<button type="button" class="link-button" data-clear="all">Clear all</button>` : "");
}

/** No data at all: a different problem from "your filters hide everything". */
export function renderNoData(target) {
  target.innerHTML = `
    <div class="empty">
      <h2>No work yet</h2>
      <p>When jobs are added for any client, the late ones, the ones due today and the ones waiting on someone will show up here first.</p>
    </div>`;
}

export function renderNoMatch(target) {
  const good = state.focus && !state.query.trim() && state.client === "all" && state.owner === "all" && state.type === "all";
  const messages = {
    late: ["Nothing is late", "Every open job is on or ahead of its due date."],
    today: ["Nothing lands today", "No open job is due today."],
    stuck: ["Nothing is held up", "No job is blocked or waiting on a client."],
  };
  const [title, body] = good ? messages[state.focus]
    : state.focus
      ? [`${messages[state.focus][0]} here`, "Nothing in this filtered view is " + { late: "late", today: "due today", stuck: "blocked or with the client" }[state.focus] + ". Remove a filter to look wider."]
      : ["No jobs match", "Nothing fits all of these filters together. Remove one, or clear them all."];
  target.innerHTML = `
    <div class="empty"${good ? ' data-tone="good"' : ""}>
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(body)}</p>
      <button type="button" class="button" data-clear="all">Show all work</button>
    </div>`;
}

export function renderError(target, error) {
  target.innerHTML = `
    <div class="empty">
      <h2>Couldn't load the work list</h2>
      <p>${escapeHtml(error.message)}. If you opened the file directly, serve the folder instead (see README).</p>
      <button type="button" class="button" onclick="location.reload()">Try again</button>
    </div>`;
}

const PRIORITY_LABELS = { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" };

/** One sentence on why this job sits where it does in the list. */
function whyLine(item) {
  const parts = [];
  if (item.isDone) parts.push("Finished.");
  else if (item.isLate) parts.push(`${item.dueLabel.replace(/^./, (c) => c.toUpperCase())}: it was due ${formatLongDate(item.due)}.`);
  else if (item.isToday) parts.push("Due today.");
  else parts.push(`Due ${formatLongDate(item.due)}, in ${item.days === 1 ? "1 day" : `${item.days} days`}.`);
  if (item.isBlocked) parts.push("Blocked: it can't move until someone clears it.");
  if (item.withClient) parts.push("With the client: waiting on their feedback.");
  return parts.join(" ");
}

/** The detail panel: everything about one job, one click away from the row. */
export function renderDetail(target, item, names) {
  const owners = item.owners.map((o) => names.get(o) ?? { initials: o, name: o, role: "" });
  const row = (label, value) => `<div><dt>${escapeHtml(label)}</dt><dd>${value}</dd></div>`;
  target.dataset.bucket = item.bucket;
  target.innerHTML = `
    <div class="drawer-head">
      <p class="drawer-id">${escapeHtml(item.id)}</p>
      <form method="dialog"><button class="drawer-close" aria-label="Close details">×</button></form>
    </div>
    <h2 id="drawer-title">${escapeHtml(item.title)}</h2>
    <p class="drawer-why">${escapeHtml(whyLine(item))}</p>
    <div class="tags">${tagsFor(item)}</div>
    <dl class="drawer-facts">
      ${row("Due", `<time datetime="${escapeHtml(item.due)}">${escapeHtml(formatLongDate(item.due, true))}</time> <span class="drawer-due">${escapeHtml(item.dueLabel)}</span>`)}
      ${row("Status", escapeHtml(item.statusLabel))}
      ${row("Priority", escapeHtml(PRIORITY_LABELS[item.priority] ?? item.priority))}
      ${row("Client", escapeHtml(item.client))}
      ${row("Brand", escapeHtml(item.brand))}
      ${row("Type", escapeHtml(item.type))}
    </dl>
    <h3 class="drawer-sub">${owners.length === 1 ? "Owner" : "Owners"}</h3>
    <ul class="drawer-owners">
      ${owners.map((p) => `
        <li>
          <span class="avatar" aria-hidden="true">${escapeHtml(p.initials)}</span>
          <span><span class="drawer-owner-name">${escapeHtml(p.name)}</span>${p.role ? `<span class="drawer-owner-role">${escapeHtml(p.role)}</span>` : ""}</span>
        </li>`).join("")}
    </ul>`;
}

/**
 * Admin: the team and what each person is carrying, built from the same
 * jobs as the list. Sorted by late work first, because that's where a lead
 * would step in. "Open their jobs" jumps back to All work, filtered.
 */
export function renderTeam(target, items, people) {
  const open = items.filter((i) => i.isOpen);
  if (!open.length) {
    target.innerHTML = `
      <div class="empty">
        <h2>No one is carrying open work</h2>
        <p>When jobs are added, each person's load (and how much of it is late) will show up here.</p>
      </div>`;
    return;
  }
  const rows = people
    .map((p) => {
      const mine = open.filter((i) => i.owners.includes(p.initials));
      return {
        ...p,
        open: mine.length,
        late: mine.filter((i) => i.isLate).length,
        today: mine.filter((i) => i.isToday).length,
        stuck: mine.filter((i) => i.isStuck).length,
        clients: [...new Set(mine.map((i) => i.client))].sort(),
      };
    })
    .sort((a, b) => b.late - a.late || b.open - a.open);
  const most = Math.max(1, ...rows.map((r) => r.open));
  const totalLate = open.filter((i) => i.isLate).length;
  const busy = rows.filter((r) => r.open).length;

  target.innerHTML = `
    <p class="page-lede">${open.length} open jobs across ${busy} people.${totalLate
      ? ` <strong class="tone-late">${totalLate} are late</strong>, and most of that sits with the first cards below.` : ""}</p>
    <div class="team">
      ${rows.map((p) => `
        <article class="person">
          <header class="person-head">
            <span class="avatar avatar-lg" aria-hidden="true">${escapeHtml(p.initials)}</span>
            <div>
              <h2>${escapeHtml(p.name)}</h2>
              <p class="person-role">${escapeHtml(p.role)}</p>
            </div>
          </header>
          <div class="person-load" aria-hidden="true">
            <span class="load-open" style="width:${(p.open / most) * 100}%">
              <span class="load-late" style="width:${p.open ? (p.late / p.open) * 100 : 0}%"></span>
            </span>
          </div>
          <dl class="person-stats">
            <div><dt>Open</dt><dd>${p.open}</dd></div>
            <div data-tone="late"><dt>Late</dt><dd>${p.late}</dd></div>
            <div data-tone="today"><dt>Today</dt><dd>${p.today}</dd></div>
            <div data-tone="stuck"><dt>Waiting</dt><dd>${p.stuck}</dd></div>
          </dl>
          <p class="person-clients">${p.clients.length ? escapeHtml(p.clients.join(" · ")) : "No open jobs"}</p>
          <button type="button" class="person-go" data-person="${escapeHtml(p.initials)}"${p.open ? "" : " disabled"}>
            Open their jobs <span aria-hidden="true">→</span>
          </button>
        </article>`).join("")}
    </div>`;
}

/** Hiring isn't in this tracker's data, so the page says that plainly
 *  instead of inventing roles, and points to where the load actually is. */
export function renderHiring(target) {
  target.innerHTML = `
    <div class="empty">
      <h2>Hiring isn't tracked here yet</h2>
      <p>This tracker only holds client jobs, so there are no open roles to show.
         If you're here to see where the team is stretched, the workload page shows who is carrying the late work.</p>
      <button type="button" class="button" data-view="admin">See team workload</button>
    </div>`;
}
