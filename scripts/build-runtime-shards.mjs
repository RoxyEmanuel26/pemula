#!/usr/bin/env node
/**
 * scripts/build-runtime-shards.mjs
 * Compiles the V6 Precision SEO sharded runtime store:
 * - data/runtime/index.json (bounded lightweight index + card metadata + performers + javStudios)
 * - data/runtime/shards/{00..3f}.json (64 hash-sharded full-detail JSON buckets)
 * - Canonical deduplication across duplicate title / JAV code re-uploads (sets ix=0, dp=winnerId)
 */

import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  PRIMARY_GLOBAL_CATEGORIES,
  cleanSourceTitle,
  extractJavCode,
  isSpamVideoTitle,
  normalizeUrl,
  slugify,
} from '../lib/schema.js';
import { SHARD_COUNT, getShardKey } from '../lib/runtime-store.js';
import { COMPOUND_HUB_DEFS, MIN_COMPOUND_VIDEOS } from '../lib/taxonomy.js';
import { evaluateIndexGate, isNonEnglishTier3 } from '../lib/index-gate.js';
import { extractPerformersFromVideo, MIN_PERFORMER_VIDEOS } from '../lib/performer-extract.js';

export const MIN_JAV_STUDIO_VIDEOS = 4;
export const MIN_HIGH_DEMAND_PERFORMER_VIDEOS = 4;
export const MIN_HIGH_DEMAND_PERFORMER_VIEWS = 250000;
export const MIN_HIGH_DEMAND_JAV_VIDEOS = 3;
export const MIN_HIGH_DEMAND_JAV_VIEWS = 400000;

const CURATED_SET = new Set(PRIMARY_GLOBAL_CATEGORIES);
const MAX_ACTIVE_CATALOG = Math.min(Math.max(parseInt(process.env.MAX_CATALOG_VIDEOS || '10000', 10) || 10000, 1000), 14000);
const ROOT = process.cwd();
const ENRICHED_PATH = path.join(ROOT, 'data', 'enriched-videos.json');
const STATE_PATH = path.join(ROOT, 'data', 'sitemap-state.json');
const RUNTIME_DIR = path.join(ROOT, 'data', 'runtime');
const SHARDS_DIR = path.join(RUNTIME_DIR, 'shards');
const INDEX_PATH = path.join(RUNTIME_DIR, 'index.json');
const COMPOUND_OUT_PATH = path.join(ROOT, 'data', 'compound-hubs.json');
const PERFORMER_OUT_PATH = path.join(ROOT, 'data', 'performer-hubs.json');
const JAV_STUDIOS_OUT_PATH = path.join(ROOT, 'data', 'jav-studios.json');

const HUB_SYNONYM_REGEX = {
  '4k-uhd': /\b(4k|uhd|2160p|ultra\s*hd|60fps|1080p\s*60)\b/i,
  'big-tits': /\b(big\s*tits|busty|huge\s*tits|big\s*boobs|giant\s*tits|titty)\b/i,
  'big-ass': /\b(big\s*ass|pawg|thick\s*ass|huge\s*ass|phat\s*ass|booty)\b/i,
  'double-penetration': /\b(double\s*penetration|\bdp\b|two\s*cocks)\b/i,
  'group-sex': /\b(group\s*sex|orgy|gangbang|swinger|foursome)\b/i,
  'live-cam': /\b(live\s*cam|webcam|chaturbate|stripchat|camgirl|cam\s*show)\b/i,
  'onlyfans': /\b(onlyfans|fansly|creator\s*leak|of\s*leak)\b/i,
  'european': /\b(european|euro|german|deutsch|french|francaise|spanish|espanol|italian|italiana|czech|prague|british|russian|dutch|polish|swedish|austrian)\b/i,
  'german': /\b(german|deutsch|berlin|munich|hamburg|austrian|swiss)\b/i,
  'french': /\b(french|francaise|paris|lyon|belgian)\b/i,
  'spanish': /\b(spanish|espanol|madrid|barcelona|latina)\b/i,
  'italian': /\b(italian|italiana|italy|rome|milan)\b/i,
  'british': /\b(british|london|english\s+amateur|\buk\b|england)\b/i,
  'czech': /\b(czech|prague|slovak)\b/i,
  'russian': /\b(russian|moscow|slavic|ukrainian)\b/i,
  'japanese': /\b(japanese|jav|tokyo|uncensored\s+jav)\b/i,
  'korean': /\b(korean|korea|seoul|bj\s*cam|afreeca)\b/i,
  'indian': /\b(indian|desi|bhabhi|hindi|tamil|mallu)\b/i,
  'hijab': /\b(hijab|arab|middle\s*east|muslim|veiled)\b/i,
  'dance': /\b(dance|dancing|twerk|striptease|stripper|lap\s*dance|pole\s*dance)\b/i,
  'celebrity': /\b(celebrity|influencer|glamour\s*model|famous\s*pornstar|starlet|vip\s*model)\b/i,
  'tiktok-viral': /\b(tiktok|fyp|viral\s*reel|viral\s*clip|trending\s*leak|social\s*leak)\b/i,
};

