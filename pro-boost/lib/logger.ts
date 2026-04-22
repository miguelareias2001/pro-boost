import { nanoid } from "nanoid";

/**
 * Log levels - priority order (lower number = more verbose)
 */
type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

/**
 * Get current log level from environment variable
 * Defaults to "info" if not set or invalid
 */
function getLogLevel(): LogLevel {
  const envLevel = process.env.LOG_LEVEL?.toLowerCase();
  if (envLevel && envLevel in LOG_LEVELS) {
    return envLevel as LogLevel;
  }
  return "info";
}

const currentLevel = getLogLevel();

/**
 * Get current log level number for comparison
 */
function getLevelNumber(level: LogLevel): number {
  return LOG_LEVELS[level];
}

const currentLevelNum = getLevelNumber(currentLevel);

/**
 * Check if a given log level should be logged
 */
function shouldLog(level: LogLevel): boolean {
  return getLevelNumber(level) >= currentLevelNum;
}

/**
 * Format timestamp for logs
 */
function formatTime(): string {
  return new Date().toISOString();
}

/**
 * Get NODE_ENV for production detection
 */
function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Core logging function - handles both human-readable and JSON output
 */
function log(
  level: LogLevel,
  ctx: string,
  msg: string,
  data?: unknown
): void {
  if (!shouldLog(level)) return;

  const timestamp = formatTime();

  if (isProduction()) {
    // JSON output for log aggregation (Datadog, Logtail, etc.)
    const logEntry = {
      level,
      time: timestamp,
      context: ctx,
      message: msg,
      ...(data !== undefined && { data }),
    };
    console.log(JSON.stringify(logEntry));
  } else {
    // Human-readable output for development
    const prefix = `${timestamp} [${level.toUpperCase()}] ${ctx}`;
    if (data !== undefined) {
      console.log(prefix, msg, data);
    } else {
      console.log(prefix, msg);
    }
  }
}

/**
 * Public logging API
 */
export function logError(ctx: string, msg: string, err?: unknown): void {
  log("error", ctx, msg, err instanceof Error ? { message: err.message, stack: err.stack } : err);
}

export function logWarn(ctx: string, msg: string, data?: unknown): void {
  log("warn", ctx, msg, data);
}

export function logInfo(ctx: string, msg: string, data?: unknown): void {
  log("info", ctx, msg, data);
}

export function logDebug(ctx: string, msg: string, data?: unknown): void {
  log("debug", ctx, msg, data);
}

/**
 * Audit log for sensitive operations (payments, credit changes, etc.)
 * Always logged (ignores LOG_LEVEL) as JSON for log aggregation
 */
export function logAudit(
  ctx: string,
  action: string,
  meta: Record<string, unknown>
): void {
  const auditEntry = {
    level: "audit",
    time: formatTime(),
    context: ctx,
    action,
    ...meta,
  };
  console.log(JSON.stringify(auditEntry));
}

/**
 * Generate a request ID for request correlation
 */
export function generateRequestId(): string {
  return nanoid(21);
}