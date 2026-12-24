#!/usr/bin/env node
/**
 * scripts/prune-dead-videos.mjs
 * 2-Layer Eporner Liveness Pruner:
 *   Layer 1 (Instant 100% Catalog Bulk Purge): Streams Eporner's official /video/removed/?format=txt
 *           feed (13.5M+ IDs, <15 MB RAM) to purge EVERY deleted/DMCA'd video across the entire DB at once.
 *   Layer 2 (Priority Spotlight/4K/Featured + Rolling API Check): Verifies high-visibility homepage,
 *           /4k, and topViewed videos FIRST (if unchecked > 24h), then oldest checked_at entries against
 *           /api/v2/video/id/ to catch newly unlisted/private videos not yet in the bulk removed feed.
 *
 * Usage:
 *   node scripts/prune-dead-videos.mjs --all         # Bulk purge + full API audit of every enriched video
 *   node scripts/prune-dead-videos.mjs --batch 500   # Bulk purge + priority/rolling API batch (CI default)
 *   node scripts/prune-dead-videos.mjs --bulk-only   # Fast 100% bulk removed-list purge only
 */

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { findRemovedFromEpornerBulk } from '../lib/eporner-removed.js';

const ROOT = process.cwd();
const ENRICHED_PATH = path.join(ROOT, 'data', 'enriched-videos.json');
const STATE_PATH = path.join(ROOT, 'data', 'sitemap-state.json');
const RUNTIME_INDEX_PATH = path.join(ROOT, 'data', 'runtime', 'index.json');
const USER_AGENT = 'lusthub-liveness-bot/2.0 (+https://www.lusthub.my.id/robots.txt)';

const args = process.argv.slice(2);
const CHECK_ALL = args.includes('--all');
const BULK_ONLY = args.includes('--bulk-only');
const SKIP_BULK = args.includes('--skip-bulk');
const BACKFILL_MISSING = args.includes('--backfill-missing');
const DRY_RUN = args.includes('--dry-run');
const batchIdx = args.indexOf('--batch');
const BATCH_LIMIT = BULK_ONLY
  ? 0
  : ((CHECK_ALL || BACKFILL_MISSING)
      ? Number.MAX_SAFE_INTEGER
      : (batchIdx !== -1 ? Math.max(1, parseInt(args[batchIdx + 1], 10) || 500) : 500));
const CONCURRENCY = Math.min(Math.max(parseInt(process.env.PRUNE_CONCURRENCY || '10', 10), 1), 20);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Checks single video liveness against Eporner API.
 * Returns: 'alive' | 'dead' | 'unknown' (transient timeout/network error never falsely deletes!)
 */
async function checkVideoLiveness(videoId) {
  const url = `https://www.eporner.com/api/v2/video/id/?id=${encodeURIComponent(videoId)}&format=json`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(7000),
      });
      if (res.status === 404 || res.status === 410) {
        return { state: 'dead', reason: `HTTP ${res.status}` };
      }
      if (res.status === 429 || res.status >= 500) {
        if (attempt < 2) {
          await sleep(1200 * attempt);
          continue;
        }
        return { state: 'unknown', reason: `HTTP ${res.status}` };
      }
      if (!res.ok) {
        return { state: 'unknown', reason: `HTTP ${res.status}` };
      }
      const json = await res.json();
      if (json && !Array.isArray(json) && !json.error && json.id) {
        return {
          state: 'alive',
          views: Number.parseInt(String(json.views ?? '0').replace(/\D/g, ''), 10) || 0,
          duration: Number.parseInt(String(json.length_sec ?? '0'), 10) || 0,
          thumb: json.default_thumb?.src || '',
        };
      }
      if ((Array.isArray(json) && json.length === 0) || (json && json.error)) {
        return { state: 'dead', reason: 'Eporner empty/error response' };
      }
      return { state: 'unknown', reason: 'Unexpected JSON shape' };
    } catch (err) {
      if (attempt < 2) {
        await sleep(800 * attempt);
        continue;
      }
      return { state: 'unknown', reason: err.name || err.message };
    }
  }
  return { state: 'unknown', reason: 'Retries exhausted' };
}

