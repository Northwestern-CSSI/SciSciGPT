# Release Notes

## 1.1.3 – Complete installation, archived chats, newer Claude models

**Installation**
- The notebooks load all of SciSciNet and SciSciCorpus (11,192,721 papers, 8,980,130 patents and 24,858 sections of the literature). Before, they stopped after a few parts. A last step compares the number of rows of all 19 tables with the published data.
- The notebooks also create what two searches need: the `text` field of the name index and the BigQuery function `TEXT_EMBEDDING`.
- The Google Cloud project, the dataset and the bucket are read from `GOOGLE_BIGQUERY_URI` and `GCS_BUCKET_URL`. `GCS_BUCKET_URL` is a new setting of the front end.
- The installation in README works again: `backend/requirements.txt` names the packages that were missing, README gives the pip command for the listed versions, and the front end declares the pnpm version that its lock file needs.
- `NEXTAUTH_SECRET` is a value that you set yourself (`openssl rand -base64 32`).

**Chats and accounts**
- Chats are archived instead of deleted. An archived chat leaves the list and its share link stops working. Its owner can restore it, and it stays in the database.
- An account can be switched off with `HSET user:EMAIL disabled true`.

**Models and agents**
- The models are Claude Opus 4.8 (the default), 4.7 and 4.6, and Claude Sonnet 4.6. Older models were removed.
- Vertex AI is called through its global endpoint.
- The research manager sees the dialogue, its own turns and, for each task, the final hand-over and the evaluation. It no longer sees the specialists' intermediate work.
- Single tool results are no longer evaluated by default. `TOOL_EVAL_ENABLED=true` switches this on. Figures and finished tasks are always evaluated.
- Long chats are summarized at the end of a turn, from 400,000 tokens on, so that they can go on.
- The prompts are kept in `backend/prompts`, and calls to the models use prompt caching.
- In the literature search, the filters for venue, section and author find their matches.
- Each chat works in a folder of its own, and figures start from a common style (`backend/assets/figure_style`).
- Answers appear evenly instead of in blocks.

## 1.1.1 – Prompt pinning for reproducibility
- Pinned Research Manager and specialist prompt snapshots to fixed hashes to guarantee consistent behavior across deployments and the 1.1.x release line.

## 1.1.0 – Bring-Your-Own-Key access controls
- Added settings experience to save or remove an Anthropic API key with secure KV storage and masking.
- Added daily free-question quota enforcement with `/api/quota` so signed-in users without a key are rate limited.
- Introduced chat-level prompts to add a key (and a settings page) so users can lift limits themselves.

## Backend LLM loader & dependency stability
- New `backend/llms.py` loader lets each request use a provided Anthropic key or fall back to Vertex AI defaults.
- Agents and tools now pull models through the loader (instead of a global map) and use updated `.text` accessors.
- Pinned LangChain/Anthropic dependency versions to known-compatible releases for reproducible deployments.

## Cleanup and security
- Removed demo stock components/assets and refreshed favicons/header branding.
- Ensured only example credentials remain in-repo; removed stray .env/service-account files from the tree.
