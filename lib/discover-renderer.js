/**
 * lib/discover-renderer.js
 * Pure static pre-renderers for /trending, /top-rated, /longest, /jav, /categories, /saved
 * + compact /assets/data/suggest.json builder (0 Vercel Function Invocations!).
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  PRIMARY_GLOBAL_CATEGORIES,
  US_EU_CATEGORIES,
  escapeHtml,
  formatCategoryName,
  slugify,
  createWebPageSchema,
  createBreadcrumbSchema,
  createItemListSchema,
  buildGraphSchema,
} from './schema.js';
import {
  renderPageShell,
  renderVideoCard,
  renderAccordionFaqsHtml,
  ADSTERRA_SMARTLINK,
  renderNativeBannerHtml,
} from './ui-shell.js';
import { COMPOUND_HUB_DEFS, COMPOUND_GROUPS, MIN_COMPOUND_VIDEOS } from './taxonomy.js';

function renderGridWithMidAd(cards) {
  if (!cards.length) {
    return '<div class="lh-empty-box">No verified HD videos available right now. <a href="/" style="color:var(--accent);">Return Home</a></div>';
  }
  const firstHalf = cards.slice(0, 12).map((c, idx) => renderVideoCard(c, idx)).join('');
  const secondHalf = cards.slice(12).map((c, idx) => renderVideoCard(c, idx + 12)).join('');
  return `<div class="lh-grid">${firstHalf}${renderNativeBannerHtml('lh-ingrid-ad')}${secondHalf}</div>`;
}

function getHotCardsFromIndex(index, ids = [], limit = 36, offset = 0) {
  const cardsMap = index?.cards || {};
  const out = [];
  for (let i = offset; i < ids.length; i++) {
    if (out.length >= limit) break;
    const id = ids[i];
    const c = cardsMap[id];
    if (!c || !c.t || !c.th) continue;
    out.push({
      id,
      title: c.t,
      slug: c.s || slugify(c.t, 80, id),
      thumbnail: c.th,
      duration: Number(c.du || 0),
      views: Number(c.vw || 0),
      date: c.at || '',
      nofollow: false,
    });
  }
  return out;
}

function renderDiscoverPagination(basePath, currentPage, totalPages) {
  if (totalPages <= 1) return '';
  const links = [];
  if (currentPage > 1) {
    const prevHref = currentPage === 2 ? basePath : `${basePath}/page/${currentPage - 1}`;
    links.push(`<a href="${escapeHtml(prevHref)}" class="lh-page-btn" rel="prev">&larr; Prev</a>`);
  }
  for (let p = 1; p <= totalPages; p++) {
    const href = p === 1 ? basePath : `${basePath}/page/${p}`;
    links.push(`<a href="${escapeHtml(href)}" class="lh-page-btn${p === currentPage ? ' is-active' : ''}"${p === currentPage ? ' aria-current="page"' : ''}>${p}</a>`);
  }
  if (currentPage < totalPages) {
    links.push(`<a href="${escapeHtml(`${basePath}/page/${currentPage + 1}`)}" class="lh-page-btn" rel="next">Next &rarr;</a>`);
  }
  return `<nav class="lh-pagination" aria-label="Pagination">${links.join('')}</nav>`;
}

function renderCollectionView({
  view,
  pathUrl,
  title,
  h1Html,
  subtitle,
  description,
  activeNav,
  ids,
  index,
  extraBannerHtml = '',
  editorialTitle,
  editorialParagraphs,
  faqs = [],
  pageNum = 1,
  totalStaticPages = 1,
  basePathUrl = null,
  hreflangPath = null,
}) {
  const canonicalUrl = `${BASE_URL}${pathUrl}`;
  const perPage = pageNum > 1 || totalStaticPages > 1 ? 24 : 36;
  const offset = (pageNum - 1) * perPage;
  const cards = getHotCardsFromIndex(index, ids, perPage, offset);
  const baseP = basePathUrl || pathUrl;
  const paginationHtml = renderDiscoverPagination(baseP, pageNum, totalStaticPages);
  const relLinksArr = [];
  if (totalStaticPages > 1) {
    if (pageNum > 1) {
      const prevUrl = pageNum === 2 ? `${BASE_URL}${baseP}` : `${BASE_URL}${baseP}/page/${pageNum - 1}`;
      relLinksArr.push(`<link rel="prev" href="${escapeHtml(prevUrl)}">`);
    }
    if (pageNum < totalStaticPages) {
      relLinksArr.push(`<link rel="next" href="${escapeHtml(`${BASE_URL}${baseP}/page/${pageNum + 1}`)}">`);
    }
  }
  const relLinksHtml = relLinksArr.join('');

  const graphNodes = [
    createWebPageSchema({
      type: 'CollectionPage',
      url: canonicalUrl,
      name: title.split(' | ')[0],
      description,
      inLanguage: 'en',
      image: cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`,
    }),
    createBreadcrumbSchema([{ name: 'Home', url: '/' }, { name: title.split(' | ')[0], url: pathUrl }], canonicalUrl),
    createItemListSchema(
      title.split(' | ')[0],
      description,
      cards.slice(0, 24).map(c => ({ title: c.title, url: `/v/${c.id}-${c.slug}`, image: c.thumbnail }))
    ),
  ];

  let faqHtml = '';
  if (faqs.length > 0) {
    graphNodes.push({
      '@type': 'FAQPage',
      'inLanguage': 'en',
      'mainEntity': faqs.map(f => ({
        '@type': 'Question',
        'name': f.question,
        'acceptedAnswer': { '@type': 'Answer', 'text': f.answer },
      })),
    });
    faqHtml = renderAccordionFaqsHtml(faqs);
  }

  const discoveryPills = [
    { href: '/4k', label: '4K UHD', key: '4k' },
    { href: '/trending', label: 'Trending Now', key: 'trending' },
    { href: '/top-rated', label: 'Top Rated', key: 'top-rated' },
    { href: '/longest', label: 'Longest 20m+ Movies', key: 'longest' },
    { href: '/pornstar', label: 'Pornstars', key: 'pornstar' },
    { href: '/jav', label: 'JAV Code Index', key: 'jav' },
    { href: '/categories', label: 'All Categories', key: 'categories' },
    { href: '/c/european', label: 'European', key: 'eu' },
    { href: '/c/onlyfans', label: 'OnlyFans', key: 'of' },
  ];

  const bodyHtml = `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb">
          <a href="/">Home</a><span>/</span>
          <span style="color:var(--text-secondary);">${escapeHtml(title.split(' | ')[0])}</span>
        </nav>
        <section class="lh-hero-bar">
          <div>
            <h1 class="lh-page-title">${h1Html}</h1>
            <p class="lh-page-subtitle">${escapeHtml(subtitle)}</p>
          </div>
          <div class="lh-stats-row">
            <span class="lh-stat-chip">${ids.length.toLocaleString('en-US')} Verified HD</span>
            <span class="lh-stat-chip">1080p &amp; 4K</span>
            <span class="lh-stat-chip">No Signup</span>
          </div>
        </section>
        <nav class="lh-rail-scroll" aria-label="Discovery Hubs">
          <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">4K VIP</a>${discoveryPills.map(p => `<a href="${p.href}" class="lh-cat-pill${p.key === view ? ' is-active' : ''}">${escapeHtml(p.label)}</a>`).join('')}
        </nav>
        ${extraBannerHtml}
        <section aria-label="${escapeHtml(title.split(' | ')[0])} Video Grid">
          ${renderGridWithMidAd(cards)}
          ${paginationHtml}
        </section>
        <section class="lh-section-card">
          <h2>${escapeHtml(editorialTitle)}</h2>
          ${editorialParagraphs.map(p => `<p>${escapeHtml(p)}</p>`).join('')}
          <div style="margin-top:16px;">
            <span style="display:block;font-size:0.78rem;color:var(--text-muted);font-weight:700;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px;">Top US &amp; European Hubs</span>
            <div class="lh-dir-pills">${US_EU_CATEGORIES.slice(0, 18).map(s => `<a href="/c/${escapeHtml(s)}" class="lh-dir-pill">${escapeHtml(formatCategoryName(s))}</a>`).join('')}</div>
          </div>
          ${faqHtml}
        </section>`;

  const lcpThumb = cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`;
  return renderPageShell({
    lang: 'en',
    title,
    description,
    canonicalUrl,
    ogImage: lcpThumb,
    preloadImageUrl: lcpThumb,
    hreflangPath,
    relLinksHtml,
    schemas: [buildGraphSchema(graphNodes)],
    activeNav,
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml,
  });
}

export function renderDiscoverPages(index) {
  const javIds = Array.isArray(index?.javIds) && index.javIds.length > 0 ? index.javIds : (index?.byTag?.japanese || []);
  const prefixes = Array.isArray(index?.javPrefixes) ? index.javPrefixes : [];
  const staticStudioSet = new Set((index?.javStudios || []).map(s => s.prefix.toUpperCase()));
  const studioBarHtml = prefixes.length > 0
    ? `<section class="lh-subniche-bar" aria-label="JAV Studio Codes"><span class="lh-subniche-label">JAV Studio Codes &amp; Sub-Hubs:</span><div class="lh-dir-pills"><a href="/c/english-sub-jav" class="lh-dir-pill lh-pill-hi">English Sub JAV</a><a href="/c/uncensored-jav" class="lh-dir-pill lh-pill-hi">Uncensored JAV</a><a href="/c/japanese-milf" class="lh-dir-pill">Japanese MILF</a><a href="/c/japanese-creampie" class="lh-dir-pill">Japanese Creampie</a><a href="/c/japanese-big-tits" class="lh-dir-pill">Japanese Big Tits</a>${prefixes.slice(0, 18).map(p => {
        const up = String(p.prefix || '').toUpperCase();
        if (staticStudioSet.has(up)) {
          return `<a href="/jav/${escapeHtml(up.toLowerCase())}" class="lh-dir-pill lh-pill-hi" style="font-family:var(--font-mono);">${escapeHtml(up)}<span class="lh-pill-cnt">${p.count}</span></a>`;
        }
        return `<a href="/search?q=${encodeURIComponent(p.prefix)}" rel="nofollow" class="lh-dir-pill" style="font-family:var(--font-mono);">${escapeHtml(p.prefix)}<span class="lh-pill-cnt">${p.count}</span></a>`;
      }).join('')}</div></section>`
    : '';

  const tagCounts = index?.tagCounts || {};
  const compoundCounts = index?.compoundCounts || {};
  const hubThumbs = index?.hubThumbs || {};

  const coreTilesHtml = PRIMARY_GLOBAL_CATEGORIES.map((slug, idx) => {
    const label = formatCategoryName(slug);
    const cnt = Number(tagCounts[slug] || 0);
    const thumb = hubThumbs[slug] || '/assets/icons/og-image.png';
    const href = slug === '4k-uhd' ? '/4k' : `/c/${escapeHtml(slug)}`;
    const loadAttr = idx === 0 ? 'fetchpriority="high" decoding="sync"' : (idx < 4 ? 'decoding="async"' : 'loading="lazy" decoding="async"');
    return `<a href="${href}" class="lh-cat-tile"><img src="${escapeHtml(thumb)}" alt="${escapeHtml(label)} HD videos" ${loadAttr} width="320" height="180"><div class="lh-cat-tile-overlay"><span class="lh-cat-tile-title">${escapeHtml(label)}</span>${cnt > 0 ? `<span class="lh-cat-tile-count">${cnt.toLocaleString('en-US')}</span>` : ''}</div></a>`;
  }).join('');

  const activeCompounds = COMPOUND_HUB_DEFS
    .filter(c => (compoundCounts[c.slug] || 0) >= MIN_COMPOUND_VIDEOS)
    .sort((a, b) => (compoundCounts[b.slug] || 0) - (compoundCounts[a.slug] || 0));

  const compoundGroupsHtml = Object.keys(COMPOUND_GROUPS).map(gk => {
    const items = activeCompounds.filter(c => c.group === gk);
    if (!items.length) return '';
    return `<div class="lh-dir-group"><h3>${escapeHtml(COMPOUND_GROUPS[gk])} (${items.length})</h3><div class="lh-dir-pills">${items.map(c => `<a href="/c/${escapeHtml(c.slug)}" class="lh-dir-pill">${escapeHtml(c.name)} <span style="color:var(--text-muted);font-family:var(--font-mono);font-size:0.72rem;margin-left:3px;">${compoundCounts[c.slug]}</span></a>`).join('')}</div></div>`;
  }).filter(Boolean).join('');

  const totalHubs = PRIMARY_GLOBAL_CATEGORIES.length + activeCompounds.length;
  const catDesc = `Browse ${PRIMARY_GLOBAL_CATEGORIES.length} core US & European 18+ HD hubs plus ${activeCompounds.length} curated long-tail niches (4K, German, French, Czech, JAV, MILF, Amateur) on ${SITE_DOMAIN}.`;

  const firstCatThumb = hubThumbs[PRIMARY_GLOBAL_CATEGORIES[0]] || `${BASE_URL}/assets/icons/og-image.png`;
  const categoriesHtml = renderPageShell({
    lang: 'en',
    title: `All ${totalHubs}+ 18+ HD Categories & Long-Tail Niches | LustHub`,
    description: catDesc,
    canonicalUrl: `${BASE_URL}/categories`,
    ogImage: firstCatThumb,
    preloadImageUrl: firstCatThumb,
    schemas: [
      buildGraphSchema([
        createWebPageSchema({ type: 'CollectionPage', url: `${BASE_URL}/categories`, name: `All ${totalHubs}+ HD Categories`, description: catDesc, inLanguage: 'en' }),
        createBreadcrumbSchema([{ name: 'Home', url: '/' }, { name: 'All Categories', url: '/categories' }], `${BASE_URL}/categories`),
        createItemListSchema('Core 18+ HD Categories', catDesc, PRIMARY_GLOBAL_CATEGORIES.slice(0, 24).map(s => ({ title: `${formatCategoryName(s)} Videos`, url: s === '4k-uhd' ? '/4k' : `/c/${s}`, image: hubThumbs[s] || `${BASE_URL}/assets/icons/og-image.png` }))),
      ]),
    ],
    activeNav: 'categories',
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml: `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span style="color:var(--text-secondary);">All Categories</span></nav>
        <section class="lh-hero-bar">
          <div>
            <h1 class="lh-page-title">All <span>${totalHubs}+</span> US, European &amp; JAV HD Hubs</h1>
            <p class="lh-page-subtitle">Direct visual gateway to every verified category and high-intent long-tail niche on ${escapeHtml(SITE_DOMAIN)}.</p>
          </div>
          <div class="lh-stats-row">
            <span class="lh-stat-chip">${PRIMARY_GLOBAL_CATEGORIES.length} Core Hubs</span>
            <span class="lh-stat-chip">${activeCompounds.length} Long-Tail Niches</span>
            <span class="lh-stat-chip">${Number(index?.n || 0).toLocaleString('en-US')}+ Videos</span>
          </div>
        </section>
        <nav class="lh-rail-scroll" aria-label="Quick Discovery">
          <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">4K VIP</a>
          <a href="/4k" class="lh-cat-pill">4K UHD</a>
          <a href="/trending" class="lh-cat-pill">Trending</a>
          <a href="/top-rated" class="lh-cat-pill">Top Rated</a>
          <a href="/longest" class="lh-cat-pill">Longest 20m+</a>
          <a href="/jav" class="lh-cat-pill">JAV Codes</a>
          <a href="/pornstar" class="lh-cat-pill">Pornstars</a>
        </nav>
        <section aria-label="Core Category Visual Directory"><div class="lh-cat-grid">${coreTilesHtml}</div></section>
        ${renderNativeBannerHtml('lh-native-watch')}
        <section class="lh-section-card" aria-label="Curated Long-Tail Niche Index">
          <h2>${activeCompounds.length} Verified Long-Tail Compound Hubs</h2>
          <p>Every long-tail niche below is backed by at least ${MIN_COMPOUND_VIDEOS} live-verified 1080p/4K streams across North American, European, and Japanese catalogs.</p>
          <div class="lh-dir-grid" style="margin-top:16px;">${compoundGroupsHtml}</div>
        </section>`,
  });

  const savedHtml = renderPageShell({
    lang: 'en',
    title: 'Saved Favorites & Watch History | LustHub',
    description: 'Access your private browser-stored Favorites and Watch History on LustHub with zero registration.',
    canonicalUrl: `${BASE_URL}/saved`,
    robots: 'noindex, follow',
    schemas: [createBreadcrumbSchema([{ name: 'Home', url: '/' }, { name: 'Saved', url: '/saved' }])],
    activeNav: 'saved',
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml: `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span style="color:var(--text-secondary);">Saved &amp; History</span></nav>
        <section class="lh-hero-bar">
          <div>
            <h1 class="lh-page-title">Your <span>Saved</span> Videos &amp; Watch History</h1>
            <p class="lh-page-subtitle">100% private and stored locally in your browser. Zero accounts, zero cloud tracking, one-tap resume.</p>
          </div>
          <div class="lh-stats-row"><button type="button" class="lh-btn lh-btn-ghost" id="lhClearSavedBtn">Clear Active List</button></div>
        </section>
        <div class="lh-toolbar"><div class="lh-filter-tabs" id="lhSavedTabs" role="tablist"><button type="button" class="lh-filter-btn is-active" data-saved-tab="favorites">Saved Favorites (<span data-saved-count>0</span>)</button><button type="button" class="lh-filter-btn" data-saved-tab="history">Watch History (<span data-history-count>0</span>)</button></div></div>
        <section aria-label="Saved Videos"><div class="lh-grid" id="lhSavedGrid"><div class="lh-empty-box" style="grid-column:1/-1;">Loading your private browser bookmarks...</div></div></section>
        ${renderNativeBannerHtml('lh-native-watch')}`,
  });

  const uhdIds = Array.isArray(index?.uhdIds) && index.uhdIds.length > 0 ? index.uhdIds : (index?.byTag?.['4k-uhd'] || index?.featured || []);
  const uhdTotalPages = uhdIds.length >= 72 ? 3 : (uhdIds.length >= 48 ? 2 : 1);
  const uhdSubBarHtml = `<section class="lh-subniche-bar" aria-label="4K Sub-Hubs"><span class="lh-subniche-label">Popular 4K UHD Sub-Hubs:</span><div class="lh-dir-pills">${['4k-milf','4k-amateur','4k-pov','4k-blonde','4k-brunette','4k-european','4k-japanese','4k-anal','4k-creampie','4k-big-tits','4k-big-ass','4k-onlyfans','4k-lesbian'].filter(s => (compoundCounts[s] || 0) >= MIN_COMPOUND_VIDEOS).map(s => `<a href="/c/${escapeHtml(s)}" class="lh-dir-pill lh-pill-hi">${escapeHtml(formatCategoryName(s))}<span class="lh-pill-cnt">${compoundCounts[s]}</span></a>`).join('')}<a href="/top-rated" class="lh-dir-pill">Top Rated</a><a href="/longest" class="lh-dir-pill">Longest 20m+</a></div></section>`;

  const pagesOut = {
    '4k.html': renderCollectionView({
      view: '4k',
      pathUrl: '/4k',
      basePathUrl: '/4k',
      pageNum: 1,
      totalStaticPages: uhdTotalPages,
      hreflangPath: '/c/4k-uhd',
      title: 'Free 4K UHD & 60fps Adult Videos (No Signup) | LustHub',
      h1Html: 'Free <span>4K UHD</span> &amp; 60fps Adult Videos',
      subtitle: 'Ultra-sharp 2160p 4K and 60fps US, UK, European, and creator releases engineered for retina phones, iPads, and desktop monitors.',
      description: `Stream verified free 4K UHD (2160p) and 60fps adult videos across the US, UK, Canada, Australia, and Europe on ${SITE_DOMAIN} with zero signup.`,
      activeNav: '4k',
      ids: uhdIds,
      index,
      extraBannerHtml: uhdSubBarHtml,
      editorialTitle: '4K Ultra HD (2160p) Streaming Without Subscriptions',
      editorialParagraphs: [
        `The ${SITE_DOMAIN} 4K UHD hub highlights verified high-bitrate 2160p and 60fps scenes across MILF, Amateur, POV, European, OnlyFans, and studio categories.`,
        'Every stream runs natively in Chrome, Safari, Firefox, and Edge with adaptive bitrate scaling so high-resolution mobile and desktop screens stay crisp without buffering.',
      ],
      faqs: [
        { question: 'Are 4K UHD adult videos on LustHub free without an account?', answer: `Yes. Every 4K and 60fps release on ${SITE_DOMAIN} streams free with zero login, no credit card, and no software downloads.` },
        { question: 'Which devices play 4K UHD streams best?', answer: 'Modern iPhones, Android flagship phones, iPads, and 4K desktop displays render 2160p HTML5 video smoothly over Wi-Fi or 5G.' },
      ],
    }),
    'trending.html': renderCollectionView({
      view: 'trending',
      pathUrl: '/trending',
      title: 'Trending 4K & 18+ HD Adult Videos Today | LustHub',
      h1Html: '<span>Trending</span> 4K &amp; 18+ HD Videos Right Now',
      subtitle: 'Today’s fastest-rising US, UK, European, OnlyFans, Amateur, MILF, and 4K UHD releases verified for instant playback.',
      description: `Watch today's trending free 18+ HD and 4K adult videos across the United States, UK, and Europe on ${SITE_DOMAIN}. Updated regularly with zero signup.`,
      activeNav: 'trending',
      ids: Array.isArray(index?.featured) ? index.featured : [],
      index,
      editorialTitle: 'Daily Trending US & European HD Releases',
      editorialParagraphs: [
        'Our Trending chart surfaces the sharpest high-definition uploads across North America and Europe, spanning MILF, Amateur, POV, 4K UHD, European, and Japanese JAV niches.',
        'Bookmark favorite scenes locally with one tap (zero account needed) and explore 230+ dedicated core and long-tail category hubs from our visual directory.',
      ],
    }),
    'top-rated.html': renderCollectionView({
      view: 'top-rated',
      pathUrl: '/top-rated',
      title: 'Top Rated & Most Viewed 18+ HD Videos | LustHub',
      h1Html: '<span>Top Rated</span> &amp; Most Viewed 18+ HD Videos',
      subtitle: 'The highest-viewed US, European, and global 1080p/4K adult releases ranked by verified community engagement.',
      description: `Stream the highest-viewed and top-rated 18+ HD and 4K adult videos on ${SITE_DOMAIN}. Fast US, UK, and European streaming with zero signup.`,
      activeNav: 'trending',
      ids: Array.isArray(index?.topViewed) && index.topViewed.length > 0 ? index.topViewed : (index?.featured || []),
      index,
      editorialTitle: 'Highest-Rated Free 1080p & 4K Adult Streams',
      editorialParagraphs: [
        `This leaderboard ranks the most watched US, UK, German, French, Spanish, Italian, Dutch, Portuguese, and Polish HD scenes on ${SITE_DOMAIN}.`,
        'Unlike unverified aggregators filled with broken embeds, every video on Top Rated is checked automatically for working playback.',
      ],
    }),
    'longest.html': renderCollectionView({
      view: 'longest',
      pathUrl: '/longest',
      title: 'Longest Full-Length 18+ HD Movies (20m+) | LustHub',
      h1Html: '<span>Longest</span> Full-Length 18+ HD Movies (20+ Min)',
      subtitle: 'Uninterrupted full-length 20-minute to 2-hour+ HD adult movies and extended compilation scenes with zero teaser cuts.',
      description: `Watch free full-length 20+ minute 18+ HD adult movies and extended uncut releases on ${SITE_DOMAIN}. Fast US and EU streaming with zero signup.`,
      activeNav: 'trending',
      ids: Array.isArray(index?.longest) && index.longest.length > 0 ? index.longest : (index?.featured || []),
      index,
      editorialTitle: 'Full-Length Uncut HD Adult Movies Without Paywalls',
      editorialParagraphs: [
        'Skip 3-minute preview clips. Our Longest Movies hub filters exclusively for full-length 20+ minute scenes, extended studio productions, and complete European and Japanese features.',
        'Switch on Cinema Theater Mode (press T on desktop, or N for Next Video) for distraction-free widescreen playback and save long movies locally to resume anytime.',
      ],
    }),
    'jav.html': renderCollectionView({
      view: 'jav',
      pathUrl: '/jav',
      title: 'JAV Studio Code Index: Uncensored & Eng Sub HD | LustHub',
      h1Html: 'Japanese <span>JAV</span> Code Index: Uncensored &amp; Eng Sub HD',
      subtitle: 'Direct index of verified Japanese JAV releases by studio code (SSIS, SONE, START, IPZZ, MIDV, JUR, FC2), English subtitles, and uncensored HD streams.',
      description: `Browse ${javIds.length}+ verified Japanese JAV releases by studio code, English subtitles, and uncensored 1080p HD streams on ${SITE_DOMAIN}.`,
      activeNav: 'jav',
      ids: javIds,
      index,
      extraBannerHtml: studioBarHtml,
      editorialTitle: 'Japanese JAV Studio Code Directory & Instant HD Streaming',
      editorialParagraphs: [
        `The ${SITE_DOMAIN} JAV Index organizes high-demand Japanese adult releases by official studio prefix codes alongside dedicated English Subtitled, Uncensored, Japanese MILF, and Creampie sub-hubs.`,
        'Every JAV watch page preserves exact release codes in titles and structured metadata so viewers searching specific studio series across the US, UK, Canada, Australia, and Europe find live-verified streams immediately.',
      ],
      faqs: [
        { question: 'How do I search for a specific JAV code on LustHub?', answer: 'Type any JAV studio code (such as SSIS-123, START-284, SAN-501, or SONE-101) directly into the top Command Search bar or tap a studio prefix above.' },
        { question: 'Are English Subtitled and Uncensored JAV videos free to watch?', answer: `Yes. All Japanese JAV releases on ${SITE_DOMAIN} stream free in adaptive 1080p HD on mobile and desktop without accounts.` },
      ],
    }),
    'categories.html': categoriesHtml,
    'saved.html': savedHtml,
  };

  for (let p = 2; p <= uhdTotalPages; p++) {
    pagesOut[`4k/page/${p}.html`] = renderCollectionView({
      view: '4k',
      pathUrl: `/4k/page/${p}`,
      basePathUrl: '/4k',
      pageNum: p,
      totalStaticPages: uhdTotalPages,
      title: `Free 4K UHD Adult Videos – Page ${p} | LustHub`,
      h1Html: `Free <span>4K UHD</span> Videos &ndash; Page ${p}`,
      subtitle: `Page ${p} of verified 2160p 4K and 60fps US, UK, European, and creator releases on ${SITE_DOMAIN}.`,
      description: `Browse page ${p} of free verified 4K UHD (2160p) and 60fps adult videos on ${SITE_DOMAIN}. Instant mobile and desktop playback with zero signup.`,
      activeNav: '4k',
      ids: uhdIds,
      index,
      extraBannerHtml: uhdSubBarHtml,
      editorialTitle: `4K Ultra HD Archive – Page ${p}`,
      editorialParagraphs: [
        `Continue exploring verified 2160p 4K and 60fps scenes across MILF, Amateur, POV, European, and OnlyFans niches on ${SITE_DOMAIN}.`,
      ],
      faqs: [],
    });
  }

  return pagesOut;
}

/**
 * Builds ultra-compact static JSON (~38 KB) powering instant <1ms client autocomplete with ZERO Vercel invocations!
 */
