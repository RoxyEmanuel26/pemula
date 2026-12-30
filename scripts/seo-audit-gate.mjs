#!/usr/bin/env node
/**
 * scripts/seo-audit-gate.mjs
 * Comprehensive zero-defect V9 SEO audit gate over all generated static files in `dist/`.
 * Verifies: SERP titles, meta descriptions, zero em-dashes, zero render-blocking CSS,
 * SSR <table> & Q&A <h2> coverage, VideoObject & ProfilePage Schema, clean <header><nav>,
 * pure EU silos, broken internal links, and 100% Adsterra V3.2 compliance.
 */

import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const SITE = 'https://www.lusthub.my.id';

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (ent.name.endsWith('.html')) out.push(p);
  }
  return out;
}

function fileToRoute(f) {
  const rel = path.relative(DIST, f).replace(/\\/g, '/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'/index.html'.length);
  return '/' + rel.replace(/\.html$/, '');
}

const htmlFiles = walk(DIST);
const routeSet = new Set(htmlFiles.map(fileToRoute));
const compoundSlugs = new Set((JSON.parse(fs.readFileSync('data/compound-hubs.json', 'utf8')).hubs || []).map(x => '/c/' + x.slug));

const r = {
  totalFiles: htmlFiles.length,
  indexable: 0,
  noindex: 0,
  titleOver60: [],
  titleUnder35Watch: [],
  dupTitles: 0,
  metaOver160: [],
  metaUnder110: [],
  metaLowercaseStart: [],
  emDashFiles: [],
  renderBlockingCss: [],
  oldAssetVersion: [],
  hubsMissingTable: [],
  hubsMissingQnaH2: [],
  boilerplateFaqSchema: [],
  invalidJsonLd: [],
  videoMissingFreeOrGenre: 0,
  videoWithStudioOrg: 0,
  profileWithDateMod: 0,
  profileTotal: 0,
  navNoindexLinks: [],
  euEnLinkLeaks: [],
  euEnHomeTextLeaks: [],
  brokenLinks: [],
  badAds: [],
  badLcpCount: [],
};

const titleMap = new Map();
const REDIRECT_ALLOWED = new Set(['/c/4k-uhd', '/sitemap.xml', '/feed.xml', '/robots.txt', '/llms.txt']);

function isHubPage1(route) {
  if (/\/page\/\d+$/.test(route)) return false;
  if (route === '/' || /^\/(de|fr|es|it|nl|pt|pl)$/.test(route)) return true;
  if (route.startsWith('/c/') || /^\/(de|fr|es|it|nl|pt|pl)\/c\//.test(route)) return true;
  if (route === '/pornstar' || route.startsWith('/pornstar/')) return true;
  if (route === '/jav' || route.startsWith('/jav/')) return true;
  if (['/4k', '/trending', '/top-rated', '/longest', '/categories'].includes(route)) return true;
  return false;
}

async function auditFile(f) {
  const route = fileToRoute(f);
  const html = await fs.promises.readFile(f, 'utf8');
  const robots = (html.match(/<meta\s+name="robots"\s+content="([^"]+)"/i) || [])[1] || '';
  const indexable = !robots.toLowerCase().includes('noindex');
  if (indexable) r.indexable++; else r.noindex++;

  // Asset version & render-blocking CSS
  if (html.includes('lusthub-v2.css?v=304') || html.includes('app-v2.js?v=304')) {
    if (r.oldAssetVersion.length < 10) r.oldAssetVersion.push(route);
  }
  const headEnd = html.indexOf('</head>');
  const headHtml = headEnd > 0 ? html.slice(0, headEnd) : '';
  const headNoNoscript = headHtml.replace(/<noscript>[\s\S]*?<\/noscript>/gi, '');
  if (/<link\s+rel="stylesheet"\s+href="\/assets\/css\/lusthub-v2\.css/i.test(headNoNoscript)) {
    if (r.renderBlockingCss.length < 10) r.renderBlockingCss.push(route);
  }

  // Adsterra V3.2 intact on content pages (skip 404/about/howto/contact/dmca/privacy/terms/ad-wrapper/search/watch)
  const isContent = route === '/' || route.startsWith('/v/') || route.startsWith('/c/') || route.startsWith('/pornstar') || route.startsWith('/jav') || /^\/(de|fr|es|it|nl|pt|pl)(\/|$)/.test(route) || ['/4k', '/trending', '/top-rated', '/longest', '/categories', '/saved'].includes(route);
  if (isContent) {
    const pop = html.includes('sufae.com/1/c47178ac0d23a0bd87322accefde9fc7');
    const sb = html.includes('carwheelcn.com/14/88d720634f18389c613c9ccab28cea5f');
    const natScript = html.includes('carwheelcn.com/21/cd0dbf842c5869c64f306518743c7bad');
    const natDivs = (html.match(/id="container-cd0dbf842c5869c64f306518743c7bad"/g) || []).length;
    if (!pop || !sb || !natScript || natDivs !== 1) {
      if (r.badAds.length < 10) r.badAds.push({ route, pop, sb, natScript, natDivs });
    }
  }

  // Header nav noindex check (on `/` and `/de`)
  if (route === '/' || route === '/de') {
    const navM = html.match(/<nav\s+class="lh-nav"[^>]*>([\s\S]*?)<\/nav>/i);
    if (navM) {
      for (const m of navM[1].matchAll(/href="([^"]+)"/gi)) {
        if (m[1] === '/saved' || m[1] === '/search' || m[1] === '/watch') {
          r.navNoindexLinks.push({ route, href: m[1] });
        }
        if (route === '/de' && m[1] === '/4k') {
          r.euEnHomeTextLeaks.push({ route, issue: 'header 4k points to EN /4k' });
        }
      }
    }
    if (route === '/de') {
      if (html.includes('Verified Performers') || html.includes('All Pornstars') || html.includes('Play Free in HD')) {
        r.euEnHomeTextLeaks.push({ route, issue: 'english text on /de home' });
      }
    }
  }

  if (!indexable) return;

  // Title & Meta
  const rawTitle = (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
  const title = rawTitle.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<');
  const rawDesc = (html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1] || '';
  const desc = rawDesc.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');

  if (title.length > 60) r.titleOver60.push({ route, len: title.length, title });
  if (route.startsWith('/v/') && title.length < 35) {
    if (r.titleUnder35Watch.length < 25) r.titleUnder35Watch.push({ route, len: title.length, title });
  }
  const tk = title.toLowerCase();
  if (titleMap.has(tk)) r.dupTitles++;
  else titleMap.set(tk, route);

  if (desc.length > 160) r.metaOver160.push({ route, len: desc.length, desc });
  if (desc.length < 110) r.metaUnder110.push({ route, len: desc.length, desc });
  if (desc && /^[a-z]/.test(desc)) r.metaLowercaseStart.push({ route, desc: desc.slice(0, 60) });

  if (html.includes('\u2014')) {
    if (r.emDashFiles.length < 15) r.emDashFiles.push(route);
  }

  // LCP fetchpriority count (must be 1 on hubs & watch pages)
  const highImgs = (html.match(/<img\b[^>]*fetchpriority="high"/gi) || []).length;
  if ((isHubPage1(route) || route.startsWith('/v/')) && highImgs !== 1) {
    if (r.badLcpCount.length < 10) r.badLcpCount.push({ route, highImgs });
  }

  const mStart = html.indexOf('<main');
  const mEnd = mStart >= 0 ? html.indexOf('</main>', mStart) : -1;
  const mainHtml = (mStart >= 0 && mEnd > mStart) ? html.slice(mStart, mEnd + 7) : '';

  if (isHubPage1(route)) {
    if (!/<table\b/i.test(mainHtml)) r.hubsMissingTable.push(route);
    const h2s = [...mainHtml.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
    if (!h2s.some(h => /\?$/.test(h))) r.hubsMissingQnaH2.push(route);
  }

  // EU silo check: 0 English /c/ links inside <main>
  if (/^\/(de|fr|es|it|nl|pt|pl)\/c\//.test(route)) {
    if (/href="\/c\/[a-z0-9-]+/i.test(mainHtml)) {
      if (r.euEnLinkLeaks.length < 10) r.euEnLinkLeaks.push(route);
    }
  }

  // Broken internal link check
  for (const m of html.matchAll(/\bhref="(\/[^"?#]*)"/gi)) {
    let h = m[1];
    if (h.startsWith('/assets/') || h.startsWith('/sitemaps/') || h.startsWith('/api/') || h === '/favicon.ico') continue;
    if (h.length > 1) h = h.replace(/\/+$/, '');
    if (!routeSet.has(h) && !REDIRECT_ALLOWED.has(h)) {
      if (r.brokenLinks.length < 15) r.brokenLinks.push({ from: route, to: h });
    }
  }

  // JSON-LD audit
  const isCatOrCompoundOrEuCat = route.startsWith('/c/') || /^\/(de|fr|es|it|nl|pt|pl)\/c\//.test(route);
  for (const sm of html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)) {
    try {
      const obj = JSON.parse(sm[1]);
      const items = obj['@graph'] ? obj['@graph'] : [obj];
      for (const it of items) {
        if (it['@type'] === 'FAQPage' && isCatOrCompoundOrEuCat) {
          if (r.boilerplateFaqSchema.length < 10) r.boilerplateFaqSchema.push(route);
        }
        if (it['@type'] === 'VideoObject') {
          if (it.isAccessibleForFree !== true || !Array.isArray(it.genre) || it.genre.length === 0) {
            r.videoMissingFreeOrGenre++;
          }
          if (it.productionCompany && it.productionCompany['@type'] === 'Organization') {
            r.videoWithStudioOrg++;
          }
        }
        if (it['@type'] === 'ProfilePage') {
          r.profileTotal++;
          if (it.dateModified) r.profileWithDateMod++;
        }
      }
    } catch (e) {
      if (r.invalidJsonLd.length < 10) r.invalidJsonLd.push({ route, err: e.message });
    }
  }
}

let cursor = 0;
await Promise.all(Array.from({ length: 64 }, async () => {
  while (cursor < htmlFiles.length) await auditFile(htmlFiles[cursor++]);
}));

// Compute total dist/ size
let distBytes = 0;
(function sumDir(d) {
  for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, ent.name);
    if (ent.isDirectory()) sumDir(p);
    else distBytes += fs.statSync(p).size;
  }
})(DIST);

const report = {
  totalFiles: r.totalFiles,
  distSizeMB: +(distBytes / 1024 / 1024).toFixed(2),
  indexable: r.indexable,
  noindex: r.noindex,
  dupTitles: r.dupTitles,
  titleOver60Count: r.titleOver60.length,
  titleOver60Samples: r.titleOver60.slice(0, 5),
  titleUnder35WatchCount: r.titleUnder35Watch.length,
  titleUnder35Samples: r.titleUnder35Watch.slice(0, 8),
  metaOver160Count: r.metaOver160.length,
  metaUnder110Count: r.metaUnder110.length,
  metaLowercaseStartCount: r.metaLowercaseStart.length,
  emDashCount: r.emDashFiles.length,
  emDashSamples: r.emDashFiles.slice(0, 5),
  renderBlockingCssCount: r.renderBlockingCss.length,
  oldAssetVersionCount: r.oldAssetVersion.length,
  hubsMissingTableCount: r.hubsMissingTable.length,
  hubsMissingTableSamples: r.hubsMissingTable.slice(0, 5),
  hubsMissingQnaH2Count: r.hubsMissingQnaH2.length,
  hubsMissingQnaH2Samples: r.hubsMissingQnaH2.slice(0, 5),
  boilerplateFaqSchemaCount: r.boilerplateFaqSchema.length,
  invalidJsonLdCount: r.invalidJsonLd.length,
  videoMissingFreeOrGenre: r.videoMissingFreeOrGenre,
  videoWithStudioOrg: r.videoWithStudioOrg,
  profileWithDateMod: `${r.profileWithDateMod}/${r.profileTotal}`,
  navNoindexLinks: r.navNoindexLinks,
  euEnLinkLeaksCount: r.euEnLinkLeaks.length,
  euEnHomeTextLeaks: r.euEnHomeTextLeaks,
  brokenLinksCount: r.brokenLinks.length,
  brokenLinksSamples: r.brokenLinks.slice(0, 5),
  badAdsCount: r.badAds.length,
  badLcpCount: r.badLcpCount.length,
};

console.log(JSON.stringify(report, null, 2));

const hardFails =
  r.dupTitles +
  r.titleOver60.length +
  r.metaOver160.length +
  r.metaUnder110.length +
  r.metaLowercaseStart.length +
  r.emDashFiles.length +
  r.renderBlockingCss.length +
  r.oldAssetVersion.length +
  r.hubsMissingTable.length +
  r.hubsMissingQnaH2.length +
  r.boilerplateFaqSchema.length +
  r.invalidJsonLd.length +
  r.videoMissingFreeOrGenre +
  r.navNoindexLinks.length +
  r.euEnLinkLeaks.length +
  r.euEnHomeTextLeaks.length +
  r.brokenLinks.length +
  r.badAds.length +
  r.badLcpCount.length;

if (hardFails > 0) {
  console.error(`SEO Audit Gate FAILED with ${hardFails} hard defect(s).`);
  process.exitCode = 1;
} else {
  console.log('SEO Audit Gate PASSED with 0 hard defects!');
}
