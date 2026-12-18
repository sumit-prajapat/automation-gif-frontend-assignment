// Loading and interpreting the data.
//
// The raw JSON says *what* a job is. The screen needs to know *when it hurts*,
// so everything the list and the headline numbers need is derived once, here,
// and never recomputed during rendering.

export const STATUS_LABELS = {
  todo: "To do",
  in_progress: "In progress",
  client_review: "With client",
  blocked: "Blocked",
  done: "Done",
};

const PRIORITY_RANK = { urgent: 0, high: 1, normal: 2, low: 3 };
const DAY = 86400000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Parse YYYY-MM-DD as UTC, so the bucket a job lands in never depends on the
 *  viewer's timezone. */
function toUTC(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function daysBetween(fromIso, toIso) {
  return Math.round((toUTC(toIso) - toUTC(fromIso)) / DAY);
}

export function formatDue(iso) {
  const [, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "Friday 20 Nov" (or "Friday 20 Nov 2026" with year). Every "late" and
 *  "due today" on the page is relative to this date, so the page says it. */
export function formatLongDate(iso, withYear = false) {
  const [y, m, d] = iso.split("-").map(Number);
  const weekday = WEEKDAYS_LONG[new Date(toUTC(iso)).getUTCDay()];
  return `${weekday} ${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}

/** Plain-language due text. "3 days late" is readable at a glance; "Nov 17" is not. */
function dueLabel(days, iso) {
  if (days < -1) return `${Math.abs(days)} days late`;
  if (days === -1) return "1 day late";
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days <= 6) return `${WEEKDAYS[new Date(toUTC(iso)).getUTCDay()]} ${formatDue(iso)}`;
  return formatDue(iso);
}

/**
 * Buckets, in the order a person works through them at 10 am.
 * A job sits in exactly one bucket; tags on the row keep the rest of the truth
 * (a late job that is also blocked still shows a Blocked tag).
 */
export const BUCKETS = [
  { id: "late", label: "Late", hint: "past its due date and not finished" },
  { id: "today", label: "Due today", hint: "lands today" },
  { id: "stuck", label: "Waiting on someone", hint: "blocked, or sitting with the client" },
  { id: "week", label: "Next 7 days", hint: "" },
  { id: "later", label: "Later", hint: "" },
  { id: "done", label: "Done", hint: "" },
];

function bucketFor(item, days) {
  if (item.status === "done") return "done";
  if (days < 0) return "late";
  if (days === 0) return "today";
  if (item.status === "blocked" || item.status === "client_review") return "stuck";
  if (days <= 7) return "week";
  return "later";
}

export function decorate(items, today) {
  return items.map((item) => {
    const days = daysBetween(today, item.due);
    const isDone = item.status === "done";
    return {
      ...item,
      days,
      isDone,
      isOpen: !isDone,
      isLate: !isDone && days < 0,
      isToday: !isDone && days === 0,
      isBlocked: item.status === "blocked",
      withClient: item.status === "client_review",
      // "Stuck" = somebody else holds it. Worth counting even when it is also late.
      isStuck: !isDone && (item.status === "blocked" || item.status === "client_review"),
      bucket: bucketFor(item, days),
      dueLabel: dueLabel(days, item.due),
      statusLabel: STATUS_LABELS[item.status],
      priorityRank: PRIORITY_RANK[item.priority] ?? 9,
    };
  });
}

/** Inside a group: priority first, then the soonest (or most overdue) date.
 *  The group already answers "how urgent", so the sort answers "which first". */
export function triageSort(a, b) {
  if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
  if (a.days !== b.days) return a.days - b.days;
  return a.id.localeCompare(b.id);
}

/** Late is the exception: the question there is "how late", so the most
 *  overdue job leads and the column of "N days late" reads in order.
 *  Priority still breaks ties, and the Urgent/High tag stays on the row. */
function lateSort(a, b) {
  if (a.days !== b.days) return a.days - b.days;
  if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
  return a.id.localeCompare(b.id);
}

export function sortFor(bucketId) {
  return bucketId === "late" ? lateSort : triageSort;
}

/**
 * The overloaded state: five times the data, built from the real rows so the
 * shape of the work stays believable. Deterministic, so the state looks the
 * same every time it is opened.
 */
export function multiply(items, factor = 5) {
  const statuses = ["todo", "in_progress", "client_review", "blocked", "done"];
  const priorities = ["low", "normal", "high", "urgent"];
  const out = [];
  for (let copy = 0; copy < factor; copy += 1) {
    items.forEach((item, index) => {
      if (copy === 0) { out.push(item); return; }
      const seed = copy * 37 + index * 13;
      const shift = ((seed % 23) - 9) + copy; // spread due dates either side of today
      const due = new Date(toUTC(item.due) + shift * DAY).toISOString().slice(0, 10);
      out.push({
        ...item,
        id: `${item.id}-${copy + 1}`,
        due,
        status: seed % 4 === 0 ? statuses[seed % statuses.length] : item.status,
        priority: seed % 3 === 0 ? priorities[seed % priorities.length] : item.priority,
      });
    });
  }
  return out;
}

export async function loadData() {
  const [work, directory] = await Promise.all([
    fetch("data/work-items.json").then((r) => {
      if (!r.ok) throw new Error(`work-items.json: ${r.status}`);
      return r.json();
    }),
    fetch("data/people-and-clients.json").then((r) => {
      if (!r.ok) throw new Error(`people-and-clients.json: ${r.status}`);
      return r.json();
    }),
  ]);
  const names = new Map(directory.people.map((p) => [p.initials, p]));
  return { today: work.today, items: work.items, people: directory.people, clients: directory.clients, names };
}

/** Everything rendered through innerHTML goes through this first. */
export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}
