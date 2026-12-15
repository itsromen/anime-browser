#!/usr/bin/env node
/**
 * Builds / refreshes public/data/mal-scores.json (anime) or mal-scores-manga.json (manga) from the Tenrai API (https://api.tenrai.org/v1),
 * the successor to the Jikan public API that was shut down on 1 Oct 2026. Same v4 schema.
 * Override the host with the MAL_API_BASE environment variable (e.g. a self-hosted Jikan).
 *
 *   node scripts/update-mal-scores.mjs                  # whole catalog, highest rated first
 *   node scripts/update-mal-scores.mjs --min-score 7    # core list only (rated 7+)
 *
 * Options:
 *   --out <file>      output file (default data/mal-scores.json)
 *   --delay <ms>      pause between requests (default 1100 = under the 60/min public cap)
 *   --max-pages <n>   stop after n pages (handy for a quick test)
 *   --type <t>        anime (default) or manga; manga writes public/data/mal-scores-manga.json
 *   --sfw             ask Jikan to leave out adult entries
 *
 * Titles are fetched in descending score order, so a run that stops early still
 * has the best-rated ones. Existing entries are merged, never dropped.
 *
 * File format: { updatedAt, count, entries: { "<malId>": [score, scoredBy, "YYYY-MM-DD"] } }
 */
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { dirname } from 'node:path';

const argv = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const has = (name) => argv.includes(`--${name}`);

const BASE = (process.env.MAL_API_BASE ?? 'https://api.tenrai.org/v1').replace(/\/$/, '');
const TYPE = opt('type', 'anime');
if (!['anime', 'manga'].includes(TYPE)) {
  console.error('--type must be anime or manga');
  process.exit(1);
}
const OUT = opt('out', TYPE === 'manga' ? 'public/data/mal-scores-manga.json' : 'public/data/mal-scores.json');
const MIN_SCORE = opt('min-score');
const DELAY_MS = Number(opt('delay', 1100));
const MAX_PAGES = Number(opt('max-pages', Infinity));
const SAVE_EVERY = 20; // pages
const MAX_ATTEMPTS = 6;
const today = new Date().toISOString().slice(0, 10);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, attempt = 1) {
  let res;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(30000), // fail fast instead of hanging
      headers: { Accept: 'application/json', 'User-Agent': 'personal-anime-browser/1.0' },
    });
  } catch (err) {
    if (attempt >= MAX_ATTEMPTS) throw err;
    console.warn(`Network error (${err.message}: ${err.cause?.code ?? err.cause?.message ?? err.name}), retrying (attempt ${attempt})`);
    await sleep(3000 * attempt);
    return getJson(url, attempt + 1);
  }
  if (res.status === 429 || res.status >= 500) {
    if (attempt >= MAX_ATTEMPTS) throw new Error(`HTTP ${res.status} after ${attempt} attempts: ${url}`);
    const retryAfter = Number(res.headers.get('retry-after')) || 0;
    const wait = Math.max(retryAfter * 1000, 2000 * 2 ** (attempt - 1));
    console.warn(`HTTP ${res.status}, waiting ${Math.round(wait / 1000)}s (attempt ${attempt})`);
    await sleep(wait);
    return getJson(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.json();
}

async function loadEntries() {
  try {
    const parsed = JSON.parse(await readFile(OUT, 'utf8'));
    return parsed.entries ?? {};
  } catch {
    return {}; // first run
  }
}

async function saveEntries(entries) {
  const out = {
    updatedAt: new Date().toISOString(),
    count: Object.keys(entries).length,
    entries,
  };
  await mkdir(dirname(OUT), { recursive: true });
  const tmp = `${OUT}.tmp`;
  await writeFile(tmp, JSON.stringify(out));
  await rename(tmp, OUT); // atomic: never leaves a half-written file
}

async function main() {
  const entries = await loadEntries();
  const before = Object.keys(entries).length;
  const seen = new Set();
  let added = 0;
  let changed = 0;
  let unchanged = 0;
  let pages = 0;
  let sawScored = false;
  let emptyPages = 0;
  let failed = false;

  const params = new URLSearchParams({ order_by: 'score', sort: 'desc', limit: '25' });
  if (MIN_SCORE) params.set('min_score', MIN_SCORE);
  if (has('sfw')) params.set('sfw', 'true');

  console.log(`Output: ${OUT} (${before} entries already stored)`);

  try {
    let page = 1;
    let hasNext = true;
    while (hasNext && pages < MAX_PAGES) {
      params.set('page', String(page));
      const json = await getJson(`${BASE}/${TYPE}?${params}`);

      if (page === 1) {
        const total = json.pagination?.items?.total;
        const lastPage = json.pagination?.last_visible_page;
        console.log(`MAL reports ${total ?? '?'} matching ${TYPE}${lastPage ? ` (~${lastPage} pages, ~${Math.ceil((lastPage * (DELAY_MS + 300)) / 60000)} min)` : ''}`);
        if (!json.data?.length) throw new Error('First page came back empty, aborting');
      }

      let scoredOnPage = 0;
      for (const a of json.data ?? []) {
        if (a.score == null) continue; // not rated yet, nothing to store
        scoredOnPage++;
        if (seen.has(a.mal_id)) continue; // list shifted while paging
        seen.add(a.mal_id);
        const next = [a.score, a.scored_by ?? 0, today];
        const prev = entries[a.mal_id];
        if (!prev) added++;
        else if (prev[0] !== next[0] || prev[1] !== next[1]) changed++;
        else unchanged++;
        entries[a.mal_id] = next;
      }

      if (scoredOnPage > 0) {
        sawScored = true;
        emptyPages = 0;
      } else if (sawScored && ++emptyPages >= 2) {
        console.log('Reached unrated titles, stopping.');
        break;
      }

      pages++;
      page++;
      hasNext = json.pagination?.has_next_page ?? false;
      if (pages % SAVE_EVERY === 0) {
        await saveEntries(entries);
        console.log(`  page ${pages}: ${seen.size} titles so far`);
      }
      if (hasNext) await sleep(DELAY_MS);
    }
  } catch (err) {
    failed = true;
    console.error(`Stopped early: ${err.message}`);
  } finally {
    await saveEntries(entries); // keep whatever we got, even after an error
  }

  console.log(
    `Done: ${pages} pages, ${seen.size} titles seen | new ${added}, changed ${changed}, same ${unchanged} | file now has ${Object.keys(entries).length}`
  );
  if (failed) process.exitCode = 1;
}

main();
