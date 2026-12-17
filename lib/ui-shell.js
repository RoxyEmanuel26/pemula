/**
 * lib/ui-shell.js
 * Unified V3.2 Ultra-Slim Cinema Obsidian SSR Layout Engine for LustHub.
 * Pure Dark Mode Only | Pure-CSS Vector Icons | Zero Inline Boilerplate.
 * Preserves 100% of Adsterra Popunder, Social Bar, Native Banner 4:1, Smartlink, Banners & RTA compliance.
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  LOCALE_LABELS,
  escapeHtml,
  formatDurationBadge,
  formatCompactViews,
  buildHreflangHtml,
  buildOgLocaleMetaHtml,
  buildLanguageSwitcherHtml,
} from './schema.js';

export const ADSTERRA_SMARTLINK = 'https://apiguinee.org/4/e1c2395d627677a3e5c9287579e151ea';
export const ADSTERRA_NATIVE_SCRIPT = 'https://carwheelcn.com/21/cd0dbf842c5869c64f306518743c7bad';
export const ADSTERRA_NATIVE_CONTAINER_ID = 'container-cd0dbf842c5869c64f306518743c7bad';

/**
 * Renders the official Adsterra 4:1 Native Banner block directly in HTML (1 unique container per page).
 */
export function renderNativeBannerHtml(extraClass = '', sponsoredLabel = 'Sponsored') {
  const cls = extraClass ? `lh-native-wrap ${extraClass}` : 'lh-native-wrap';
  return `<div class="${cls}"><span class="lh-native-tag">${escapeHtml(sponsoredLabel)}</span><script async fetchpriority="high" data-cfasync="false" src="${ADSTERRA_NATIVE_SCRIPT}"></script><div id="${ADSTERRA_NATIVE_CONTAINER_ID}"></div></div>`;
}

export const ICONS = {
  play: '',
  playLg: '',
  search: '',
  home: '',
  flame: '',
  grid: '',
  film: '',
  bookmark: '',
  globe: '',
  eye: '',
  expand: '',
  share: '',
};

/**
 * Safely minifies HTML outside <script> and <style> blocks to slash Deployment Storage & bandwidth.
 */
export function minifyHtml(html) {
  const parts = String(html || '').split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/gi);
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i]
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/>\s+</g, '><');
  }
  return parts.join('').trim();
}

/**
 * Renders an ultra-slim 16:9 Cinema Obsidian video card (~490 bytes, pure-CSS icons, zero duplicate attrs).
 */
export function renderVideoCard(card, idx = 0) {
  const id = escapeHtml(card.id);
  const title = escapeHtml(card.title || 'Untitled');
  const href = escapeHtml(card.href || `/v/${card.id}-${card.slug || card.id}`);
  const thumb = escapeHtml(card.thumbnail || '/assets/icons/favicon-32x32.png');
  const dur = escapeHtml(card.durationText || formatDurationBadge(card.duration));
  const views = escapeHtml(card.viewsText || formatCompactViews(card.views));
  const date = escapeHtml(String(card.date || '').slice(0, 10));
  const priorityAttr = idx < 4 ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
  const relAttr = card.nofollow ? ' rel="nofollow"' : '';
  const badgeLabel = card.badge || (/\b4k\b/i.test(card.title || '') ? '4K' : 'HD');

  return `<article class="lh-card"><div class="lh-thumb-wrap"><a href="${href}"${relAttr}><img src="${thumb}" alt="${title}" ${priorityAttr} width="320" height="180"></a><span class="lh-badge-hd">${escapeHtml(badgeLabel)}</span>${dur ? `<span class="lh-badge-dur">${dur}</span>` : ''}<button type="button" class="lh-save-btn" data-save-id="${id}" aria-label="Save"></button></div><div class="lh-card-body"><a href="${href}"${relAttr} class="lh-card-title">${title}</a><div class="lh-card-meta">${views ? `<span class="lh-meta-item lh-views">${views}</span>` : ''}${date ? `<span class="lh-meta-item">${date}</span>` : ''}</div></div></article>`;
}

/**
 * Renders the full V3 Ultra-Slim document shell (Head, Sticky Header, Adsterra Header Slot,
 * Main Content, Adsterra Footer/Content Slots, Footer, Mobile Bottom Nav, Deferred JS).
 */
