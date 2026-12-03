/**
 * lib/client-pages-renderer.js
 * Generates 100% static client-hydrated fallback pages (/search & /watch)
 * so custom keyword searches and uncataloged "Load More" videos work smoothly
 * with ZERO Serverless Functions, ZERO Fast Origin Transfer, and 100% Adsterra preservation.
 */

import {
  BASE_URL,
  SITE_DOMAIN,
  US_EU_CATEGORIES,
  escapeHtml,
  formatCategoryName,
  createBreadcrumbSchema,
} from './schema.js';
import { ICONS, renderPageShell } from './ui-shell.js';

export function renderSearchPage() {
  const quickHubsHtml = US_EU_CATEGORIES.slice(0, 18)
    .map(s => `<a href="/c/${escapeHtml(s)}" class="lh-cat-pill">${escapeHtml(formatCategoryName(s))}</a>`)
    .join('');

  return renderPageShell({
    lang: 'en',
    title: 'Search Free 18+ HD & 4K Videos | LustHub',
    description: `Instant HD video and category search across thousands of free 18+ US, European, and JAV streams on ${SITE_DOMAIN}.`,
    canonicalUrl: `${BASE_URL}/search`,
    robots: 'noindex, follow',
    schemas: [createBreadcrumbSchema([{ name: 'Home', url: '/' }, { name: 'Search', url: '/search' }])],
    activeNav: 'categories',
    showHeaderAd: true,
    showBottomAd: true,
    bodyHtml: `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span id="lhSearchCrumb" style="color:var(--text-secondary);">Search</span></nav>
        <section class="lh-hero-bar">
          <div>
            <h1 class="lh-page-title" id="lhSearchHeading">Search <span>18+ HD</span> Videos</h1>
            <p class="lh-page-subtitle" id="lhSearchSub">Type any niche, pornstar, or JAV studio code in the search bar above for instant live results.</p>
          </div>
          <div class="lh-stats-row">
            <span class="lh-stat-chip" id="lhSearchCountChip">Live Search</span>
            <select class="lh-select" id="lhSearchSort" aria-label="Sort search results">
              <option value="most-popular" selected>Most Popular</option>
              <option value="top-rated">Top Rated</option>
              <option value="latest">Latest</option>
              <option value="longest">Longest</option>
            </select>
          </div>
        </section>
        <nav class="lh-rail-scroll" aria-label="Popular Categories">${quickHubsHtml}</nav>
        <section id="lhSearchHubMatches" class="lh-subniche-bar" style="display:none;" aria-label="Matching Curated Hubs"></section>
        <section aria-label="Search Results">
          <div class="lh-grid" id="lhSearchGrid">
            <div class="lh-empty-box" style="grid-column:1/-1;">Enter a keyword above or choose a category hub to browse live HD streams.</div>
          </div>
          <div style="display:flex;justify-content:center;margin-top:26px;">
            <button type="button" class="lh-btn lh-btn-primary" id="lhSearchLoadMoreBtn" style="display:none;">Load More Results</button>
          </div>
        </section>
        <div class="lh-ad-slot-content ad-space" id="adBannerIngrid" style="margin:24px 0;"></div>`,
  });
}

