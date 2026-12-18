// Theme: light by default, whatever the visitor's system is set to. Light,
// Auto (follow the system) and Dark are all remembered once picked.
// localStorage can throw (private mode, blocked storage), so every call is guarded.

const KEY = "allwork.theme";
const root = document.documentElement;

function read() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
function write(value) {
  try {
    localStorage.setItem(KEY, value);
  } catch { /* preference just won't persist */ }
}

export function applyTheme(choice) {
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
  write(choice);
  for (const button of document.querySelectorAll("[data-theme-choice]")) {
    button.setAttribute("aria-pressed", String(button.dataset.themeChoice === choice));
  }
}

export function initTheme() {
  const stored = read();
  const choice = stored === "dark" || stored === "system" ? stored : "light";
  applyTheme(choice);
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-theme-choice]");
    if (button) applyTheme(button.dataset.themeChoice);
  });
}
