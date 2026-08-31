import { z } from 'zod';

import { ConfigError } from '../errors.js';

const logLevels = ['fatal', 'error', 'warn', 'info', 'debug', 'trace'] as const;

const envSchema = z.object({
  /** Apify API token — https://console.apify.com/account/integrations */
  APIFY_TOKEN: z.string().min(1, 'APIFY_TOKEN is required'),
  /** MongoDB connection string */
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  /** Database name used by the client when the URI carries none */
  MONGODB_DB: z.string().min(1).default('aisentimentanalyzer'),
  /** Apify actor used to scrape Reddit */
  APIFY_ACTOR_ID: z.string().min(1).default('trudax/reddit-scraper-lite'),
  /** Comma-separated subreddits used when no --subreddit flag is given */
  SUBREDDITS: z
    .string()
    .default('wallstreetbets,stocks,investing')
    .transform((value) =>
      value
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 0),
    ),
  LOG_LEVEL: z.enum(logLevels).default('info'),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validate and normalize the environment. Throws {@link ConfigError} with a
 * readable message when a required value is missing or malformed.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new ConfigError(`Invalid environment: ${details}`);
  }
  return parsed.data;
}