const INDO_LANG_RE = /\b(indo|indonesia|bokep|mertua|mantu|ngewe|memek|kontol|colmek|ngentot|jilbab|pasutri|mahasiswi|tante|rumahan|pantai|entot|dengerin|mantep|brondong|crot|sepong|sange|tobrut|binal|ukhti|skandal|pinay|tinira|patalikod)\b/i;

const LOCALE_PRIORITY_REGEX = {
  de: /\b(german|deutsch|berlin|munich|hamburg|austrian|swiss|european|czech)\b/i,
  fr: /\b(french|francaise|paris|lyon|belgian|european|italian)\b/i,
  es: /\b(spanish|espanol|madrid|barcelona|latina|colombian|mexican|european)\b/i,
  it: /\b(italian|italiana|italy|rome|milan|european|french|spanish)\b/i,
  nl: /\b(dutch|amsterdam|netherlands|belgian|german|british|european)\b/i,
  pt: /\b(portuguese|brazilian|brazil|latina|spanish|european)\b/i,
  pl: /\b(polish|poland|czech|russian|slavic|german|european)\b/i,
};

function buildHubMatcher(slug) {
  if (HUB_SYNONYM_REGEX[slug]) return HUB_SYNONYM_REGEX[slug];
  const term = slug.replace(/-/g, '\\s+');
  return new RegExp(`\\b${term}\\b`, 'i');
}

const CURATED_MATCHERS = PRIMARY_GLOBAL_CATEGORIES.map(slug => [slug, buildHubMatcher(slug)]);