export function renderClientWatchPage() {
  const quickHubsHtml = US_EU_CATEGORIES.slice(0, 12)
    .map(s => `<a href="/c/${escapeHtml(s)}" class="lh-dir-pill">${escapeHtml(formatCategoryName(s))}</a>`)
    .join('');

  return renderPageShell({
    lang: 'en',
    title: 'Watch Free 18+ HD Stream | LustHub',
    description: `Instant mobile-ready 1080p HD adult streaming on ${SITE_DOMAIN} with zero account signups.`,
    canonicalUrl: null,
    robots: 'noindex, follow',
    schemas: [],
    activeNav: 'home',
    showHeaderAd: true,
    showBottomAd: false,
    bodyHtml: `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/trending">Watch</a><span>/</span><span id="lhCwCrumb" style="color:var(--text-secondary);">HD Video</span></nav>
        <div class="lh-watch-layout" id="lhWatchLayout" data-client-watch="1">
          <div class="lh-watch-primary">
            <div class="lh-ad-slot-player-bar ad-space" id="playerAdTop"></div>
            <div class="lh-player-shell" id="lhCwPlayerShell">
              <div class="lh-player-facade" id="lhCwFacade" role="button" tabindex="0" aria-label="Play HD Video">
                <img id="lhCwPoster" src="/assets/icons/og-image.png" alt="HD Video Preview" fetchpriority="high" width="1280" height="720">
                <button type="button" class="lh-play-circle" aria-label="Play HD Video">${ICONS.playLg}</button>
                <span class="lh-badge-dur" id="lhCwDurBadge" style="display:none;font-size:0.84rem;padding:4px 10px;right:12px;bottom:12px;"></span>
              </div>
            </div>
            <div style="margin-top:16px;">
              <h1 class="lh-page-title" id="lhCwTitle" style="font-size:clamp(1.25rem,2.1vw,1.65rem);">Loading HD Stream...</h1>
              <div class="lh-watch-actions">
                <div class="lh-stats-row" id="lhCwStats">
                  <span class="lh-stat-chip">1080p HD</span>
                </div>
                <div class="lh-action-group">
                  <button type="button" class="lh-btn lh-theater-btn" id="lhTheaterBtn" aria-pressed="false" title="Toggle Theater Mode (T)">${ICONS.expand}<span>Theater</span></button>
                  <button type="button" class="lh-btn" id="lhCwSaveBtn" data-save-id="" aria-pressed="false">${ICONS.bookmark}<span>Save</span></button>
                  <button type="button" class="lh-btn" id="lhShareCopyBtn" data-copy-url="">${ICONS.share}<span>Share</span></button>
                </div>
              </div>
              <div class="lh-dir-pills" id="lhCwTags" style="margin:12px 0;"></div>
            </div>
            <div class="lh-ad-slot-player-bar ad-space" id="playerAdBottom"></div>
            <section class="lh-section-card" style="margin-top:20px;">
              <h2>Explore Verified US &amp; European HD Hubs</h2>
              <p>Stream thousands of pre-cached 1080p &amp; 4K releases with zero registration on ${escapeHtml(SITE_DOMAIN)}.</p>
              <div class="lh-dir-pills" style="margin-top:12px;">${quickHubsHtml}</div>
            </section>
          </div>
          <aside class="lh-watch-sidebar" aria-label="Up Next and Sponsored">
            <div class="lh-ad-slot-player-side ad-space" id="playerAdSide"></div>
            <div class="lh-section-card" style="margin-top:0;padding:16px;">
              <h2 style="font-size:0.98rem;margin-bottom:12px;">Up Next HD</h2>
              <div class="lh-upnext-list" id="lhCwUpNext">
                <div class="lh-skeleton-card"></div>
                <div class="lh-skeleton-card"></div>
              </div>
            </div>
            <div class="lh-ad-slot-player-side ad-space" id="adBannerContent"></div>
          </aside>
        </div>
        <section style="margin-top:34px;" aria-label="Related HD Videos">
          <div class="lh-hero-bar" style="margin-bottom:14px;">
            <h2 style="font-family:var(--font-display);font-size:1.3rem;font-weight:800;letter-spacing:-0.02em;">Related <span style="color:var(--accent);">HD</span> Videos</h2>
            <a href="/trending" class="lh-btn">Browse Trending &rarr;</a>
          </div>
          <div class="lh-grid" id="lhCwRelated">
            <div class="lh-skeleton-card"></div>
            <div class="lh-skeleton-card"></div>
            <div class="lh-skeleton-card"></div>
            <div class="lh-skeleton-card"></div>
          </div>
        </section>`,
  });
}
