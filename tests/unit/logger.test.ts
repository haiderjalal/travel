import { describe, expect, it } from "vitest";

import { createLogger, formatLogEntry } from "@/lib/logging/logger";
import { redactFields } from "@/lib/logging/redaction";

const FIXED_TIME = new Date("2026-01-01T00:00:00.000Z");

function captureLines(minLevel?: "debug" | "info" | "warn" | "error"): {
  lines: string[];
  logger: ReturnType<typeof createLogger>;
} {
  const lines: string[] = [];
  const logger = createLogger({
    minLevel,
    now: () => FIXED_TIME,
    sink: (line) => lines.push(line),
  });
  return { lines, logger };
}

describe("redactFields", () => {
  it("redacts credentials and personal data by key name", () => {
    const result = redactFields({
      password: "hunter2",
      accessToken: "abc",
      customer_email: "a@example.com",
      phone: "+92 300 0000000",
      userId: "u-1",
    });
    expect(result).toEqual({
      password: "[REDACTED]",
      accessToken: "[REDACTED]",
      customer_email: "[REDACTED]",
      phone: "[REDACTED]",
      userId: "u-1",
    });
  });

  it("does not mutate its input", () => {
    const input = { password: "x" };
    redactFields(input);
    expect(input.password).toBe("x");
  });
});

describe("createLogger", () => {
  it("writes one JSON line with level, time and message", () => {
    const { lines, logger } = captureLines();
    logger.info("Inquiry submitted", { inquiryId: "i-1" });
    expect(JSON.parse(lines[0] ?? "{}")).toEqual({
      level: "info",
      time: "2026-01-01T00:00:00.000Z",
      message: "Inquiry submitted",
      inquiryId: "i-1",
    });
  });

  it("drops entries below the minimum level", () => {
    const { lines, logger } = captureLines("warn");
    logger.debug("noise");
    logger.info("noise");
    logger.warn("kept");
    expect(lines).toHaveLength(1);
  });

  it("adds child bindings such as a request ID to every entry", () => {
    const { lines, logger } = captureLines();
    logger.child({ requestId: "req-12345678" }).info("Handled");
    expect(JSON.parse(lines[0] ?? "{}")).toMatchObject({ requestId: "req-12345678" });
  });

  it("serialises errors to name and message without a stack trace", () => {
    const { lines, logger } = captureLines();
    logger.error("Failed", { error: new TypeError("bad input") });
    const parsed = JSON.parse(lines[0] ?? "{}") as { error: Record<string, unknown> };
    expect(parsed.error).toEqual({ name: "TypeError", message: "bad input" });
  });

  it("redacts sensitive fields in the emitted line", () => {
    const { lines, logger } = captureLines();
    logger.info("Login", { password: "hunter2" });
    expect(lines[0]).not.toContain("hunter2");
  });
});

describe("formatLogEntry", () => {
  it("produces valid JSON even when field values contain quotes", () => {
    const line = formatLogEntry({
      level: "info",
      time: FIXED_TIME.toISOString(),
      message: 'quote "inside"',
      fields: {},
    });
    expect(() => JSON.parse(line)).not.toThrow();
  });
});