export function buildSuggestJson(index) {
  const tagCounts = index?.tagCounts || {};
  const compoundCounts = index?.compoundCounts || {};
  const h = [];
  for (const slug of PRIMARY_GLOBAL_CATEGORIES) {
    h.push([slug, formatCategoryName(slug), Number(tagCounts[slug] || 0), 0]);
  }
  for (const cDef of COMPOUND_HUB_DEFS) {
    const cnt = Number(compoundCounts[cDef.slug] || 0);
    if (cnt >= MIN_COMPOUND_VIDEOS) {
      h.push([cDef.slug, cDef.name, cnt, 1]);
    }
  }
  const p = Array.isArray(index?.performers)
    ? index.performers.map(star => [star.slug, star.name, Number(star.count || 0)])
    : [];
  const j = Array.isArray(index?.javStudios)
    ? index.javStudios.map(st => [st.slug, st.prefix, Number(st.count || 0)])
    : [];
  const v = [];
  const seen = new Set();
  const pools = [...(index?.featured || []), ...(index?.javIds || []), ...(index?.topViewed || [])];
  const cardsMap = index?.cards || {};
  for (const id of pools) {
    if (v.length >= 320) break;
    if (seen.has(id)) continue;
    const c = cardsMap[id];
    if (!c || !c.t) continue;
    seen.add(id);
    v.push([id, c.t, c.s || slugify(c.t, 80, id), /\b4k\b/i.test(c.t) ? '4K' : 'HD']);
  }
  return JSON.stringify({ h, p, j, v });
}
