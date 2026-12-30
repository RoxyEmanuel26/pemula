/**
 * lib/jav-studio-renderer.js
 * V6 Static Renderer for dedicated JAV Studio Code Hubs (`/jav/{studio}`, e.g., /jav/fc2, /jav/jur, /jav/sone).
 * Replaces dead rel="nofollow" search links with indexable, high-intent Tier-1 JAV studio archives.
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  escapeHtml,
  formatCompactViews,
  getJavStudioDisplayName,
  pickVariedAnchor,
  renderMetricsTableHtml,
  slugify,
  createWebPageSchema,
  createBreadcrumbSchema,
  createItemListSchema,
  buildGraphSchema,
} from './schema.js';
import { renderPageShell, renderVideoCard, renderAccordionFaqsHtml, ADSTERRA_SMARTLINK, renderNativeBannerHtml } from './ui-shell.js';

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
  const maxMin = Number(studio.maxMin || avgMin);
  const longCnt = Number(studio.longCnt || 0);
  const totalViews = Number(studio.views || 0);
  const newestDate = String(studio.newest || '').slice(0, 10);
  const studioDisplayName = getJavStudioDisplayName(prefix);

  const candidateTitle = `${prefix} JAV Videos (${totalCount}+ Full HD) | LustHub`;
  const pageTitle = candidateTitle.length <= 60 ? candidateTitle : `${prefix} JAV Videos in HD | LustHub`;
  const rawDesc = `Watch ${totalCount} verified ${studioDisplayName} Japanese JAV releases free in 1080p HD on ${SITE_DOMAIN}. Avg ${avgMin} min, instant playback, no signup.`;
  const pageDesc = rawDesc.length <= 158 ? rawDesc : rawDesc.slice(0, 155).replace(/\s+\S*$/, '').trim() + '...';

  const splitAt = Math.min(12, Math.max(4, Math.floor(cards.length / 2)));
  const firstHalf = cards.slice(0, splitAt).map((c, idx) => renderVideoCard(c, idx)).join('');
  const secondHalf = cards.slice(splitAt).map((c, idx) => renderVideoCard(c, idx + splitAt)).join('');

  const siblingStudiosHtml = allStudios
    .filter(s => s.slug !== slug)
    .map(s => `<a href="/jav/${escapeHtml(s.slug)}" class="lh-dir-pill" style="font-family:var(--font-mono);">${escapeHtml(s.prefix)}<span class="lh-pill-cnt">${s.count}</span></a>`)
    .join('');

  const lcpThumb = cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`;
  const studioOrgNode = {
    '@type': 'Organization',
    '@id': `${canonicalUrl}#studio`,
    'name': studioDisplayName,
    'url': canonicalUrl,
  };
  const graphNodes = [
    {
      ...createWebPageSchema({
        type: 'CollectionPage',
        url: canonicalUrl,
        name: `${studioDisplayName} JAV Releases`,
        description: pageDesc,
        inLanguage: 'en',
        image: lcpThumb,
      }),
      about: { '@id': `${canonicalUrl}#studio` },
    },
    studioOrgNode,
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

  const javTableRows = [
    ['Studio Label & Prefix', studioDisplayName],
    ['Verified Code Releases', `${totalCount.toLocaleString('en-US')} active clips`],
    ['Average / Max Runtime', maxMin > avgMin ? `${avgMin} min / ${maxMin} min` : `${avgMin} min`],
  ];
  if (longCnt > 0) javTableRows.push(['Full-Length 20m+ Releases', `${longCnt.toLocaleString('en-US')}`]);
  if (totalViews >= 1000) javTableRows.push(['Cumulative Verified Views', `${formatCompactViews(totalViews)}+`]);
  if (newestDate) javTableRows.push(['Latest Release Indexed', newestDate]);
  const javMetricsTable = renderMetricsTableHtml(`${prefix} JAV Studio Code Archive Metrics`, ['Studio Metric', 'Verified Value'], javTableRows);

  const javQnaHtml = `<h2 class="lh-qna-h2">Common Questions About ${escapeHtml(prefix)} JAV Studio Releases?</h2>${renderAccordionFaqsHtml([
    {
      question: `How are ${prefix} Japanese JAV codes organized on ${SITE_DOMAIN}?`,
      answer: `Every ${studioDisplayName} video retains its official ${prefix} release code in the URL, page title, and structured metadata (${totalCount} working scenes, average ${avgMin} min) so you can locate exact titles instantly.`,
    },
    {
      question: `Can I watch full-length ${prefix} releases in 1080p without an account?`,
      answer: `Yes. All ${prefix} streams launch directly in mobile and desktop browsers with zero registration, subscription, or download.`,
    },
  ])}`;

  const relJavHubs = [
    ['english-sub-jav', 'English Sub JAV'],
    ['uncensored-jav', 'Uncensored JAV'],
    ['reducing-mosaic-jav', 'Reducing Mosaic JAV'],
    ['japanese-milf', 'Japanese MILF'],
    ['japanese-creampie', 'Japanese Creampie'],
    ['japanese-big-tits', 'Japanese Big Tits'],
    ['japanese-blowjob', 'Japanese Blowjob'],
    ['japanese-wife', 'Japanese Wife'],
  ].map(([s, n]) => `<a href="/c/${s}" class="lh-dir-pill">${escapeHtml(pickVariedAnchor(n, s, `jav:${slug}`, 'en'))}</a>`).join('');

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
      <h2>${escapeHtml(studioDisplayName)} JAV Code Archive &amp; Metrics</h2>
      <p>This studio archive indexes ${totalCount} working ${escapeHtml(studioDisplayName)} Japanese adult releases with an average runtime of ${avgMin} minutes. Every title preserves its exact studio code format for direct search discovery and plays free in mobile and desktop browsers with no account needed.</p>
      ${javMetricsTable}
      ${siblingStudiosHtml ? `<div class="lh-sub-wrap"><span class="lh-sub-lbl">More JAV Studio Prefixes</span><div class="lh-dir-pills">${siblingStudiosHtml}</div></div>` : ''}
      <div class="lh-sub-wrap"><span class="lh-sub-lbl">Related Japanese Hubs</span><div class="lh-dir-pills">${relJavHubs}</div></div>
      ${javQnaHtml}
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
