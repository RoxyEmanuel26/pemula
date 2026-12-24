#!/usr/bin/env node
/**
 * scripts/indexnow-submit.mjs
 * Delta-Only IndexNow Submitter:
 * Persists previously submitted URLs in data/indexnow-state.json and ONLY submits
 * genuinely NEW URLs (capped at MAX_NEW_PER_RUN = 150) so search bots never storm
 * a freshly deployed edge cache with thousands of duplicate URL requests.
 */

import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { BASE_URL, EU_LOCALES } from '../lib/schema.js';

const ROOT = process.cwd();
const KEY_FILENAME = '1b69cc1059c94dbcb3e9a18b36d3ed85.txt';
const STATE_PATH = path.join(ROOT, 'data', 'indexnow-state.json');
const DRY_RUN = process.argv.includes('--dry-run') || process.argv.includes('--mock');
const MAX_NEW_PER_RUN = Math.min(Math.max(parseInt(process.env.INDEXNOW_MAX_NEW || '150', 10) || 150, 1), 500);

async function extractLocs(xmlPath) {
  try {
    const content = await readFile(xmlPath, 'utf8');
    return [...content.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim()).filter(Boolean);
  } catch {
    return [];
  }
}

async function readSubmittedSet() {
  try {
    const raw = JSON.parse(await readFile(STATE_PATH, 'utf8'));
    if (Array.isArray(raw?.submitted)) return new Set(raw.submitted);
  } catch {}
  return null;
}

async function main() {
  const keyPath = path.join(ROOT, KEY_FILENAME);
  const key = (await readFile(keyPath, 'utf8')).trim();
  const host = new URL(BASE_URL).hostname;
  const keyLocation = `${BASE_URL}/${KEY_FILENAME}`;

  const currentUrls = new Set([
    `${BASE_URL}/`,
    ...EU_LOCALES.map(lang => `${BASE_URL}/${lang}`),
    `${BASE_URL}/4k`,
    `${BASE_URL}/pornstar`,
    `${BASE_URL}/trending`,
    `${BASE_URL}/top-rated`,
    `${BASE_URL}/longest`,
    `${BASE_URL}/jav`,
    `${BASE_URL}/categories`,
    `${BASE_URL}/feed.xml`,
  ]);

  const sitemapsDir = path.join(ROOT, 'sitemaps');
  const files = (await readdir(sitemapsDir)).filter(f => f.endsWith('.xml')).sort();

  for (const file of files) {
    const locs = await extractLocs(path.join(sitemapsDir, file));
    for (const u of locs) currentUrls.add(u);
  }

  const prevSubmitted = await readSubmittedSet();

  // First-time baseline initialization: seed state with existing catalog so we only delta-submit new URLs going forward
  if (!prevSubmitted) {
    const baseline = [...currentUrls];
    if (!DRY_RUN) {
      await writeFile(STATE_PATH, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), submitted: baseline }), 'utf8');
    }
    console.log(`IndexNow delta state initialized with ${baseline.length} existing URLs (0 burst submitted on baseline).`);
    return;
  }

  const newUrls = [];
  for (const u of currentUrls) {
    if (!prevSubmitted.has(u)) {
      newUrls.push(u);
      if (newUrls.length >= MAX_NEW_PER_RUN) break;
    }
  }

  if (newUrls.length === 0) {
    console.log('IndexNow: 0 new URLs since last run — skipping submission.');
    return;
  }

  console.log(`IndexNow delta prepared ${newUrls.length} genuinely new URL(s) (cap ${MAX_NEW_PER_RUN}) for ${host}.`);

  if (DRY_RUN) {
    console.log('DRY RUN mode: skipping network POST to api.indexnow.org.');
    console.log('Sample new URLs:', newUrls.slice(0, 10));
    return;
  }

  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ host, key, keyLocation, urlList: newUrls }),
    });
    console.log(`IndexNow delta submit (${newUrls.length} URLs): HTTP ${res.status}`);
    if (res.ok) {
      for (const u of newUrls) prevSubmitted.add(u);
      // Prune removed URLs so state file stays bounded
      const pruned = [...prevSubmitted].filter(u => currentUrls.has(u));
      await writeFile(STATE_PATH, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), submitted: pruned }), 'utf8');
    } else {
      const body = await res.text();
      console.warn(`IndexNow non-OK response: ${body.slice(0, 200)}`);
    }
  } catch (err) {
    console.warn(`IndexNow request failed gracefully: ${err.message}`);
  }
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exitCode = 1;
});
