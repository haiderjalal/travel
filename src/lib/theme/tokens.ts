/**
 * Northern Escape theme tokens (ADR-0001). These mirror the CSS variables in
 * `src/app/globals.css`; the contrast tests read from here so a colour change
 * that breaks WCAG AA fails CI.
 */
export interface ThemeTokens {
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryForeground: string;
  accent: string;
  accentForeground: string;
  border: string;
  focus: string;
}

export const LIGHT_TOKENS: ThemeTokens = {
  background: "#EAF2EF",
  surface: "#FFFFFF",
  text: "#172321",
  textMuted: "#3D5550",
  primary: "#123B35",
  primaryForeground: "#EAF2EF",
  accent: "#E5A84B",
  accentForeground: "#172321",
  border: "#6E8F88",
  focus: "#123B35",
};

export const DARK_TOKENS: ThemeTokens = {
  background: "#0E1A18",
  surface: "#172321",
  text: "#EAF2EF",
  textMuted: "#B5C9C4",
  primary: "#4FA99A",
  primaryForeground: "#0E1A18",
  accent: "#E5A84B",
  accentForeground: "#172321",
  border: "#5E8179",
  focus: "#4FA99A",
};
