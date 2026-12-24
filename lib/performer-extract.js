/**
 * lib/performer-extract.js
 * High-precision performer extraction for V5 `/pornstar/{slug}` long-tail hubs.
 * Uses a curated US, European, and JAV performer registry with canonical alias merging
 * so zero junk/non-performer terms create thin pages.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slugify } from './schema.js';

export const MIN_PERFORMER_VIDEOS = 6;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PERFORMERS_PATH = path.join(__dirname, '..', 'data', 'performers.json');

let cachedRegistry = null;

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
}

export function loadPerformerRegistry() {
  if (cachedRegistry) return cachedRegistry;
  const raw = JSON.parse(readFileSync(PERFORMERS_PATH, 'utf8'));
  const entries = [];
  const bySlug = new Map();
  const tokenToEntries = new Map();

  for (const item of raw) {
    if (!item || !item.name) continue;
    const slug = slugify(item.name, 60, '');
    if (!slug || bySlug.has(slug)) continue;
    const names = [item.name, ...(Array.isArray(item.aliases) ? item.aliases : [])].filter(Boolean);
    const pattern = new RegExp(`\\b(?:${names.map(escapeRegex).join('|')})\\b`, 'i');
    const entry = {
      slug,
      name: item.name,
      region: item.region || 'International',
      names,
      pattern,
    };
    entries.push(entry);
    bySlug.set(slug, entry);

    // Index by lowercased last/first significant tokens for O(1) candidate lookup per video
    for (const n of names) {
      const firstTok = n.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '');
      if (firstTok.length >= 2) {
        if (!tokenToEntries.has(firstTok)) tokenToEntries.set(firstTok, new Set());
        tokenToEntries.get(firstTok).add(entry);
      }
    }
  }

  cachedRegistry = { entries, bySlug, tokenToEntries };
  return cachedRegistry;
}

/**
 * Extracts canonical performer entries appearing in a video's title or tags.
 */
export function extractPerformersFromVideo(title = '', tags = []) {
  const { tokenToEntries } = loadPerformerRegistry();
  const hay = `${String(title || '')} ${Array.isArray(tags) ? tags.join(' ') : ''}`;
  if (!hay.trim()) return [];

  const tokens = new Set(hay.toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length >= 2));
  const candidates = new Set();
  for (const tok of tokens) {
    const bucket = tokenToEntries.get(tok);
    if (bucket) {
      for (const entry of bucket) candidates.add(entry);
    }
  }
  if (candidates.size === 0) return [];

  const matched = [];
  for (const entry of candidates) {
    if (entry.pattern.test(hay)) {
      matched.push(entry);
    }
  }
  return matched;
}
