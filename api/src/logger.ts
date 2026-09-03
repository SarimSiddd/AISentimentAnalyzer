import pino from 'pino';
import type { Logger as PinoLogger } from 'pino';

/**
 * The slice of pino's API the application depends on. Kept minimal so tests
 * can pass a trivial stub and pino itself never leaks into service logic.
 */
export type Logger = Pick<PinoLogger, 'debug' | 'info' | 'warn' | 'error'>;

/**
 * Create a pino logger. Uses a pretty transport when attached to a TTY in a
 * non-test process; plain JSON otherwise (and never spawns worker threads in
 * tests, which would otherwise leave dangling handles behind).
 */
export function createLogger(): Logger {
  const isTest = process.env.NODE_ENV === 'test';
  const level = (process.env.LOG_LEVEL as PinoLogger['level'] | undefined) ?? 'info';
  const pretty = !isTest && Boolean(process.stdout.isTTY);

  if (pretty) {
    return pino(
      { level },
      pino.transport({
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:standard' },
      }),
    );
  }
  return pino({ level });
}
