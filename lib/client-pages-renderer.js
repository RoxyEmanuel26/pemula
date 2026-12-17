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
import { renderPageShell, ADSTERRA_SMARTLINK, renderNativeBannerHtml } from './ui-shell.js';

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
    showHeaderAd: false,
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
        ${renderNativeBannerHtml('lh-native-watch')}`,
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
    showHeaderAd: false,
    showBottomAd: false,
    bodyHtml: `
        <nav class="lh-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/trending">Watch</a><span>/</span><span id="lhCwCrumb" class="lh-crumb-cur">HD Video</span></nav>
        <div class="lh-watch-layout" id="lhWatchLayout" data-client-watch="1">
          <div class="lh-watch-primary">
            <div class="lh-player-shell" id="lhCwPlayerShell">
              <div class="lh-player-facade" id="lhCwFacade" role="button" tabindex="0" aria-label="Play HD Video">
                <img id="lhCwPoster" src="/assets/icons/og-image.png" alt="HD Video Preview" fetchpriority="high" width="1280" height="720">
                <button type="button" class="lh-play-circle" aria-label="Play HD Video"></button>
                <div class="lh-facade-bar"><span class="lh-facade-pill">1080p HD &bull; Instant Play</span><span class="lh-badge-dur lh-p-dur" id="lhCwDurBadge" style="display:none;"></span></div>
              </div>
            </div>
            <div class="lh-w-head">
              <h1 class="lh-page-title lh-w-title" id="lhCwTitle">Loading HD Stream...</h1>
              <div class="lh-watch-actions">
                <div class="lh-stats-row" id="lhCwStats">
                  <span class="lh-stat-chip">1080p HD</span>
                </div>
                <div class="lh-action-group">
                  <button type="button" class="lh-btn lh-theater-btn lh-ic lh-ic-exp" id="lhTheaterBtn" aria-pressed="false" title="Toggle Theater Mode (T)"><span>Theater</span></button>
                  <button type="button" class="lh-btn lh-ic lh-ic-bm" id="lhCwSaveBtn" data-save-id="" aria-pressed="false"><span>Save</span></button>
                  <button type="button" class="lh-btn lh-ic lh-ic-shr" id="lhShareCopyBtn" data-copy-url=""><span>Share</span></button>
                </div>
              </div>
              <div class="lh-watch-cta-bar">
                <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-btn lh-btn-primary lh-ic lh-ic-dl"><span>Download HD</span></a>
                <a href="${ADSTERRA_SMARTLINK}" target="_blank" rel="noopener noreferrer sponsored" class="lh-btn lh-btn-4k lh-ic lh-ic-bolt"><span>Fast 4K Server</span></a>
                <a href="/trending" id="lhCwNextBtn" class="lh-btn lh-btn-next lh-ic lh-ic-next"><span>Next Video</span></a>
              </div>
              <div class="lh-dir-pills" id="lhCwTags" style="margin:12px 0;"></div>
            </div>
            ${renderNativeBannerHtml('lh-native-watch')}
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
            <a href="https://t.me/missav_jav_english" target="_blank" rel="noopener noreferrer" class="lh-tg-link">Join Telegram: JAV &amp; Viral Videos &rarr;</a>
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
