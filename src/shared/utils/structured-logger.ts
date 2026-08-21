type LogLevel = "info" | "error";
type Logger = Pick<Console, LogLevel>;

export function writeStructuredLog(
  logger: Logger,
  level: LogLevel,
  event: Readonly<Record<string, unknown>>,
): void {
  logger[level](JSON.stringify(event));
}
