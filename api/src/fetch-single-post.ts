import 'dotenv/config';
import { ApifyClient } from 'apify-client';

const APIFY_ACTOR_ID = process.env.APIFY_ACTOR_ID ?? 'trudax/reddit-scraper-lite';
const DEFAULT_SUBREDDIT = 'wallstreetbets';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing required env var: ${name}`);
    process.exit(1);
  }
  return value;
}

/**
 * Smallest unit of work: pull a single post from a subreddit via the Apify
 * Reddit scraper actor and return the raw item.
 */
async function fetchSinglePost(subreddit: string): Promise<unknown> {
  const token = requireEnv('APIFY_TOKEN');
  const client = new ApifyClient({ token });

  console.log(`Fetching the latest post from r/${subreddit} via ${APIFY_ACTOR_ID} ...`);
  const run = await client.actor(APIFY_ACTOR_ID).call({
    startUrls: [{ url: `https://www.reddit.com/r/${subreddit}/` }],
    skipComments: true,
    includeMediaLinks: true,
    sort: 'new',
    maxItems: 1,
    maxPostCount: 1,
  });

  if (run.status !== 'SUCCEEDED') {
    throw new Error(`Actor run ended with status '${run.status}'`);
  }

  const { items } = await client.dataset(run.defaultDatasetId).listItems();
  return items[0] ?? null;
}

async function main(): Promise<void> {
  const subreddit = process.argv[2] ?? DEFAULT_SUBREDDIT;
  try {
    const post = await fetchSinglePost(subreddit);
    if (!post) {
      console.log(`No posts returned for r/${subreddit}.`);
      process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify(post, null, 2));
  } catch (error) {
    console.error(
      `Failed to fetch post: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}

await main();
