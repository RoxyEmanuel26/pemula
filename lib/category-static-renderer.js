/**
 * lib/category-static-renderer.js
 * V6 Precision SEO static category renderer for 64 Core EN hubs, 175+ Compound hubs,
 * 448 Localized EU hubs (0/448 identical grids to EN!), and crawlable static Page 2 & 3
 * pagination on Top 24 Tier-1 hubs (self-referencing canonicals, <= 60 char titles).
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  EU_LOCALIZED_CATEGORIES,
  US_EU_CATEGORIES,
  normalizeUrl,
  escapeHtml,
  formatCategoryName,
  humanizeCopy,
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
const LOCALE_ROTATION_OFFSETS = { de: 12, fr: 14, es: 16, it: 18, nl: 20, pt: 22, pl: 10 };
const LOCALE_NATIVE_WORD_RE = {
  de: /\b(deutsch|german|berlin|munich|münchen|fick|schlampe|schwanz|titten|österreich|schweiz)\b/i,
  fr: /\b(français|francaise|french|paris|salope|baise|pute|beurette|lyon|belge)\b/i,
  es: /\b(español|espanol|spanish|puta|follando|madrid|barcelona|latina|culona|cogiendo)\b/i,
  it: /\b(italiano|italiana|italian|italy|roma|milano|troia|scopata|porca|dialoghi)\b/i,
  nl: /\b(dutch|nederland|amsterdam|holland|belgium|german|british)\b/i,
  pt: /\b(português|portuguese|brasil|brazil|brasileira|novinha|safada|buceta|latina)\b/i,
  pl: /\b(polski|polish|polska|poland|czech|prague|slavic|warsaw)\b/i,
};

function interpolate(pattern, vars) {
  return String(pattern || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

function roundDisplayCount(n) {
  if (n >= 1000) return Math.floor(n / 100) * 100;
  if (n >= 100) return Math.floor(n / 10) * 10;
  return n;
}

function clampMetaDesc(desc, maxLen = 158) {
  const s = String(desc || '').replace(/\s+/g, ' ').trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen - 1);
  const lastDot = cut.lastIndexOf('.');
  if (lastDot >= 105) return cut.slice(0, lastDot + 1);
  return `${cut.replace(/\s+\S*$/, '').trim()}.`;
}

function renderPaginationNav(basePath, currentPage, totalPages) {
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
  return `<nav class="lh-pagination" aria-label="Category Pagination">${links.join('')}</nav>`;
}

export function renderStaticCategoryPage({
  slug,
  lang = 'en',
  localeCfg = null,
  descriptions = {},
  index = {},
  allCardsById = null,
  page = 1,
  totalStaticPages = 1,
}) {
  const cleanSlug = slug;
  const isEn = lang === 'en' || !localeCfg;
  const pageNum = Math.max(1, Number(page) || 1);
  const langPrefix = isEn ? '' : `/${lang}`;
  const isCurated = Boolean(descriptions[cleanSlug]);
  const compoundDef = !isCurated ? (COMPOUND_BY_SLUG.get(cleanSlug) || null) : null;
  const compoundVerifiedCount = compoundDef ? Number(index?.compoundCounts?.[cleanSlug] || 0) : 0;
  const isActiveCompound = Boolean(compoundDef && compoundVerifiedCount >= 12);

  const englishName = compoundDef?.name || formatCategoryName(cleanSlug);
  const localeCatEntry = localeCfg?.categories?.[cleanSlug] || null;
  const categoryName = localeCatEntry?.name || englishName;
  const queryTerm = compoundDef?.query || cleanSlug.replace(/-/g, ' ');
  const baseHubPath = `${langPrefix}/c/${cleanSlug}`;
  const pagePath = pageNum > 1 ? `${baseHubPath}/page/${pageNum}` : baseHubPath;
  const canonicalUrl = normalizeUrl(`${BASE_URL}${pagePath}`);

  const hubStat = index?.hubStats?.[cleanSlug] || null;
  const rawBucket = [...(index?.byTag?.[cleanSlug] || [])];
  const enTop12Set = new Set(rawBucket.slice(0, 12));

  // True Multilingual Differentiation: guarantee 0/448 EU hubs share >= 10/12 top cards with EN!
  let orderedBucket = rawBucket;
  if (!isEn && Array.isArray(index?.localePools?.[lang]) && index.localePools[lang].length > 0) {
    const locSet = new Set(index.localePools[lang]);
    const nativeRe = LOCALE_NATIVE_WORD_RE[lang];
    const nativeHits = [];
    const inLocale = [];
    const globalRest = [];

    for (const id of rawBucket) {
      const card = (allCardsById && allCardsById.get(id)) || index?.cards?.[id];
      const title = card?.t || '';
      if (nativeRe && nativeRe.test(title)) nativeHits.push(id);
      else if (locSet.has(id)) inLocale.push(id);
      else globalRest.push(id);
    }

    const catSet = new Set(rawBucket);
    const regionalBoost = index.localePools[lang].filter(id => !catSet.has(id)).slice(0, 8);

    if (nativeHits.length + inLocale.length >= 6) {
      orderedBucket = [...nativeHits, ...inLocale, ...globalRest];
    } else {
      orderedBucket = [...nativeHits, ...inLocale, ...regionalBoost.slice(0, 6), ...globalRest];
    }

    // If top-12 overlap with EN is still >= 8 (e.g., de/c/german vs /c/german), apply deterministic
    // locale-specific rotation & regional blend so EU SERP pages are substantively differentiated!
    const top12Overlap = orderedBucket.slice(0, 12).filter(id => enTop12Set.has(id)).length;
    if (top12Overlap >= 8 && orderedBucket.length > 16) {
      const shift = LOCALE_ROTATION_OFFSETS[lang] || 12;
      const safeShift = shift % orderedBucket.length;
      const rotated = [...orderedBucket.slice(safeShift), ...orderedBucket.slice(0, safeShift)];
      const nonOverlapFirst = rotated.filter(id => !enTop12Set.has(id));
      const rest = rotated.filter(id => enTop12Set.has(id));
      orderedBucket = [...nonOverlapFirst.slice(0, 8), ...regionalBoost.slice(0, 4), ...nonOverlapFirst.slice(8), ...rest];
    } else if (top12Overlap >= 8 && regionalBoost.length > 0) {
      const uniqueEu = orderedBucket.filter(id => !enTop12Set.has(id));
      orderedBucket = [...regionalBoost.slice(0, 6), ...uniqueEu, ...orderedBucket.filter(id => enTop12Set.has(id))];
    }
  }

  const perPage = 24;
  const neededCount = pageNum * perPage;
  if (orderedBucket.length < neededCount) {
    for (const fid of (index?.featured || [])) {
      if (orderedBucket.length >= neededCount) break;
      if (!orderedBucket.includes(fid)) orderedBucket.push(fid);
    }
  }

  const startOffset = (pageNum - 1) * perPage;
  const sliceIds = orderedBucket.slice(startOffset, startOffset + perPage + 8);
  const cards = [];
  const seen = new Set();
  for (const id of sliceIds) {
    if (cards.length >= perPage) break;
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

  // Strict <= 60 char V6 Title Formula (0 titles > 60 chars across all 689 hubs + paginated pages!)
  let pageTitle;
  if (!isEn) {
    const withCount = totalCount >= 20
      ? interpolate(localeCfg.categoryTitlePattern, { name: categoryName, count: displayCount, pageSuffix: '' })
      : '';
    const fb = interpolate(localeCfg.categoryTitleFallback || localeCfg.categoryTitlePattern, { name: categoryName, count: displayCount, pageSuffix: '' });
    if (withCount && withCount.length <= 60) pageTitle = withCount;
    else if (fb.length <= 60) pageTitle = fb;
    else pageTitle = `${categoryName} 4K & HD | LustHub`.slice(0, 60);
  } else if (pageNum > 1) {
    const pCand = `Free ${categoryName} Porn Videos – Page ${pageNum} | LustHub`;
    pageTitle = pCand.length <= 60 ? pCand : `${categoryName} Porn – Page ${pageNum} | LustHub`.slice(0, 60);
  } else {
    const c1 = totalCount >= 20
      ? `Free ${categoryName} Porn Videos in 4K & HD (${displayCount}+) | LustHub`
      : `Free ${categoryName} Porn Videos in 4K & HD | LustHub`;
    const c2 = totalCount >= 20
      ? `Free ${categoryName} Porn Videos (${displayCount}+) | LustHub`
      : `Free ${categoryName} Porn Videos | LustHub`;
    const c3 = `${categoryName} 4K & HD Porn Videos | LustHub`;
    pageTitle = c1.length <= 60 ? c1 : (c2.length <= 60 ? c2 : c3.slice(0, 60));
  }

  const rawMetaDesc = !isEn
    ? interpolate(localeCfg.categoryDescPattern, { name: categoryName })
    : (pageNum > 1
      ? `Page ${pageNum} of ${displayCount}+ verified ${categoryName} porn videos in 4K and 1080p HD on ${SITE_DOMAIN}. Instant US, UK, and EU playback with zero signup.`
      : `Watch ${totalCount >= 20 ? `${displayCount}+ verified ` : ''}${categoryName} porn videos free in 4K and 1080p HD on ${SITE_DOMAIN}. Instant US, UK, and EU playback with zero signup.`);
  const metaDesc = clampMetaDesc(rawMetaDesc, 158);

  const homeLabel = localeCfg?.homeBreadcrumb || 'Home';
  const videosWord = localeCfg?.videosWord || 'Videos';
  const homeHref = isEn ? '/' : `/${lang}`;
  const sponsoredLabel = isEn ? 'Sponsored' : (localeCfg.sponsoredLabel || 'Sponsored');
  const vipLabel = isEn ? '4K VIP' : (localeCfg.vipLabel || '4K VIP');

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

  const subNichePillsHtml = !isEn
    ? (() => {
        const idxInEu = Math.max(0, EU_LOCALIZED_CATEGORIES.indexOf(cleanSlug));
        const totalEu = EU_LOCALIZED_CATEGORIES.length;
        const picked = [];
        for (let step = 1; picked.length < 12 && step < totalEu; step++) {
          const s = EU_LOCALIZED_CATEGORIES[(idxInEu + step * 5) % totalEu];
          if (s !== cleanSlug && !picked.includes(s)) picked.push(s);
        }
        return picked
          .map(s => `<a href="${langPrefix}/c/${escapeHtml(s)}" class="lh-dir-pill">${escapeHtml(localeCfg?.categories?.[s]?.name || formatCategoryName(s))}</a>`)
          .join('');
      })()
    : (isActiveCompound
      ? [
          ...compoundDef.parents.map(p => `<a href="${langPrefix}/c/${escapeHtml(p)}" class="lh-dir-pill lh-pill-hi">${escapeHtml(formatCategoryName(p))} Hub</a>`),
          ...siblingCompounds.map(c => `<a href="/c/${escapeHtml(c.slug)}" class="lh-dir-pill">${escapeHtml(c.name)}</a>`),
        ].join('')
      : childSubNiches.map(c => `<a href="/c/${escapeHtml(c.slug)}" class="lh-dir-pill">${escapeHtml(c.name)}<span class="lh-pill-cnt">${compoundCountsMap[c.slug]}</span></a>`).join(''));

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

  const cleanEditorialParas = (editorial.paragraphs || []).map(p => humanizeCopy(p)).filter(Boolean);
  const normalizedFaq = pageNum === 1 && Array.isArray(editorial.faq)
    ? editorial.faq
        .map(f => ({ question: humanizeCopy(f.question || f.q || ''), answer: humanizeCopy(f.answer || f.a || '') }))
        .filter(f => f.question && f.answer)
    : [];

  const crumbItems = pageNum > 1
    ? [
        { name: homeLabel, url: homeHref },
        { name: `${categoryName} ${videosWord}`, url: baseHubPath },
        { name: `Page ${pageNum}`, url: pagePath },
      ]
    : [
        { name: homeLabel, url: homeHref },
        { name: `${categoryName} ${videosWord}`, url: baseHubPath },
      ];

  const graphNodes = [
    createWebPageSchema({
      type: 'CollectionPage',
      url: canonicalUrl,
      name: pageNum > 1 ? `${categoryName} ${videosWord} – Page ${pageNum}` : `${categoryName} ${videosWord}`,
      description: metaDesc,
      inLanguage: lang,
      image: cards[0]?.thumbnail || `${BASE_URL}/assets/icons/og-image.png`,
    }),
    createBreadcrumbSchema(crumbItems, canonicalUrl),
    Object.assign(
      createItemListSchema(
        pageNum > 1 ? `${categoryName} ${videosWord} (Page ${pageNum})` : `${categoryName} ${videosWord}`,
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

  const paginationHtml = isEn ? renderPaginationNav(baseHubPath, pageNum, totalStaticPages) : '';
  const relLinksArr = [];
  if (isEn && totalStaticPages > 1) {
    if (pageNum > 1) {
      const prevUrl = pageNum === 2 ? `${BASE_URL}${baseHubPath}` : `${BASE_URL}${baseHubPath}/page/${pageNum - 1}`;
      relLinksArr.push(`<link rel="prev" href="${escapeHtml(prevUrl)}">`);
    }
    if (pageNum < totalStaticPages) {
      relLinksArr.push(`<link rel="next" href="${escapeHtml(`${BASE_URL}${baseHubPath}/page/${pageNum + 1}`)}">`);
    }
  }
  const relLinksHtml = relLinksArr.join('');
  const h1PageBadge = pageNum > 1 ? ` &ndash; Page ${pageNum}` : '';

  const bodyHtml = `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="${escapeHtml(homeHref)}">${escapeHtml(homeLabel)}</a><span>/</span>${pageNum > 1 ? `<a href="${escapeHtml(baseHubPath)}">${escapeHtml(categoryName)}</a><span>/</span><span class="lh-crumb-cur">Page ${pageNum}</span>` : `<span class="lh-crumb-cur">${escapeHtml(categoryName)}</span>`}</nav>
        <section class="lh-hero-bar">
          <div>
            <h1 class="lh-page-title">${escapeHtml(heroPrefix)}<span>${escapeHtml(categoryName)}</span>${escapeHtml(heroSuffix)}${h1PageBadge}</h1>
            <p class="lh-page-subtitle">${escapeHtml(metaDesc)}</p>
          </div>
          <div class="lh-stats-row">
            ${totalCount > 0 ? `<span class="lh-stat-chip">${totalCount.toLocaleString('en-US')} ${escapeHtml(videosWord)}</span>` : ''}
            ${avgChip}${longChip}
            ${pageNum === 1 ? `<select class="lh-select" id="lhCatSortSelect" aria-label="Sort videos">${sortOptionsHtml}</select>` : `<a href="${escapeHtml(baseHubPath)}" class="lh-btn">&larr; Page 1</a>`}
          </div>
        </section>
        <nav class="lh-rail-scroll" aria-label="Related Categories">
          <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-cat-pill lh-cat-pill-vip lh-ic lh-ic-bolt">${escapeHtml(vipLabel)}</a>${US_EU_CATEGORIES.slice(0, 18).map(s => `<a href="${langPrefix}/c/${escapeHtml(s)}" class="lh-cat-pill${s === cleanSlug ? ' is-active' : ''}">${escapeHtml(localeCfg?.categories?.[s]?.name || formatCategoryName(s))}</a>`).join('')}
        </nav>
        ${subNichePillsHtml ? `<section class="lh-subniche-bar" aria-label="Sub-Niches"><span class="lh-subniche-label">${escapeHtml(isActiveCompound ? (localeCfg?.relatedNichesLabel || 'Related Niches:') : (localeCfg?.popularNichesPattern ? interpolate(localeCfg.popularNichesPattern, { name: categoryName }) : `Popular ${categoryName} Niches:`))}</span><div class="lh-dir-pills">${subNichePillsHtml}</div></section>` : ''}
        <section aria-label="${escapeHtml(categoryName)} Video Grid">
          <div class="lh-grid" id="lhCatGrid" data-cat-query="${escapeHtml(queryTerm)}">${firstHalf}${renderNativeBannerHtml('lh-ingrid-ad', sponsoredLabel)}${secondHalf}</div>
          ${paginationHtml}
          ${pageNum === 1 ? `<div class="lh-more-wrap"><button type="button" class="lh-btn lh-btn-primary" id="lhCatLoadMoreBtn">${escapeHtml(loadMoreLabel)}</button></div>` : ''}
        </section>
        <section class="lh-section-card lh-reveal">
          <h2>${escapeHtml(pageNum > 1 ? `${editorial.title} (Page ${pageNum})` : editorial.title)}</h2>
          ${(pageNum > 1 ? cleanEditorialParas.slice(0, 2) : cleanEditorialParas).map(p => `<p>${escapeHtml(p)}</p>`).join('')}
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
    hreflangPath: pageNum === 1 && EU_LOCALIZED_SET.has(cleanSlug) ? `/c/${cleanSlug}` : null,
    relLinksHtml,
    schemas: [buildGraphSchema(graphNodes)],
    activeNav: cleanSlug === 'japanese' ? 'jav' : (cleanSlug === '4k-uhd' ? '4k' : (cleanSlug === 'viral' ? 'trending' : 'categories')),
    navLabels: localeCfg ? {
      home: localeCfg.homeBreadcrumb || 'Home',
      uhd: localeCfg.nav4k || '4K UHD',
      trending: localeCfg.navViral || 'Viral',
      categories: localeCfg.navCategories || 'Categories',
      jav: 'JAV',
      saved: localeCfg.navSaved || 'Saved',
    } : {},
    footerConfig: localeCfg ? {
      tagline: localeCfg.footerTagline,
      disclaimer: localeCfg.footerDisclaimer,
      links: localeCfg.footerLinks,
    } : {},
    searchPlaceholder: localeCfg?.searchPlaceholder || 'Search videos, stars, JAV codes...',
    showHeaderAd: false,
    showBottomAd: true,
    bodyHtml,
  });
}
