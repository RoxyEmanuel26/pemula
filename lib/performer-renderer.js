/**
 * lib/performer-renderer.js
 * V5 Static renderer for `/pornstar/{slug}` performer hubs and `/pornstar` index page.
 * Only performers with >= MIN_PERFORMER_VIDEOS (6) indexable videos are published.
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  US_EU_CATEGORIES,
  escapeHtml,
  formatCategoryName,
  formatCompactViews,
  pickVariedAnchor,
  renderMetricsTableHtml,
  slugify,
  createWebPageSchema,
  createBreadcrumbSchema,
  createItemListSchema,
  buildGraphSchema,
} from './schema.js';
import { renderPageShell, renderVideoCard, renderAccordionFaqsHtml, ADSTERRA_SMARTLINK, renderNativeBannerHtml } from './ui-shell.js';

export function renderPerformerHubPage({ performer, allPerformers = [], index = {}, allCardsById = null }) {
  const slug = performer.slug;
  const name = performer.name;
  const region = performer.region || 'International';
  const ids = Array.isArray(performer.ids) ? performer.ids : [];
  const canonicalUrl = `${BASE_URL}/pornstar/${slug}`;

  const cards = [];
  const catCounts = new Map();
  let durSum = 0;
  let durCnt = 0;
  let uhdCnt = 0;

  for (const id of ids) {
    const raw = (allCardsById && allCardsById.get(id)) || index?.cards?.[id];
    if (!raw || !raw.t || !raw.th) continue;
    const du = Number(raw.du || 0);
    if (du > 0) { durSum += du; durCnt++; }
    if (/\b(4k|2160p|uhd)\b/i.test(raw.t)) uhdCnt++;
    for (const t of (raw.tg || [])) {
      const ts = slugify(t, 40, '');
      if (ts && US_EU_CATEGORIES.includes(ts)) {
        catCounts.set(ts, (catCounts.get(ts) || 0) + 1);
      }
    }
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

  const totalCount = Number(performer.count || ids.length);
  const avgMin = durCnt > 0 ? Math.max(1, Math.round(durSum / durCnt / 60)) : Number(performer.avgMin || 15);
  const maxMin = Number(performer.maxMin || avgMin);
  const longCnt = Number(performer.longCnt || 0);
  const totalViews = Number(performer.views || 0);
  const newestDate = String(performer.newest || '').slice(0, 10);
  const topCats = [...catCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([s]) => s);
  const catList = topCats.length >= 4 ? topCats : US_EU_CATEGORIES.slice(0, 8);
  const relatedCatPills = catList
    .map(s => `<a href="${s === '4k-uhd' ? '/4k' : `/c/${escapeHtml(s)}`}" class="lh-dir-pill">${escapeHtml(pickVariedAnchor(formatCategoryName(s), s, `perf:${slug}`, 'en'))}</a>`)
    .join('');

  const performerCompounds = Array.isArray(performer.compounds) ? performer.compounds : [];
  const compoundPillsHtml = performerCompounds
    .map(([cs, cn, cnt]) => `<a href="/c/${escapeHtml(cs)}" class="lh-dir-pill lh-pill-hi">${escapeHtml(pickVariedAnchor(cn, cs, `perf:${slug}`, 'en'))}<span class="lh-pill-cnt">${cnt}</span></a>`)
    .join('');

  // V9 Deterministic Rotating Performer Ring: gives EVERY performer >= 16 contextual inbound links!
  const curIdx = Math.max(0, allPerformers.findIndex(p => p.slug === slug));
  const rotatedStars = [];
  for (let step = 1; step < allPerformers.length && rotatedStars.length < 16; step++) {
    const p = allPerformers[(curIdx + step) % allPerformers.length];
    if (p && p.slug !== slug) rotatedStars.push(p);
  }
  const siblingStars = rotatedStars
    .map(p => `<a href="/pornstar/${escapeHtml(p.slug)}" class="lh-dir-pill">${escapeHtml(p.name)}<span class="lh-pill-cnt">${p.count}</span></a>`)
    .join('');

  const candidateTitle = `${name} Porn Videos (${totalCount}+ HD & 4K) | LustHub`;
  const midTitle = `${name} Porn Videos (${totalCount}+ HD) | LustHub`;
  const shortTitle = `${name} Porn Videos | LustHub`;
  const pageTitle = candidateTitle.length <= 60 ? candidateTitle : (midTitle.length <= 60 ? midTitle : shortTitle);
  const pageDesc = `Watch ${totalCount} verified ${name} porn videos free in 1080p HD and 4K on ${SITE_DOMAIN}. Average runtime ${avgMin} min, instant browser playback with no signup.`;

  const splitAt = Math.min(12, Math.max(4, Math.floor(cards.length / 2)));
  const firstHalf = cards.slice(0, splitAt).map((c, idx) => renderVideoCard(c, idx)).join('');
  const secondHalf = cards.slice(splitAt).map((c, idx) => renderVideoCard(c, idx + splitAt)).join('');

  const lcpThumb = cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`;
  const personEntity = {
    '@type': 'Person',
    '@id': `${canonicalUrl}#person`,
    'name': name,
    'url': canonicalUrl,
    'image': lcpThumb,
    'description': `${name} (${region}) adult performer archive featuring ${totalCount} verified 1080p HD and 4K releases on ${SITE_DOMAIN}.`,
  };
  if (topCats.length > 0) personEntity.knowsAbout = topCats.slice(0, 5).map(formatCategoryName);
  if (totalViews > 0) {
    personEntity.interactionStatistic = {
      '@type': 'InteractionCounter',
      'interactionType': { '@type': 'WatchAction' },
      'userInteractionCount': totalViews,
    };
  }
  const profileNode = {
    ...createWebPageSchema({
      type: 'ProfilePage',
      url: canonicalUrl,
      name: `${name} Porn Videos – Free HD & 4K`,
      description: pageDesc,
      inLanguage: 'en',
      image: lcpThumb,
    }),
    ...(newestDate ? { dateModified: `${newestDate}T00:00:00Z` } : {}),
    mainEntity: personEntity,
  };

  const perfTableRows = [
    ['Performer & Region', `${name} (${region})`],
    ['Verified Working Clips', `${totalCount.toLocaleString('en-US')} HD scenes`],
    ['Average / Max Runtime', maxMin > avgMin ? `${avgMin} min / ${maxMin} min` : `${avgMin} min`],
  ];
  if (longCnt > 0) perfTableRows.push(['Full-Length 20m+ Scenes', `${longCnt.toLocaleString('en-US')}`]);
  if (uhdCnt > 0) perfTableRows.push(['Native 4K UHD Releases', `${uhdCnt}`]);
  if (totalViews >= 1000) perfTableRows.push(['Cumulative Verified Views', `${formatCompactViews(totalViews)}+`]);
  if (newestDate) perfTableRows.push(['Latest Archive Addition', newestDate]);
  const perfMetricsTable = renderMetricsTableHtml(`${name} Verified Archive Stats`, ['Archive Metric', 'Verified Value'], perfTableRows);

  const perfFaqs = [
    {
      question: `How many verified ${name} videos are available free on ${SITE_DOMAIN}?`,
      answer: `This archive currently lists ${totalCount} working ${name} scenes (${region}) averaging ${avgMin} minutes${maxMin > avgMin ? ` and running up to ${maxMin} minutes` : ''}${totalViews >= 10000 ? `, backed by ${formatCompactViews(totalViews)}+ recorded views` : ''}.`,
    },
    {
      question: `Can I stream ${name} HD and 4K scenes on mobile without signing up?`,
      answer: `Yes. Every ${name} video opens directly in mobile Safari, Android Chrome, and desktop browsers with zero account or app download.`,
    },
  ];
  const perfQnaHtml = `<h2 class="lh-qna-h2">Common Questions About ${escapeHtml(name)} HD Videos?</h2>${renderAccordionFaqsHtml(perfFaqs)}`;
  const graphNodes = [
    profileNode,
    createBreadcrumbSchema(
      [
        { name: 'Home', url: '/' },
        { name: 'Pornstars', url: '/pornstar' },
        { name, url: `/pornstar/${slug}` },
      ],
      canonicalUrl
    ),
    createItemListSchema(
      `${name} Porn Videos`,
      pageDesc,
      cards.slice(0, 24).map(c => ({ title: c.title, url: `/v/${c.id}-${c.slug}`, image: c.thumbnail }))
    ),
  ];

  const bodyHtml = `
    <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/pornstar">Pornstars</a><span>/</span><span class="lh-crumb-cur">${escapeHtml(name)}</span></nav>
    <section class="lh-hero-bar">
      <div>
        <h1 class="lh-page-title"><span>${escapeHtml(name)}</span> Porn Videos – Free HD &amp; 4K</h1>
        <p class="lh-page-subtitle">${escapeHtml(pageDesc)}</p>
      </div>
      <div class="lh-stats-row">
        <span class="lh-stat-chip">${totalCount} Verified Clips</span>
        <span class="lh-stat-chip">Avg ${avgMin} min</span>
        ${uhdCnt > 0 ? `<span class="lh-stat-chip lh-stat-chip-accent">${uhdCnt} in 4K</span>` : ''}
        <span class="lh-stat-chip">${escapeHtml(region)}</span>
      </div>
    </section>
    <nav class="lh-rail-scroll" aria-label="Quick Links">
      <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">4K VIP</a>
      <a href="/pornstar" class="lh-cat-pill">All Pornstars</a>
      <a href="/4k" class="lh-cat-pill">4K UHD</a>
      <a href="/trending" class="lh-cat-pill">Trending</a>
      ${topCats.slice(0, 6).map(s => `<a href="${s === '4k-uhd' ? '/4k' : `/c/${escapeHtml(s)}`}" class="lh-cat-pill">${escapeHtml(formatCategoryName(s))}</a>`).join('')}
    </nav>
    <section aria-label="${escapeHtml(name)} Videos">
      <div class="lh-grid">${firstHalf}${renderNativeBannerHtml('lh-ingrid-ad')}${secondHalf}</div>
    </section>
    <section class="lh-section-card lh-reveal">
      <h2>${escapeHtml(name)} Verified HD Filmography &amp; Runtime Stats</h2>
      <p>This verified archive collects ${totalCount} working ${escapeHtml(name)} scenes (${escapeHtml(region)}) with an average runtime of ${avgMin} minutes. Every clip streams free in 1080p HD or 4K directly in mobile and desktop browsers with zero signup.</p>
      ${perfMetricsTable}
      ${compoundPillsHtml ? `<div class="lh-sub-wrap"><span class="lh-sub-lbl">Top ${escapeHtml(name)} Niches</span><div class="lh-dir-pills">${compoundPillsHtml}</div></div>` : ''}
      <div class="lh-sub-wrap"><span class="lh-sub-lbl">Top Categories Featuring ${escapeHtml(name)}</span><div class="lh-dir-pills">${relatedCatPills}</div></div>
      ${siblingStars ? `<div class="lh-sub-wrap"><span class="lh-sub-lbl">More Verified Performers</span><div class="lh-dir-pills">${siblingStars}</div></div>` : ''}
      ${perfQnaHtml}
    </section>`;

  return renderPageShell({
    lang: 'en',
    title: pageTitle,
    description: pageDesc,
    canonicalUrl,
    ogImage: lcpThumb,
    preloadImageUrl: lcpThumb,
    schemas: [buildGraphSchema(graphNodes)],
    activeNav: 'pornstar',
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml,
  });
}

export function renderPerformerIndexPage({ performers = [] }) {
  const canonicalUrl = `${BASE_URL}/pornstar`;
  const pageTitle = `Top ${performers.length} Pornstars – Free 4K & HD Videos | LustHub`;
  const pageDesc = `Browse ${performers.length} verified US, European, and Japanese JAV performers on ${SITE_DOMAIN}. Every star archive holds verified working 1080p and 4K scenes with zero signup.`;

  const tilesHtml = performers.map((p, idx) => {
    const loadAttr = idx === 0 ? 'fetchpriority="high" decoding="sync"' : (idx < 4 ? 'decoding="async"' : 'loading="lazy" decoding="async"');
    const thumb = p.thumb || '/assets/icons/og-image.png';
    return `<a href="/pornstar/${escapeHtml(p.slug)}" class="lh-cat-tile"><img src="${escapeHtml(thumb)}" alt="${escapeHtml(p.name)} porn videos" ${loadAttr} width="320" height="180"><div class="lh-cat-tile-overlay"><span class="lh-cat-tile-title">${escapeHtml(p.name)}</span><span class="lh-cat-tile-count">${p.count}</span></div></a>`;
  }).join('');

  const topTableRows = performers.slice(0, 12).map(p => [
    { rawHtml: `<a href="/pornstar/${escapeHtml(p.slug)}">${escapeHtml(p.name)}</a>` },
    p.region || 'International',
    `${p.count}`,
    `${p.avgMin || 15} min`,
    p.views >= 1000 ? `${formatCompactViews(p.views)}+` : 'HD',
  ]);
  const indexTableHtml = renderMetricsTableHtml(
    `Top ${Math.min(12, performers.length)} Verified Performer Archives by Catalog Depth`,
    ['Performer', 'Region', 'Verified Clips', 'Avg Runtime', 'Total Views'],
    topTableRows
  );
  const indexQnaHtml = `<h2 class="lh-qna-h2">How Are Verified Pornstar Archives Curated on ${escapeHtml(SITE_DOMAIN)}?</h2>${renderAccordionFaqsHtml([
    {
      question: 'Which performers qualify for a dedicated archive page?',
      answer: `Only verified US, European, and Japanese JAV performers with multiple working, non-duplicate HD or 4K scenes and strong viewer demand appear in this directory (${performers.length} active archives).`,
    },
    {
      question: 'Are all performer archives free to stream without login?',
      answer: `Yes. Every star page streams directly in mobile and desktop browsers with zero registration, paywall, or app install.`,
    },
  ])}`;

  const lcpThumb = performers[0]?.thumb || `${BASE_URL}/assets/icons/og-image.png`;
  const graphNodes = [
    createWebPageSchema({
      type: 'CollectionPage',
      url: canonicalUrl,
      name: 'Verified Pornstar Archives',
      description: pageDesc,
      inLanguage: 'en',
      image: lcpThumb,
    }),
    createBreadcrumbSchema([{ name: 'Home', url: '/' }, { name: 'Pornstars', url: '/pornstar' }], canonicalUrl),
    createItemListSchema(
      'Top Verified Performers',
      pageDesc,
      performers.slice(0, 30).map(p => ({ title: `${p.name} Porn Videos`, url: `/pornstar/${p.slug}`, image: p.thumb || lcpThumb }))
    ),
  ];

  const bodyHtml = `
    <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span class="lh-crumb-cur">Pornstars</span></nav>
    <section class="lh-hero-bar">
      <div>
        <h1 class="lh-page-title">Verified <span>Pornstar</span> Archives</h1>
        <p class="lh-page-subtitle">${escapeHtml(pageDesc)}</p>
      </div>
      <div class="lh-stats-row">
        <span class="lh-stat-chip">${performers.length} Performers</span>
        <span class="lh-stat-chip">US &bull; Europe &bull; JAV</span>
        <span class="lh-stat-chip">No Signup</span>
      </div>
    </section>
    <nav class="lh-rail-scroll" aria-label="Quick Discovery">
      <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">4K VIP</a>
      <a href="/4k" class="lh-cat-pill">4K UHD</a>
      <a href="/trending" class="lh-cat-pill">Trending</a>
      <a href="/categories" class="lh-cat-pill">All Categories</a>
      <a href="/jav" class="lh-cat-pill">JAV Codes</a>
    </nav>
    <section aria-label="Pornstar Directory"><div class="lh-cat-grid">${tilesHtml}</div></section>
    ${renderNativeBannerHtml('lh-native-watch')}
    <section class="lh-section-card lh-reveal">
      <h2>Top Verified US, European &amp; JAV Performers</h2>
      <p>Every performer archive below is continuously checked against deleted upstream links so visitors only land on playable 1080p HD and 4K releases.</p>
      ${indexTableHtml}
      ${indexQnaHtml}
    </section>`;

  return renderPageShell({
    lang: 'en',
    title: pageTitle,
    description: pageDesc,
    canonicalUrl,
    ogImage: lcpThumb,
    preloadImageUrl: lcpThumb,
    schemas: [buildGraphSchema(graphNodes)],
    activeNav: 'pornstar',
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml,
  });
}
