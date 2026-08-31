# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

A Reddit sentiment & prediction tracker. It pulls posts from specific subreddits, uses an LLM to determine each post's sentiment (positive/negative) and extract any directional stock calls embedded in it, fetches real market prices for the tickers named, and grades whether those predictions actually played out.

Core loop: **scrape → extract signal → record prediction → wait → grade the result**.

## Current plan

Status: **planning / early scaffold** — no code implemented yet. Repo currently contains only `README.md` and an empty `api/` directory. The `README.md` is the detailed design doc; this file is the operating plan.

1. **Reddit ingestion (on demand)** — Pull new posts from a specific subreddit on demand (defaults: `wallstreetbets`, `stocks`, `investing`) via Apify Reddit scraper actors (`apify-client`). Ingestion must be callable as a one-off (`npm run ingest` / a function) with optional scheduling later.
2. **Store posts in MongoDB** — Raw posts stored immutably, deduped by post ID so on-demand pulls are idempotent. *(Note: README originally specified SQLite/Postgres via Prisma — MongoDB is the current decision.)*
3. **Connect to an exchange for predictions** — For tickers named in posts, fetch price data. "Exchange" here means a broker or market-data provider API (e.g. Alpaca, Polygon.io, `yahoo-finance2`), behind an adapter interface so the source is swappable.
4. **Grade predictions vs actual results** — When a post makes a directional call, snapshot baseline price at post time, then after the call's timeframe elapses compare against actual price action: directional accuracy, target hit, realized % return.
5. **AI intent & sentiment extraction** — LLM (Claude, structured outputs) classifies each post's sentiment and extracts prediction fields when a call is present.

Suggested build order: **1 → 2 → 5 → 3 → 4** (grading needs the extraction schema from 5, and the market-data schema depends on the extracted ticker fields).

## Tech stack

| Layer | Choice |
| --- | --- |
| Language | Node.js / TypeScript |
| Reddit data | Apify Reddit scraper actors (via `apify-client`) |
| Storage | MongoDB |
| NLP / signal extraction | Anthropic Claude (structured outputs) |
| Market data | Market-data adapter behind an interface (Alpaca / Polygon.io / `yahoo-finance2`) |
| Scheduling | `node-cron` / `bullmq` workers |
| Reporting | CLI tables + optional web dashboard |

## Proposed project structure

```
api/
  ingestion/          # Apify actor wrappers, post normalization
  tickers/            # ticker extraction, disambiguation, watchlist
  nlp/                # LLM signal extraction, prompt templates, schemas
  predictions/        # prediction model, baseline snapshots
  prices/             # market-data adapter (yahoo-finance2, Alpaca, etc.)
  scoring/            # outcome grading + backtest aggregation
  reporting/          # trending tickers, sentiment, accuracy stats
  scheduler/          # cron jobs wiring the pipeline
```

## Intended commands

```bash
npm install
cp .env.example .env   # set APIFY_TOKEN, ANTHROPIC_API_KEY, etc.
npm run ingest         # pull new posts from the configured subreddits
npm run extract        # extract signals + snapshot prices
npm run grade          # grade due predictions
npm run report         # trending tickers + accuracy summary
```

## Env vars

| Var | Purpose |
| --- | --- |
| `APIFY_TOKEN` | Apify API token for Reddit scraper actors |
| `ANTHROPIC_API_KEY` | Claude API key for signal extraction |
| `MONGODB_URI` | MongoDB connection string |
| `SUBREDDITS` | Comma-separated sub list (default: `wallstreetbets,stocks,investing`) |
| `SCRAPE_INTERVAL` | Ingestion poll cadence in minutes |

## Conventions & constraints

- Raw posts are **immutable** once stored; dedupe by Reddit post ID.
- Every post gets a sentiment score; only posts with an explicit directional call become gradable predictions (need direction + timeframe at minimum).
- Market-data access goes through an adapter interface — swapping the source must not touch grading logic.
- Reddit and market-data sources have rate limits; the ingestion layer must handle backoff and retries.

## Notes / limitations

- Research/analytics tool, **not financial advice**.
- Ambiguous tickers and meme-speak ("to the moon", "$TSLA calls") require careful prompt design — expect a manual-review loop while tuning LLM extraction.
