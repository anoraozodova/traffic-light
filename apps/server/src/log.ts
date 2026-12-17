import type { LogLevel, LogLine } from "@status-light/shared";
import { publish } from "./events";

const MAX_LINES = 100;
const buffer: LogLine[] = [];

/** Кольцевой буфер последних строк лога для UI. */
export function log(level: LogLevel, text: string): void {
  const line: LogLine = { at: Date.now(), level, text };
  buffer.push(line);
  if (buffer.length > MAX_LINES) buffer.shift();
  publish("log", { level, text });
  if (process.env.LOG_STDOUT === "1") console.log(`[${level}] ${text}`);
}

export function recentLogs(): LogLine[] {
  return [...buffer];
}