async function main() {
  const db = JSON.parse(await readFile(ENRICHED_PATH, 'utf8'));
  let stateObj = null;
  const stateById = new Map();
  try {
    stateObj = JSON.parse(await readFile(STATE_PATH, 'utf8'));
    if (Array.isArray(stateObj?.videos)) {
      for (const v of stateObj.videos) stateById.set(v.id, v);
    }
  } catch {}

  let runtimeIndex = null;
  try {
    runtimeIndex = JSON.parse(await readFile(RUNTIME_INDEX_PATH, 'utf8'));
  } catch {}

  const nowIso = new Date().toISOString();
  const removedIds = new Set();
  let bulkDeadEnriched = 0;
  let bulkDeadState = 0;

  // ── LAYER 1: Instant 100% Catalog Bulk Purge via Eporner /video/removed/?format=txt ──
  if (!SKIP_BULK) {
    const candidateIds = new Set();
    for (const v of Object.values(db.videos || {})) {
      if (v && v.status === 'enriched' && v.video_id) candidateIds.add(v.video_id);
    }
    for (const id of stateById.keys()) candidateIds.add(id);

    console.log(`=== LAYER 1: EPORNER BULK REMOVED STREAM (${candidateIds.size} local IDs) ===`);
    const bulk = await findRemovedFromEpornerBulk(candidateIds, { userAgent: USER_AGENT });
    if (bulk.ok) {
      for (const id of bulk.removed) {
        removedIds.add(id);
        const entry = db.videos?.[id];
        if (entry && entry.status === 'enriched') {
          entry.status = 'removed';
          entry.rejection_reason = 'Removed upstream (Eporner bulk removed feed)';
          entry.checked_at = nowIso;
          bulkDeadEnriched++;
        }
        if (stateById.has(id)) bulkDeadState++;
      }
      console.log(
        `Bulk stream scanned ${bulk.scannedLines.toLocaleString('en-US')} removed IDs in ${(bulk.elapsedMs / 1000).toFixed(1)}s -> purged ${bulkDeadEnriched} enriched + ${bulkDeadState} state videos.`
      );
    } else {
      console.warn(`Bulk removed feed unavailable (${bulk.error}); continuing with per-video API checks.`);
    }
  }

  // ── LAYER 2: Priority High-Visibility (Home/Spotlight/4K/TopViewed) + Rolling API Audit ──
  let entries = Object.values(db.videos || {}).filter(
    v => v && v.status === 'enriched' && v.model && v.model !== 'mock-enricher' && v.video_id
  );

  let targets = [];
  if (BATCH_LIMIT > 0) {
    if (BACKFILL_MISSING) {
      targets = entries.filter(v => {
        const st = stateById.get(v.video_id);
        const dur = Number(st?.duration || v.duration || 0);
        const th = st?.thumbnail || v.thumbnail || '';
        return dur <= 0 || !th.includes('_360');
      });
    } else if (CHECK_ALL) {
      entries.sort((a, b) => String(a.checked_at || '').localeCompare(String(b.checked_at || '')));
      targets = entries;
    } else {
      // Prioritize high-visibility Home/Spotlight/4K/TopViewed videos unchecked in last 24h FIRST
      const priorityCutoffIso = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      const priorityIds = new Set([
        ...(runtimeIndex?.uhdIds || []).slice(0, 80),
        ...(runtimeIndex?.featured || []).slice(0, 80),
        ...(runtimeIndex?.topViewed || []).slice(0, 60),
      ]);
      const byId = new Map(entries.map(e => [e.video_id, e]));
      const picked = [];
      const pickedSet = new Set();

      for (const pid of priorityIds) {
        if (picked.length >= Math.min(200, BATCH_LIMIT)) break;
        const e = byId.get(pid);
        if (!e || pickedSet.has(pid)) continue;
        if (String(e.checked_at || '') < priorityCutoffIso) {
          picked.push(e);
          pickedSet.add(pid);
        }
      }

      // Fill remaining batch budget with oldest checked_at entries across the full catalog
      entries.sort((a, b) => String(a.checked_at || '').localeCompare(String(b.checked_at || '')));
      for (const e of entries) {
        if (picked.length >= BATCH_LIMIT) break;
        if (!pickedSet.has(e.video_id)) {
          picked.push(e);
          pickedSet.add(e.video_id);
        }
      }
      targets = picked;
    }
  }

  console.log(`=== LAYER 2: EPORNER VIDEO/ID API CHECK (${BULK_ONLY ? 'SKIPPED' : (CHECK_ALL ? 'FULL AUDIT' : `PRIORITY+ROLLING ${targets.length}`)}) ===`);

  let cursor = 0;
  let aliveCount = 0;
  let apiDeadCount = 0;
  let unknownCount = 0;
  let durationBackfilled = 0;
  let thumbUpgraded = 0;
  const updatedMeta = new Map();

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= targets.length) break;
      const entry = targets[idx];
      const result = await checkVideoLiveness(entry.video_id);
      if (result.state === 'alive') {
        aliveCount++;
        entry.checked_at = nowIso;
        const metaPatch = {};
        if (result.duration > 0) {
          if (!entry.duration || Number(entry.duration) <= 0) durationBackfilled++;
          entry.duration = result.duration;
          metaPatch.duration = result.duration;
        }
        if (result.views > 0) {
          entry.views = result.views;
          metaPatch.views = result.views;
        }
        if (result.thumb && result.thumb.includes('_360') && entry.thumbnail !== result.thumb) {
          entry.thumbnail = result.thumb;
          metaPatch.thumbnail = result.thumb;
          thumbUpgraded++;
        }
        if (Object.keys(metaPatch).length > 0) {
          updatedMeta.set(entry.video_id, metaPatch);
        }
      } else if (result.state === 'dead') {
        apiDeadCount++;
        removedIds.add(entry.video_id);
        entry.status = 'removed';
        entry.rejection_reason = `Removed upstream (${result.reason})`;
        entry.checked_at = nowIso;
      } else {
        unknownCount++;
      }

      const done = aliveCount + apiDeadCount + unknownCount;
      if (done % 200 === 0 || done === targets.length) {
        console.log(`Progress: ${done}/${targets.length} | alive=${aliveCount} dead=${apiDeadCount} durFilled=${durationBackfilled} thumbUpdated=${thumbUpgraded} unknown=${unknownCount}`);
      }
    }
  }

  if (targets.length > 0) {
    const workers = Array.from({ length: Math.min(CONCURRENCY, targets.length) }, () => worker());
    await Promise.all(workers);
  }

  const totalDeadEnriched = bulkDeadEnriched + apiDeadCount;

  if (!DRY_RUN && (totalDeadEnriched > 0 || bulkDeadState > 0 || aliveCount > 0)) {
    db.updated_at = nowIso;
    await writeFile(ENRICHED_PATH, JSON.stringify(db, null, 2), 'utf8');

    // Sync ALL dead removals (both bulk & API) AND updated metadata back into data/sitemap-state.json
    if (stateObj && Array.isArray(stateObj.videos)) {
      let stateChanged = false;
      if (removedIds.size > 0) {
        const before = stateObj.videos.length;
        stateObj.videos = stateObj.videos.filter(v => !removedIds.has(v.id));
        if (stateObj.videos.length !== before) {
          stateChanged = true;
          console.log(`Purged ${before - stateObj.videos.length} confirmed dead videos from data/sitemap-state.json.`);
        }
      }
      if (updatedMeta.size > 0) {
        for (const v of stateObj.videos) {
          const patch = updatedMeta.get(v.id);
          if (!patch) continue;
          if (patch.duration && (!v.duration || v.duration <= 0)) { v.duration = patch.duration; stateChanged = true; }
          if (patch.views && (!v.views || patch.views > v.views)) { v.views = patch.views; stateChanged = true; }
          if (patch.thumbnail && v.thumbnail !== patch.thumbnail) { v.thumbnail = patch.thumbnail; stateChanged = true; }
        }
      }
      if (stateChanged) {
        await writeFile(STATE_PATH, `${JSON.stringify(stateObj)}\n`, 'utf8');
      }
    }
  }

  console.log(
    `Liveness audit complete: bulk_dead_enriched=${bulkDeadEnriched}, api_checked=${targets.length}, api_alive=${aliveCount}, api_dead=${apiDeadCount}, total_dead_removed=${totalDeadEnriched}, dur_backfilled=${durationBackfilled}, thumb_updated=${thumbUpgraded}, unknown_skipped=${unknownCount}.`
  );
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exitCode = 1;
});
