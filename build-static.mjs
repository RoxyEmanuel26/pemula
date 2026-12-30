#!/usr/bin/env node
/**
 * build-static.mjs
 * V6 Precision SEO Static SSG Pipeline (`dist/`).
 * - 8 Homepages (index.html, de.html..pl.html)
 * - 7 Discovery pages + Static Page 2 & 3 for /4k & Top 24 Core Hubs
 * - /pornstar + Verified Performer Hubs (ProfilePage + Person schema)
 * - /jav/{studio} Dedicated JAV Studio Code Hubs
 * - 64 Core EN + Active Compound Hubs + 448 Differentiated EU Hubs
 * - 100% Verified Catalog Watch Pages (Canonical deduplication, contextual Compound/Performer/Studio links,
 *   VideoObject with actor Person + contentRating + WatchAction, deterministic ID-stable ring mesh)
 * - Cloudflare Pages `_redirects` & `_headers` (incl. per-locale Content-Language)
 */

import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  BASE_URL,
  SITE_DOMAIN,
  PRIMARY_GLOBAL_CATEGORIES,
  REGIONAL_REDIRECT_MAP,
  EU_LOCALES,
  EU_LOCALIZED_CATEGORIES,
  US_EU_CATEGORIES,
  expandRuntimeVideo,
  normalizeUrl,
  escapeHtml,
  cleanSourceTitle,
  extractJavCode,
  truncateCleanClause,
  buildCleanVideoTitle,
  humanizeCopy,
  slugify,
  formatCategoryName,
  formatHumanDuration,
  formatDurationBadge,
  getJavStudioDisplayName,
  pickVariedAnchor,
  renderMetricsTableHtml,
  createWebPageSchema,
  createVideoObjectSchema,
  createBreadcrumbSchema,
  buildGraphSchema,
} from './lib/schema.js';
import { renderPageShell, renderVideoCard, ADSTERRA_SMARTLINK, renderNativeBannerHtml } from './lib/ui-shell.js';
import { renderHomePage } from './lib/home-renderer.js';
import { renderDiscoverPages, buildSuggestJson } from './lib/discover-renderer.js';
import { renderStaticCategoryPage } from './lib/category-static-renderer.js';
import { renderSearchPage, renderClientWatchPage } from './lib/client-pages-renderer.js';
import { COMPOUND_HUB_DEFS, MIN_COMPOUND_VIDEOS } from './lib/taxonomy.js';
import { isIndexable } from './lib/index-gate.js';
import { extractPerformersFromVideo } from './lib/performer-extract.js';
import { renderPerformerHubPage, renderPerformerIndexPage } from './lib/performer-renderer.js';
import { renderJavStudioPage } from './lib/jav-studio-renderer.js';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const CURATED_SET = new Set(PRIMARY_GLOBAL_CATEGORIES);
const STATIC_WATCH_LIMIT = Math.min(Math.max(parseInt(process.env.STATIC_WATCH_LIMIT || '10000', 10) || 10000, 0), 14000);
const PAGINATED_HUB_LIMIT = 48;
const STATIC_PAGES_PER_HUB = 3;

const PUBLIC_ROOT_FILES = [
  'sitemap.xml',
  'sitemap_index.xml',
  'feed.xml',
  'robots.txt',
  'llms.txt',
  'favicon.ico',
  'ad-wrapper.html',
  '1b69cc1059c94dbcb3e9a18b36d3ed85.txt',
  '404.html',
  'about.html',
  'howto.html',
  'contact.html',
  'dmca.html',
  'privacy.html',
  'terms.html',
];

const ACTIVE_ASSET_FILES = [
  ['assets/js/ad-manager.min.js', 'assets/js/ad-manager.min.js'],
  ['assets/js/analytics.min.js', 'assets/js/analytics.min.js'],
];

