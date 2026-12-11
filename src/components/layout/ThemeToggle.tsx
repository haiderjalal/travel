"use client";

import { useSyncExternalStore } from "react";

import type { Dictionary } from "@/lib/i18n/dictionaries";
import {
  getServerThemePreference,
  readThemePreference,
  subscribeToThemePreference,
  writeThemePreference,
} from "@/lib/theme/themePreference";

interface ThemeToggleProps {
  dictionary: Dictionary;
}

/**
 * Client Component. Switches between light and dark. With no saved choice the
 * page follows the operating-system preference and the button offers dark.
 */
export function ThemeToggle({ dictionary }: ThemeToggleProps): React.JSX.Element {
  const saved = useSyncExternalStore(
    subscribeToThemePreference,
    readThemePreference,
    getServerThemePreference,
  );
  const isDark = saved === "dark";
  const label = isDark ? dictionary.theme.light : dictionary.theme.dark;

  return (
    <button
      type="button"
      onClick={() => writeThemePreference(isDark ? "light" : "dark")}
      aria-label={`${dictionary.theme.label}: ${label}`}
      className="rounded-md border border-border px-3 py-2 text-sm font-medium text-text hover:bg-background"
    >
      {label}
    </button>
  );
}
