#!/usr/bin/env node
/**
 * build-static.mjs
 * Ultra-Slim V3 Zero-Serverless Static SSG Pipeline (`dist/`).
 * Pre-renders 100% of all indexable URLs into lean static CDN HTML (~12-15 KB/watch,
 * ~120 MB total dist/, 0 Serverless Functions, 0 GB Fast Origin Transfer, 0s CPU):
 *  - 8 Homepages (index.html, de.html..pl.html)
 *  - 6 Discovery Pages + 2 Client Hydration Pages (/search, /watch) + suggest.json
 *  - 7 Compliance/Error Pages (404, about, howto, contact, dmca, privacy, terms)
 *  - 72 Core EN Categories + All Active Compound Hubs + 448 Localized EU Hubs
 *  - 100% of Verified Catalog Watch Pages (up to 10,000 -> 1:1 parity with sitemap_videos_*.xml!)
 *  - Cloudflare Pages `_redirects` & `_headers` + Clean active-only assets copy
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
  humanizeCopy,
  slugify,
  formatCategoryName,
  formatHumanDuration,
  formatDurationBadge,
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

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const CURATED_SET = new Set(PRIMARY_GLOBAL_CATEGORIES);
const STATIC_WATCH_LIMIT = Math.min(Math.max(parseInt(process.env.STATIC_WATCH_LIMIT || '10000', 10) || 10000, 0), 14000);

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
  ['assets/css/lusthub-v2.css', 'assets/css/lusthub-v2.css'],
  ['assets/js/app-v2.js', 'assets/js/app-v2.js'],
  ['assets/js/ad-manager.min.js', 'assets/js/ad-manager.min.js'],
  ['assets/js/analytics.min.js', 'assets/js/analytics.min.js'],
];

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

  // Deterministic ID-ordered ring mesh (+1, +2, +3, -1 => 0.00% orphans, in-degree >= 4, >95% byte-stable across deploys!)
  if (stableRingIds.length > 4) {
    const pos = stablePosMap.has(currentVideoId) ? stablePosMap.get(currentVideoId) : -1;
    if (pos !== -1) {
      const n = stableRingIds.length;
      for (const offset of [1, 2, 3, n - 1]) addId(stableRingIds[(pos + offset) % n]);
    }
  }

  // Deterministic binary-search topical picks inside sorted primary category bucket (immune to bucket-length modulo shifts!)
  const primaryBucket = stableByTag[primaryCatSlug] || [];
  if (primaryBucket.length > 1) {
    const startIdx = upperBound(primaryBucket, currentVideoId) % primaryBucket.length;
    let addedTopical = 0;
    for (let step = 0; step < primaryBucket.length && addedTopical < 2 && pickedIds.length < 6; step++) {
      if (addId(primaryBucket[(startIdx + step) % primaryBucket.length])) addedTopical++;
    }
  }
  if (pickedIds.length < 6) {
    const tagSlugs = [...new Set(candidateTags.map(t => slugify(t, 40, '')).filter(Boolean))].sort();
    for (const tSlug of tagSlugs) {
      if (pickedIds.length >= 6) break;
      const bucket = stableByTag[tSlug];
      if (!Array.isArray(bucket) || bucket.length < 2) continue;
      const startIdx = upperBound(bucket, currentVideoId) % bucket.length;
      for (let step = 0; step < bucket.length && pickedIds.length < 6; step++) {
        addId(bucket[(startIdx + step) % bucket.length]);
      }
    }
  }
  if (pickedIds.length < 6 && stableFeatured.length > 0) {
    const startIdx = upperBound(stableFeatured, currentVideoId) % stableFeatured.length;
    for (let step = 0; step < stableFeatured.length && pickedIds.length < 6; step++) {
      addId(stableFeatured[(startIdx + step) % stableFeatured.length]);
    }
  }
  return pickedIds.slice(0, 6);
}

function buildVideoTitle(title, tag, durationSec = 0, javCode = null) {
  const brand = ' | LustHub';
  let core = humanizeCopy(cleanSourceTitle(title) || String(title || '').trim());
  const is4k = /\b(4k|2160p|uhd)\b/i.test(core);
  const durMin = durationSec >= 60 ? Math.round(durationSec / 60) : 0;
  const qual = is4k ? '4K' : '1080p';
  const fullSpec = durMin > 0 ? ` (${durMin} min, ${qual}) \u2013 Free` : ` (${qual}) \u2013 Free`;
  const shortSpec = durMin > 0 ? ` (${durMin}m ${qual})` : ` (${qual})`;

  if (javCode) {
    const [prefix, num] = javCode.split('-');
    const spacedRe = new RegExp(`\\b${prefix}\\s+${num}\\b`, 'i');
    if (spacedRe.test(core)) {
      core = core.replace(spacedRe, javCode);
    } else if (!core.toUpperCase().includes(javCode)) {
      core = `${javCode} ${core}`;
    }
  }

  const maxTotal = 60;
  const maxForCoreWithFull = maxTotal - fullSpec.length - brand.length;
  if (core.length <= maxForCoreWithFull) {
    return `${core}${fullSpec}${brand}`;
  }
  const maxForCoreWithShort = maxTotal - shortSpec.length - brand.length;
  if (core.length <= maxForCoreWithShort) {
    return `${core}${shortSpec}${brand}`;
  }
  const maxBare = maxTotal - brand.length;
  if (core.length > maxBare) {
    let truncated = core.slice(0, maxBare).trim();
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > 20) truncated = truncated.slice(0, lastSpace);
    return `${truncated}${brand}`;
  }
  return `${core}${brand}`;
}

function buildStaticWatchHtml(videoId, enrichedData, index, stableCtx, allCompactById, staticHubSlugSet, activePerformerMap, siblingCache) {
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
  const pageTitle = buildVideoTitle(decodedTitle, primaryTag, durationSec, javCode);

  const videoSlug = enrichedData.slug || slugify(decodedTitle, 80, videoId);
  const expectedSlug = `${videoId}-${videoSlug}`;
  const canonicalUrl = normalizeUrl(`${domain}/v/${expectedSlug}`);
  const catSlug = CURATED_SET.has(slugify(primaryTag, 40, '')) ? slugify(primaryTag, 40, 'viral') : 'viral';
  const catName = formatCategoryName(catSlug);

  const is4k = /\b(4k|2160p|uhd)\b/i.test(`${decodedTitle} ${allCandidateTags.join(' ')}`);
  const durMin = durationSec >= 60 ? Math.round(durationSec / 60) : 0;
  const cleanTagList = allCandidateTags.map(t => String(t || '').trim()).filter(t => t && t.length <= 24).slice(0, 3);
  const fallbackDesc = `Watch ${decodedTitle} (${durMin > 0 ? `${durMin} min, ` : ''}${is4k ? '4K' : '1080p'}) free on ${SITE_DOMAIN}.${cleanTagList.length ? ` Tagged ${cleanTagList.join(', ')}.` : ''} Instant playback, zero signup.`;
  let metaDesc = fallbackDesc.length > 158 ? fallbackDesc.slice(0, 155).replace(/\s+\S*$/, '').trim() + '...' : fallbackDesc;

  const rawMd = String(enrichedData.meta_description || '').trim();
  const isBoilerplateMd = /stream the adult video titled|enjoy smooth streaming|clear visual quality/i.test(rawMd);
  if (rawMd && !isBoilerplateMd && rawMd.length >= 100 && rawMd.length <= 165) {
    metaDesc = humanizeCopy(rawMd);
  }

  const thumbUrl = normalizeUrl(enrichedData.thumbnail || `${domain}/assets/icons/og-image.png`);
  const embedUrl = normalizeUrl(`https://www.eporner.com/embed/${videoId}/`);
  const durationBadge = formatDurationBadge(durationSec);
  const humanDur = formatHumanDuration(durationSec);
  const qualityBadge = is4k ? '4K UHD' : '1080p HD';
  const viewCountRaw = Number(enrichedData.views || 0);
  const uploadDateRaw = enrichedData.generated_at || '';
  const publishedDay = uploadDateRaw ? String(uploadDateRaw).slice(0, 10) : '';

  const webPageNode = createWebPageSchema({
    url: canonicalUrl,
    name: pageTitle,
    inLanguage: 'en',
  });
  const videoObject = createVideoObjectSchema({}, {
    canonicalUrl,
    title: decodedTitle,
    description: metaDesc,
    thumbnailUrl: thumbUrl,
    embedUrl,
    keywords: allCandidateTags,
    durationSec,
    uploadDate: uploadDateRaw,
    views: viewCountRaw,
  });
  const breadcrumbList = createBreadcrumbSchema(
    [
      { name: 'Home', url: '/' },
      { name: `${catName} Videos`, url: `/c/${catSlug}` },
      { name: decodedTitle, url: canonicalUrl },
    ],
    canonicalUrl
  );

  // V5 Phase 3: Drop generic watch FAQPage schema (kept strictly on category/home hubs)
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

  // Link active verified performers (/pornstar/{slug}) directly from watch page
  const matchedPerformers = extractPerformersFromVideo(decodedTitle, allCandidateTags)
    .filter(p => activePerformerMap.has(p.slug))
    .slice(0, 3);

  const uniqueTags = [];
  const seenTagSlugs = new Set();
  for (const tag of allCandidateTags) {
    const cleanT = String(tag || '').trim();
    if (!cleanT || cleanT.length > 35 || cleanT.toLowerCase() === decodedTitle.toLowerCase()) continue;
    const tSlug = slugify(cleanT, 40, '');
    if (!tSlug || seenTagSlugs.has(tSlug)) continue;
    seenTagSlugs.add(tSlug);
    uniqueTags.push({ label: cleanT, slug: tSlug, isStaticHub: staticHubSlugSet.has(tSlug) });
    if (uniqueTags.length >= 6) break;
  }
  const performerPillsHtml = matchedPerformers
    .map(p => `<a href="/pornstar/${escapeHtml(p.slug)}" class="lh-dir-pill lh-pill-hi">${escapeHtml(p.name)}</a>`)
    .join('');
  const tagsHtml = (performerPillsHtml || uniqueTags.length > 0)
    ? `<div class="lh-dir-pills lh-w-tags">${performerPillsHtml}${uniqueTags.map(t => t.isStaticHub
        ? `<a href="/c/${escapeHtml(t.slug)}" class="lh-dir-pill">${escapeHtml(t.label)}</a>`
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

  let siblingHubsHtml = siblingCache.get(catSlug);
  if (!siblingHubsHtml) {
    siblingHubsHtml = US_EU_CATEGORIES.filter(s => s !== catSlug).slice(0, 6).map(s => `<a href="/c/${escapeHtml(s)}" class="lh-dir-pill">${escapeHtml(formatCategoryName(s))}</a>`).join('');
    siblingCache.set(catSlug, siblingHubsHtml);
  }

  const relatedGridHtml = relatedCards.map((c, idx) => renderVideoCard(c, idx + 4)).join('');
  const nextCard = relatedCards[0] || null;
  const nextVideoHref = nextCard ? `/v/${nextCard.id}-${nextCard.slug || nextCard.id}` : `/c/${catSlug}`;
  const ogVideoMeta = `<meta property="og:video" content="${escapeHtml(embedUrl)}">`;
  const playCtaLabel = is4k ? 'Play Free in 4K' : 'Play Free in HD';

  const bodyHtml = `
<nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/c/${escapeHtml(catSlug)}">${escapeHtml(catName)}</a><span>/</span><span class="lh-crumb-cur">${escapeHtml(decodedTitle)}</span></nav>
<div class="lh-watch-layout" id="lhWatchLayout">
  <div class="lh-watch-primary">
    <div class="lh-player-shell">
      <div class="lh-player-facade" role="button" tabindex="0" data-lh-player-facade="1" data-video-id="${escapeHtml(videoId)}" data-embed="${escapeHtml(embedUrl)}" data-title="${escapeHtml(decodedTitle)}" data-duration="${escapeHtml(durationBadge)}">
        <img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(decodedTitle)}" fetchpriority="high" width="1280" height="720">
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
          <div class="lh-specs-grid">
            <div class="lh-spec-tile"><span class="lh-spec-label">Category</span><a href="/c/${escapeHtml(catSlug)}" class="lh-spec-value lh-accent-txt">${escapeHtml(catName)}</a></div>
            ${matchedPerformers[0] ? `<div class="lh-spec-tile"><span class="lh-spec-label">Performer</span><a href="/pornstar/${escapeHtml(matchedPerformers[0].slug)}" class="lh-spec-value lh-accent-txt">${escapeHtml(matchedPerformers[0].name)}</a></div>` : ''}
            ${humanDur ? `<div class="lh-spec-tile"><span class="lh-spec-label">Runtime</span><span class="lh-spec-value">${escapeHtml(humanDur)}</span></div>` : ''}
            ${viewCountRaw > 0 ? `<div class="lh-spec-tile"><span class="lh-spec-label">Views</span><span class="lh-spec-value">${viewCountRaw.toLocaleString('en-US')}</span></div>` : ''}
            ${publishedDay ? `<div class="lh-spec-tile"><span class="lh-spec-label">Published</span><span class="lh-spec-value">${escapeHtml(publishedDay)}</span></div>` : ''}
            <div class="lh-spec-tile"><span class="lh-spec-label">Format</span><span class="lh-spec-value">${escapeHtml(qualityBadge)} &bull; 18+</span></div>
          </div>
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
${relatedGridHtml ? `<section class="lh-rel-sec lh-reveal" aria-label="Related HD Videos"><div class="lh-hero-bar lh-rel-bar"><h2 class="lh-rel-h2">Related <span>${escapeHtml(catName)}</span> HD Videos</h2><a href="/c/${escapeHtml(catSlug)}" class="lh-btn">Browse All &rarr;</a></div><div class="lh-grid" id="lhRelatedGrid">${relatedGridHtml}</div></section>` : ''}`;

  const passGate = enrichedData.ix === 1 || (enrichedData.ix !== 0 && isIndexable(enrichedData));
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
  return `/*
  Cache-Control: public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000
  Rating: RTA-5042-1996-1400-1577-RTA
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=(), interest-cohort=()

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

  // Clean & recreate dist/ cleanly
  await rm(DIST, { recursive: true, force: true });
  const dirs = [
    DIST,
    path.join(DIST, 'assets', 'css'),
    path.join(DIST, 'assets', 'js'),
    path.join(DIST, 'assets', 'data'),
    path.join(DIST, 'assets', 'fonts'),
    path.join(DIST, 'c'),
    path.join(DIST, 'pornstar'),
    path.join(DIST, 'v'),
    ...EU_LOCALES.map(lang => path.join(DIST, lang, 'c')),
  ];
  await Promise.all(dirs.map(d => mkdir(d, { recursive: true })));

  // Copy ONLY active public static assets, self-hosted fonts & sitemaps
  await Promise.all([
    cp(path.join(ROOT, 'assets', 'icons'), path.join(DIST, 'assets', 'icons'), { recursive: true }),
    cp(path.join(ROOT, 'assets', 'fonts'), path.join(DIST, 'assets', 'fonts'), { recursive: true }),
    cp(path.join(ROOT, 'sitemaps'), path.join(DIST, 'sitemaps'), { recursive: true }),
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

  // 2. 6 Discovery pages + 2 Zero-Serverless Client Hydration pages (/search, /watch) + suggest.json
  const discoverPages = renderDiscoverPages(index);
  for (const [fname, html] of Object.entries(discoverPages)) {
    tasks.push([path.join(DIST, fname), html]);
  }
  tasks.push([path.join(DIST, 'search.html'), renderSearchPage()]);
  tasks.push([path.join(DIST, 'watch.html'), renderClientWatchPage()]);
  tasks.push([path.join(DIST, 'assets', 'data', 'suggest.json'), buildSuggestJson(index)]);

  // 3. 64 Core Global EN Categories + All Active Compound Hubs (0 regional ID hubs!)
  for (const slug of PRIMARY_GLOBAL_CATEGORIES) {
    tasks.push([
      path.join(DIST, 'c', `${slug}.html`),
      renderStaticCategoryPage({ slug, lang: 'en', localeCfg: null, descriptions, index, allCardsById: allCompactById }),
    ]);
  }
  for (const cDef of activeCompoundDefs) {
    tasks.push([
      path.join(DIST, 'c', `${cDef.slug}.html`),
      renderStaticCategoryPage({ slug: cDef.slug, lang: 'en', localeCfg: null, descriptions, index, allCardsById: allCompactById }),
    ]);
  }

  // 4. 448 Localized EU Category Hubs (7 languages x 64 EU_LOCALIZED_CATEGORIES)
  for (const lang of EU_LOCALES) {
    const localeCfg = euLocales[lang];
    for (const slug of EU_LOCALIZED_CATEGORIES) {
      tasks.push([
        path.join(DIST, lang, 'c', `${slug}.html`),
        renderStaticCategoryPage({ slug, lang, localeCfg, descriptions, index, allCardsById: allCompactById }),
      ]);
    }
  }

  // 4B. Verified Performer Hubs (/pornstar + /pornstar/{slug}, strictly >= 6 indexable videos)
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

  // 5. 100% of Verified Catalog Watch Pages (Deterministic ID-stable ring over indexable pool for PageRank focus + ~85% Vercel dedup!)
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
  let watchBuilt = 0;
  let watchIndexable = 0;
  let watchNoindex = 0;
  for (const vid of orderedIds) {
    const raw = allCompactById.get(vid);
    const expanded = expandRuntimeVideo(raw);
    if (!expanded) continue;
    const { fileName, html, indexable } = buildStaticWatchHtml(vid, expanded, index, stableCtx, allCompactById, staticHubSlugSet, activePerformerMap, siblingCache);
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
    `Built ${tasks.length} V5 static files into dist/ in ${elapsed}s (${(totalBytes / 1024 / 1024).toFixed(2)} MB generated): ` +
    `8 homes, 7 discovery (incl. /4k) + /pornstar + ${activePerformers.length} performer hubs + /search + /watch + suggest.json, ${PRIMARY_GLOBAL_CATEGORIES.length} core EN + ${activeCompoundDefs.length} compound + ${EU_LOCALES.length * EU_LOCALIZED_CATEGORIES.length} EU hubs, ${watchBuilt} watch pages (${watchIndexable} indexable, ${watchNoindex} noindex).`
  );
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exitCode = 1;
});
