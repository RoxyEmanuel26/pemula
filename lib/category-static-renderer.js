/**
 * lib/category-static-renderer.js
 * V4.0 Pure static Page-1 pre-renderer for all 64 Core Global EN hubs, 175+ Compound hubs,
 * and 448 Localized EU hubs (0 Vercel Function Invocations!).
 * Upgrades: Locale-differentiated regional card prioritization on EU hubs, real hubStats
 * data chips, high-CTR real-count titles, full EU UI localization, and unified Schema @graph.
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  EU_LOCALIZED_CATEGORIES,
  US_EU_CATEGORIES,
  normalizeUrl,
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
import {
  COMPOUND_BY_SLUG,
  COMPOUNDS_BY_PARENT,
  COMPOUND_HUB_DEFS,
  buildCompoundEditorial,
} from './taxonomy.js';

const EU_LOCALIZED_SET = new Set(EU_LOCALIZED_CATEGORIES);

function interpolate(pattern, vars) {
  return String(pattern || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

function roundDisplayCount(n) {
  if (n >= 1000) return Math.floor(n / 100) * 100;
  if (n >= 100) return Math.floor(n / 10) * 10;
  return n;
}

export function renderStaticCategoryPage({
  slug,
  lang = 'en',
  localeCfg = null,
  descriptions = {},
  index = {},
  allCardsById = null,
}) {
  const cleanSlug = slug;
  const isEn = lang === 'en' || !localeCfg;
  const langPrefix = isEn ? '' : `/${lang}`;
  const isCurated = Boolean(descriptions[cleanSlug]);
  const compoundDef = !isCurated ? (COMPOUND_BY_SLUG.get(cleanSlug) || null) : null;
  const compoundVerifiedCount = compoundDef ? Number(index?.compoundCounts?.[cleanSlug] || 0) : 0;
  const isActiveCompound = Boolean(compoundDef && compoundVerifiedCount >= 12);

  const englishName = compoundDef?.name || formatCategoryName(cleanSlug);
  const localeCatEntry = localeCfg?.categories?.[cleanSlug] || null;
  const categoryName = localeCatEntry?.name || englishName;
  const queryTerm = compoundDef?.query || cleanSlug.replace(/-/g, ' ');
  const canonicalUrl = normalizeUrl(`${BASE_URL}${langPrefix}/c/${cleanSlug}`);

  // Pull real pre-computed catalog statistics for this hub ([cnt, avgMin, longCnt, uhdCnt])
  const hubStat = index?.hubStats?.[cleanSlug] || null;
  const rawBucket = [...(index?.byTag?.[cleanSlug] || [])];

  // True Multilingual Differentiation: on EU locales (/de, /fr, /es, /it, /nl, /pt, /pl),
  // prioritize regional/European matches inside this category FIRST so main content differs cleanly from EN!
  let orderedBucket = rawBucket;
  if (!isEn && Array.isArray(index?.localePools?.[lang]) && index.localePools[lang].length > 0) {
    const locSet = new Set(index.localePools[lang]);
    const inLocale = [];
    const globalRest = [];
    for (const id of rawBucket) {
      if (locSet.has(id)) inLocale.push(id);
      else globalRest.push(id);
    }
    // If fewer than 6 in-category regional overlaps exist, blend 4 top regional videos + category videos
    // so Google never sees identical 24-card grids across 8 languages
    if (inLocale.length >= 4) {
      orderedBucket = [...inLocale.slice(0, 12), ...globalRest];
    } else {
      const catSet = new Set(rawBucket);
      const regionalBoost = index.localePools[lang].filter(id => !catSet.has(id)).slice(0, 4);
      orderedBucket = [...inLocale, ...regionalBoost, ...globalRest];
    }
  }

  if (orderedBucket.length < 24) {
    for (const fid of (index?.featured || [])) {
      if (orderedBucket.length >= 24) break;
      if (!orderedBucket.includes(fid)) orderedBucket.push(fid);
    }
  }

  const cards = [];
  const seen = new Set();
  for (const id of orderedBucket) {
    if (cards.length >= 24) break;
    if (seen.has(id)) continue;
    const raw = (allCardsById && allCardsById.get(id)) || index?.cards?.[id];
    if (!raw || !raw.t || !raw.th) continue;
    seen.add(id);
    cards.push({
      id,
      title: raw.t,
      slug: raw.s || slugify(raw.t, 80, id),
      thumbnail: raw.th,
      duration: Number(raw.du || 0),
      views: Number(raw.vw || 0),
      date: raw.at || '',
      nofollow: false,
    });
  }

  const totalCount = Number(hubStat?.[0] || index?.tagCounts?.[cleanSlug] || index?.compoundCounts?.[cleanSlug] || cards.length);
  const avgMin = Number(hubStat?.[1] || 0);
  const longCnt = Number(hubStat?.[2] || 0);
  const displayCount = roundDisplayCount(totalCount).toLocaleString('en-US');

  // High-CTR V5 Title Formula: Free {Cat} Porn Videos in 4K & HD ({count}+) | LustHub
  let pageTitle;
  if (!isEn) {
    const withCount = totalCount >= 20
      ? interpolate(localeCfg.categoryTitlePattern, { name: categoryName, count: displayCount, pageSuffix: '' })
      : '';
    pageTitle = withCount && withCount.length <= 65
      ? withCount
      : interpolate(localeCfg.categoryTitleFallback || localeCfg.categoryTitlePattern, { name: categoryName, count: displayCount, pageSuffix: '' });
  } else {
    const fullCandidate = totalCount >= 20
      ? `Free ${categoryName} Porn Videos in 4K & HD (${displayCount}+) | LustHub`
      : `Free ${categoryName} Porn Videos in 4K & HD | LustHub`;
    const shortCandidate = totalCount >= 20
      ? `Free ${categoryName} Porn Videos (${displayCount}+) | LustHub`
      : `Free ${categoryName} Porn Videos | LustHub`;
    pageTitle = fullCandidate.length <= 65 ? fullCandidate : shortCandidate;
  }

  const metaDesc = !isEn
    ? interpolate(localeCfg.categoryDescPattern, { name: categoryName })
    : `Watch ${totalCount >= 20 ? `${displayCount}+ verified ` : ''}${categoryName} porn videos free in 4K and 1080p HD on ${SITE_DOMAIN}. Instant US, UK, and EU playback with zero signup.`;

  const homeLabel = localeCfg?.homeBreadcrumb || 'Home';
  const videosWord = localeCfg?.videosWord || 'Videos';
  const homeHref = isEn ? '/' : `/${lang}`;
  const sponsoredLabel = isEn ? 'Sponsored' : (localeCfg.sponsoredLabel || 'Sponsored');
  const vipLabel = isEn ? '4K VIP' : (localeCfg.vipLabel || '4K VIP');

  // Sub-niches & topical silo links
  const compoundCountsMap = index?.compoundCounts || {};
  const childSubNiches = (COMPOUNDS_BY_PARENT.get(cleanSlug) || [])
    .filter(c => (compoundCountsMap[c.slug] || 0) >= 12)
    .sort((a, b) => (compoundCountsMap[b.slug] || 0) - (compoundCountsMap[a.slug] || 0))
    .slice(0, 14);

  const siblingCompounds = compoundDef
    ? COMPOUND_HUB_DEFS
        .filter(c => c.slug !== cleanSlug && c.group === compoundDef.group && (compoundCountsMap[c.slug] || 0) >= 12)
        .sort((a, b) => (compoundCountsMap[b.slug] || 0) - (compoundCountsMap[a.slug] || 0))
        .slice(0, 12)
    : [];

  const subNichePillsHtml = isActiveCompound
    ? [
        ...compoundDef.parents.map(p => `<a href="${langPrefix}/c/${escapeHtml(p)}" class="lh-dir-pill lh-pill-hi">${escapeHtml(formatCategoryName(p))} Hub</a>`),
        ...siblingCompounds.map(c => `<a href="/c/${escapeHtml(c.slug)}" class="lh-dir-pill">${escapeHtml(c.name)}</a>`),
      ].join('')
    : childSubNiches.map(c => `<a href="/c/${escapeHtml(c.slug)}" class="lh-dir-pill">${escapeHtml(c.name)}<span class="lh-pill-cnt">${compoundCountsMap[c.slug]}</span></a>`).join('');

  const crossLinksHtml = US_EU_CATEGORIES
    .filter(s => s !== cleanSlug)
    .slice(0, 16)
    .map(s => `<a href="${langPrefix}/c/${escapeHtml(s)}" class="lh-dir-pill">${escapeHtml(localeCfg?.categories?.[s]?.name || formatCategoryName(s))}</a>`)
    .join('');

  let editorial;
  if (isActiveCompound && isEn) {
    editorial = buildCompoundEditorial(compoundDef, compoundVerifiedCount, hubStat);
  } else if (!isEn) {
    const topicNote = localeCatEntry?.topic || `${categoryName} HD`;
    const baseParas = (localeCfg.editorialParagraphs || []).map(p => interpolate(p, { name: categoryName, topicNote }));
    if (localeCfg.statsSentence && totalCount > 0 && avgMin > 0) {
      baseParas.unshift(interpolate(localeCfg.statsSentence, {
        count: totalCount.toLocaleString('en-US'),
        avgMin: String(avgMin),
        longCnt: longCnt.toLocaleString('en-US'),
      }));
    }
    editorial = {
      title: interpolate(localeCfg.editorialTitlePattern, { name: categoryName }),
      paragraphs: baseParas,
      faq: (localeCfg.categoryFaqs || []).map(f => ({
        question: interpolate(f.question, { name: categoryName, topicNote }),
        answer: interpolate(f.answer, { name: categoryName, topicNote }),
      })),
    };
  } else {
    const baseEd = descriptions[cleanSlug] || {
      title: `Free ${categoryName} HD Videos & Verified Archive`,
      paragraphs: [
        `Stream verified ${categoryName} adult videos free in 1080p HD and 4K on ${SITE_DOMAIN}.`,
        'Every clip starts inside your phone, tablet, or desktop browser with zero registration or app installs.',
      ],
    };
    const paras = [...(baseEd.paragraphs || [])];
    if (totalCount >= 20 && avgMin > 0) {
      const statLine = `Current ${categoryName} archive metrics: ${totalCount.toLocaleString('en-US')} active HD streams, ${avgMin}-minute average runtime${longCnt > 0 ? `, and ${longCnt.toLocaleString('en-US')} full-length 20m+ scenes` : ''}.`;
      paras.push(statLine);
    }
    editorial = { ...baseEd, paragraphs: paras };
  }

  const normalizedFaq = Array.isArray(editorial.faq)
    ? editorial.faq.map(f => ({ question: f.question || f.q || '', answer: f.answer || f.a || '' })).filter(f => f.question && f.answer)
    : [];

  // Unified Schema.org @graph
  const graphNodes = [
    createWebPageSchema({
      type: 'CollectionPage',
      url: canonicalUrl,
      name: `${categoryName} ${videosWord}`,
      description: metaDesc,
      inLanguage: lang,
      image: cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`,
    }),
    createBreadcrumbSchema(
      [
        { name: homeLabel, url: homeHref },
        { name: `${categoryName} ${videosWord}`, url: `${langPrefix}/c/${cleanSlug}` },
      ],
      canonicalUrl
    ),
    Object.assign(
      createItemListSchema(
        `${categoryName} ${videosWord}`,
        metaDesc,
        cards.slice(0, 12).map(c => ({ title: c.title, url: `/v/${c.id}-${c.slug}`, image: c.thumbnail }))
      ),
      { inLanguage: lang }
    ),
  ];

  let faqGridHtml = '';
  if (normalizedFaq.length > 0) {
    graphNodes.push({
      '@type': 'FAQPage',
      'inLanguage': lang,
      'mainEntity': normalizedFaq.map(f => ({
        '@type': 'Question',
        'name': f.question,
        'acceptedAnswer': { '@type': 'Answer', 'text': f.answer },
      })),
    });
    faqGridHtml = `<h3 class="lh-h3">${escapeHtml(localeCfg?.faqHeading || 'Frequently Asked Questions')}</h3>${renderAccordionFaqsHtml(normalizedFaq)}`;
  }

  const sortLabels = localeCfg?.sortOptions || {
    'most-popular': 'Most Popular',
    'top-rated': 'Top Rated',
    'latest': 'Latest',
    'longest': 'Longest',
  };
  const sortOptionsHtml = ['most-popular', 'top-rated', 'latest', 'longest']
    .map(ord => `<option value="${ord}"${ord === 'most-popular' ? ' selected' : ''}>${escapeHtml(sortLabels[ord])}</option>`)
    .join('');

  const firstHalf = cards.slice(0, 12).map((c, idx) => renderVideoCard(c, idx)).join('');
  const secondHalf = cards.slice(12).map((c, idx) => renderVideoCard(c, idx + 12)).join('');
  const heroPrefix = localeCfg?.categoryHeroPrefix || 'Free ';
  const heroSuffix = localeCfg?.categoryHeroSuffix || ' Videos';
  const loadMoreLabel = localeCfg?.loadMoreLabel || 'Load More HD Videos';

  const avgChip = avgMin > 0
    ? `<span class="lh-stat-chip">${escapeHtml(isEn ? `Avg ${avgMin}m` : interpolate(localeCfg.avgRuntimePattern || 'Avg {avgMin}m', { avgMin: String(avgMin) }))}</span>`
    : '';
  const longChip = longCnt >= 5
    ? `<span class="lh-stat-chip">${escapeHtml(isEn ? `${longCnt.toLocaleString('en-US')} Full 20m+` : interpolate(localeCfg.fullMoviesPattern || '{longCnt} (20m+)', { longCnt: longCnt.toLocaleString('en-US') }))}</span>`
    : '';

  const bodyHtml = `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="${escapeHtml(homeHref)}">${escapeHtml(homeLabel)}</a><span>/</span><span class="lh-crumb-cur">${escapeHtml(categoryName)}</span></nav>
        <section class="lh-hero-bar">
          <div>
            <h1 class="lh-page-title">${escapeHtml(heroPrefix)}<span>${escapeHtml(categoryName)}</span>${escapeHtml(heroSuffix)}</h1>
            <p class="lh-page-subtitle">${escapeHtml(metaDesc)}</p>
          </div>
          <div class="lh-stats-row">
            ${totalCount > 0 ? `<span class="lh-stat-chip">${totalCount.toLocaleString('en-US')} ${escapeHtml(videosWord)}</span>` : ''}
            ${avgChip}${longChip}
            <select class="lh-select" id="lhCatSortSelect" aria-label="Sort videos">${sortOptionsHtml}</select>
          </div>
        </section>
        <nav class="lh-rail-scroll" aria-label="Related Categories">
          <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">${escapeHtml(vipLabel)}</a>${US_EU_CATEGORIES.slice(0, 18).map(s => `<a href="${langPrefix}/c/${escapeHtml(s)}" class="lh-cat-pill${s === cleanSlug ? ' is-active' : ''}">${escapeHtml(localeCfg?.categories?.[s]?.name || formatCategoryName(s))}</a>`).join('')}
        </nav>
        ${subNichePillsHtml ? `<section class="lh-subniche-bar" aria-label="Sub-Niches"><span class="lh-subniche-label">${escapeHtml(isActiveCompound ? (localeCfg?.relatedNichesLabel || 'Related Niches:') : (localeCfg?.popularNichesPattern ? interpolate(localeCfg.popularNichesPattern, { name: categoryName }) : `Popular ${categoryName} Niches:`))}</span><div class="lh-dir-pills">${subNichePillsHtml}</div></section>` : ''}
        <section aria-label="${escapeHtml(categoryName)} Video Grid">
          <div class="lh-grid" id="lhCatGrid" data-cat-query="${escapeHtml(queryTerm)}">${firstHalf}${renderNativeBannerHtml('lh-ingrid-ad', sponsoredLabel)}${secondHalf}</div>
          <div class="lh-more-wrap"><button type="button" class="lh-btn lh-btn-primary" id="lhCatLoadMoreBtn">${escapeHtml(loadMoreLabel)}</button></div>
        </section>
        <section class="lh-section-card lh-reveal">
          <h2>${escapeHtml(editorial.title)}</h2>
          ${editorial.paragraphs.map(p => `<p>${escapeHtml(p)}</p>`).join('')}
          <div class="lh-sub-wrap"><span class="lh-sub-lbl">${escapeHtml(localeCfg?.exploreHubsLabel || 'Explore Related Hubs')}</span><div class="lh-dir-pills">${crossLinksHtml}</div></div>
          ${faqGridHtml}
        </section>`;

  const lcpThumb = cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`;
  return renderPageShell({
    lang,
    title: pageTitle,
    description: metaDesc,
    canonicalUrl,
    ogType: 'website',
    ogImage: lcpThumb,
    preloadImageUrl: lcpThumb,
    robots: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    hreflangPath: EU_LOCALIZED_SET.has(cleanSlug) ? `/c/${cleanSlug}` : null,
    schemas: [buildGraphSchema(graphNodes)],
    activeNav: cleanSlug === 'japanese' ? 'jav' : (cleanSlug === '4k-uhd' ? '4k' : (cleanSlug === 'viral' ? 'trending' : 'categories')),
    navLabels: localeCfg ? {
      home: localeCfg.homeBreadcrumb || 'Home',
      uhd: localeCfg.nav4k || '4K UHD',
      trending: localeCfg.navViral || 'Viral',
      categories: localeCfg.navCategories || 'Categories',
      jav: 'JAV',
      longest: localeCfg.navLongest || 'Full Movies',
      saved: localeCfg.navSaved || 'Saved',
    } : {},
    footerConfig: localeCfg ? {
      tagline: localeCfg.footerTagline,
      disclaimer: localeCfg.footerDisclaimer,
      links: localeCfg.footerLinks,
    } : {},
    searchPlaceholder: localeCfg?.searchPlaceholder || 'Search videos, categories, JAV codes...',
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml,
  });
}
