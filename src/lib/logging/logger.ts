import { redactFields } from "@/lib/logging/redaction";

export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_RANK: Readonly<Record<LogLevel, number>> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export interface LogEntry {
  level: LogLevel;
  time: string;
  message: string;
  fields: Record<string, unknown>;
}

export type LogSink = (line: string, level: LogLevel) => void;

export interface LoggerOptions {
  minLevel?: LogLevel;
  sink?: LogSink;
  now?: () => Date;
  bindings?: Readonly<Record<string, unknown>>;
}

export interface Logger {
  debug(message: string, fields?: Record<string, unknown>): void;
  info(message: string, fields?: Record<string, unknown>): void;
  warn(message: string, fields?: Record<string, unknown>): void;
  error(message: string, fields?: Record<string, unknown>): void;
  /** Returns a logger that adds `bindings` (such as a request ID) to every entry. */
  child(bindings: Record<string, unknown>): Logger;
}

/**
 * Serialises errors to name and message only. Stack traces stay out of the
 * default output, because they can expose internal file paths.
 */
function serialiseErrorFields(fields: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    result[key] =
      value instanceof Error ? { name: value.name, message: value.message } : value;
  }
  return result;
}

export function formatLogEntry(entry: LogEntry): string {
  return JSON.stringify({
    level: entry.level,
    time: entry.time,
    message: entry.message,
    ...redactFields(serialiseErrorFields(entry.fields)),
  });
}

/** Default sink: one JSON line per entry on stdout (info and below) or stderr. */
const defaultSink: LogSink = (line, level) => {
  const stream = LEVEL_RANK[level] >= LEVEL_RANK.warn ? process.stderr : process.stdout;
  stream.write(`${line}\n`);
};

export function createLogger(options: LoggerOptions = {}): Logger {
  const minRank = LEVEL_RANK[options.minLevel ?? "info"];
  const sink = options.sink ?? defaultSink;
  const now = options.now ?? (() => new Date());
  const bindings = options.bindings ?? {};

  const write = (level: LogLevel, message: string, fields: Record<string, unknown> = {}): void => {
    if (LEVEL_RANK[level] < minRank) {
      return;
    }
    const line = formatLogEntry({
      level,
      time: now().toISOString(),
      message,
      fields: { ...bindings, ...fields },
    });
    sink(line, level);
  };

  return {
    debug: (message, fields) => write("debug", message, fields),
    info: (message, fields) => write("info", message, fields),
    warn: (message, fields) => write("warn", message, fields),
    error: (message, fields) => write("error", message, fields),
    child: (childBindings) =>
      createLogger({ minLevel: options.minLevel, sink, now, bindings: { ...bindings, ...childBindings } }),
  };
}

/** Application logger. Import this rather than calling console directly. */
export const logger: Logger = createLogger();
