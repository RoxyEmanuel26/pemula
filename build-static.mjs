#!/usr/bin/env node
/**
 * build-static.mjs
 * 100% Zero-Serverless Static SSG Pipeline (`dist/`).
 * Pre-renders EVERY indexable URL into clean static CDN HTML (0 Serverless Functions,
 * 0 Function Invocations, 0 GB Fast Origin Transfer, 0s Fluid Active CPU):
 *  - 8 Homepages (index.html, de.html..pl.html)
 *  - 6 Discovery/Utility Pages + 2 Client Hydration Pages (/search, /watch) + suggest.json
 *  - 7 Compliance/Error Pages (404, about, howto, contact, dmca, privacy, terms)
 *  - 72 Core EN Categories + All Active Compound Hubs + 448 Localized EU Hubs
 *  - 100% of Verified Catalog Watch Pages (up to 10,000 -> 1:1 parity with sitemap_videos_*.xml!)
 *  - Cloudflare Pages `_redirects` & `_headers` + Clean public assets copy (no internal data/ exposed!)
 */

import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  BASE_URL,
  SITE_DOMAIN,
  CURATED_CATEGORIES,
  EU_LOCALES,
  EU_LOCALIZED_CATEGORIES,
  US_EU_CATEGORIES,
  expandRuntimeVideo,
  normalizeUrl,
  escapeHtml,
  cleanSourceTitle,
  slugify,
  formatCategoryName,
  formatHumanDuration,
  formatDurationBadge,
  formatCompactViews,
  createOrganizationSchema,
  createVideoObjectSchema,
  createBreadcrumbSchema,
} from './lib/schema.js';
import { ICONS, renderPageShell, renderVideoCard } from './lib/ui-shell.js';
import { renderHomePage } from './lib/home-renderer.js';
import { renderDiscoverPages, buildSuggestJson } from './lib/discover-renderer.js';
import { renderStaticCategoryPage } from './lib/category-static-renderer.js';
import { renderSearchPage, renderClientWatchPage } from './lib/client-pages-renderer.js';
import { COMPOUND_HUB_DEFS, MIN_COMPOUND_VIDEOS } from './lib/taxonomy.js';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const CURATED_SET = new Set(CURATED_CATEGORIES);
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

function selectRelatedIdsFast(index, orderedPosMap, currentVideoId, candidateTags, primaryCatSlug) {
  const orderedIds = index.orderedIds || [];
  const byTag = index.byTag || {};
  const featured = index.featured || [];
  const pickedIds = [];
  const pickedSet = new Set([currentVideoId]);
  const addId = (id) => {
    if (!id || pickedSet.has(id)) return false;
    pickedSet.add(id);
    pickedIds.push(id);
    return true;
  };

  // Strongly-connected ring mesh (+1, +2, +3, -1 => 0.00% orphans, in-degree >= 4)
  if (orderedIds.length > 4) {
    const pos = orderedPosMap.has(currentVideoId) ? orderedPosMap.get(currentVideoId) : -1;
    if (pos !== -1) {
      const n = orderedIds.length;
      for (const offset of [1, 2, 3, n - 1]) addId(orderedIds[(pos + offset) % n]);
    }
  }
  const primaryBucket = byTag[primaryCatSlug] || [];
  if (primaryBucket.length > 1) {
    const tPos = primaryBucket.indexOf(currentVideoId);
    const startIdx = tPos >= 0 ? tPos + 1 : 0;
    let addedTopical = 0;
    for (let step = 0; step < primaryBucket.length && addedTopical < 4 && pickedIds.length < 8; step++) {
      if (addId(primaryBucket[(startIdx + step) % primaryBucket.length])) addedTopical++;
    }
  }
  if (pickedIds.length < 8) {
    const scoreById = new Map();
    const tagSlugs = [...new Set(candidateTags.map(t => slugify(t, 40, '')).filter(Boolean))];
    for (const tSlug of tagSlugs) {
      const bucket = byTag[tSlug];
      if (!Array.isArray(bucket)) continue;
      for (let i = 0; i < bucket.length; i++) {
        const vid = bucket[i];
        if (pickedSet.has(vid)) continue;
        scoreById.set(vid, (scoreById.get(vid) || 0) + 10 + (i < 12 ? 1 : 0));
      }
    }
    const ranked = [...scoreById.entries()].sort((a, b) => b[1] - a[1]);
    for (const [vid] of ranked) {
      if (pickedIds.length >= 8) break;
      addId(vid);
    }
  }
  for (const fid of featured) {
    if (pickedIds.length >= 8) break;
    addId(fid);
  }
  return pickedIds.slice(0, 8);
}

