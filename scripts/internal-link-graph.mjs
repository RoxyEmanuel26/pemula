#!/usr/bin/env node
/**
 * scripts/internal-link-graph.mjs
 * High-speed O(N) internal link graph & click-depth analyzer over static `dist/`.
 * Measures body-only contextual inbound links (excluding <header>/<footer>),
 * click-depth distribution from `/`, underlinked money hubs (< 10), and anchor diversity.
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

const compoundSlugs = new Set((JSON.parse(fs.readFileSync('data/compound-hubs.json', 'utf8')).hubs || []).map(x => '/c/' + x.slug));

function classifyRoute(r) {
  if (r === '/') return 'home';
  if (compoundSlugs.has(r)) return 'compound';
  if (r.startsWith('/v/')) return 'watch';
  if (/^\/(de|fr|es|it|nl|pt|pl)$/.test(r)) return 'eu_home';
  if (/^\/(de|fr|es|it|nl|pt|pl)\/c\//.test(r)) return 'eu_cat';
  if (r.startsWith('/pornstar/')) return 'performer';
  if (r === '/pornstar') return 'performer_index';
  if (r.startsWith('/jav/page/')) return 'paginated';
  if (r.startsWith('/jav/')) return 'jav_studio';
  if (r === '/jav') return 'jav_index';
  if (/\/page\/\d+$/.test(r)) return 'paginated';
  if (r.startsWith('/c/')) return 'category';
  if (['/4k', '/trending', '/top-rated', '/longest', '/categories'].includes(r)) return 'discover';
  return 'utility';
}

const htmlFiles = walk(DIST);
const meta = new Map();
const allEdges = new Map();
const bodyInbound = new Map();
const anchorCounts = new Map();

async function parseFile(f) {
  const route = fileToRoute(f);
  const html = await fs.promises.readFile(f, 'utf8');
  const robots = (html.match(/<meta\s+name="robots"\s+content="([^"]+)"/i) || [])[1] || '';
  const indexable = !robots.toLowerCase().includes('noindex');
  meta.set(route, { route, type: classifyRoute(route), indexable });

  const edges = new Set();
  for (const m of html.matchAll(/\bhref="([^"]+)"/gi)) {
    let href = m[1].trim();
    if (href.startsWith(SITE)) href = href.slice(SITE.length) || '/';
    if (!href.startsWith('/') || href.startsWith('//') || href.startsWith('/assets/') || href.startsWith('/api/')) continue;
    href = href.split('#')[0].split('?')[0];
    if (href.length > 1) href = href.replace(/\/+$/, '');
    edges.add(href);
  }
  allEdges.set(route, edges);

  if (!indexable) return;
  const mStart = html.indexOf('<main');
  const mEnd = mStart >= 0 ? html.indexOf('</main>', mStart) : -1;
  const mainHtml = (mStart >= 0 && mEnd > mStart) ? html.slice(mStart, mEnd + 7) : '';
  if (!mainHtml) return;

  let pos = 0;
  while (true) {
    const aIdx = mainHtml.indexOf('<a ', pos);
    if (aIdx === -1) break;
    const aClose = mainHtml.indexOf('</a>', aIdx);
    if (aClose === -1) break;
    pos = aClose + 4;
    const tagEnd = mainHtml.indexOf('>', aIdx);
    if (tagEnd === -1 || tagEnd > aClose) continue;
    const hm = mainHtml.slice(aIdx, tagEnd).match(/href="([^"]+)"/i);
    if (!hm) continue;
    let href = hm[1].trim();
    if (href.startsWith(SITE)) href = href.slice(SITE.length) || '/';
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    href = href.split('#')[0].split('?')[0];
    if (href.length > 1) href = href.replace(/\/+$/, '');
    if (href === route) continue;
    if (!bodyInbound.has(href)) bodyInbound.set(href, new Set());
    bodyInbound.get(href).add(route);

    if (!href.startsWith('/v/')) {
      const text = mainHtml.slice(tagEnd + 1, aClose).replace(/<span[^>]*class="lh-pill-cnt"[^>]*>.*?<\/span>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (text) {
        if (!anchorCounts.has(href)) anchorCounts.set(href, new Map());
        const am = anchorCounts.get(href);
        am.set(text, (am.get(text) || 0) + 1);
      }
    }
  }
}

let cursor = 0;
await Promise.all(Array.from({ length: 64 }, async () => {
  while (cursor < htmlFiles.length) await parseFile(htmlFiles[cursor++]);
}));

const depth = new Map([['/', 0]]);
const q = ['/'];
for (let i = 0; i < q.length; i++) {
  const cur = q[i];
  const d = depth.get(cur);
  for (const nxt of (allEdges.get(cur) || [])) {
    if (!depth.has(nxt) && meta.has(nxt)) {
      depth.set(nxt, d + 1);
      q.push(nxt);
    }
  }
}

const depthHist = {};
let indexableCount = 0;
let depthLe3 = 0;
let orphans = 0;
const underlinked = { category: [], compound: [], performer: [], jav_studio: [], eu_cat: [] };
const lowDiversity = [];

for (const [r, m] of meta) {
  if (!m.indexable) continue;
  indexableCount++;
  const d = depth.has(r) ? depth.get(r) : -1;
  depthHist[d] = (depthHist[d] || 0) + 1;
  if (d >= 0 && d <= 3) depthLe3++;
  if (d === -1) orphans++;

  const cnt = bodyInbound.get(r)?.size || 0;
  if (underlinked[m.type] && cnt < 10) underlinked[m.type].push({ r, cnt });

  if (['category', 'compound', 'eu_cat'].includes(m.type)) {
    const am = anchorCounts.get(r);
    const total = am ? [...am.values()].reduce((s, v) => s + v, 0) : 0;
    const distinct = am ? am.size : 0;
    if (total >= 20 && distinct < 4) lowDiversity.push({ r, type: m.type, total, distinct });
  }
}

for (const k of Object.keys(underlinked)) underlinked[k].sort((a, b) => a.cnt - b.cnt);

const summary = {
  totalHtmlFiles: htmlFiles.length,
  indexableCount,
  orphans,
  depthHist,
  depthLe3Pct: +((depthLe3 / Math.max(1, indexableCount)) * 100).toFixed(1),
  underlinkedCounts: Object.fromEntries(Object.entries(underlinked).map(([k, v]) => [k, v.length])),
  underlinkedSamples: Object.fromEntries(Object.entries(underlinked).map(([k, v]) => [k, v.slice(0, 5)])),
  lowAnchorDiversityHubs: lowDiversity.length,
  lowAnchorDiversitySamples: lowDiversity.slice(0, 8),
};

console.log(JSON.stringify(summary, null, 2));
if (orphans > 0) process.exitCode = 1;
