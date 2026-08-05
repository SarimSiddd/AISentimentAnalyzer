# AISentimentAnalyzer

A **Reddit WallStreetBets sentiment & prediction tracker**. It continuously monitors `r/wallstreetbets` (and related subs) for new posts about trending stocks and indexes, uses an LLM to extract any directional calls embedded in the posts, then tracks how those predictions actually performed over time.

The core loop: **scrape → extract signal → record prediction → wait → grade the result**.

## Why

`r/wallstreetbets` is a leading indicator for retail sentiment — tickers that explode in mention volume often see price moves shortly after. But vibes aren't a number. This project turns the noise into a measurable dataset:

- What are people actually talking about **right now**?
- When a post makes a call (bullish/bearish, target price, timeframe), does it pan out?
- Over weeks/months, **how accurate is the crowd** — and does upvote weight or post type (DD vs. meme vs. loss porn) change the hit rate?

Answering the last question requires the thing most sentiment tools skip: **closing the loop**. We don't just score sentiment at t=0 — we follow the ticker forward and grade the prediction against what actually happened.

## How it works

```
┌─────────────┐   ┌──────────────────┐   ┌──────────────────┐
│  Ingestion  │──▶│  Signal Extract  │──▶│  Prediction      │
│  (Apify     │   │  (LLM)           │   │  Store           │
│  Reddit     │   │                  │   │  (SQLite/Postgres)│
│  actors)    │   └──────────────────┘   └────────┬─────────┘
└─────────────┘                                    │
      ▲                                            ▼
      │                                   ┌──────────────────┐
      │                                   │  Price Tracker   │
      │                                   │  (market data)   │
      │                                   └────────┬─────────┘
      │                                            ▼
┌─────────────┐   ┌──────────────────┐   ┌──────────────────┐
│  Reporting  │◀──│  Scorer /        │◀──│  Outcome         │
│  (stats,    │   │  Backtest        │   │  Grading         │
│  accuracy)  │   │  (timeframe up)  │   │  (t=now)         │
└─────────────┘   └──────────────────┘   └──────────────────┘
```

### Pipeline stages

1. **Ingestion** — Apify Reddit scraper actors poll `r/wallstreetbets`, `r/stocks`, and `r/investing` for new posts (via subreddit listing + search for trending terms). Capture post text, title, author, flair, timestamp, score, and comment count. Store raw posts immutably.

2. **Ticker extraction** — Normalize ticker mentions (`$GME`, `GME`, "GameStop" → `GME`) with a curated watchlist and disambiguation for ambiguous symbols (`$META` vs. "meta"). Track mention frequency and **velocity** (spikes = trending) per ticker.

3. **Signal extraction (LLM)** — Each post is analyzed to determine whether it contains a directional call. Structured output per post:

   ```json
   {
     "post_id": "abc123",
     "ticker": "GME",
     "direction": "bullish",          // bullish | bearish | neutral
     "timeframe": "1w",               // e.g. 1d, 1w, 1m, "by Q3"
     "target_price": 42.5,            // optional
     "conviction": 0.8,               // 0–1 confidence implied by the post
     "signal_type": "dd"              // dd | meme | option_play | position
   }
   ```

   Posts with no call are recorded as sentiment-only (no prediction to grade).

4. **Prediction store** — Baseline price is snapshotted at post time. Prediction rows persist with their deadline.

5. **Price tracking** — Scheduled job fetches daily close / current price for every ticker with open predictions (market-data source behind an interface: `yahoo-finance2`, Apify market-data actors, or a paid feed).

6. **Outcome grading** — Once a prediction's timeframe elapses, grade it against actual price action:
   - **Directional accuracy** — did price move the way the post called?
   - **Target hit** — did it reach the target within the window?
   - **Return vs. baseline** — realized % move since the post.
   - Confidence-weighted score so over-confident wrong calls are penalized.

7. **Reporting** — Aggregate across time:

   - **Trending tickers** — current leaders by mention volume & velocity
   - **Subreddit sentiment** — net bullish/bearish per ticker and overall
   - **Crowd accuracy** — hit rate over time, broken down by signal type, timeframe, and upvote weight
   - **Top tickers by predicted-vs-actual return**

## Tech stack

| Layer | Choice |
| --- | --- |
| Language | Node.js / TypeScript |
| Reddit data | **Apify Reddit scraper actors** (via `apify-client`) |
| NLP / signal extraction | Anthropic Claude (structured outputs) |
| Market data | `yahoo-finance2` (interchangeable adapter) |
| Storage | SQLite (dev) / PostgreSQL (prod) via Prisma |
| Scheduling | `node-cron` / `bullmq` workers |
| Reporting | CLI tables + optional web dashboard |

## Project structure (proposed)

```
src/
  ingestion/          # Apify actor wrappers, post normalization
  tickers/            # ticker extraction, disambiguation, watchlist
  nlp/                # LLM signal extraction, prompt templates, schemas
  predictions/        # prediction model, baseline snapshots
  prices/             # market-data adapter (yahoo-finance2, etc.)
  scoring/            # outcome grading + backtest aggregation
  reporting/          # trending tickers, sentiment, accuracy stats
  scheduler/          # cron jobs wiring the pipeline
prisma/
  schema.prisma       # posts, predictions, price snapshots, tickers
tests/
```

## Getting started

> **Status:** planning / early scaffold — the pipeline is not implemented yet.

```bash
npm install
cp .env.example .env   # set APIFY_TOKEN, ANTHROPIC_API_KEY
npm run ingest         # pull new posts from r/wallstreetbets
npm run extract        # extract signals + snapshot prices
npm run grade          # grade due predictions
npm run report         # trending tickers + accuracy summary
```

### Env vars

| Var | Purpose |
| --- | --- |
| `APIFY_TOKEN` | Apify API token for Reddit scraper actors |
| `ANTHROPIC_API_KEY` | Claude API key for signal extraction |
| `DATABASE_URL` | SQLite or Postgres connection |
| `SUBREDDITS` | Comma-separated sub list (default: `wallstreetbets,stocks,investing`) |
| `SCRAPE_INTERVAL` | Ingestion poll cadence in minutes |

## Roadmap

- [ ] Scaffold TypeScript project, Prisma schema, env config
- [ ] Ingestion via Apify Reddit actor → posts table
- [ ] Ticker extraction & trending detection (mention velocity)
- [ ] LLM signal extraction with structured outputs
- [ ] Baseline snapshot + scheduled price tracking
- [ ] Outcome grading + confidence-weighted accuracy
- [ ] Reporting: trending, sentiment, crowd accuracy over time
- [ ] Optional: web dashboard

## Notes / limitations

- This is a research/analytics tool, **not financial advice**. Prediction accuracy of a subreddit crowd is a study of sentiment, not a trading signal.
- Reddit and market-data sources have rate limits; the ingestion layer must handle backoff and dedupe by post ID.
- Ambiguous tickers and meme-speak ("to the moon", "$TSLA calls") require careful prompt design — expect a manual-review loop during the LLM extraction tuning phase.
