/**
 * lib/jav-studio-renderer.js
 * V6 Static Renderer for dedicated JAV Studio Code Hubs (`/jav/{studio}`, e.g., /jav/fc2, /jav/jur, /jav/sone).
 * Replaces dead rel="nofollow" search links with indexable, high-intent Tier-1 JAV studio archives.
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  escapeHtml,
  slugify,
  createWebPageSchema,
  createBreadcrumbSchema,
  createItemListSchema,
  buildGraphSchema,
} from './schema.js';
import { renderPageShell, renderVideoCard, ADSTERRA_SMARTLINK, renderNativeBannerHtml } from './ui-shell.js';

export function renderJavStudioPage({ studio, allStudios = [], index = {}, allCardsById = null }) {
  const slug = studio.slug;
  const prefix = studio.prefix;
  const ids = Array.isArray(studio.ids) ? studio.ids : [];
  const canonicalUrl = `${BASE_URL}/jav/${slug}`;

  const cards = [];
  let durSum = 0;
  let durCnt = 0;

  for (const id of ids) {
    const raw = (allCardsById && allCardsById.get(id)) || index?.cards?.[id];
    if (!raw || !raw.t || !raw.th) continue;
    const du = Number(raw.du || 0);
    if (du > 0) { durSum += du; durCnt++; }
    if (cards.length < 36) {
      cards.push({
        id,
        title: raw.t,
        slug: raw.s || slugify(raw.t, 80, id),
        thumbnail: raw.th,
        duration: du,
        views: Number(raw.vw || 0),
        date: raw.at || '',
        nofollow: false,
      });
    }
  }

  const totalCount = Number(studio.count || ids.length);
  const avgMin = durCnt > 0 ? Math.max(1, Math.round(durSum / durCnt / 60)) : Number(studio.avgMin || 45);

  const candidateTitle = `${prefix} JAV Videos (${totalCount}+ Full HD) | LustHub`;
  const pageTitle = candidateTitle.length <= 60 ? candidateTitle : `${prefix} JAV Videos in HD | LustHub`;
  const pageDesc = `Watch ${totalCount} verified ${prefix} Japanese JAV releases free in 1080p HD on ${SITE_DOMAIN}. Average runtime ${avgMin} min, instant browser playback with zero signup.`;

  const splitAt = Math.min(12, Math.max(4, Math.floor(cards.length / 2)));
  const firstHalf = cards.slice(0, splitAt).map((c, idx) => renderVideoCard(c, idx)).join('');
  const secondHalf = cards.slice(splitAt).map((c, idx) => renderVideoCard(c, idx + splitAt)).join('');

  const siblingStudiosHtml = allStudios
    .filter(s => s.slug !== slug)
    .slice(0, 16)
    .map(s => `<a href="/jav/${escapeHtml(s.slug)}" class="lh-dir-pill" style="font-family:var(--font-mono);">${escapeHtml(s.prefix)}<span class="lh-pill-cnt">${s.count}</span></a>`)
    .join('');

  const lcpThumb = cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`;
  const graphNodes = [
    createWebPageSchema({
      type: 'CollectionPage',
      url: canonicalUrl,
      name: `${prefix} JAV Studio Releases`,
      description: pageDesc,
      inLanguage: 'en',
      image: lcpThumb,
    }),
    createBreadcrumbSchema(
      [
        { name: 'Home', url: '/' },
        { name: 'JAV Index', url: '/jav' },
        { name: `${prefix} Studio`, url: `/jav/${slug}` },
      ],
      canonicalUrl
    ),
    createItemListSchema(
      `${prefix} JAV Videos`,
      pageDesc,
      cards.slice(0, 24).map(c => ({ title: c.title, url: `/v/${c.id}-${c.slug}`, image: c.thumbnail }))
    ),
  ];

  const bodyHtml = `
    <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/jav">JAV Index</a><span>/</span><span class="lh-crumb-cur">${escapeHtml(prefix)}</span></nav>
    <section class="lh-hero-bar">
      <div>
        <h1 class="lh-page-title"><span>${escapeHtml(prefix)}</span> JAV Studio Releases in Full HD</h1>
        <p class="lh-page-subtitle">${escapeHtml(pageDesc)}</p>
      </div>
      <div class="lh-stats-row">
        <span class="lh-stat-chip">${totalCount} Verified Codes</span>
        <span class="lh-stat-chip">Avg ${avgMin} min</span>
        <span class="lh-stat-chip">1080p HD</span>
      </div>
    </section>
    <nav class="lh-rail-scroll" aria-label="JAV Navigation">
      <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">4K VIP</a>
      <a href="/jav" class="lh-cat-pill">All JAV Codes</a>
      <a href="/c/english-sub-jav" class="lh-cat-pill">English Sub JAV</a>
      <a href="/c/uncensored-jav" class="lh-cat-pill">Uncensored JAV</a>
      <a href="/c/japanese" class="lh-cat-pill">Japanese HD</a>
      <a href="/pornstar" class="lh-cat-pill">Pornstars</a>
    </nav>
    <section aria-label="${escapeHtml(prefix)} JAV Video Grid">
      <div class="lh-grid">${firstHalf}${renderNativeBannerHtml('lh-ingrid-ad')}${secondHalf}</div>
    </section>
    <section class="lh-section-card lh-reveal">
      <h2>About the ${escapeHtml(prefix)} JAV Code Archive</h2>
      <p>This studio archive indexes ${totalCount} working ${escapeHtml(prefix)} Japanese adult releases with an average runtime of ${avgMin} minutes. Every title preserves its exact studio code format for direct search discovery and plays free in mobile and desktop browsers with no account needed.</p>
      ${siblingStudiosHtml ? `<div class="lh-sub-wrap"><span class="lh-sub-lbl">More JAV Studio Prefixes</span><div class="lh-dir-pills">${siblingStudiosHtml}</div></div>` : ''}
      <div class="lh-sub-wrap"><span class="lh-sub-lbl">Related Japanese Hubs</span><div class="lh-dir-pills"><a href="/c/english-sub-jav" class="lh-dir-pill">English Sub JAV</a><a href="/c/uncensored-jav" class="lh-dir-pill">Uncensored JAV</a><a href="/c/japanese-milf" class="lh-dir-pill">Japanese MILF</a><a href="/c/japanese-creampie" class="lh-dir-pill">Japanese Creampie</a><a href="/c/japanese-big-tits" class="lh-dir-pill">Japanese Big Tits</a><a href="/c/asian" class="lh-dir-pill">Asian HD</a></div></div>
    </section>`;

  return renderPageShell({
    lang: 'en',
    title: pageTitle,
    description: pageDesc,
    canonicalUrl,
    ogImage: lcpThumb,
    preloadImageUrl: lcpThumb,
    schemas: [buildGraphSchema(graphNodes)],
    activeNav: 'jav',
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml,
  });
}
