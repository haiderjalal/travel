export type ThemeChoice = "light" | "dark";

/** Key used by both the pre-paint script and the toggle; keep them in sync via this constant. */
export const THEME_STORAGE_KEY = "safarnama-theme";

const listeners = new Set<() => void>();

/** Reads the saved choice. Storage can throw (private mode), so failures mean "no choice". */
export function readThemePreference(): ThemeChoice | null {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

/** Server snapshot: no preference is known before the browser runs. */
export function getServerThemePreference(): null {
  return null;
}

/** Saves the choice, applies it to the document, and notifies subscribed components. */
export function writeThemePreference(next: ThemeChoice): void {
  document.documentElement.dataset.theme = next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Storage unavailable: the choice still applies for this page view.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeToThemePreference(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
