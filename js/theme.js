// Theme: follows the system by default, and remembers an explicit choice.
// localStorage can throw (private mode, blocked storage), so every call is guarded.

const KEY = "allwork.theme";
const root = document.documentElement;

function read() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
function write(value) {
  try {
    if (value === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, value);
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
  const choice = stored === "light" || stored === "dark" ? stored : "system";
  applyTheme(choice);
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-theme-choice]");
    if (button) applyTheme(button.dataset.themeChoice);
  });
}