function minifyCss(css) {
  return String(css || '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*([{}:;,>~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .replace(/@media\s*\(/g, '@media(')
    .trim();
}

function minifyJsSafe(js) {
  const src = String(js || '');
  let out = '';
  let i = 0;
  const n = src.length;
  let state = 'code';
  let prevNonSpace = '';

  const canPrecedeRegex = (ch) => !ch || '([{:;,=!?&|+-*%^~<>'.includes(ch) || ch === '\n';

  while (i < n) {
    const c = src[i];
    const nxt = src[i + 1];
    if (state === 'code') {
      if (c === '/' && nxt === '/') {
        while (i < n && src[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && nxt === '*') {
        i += 2;
        while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++;
        i += 2;
        out += ' ';
        continue;
      }
      if (c === "'" || c === '"' || c === '`') {
        state = c;
        out += c;
        prevNonSpace = c;
        i++;
        continue;
      }
      if (c === '/' && canPrecedeRegex(prevNonSpace)) {
        state = 'regex';
        out += c;
        prevNonSpace = c;
        i++;
        continue;
      }
      out += c;
      if (!/\s/.test(c)) prevNonSpace = c;
      i++;
    } else if (state === 'regex') {
      out += c;
      if (c === '\\' && i + 1 < n) { out += src[++i]; }
      else if (c === '[') { state = 'regex_cc'; }
      else if (c === '/') { state = 'code'; prevNonSpace = '/'; }
      i++;
    } else if (state === 'regex_cc') {
      out += c;
      if (c === '\\' && i + 1 < n) { out += src[++i]; }
      else if (c === ']') { state = 'regex'; }
      i++;
    } else {
      out += c;
      if (c === '\\' && i + 1 < n) { out += src[++i]; }
      else if (c === state) { state = 'code'; prevNonSpace = c; }
      i++;
    }
  }

  const compact = out
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .join('\n');

  try {
    new Function(compact);
    return compact;
  } catch {
    return src;
  }
}

function upperBound(sortedArr, target) {
  let lo = 0;
  let hi = sortedArr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sortedArr[mid] <= target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function selectRelatedIdsFast(stableRingIds, stablePosMap, stableByTag, stableFeatured, currentVideoId, candidateTags, primaryCatSlug) {
  const pickedIds = [];
  const pickedSet = new Set([currentVideoId]);
  const addId = (id) => {
    if (!id || pickedSet.has(id)) return false;
    pickedSet.add(id);
    pickedIds.push(id);
    return true;
  };

  if (stableRingIds.length > 6) {
    const pos = stablePosMap.has(currentVideoId) ? stablePosMap.get(currentVideoId) : -1;
    if (pos !== -1) {
      const n = stableRingIds.length;
      const half = Math.max(7, Math.floor(n / 2));
      // V9 6-Chord Antipodal Small-World Ring + 2 topical cards = 8 related cards (even 2x4 grid & Depth 5 -> 0!)
      for (const offset of [1, 29, 211, 1009, 2713, half]) addId(stableRingIds[(pos + offset) % n]);
    }
  }

  const primaryBucket = stableByTag[primaryCatSlug] || [];
  if (primaryBucket.length > 1) {
    const startIdx = upperBound(primaryBucket, currentVideoId) % primaryBucket.length;
    let addedTopical = 0;
    for (let step = 0; step < primaryBucket.length && addedTopical < 2 && pickedIds.length < 8; step++) {
      if (addId(primaryBucket[(startIdx + step) % primaryBucket.length])) addedTopical++;
    }
  }
  if (pickedIds.length < 8) {
    const tagSlugs = [...new Set(candidateTags.map(t => slugify(t, 40, '')).filter(Boolean))].sort();
    for (const tSlug of tagSlugs) {
      if (pickedIds.length >= 8) break;
      const bucket = stableByTag[tSlug];
      if (!Array.isArray(bucket) || bucket.length < 2) continue;
      const startIdx = upperBound(bucket, currentVideoId) % bucket.length;
      for (let step = 0; step < bucket.length && pickedIds.length < 8; step++) {
        addId(bucket[(startIdx + step) % bucket.length]);
      }
    }
  }
  if (pickedIds.length < 8 && stableFeatured.length > 0) {
    const startIdx = upperBound(stableFeatured, currentVideoId) % stableFeatured.length;
    for (let step = 0; step < stableFeatured.length && pickedIds.length < 8; step++) {
      addId(stableFeatured[(startIdx + step) % stableFeatured.length]);
    }
  }
  return pickedIds.slice(0, 8);
}

function buildStaticWatchHtml(
  videoId,
  enrichedData,
  index,
  stableCtx,
  allCompactById,
  staticHubSlugSet,
  activeCompoundDefs,
  activePerformerMap,
  activeJavStudioMap,
  siblingCache,
  usedWatchTitles
) {
  const domain = BASE_URL;
  const allCandidateTags = enrichedData.tags || [];
  let primaryTag = allCandidateTags[0] || 'viral';
  for (const candidate of allCandidateTags) {
    const candidateSlug = slugify(candidate, 40, '');
    if (CURATED_SET.has(candidateSlug)) {
      primaryTag = candidate;
      break;
    }
  }

  const decodedTitle = cleanSourceTitle(enrichedData.title) || enrichedData.title || 'HD Adult Video';
  const durationSec = Number(enrichedData.duration || 0);
  const javCode = extractJavCode(decodedTitle) || extractJavCode(enrichedData.seo_title || '');
  const dupOfId = enrichedData.dupOf || '';
  const passGate = !dupOfId && (enrichedData.ix === 1 || (enrichedData.ix !== 0 && isIndexable(enrichedData)));
  const brandSuffix = ' | LustHub';
  let pageTitle = buildCleanVideoTitle(decodedTitle, durationSec, javCode, 60, brandSuffix);

  // V6 Zero-Duplicate SERP Title Disambiguator (for distinct videos that share an identical 50-char prefix)
  if (passGate && usedWatchTitles) {
    const lowerKey = () => pageTitle.toLowerCase();
    if (usedWatchTitles.has(lowerKey())) {
      const durMinLocal = durationSec >= 60 ? Math.round(durationSec / 60) : 0;
      const tailTokens = [];
      const tailWordM = decodedTitle.match(/\b(decensored|uncensored|spanish|french|german|italian|japanese|raw|part\s*\d+|ep\.?\s*\d+|\d{1,4}(?:-\d{1,2})?)\s*$/i);
      if (tailWordM && !pageTitle.toLowerCase().includes(tailWordM[1].toLowerCase())) {
        const cleanTok = tailWordM[1].replace(/\s+/g, ' ').trim();
        tailTokens.push(` (${/^\d/.test(cleanTok) ? `#${cleanTok}` : cleanTok})`);
      }
      if (durMinLocal > 0) tailTokens.push(` (${durMinLocal}m)`);
      if (durMinLocal > 0) tailTokens.push(` (${durMinLocal}m ${videoId.slice(0, 3).toUpperCase()})`);
      tailTokens.push(` (${videoId.slice(0, 4).toUpperCase()})`);
      tailTokens.push(` (${videoId.slice(0, 6).toUpperCase()})`);

      const baseRaw = humanizeCopy(decodedTitle);
      for (const suffix of tailTokens) {
        const maxBase = Math.max(16, 60 - brandSuffix.length - suffix.length);
        const candidate = `${truncateCleanClause(baseRaw, maxBase)}${suffix}${brandSuffix}`;
        if (candidate.length <= 60 && !usedWatchTitles.has(candidate.toLowerCase())) {
          pageTitle = candidate;
          break;
        }
      }
    }
    usedWatchTitles.add(lowerKey());
  }

  const videoSlug = enrichedData.slug || slugify(decodedTitle, 80, videoId);
  const expectedSlug = `${videoId}-${videoSlug}`;
  const selfUrl = normalizeUrl(`${domain}/v/${expectedSlug}`);

  // V6 Cross-Canonical Deduplication: duplicate re-uploads point rel="canonical" to the winning video!
  let canonicalUrl = selfUrl;
  if (dupOfId && dupOfId !== videoId) {
    const winnerRec = allCompactById.get(dupOfId);
    if (winnerRec) {
      const wSlug = winnerRec.s || slugify(winnerRec.t || '', 80, dupOfId);
      canonicalUrl = normalizeUrl(`${domain}/v/${dupOfId}-${wSlug}`);
    }
  }

  const catSlug = CURATED_SET.has(slugify(primaryTag, 40, '')) ? slugify(primaryTag, 40, 'viral') : 'viral';
  const catName = formatCategoryName(catSlug);

  const combinedHay = `${decodedTitle} ${allCandidateTags.join(' ')}`;
  const is4k = /\b(4k|2160p|uhd)\b/i.test(combinedHay);
  const durMin = durationSec >= 60 ? Math.round(durationSec / 60) : 0;
  const cleanTagList = allCandidateTags.map(t => String(t || '').trim()).filter(t => t && t.length <= 24).slice(0, 3);
  const fallbackDesc = `Watch ${decodedTitle} (${durMin > 0 ? `${durMin} min, ` : ''}${is4k ? '4K' : '1080p'}) free on ${SITE_DOMAIN}.${cleanTagList.length ? ` Tagged ${cleanTagList.join(', ')}.` : ''} Instant playback, zero signup.`;
  let metaDesc = fallbackDesc.length > 158 ? fallbackDesc.slice(0, 155).replace(/\s+\S*$/, '').trim() + '...' : fallbackDesc;

  const rawMd = String(enrichedData.meta_description || '').trim();
  const isBoilerplateMd = /stream the adult video titled|enjoy smooth streaming|clear visual quality/i.test(rawMd);
  if (rawMd && !isBoilerplateMd && rawMd.length >= 112 && rawMd.length <= 156) {
    metaDesc = humanizeCopy(rawMd);
  }
  metaDesc = humanizeCopy(metaDesc);
  if (metaDesc && /^[a-z]/.test(metaDesc)) {
    metaDesc = metaDesc.charAt(0).toUpperCase() + metaDesc.slice(1);
  }
  if (metaDesc.length < 112) {
    metaDesc = `${metaDesc.replace(/\.+$/, '')}. Free 1080p & 4K instant HTML5 playback on ${SITE_DOMAIN} with zero signup.`;
  }
  if (metaDesc.length > 156) metaDesc = metaDesc.slice(0, 153).replace(/\s+\S*$/, '').trim() + '...';

  const thumbUrl = normalizeUrl(enrichedData.thumbnail || `${domain}/assets/icons/og-image.png`);
  const embedUrl = normalizeUrl(`https://www.eporner.com/embed/${videoId}/`);
  const durationBadge = formatDurationBadge(durationSec);
  const humanDur = formatHumanDuration(durationSec);
  const qualityBadge = is4k ? '4K UHD' : '1080p HD';
  const viewCountRaw = Number(enrichedData.views || 0);
  const uploadDateRaw = enrichedData.generated_at || '';
  const publishedDay = uploadDateRaw ? String(uploadDateRaw).slice(0, 10) : '';

  const matchedPerformers = extractPerformersFromVideo(decodedTitle, allCandidateTags)
    .filter(p => activePerformerMap.has(p.slug))
    .slice(0, 3);

  const javPrefix = javCode ? String(javCode).split('-')[0].toUpperCase() : '';
  const matchedStudio = javPrefix && activeJavStudioMap.has(javPrefix) ? activeJavStudioMap.get(javPrefix) : null;

  // V6 Contextual Hub-and-Spoke Linking: link up to 2 matching active Compound Hubs directly from watch pages!
  const matchedCompounds = [];
  for (const cDef of activeCompoundDefs) {
    if (cDef.slug === catSlug) continue;
    if (cDef.match[0].test(combinedHay) && cDef.match[1].test(combinedHay)) {
      matchedCompounds.push(cDef);
      if (matchedCompounds.length >= 2) break;
    }
  }

  const webPageNode = createWebPageSchema({
    url: canonicalUrl,
    name: pageTitle,
    inLanguage: 'en',
  });
  const curatedGenres = [];
  const seenGenreSet = new Set();
  for (const tg of [catSlug, ...allCandidateTags.map(t => slugify(t, 40, ''))]) {
    if (!tg || seenGenreSet.has(tg) || !CURATED_SET.has(tg)) continue;
    seenGenreSet.add(tg);
    curatedGenres.push(formatCategoryName(tg));
    if (curatedGenres.length >= 3) break;
  }

  const videoObject = createVideoObjectSchema({}, {
    canonicalUrl,
    title: decodedTitle,
    description: metaDesc,
    thumbnailUrl: thumbUrl,
    embedUrl,
    keywords: allCandidateTags,
    genres: curatedGenres,
    studio: matchedStudio,
    durationSec,
    uploadDate: uploadDateRaw,
    views: viewCountRaw,
    actors: matchedPerformers,
  });
  const catHref = catSlug === '4k-uhd' ? '/4k' : `/c/${catSlug}`;
  const breadcrumbList = createBreadcrumbSchema(
    [
      { name: 'Home', url: '/' },
      { name: `${catName} Videos`, url: catHref },
      { name: decodedTitle, url: selfUrl },
    ],
    selfUrl
  );

  const graphItems = [webPageNode, videoObject, breadcrumbList];

  const relatedIds = selectRelatedIdsFast(
    stableCtx.ringIds,
    stableCtx.posMap,
    stableCtx.byTag,
    stableCtx.featured,
    videoId,
    allCandidateTags,
    catSlug
  );
  const relatedCards = relatedIds.map(rid => {
    const c = allCompactById.get(rid) || index.cards?.[rid];
    if (!c) return null;
    return { id: rid, title: c.t || '', slug: c.s || rid, thumbnail: c.th || '', duration: Number(c.du || 0), views: Number(c.vw || 0), date: c.at || '' };
  }).filter(Boolean);

  const uniqueTags = [];
  const seenTagSlugs = new Set(matchedCompounds.map(c => c.slug));
  for (const tag of allCandidateTags) {
    const cleanT = String(tag || '').trim();
    if (!cleanT || cleanT.length > 35 || cleanT.toLowerCase() === decodedTitle.toLowerCase()) continue;
    const tSlug = slugify(cleanT, 40, '');
    if (!tSlug || seenTagSlugs.has(tSlug)) continue;
    seenTagSlugs.add(tSlug);
    uniqueTags.push({ label: cleanT, slug: tSlug, isStaticHub: staticHubSlugSet.has(tSlug) });
    if (uniqueTags.length >= 5) break;
  }

  const performerPillsHtml = matchedPerformers
    .map(p => `<a href="/pornstar/${escapeHtml(p.slug)}" class="lh-dir-pill lh-pill-hi">${escapeHtml(p.name)}</a>`)
    .join('');
  const studioPillHtml = matchedStudio
    ? `<a href="/jav/${escapeHtml(matchedStudio.slug)}" class="lh-dir-pill lh-pill-hi" style="font-family:var(--font-mono);">${escapeHtml(matchedStudio.prefix)} JAV</a>`
    : '';
  const compoundPillsHtml = matchedCompounds
    .map(c => `<a href="/c/${escapeHtml(c.slug)}" class="lh-dir-pill lh-pill-hi">${escapeHtml(pickVariedAnchor(c.name, c.slug, `w:${videoId}`, 'en'))}</a>`)
    .join('');

  const tagsHtml = (performerPillsHtml || studioPillHtml || compoundPillsHtml || uniqueTags.length > 0)
    ? `<div class="lh-dir-pills lh-w-tags">${performerPillsHtml}${studioPillHtml}${compoundPillsHtml}${uniqueTags.map(t => t.isStaticHub
        ? `<a href="${t.slug === '4k-uhd' ? '/4k' : `/c/${escapeHtml(t.slug)}`}" class="lh-dir-pill">${escapeHtml(pickVariedAnchor(t.label, t.slug, `wt:${videoId}`, 'en'))}</a>`
        : `<a href="/search?q=${encodeURIComponent(t.label)}" rel="nofollow" class="lh-dir-pill">${escapeHtml(t.label)}</a>`
      ).join('')}</div>`
    : '';

  const rawSummary = String(enrichedData.summary || '').trim();
  const cleanSummary = /experience the .* adult video feature|stream this content in high definition with reliable playback/i.test(rawSummary)
    ? metaDesc
    : humanizeCopy(rawSummary);
  const summaryParas = cleanSummary.split(/\n+/).map(p => p.trim()).filter(Boolean).map(p => `<p>${escapeHtml(p)}</p>`).join('');
  const highlightsLi = (enrichedData.highlights || [])
    .map(h => humanizeCopy(h))
    .filter(h => h && !/available on lusthub|high definition quality|adult video$/i.test(h))
    .map(h => `<li>${escapeHtml(h)}</li>`)
    .join('');

  const vidHash = [...videoId].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const allCoreNoSelf = PRIMARY_GLOBAL_CATEGORIES.filter(s => s !== catSlug);
  const rotHubs = [];
  for (let i = 0; i < 6 && i < allCoreNoSelf.length; i++) {
    rotHubs.push(allCoreNoSelf[(vidHash + i * 7) % allCoreNoSelf.length]);
  }
  const siblingHubsHtml = rotHubs
    .map(s => `<a href="${s === '4k-uhd' ? '/4k' : `/c/${escapeHtml(s)}`}" class="lh-dir-pill">${escapeHtml(pickVariedAnchor(formatCategoryName(s), s, `ws:${videoId}`, 'en'))}</a>`)
    .join('');

  const watchSpecRows = [
    ['Category', { rawHtml: `<a href="${escapeHtml(catHref)}">${escapeHtml(catName)}</a>` }],
  ];
  if (matchedPerformers[0]) watchSpecRows.push(['Performer', { rawHtml: `<a href="/pornstar/${escapeHtml(matchedPerformers[0].slug)}">${escapeHtml(matchedPerformers[0].name)}</a>` }]);
  if (matchedStudio) watchSpecRows.push(['JAV Studio', { rawHtml: `<a href="/jav/${escapeHtml(matchedStudio.slug)}">${escapeHtml(getJavStudioDisplayName(matchedStudio.prefix))}</a>` }]);
  if (humanDur) watchSpecRows.push(['Runtime', humanDur]);
  if (viewCountRaw > 0) watchSpecRows.push(['Verified Views', viewCountRaw.toLocaleString('en-US')]);
  if (publishedDay) watchSpecRows.push(['Published', publishedDay]);
  watchSpecRows.push(['Format', `${qualityBadge} · 18+ Free HTML5`]);
  const watchSpecsTableHtml = renderMetricsTableHtml('Video Specifications', ['Property', 'Details'], watchSpecRows);

  const relatedGridHtml = relatedCards.map((c, idx) => renderVideoCard(c, idx + 4)).join('');
  const nextCard = relatedCards[0] || null;
  const nextVideoHref = nextCard ? `/v/${nextCard.id}-${nextCard.slug || nextCard.id}` : catHref;
  const ogVideoParts = [
    `<meta property="og:video" content="${escapeHtml(embedUrl)}">`,
    `<meta property="og:video:secure_url" content="${escapeHtml(embedUrl)}">`,
    '<meta property="og:video:type" content="text/html">',
    '<meta property="og:video:width" content="1280">',
    '<meta property="og:video:height" content="720">',
  ];
  if (durationSec > 0) ogVideoParts.push(`<meta property="video:duration" content="${Math.floor(durationSec)}">`);
  if (publishedDay) ogVideoParts.push(`<meta property="video:release_date" content="${escapeHtml(publishedDay)}">`);
  const ogVideoMeta = ogVideoParts.join('');
  const playCtaLabel = is4k ? 'Play Free in 4K' : 'Play Free in HD';

  const bodyHtml = `
<nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="${escapeHtml(catHref)}">${escapeHtml(catName)}</a><span>/</span><span class="lh-crumb-cur">${escapeHtml(decodedTitle)}</span></nav>
<div class="lh-watch-layout" id="lhWatchLayout">
  <div class="lh-watch-primary">
    <div class="lh-player-shell">
      <div class="lh-player-facade" role="button" tabindex="0" data-lh-player-facade="1" data-video-id="${escapeHtml(videoId)}" data-embed="${escapeHtml(embedUrl)}" data-title="${escapeHtml(decodedTitle)}" data-duration="${escapeHtml(durationBadge)}">
        <img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(decodedTitle)}" fetchpriority="high" decoding="sync" width="1280" height="720">
        <button type="button" class="lh-play-circle" aria-label="${escapeHtml(playCtaLabel)}"></button>
        <div class="lh-facade-bar"><span class="lh-facade-pill">${escapeHtml(playCtaLabel)}</span>${durationBadge ? `<span class="lh-badge-dur lh-p-dur">${escapeHtml(durationBadge)}</span>` : ''}</div>
      </div>
      <noscript><iframe src="${escapeHtml(embedUrl)}" allowfullscreen loading="lazy" title="${escapeHtml(decodedTitle)}"></iframe></noscript>
    </div>
    <div class="lh-w-head">
      <h1 class="lh-page-title lh-w-title">${escapeHtml(decodedTitle)}</h1>
      <div class="lh-watch-actions">
        <div class="lh-stats-row">
          ${durationBadge ? `<span class="lh-stat-chip">${escapeHtml(durationBadge)}</span>` : ''}
          ${viewCountRaw > 0 ? `<span class="lh-stat-chip">${viewCountRaw.toLocaleString('en-US')} views</span>` : ''}
          ${publishedDay ? `<span class="lh-stat-chip">${escapeHtml(publishedDay)}</span>` : ''}
        </div>
        <div class="lh-action-group">
          <button type="button" class="lh-btn lh-theater-btn lh-ic lh-ic-exp" id="lhTheaterBtn" aria-pressed="false" title="Theater Mode (T)"><span>Theater</span></button>
          <button type="button" class="lh-btn lh-ic lh-ic-bm" data-save-id="${escapeHtml(videoId)}" aria-pressed="false"><span>Save</span></button>
          <button type="button" class="lh-btn lh-ic lh-ic-shr" id="lhShareCopyBtn" data-copy-url="${escapeHtml(canonicalUrl)}"><span>Share</span></button>
        </div>
      </div>
      <div class="lh-watch-cta-bar">
        <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-btn lh-btn-primary lh-ic lh-ic-dl"><span>Download HD</span></a>
        <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-btn lh-btn-4k lh-ic lh-ic-bolt"><span>Fast 4K Server</span></a>
        <a href="${escapeHtml(nextVideoHref)}" id="lhNextVideoBtn" class="lh-btn lh-btn-next lh-ic lh-ic-next" title="Next Video (N)"><span>Next Video</span></a>
      </div>
      <p class="lh-w-desc">${escapeHtml(metaDesc)}</p>
      ${tagsHtml}
    </div>
    ${renderNativeBannerHtml('lh-native-watch')}
    <div class="lh-ov-wrap">
      <details class="lh-ov-details" open>
        <summary class="lh-ov-summary"><h2>Video Overview &amp; Specs</h2></summary>
        <div class="lh-ov-body">
          ${summaryParas}
          ${watchSpecsTableHtml}
          ${highlightsLi ? `<h3 class="lh-h3">Key Highlights</h3><ul class="lh-hl">${highlightsLi}</ul>` : ''}
          <div class="lh-sub-wrap"><span class="lh-sub-lbl">Related Hubs</span><div class="lh-dir-pills">${siblingHubsHtml}</div></div>
        </div>
      </details>
    </div>
  </div>
  <aside class="lh-watch-sidebar" aria-label="Up Next">
    <div class="lh-ad-slot-player-side ad-space" id="playerAdSide"></div>
    <div class="lh-section-card lh-sb-card"><h2>Up Next in ${escapeHtml(catName)}</h2><div class="lh-upnext-list" id="lhUpNextList"></div></div>
    <a href="https://t.me/missav_jav_english" target="_blank" rel="noopener noreferrer" class="lh-tg-link">Join Telegram: JAV &amp; Viral Videos &rarr;</a>
    <div class="lh-ad-slot-player-side ad-space" id="adBannerContent"></div>
  </aside>
</div>
${relatedGridHtml ? `<section class="lh-rel-sec lh-reveal" aria-label="Related HD Videos"><div class="lh-hero-bar lh-rel-bar"><h2 class="lh-rel-h2">Related <span>${escapeHtml(catName)}</span> HD Videos</h2><a href="${escapeHtml(catHref)}" class="lh-btn">Browse All &rarr;</a></div><div class="lh-grid" id="lhRelatedGrid">${relatedGridHtml}</div></section>` : ''}`;

  const watchRobots = passGate
    ? 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'
    : 'noindex, follow';

  const html = renderPageShell({
    lang: 'en',
    title: pageTitle,
    description: metaDesc,
    canonicalUrl,
    ogType: 'video.other',
    ogImage: thumbUrl,
    preloadImageUrl: thumbUrl,
    ogExtraMeta: ogVideoMeta,
    robots: watchRobots,
    hreflangPath: null,
    schemas: [buildGraphSchema(graphItems)],
    activeNav: catSlug === 'japanese' ? 'jav' : (is4k ? '4k' : 'home'),
    showHeaderAd: false,
    showBottomAd: false,
    compactHead: true,
    showFooterLangs: false,
    bodyHtml,
  });

  return { fileName: `${expectedSlug}.html`, html, indexable: passGate };
}

function buildCloudflareRedirects(sitemapXmlFiles) {
  const lines = [
    '# Legacy redirects (incl. legacy Yandex sitemaps -> master index)',
    '/sitemap.xml /sitemap_index.xml 301',
    '/sitemaps/sitemap_video_* /sitemap_index.xml 301',
    '/sitemaps/sitemap_kategori.xml /sitemap_index.xml 301',
    '/sitemaps/sitemap_tags.xml /sitemap_index.xml 301',
    '/video.html / 301',
    '/video / 301',
    '/category.html /categories 301',
    '/category /categories 301',
    '/c/4k-uhd /4k 301',
    '/c/4k-uhd/page/* /4k/page/:splat 301',
    '',
    '# Regional archive 301 redirects (Tier-1 international consolidation)',
    ...Object.entries(REGIONAL_REDIRECT_MAP).map(([src, dst]) => `/c/${src} ${dst} 301`),
    '',
    '# Root-scoped sitemap proxies (sitemaps.org directory scope compliance)',
  ];
  for (const f of sitemapXmlFiles) {
    lines.push(`/${f} /sitemaps/${f} 200`);
  }
  return `${lines.join('\n')}\n`;
}

function buildCloudflareHeaders() {
  const localeHeaders = EU_LOCALES.map(l => `/${l}\n  Content-Language: ${l}\n\n/${l}/*\n  Content-Language: ${l}`).join('\n\n');
  return `/*
  Cache-Control: public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000
  Rating: RTA-5042-1996-1400-1577-RTA
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Referrer-Policy: strict-origin-when-cross-origin
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=(), interest-cohort=()

${localeHeaders}

/assets/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
  X-Content-Type-Options: nosniff

/sitemap*.xml
  ! Cache-Control
  Content-Type: application/xml; charset=utf-8
  Cache-Control: public, max-age=3600, s-maxage=21600, must-revalidate
  X-Content-Type-Options: nosniff

/sitemaps/*
  ! Cache-Control
  Content-Type: application/xml; charset=utf-8
  Cache-Control: public, max-age=3600, s-maxage=21600, must-revalidate
  X-Content-Type-Options: nosniff

/feed.xml
  ! Cache-Control
  Content-Type: application/rss+xml; charset=utf-8
  Cache-Control: public, max-age=3600, s-maxage=21600, must-revalidate
  X-Content-Type-Options: nosniff

/robots.txt
  ! Cache-Control
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=3600, s-maxage=86400, must-revalidate

/404
  X-Robots-Tag: noindex, follow

/404.html
  X-Robots-Tag: noindex, follow

/saved
  X-Robots-Tag: noindex, follow

/search
  X-Robots-Tag: noindex, follow

/watch
  X-Robots-Tag: noindex, follow

/ad-wrapper
  ! Cache-Control
  Cache-Control: public, max-age=3600, s-maxage=86400
  X-Robots-Tag: noindex, nofollow

/ad-wrapper.html
  ! Cache-Control
  Cache-Control: public, max-age=3600, s-maxage=86400
  X-Robots-Tag: noindex, nofollow
`;
}

async function writeBatch(tasks, concurrency = 48) {
  let idx = 0;
  let totalBytes = 0;
  const worker = async () => {
    while (idx < tasks.length) {
      const current = idx++;
      const [filePath, content] = tasks[current];
      totalBytes += Buffer.byteLength(content, 'utf8');
      await writeFile(filePath, content, 'utf8');
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
  return totalBytes;
}

async function main() {
  const t0 = performance.now();
  const [indexRaw, catDescRaw, euLocalesRaw, sitemapFilesRaw] = await Promise.all([
    readFile(path.join(ROOT, 'data', 'runtime', 'index.json'), 'utf8'),
    readFile(path.join(ROOT, 'data', 'category-descriptions.json'), 'utf8'),
    readFile(path.join(ROOT, 'data', 'eu-locales.json'), 'utf8'),
    readdir(path.join(ROOT, 'sitemaps')),
  ]);
  const index = JSON.parse(indexRaw);
  const descriptions = JSON.parse(catDescRaw);
  const euLocales = JSON.parse(euLocalesRaw);
  const sitemapXmlFiles = sitemapFilesRaw.filter(f => f.endsWith('.xml')).sort();

  const shardsDir = path.join(ROOT, 'data', 'runtime', 'shards');
  const shardFiles = (await readdir(shardsDir)).filter(f => f.endsWith('.json'));
  const allCompactById = new Map();
  await Promise.all(
    shardFiles.map(async (sf) => {
      const parsed = JSON.parse(await readFile(path.join(shardsDir, sf), 'utf8'));
      for (const [id, rec] of Object.entries(parsed)) {
        allCompactById.set(id, rec);
      }
    })
  );

  // Select Top 36 highest-volume curated EN categories (excluding 4k-uhd consolidated to /4k) for static Page 2 & Page 3 pagination
  const paginatedTopHubs = PRIMARY_GLOBAL_CATEGORIES
    .filter(s => s !== '4k-uhd' && (index.byTag?.[s]?.length || 0) >= 72)
    .sort((a, b) => (index.tagCounts?.[b] || 0) - (index.tagCounts?.[a] || 0))
    .slice(0, PAGINATED_HUB_LIMIT);
  const paginatedHubSet = new Set(paginatedTopHubs);

  await rm(DIST, { recursive: true, force: true });
  const dirs = [
    DIST,
    path.join(DIST, 'assets', 'css'),
    path.join(DIST, 'assets', 'js'),
    path.join(DIST, 'assets', 'data'),
    path.join(DIST, 'assets', 'fonts'),
    path.join(DIST, 'c'),
    path.join(DIST, '4k', 'page'),
    path.join(DIST, 'trending', 'page'),
    path.join(DIST, 'top-rated', 'page'),
    path.join(DIST, 'longest', 'page'),
    path.join(DIST, 'jav', 'page'),
    path.join(DIST, 'jav'),
    path.join(DIST, 'pornstar'),
    path.join(DIST, 'v'),
    ...paginatedTopHubs.map(slug => path.join(DIST, 'c', slug, 'page')),
    ...EU_LOCALES.map(lang => path.join(DIST, lang, 'c')),
  ];
  await Promise.all(dirs.map(d => mkdir(d, { recursive: true })));

  const [rawCss, rawAppJs] = await Promise.all([
    readFile(path.join(ROOT, 'assets', 'css', 'lusthub-v2.css'), 'utf8'),
    readFile(path.join(ROOT, 'assets', 'js', 'app-v2.js'), 'utf8'),
  ]);
  const minCss = minifyCss(rawCss);
  const minAppJs = minifyJsSafe(rawAppJs);

  await Promise.all([
    cp(path.join(ROOT, 'assets', 'icons'), path.join(DIST, 'assets', 'icons'), { recursive: true }),
    cp(path.join(ROOT, 'assets', 'fonts'), path.join(DIST, 'assets', 'fonts'), { recursive: true }),
    cp(path.join(ROOT, 'sitemaps'), path.join(DIST, 'sitemaps'), { recursive: true }),
    writeFile(path.join(DIST, 'assets', 'css', 'lusthub-v2.css'), minCss, 'utf8'),
    writeFile(path.join(DIST, 'assets', 'js', 'app-v2.js'), minAppJs, 'utf8'),
    ...ACTIVE_ASSET_FILES.map(([src, dst]) => cp(path.join(ROOT, src), path.join(DIST, dst))),
    ...PUBLIC_ROOT_FILES.map(async (f) => {
      try { await cp(path.join(ROOT, f), path.join(DIST, f)); } catch {}
    }),
  ]);

  const compoundCounts = index.compoundCounts || {};
  const activeCompoundDefs = COMPOUND_HUB_DEFS.filter(cDef => (compoundCounts[cDef.slug] || 0) >= MIN_COMPOUND_VIDEOS);
  const staticHubSlugSet = new Set([
    ...PRIMARY_GLOBAL_CATEGORIES,
    ...activeCompoundDefs.map(c => c.slug),
  ]);

  const tasks = [];

  // 1. 8 Homepages (EN + 7 EU)
  const enHomeHtml = renderHomePage({ lang: 'en', localeCfg: null, index });
  tasks.push([path.join(DIST, 'index.html'), enHomeHtml]);
  tasks.push([path.join(ROOT, 'index.html'), enHomeHtml]);
  for (const lang of EU_LOCALES) {
    tasks.push([path.join(DIST, `${lang}.html`), renderHomePage({ lang, localeCfg: euLocales[lang], index })]);
  }

  // 2. Discovery pages (incl. /4k/page/2 & /4k/page/3) + /search + /watch + suggest.json
  const discoverPages = renderDiscoverPages(index);
  for (const [fname, html] of Object.entries(discoverPages)) {
    tasks.push([path.join(DIST, ...fname.split('/')), html]);
  }
  tasks.push([path.join(DIST, 'search.html'), renderSearchPage()]);
  tasks.push([path.join(DIST, 'watch.html'), renderClientWatchPage()]);
  tasks.push([path.join(DIST, 'assets', 'data', 'suggest.json'), buildSuggestJson(index)]);

  // 3. 63 Core EN Categories (4k-uhd consolidated -> /4k) + Static Page 2 & 3 on Top 36 hubs + Active Compound Hubs
  let paginatedBuilt = 0;
  for (const slug of PRIMARY_GLOBAL_CATEGORIES) {
    if (slug === '4k-uhd') continue;
    const totalStaticPages = paginatedHubSet.has(slug) ? STATIC_PAGES_PER_HUB : 1;
    tasks.push([
      path.join(DIST, 'c', `${slug}.html`),
      renderStaticCategoryPage({ slug, lang: 'en', localeCfg: null, descriptions, index, allCardsById: allCompactById, page: 1, totalStaticPages }),
    ]);
    if (totalStaticPages > 1) {
      for (let p = 2; p <= totalStaticPages; p++) {
        tasks.push([
          path.join(DIST, 'c', slug, 'page', `${p}.html`),
          renderStaticCategoryPage({ slug, lang: 'en', localeCfg: null, descriptions, index, allCardsById: allCompactById, page: p, totalStaticPages }),
        ]);
        paginatedBuilt++;
      }
    }
  }
  for (const cDef of activeCompoundDefs) {
    tasks.push([
      path.join(DIST, 'c', `${cDef.slug}.html`),
      renderStaticCategoryPage({ slug: cDef.slug, lang: 'en', localeCfg: null, descriptions, index, allCardsById: allCompactById }),
    ]);
  }

  // 4. 448 Differentiated EU Category Hubs
  for (const lang of EU_LOCALES) {
    const localeCfg = euLocales[lang];
    for (const slug of EU_LOCALIZED_CATEGORIES) {
      tasks.push([
        path.join(DIST, lang, 'c', `${slug}.html`),
        renderStaticCategoryPage({ slug, lang, localeCfg, descriptions, index, allCardsById: allCompactById }),
      ]);
    }
  }

  // 4B. Verified Performer Hubs (/pornstar + /pornstar/{slug}, ProfilePage + Person schema)
  const activePerformers = Array.isArray(index.performers) ? index.performers : [];
  const activePerformerMap = new Map(activePerformers.map(p => [p.slug, p]));
  if (activePerformers.length > 0) {
    tasks.push([path.join(DIST, 'pornstar.html'), renderPerformerIndexPage({ performers: activePerformers })]);
    for (const performer of activePerformers) {
      tasks.push([
        path.join(DIST, 'pornstar', `${performer.slug}.html`),
        renderPerformerHubPage({ performer, allPerformers: activePerformers, index, allCardsById: allCompactById }),
      ]);
    }
  }

  // 4C. Verified JAV Studio Code Hubs (/jav/{studio})
  const activeJavStudios = Array.isArray(index.javStudios) ? index.javStudios : [];
  const activeJavStudioMap = new Map(activeJavStudios.map(s => [s.prefix.toUpperCase(), s]));
  for (const studio of activeJavStudios) {
    tasks.push([
      path.join(DIST, 'jav', `${studio.slug}.html`),
      renderJavStudioPage({ studio, allStudios: activeJavStudios, index, allCardsById: allCompactById }),
    ]);
  }

  // 5. 100% of Verified Catalog Watch Pages (Deterministic ID-stable ring over canonical indexable pool)
  const orderedIds = (index.orderedIds || []).slice(0, STATIC_WATCH_LIMIT);
  const ringSourceIds = Array.isArray(index.indexableIds) && index.indexableIds.length > 0 ? index.indexableIds : orderedIds;
  const stableRingIds = [...ringSourceIds].sort();
  const stablePosMap = new Map(stableRingIds.map((id, i) => [id, i]));
  const stableByTag = {};
  for (const [slug, arr] of Object.entries(index.byTag || {})) {
    if (Array.isArray(arr) && arr.length > 0) stableByTag[slug] = [...arr].sort();
  }
  const stableFeatured = [...(index.featured || [])].sort();
  const stableCtx = { ringIds: stableRingIds, posMap: stablePosMap, byTag: stableByTag, featured: stableFeatured };
  const siblingCache = new Map();
  const usedWatchTitles = new Set();
  let watchBuilt = 0;
  let watchIndexable = 0;
  let watchNoindex = 0;
  for (const vid of orderedIds) {
    const raw = allCompactById.get(vid);
    const expanded = expandRuntimeVideo(raw);
    if (!expanded) continue;
    const { fileName, html, indexable } = buildStaticWatchHtml(
      vid,
      expanded,
      index,
      stableCtx,
      allCompactById,
      staticHubSlugSet,
      activeCompoundDefs,
      activePerformerMap,
      activeJavStudioMap,
      siblingCache,
      usedWatchTitles
    );
    if (!/^[a-zA-Z0-9_-]{5,120}\.html$/.test(fileName)) continue;
    tasks.push([path.join(DIST, 'v', fileName), html]);
    watchBuilt++;
    if (indexable) watchIndexable++;
    else watchNoindex++;
  }

  // 6. Cloudflare Pages native _redirects & _headers
  tasks.push([path.join(DIST, '_redirects'), buildCloudflareRedirects(sitemapXmlFiles)]);
  tasks.push([path.join(DIST, '_headers'), buildCloudflareHeaders()]);

  const totalBytes = await writeBatch(tasks, 48);
  const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
  console.log(
    `Built ${tasks.length} V6 static files into dist/ in ${elapsed}s (${(totalBytes / 1024 / 1024).toFixed(2)} MB generated): ` +
    `8 homes, ${Object.keys(discoverPages).length} discovery (incl. /4k p2-3), ${paginatedBuilt} cat pagination pages, ${activePerformers.length} performers, ${activeJavStudios.length} JAV studios, ${PRIMARY_GLOBAL_CATEGORIES.length} core EN + ${activeCompoundDefs.length} compound + ${EU_LOCALES.length * EU_LOCALIZED_CATEGORIES.length} EU hubs, ${watchBuilt} watch pages (${watchIndexable} canonical indexable, ${watchNoindex} noindex).`
  );
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exitCode = 1;
});