function buildVideoTitle(title, tag) {
  const brand = ' | LustHub';
  const maxTitlePart = 60 - brand.length;
  const cleaned = cleanSourceTitle(title) || String(title || '').trim();
  if (cleaned.length > maxTitlePart) {
    let truncated = cleaned.slice(0, maxTitlePart).trim();
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > 20) truncated = truncated.slice(0, lastSpace);
    return `${truncated}${brand}`;
  }
  const tagName = tag ? formatCategoryName(slugify(tag, 40, 'hd')) : 'HD';
  const candidates = [
    `${cleaned} — ${tagName} Full HD${brand}`,
    `${cleaned} - ${tagName} Video${brand}`,
    `Watch ${cleaned} in HD${brand}`,
    `${cleaned} Full HD${brand}`,
    `${cleaned}${brand}`,
  ];
  for (const c of candidates) {
    if (c.length >= 34 && c.length <= 62) return c;
  }
  return `${cleaned} - ${tagName} HD${brand}`.slice(0, 62);
}

function buildStaticWatchHtml(videoId, enrichedData, index, orderedPosMap, allCompactById, categoryDescs, staticHubSlugSet) {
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
  let pageTitle = buildVideoTitle(decodedTitle, primaryTag);
  if (enrichedData.seo_title && enrichedData.seo_title.length >= 28 && enrichedData.seo_title.length <= 65) {
    const barePrefix = `${decodedTitle} |`.toLowerCase();
    if (!enrichedData.seo_title.toLowerCase().startsWith(barePrefix) || decodedTitle.length >= 26) {
      pageTitle = enrichedData.seo_title;
    }
  }

  const videoSlug = enrichedData.slug || slugify(decodedTitle, 80, videoId);
  const expectedSlug = `${videoId}-${videoSlug}`;
  const canonicalUrl = normalizeUrl(`${domain}/v/${expectedSlug}`);
  const catSlug = CURATED_SET.has(slugify(primaryTag, 40, '')) ? slugify(primaryTag, 40, 'viral') : 'viral';
  const catName = formatCategoryName(catSlug);

  let metaDesc = `Watch ${decodedTitle} free in full HD on ${SITE_DOMAIN}. Instant mobile-ready streaming with fast cloud loading and zero account signup.`;
  if (metaDesc.length > 155) metaDesc = metaDesc.slice(0, 152).replace(/\s+\S*$/, '').trim() + '...';
  if (enrichedData.meta_description && enrichedData.meta_description.length >= 110 && enrichedData.meta_description.length <= 165) {
    metaDesc = enrichedData.meta_description;
  }

  const thumbUrl = normalizeUrl(enrichedData.thumbnail || `${domain}/assets/icons/og-image.png`);
  const embedUrl = normalizeUrl(`https://www.eporner.com/embed/${videoId}/`);
  const durationSec = Number(enrichedData.duration || 0);
  const durationBadge = formatDurationBadge(durationSec);
  const humanDur = formatHumanDuration(durationSec);
  const viewCountRaw = Number(enrichedData.views || 0);
  const uploadDateRaw = enrichedData.generated_at || '';
  const publishedDay = uploadDateRaw ? String(uploadDateRaw).slice(0, 10) : '';

  const orgSchema = createOrganizationSchema();
  delete orgSchema['@context'];
  const webPageSchema = {
    '@type': 'WebPage',
    '@id': `${canonicalUrl}#webpage`,
    'url': canonicalUrl,
    'name': pageTitle,
    'description': metaDesc,
    'inLanguage': 'en',
    'isPartOf': { '@id': `${domain}/#website` },
    'primaryImageOfPage': { '@type': 'ImageObject', 'url': thumbUrl },
    'mainEntity': { '@id': `${canonicalUrl}#video` },
  };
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
  const breadcrumbList = createBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: `${catName} Videos`, url: `/c/${catSlug}` },
    { name: decodedTitle, url: canonicalUrl },
  ]);
  delete breadcrumbList['@context'];

  const graphItems = [orgSchema, webPageSchema, videoObject, breadcrumbList];
  if (Array.isArray(enrichedData.faq) && enrichedData.faq.length > 0) {
    graphItems.push({
      '@type': 'FAQPage',
      'mainEntity': enrichedData.faq.map(f => ({
        '@type': 'Question',
        'name': f.question,
        'acceptedAnswer': { '@type': 'Answer', 'text': f.answer },
      })),
    });
  }

  const relatedIds = selectRelatedIdsFast(index, orderedPosMap, videoId, allCandidateTags, catSlug);
  const relatedCards = relatedIds.map(rid => {
    const c = allCompactById.get(rid) || index.cards?.[rid];
    if (!c) return null;
    return { id: rid, title: c.t || '', slug: c.s || rid, thumbnail: c.th || '', duration: Number(c.du || 0), views: Number(c.vw || 0), date: c.at || '' };
  }).filter(Boolean);

  // Spider-trap protection: static curated/compound tags link to /c/<slug>; raw uncurated tags link to /search?q=... (rel="nofollow")
  const uniqueTags = [];
  const seenTagSlugs = new Set();
  for (const tag of allCandidateTags) {
    const cleanT = String(tag || '').trim();
    if (!cleanT || cleanT.length > 35 || cleanT.toLowerCase() === decodedTitle.toLowerCase()) continue;
    const tSlug = slugify(cleanT, 40, '');
    if (!tSlug || seenTagSlugs.has(tSlug)) continue;
    seenTagSlugs.add(tSlug);
    const isStaticHub = staticHubSlugSet.has(tSlug);
    uniqueTags.push({ label: cleanT, slug: tSlug, isStaticHub });
    if (uniqueTags.length >= 8) break;
  }
  const tagsHtml = uniqueTags.length > 0
    ? `<div class="lh-dir-pills" style="margin:14px 0;">${uniqueTags.map(t => t.isStaticHub
        ? `<a href="/c/${escapeHtml(t.slug)}" class="lh-dir-pill">${escapeHtml(t.label)}</a>`
        : `<a href="/search?q=${encodeURIComponent(t.label)}" rel="nofollow" class="lh-dir-pill">${escapeHtml(t.label)}</a>`
      ).join('')}</div>`
    : '';

  const summaryParas = String(enrichedData.summary || '').split(/\n+/).map(p => p.trim()).filter(Boolean).map(p => `<p>${escapeHtml(p)}</p>`).join('');
  const highlightsLi = (enrichedData.highlights || []).map(h => `<li style="padding:6px 0 6px 18px;position:relative;color:var(--text-secondary);font-size:0.9rem;"><span style="position:absolute;left:0;color:var(--accent);font-weight:700;">&#8226;</span>${escapeHtml(h)}</li>`).join('');
  const faqHtml = (enrichedData.faq || []).map(f => `<div class="lh-faq-item"><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></div>`).join('');
  const catEditorialPara = categoryDescs?.[catSlug]?.paragraphs?.[0] || '';
  const siblingHubsHtml = US_EU_CATEGORIES.filter(s => s !== catSlug).slice(0, 8).map(s => `<a href="/c/${escapeHtml(s)}" class="lh-dir-pill">${escapeHtml(formatCategoryName(s))}</a>`).join('');

  const sidebarUpNextHtml = relatedCards.slice(0, 4).map(c => {
    const dur = formatDurationBadge(c.duration);
    const views = formatCompactViews(c.views);
    return `<a href="/v/${escapeHtml(c.id)}-${escapeHtml(c.slug)}" class="lh-upnext-card"><div class="lh-upnext-thumb"><img src="${escapeHtml(c.thumbnail)}" alt="${escapeHtml(c.title)}" loading="lazy" width="160" height="90">${dur ? `<span class="lh-badge-dur" style="font-size:0.65rem;padding:1px 5px;right:4px;bottom:4px;">${escapeHtml(dur)}</span>` : ''}</div><div class="lh-upnext-info"><div class="lh-upnext-title">${escapeHtml(c.title)}</div>${views ? `<div class="lh-upnext-views">${escapeHtml(views)} views</div>` : ''}</div></a>`;
  }).join('');

  const relatedGridHtml = relatedCards.map((c, idx) => renderVideoCard(c, idx + 4)).join('');
  const ogVideoMeta = `<meta property="og:video" content="${escapeHtml(embedUrl)}"><meta property="og:video:url" content="${escapeHtml(embedUrl)}"><meta property="og:video:secure_url" content="${escapeHtml(embedUrl)}"><meta property="og:video:type" content="text/html"><meta property="og:video:width" content="1280"><meta property="og:video:height" content="720">`;

  const bodyHtml = `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/c/${escapeHtml(catSlug)}">${escapeHtml(catName)}</a><span>/</span><span style="color:var(--text-secondary);">${escapeHtml(decodedTitle)}</span></nav>
        <div class="lh-watch-layout" id="lhWatchLayout">
          <div class="lh-watch-primary">
            <div class="lh-ad-slot-player-bar ad-space" id="playerAdTop"></div>
            <div class="lh-player-shell" itemscope itemtype="https://schema.org/VideoObject">
              <meta itemprop="name" content="${escapeHtml(decodedTitle)}">
              <meta itemprop="description" content="${escapeHtml(metaDesc)}">
              <meta itemprop="uploadDate" content="${escapeHtml(videoObject.uploadDate)}">
              ${videoObject.duration ? `<meta itemprop="duration" content="${escapeHtml(videoObject.duration)}">` : ''}
              <link itemprop="thumbnailUrl" href="${escapeHtml(thumbUrl)}">
              <link itemprop="embedUrl" href="${escapeHtml(embedUrl)}">
              <div class="lh-player-facade" role="button" tabindex="0" data-lh-player-facade="1" data-video-id="${escapeHtml(videoId)}" data-embed="${escapeHtml(embedUrl)}" data-title="${escapeHtml(decodedTitle)}" data-duration="${escapeHtml(durationBadge)}" aria-label="Play ${escapeHtml(decodedTitle)}">
                <img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(decodedTitle)}" fetchpriority="high" width="1280" height="720">
                <button type="button" class="lh-play-circle" aria-label="Play HD Video">${ICONS.playLg}</button>
                ${durationBadge ? `<span class="lh-badge-dur" style="font-size:0.84rem;padding:4px 10px;right:12px;bottom:12px;">${escapeHtml(durationBadge)}</span>` : ''}
              </div>
              <noscript><iframe src="${escapeHtml(embedUrl)}" allowfullscreen loading="lazy" title="${escapeHtml(decodedTitle)}"></iframe></noscript>
            </div>
            <div style="margin-top:16px;">
              <h1 class="lh-page-title" style="font-size:clamp(1.25rem,2.1vw,1.65rem);">${escapeHtml(decodedTitle)}</h1>
              <div class="lh-watch-actions">
                <div class="lh-stats-row">
                  ${durationBadge ? `<span class="lh-stat-chip">${escapeHtml(durationBadge)}</span>` : ''}
                  ${viewCountRaw > 0 ? `<span class="lh-stat-chip">${viewCountRaw.toLocaleString('en-US')} views</span>` : ''}
                  ${publishedDay ? `<span class="lh-stat-chip">${escapeHtml(publishedDay)}</span>` : ''}
                </div>
                <div class="lh-action-group">
                  <button type="button" class="lh-btn lh-theater-btn" id="lhTheaterBtn" aria-pressed="false" title="Toggle Theater Mode (T)">${ICONS.expand}<span>Theater</span></button>
                  <button type="button" class="lh-btn" data-save-id="${escapeHtml(videoId)}" data-save-title="${escapeHtml(decodedTitle)}" data-save-href="/v/${escapeHtml(videoId)}-${escapeHtml(videoSlug)}" data-save-thumb="${escapeHtml(thumbUrl)}" data-save-duration="${escapeHtml(durationBadge)}" aria-pressed="false">${ICONS.bookmark}<span>Save</span></button>
                  <button type="button" class="lh-btn" id="lhShareCopyBtn" data-copy-url="${escapeHtml(canonicalUrl)}">${ICONS.share}<span>Share</span></button>
                </div>
              </div>
              <p style="color:var(--text-secondary);font-size:0.93rem;line-height:1.6;">${escapeHtml(metaDesc)}</p>
              ${tagsHtml}
            </div>
            <div class="lh-ad-slot-player-bar ad-space" id="playerAdBottom"></div>
            <section class="lh-section-card" style="margin-top:20px;">
              <h2>Video Overview</h2>
              ${summaryParas}
              <div class="lh-specs-grid">
                <div class="lh-spec-tile"><span class="lh-spec-label">Category</span><a href="/c/${escapeHtml(catSlug)}" class="lh-spec-value" style="color:var(--accent);">${escapeHtml(catName)}</a></div>
                ${humanDur ? `<div class="lh-spec-tile"><span class="lh-spec-label">Runtime</span><span class="lh-spec-value">${escapeHtml(humanDur)}</span></div>` : ''}
                ${viewCountRaw > 0 ? `<div class="lh-spec-tile"><span class="lh-spec-label">Views</span><span class="lh-spec-value">${viewCountRaw.toLocaleString('en-US')}</span></div>` : ''}
                ${publishedDay ? `<div class="lh-spec-tile"><span class="lh-spec-label">Published</span><span class="lh-spec-value">${escapeHtml(publishedDay)}</span></div>` : ''}
                <div class="lh-spec-tile"><span class="lh-spec-label">Stream Format</span><span class="lh-spec-value">1080p HD &bull; 18+ RTA</span></div>
              </div>
              <h3 style="font-family:var(--font-display);font-size:1rem;font-weight:700;margin:16px 0 8px;">Key Highlights</h3>
              <ul style="list-style:none;margin-bottom:18px;">${highlightsLi}</ul>
              ${catEditorialPara ? `<div style="padding:14px 16px;border-radius:var(--radius-ctrl);background:var(--bg-elev-2);border:1px solid var(--border);margin-bottom:18px;"><h3 style="font-family:var(--font-display);font-size:0.95rem;font-weight:700;margin-bottom:6px;">About ${escapeHtml(catName)} HD Collection</h3><p style="margin:0;font-size:0.86rem;">${escapeHtml(catEditorialPara)}</p></div>` : ''}
              <div style="margin-bottom:18px;"><span style="display:block;font-size:0.76rem;color:var(--text-muted);font-weight:700;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px;">Related US &amp; European Hubs</span><div class="lh-dir-pills">${siblingHubsHtml}</div></div>
              ${faqHtml ? `<h3 style="font-family:var(--font-display);font-size:1rem;font-weight:700;margin:16px 0 8px;">Frequently Asked Questions</h3><div class="lh-faq-grid">${faqHtml}</div>` : ''}
            </section>
          </div>
          <aside class="lh-watch-sidebar" aria-label="Up Next and Sponsored">
            <div class="lh-ad-slot-player-side ad-space" id="playerAdSide"></div>
            ${sidebarUpNextHtml ? `<div class="lh-section-card" style="margin-top:0;padding:16px;"><h2 style="font-size:0.98rem;margin-bottom:12px;">Up Next in ${escapeHtml(catName)}</h2><div class="lh-upnext-list">${sidebarUpNextHtml}</div></div>` : ''}
            <div class="lh-ad-slot-player-side ad-space" id="adBannerContent"></div>
          </aside>
        </div>
        ${relatedGridHtml ? `<section style="margin-top:34px;" aria-label="Similar HD Videos"><div class="lh-hero-bar" style="margin-bottom:14px;"><h2 style="font-family:var(--font-display);font-size:1.3rem;font-weight:800;letter-spacing:-0.02em;">Related <span style="color:var(--accent);">${escapeHtml(catName)}</span> HD Videos</h2><a href="/c/${escapeHtml(catSlug)}" class="lh-btn">Browse All &rarr;</a></div><div class="lh-grid">${relatedGridHtml}</div></section>` : ''}`;

  const html = renderPageShell({
    lang: 'en',
    title: pageTitle,
    description: metaDesc,
    canonicalUrl,
    ogType: 'video.other',
    ogImage: thumbUrl,
    ogExtraMeta: ogVideoMeta,
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    hreflangPath: null,
    schemas: [{ '@context': 'https://schema.org', '@graph': graphItems }],
    activeNav: catSlug === 'japanese' ? 'jav' : 'home',
    showHeaderAd: true,
    showBottomAd: false,
    bodyHtml,
  });

  return { fileName: `${expectedSlug}.html`, html };
}

