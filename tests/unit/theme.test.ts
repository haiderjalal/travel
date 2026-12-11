import { describe, expect, it } from "vitest";

import { contrastRatio } from "@/lib/theme/contrast";
import { DARK_TOKENS, LIGHT_TOKENS, type ThemeTokens } from "@/lib/theme/tokens";

/** WCAG AA: 4.5:1 for body text, 3:1 for large text and UI/focus indicators. */
const TEXT_MIN = 4.5;
const UI_MIN = 3;

function checkTheme(name: string, tokens: ThemeTokens): void {
  describe(`${name} theme contrast`, () => {
    it("body text on background meets AA", () => {
      expect(contrastRatio(tokens.text, tokens.background)).toBeGreaterThanOrEqual(TEXT_MIN);
    });

    it("muted text on background meets AA", () => {
      expect(contrastRatio(tokens.textMuted, tokens.background)).toBeGreaterThanOrEqual(TEXT_MIN);
    });

    it("body text on surface meets AA", () => {
      expect(contrastRatio(tokens.text, tokens.surface)).toBeGreaterThanOrEqual(TEXT_MIN);
    });

    it("primary button label meets AA", () => {
      expect(
        contrastRatio(tokens.primaryForeground, tokens.primary),
      ).toBeGreaterThanOrEqual(TEXT_MIN);
    });

    it("accent label meets AA", () => {
      expect(
        contrastRatio(tokens.accentForeground, tokens.accent),
      ).toBeGreaterThanOrEqual(TEXT_MIN);
    });

    it("focus indicator on background meets the 3:1 UI minimum", () => {
      expect(contrastRatio(tokens.focus, tokens.background)).toBeGreaterThanOrEqual(UI_MIN);
    });

    it("border on background meets the 3:1 UI minimum", () => {
      expect(contrastRatio(tokens.border, tokens.background)).toBeGreaterThanOrEqual(UI_MIN);
    });
  });
}

checkTheme("light", LIGHT_TOKENS);
checkTheme("dark", DARK_TOKENS);