export function renderPageShell(options = {}) {
  const {
    lang = 'en',
    title = `${SITE_DOMAIN} — Free 18+ HD Streaming`,
    description = `Stream trending US, European, and JAV 18+ HD videos free on ${SITE_DOMAIN}.`,
    canonicalUrl = `${BASE_URL}/`,
    ogType = 'website',
    ogImage = `${BASE_URL}/assets/icons/og-image.png`,
    ogExtraMeta = '',
    robots = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    hreflangPath = null, // '' for home, '/c/slug' for curated hubs, null to omit
    relLinksHtml = '',
    schemas = [],
    activeNav = 'home', // 'home' | 'trending' | 'categories' | 'jav' | 'saved'
    navLabels = {},
    footerConfig = {},
    searchPlaceholder = 'Search videos, categories, JAV codes...',
    showHeaderAd = false,
    showBottomAd = false,
    compactHead = false,
    showFooterLangs = true,
    headExtra = '',
    bodyHtml = '',
  } = options;

  const homeHref = lang === 'en' ? '/' : `/${lang}`;
  const currentLangMeta = LOCALE_LABELS[lang] || LOCALE_LABELS.en;
  const isDefaultOgImg = String(ogImage || '').includes('/assets/icons/og-image.png');
  const ogImgW = isDefaultOgImg ? 1200 : 640;
  const ogImgH = isDefaultOgImg ? 630 : 360;

  const labels = {
    home: navLabels.home || 'Home',
    uhd: navLabels.uhd || '4K UHD',
    trending: navLabels.trending || 'Trending',
    categories: navLabels.categories || 'Categories',
    jav: navLabels.jav || 'JAV',
    longest: navLabels.longest || 'Full Movies',
    saved: navLabels.saved || 'Saved',
  };

  const fLinks = footerConfig.links || {};
  const footerTagline = footerConfig.tagline || 'Free 18+ 4K and 1080p HD streaming across the US, UK, Canada, Australia, and Europe. Zero signup, RTA compliant.';
  const footerDisclaimer = footerConfig.disclaimer || 'All external media is owned by its respective creators.';

  const hreflangHtml = hreflangPath !== null ? buildHreflangHtml(hreflangPath) : '';
  const ogLocaleHtml = compactHead
    ? '<meta property="og:locale" content="en_US">'
    : buildOgLocaleMetaHtml(lang);

  const schemaScripts = schemas
    .filter(Boolean)
    .map(s => `<script type="application/ld+json">${JSON.stringify(s).replace(/</g, '\\u003c')}</script>`)
    .join('');

  const footerLangSwitcher = showFooterLangs ? buildLanguageSwitcherHtml(lang, hreflangPath !== null ? hreflangPath : '') : '';

  const siteVerifyMetas = compactHead
    ? '<meta name="monetag" content="c5240c8ad473e704d58388500859e307"><meta name="rating" content="RTA-5042-1996-1400-1577-RTA">'
    : '<meta name="google-site-verification" content="KqJ4iydBmKwnynnKXW38T5qhAnGlFD5UEpwvauUYnxs"><meta name="yandex-verification" content="a25cbe2b4f64ad3a"><meta name="yandex-verification" content="20d9a3f95a00883e"><meta name="monetag" content="c5240c8ad473e704d58388500859e307"><meta name="6a97888e-site-verification" content="1cd93613746bd1833ecef2a834e4e8da"><meta name="juicyads-site-verification" content="5dc740ce483c4df37680bffdf66261ad"><meta name="rating" content="RTA-5042-1996-1400-1577-RTA">';

  const iconsAndFontsHtml = compactHead
    ? `<link rel="preconnect" href="https://static-ca-cdn.eporner.com" crossorigin><link rel="icon" type="image/png" sizes="32x32" href="/assets/icons/favicon-32x32.png"><link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" media="print" onload="this.media='all'">`
    : `<link rel="preconnect" href="https://static-ca-cdn.eporner.com" crossorigin><link rel="preconnect" href="https://www.eporner.com" crossorigin><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" media="print" onload="this.media='all'"><noscript><link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet"></noscript><link rel="apple-touch-icon" sizes="180x180" href="/assets/icons/apple-touch-icon.png"><link rel="icon" type="image/png" sizes="32x32" href="/assets/icons/favicon-32x32.png"><link rel="icon" type="image/png" sizes="16x16" href="/assets/icons/favicon-16x16.png"><link rel="shortcut icon" href="/favicon.ico"><link rel="manifest" href="/assets/icons/site.webmanifest">`;

  const twitterHtml = compactHead
    ? '<meta name="twitter:card" content="summary_large_image">'
    : `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escapeHtml(title)}"><meta name="twitter:description" content="${escapeHtml(description)}"><meta name="twitter:image" content="${escapeHtml(ogImage)}">`;

  const footerLinksHtml = compactHead
    ? `<nav class="lh-footer-links" aria-label="Footer"><a href="/4k">4K UHD</a><a href="/trending">Trending</a><a href="/categories">Categories</a><a href="/jav">JAV</a><a href="https://t.me/missav_jav_english" target="_blank" rel="noopener noreferrer">Telegram</a><a href="/about">About</a><a href="/dmca">DMCA</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>`
    : `<nav class="lh-footer-links" aria-label="Footer"><a href="/4k">4K UHD</a><a href="/trending">${escapeHtml(fLinks.trending || 'Trending')}</a><a href="/top-rated">${escapeHtml(fLinks.topRated || 'Top Rated')}</a><a href="/longest">${escapeHtml(fLinks.longest || 'Longest')}</a><a href="/jav">${escapeHtml(fLinks.jav || 'JAV Index')}</a><a href="/categories">${escapeHtml(fLinks.categories || 'All Categories')}</a><a href="https://t.me/missav_jav_english" target="_blank" rel="noopener noreferrer">Telegram</a><a href="/about">${escapeHtml(fLinks.about || 'About')}</a><a href="/howto">${escapeHtml(fLinks.howto || 'How to Watch')}</a><a href="/contact">${escapeHtml(fLinks.contact || 'Contact')}</a><a href="/dmca">${escapeHtml(fLinks.dmca || 'DMCA')}</a><a href="/privacy">${escapeHtml(fLinks.privacy || 'Privacy Policy')}</a><a href="/terms">${escapeHtml(fLinks.terms || 'Terms')}</a><a href="/feed.xml">${escapeHtml(fLinks.rss || 'RSS Feed')}</a></nav>`;

  return minifyHtml(`<!DOCTYPE html>
<html lang="${escapeHtml(lang)}" prefix="og: https://ogp.me/ns#">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="content-language" content="${escapeHtml(lang)}">
${siteVerifyMetas}
<meta name="robots" content="${escapeHtml(robots)}">
<meta name="theme-color" content="#09090b">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
${canonicalUrl ? `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">` : ''}${hreflangHtml}${relLinksHtml}${compactHead ? '' : `<link rel="alternate" type="application/rss+xml" title="${escapeHtml(SITE_DOMAIN)} Latest HD Videos" href="${BASE_URL}/feed.xml">`}
${ogLocaleHtml}
<meta property="og:type" content="${escapeHtml(ogType)}">
<meta property="og:site_name" content="${escapeHtml(SITE_DOMAIN)}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
${canonicalUrl ? `<meta property="og:url" content="${escapeHtml(canonicalUrl)}">` : ''}<meta property="og:image" content="${escapeHtml(ogImage)}">
<meta property="og:image:width" content="${ogImgW}">
<meta property="og:image:height" content="${ogImgH}">
${ogExtraMeta}${twitterHtml}
<link rel="dns-prefetch" href="https://carwheelcn.com"><link rel="dns-prefetch" href="https://sufae.com"><link rel="dns-prefetch" href="https://apiguinee.org">
${iconsAndFontsHtml}
<link rel="stylesheet" href="/assets/css/lusthub-v2.css?v=212">
${schemaScripts}${headExtra}
</head>
<body>
<a href="#main-content" class="lh-skip-link">Skip to content</a>
<header class="lh-header">
  <div class="lh-container lh-header-inner">
    <a href="${escapeHtml(homeHref)}" class="lh-brand" aria-label="LustHub Home"><span class="lh-brand-mark"></span><span>Lust<span class="lh-brand-accent">Hub</span><span class="lh-brand-domain">.my.id</span></span></a>
    <nav class="lh-nav" aria-label="Primary">
      <a href="${escapeHtml(homeHref)}" class="lh-nav-link${activeNav === 'home' ? ' is-active' : ''}">${escapeHtml(labels.home)}</a>
      <a href="/4k" class="lh-nav-link${activeNav === '4k' ? ' is-active' : ''}">${escapeHtml(labels.uhd)}</a>
      <a href="/trending" class="lh-nav-link${activeNav === 'trending' ? ' is-active' : ''}">${escapeHtml(labels.trending)}</a>
      <a href="/categories" class="lh-nav-link${activeNav === 'categories' ? ' is-active' : ''}">${escapeHtml(labels.categories)}</a>
      <a href="/jav" class="lh-nav-link${activeNav === 'jav' ? ' is-active' : ''}">${escapeHtml(labels.jav)}</a>
      <a href="/longest" class="lh-nav-link">${escapeHtml(labels.longest)}</a>
      <a href="/saved" class="lh-nav-link${activeNav === 'saved' ? ' is-active' : ''}" data-saved-nav>${escapeHtml(labels.saved)} <span class="lh-badge-count" data-saved-count>0</span></a>
    </nav>
    <div class="lh-search-wrap" id="lhSearchWrap">
      <form class="lh-search-form" id="lhSearchForm" role="search">
        <span class="lh-search-icon"></span>
        <input type="search" id="lhSearchInput" class="lh-search-input" placeholder="${escapeHtml(searchPlaceholder)}" autocomplete="off" aria-label="Search">
        <span class="lh-search-kbd">/</span>
      </form>
      <div class="lh-search-dropdown" id="lhSearchDropdown" role="listbox" aria-label="Suggestions"></div>
    </div>
    <div class="lh-controls">
      <button type="button" class="lh-icon-btn lh-search-toggle lh-ic lh-ic-srch" id="lhMobileSearchBtn" aria-expanded="false" aria-controls="lhSearchWrap" aria-label="Toggle search"></button>
      <div class="lh-lang-dropdown">
        <button type="button" class="lh-icon-btn lh-ic lh-ic-globe" id="lhLangBtn" aria-expanded="false" aria-haspopup="true" aria-label="Language"><span>${escapeHtml(currentLangMeta.code)}</span></button>
        <div class="lh-lang-menu" id="lhLangMenu" role="menu" data-lang="${escapeHtml(lang)}" data-hp="${escapeHtml(hreflangPath ?? '')}"></div>
      </div>
    </div>
  </div>
</header>
${showHeaderAd ? '<div class="lh-ad-band"><div class="lh-container"><div class="lh-ad-slot-header ad-space" id="adBannerHeader"></div></div></div>' : ''}
<main class="lh-main" id="main-content"><div class="lh-container">${bodyHtml}${showBottomAd ? '<div class="lh-ad-slot-content ad-space" id="adBannerContent"></div>' : ''}</div></main>
<footer class="lh-footer">
  <div class="lh-container">
    <div class="lh-footer-top">
      <div>
        <a href="${escapeHtml(homeHref)}" class="lh-brand lh-ft-brand"><span class="lh-brand-mark"></span><span>Lust<span class="lh-brand-accent">Hub</span></span></a>
        <p class="lh-ft-tag">${escapeHtml(footerTagline)}</p>
      </div>
      <div class="lh-footer-right">${footerLangSwitcher}${footerLinksHtml}</div>
    </div>
    <div class="lh-footer-copy">
      <span>&copy; 2026 ${escapeHtml(SITE_DOMAIN)} &bull; 18+ &bull; RTA-5042-1996-1400-1577-RTA</span>
      <span>${escapeHtml(footerDisclaimer)}</span>
    </div>
  </div>
</footer>
<nav class="lh-mobile-nav" aria-label="Mobile Navigation">
  <div class="lh-mobile-nav-inner">
    <a href="${escapeHtml(homeHref)}" class="lh-mobile-nav-item lh-mn-h${activeNav === 'home' ? ' is-active' : ''}"><span>${escapeHtml(labels.home)}</span></a>
    <a href="/4k" class="lh-mobile-nav-item lh-mn-4k${activeNav === '4k' ? ' is-active' : ''}"><span>4K</span></a>
    <a href="/trending" class="lh-mobile-nav-item lh-mn-t${activeNav === 'trending' ? ' is-active' : ''}"><span>${escapeHtml(labels.trending)}</span></a>
    <a href="/categories" class="lh-mobile-nav-item lh-mn-c${activeNav === 'categories' ? ' is-active' : ''}"><span>${escapeHtml(labels.categories)}</span></a>
    <a href="/saved" class="lh-mobile-nav-item lh-mn-s${activeNav === 'saved' ? ' is-active' : ''}"><span>${escapeHtml(labels.saved)}</span></a>
  </div>
</nav>
<script src="/assets/js/app-v2.js?v=212" defer></script>
<script src="/assets/js/ad-manager.min.js?v=212" defer></script>
<script src="/assets/js/analytics.min.js?v=212" defer></script>
<script data-cfasync="false" src="https://sufae.com/1/c47178ac0d23a0bd87322accefde9fc7"></script>
<script data-cfasync="false" src="https://carwheelcn.com/14/88d720634f18389c613c9ccab28cea5f"></script>
</body>
</html>`);
}