function normalizeRating(rawRate) {
  const num = Number.parseFloat(String(rawRate || '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(num) || num <= 0) return 0;
  const scaled = num > 5 && num <= 100 ? num / 20 : num;
  if (scaled < 0.5 || scaled > 5.0) return 0;
  return Number(scaled.toFixed(1));
}

function scoreUsEuQuality(title, tags, views, thumb, summary) {
  const combined = `${title} ${(tags || []).join(' ')}`;
  let score = Math.log10((Number(views) || 0) + 1) * 18;
  if (title && !/[^\x00-\x7F]/.test(title)) score += 20;
  if (/\b(milf|blonde|brunette|latina|ebony|amateur|pov|onlyfans|fansly|4k|uhd|anal|lesbian|threesome|creampie|european|british|german|french|spanish|italian|czech|russian|stepmom|massage|casting|squirt|pawg|hardcore|hotwife|pornstar|japanese|jav)\b/i.test(combined)) {
    score += 26;
  }
  if (thumb && thumb.includes('_360')) score += 12;
  if (title.length >= 20 && title.length <= 80) score += 8;
  if (summary && summary.length >= 200) score += 10;
  else if (summary && summary.length >= 140) score += 6;
  if (INDO_LANG_RE.test(combined) || isNonEnglishTier3(combined)) {
    score -= 80;
  }
  return score;
}

async function main() {
  await mkdir(SHARDS_DIR, { recursive: true });

  const enrichedDb = JSON.parse(await readFile(ENRICHED_PATH, 'utf8'));
  let stateMap = new Map();
  try {
    const state = JSON.parse(await readFile(STATE_PATH, 'utf8'));
    stateMap = new Map((state.videos || []).map(v => [v.id, v]));
  } catch {
    // Optional state enrichment
  }

  const shards = new Map();
  for (let i = 0; i < SHARD_COUNT; i++) {
    shards.set(i.toString(16).padStart(2, '0'), {});
  }

  const parsedEntries = [];
  const allCompactCards = new Map();

  // Pass 1: Parse, score, and evaluate base V6 Index Gate
  for (const [id, entry] of Object.entries(enrichedDb.videos || {})) {
    if (!entry || entry.status !== 'enriched' || !entry.model || entry.model === 'mock-enricher') continue;
    const stateRec = stateMap.get(id);
    const title = cleanSourceTitle(entry.title || stateRec?.title || '') || entry.title || '';
    if (!title || isSpamVideoTitle(title)) continue;

    const slug = entry.slug || stateRec?.slug || slugify(title, 80, id);
    const thumb = normalizeUrl(
      (stateRec?.thumbnail && stateRec.thumbnail.includes('_360') ? stateRec.thumbnail : '') ||
      entry.thumbnail ||
      stateRec?.thumbnail ||
      ''
    );
    const tags = Array.isArray(entry.tags)
      ? [...new Set(entry.tags.map(t => String(t || '').trim().toLowerCase()).filter(t => t && t.length <= 32))].slice(0, 8)
      : [];
    const highlights = Array.isArray(entry.highlights)
      ? entry.highlights.map(h => String(h || '').trim()).filter(Boolean).slice(0, 5)
      : [];
    const faq = Array.isArray(entry.faq)
      ? entry.faq
          .map(f => [String(f?.question || '').trim(), String(f?.answer || '').trim()])
          .filter(([q, a]) => q && a)
          .slice(0, 4)
      : [];
    const views = Number(stateRec?.views || entry.views || 0);
    const duration = Number(stateRec?.duration || entry.duration || 0);
    const rating = normalizeRating(stateRec?.rate || entry.rate || 0);
    const publishedDay = String(stateRec?.published || entry.generated_at || '').slice(0, 10);
    const enrichedDay = String(entry.generated_at || '').slice(0, 10);

    const fullCompact = {
      id,
      t: title,
      s: slug,
      th: thumb,
      st: entry.seo_title || '',
      md: entry.meta_description || '',
      sm: entry.summary || '',
      hl: highlights,
      tg: tags,
      fq: faq,
      at: publishedDay,
    };
    if (views > 0) fullCompact.vw = views;
    if (duration > 0) fullCompact.du = duration;
    if (rating > 0) fullCompact.rt = rating;

    const gate = evaluateIndexGate({
      title,
      seo_title: entry.seo_title || '',
      tags,
      summary: fullCompact.sm,
      views,
      duration,
      status: 'enriched',
    });

    const javCode = gate.javCode || extractJavCode(title) || extractJavCode(entry.seo_title || '');
    const isIndo = INDO_LANG_RE.test(`${title} ${tags.join(' ')}`);
    const combinedHay = `${title} ${tags.join(' ')} ${stateRec?.keywords || ''} ${entry.seo_title || ''}`;
    const isUhd = gate.is4k || HUB_SYNONYM_REGEX['4k-uhd'].test(combinedHay);
    const qualityScore = scoreUsEuQuality(title, tags, views, thumb, fullCompact.sm);
    const normTitleKey = slugify(title, 80, '');

    parsedEntries.push({
      id,
      title,
      slug,
      thumb,
      tags,
      views,
      duration,
      rating,
      at: publishedDay,
      addedAt: enrichedDay,
      javCode,
      isIndo,
      isUhd,
      combinedHay,
      score: qualityScore,
      normTitleKey,
      has360: thumb.includes('_360') ? 1 : 0,
      indexable: gate.indexable,
      dupOf: '',
      fullCompact,
    });
  }

  // Pass 2: Canonical Deduplication across duplicate title & duplicate JAV code re-uploads!
  // Winner priority: views DESC -> has360Thumb DESC -> duration DESC -> score DESC -> id ASC
  const cmpWinner = (a, b) =>
    (b.views - a.views) ||
    (b.has360 - a.has360) ||
    (b.duration - a.duration) ||
    (b.score - a.score) ||
    a.id.localeCompare(b.id);

  const indexableCandidates = parsedEntries.filter(r => r.indexable).sort(cmpWinner);
  const seenTitleWinner = new Map();
  const seenJavWinner = new Map();
  let dedupedCount = 0;

  for (const row of indexableCandidates) {
    let winner = null;
    if (row.javCode && seenJavWinner.has(row.javCode)) {
      winner = seenJavWinner.get(row.javCode);
    } else if (row.normTitleKey && seenTitleWinner.has(row.normTitleKey)) {
      winner = seenTitleWinner.get(row.normTitleKey);
    }

    if (winner && winner.id !== row.id) {
      row.indexable = false;
      row.dupOf = winner.id;
      dedupedCount++;
    } else {
      if (row.javCode) seenJavWinner.set(row.javCode, row);
      if (row.normTitleKey) seenTitleWinner.set(row.normTitleKey, row);
    }
  }

  // Pass 3: Populate shards, cards, and clean indexable-only hubs
  const byTagDraft = new Map();
  const compoundDraft = new Map();
  const performerDraft = new Map();
  const javRows = [];
  const javPrefixMap = new Map();
  const uhdRows = [];
  const localeDraft = Object.fromEntries(Object.keys(LOCALE_PRIORITY_REGEX).map(l => [l, []]));

  for (const row of parsedEntries) {
    row.fullCompact.ix = row.indexable ? 1 : 0;
    if (row.dupOf) row.fullCompact.dp = row.dupOf;
    shards.get(getShardKey(row.id))[row.id] = row.fullCompact;

    const cardCompact = { t: row.title, s: row.slug, th: row.thumb, at: row.at, tg: row.tags.slice(0, 4) };
    if (row.views > 0) cardCompact.vw = row.views;
    if (row.duration > 0) cardCompact.du = row.duration;
    allCompactCards.set(row.id, cardCompact);

    if (!row.indexable) continue;

    if (row.isUhd && !row.isIndo) {
      uhdRows.push({ id: row.id, score: row.score, views: row.views, duration: row.duration });
    }
    for (const [loc, re] of Object.entries(LOCALE_PRIORITY_REGEX)) {
      if (!row.isIndo && re.test(row.combinedHay)) {
        localeDraft[loc].push({ id: row.id, score: row.score });
      }
    }
    if (row.javCode) {
      javRows.push({ id: row.id, code: row.javCode, score: row.score, at: row.at, duration: row.duration, views: row.views, isUhd: row.isUhd });
      const prefix = String(row.javCode).split('-')[0].toUpperCase();
      if (prefix && /^[A-Z0-9]{2,6}$/.test(prefix)) {
        if (!javPrefixMap.has(prefix)) javPrefixMap.set(prefix, []);
        javPrefixMap.get(prefix).push({ id: row.id, code: row.javCode, score: row.score, at: row.at, duration: row.duration, views: row.views, isUhd: row.isUhd });
      }
    }

    const tagKeys = new Set();
    for (const tag of row.tags) {
      const tSlug = slugify(tag, 40, '');
      if (tSlug) tagKeys.add(tSlug);
    }
    for (const [hubSlug, matcher] of CURATED_MATCHERS) {
      if (matcher.test(row.combinedHay)) tagKeys.add(hubSlug);
    }
    if (row.javCode) tagKeys.add('japanese');

    const matchedStars = extractPerformersFromVideo(row.title, row.tags);
    const matchedStarMeta = matchedStars.map(s => [s.slug, s.name]);
    const matchedCompSlugs = [];
    const javPref = row.javCode ? String(row.javCode).split('-')[0].toUpperCase() : '';
    const rowMeta = {
      id: row.id,
      score: row.score,
      duration: row.duration,
      views: row.views,
      at: row.at,
      isUhd: row.isUhd,
      tags: row.tags,
      stars: matchedStarMeta,
      javPref,
    };

    for (const key of tagKeys) {
      if (!byTagDraft.has(key)) byTagDraft.set(key, []);
      byTagDraft.get(key).push(rowMeta);
    }

    for (const cDef of COMPOUND_HUB_DEFS) {
      if (cDef.match[0].test(row.combinedHay) && cDef.match[1].test(row.combinedHay)) {
        if (!compoundDraft.has(cDef.slug)) compoundDraft.set(cDef.slug, []);
        compoundDraft.get(cDef.slug).push(rowMeta);
        matchedCompSlugs.push(cDef.slug);
      }
    }

    for (const star of matchedStars) {
      if (!performerDraft.has(star.slug)) {
        performerDraft.set(star.slug, { slug: star.slug, name: star.name, region: star.region, rows: [], compCounts: new Map() });
      }
      const pEntry = performerDraft.get(star.slug);
      pEntry.rows.push(rowMeta);
      for (const cs of matchedCompSlugs) pEntry.compCounts.set(cs, (pEntry.compCounts.get(cs) || 0) + 1);
    }
  }

  parsedEntries.sort((a, b) => Number(b.indexable) - Number(a.indexable) || b.score - a.score || b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
  const activeRows = parsedEntries.slice(0, MAX_ACTIVE_CATALOG);
  const activeIdSet = new Set(activeRows.map(r => r.id));
  const orderedIds = activeRows.map(r => r.id);
  const indexableRows = activeRows.filter(r => r.indexable);
  const indexableIds = indexableRows.map(r => r.id);

  if (parsedEntries.length > MAX_ACTIVE_CATALOG) {
    for (const bucket of shards.values()) {
      for (const vid of Object.keys(bucket)) {
        if (!activeIdSet.has(vid)) delete bucket[vid];
      }
    }
  }

  const featured = indexableRows
    .filter(r => !r.isIndo && r.score >= 25 && !/[^\x00-\x7F]/.test(r.title) && r.title.length >= 16)
    .slice(0, 160)
    .map(r => r.id);

  // Fresh-first newest releases & recent catalog additions for Homepage Latest default
  const latest = [...indexableRows]
    .filter(r => !r.isIndo && !/[^\x00-\x7F]/.test(r.title) && r.title.length >= 16 && r.thumb)
    .sort((a, b) => (b.at || '').localeCompare(a.at || '') || (b.addedAt || '').localeCompare(a.addedAt || '') || b.score - a.score)
    .slice(0, 160)
    .map(r => r.id);

  const topViewed = [...indexableRows]
    .filter(r => !r.isIndo && r.views > 0 && !/[^\x00-\x7F]/.test(r.title))
    .sort((a, b) => b.views - a.views || b.score - a.score)
    .slice(0, 120)
    .map(r => r.id);

  const longest = [...indexableRows]
    .filter(r => !r.isIndo && r.duration >= 1200 && !/[^\x00-\x7F]/.test(r.title))
    .sort((a, b) => b.duration - a.duration || b.views - a.views)
    .slice(0, 120)
    .map(r => r.id);

  uhdRows.sort((a, b) => b.score - a.score || b.views - a.views);
  const uhdIds = uhdRows.filter(r => activeIdSet.has(r.id)).slice(0, 160).map(r => r.id);

  const localePools = {};
  for (const [loc, list] of Object.entries(localeDraft)) {
    list.sort((a, b) => b.score - a.score);
    localePools[loc] = list.filter(x => activeIdSet.has(x.id)).slice(0, 320).map(x => x.id);
  }

  javRows.sort((a, b) => b.score - a.score || b.at.localeCompare(a.at));
  const javIds = javRows.filter(r => activeIdSet.has(r.id)).slice(0, 240).map(r => r.id);

  function computeHubStats(list) {
    let durSum = 0;
    let durCnt = 0;
    let longCnt = 0;
    let uhdCnt = 0;
    for (const item of list) {
      const d = Number(item.duration || 0);
      if (d > 0) { durSum += d; durCnt++; }
      if (d >= 1200) longCnt++;
      if (item.isUhd) uhdCnt++;
    }
    const avgMin = durCnt > 0 ? Math.max(1, Math.round(durSum / durCnt / 60)) : 12;
    return [list.length, avgMin, longCnt, uhdCnt];
  }

  // Pre-compute active performer slugs & active JAV studio prefixes before building hubInsights
  const qualifiesPerformer = (aliveRows) => {
    if (aliveRows.length >= MIN_PERFORMER_VIDEOS) return true;
    if (aliveRows.length >= MIN_HIGH_DEMAND_PERFORMER_VIDEOS) {
      const viewsSum = aliveRows.reduce((s, r) => s + Number(r.views || 0), 0);
      return viewsSum >= MIN_HIGH_DEMAND_PERFORMER_VIEWS;
    }
    return false;
  };
  const qualifiesJavStudio = (aliveRows) => {
    if (aliveRows.length >= MIN_JAV_STUDIO_VIDEOS) return true;
    if (aliveRows.length >= MIN_HIGH_DEMAND_JAV_VIDEOS) {
      const viewsSum = aliveRows.reduce((s, r) => s + Number(r.views || 0), 0);
      return viewsSum >= MIN_HIGH_DEMAND_JAV_VIEWS;
    }
    return false;
  };

  const activePerformerSlugSet = new Set();
  for (const entry of performerDraft.values()) {
    const aliveRows = entry.rows.filter(r => activeIdSet.has(r.id));
    if (qualifiesPerformer(aliveRows)) activePerformerSlugSet.add(entry.slug);
  }
  const activeJavPrefixSet = new Set();
  for (const [prefix, rows] of javPrefixMap.entries()) {
    const aliveRows = rows.filter(r => activeIdSet.has(r.id));
    if (qualifiesJavStudio(aliveRows)) activeJavPrefixSet.add(prefix);
  }

  function computeHubInsights(slug, list, excludeSlugs = []) {
    const excl = new Set([slug, ...excludeSlugs, 'hd', '4k', '1080p', 'full', 'free', 'porn', 'sex', 'video', 'videos', 'xxx']);
    const starMap = new Map();
    const tagMap = new Map();
    const studioMap = new Map();
    let maxDur = 0;
    let totalViews = 0;
    let newestYm = '';
    const isJavHub = slug === 'japanese' || slug.includes('jav') || slug.startsWith('japanese-') || slug === '4k-japanese';

    for (const item of list) {
      const d = Number(item.duration || 0);
      if (d > maxDur) maxDur = d;
      totalViews += Number(item.views || 0);
      const ym = String(item.at || '').slice(0, 7);
      if (ym && ym > newestYm) newestYm = ym;
      for (const [ps, pn] of (item.stars || [])) {
        if (!activePerformerSlugSet.has(ps)) continue;
        const cur = starMap.get(ps) || { slug: ps, name: pn, count: 0 };
        cur.count++;
        starMap.set(ps, cur);
      }
      for (const tg of (item.tags || [])) {
        const ts = slugify(tg, 32, '');
        if (!ts || excl.has(ts) || ts.length < 3) continue;
        tagMap.set(ts, (tagMap.get(ts) || 0) + 1);
      }
      if (isJavHub && item.javPref && activeJavPrefixSet.has(item.javPref)) {
        studioMap.set(item.javPref, (studioMap.get(item.javPref) || 0) + 1);
      }
    }

    const stars = [...starMap.values()]
      .filter(s => s.count >= 2)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 6)
      .map(s => [s.slug, s.name, s.count]);
    const coTags = [...tagMap.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([t]) => t);
    const studios = [...studioMap.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([p, c]) => [p.toLowerCase(), p, c]);

    return {
      s: stars,
      t: coTags,
      j: studios,
      m: maxDur > 0 ? Math.max(1, Math.round(maxDur / 60)) : 0,
      v: totalViews,
      n: newestYm,
    };
  }

  const byTag = {};
  const tagCounts = {};
  const hubStats = {};
  const hubInsights = {};
  const hubThumbs = {};
  for (const [key, list] of byTagDraft.entries()) {
    const isCurated = CURATED_SET.has(key);
    const alive = list.filter(x => activeIdSet.has(x.id));
    if (alive.length < 2 && !isCurated) continue;
    alive.sort((a, b) => b.score - a.score);
    byTag[key] = alive.slice(0, isCurated ? 96 : 48).map(x => x.id);
    if (isCurated) {
      tagCounts[key] = alive.length;
      hubStats[key] = computeHubStats(alive);
      hubInsights[key] = computeHubInsights(key, alive);
      const firstThumb = alive.map(x => allCompactCards.get(x.id)?.th).find(Boolean);
      if (firstThumb) hubThumbs[key] = firstThumb;
    }
  }

  const compoundCounts = {};
  const activeCompoundMeta = [];
  const activeCompoundMap = new Map();
  for (const cDef of COMPOUND_HUB_DEFS) {
    const list = (compoundDraft.get(cDef.slug) || []).filter(x => activeIdSet.has(x.id));
    if (list.length < MIN_COMPOUND_VIDEOS) continue;
    list.sort((a, b) => b.score - a.score);
    byTag[cDef.slug] = list.slice(0, 48).map(x => x.id);
    compoundCounts[cDef.slug] = list.length;
    hubStats[cDef.slug] = computeHubStats(list);
    hubInsights[cDef.slug] = computeHubInsights(cDef.slug, list, cDef.parents || []);
    const thumb = list.map(x => allCompactCards.get(x.id)?.th).find(Boolean) || '';
    if (thumb) hubThumbs[cDef.slug] = thumb;
    const metaObj = {
      slug: cDef.slug,
      name: cDef.name,
      group: cDef.group,
      parents: cDef.parents,
      count: list.length,
      thumb,
    };
    activeCompoundMeta.push(metaObj);
    activeCompoundMap.set(cDef.slug, metaObj);
  }
  activeCompoundMeta.sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug));

  // Verified Performer Hubs (>= 5 indexable videos, OR 4 high-demand >= 250K views)
  const performers = [];
  for (const entry of performerDraft.values()) {
    const aliveList = entry.rows.filter(r => activeIdSet.has(r.id));
    if (!qualifiesPerformer(aliveList)) continue;
    aliveList.sort((a, b) => b.score - a.score);
    const stats = computeHubStats(aliveList);
    const totalViews = aliveList.reduce((s, r) => s + Number(r.views || 0), 0);
    const maxMin = Math.max(stats[1], ...aliveList.map(r => Math.round(Number(r.duration || 0) / 60)));
    const newest = aliveList.map(r => String(r.at || '').slice(0, 10)).filter(Boolean).sort().pop() || '';
    const thumb = aliveList.map(x => allCompactCards.get(x.id)?.th).find(Boolean) || '';
    const topCompounds = [...entry.compCounts.entries()]
      .filter(([cs]) => activeCompoundMap.has(cs))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([cs, c]) => [cs, activeCompoundMap.get(cs).name, c]);
    performers.push({
      slug: entry.slug,
      name: entry.name,
      region: entry.region,
      count: aliveList.length,
      avgMin: stats[1],
      maxMin,
      longCnt: stats[2],
      uhdCnt: stats[3],
      views: totalViews,
      newest,
      thumb,
      compounds: topCompounds,
      ids: aliveList.slice(0, 48).map(x => x.id),
    });
  }
  performers.sort((a, b) => b.count - a.count || b.views - a.views || a.name.localeCompare(b.name));

  // JAV Studio Code Prefixes & Static Indexable Studio Hubs (>= 4 videos, OR 3 high-demand >= 400K views)
  const javPrefixes = [...javPrefixMap.entries()]
    .map(([prefix, rows]) => {
      const alive = rows.filter(r => activeIdSet.has(r.id));
      alive.sort((a, b) => b.score - a.score);
      return { prefix, count: alive.length, rows: alive };
    })
    .filter(p => p.count > 0)
    .sort((a, b) => b.count - a.count || a.prefix.localeCompare(b.prefix));

  const javStudios = javPrefixes
    .filter(p => qualifiesJavStudio(p.rows))
    .map(p => {
      const stats = computeHubStats(p.rows);
      const totalViews = p.rows.reduce((s, r) => s + Number(r.views || 0), 0);
      const maxMin = Math.max(stats[1], ...p.rows.map(r => Math.round(Number(r.duration || 0) / 60)));
      const newest = p.rows.map(r => String(r.at || '').slice(0, 10)).filter(Boolean).sort().pop() || '';
      const thumb = p.rows.map(x => allCompactCards.get(x.id)?.th).find(Boolean) || '';
      return {
        slug: p.prefix.toLowerCase(),
        prefix: p.prefix,
        count: p.count,
        avgMin: stats[1],
        maxMin,
        longCnt: stats[2],
        views: totalViews,
        newest,
        thumb,
        ids: p.rows.slice(0, 48).map(r => r.id),
      };
    });

  const javPrefixesCompact = javPrefixes.slice(0, 36).map(p => ({
    prefix: p.prefix,
    count: p.count,
    ids: p.rows.slice(0, 12).map(r => r.id),
  }));

  const referencedIds = new Set([...latest, ...featured, ...topViewed, ...longest, ...uhdIds, ...javIds]);
  for (const slug of PRIMARY_GLOBAL_CATEGORIES) {
    for (const id of (byTag[slug] || []).slice(0, 36)) referencedIds.add(id);
  }
  for (const locList of Object.values(localePools)) {
    for (const id of locList.slice(0, 60)) referencedIds.add(id);
  }
  for (const c of activeCompoundMeta) {
    for (const id of (byTag[c.slug] || []).slice(0, 8)) referencedIds.add(id);
  }
  for (const p of performers) {
    for (const id of (p.ids || []).slice(0, 12)) referencedIds.add(id);
  }
  for (const st of javStudios) {
    for (const id of (st.ids || []).slice(0, 12)) referencedIds.add(id);
  }
  const cards = {};
  for (const id of referencedIds) {
    const c = allCompactCards.get(id);
    if (c) cards[id] = c;
  }

  const indexPayload = {
    v: 9,
    at: new Date().toISOString(),
    n: indexableIds.length,
    totalAlive: orderedIds.length,
    dedupedCount,
    shardCount: SHARD_COUNT,
    orderedIds,
    indexableIds,
    latest,
    featured,
    topViewed,
    longest,
    uhdIds,
    javIds,
    javPrefixes: javPrefixesCompact,
    javStudios,
    performers,
    tagCounts,
    compoundCounts,
    hubStats,
    hubInsights,
    localePools,
    hubThumbs,
    byTag,
    cards,
  };

  await writeFile(INDEX_PATH, JSON.stringify(indexPayload), 'utf8');
  await writeFile(
    COMPOUND_OUT_PATH,
    JSON.stringify({ generatedAt: indexPayload.at, minVideos: MIN_COMPOUND_VIDEOS, count: activeCompoundMeta.length, hubs: activeCompoundMeta }, null, 2),
    'utf8'
  );
  await writeFile(
    PERFORMER_OUT_PATH,
    JSON.stringify({
      generatedAt: indexPayload.at,
      minVideos: MIN_PERFORMER_VIDEOS,
      count: performers.length,
      performers: performers.map(({ slug, name, region, count, avgMin }) => ({ slug, name, region, count, avgMin })),
    }, null, 2),
    'utf8'
  );
  await writeFile(
    JAV_STUDIOS_OUT_PATH,
    JSON.stringify({
      generatedAt: indexPayload.at,
      minVideos: MIN_JAV_STUDIO_VIDEOS,
      count: javStudios.length,
      studios: javStudios.map(({ slug, prefix, count, avgMin }) => ({ slug, prefix, count, avgMin })),
    }, null, 2),
    'utf8'
  );

  let maxShardBytes = 0;
  let totalShardBytes = 0;
  await Promise.all(
    [...shards.entries()].map(async ([key, obj]) => {
      const json = JSON.stringify(obj);
      const bytes = Buffer.byteLength(json, 'utf8');
      if (bytes > maxShardBytes) maxShardBytes = bytes;
      totalShardBytes += bytes;
      await writeFile(path.join(SHARDS_DIR, `${key}.json`), json, 'utf8');
    })
  );

  const indexStat = await stat(INDEX_PATH);
  const avgShardKb = (totalShardBytes / SHARD_COUNT / 1024).toFixed(1);
  console.log(
    `Built V6 sharded runtime: ${orderedIds.length} alive videos (${indexableIds.length} canonical indexable, ${dedupedCount} duplicates consolidated, ${orderedIds.length - indexableIds.length} total noindex) across ${SHARD_COUNT} shards (avg ${avgShardKb} KB, max ${(maxShardBytes / 1024).toFixed(1)} KB/shard) | index.json = ${(indexStat.size / 1024).toFixed(1)} KB (${Object.keys(cards).length} hot cards, ${activeCompoundMeta.length} compound hubs, ${performers.length} performers, ${javStudios.length} JAV studio hubs >= ${MIN_JAV_STUDIO_VIDEOS}).`
  );
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exitCode = 1;
});
