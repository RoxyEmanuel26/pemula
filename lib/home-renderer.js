/**
 * lib/home-renderer.js
 * V4.0 Cinema Obsidian Homepage renderer for EN index.html AND localized EU portals (/de..pl).
 * Features: Asymmetric Spotlight Bento, Continue Watching local shelf, 8 Visual Top Hubs,
 * unified Schema.org @graph, zero Indonesian geo leakage, and 100% Adsterra V3.2 intact.
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  PRIMARY_GLOBAL_CATEGORIES,
  escapeHtml,
  cleanSourceTitle,
  slugify,
  formatCategoryName,
  formatDurationBadge,
  formatCompactViews,
  buildLocalizedUrl,
  createWebSiteSchema,
  createOrganizationSchema,
  createWebPageSchema,
  createBreadcrumbSchema,
  createItemListSchema,
  buildGraphSchema,
} from './schema.js';
import { renderPageShell, renderVideoCard, ADSTERRA_SMARTLINK, renderNativeBannerHtml } from './ui-shell.js';

const HOME_FEATURED_CATEGORIES = [
  'milf', 'blonde', 'brunette', 'latina', 'ebony', 'amateur', 'pov', 'onlyfans', 'european',
  'british', 'german', 'french', 'spanish', 'italian', 'czech', 'stepmom', 'massage',
  'big-tits', 'big-ass', 'anal', 'hardcore', '4k-uhd', 'pornstar', 'japanese',
];

const VISUAL_TOP_HUBS = ['milf', 'amateur', '4k-uhd', 'european', 'onlyfans', 'pov', 'blonde', 'japanese'];

const DIRECTORY_GROUPS_EN = [
  {
    title: 'US & European Favorites',
    slugs: ['milf', 'blonde', 'brunette', 'latina', 'ebony', 'european', 'british', 'german', 'french', 'spanish', 'italian', 'czech', 'russian', 'redhead', 'petite', 'bbw', 'pawg'],
  },
  {
    title: 'Popular Niches & Fantasies',
    slugs: ['stepmom', 'stepsis', 'amateur', 'pov', 'massage', 'casting', 'squirt', 'deepthroat', 'big-tits', 'big-ass', 'anal', 'double-penetration', 'blowjob', 'handjob', 'cumshot', 'hardcore', 'lesbian', 'threesome', 'group-sex', 'creampie', 'interracial'],
  },
  {
    title: 'Creators, 4K & Lifestyle',
    slugs: ['onlyfans', 'pornstar', 'hotwife', 'cuckold', 'solo', '4k-uhd', 'homemade', 'lingerie', 'cosplay', 'public', 'college', 'live-cam', 'couple', 'mature', 'outdoor', 'celebrity', 'dance', 'hotel'],
  },
  {
    title: 'Asian, JAV & Global Trending',
    slugs: ['japanese', 'asian', 'indian', 'korean', 'viral', 'tiktok-viral', 'hijab', 'student'],
  },
];

const EN_HOME_FAQS = [
  {
    question: 'Can I stream 4K and 1080p HD adult videos free across the US, UK, and Europe?',
    answer: `Yes. All 64 curated global hubs on ${SITE_DOMAIN} stream free in 1080p HD and 4K across the United States, UK, Canada, Australia, Germany, France, Spain, Italy, and worldwide without subscriptions or signup walls.`,
  },
  {
    question: 'Do I need an account to save favorites or resume videos on mobile?',
    answer: 'No registration or app install is needed. Bookmark videos into your local Saved list and resume from your private browser watch history in Safari, Chrome, Firefox, or Edge.',
  },
  {
    question: 'How often are new 4K, European, and JAV videos verified and updated?',
    answer: 'Our automated pipeline updates the catalog every two days, prioritizes live-verified 1080p and 4K streams, and carries the 18+ RTA-5042-1996-1400-1577-RTA compliance label on every page.',
  },
];

function pickHomeCards(index, priorityTerms = [], targetCount = 29) {
  const cardsMap = index?.cards || {};
  const byTag = index?.byTag || {};
  const featured = Array.isArray(index?.featured) ? index.featured : [];
  const picked = [];
  const seen = new Set();

  const tryAdd = (id) => {
    if (!id || seen.has(id)) return false;
    const c = cardsMap[id];
    if (!c || !c.t || !c.th) return false;
    const cleanTitle = cleanSourceTitle(c.t) || c.t;
    seen.add(id);
    picked.push({
      id,
      title: cleanTitle,
      slug: c.s || slugify(cleanTitle, 80, id),
      thumbnail: c.th,
      duration: Number(c.du || 0),
      views: Number(c.vw || 0),
      date: c.at || '',
    });
    return true;
  };

  for (const term of priorityTerms) {
    const bucket = byTag[slugify(term, 40, '')];
    if (!Array.isArray(bucket)) continue;
    let addedForTerm = 0;
    for (const id of bucket) {
      if (tryAdd(id)) {
        addedForTerm++;
        if (picked.length >= targetCount) return picked;
        if (addedForTerm >= 5) break;
      }
    }
  }

  for (const id of featured) {
    if (tryAdd(id) && picked.length >= targetCount) return picked;
  }

  for (const id of Object.keys(cardsMap)) {
    if (tryAdd(id) && picked.length >= targetCount) break;
  }

  return picked;
}

function renderSpotlightBento(spotCards, viewsWord = 'views') {
  if (!spotCards.length) return '';
  const hero = spotCards[0];
  const side = spotCards.slice(1, 5);
  const heroHref = `/v/${hero.id}-${hero.slug || hero.id}`;
  const heroDur = formatDurationBadge(hero.duration);
  const heroViews = formatCompactViews(hero.views);
  const heroBadge = /\b4k\b/i.test(hero.title || '') ? '4K' : 'HD';

  const sideHtml = side.map(c => {
    const href = `/v/${c.id}-${c.slug || c.id}`;
    const dur = formatDurationBadge(c.duration);
    const views = formatCompactViews(c.views);
    return `<a href="${escapeHtml(href)}" class="lh-spot-item"><div class="lh-spot-thumb"><img src="${escapeHtml(c.thumbnail)}" alt="${escapeHtml(c.title)}" fetchpriority="high" decoding="async" width="240" height="135">${dur ? `<span class="lh-badge-dur lh-u-dur">${escapeHtml(dur)}</span>` : ''}</div><div class="lh-spot-meta"><span class="lh-spot-title">${escapeHtml(c.title)}</span>${views ? `<span class="lh-spot-views lh-views">${escapeHtml(views)} ${escapeHtml(viewsWord)}</span>` : ''}</div></a>`;
  }).join('');

  return `<section class="lh-spotlight" aria-label="Featured Spotlight">
    <a href="${escapeHtml(heroHref)}" class="lh-spot-hero">
      <img src="${escapeHtml(hero.thumbnail)}" alt="${escapeHtml(hero.title)}" fetchpriority="high" decoding="async" width="640" height="360">
      <div class="lh-spot-hero-overlay">
        <div class="lh-spot-badges"><span class="lh-badge-hd">${escapeHtml(heroBadge)}</span>${heroDur ? `<span class="lh-spot-dur">${escapeHtml(heroDur)}</span>` : ''}</div>
        <div class="lh-spot-hero-foot">
          <div class="lh-spot-hero-text">
            <span class="lh-spot-hero-title">${escapeHtml(hero.title)}</span>
            ${heroViews ? `<span class="lh-spot-hero-sub">${escapeHtml(heroViews)} ${escapeHtml(viewsWord)} &bull; Instant Play</span>` : ''}
          </div>
          <span class="lh-spot-play" aria-hidden="true"></span>
        </div>
      </div>
    </a>
    <div class="lh-spot-rail">${sideHtml}</div>
  </section>`;
}

export function renderHomePage({ lang = 'en', localeCfg = null, index, hasNoindexParam = false }) {
  const isEn = lang === 'en' || !localeCfg;
  const langPrefix = isEn ? '' : `/${lang}`;
  const canonicalUrl = buildLocalizedUrl(lang, '');
  const getCatLabel = (slug) => (!isEn && localeCfg?.categories?.[slug]?.name) || formatCategoryName(slug);
  const viewsWord = isEn ? 'views' : (localeCfg.viewsWord || 'views');
  const sponsoredLabel = isEn ? 'Sponsored' : (localeCfg.sponsoredLabel || 'Sponsored');
  const vipLabel = isEn ? '4K VIP' : (localeCfg.vipLabel || '4K VIP');
  const continueLabel = isEn ? 'Continue Watching' : (localeCfg.continueWatchingLabel || 'Continue Watching');
  const topHubsHeading = isEn ? 'Top US, European &amp; JAV Hubs' : escapeHtml(localeCfg.topHubsHeading || 'Top Hubs');

  const totalAlive = Number(index?.n || 0);
  const roundedCatalog = totalAlive > 1000 ? `${Math.floor(totalAlive / 100) * 100}` : String(totalAlive);

  const pageTitle = isEn
    ? 'Free 4K & HD Adult Videos: MILF, Amateur, POV | LustHub'
    : localeCfg.homeTitle;
  const pageDesc = isEn
    ? `Stream ${Number(roundedCatalog).toLocaleString('en-US')}+ verified 4K and 1080p HD adult videos free on ${SITE_DOMAIN}. MILF, Amateur, POV, European, and JAV with instant playback and zero signup.`
    : localeCfg.homeDesc;
  const h1Html = isEn
    ? 'Free <span>4K &amp; HD</span> Adult Videos, Zero Signup'
    : escapeHtml(localeCfg.homeH1);
  const subText = isEn
    ? 'Verified US, UK, European, and JAV streams updated regularly. Instant browser playback on phone, tablet, or desktop.'
    : escapeHtml(localeCfg.homeDirectoryDesc);

  const priorityTerms = isEn
    ? ['4k-uhd', 'milf', 'amateur', 'european', 'pov', 'onlyfans', 'blonde']
    : (localeCfg.featuredPriorityTerms || []);

  const cards = pickHomeCards(index, priorityTerms, 29);
  const spotlightCards = cards.slice(0, 5);
  const gridCards = cards.slice(5, 29);

  // Featured horizontal category rail (+ high-intent Smartlink 4K VIP pill)
  const vipPillHtml = `<a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">${escapeHtml(vipLabel)}</a>`;
  const catRailHtml = [
    vipPillHtml,
    ...HOME_FEATURED_CATEGORIES.map(slug => `<a href="${langPrefix}/c/${escapeHtml(slug)}" class="lh-cat-pill">${escapeHtml(getCatLabel(slug))}</a>`),
  ].join('');

  // Main video grid with Adsterra Native Banner 4:1 mid-grid slot (exact 1x per page)
  const firstHalf = gridCards.slice(0, 12).map((c, idx) => renderVideoCard(c, idx + 4)).join('');
  const secondHalf = gridCards.slice(12).map((c, idx) => renderVideoCard(c, idx + 16)).join('');
  const cardsGridHtml = `${firstHalf}${renderNativeBannerHtml('lh-ingrid-ad', sponsoredLabel)}${secondHalf}`;

  // Visual Top 8 US & European Hubs Strip (cuts bounce rate & flows PageRank)
  const tagCounts = index?.tagCounts || {};
  const hubThumbs = index?.hubThumbs || {};
  const topHubTilesHtml = VISUAL_TOP_HUBS.map(slug => {
    const label = getCatLabel(slug);
    const cnt = Number(tagCounts[slug] || 0);
    const thumb = hubThumbs[slug] || '/assets/icons/og-image.png';
    return `<a href="${langPrefix}/c/${escapeHtml(slug)}" class="lh-cat-tile"><img src="${escapeHtml(thumb)}" alt="${escapeHtml(label)} HD videos" loading="lazy" decoding="async" width="320" height="180"><div class="lh-cat-tile-overlay"><span class="lh-cat-tile-title">${escapeHtml(label)}</span>${cnt > 0 ? `<span class="lh-cat-tile-count">${cnt.toLocaleString('en-US')}</span>` : ''}</div></a>`;
  }).join('');

  // Complete international directory (64 primary global hubs)
  const renderedSet = new Set();
  const dirGroupsHtml = DIRECTORY_GROUPS_EN.map((grp, idx) => {
    const grpTitle = (!isEn && localeCfg?.dirGroupTitles?.[idx]) || grp.title;
    const pills = grp.slugs
      .filter(s => PRIMARY_GLOBAL_CATEGORIES.includes(s))
      .map(s => {
        renderedSet.add(s);
        return `<a href="${langPrefix}/c/${escapeHtml(s)}" class="lh-dir-pill">${escapeHtml(getCatLabel(s))}</a>`;
      })
      .join('');
    return `<div class="lh-dir-group"><h3>${escapeHtml(grpTitle)}</h3><div class="lh-dir-pills">${pills}</div></div>`;
  }).join('');

  const remainingGlobal = PRIMARY_GLOBAL_CATEGORIES.filter(s => !renderedSet.has(s));
  const moreCatLabel = isEn ? 'More Categories' : (localeCfg.moreCategoriesLabel || 'More Categories');
  const extraDirHtml = remainingGlobal.length > 0
    ? `<div class="lh-dir-group"><h3>${escapeHtml(moreCatLabel)}</h3><div class="lh-dir-pills">${remainingGlobal.map(s => `<a href="${langPrefix}/c/${escapeHtml(s)}" class="lh-dir-pill">${escapeHtml(getCatLabel(s))}</a>`).join('')}</div></div>`
    : '';

  const faqs = isEn ? EN_HOME_FAQS : (localeCfg.homeFaqs || EN_HOME_FAQS);
  const faqHtml = faqs.map(f => `<div class="lh-faq-item"><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></div>`).join('');

  const dirHeading = isEn
    ? `Browse ${PRIMARY_GLOBAL_CATEGORIES.length} Curated US, European & Global HD Hubs`
    : localeCfg.homeDirectoryTitle;

  const bodyHtml = `
        <section class="lh-hero-bar lh-hero-compact">
          <div>
            <h1 class="lh-page-title">${h1Html}</h1>
            <p class="lh-page-subtitle">${subText}</p>
          </div>
          <div class="lh-stats-row lh-hero-chips">
            ${totalAlive > 0 ? `<span class="lh-stat-chip">${Number(roundedCatalog).toLocaleString('en-US')}+ HD</span>` : ''}
            <a href="/4k" class="lh-stat-chip lh-stat-chip-accent">4K UHD</a>
            <span class="lh-stat-chip">${escapeHtml(isEn ? 'No Signup' : (localeCfg.noSignupBadge || 'No Signup'))}</span>
          </div>
        </section>

        <nav class="lh-rail-scroll" aria-label="Featured Categories">${catRailHtml}</nav>

        <section class="lh-continue-shelf" id="lhContinueShelf" data-label="${escapeHtml(continueLabel)}" aria-label="${escapeHtml(continueLabel)}" hidden></section>

        ${renderSpotlightBento(spotlightCards, viewsWord)}

        <div class="lh-toolbar">
          <div class="lh-filter-tabs" id="lhHomeFilters" role="tablist" aria-label="Quick Filters">
            <button type="button" class="lh-filter-btn is-active" data-ssr-default="1" data-filter-query="all" data-filter-order="top-weekly">${escapeHtml(isEn ? 'Featured' : (localeCfg.navBest || 'Featured'))}</button>
            <button type="button" class="lh-filter-btn" data-filter-query="all" data-filter-order="latest">${escapeHtml(isEn ? 'Latest' : (localeCfg.sortOptions?.latest || 'Latest'))}</button>
            <button type="button" class="lh-filter-btn" data-filter-query="4k" data-filter-order="top-monthly">4K UHD</button>
            <button type="button" class="lh-filter-btn" data-filter-query="all" data-filter-order="longest">${escapeHtml(isEn ? 'Longest' : (localeCfg.sortOptions?.longest || 'Longest'))}</button>
            <button type="button" class="lh-filter-btn" data-filter-query="european" data-filter-order="top-monthly">${escapeHtml(getCatLabel('european'))}</button>
            <button type="button" class="lh-filter-btn" data-filter-query="japanese" data-filter-order="top-monthly">JAV</button>
            <button type="button" class="lh-filter-btn" data-filter-query="onlyfans" data-filter-order="top-monthly">OnlyFans</button>
          </div>
        </div>

        <section aria-label="Featured Videos">
          <div class="lh-grid" id="lhHomeGrid">${cardsGridHtml}</div>
          <div class="lh-more-wrap">
            <button type="button" class="lh-btn lh-btn-primary" id="lhLoadMoreBtn">${escapeHtml(isEn ? 'Load More HD Videos' : (localeCfg.loadMoreLabel || 'Load More HD Videos'))}</button>
          </div>
        </section>

        <section class="lh-top-hubs-sec" aria-label="Top Visual Category Hubs">
          <div class="lh-hero-bar lh-rel-bar">
            <h2 class="lh-rel-h2">${topHubsHeading}</h2>
            <a href="/categories" class="lh-btn">${escapeHtml(isEn ? 'All 64 Hubs' : (localeCfg.navCategories || 'Categories'))} &rarr;</a>
          </div>
          <div class="lh-cat-grid">${topHubTilesHtml}</div>
        </section>

        <section class="lh-section-card" aria-label="Category Directory and FAQ">
          <h2>${escapeHtml(dirHeading)}</h2>
          <p>${isEn ? 'Direct access to fast-loading, verified 18+ hubs built for the United States, UK, Canada, Australia, Germany, France, Spain, Italy, and Europe.' : escapeHtml(localeCfg.homeDirectoryDesc)}</p>
          <div class="lh-dir-grid">${dirGroupsHtml}${extraDirHtml}</div>
          <div class="lh-faq-grid">${faqHtml}</div>
        </section>`;

  // Unified Schema.org @graph
  const webSiteSchema = createWebSiteSchema({ lang, url: canonicalUrl, description: pageDesc });
  const orgSchema = createOrganizationSchema();
  const webPageSchema = createWebPageSchema({
    url: canonicalUrl,
    name: pageTitle,
    description: pageDesc,
    inLanguage: lang,
    image: cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`,
  });
  const breadcrumbSchema = createBreadcrumbSchema(
    [{ name: isEn ? 'Home' : (localeCfg.homeBreadcrumb || 'Home'), url: canonicalUrl }],
    canonicalUrl
  );
  const itemListSchema = createItemListSchema(
    pageTitle,
    pageDesc,
    cards.slice(0, 24).map(c => ({ title: c.title, url: `/v/${c.id}-${c.slug}`, image: c.thumbnail }))
  );
  itemListSchema.inLanguage = lang;
  const faqSchema = {
    '@type': 'FAQPage',
    'inLanguage': lang,
    'mainEntity': faqs.map(f => ({
      '@type': 'Question',
      'name': f.question,
      'acceptedAnswer': { '@type': 'Answer', 'text': f.answer },
    })),
  };

  return renderPageShell({
    lang,
    title: pageTitle,
    description: pageDesc,
    canonicalUrl,
    ogType: 'website',
    ogImage: cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`,
    robots: hasNoindexParam
      ? 'noindex, follow'
      : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    hreflangPath: hasNoindexParam ? null : '',
    schemas: [buildGraphSchema([webSiteSchema, orgSchema, webPageSchema, breadcrumbSchema, itemListSchema, faqSchema])],
    activeNav: 'home',
    navLabels: isEn ? {} : {
      home: localeCfg.homeBreadcrumb || 'Home',
      uhd: localeCfg.nav4k || '4K UHD',
      trending: localeCfg.navViral || 'Viral',
      categories: localeCfg.navCategories || 'Categories',
      jav: 'JAV',
      longest: localeCfg.navLongest || 'Full Movies',
      saved: localeCfg.navSaved || 'Saved',
    },
    footerConfig: isEn ? {} : {
      tagline: localeCfg.footerTagline,
      disclaimer: localeCfg.footerDisclaimer,
      links: localeCfg.footerLinks,
    },
    searchPlaceholder: isEn ? 'Search videos, categories, JAV codes...' : (localeCfg.searchPlaceholder || 'Search...'),
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml,
  });
}
