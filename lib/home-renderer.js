/**
 * lib/home-renderer.js
 * V5 Minimalist Dark Editorial Homepage renderer for EN index.html AND localized EU portals (/de..pl).
 * Features: Editorial Instrument Serif typography, Flat Matte Spotlight Bento (zero gradients),
 * Continue Watching shelf, Top 8 Visual Hubs, Top Performers strip, flat border-bottom accordions,
 * LCP hero image preload, unified Schema.org @graph, and 100% Adsterra V3.2 intact.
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
  pickVariedAnchor,
  renderMetricsTableHtml,
  buildLocalizedUrl,
  createWebSiteSchema,
  createOrganizationSchema,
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
    question: 'Are all 4K and 1080p HD videos on LustHub free without an account?',
    answer: `Yes. Every category, pornstar archive, and JAV index on ${SITE_DOMAIN} streams free in 1080p HD and 4K across the US, UK, Canada, Australia, and Europe with no registration, login, or paywall.`,
  },
  {
    question: 'How do Saved Favorites and Watch History work without signing up?',
    answer: 'Bookmarks and your Continue Watching shelf stay strictly inside your browser local storage on iOS Safari, Android Chrome, Firefox, and desktop. Clear them anytime with one tap.',
  },
  {
    question: 'How does LustHub remove dead or deleted videos?',
    answer: 'Our automated pipeline checks upstream removals against millions of deleted IDs every three days, verifies top 4K and homepage links, and hides unavailable clips automatically.',
  },
];

function pickHomeCards(index, priorityTerms = [], targetCount = 29, localeCode = 'en') {
  const cardsMap = index?.cards || {};
  const byTag = index?.byTag || {};
  const latest = Array.isArray(index?.latest) ? index.latest : [];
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

  // For EU locales, surface the newest localized regional clips first before global latest
  if (localeCode && localeCode !== 'en' && Array.isArray(index?.localePools?.[localeCode])) {
    const locNewest = [...index.localePools[localeCode]]
      .filter(id => cardsMap[id]?.th)
      .sort((a, b) => String(cardsMap[b]?.at || '').localeCompare(String(cardsMap[a]?.at || '')));
    for (const id of locNewest) {
      if (tryAdd(id) && picked.length >= Math.min(18, targetCount)) break;
    }
  }

  // Primary Fresh-First feed: newest 2026 releases & recent catalog additions
  for (const id of latest) {
    if (tryAdd(id) && picked.length >= targetCount) return picked;
  }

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

const EU_HOME_UI = {
  en: { playSub: 'Play Free in HD', starsLbl: 'Verified Performers', allStars: 'All Pornstars', navStars: 'Pornstars', tblCap: 'Top Verified HD & 4K Catalog Hubs', thHub: 'Category Hub', thClips: 'Verified Clips', thAvg: 'Avg Runtime', thLong: 'Full 20m+ Movies', qnaH2: 'Frequently Asked Questions About Free 4K & HD Streaming?' },
  de: { playSub: 'Gratis in HD abspielen', starsLbl: 'Geprüfte Darstellerinnen', allStars: 'Alle Pornostars', navStars: 'Pornostars', tblCap: 'Top Geprüfte HD- & 4K-Kategorien', thHub: 'Kategorie', thClips: 'Geprüfte Clips', thAvg: 'Ø Laufzeit', thLong: 'Lange Filme (20m+)', qnaH2: 'Häufige Fragen zum kostenlosen 4K & HD Streaming?' },
  fr: { playSub: 'Lire gratuitement en HD', starsLbl: 'Actrices Vérifiées', allStars: 'Toutes les Pornstars', navStars: 'Pornstars', tblCap: 'Meilleures Catégories HD & 4K Vérifiées', thHub: 'Catégorie', thClips: 'Clips Actifs', thAvg: 'Durée Moy.', thLong: 'Films 20m+', qnaH2: 'Questions fréquentes sur le streaming 4K & HD gratuit ?' },
  es: { playSub: 'Ver gratis en HD', starsLbl: 'Actrices Verificadas', allStars: 'Todas las Actrices', navStars: 'Actrices', tblCap: 'Principales Categorías HD y 4K Verificadas', thHub: 'Categoría', thClips: 'Videos Activos', thAvg: 'Duración Media', thLong: 'Películas 20m+', qnaH2: '¿Preguntas frecuentes sobre streaming 4K y HD gratis?' },
  it: { playSub: 'Guarda gratis in HD', starsLbl: 'Pornoattrici Verificate', allStars: 'Tutte le Pornoattrici', navStars: 'Pornoattrici', tblCap: 'Principali Categorie HD e 4K Verificate', thHub: 'Categoria', thClips: 'Clip Attivi', thAvg: 'Durata Media', thLong: 'Film 20m+', qnaH2: 'Domande frequenti sullo streaming 4K e HD gratuito?' },
  nl: { playSub: 'Gratis afspelen in HD', starsLbl: 'Geverifieerde Sterren', allStars: 'Alle Pornosterren', navStars: 'Pornosterren', tblCap: 'Top Geverifieerde HD- & 4K-Categorieën', thHub: 'Categorie', thClips: 'Actieve Clips', thAvg: 'Gem. Duur', thLong: 'Lange Films 20m+', qnaH2: 'Veelgestelde vragen over gratis 4K & HD streamen?' },
  pt: { playSub: 'Assistir grátis em HD', starsLbl: 'Atrizes Verificadas', allStars: 'Todas as Atrizes', navStars: 'Atrizes', tblCap: 'Principais Categorias HD e 4K Verificadas', thHub: 'Categoria', thClips: 'Vídeos Ativos', thAvg: 'Duração Média', thLong: 'Filmes 20m+', qnaH2: 'Dúvidas frequentes sobre streaming 4K e HD grátis?' },
  pl: { playSub: 'Oglądaj za darmo w HD', starsLbl: 'Zweryfikowane Gwiazdy', allStars: 'Wszystkie Gwiazdy', navStars: 'Gwiazdy', tblCap: 'Najlepsze Zweryfikowane Kategorie HD i 4K', thHub: 'Kategoria', thClips: 'Aktywne Klipy', thAvg: 'Śr. Długość', thLong: 'Pełne Filmy 20m+', qnaH2: 'Najczęstsze pytania o darmowy streaming 4K i HD?' },
};

function renderSpotlightBento(spotCards, viewsWord = 'views', playSubLabel = 'Play Free in HD') {
  if (!spotCards.length) return '';
  const hero = spotCards[0];
  const side = spotCards.slice(1, 5);
  const heroHref = `/v/${hero.id}-${hero.slug || hero.id}`;
  const heroDur = formatDurationBadge(hero.duration);
  const heroViews = formatCompactViews(hero.views);
  const heroIs4k = /\b(4k|2160p|uhd)\b/i.test(hero.title || '');
  const heroBadge = heroIs4k ? '4K' : 'HD';
  const heroBadgeClass = heroIs4k ? 'lh-badge-hd lh-badge-4k' : 'lh-badge-hd';

  const sideHtml = side.map(c => {
    const href = `/v/${c.id}-${c.slug || c.id}`;
    const dur = formatDurationBadge(c.duration);
    const views = formatCompactViews(c.views);
    return `<a href="${escapeHtml(href)}" class="lh-spot-item"><div class="lh-spot-thumb"><img src="${escapeHtml(c.thumbnail)}" alt="${escapeHtml(c.title)}" decoding="async" width="240" height="135">${dur ? `<span class="lh-badge-dur lh-u-dur">${escapeHtml(dur)}</span>` : ''}</div><div class="lh-spot-meta"><span class="lh-spot-title">${escapeHtml(c.title)}</span>${views ? `<span class="lh-spot-views lh-views">${escapeHtml(views)} ${escapeHtml(viewsWord)}</span>` : ''}</div></a>`;
  }).join('');

  return `<section class="lh-spotlight" id="lhSpotlight" data-views-word="${escapeHtml(viewsWord)}" aria-label="Latest Spotlight">
    <a href="${escapeHtml(heroHref)}" class="lh-spot-hero">
      <div class="lh-spot-hero-media">
        <img src="${escapeHtml(hero.thumbnail)}" alt="${escapeHtml(hero.title)}" fetchpriority="high" decoding="sync" width="640" height="360">
        <div class="lh-spot-badges"><span class="${heroBadgeClass}">${escapeHtml(heroBadge)}</span></div>
        ${heroDur ? `<span class="lh-spot-dur">${escapeHtml(heroDur)}</span>` : ''}
      </div>
      <div class="lh-spot-hero-foot">
        <div class="lh-spot-hero-text">
          <span class="lh-spot-hero-title">${escapeHtml(hero.title)}</span>
          ${heroViews ? `<span class="lh-spot-hero-sub">${escapeHtml(heroViews)} ${escapeHtml(viewsWord)} &bull; ${escapeHtml(playSubLabel)}</span>` : ''}
        </div>
        <span class="lh-spot-play" aria-hidden="true"></span>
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
  const formattedCount = Number(roundedCatalog).toLocaleString('en-US');

  const pageTitle = isEn
    ? `Free HD & 4K Porn Videos – ${formattedCount}+ Clips | LustHub`
    : localeCfg.homeTitle;
  const pageDesc = isEn
    ? `Watch ${formattedCount}+ verified 4K and 1080p porn videos free on ${SITE_DOMAIN}. MILF, Amateur, POV, European, OnlyFans, and JAV with zero signup.`
    : localeCfg.homeDesc;
  const h1Html = isEn
    ? 'Free <span>4K porn</span>, sorted by what you actually want.'
    : escapeHtml(localeCfg.homeH1);
  const subText = isEn
    ? `${formattedCount}+ verified US, UK, European, and JAV streams in 1080p and 4K. Instant browser playback on phone, tablet, or desktop with zero signup.`
    : escapeHtml(localeCfg.homeDirectoryDesc);

  const priorityTerms = isEn
    ? ['4k-uhd', 'milf', 'amateur', 'european', 'pov', 'onlyfans', 'blonde']
    : (localeCfg.featuredPriorityTerms || []);

  const cards = pickHomeCards(index, priorityTerms, 29, lang);
  const spotlightCards = cards.slice(0, 5);
  const gridCards = cards.slice(5, 29);

  const hubHref = (slug) => (isEn && slug === '4k-uhd') ? '/4k' : `${langPrefix}/c/${escapeHtml(slug)}`;
  const vipPillHtml = `<a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">${escapeHtml(vipLabel)}</a>`;
  const catRailHtml = [
    vipPillHtml,
    ...HOME_FEATURED_CATEGORIES.map(slug => `<a href="${hubHref(slug)}" class="lh-cat-pill">${escapeHtml(getCatLabel(slug))}</a>`),
  ].join('');

  const firstHalf = gridCards.slice(0, 12).map((c, idx) => renderVideoCard(c, idx + 4)).join('');
  const secondHalf = gridCards.slice(12).map((c, idx) => renderVideoCard(c, idx + 16)).join('');
  const cardsGridHtml = `${firstHalf}${renderNativeBannerHtml('lh-ingrid-ad', sponsoredLabel)}${secondHalf}`;

  const tagCounts = index?.tagCounts || {};
  const hubThumbs = index?.hubThumbs || {};
  const topHubTilesHtml = VISUAL_TOP_HUBS.map(slug => {
    const label = getCatLabel(slug);
    const cnt = Number(tagCounts[slug] || 0);
    const thumb = hubThumbs[slug] || '/assets/icons/og-image.png';
    return `<a href="${hubHref(slug)}" class="lh-cat-tile"><img src="${escapeHtml(thumb)}" alt="${escapeHtml(label)} HD porn videos" loading="lazy" decoding="async" width="320" height="180"><div class="lh-cat-tile-overlay"><span class="lh-cat-tile-title">${escapeHtml(label)}</span>${cnt > 0 ? `<span class="lh-cat-tile-count">${cnt.toLocaleString('en-US')}</span>` : ''}</div></a>`;
  }).join('');

  const homeUi = EU_HOME_UI[lang] || EU_HOME_UI.en;
  // Top Verified Performers Strip (links PageRank into /pornstar/{slug})
  const performers = Array.isArray(index?.performers) ? index.performers : [];
  const topPerformersHtml = performers.length > 0
    ? `<section class="lh-subniche-bar lh-reveal" aria-label="${escapeHtml(homeUi.starsLbl)}"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;"><span class="lh-subniche-label">${escapeHtml(homeUi.starsLbl)} (${performers.length})</span><a href="/pornstar" style="font-size:0.78rem;color:var(--accent-text);">${escapeHtml(homeUi.allStars)} &rarr;</a></div><div class="lh-dir-pills">${performers.slice(0, 18).map(p => `<a href="/pornstar/${escapeHtml(p.slug)}" class="lh-dir-pill">${escapeHtml(p.name)}<span class="lh-pill-cnt">${p.count}</span></a>`).join('')}</div></section>`
    : '';

  const hubStatsMap = index?.hubStats || {};
  const homeTableRows = VISUAL_TOP_HUBS.map(slug => {
    const label = getCatLabel(slug);
    const st = hubStatsMap[slug] || [Number(tagCounts[slug] || 0), 15, 0];
    return [
      { rawHtml: `<a href="${hubHref(slug)}">${escapeHtml(pickVariedAnchor(label, slug, `home-tbl:${lang}`, lang))}</a>` },
      Number(st[0] || 0).toLocaleString('en-US'),
      `${Number(st[1] || 15)} min`,
      Number(st[2] || 0) > 0 ? Number(st[2]).toLocaleString('en-US') : 'HD',
    ];
  });
  const homeMetricsTableHtml = renderMetricsTableHtml(
    homeUi.tblCap,
    [homeUi.thHub, homeUi.thClips, homeUi.thAvg, homeUi.thLong],
    homeTableRows
  );

  const renderedSet = new Set();
  const dirGroupsHtml = DIRECTORY_GROUPS_EN.map((grp, idx) => {
    const grpTitle = (!isEn && localeCfg?.dirGroupTitles?.[idx]) || grp.title;
    const pills = grp.slugs
      .filter(s => PRIMARY_GLOBAL_CATEGORIES.includes(s))
      .map(s => {
        renderedSet.add(s);
        return `<a href="${hubHref(s)}" class="lh-dir-pill">${escapeHtml(getCatLabel(s))}</a>`;
      })
      .join('');
    return `<div class="lh-dir-group"><h3>${escapeHtml(grpTitle)}</h3><div class="lh-dir-pills">${pills}</div></div>`;
  }).join('');

  const remainingGlobal = PRIMARY_GLOBAL_CATEGORIES.filter(s => !renderedSet.has(s));
  const moreCatLabel = isEn ? 'More Categories' : (localeCfg.moreCategoriesLabel || 'More Categories');
  const extraDirHtml = remainingGlobal.length > 0
    ? `<div class="lh-dir-group"><h3>${escapeHtml(moreCatLabel)}</h3><div class="lh-dir-pills">${remainingGlobal.map(s => `<a href="${hubHref(s)}" class="lh-dir-pill">${escapeHtml(getCatLabel(s))}</a>`).join('')}</div></div>`
    : '';

  const faqs = isEn ? EN_HOME_FAQS : (localeCfg.homeFaqs || EN_HOME_FAQS);
  const faqHtml = renderAccordionFaqsHtml(faqs);

  const dirHeading = isEn
    ? `Browse ${PRIMARY_GLOBAL_CATEGORIES.length} Curated US, European & Global HD Hubs`
    : localeCfg.homeDirectoryTitle;

  const editorialBlockEn = isEn
    ? `<p>${SITE_DOMAIN} indexes ${formattedCount}+ working 1080p HD and 4K adult scenes for viewers in the United States, United Kingdom, Canada, Australia, and Europe. Every video is filtered for real view demand, checked automatically against upstream deletions, and grouped into 64 core categories, 170+ long-tail compound hubs, verified pornstar archives, and a studio-indexed Japanese JAV catalog.</p><p>Nothing sits behind a signup form or app install. Switch between 4K UHD, full-length 20m+ features, European regional portals in seven languages, or Japanese studio releases in one tap, and save favorites directly in your browser.</p>`
    : `<p>${escapeHtml(localeCfg.homeDirectoryDesc)}</p>`;

  const bodyHtml = `
        <section class="lh-hero-bar lh-hero-compact">
          <div>
            <h1 class="lh-page-title">${h1Html}</h1>
            <p class="lh-page-subtitle">${subText}</p>
          </div>
          <div class="lh-stats-row lh-hero-chips">
            ${totalAlive > 0 ? `<span class="lh-stat-chip">${formattedCount}+ Verified HD</span>` : ''}
            <a href="/4k" class="lh-stat-chip lh-stat-chip-accent">4K UHD</a>
            <span class="lh-stat-chip">${escapeHtml(isEn ? 'No Signup' : (localeCfg.noSignupBadge || 'No Signup'))}</span>
          </div>
        </section>

        <nav class="lh-rail-scroll" aria-label="Featured Categories">${catRailHtml}</nav>

        <section class="lh-continue-shelf" id="lhContinueShelf" data-label="${escapeHtml(continueLabel)}" aria-label="${escapeHtml(continueLabel)}" hidden></section>

        ${renderSpotlightBento(spotlightCards, viewsWord, homeUi.playSub)}

        <div class="lh-toolbar">
          <div class="lh-filter-tabs" id="lhHomeFilters" role="tablist" aria-label="Quick Filters">
            <button type="button" class="lh-filter-btn is-active" data-ssr-default="1" data-filter-query="all" data-filter-order="latest">${escapeHtml(isEn ? 'Latest' : (localeCfg.sortOptions?.latest || 'Latest'))}</button>
            <button type="button" class="lh-filter-btn" data-filter-query="all" data-filter-order="top-weekly">${escapeHtml(isEn ? 'Featured' : (localeCfg.navBest || 'Featured'))}</button>
            <button type="button" class="lh-filter-btn" data-filter-query="4k" data-filter-order="latest">4K UHD</button>
            <button type="button" class="lh-filter-btn" data-filter-query="all" data-filter-order="longest">${escapeHtml(isEn ? 'Longest' : (localeCfg.sortOptions?.longest || 'Longest'))}</button>
            <button type="button" class="lh-filter-btn" data-filter-query="european" data-filter-order="latest">${escapeHtml(getCatLabel('european'))}</button>
            <button type="button" class="lh-filter-btn" data-filter-query="japanese" data-filter-order="latest">JAV</button>
            <button type="button" class="lh-filter-btn" data-filter-query="onlyfans" data-filter-order="latest">OnlyFans</button>
          </div>
        </div>

        <section aria-label="Latest Videos">
          <div class="lh-grid" id="lhHomeGrid" data-home-lang="${escapeHtml(lang)}">${cardsGridHtml}</div>
          <div class="lh-more-wrap">
            <button type="button" class="lh-btn lh-btn-primary" id="lhLoadMoreBtn">${escapeHtml(isEn ? 'Load More HD Videos' : (localeCfg.loadMoreLabel || 'Load More HD Videos'))}</button>
          </div>
        </section>

        <section class="lh-top-hubs-sec lh-reveal" aria-label="Top Visual Category Hubs">
          <div class="lh-hero-bar lh-rel-bar">
            <h2 class="lh-rel-h2">${topHubsHeading}</h2>
            <a href="/categories" class="lh-btn">${escapeHtml(isEn ? 'All 64 Hubs' : (localeCfg.navCategories || 'Categories'))} &rarr;</a>
          </div>
          <div class="lh-cat-grid">${topHubTilesHtml}</div>
        </section>

        ${topPerformersHtml}

        <section class="lh-section-card lh-reveal" aria-label="Category Directory and FAQ">
          <h2>${escapeHtml(dirHeading)}</h2>
          ${editorialBlockEn}
          ${homeMetricsTableHtml}
          <div class="lh-dir-grid">${dirGroupsHtml}${extraDirHtml}</div>
          <h2 class="lh-qna-h2">${escapeHtml(homeUi.qnaH2)}</h2>
          ${faqHtml}
        </section>`;

  const lcpThumb = spotlightCards[0]?.thumbnail || cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`;
  const webSiteSchema = createWebSiteSchema({ lang, url: canonicalUrl, description: pageDesc });
  const orgSchema = createOrganizationSchema();
  const webPageSchema = createWebPageSchema({
    url: canonicalUrl,
    name: pageTitle,
    description: pageDesc,
    inLanguage: lang,
    image: lcpThumb,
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
    ogImage: lcpThumb,
    preloadImageUrl: lcpThumb,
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
      pornstars: homeUi.navStars,
      jav: 'JAV',
      saved: localeCfg.navSaved || 'Saved',
    },
    footerConfig: isEn ? {} : {
      tagline: localeCfg.footerTagline,
      disclaimer: localeCfg.footerDisclaimer,
      links: localeCfg.footerLinks,
    },
    searchPlaceholder: isEn ? 'Search videos, stars, JAV codes...' : (localeCfg.searchPlaceholder || 'Search...'),
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml,
  });
}
