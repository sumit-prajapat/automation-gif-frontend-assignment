// The overview page. Its numbers come from the same data and the same rules
// as the workspace, so the page never claims "10 late" when it's 9.
import { initTheme } from "./theme.js";
import { loadData, decorate } from "./data.js";

initTheme();

function fillTicker(parts) {
  const track = document.getElementById("ticker");
  // Two copies side by side; the animation slides by exactly one copy.
  const run = parts.map((p) => `<span>${p}</span><span class="tick-dot">✦</span>`).join("");
  track.innerHTML = run + run;
}

const fallback = { late: 10, today: 5, stuck: 12, jobs: 50, clients: 5 };

async function main() {
  let n = fallback;
  try {
    const { today, items } = await loadData();
    const all = decorate(items, today);
    n = {
      late: all.filter((i) => i.isLate).length,
      today: all.filter((i) => i.isToday).length,
      stuck: all.filter((i) => i.isStuck).length,
      jobs: all.length,
      clients: new Set(all.map((i) => i.client)).size,
    };
  } catch {
    // Served from file:// or the data failed: keep the numbers in the HTML.
  }
  for (const el of document.querySelectorAll("[data-count]")) el.textContent = n[el.dataset.count];
  fillTicker([
    `${n.late} late`, `${n.today} due today`, `${n.stuck} waiting on someone`,
    `${n.jobs} jobs`, `${n.clients} clients`, "3 questions", "under 5 seconds",
  ]);
}

// Fade sections in as they scroll into view.
const io = "IntersectionObserver" in window && new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
}, { threshold: 0.12 });
for (const el of document.querySelectorAll(".section, .closing")) {
  if (io) { el.classList.add("reveal"); io.observe(el); }
}

main();