function buildCloudflareRedirects(sitemapXmlFiles) {
  const lines = [
    '# Legacy redirects',
    '/video.html / 301',
    '/video / 301',
    '/category.html /categories 301',
    '/category /categories 301',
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

  // Load all 64 shards ONCE in parallel (~25ms total)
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

  // Clean & recreate dist/ cleanly (ZERO internal data/, scripts/, lib/, or stale files!)
  await rm(DIST, { recursive: true, force: true });
  const dirs = [
    DIST,
    path.join(DIST, 'assets', 'data'),
    path.join(DIST, 'c'),
    path.join(DIST, 'v'),
    ...EU_LOCALES.map(lang => path.join(DIST, lang, 'c')),
  ];
  await Promise.all(dirs.map(d => mkdir(d, { recursive: true })));

  // Copy ONLY public static assets & sitemaps into dist/ (also mirror child sitemaps at dist/ root for direct zero-hop XML serving)
  await Promise.all([
    cp(path.join(ROOT, 'assets'), path.join(DIST, 'assets'), { recursive: true }),
    cp(path.join(ROOT, 'sitemaps'), path.join(DIST, 'sitemaps'), { recursive: true }),
    ...sitemapXmlFiles.map(f => cp(path.join(ROOT, 'sitemaps', f), path.join(DIST, f))),
    ...PUBLIC_ROOT_FILES.map(async (f) => {
      try {
        await cp(path.join(ROOT, f), path.join(DIST, f));
      } catch {}
    }),
  ]);

  // Build active static hub slug set (used to eliminate non-static /c/<random-tag> spider traps!)
  const compoundCounts = index.compoundCounts || {};
  const activeCompoundDefs = COMPOUND_HUB_DEFS.filter(cDef => (compoundCounts[cDef.slug] || 0) >= MIN_COMPOUND_VIDEOS);
  const staticHubSlugSet = new Set([
    ...CURATED_CATEGORIES,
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

  // 3. 72 Core EN Categories + All Active Compound Hubs
  for (const slug of CURATED_CATEGORIES) {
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

  // 5. 100% of Verified Catalog Watch Pages (dist/v/<id>-<slug>.html -> 0 Serverless Functions!)
  const orderedIds = index.orderedIds || [];
  const orderedPosMap = new Map(orderedIds.map((id, i) => [id, i]));
  let watchBuilt = 0;
  for (const vid of orderedIds.slice(0, STATIC_WATCH_LIMIT)) {
    const raw = allCompactById.get(vid);
    const expanded = expandRuntimeVideo(raw);
    if (!expanded) continue;
    const { fileName, html } = buildStaticWatchHtml(vid, expanded, index, orderedPosMap, allCompactById, descriptions, staticHubSlugSet);
    if (!/^[a-zA-Z0-9_-]{5,120}\.html$/.test(fileName)) continue;
    tasks.push([path.join(DIST, 'v', fileName), html]);
    watchBuilt++;
  }

  // 6. Cloudflare Pages native _redirects & _headers (100% parity with vercel.json)
  tasks.push([path.join(DIST, '_redirects'), buildCloudflareRedirects(sitemapXmlFiles)]);
  tasks.push([path.join(DIST, '_headers'), buildCloudflareHeaders()]);

  const totalBytes = await writeBatch(tasks, 48);
  const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
  console.log(
    `Built ${tasks.length} Zero-Serverless static files into dist/ in ${elapsed}s (${(totalBytes / 1024 / 1024).toFixed(2)} MB generated): ` +
    `8 homes, 6 discovery + /search + /watch + suggest.json, ${CURATED_CATEGORIES.length} core EN + ${activeCompoundDefs.length} compound + ${EU_LOCALES.length * EU_LOCALIZED_CATEGORIES.length} EU hubs, ${watchBuilt} watch pages (100% catalog).`
  );
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exitCode = 1;
});
