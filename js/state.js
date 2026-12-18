// One object holds the whole screen's state; every change re-renders from it.
// Small enough not to need a framework, explicit enough to debug.

const listeners = new Set();

/**
 * The sidebar's views. The three production stages split the 11 job types
 * so every job sits in exactly one stage (13 + 16 + 21 = 50); each stage
 * opens the same triage screen limited to its types. Admin and Hiring are
 * internal pages, not job lists.
 */
export const VIEWS = {
  all: { label: "All work", section: "Production" },
  shoots: {
    label: "Shoots", section: "Production",
    blurb: "Pre-production: scripts, storyboards and shoot prep.",
    types: ["Script", "Storyboard", "Shoot Prep"],
  },
  post: {
    label: "Post", section: "Production",
    blurb: "Edit to finish: cuts, feedback, grade and sound.",
    types: ["Offline Cut", "Online Cut", "Edit Feedback", "Colour Grade", "Sound Mix"],
  },
  deliveries: {
    label: "Deliveries", section: "Production",
    blurb: "What ships: final deliveries and the thumbnails and captions that go with them.",
    types: ["Final Delivery", "Thumbnail", "Caption Copy"],
  },
  admin: { label: "Admin", section: "Internal", title: "Team & workload", page: "team",
           blurb: "Who is carrying what, and how much of it is late." },
  hiring: { label: "Hiring", section: "Internal", page: "hiring" },
};

/** Jobs in a view: a stage keeps only its types; every other view sees all. */
export function inView(items, view) {
  const types = VIEWS[view]?.types;
  return types ? items.filter((i) => types.includes(i.type)) : items;
}

export const state = {
  dataset: "real",     // real | empty | overloaded
  view: "all",         // a key of VIEWS
  focus: null,         // late | today | stuck — set by the headline tiles
  client: "all",
  owner: "all",
  type: "all",
  query: "",
  showDone: false,
  expanded: new Set(), // group ids the person has expanded past the cap
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function update(patch) {
  Object.assign(state, patch);
  for (const fn of listeners) fn(state);
}

/** Toggle a headline tile: clicking the active one clears it. */
export function toggleFocus(focus) {
  update({ focus: state.focus === focus ? null : focus, expanded: new Set() });
}

export function resetFilters() {
  update({
    focus: null, client: "all", owner: "all", type: "all",
    query: "", showDone: false, expanded: new Set(),
  });
}

export function hasActiveFilters() {
  return Boolean(
    state.focus || state.client !== "all" || state.owner !== "all" ||
    state.type !== "all" || state.query.trim() || state.showDone,
  );
}

const FOCUS_TEST = {
  late: (i) => i.isLate,
  today: (i) => i.isToday,
  stuck: (i) => i.isStuck,
};

/** Filters that are *not* the headline tiles. The tile counts are computed from
 *  this set, so clicking "Late" never zeroes the other two numbers. */
export function applyBaseFilters(items) {
  const query = state.query.trim().toLowerCase();
  return inView(items, state.view).filter((item) => {
    if (state.client !== "all" && item.client !== state.client) return false;
    if (state.type !== "all" && item.type !== state.type) return false;
    if (state.owner !== "all" && !item.owners.includes(state.owner)) return false;
    if (!query) return true;
    return (
      item.title.toLowerCase().includes(query) ||
      item.id.toLowerCase().includes(query) ||
      item.brand.toLowerCase().includes(query) ||
      item.client.toLowerCase().includes(query)
    );
  });
}

export function applyFocus(items) {
  if (!state.focus) return items;
  return items.filter(FOCUS_TEST[state.focus]);
}
