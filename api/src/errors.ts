/**
 * Base class for all application errors. Gives every layer a common type to
 * catch on while keeping a stable `.name` for logging/monitoring.
 */
export class AppError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** Bad or missing configuration (invalid env vars, etc.). */
export class ConfigError extends AppError {}

/** Failure at an external data source (e.g. the Apify actor run). */
export class PostSourceError extends AppError {}

/** Failure interacting with persistence (e.g. MongoDB). */
export class RepositoryError extends AppError {}

/** Failure inside a service-level orchestration step. */
export class IngestionError extends AppError {}

/** Extract a stable, single-line message from an unknown thrown value. */
export function toErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Unknown error';
}
