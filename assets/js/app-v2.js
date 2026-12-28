/**
 * LustHub V2.2 — Deferred Zero-Dependency Interactive Client Engine
 * Handles: Pure dark mode lock, Language switcher, Command Search + Autocomplete,
 * Zero-Login Favorites & Watch History (Navboost retention), Quick Filters,
 * Cinema Theater Mode & Facade Playback.
 */
(function () {
  'use strict';

  const FAVORITES_KEY = 'lh_v2_favorites';
  const HISTORY_KEY = 'lh_v2_history';

  const LOCALE_MATCH = window.location.pathname.match(/^\/(de|fr|es|it|nl|pt|pl)(\/|$)/i);
  const LOCALE_PREFIX = LOCALE_MATCH ? '/' + LOCALE_MATCH[1].toLowerCase() : '';

  const QUICK_CATEGORIES = [
    'milf', 'blonde', 'brunette', 'latina', 'ebony', 'amateur', 'pov', 'onlyfans',
    'european', 'british', 'german', 'french', 'spanish', 'italian', 'czech', 'russian',
    'stepmom', 'stepsis', 'massage', 'casting', 'squirt', 'deepthroat', 'bbw', 'college',
    'big-tits', 'big-ass', 'pawg', 'anal', 'double-penetration', 'blowjob', 'handjob',
    'cumshot', 'hardcore', 'lesbian', 'threesome', 'group-sex', 'creampie', 'interracial',
    'hotwife', 'cuckold', 'pornstar', 'solo', 'lingerie', 'redhead', '4k-uhd', 'cosplay',
    'public', 'japanese', 'asian', 'indian', 'korean', 'homemade', 'mature', 'outdoor', 'viral',
  ];

  function slugify(str) {
    return String(str || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatLabel(slug) {
    const upper = new Set(['milf', 'pov', 'bbw', 'pawg', '4k', 'uhd', 'jav', 'hd']);
    if (slug === 'onlyfans') return 'OnlyFans';
    if (slug === '4k-uhd') return '4K UHD';
    return slug.split('-').map(w => upper.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  // ─── 1. ENFORCE PURE DARK MODE (Clean any legacy light preference) ───
  function enforceDarkMode() {
    document.documentElement.removeAttribute('data-theme');
    try { localStorage.removeItem('lusthub_theme'); } catch {}
    document.cookie = 'lusthub_theme=;path=/;max-age=0;SameSite=Lax';
  }

  // ─── 2. ZERO-LOGIN RETENTION STORE (FAVORITES + HISTORY) ───
  function readList(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }

  function writeList(key, list) {
    try { localStorage.setItem(key, JSON.stringify(list)); } catch {}
  }

  const Store = {
    getFavorites() { return readList(FAVORITES_KEY); },
    getHistory() { return readList(HISTORY_KEY); },
    isSaved(id) { return this.getFavorites().some(item => item.id === id); },
    toggleFavorite(item) {
      if (!item || !item.id) return false;
      const list = this.getFavorites();
      const idx = list.findIndex(x => x.id === item.id);
      let saved;
      if (idx >= 0) {
        list.splice(idx, 1);
        saved = false;
      } else {
        list.unshift({
          id: item.id,
          title: item.title || 'Untitled',
          href: item.href || `/v/${item.id}`,
          thumb: item.thumb || '',
          duration: item.duration || '',
          savedAt: Date.now(),
        });
        saved = true;
      }
      writeList(FAVORITES_KEY, list.slice(0, 120));
      syncSavedUI();
      return saved;
    },
    recordHistory(item) {
      if (!item || !item.id) return;
      const list = this.getHistory().filter(x => x.id !== item.id);
      list.unshift({
        id: item.id,
        title: item.title || 'Untitled',
        href: item.href || `/v/${item.id}`,
        thumb: item.thumb || '',
        duration: item.duration || '',
        watchedAt: Date.now(),
      });
      writeList(HISTORY_KEY, list.slice(0, 80));
    },
  };
  window.LustHubStore = Store;

  function syncSavedUI() {
    const favs = Store.getFavorites();
    const favIds = new Set(favs.map(x => x.id));
    document.querySelectorAll('[data-saved-count]').forEach(el => {
      el.textContent = String(favs.length);
      el.classList.toggle('has-items', favs.length > 0);
    });
    document.querySelectorAll('[data-save-id]').forEach(btn => {
      const id = btn.getAttribute('data-save-id');
      const active = favIds.has(id);
      btn.classList.toggle('is-saved', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  // ─── 3. LANGUAGE DROPDOWN (Dynamic Client Population — Saves 11+ MB Static HTML!) ───
  const LANG_ITEMS = [
    ['en', 'English', 'EN'],
    ['de', 'Deutsch', 'DE'],
    ['fr', 'Fran\u00e7ais', 'FR'],
    ['es', 'Espa\u00f1ol', 'ES'],
    ['it', 'Italiano', 'IT'],
    ['nl', 'Nederlands', 'NL'],
    ['pt', 'Portugu\u00eas', 'PT'],
    ['pl', 'Polski', 'PL'],
  ];

  function initLangDropdown() {
    const btn = document.getElementById('lhLangBtn');
    const menu = document.getElementById('lhLangMenu');
    if (!btn || !menu) return;

    function ensureLangOptions() {
      if (menu.children.length > 0) return;
      const activeLang = (menu.getAttribute('data-lang') || 'en').toLowerCase();
      const hp = menu.getAttribute('data-hp') || '';
      menu.innerHTML = LANG_ITEMS.map(([code, name, short]) => {
        const href = code === 'en' ? (hp === '/c/4k-uhd' ? '/4k' : (hp || '/')) : `/${code}${hp}`;
        const active = code === activeLang;
        return `<a href="${escapeHtml(href)}" hreflang="${code}" class="lh-lang-option${active ? ' is-active' : ''}"${active ? ' aria-current="page"' : ''}><span>${escapeHtml(name)}</span><span class="lh-lang-code">${short}</span></a>`;
      }).join('');
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      ensureLangOptions();
      const open = menu.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', () => {
      if (menu.classList.contains('is-open')) {
        menu.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // ─── 4. COMMAND SEARCH + ZERO-INVOCATION STATIC AUTOCOMPLETE ───
  let sharedSuggestPromise = null;
  let sharedSuggestData = null;

  function loadSharedSuggest() {
    if (sharedSuggestData) return Promise.resolve(sharedSuggestData);
    if (!sharedSuggestPromise) {
      sharedSuggestPromise = fetch('/assets/data/suggest.json?v=300')
        .then(r => (r.ok ? r.json() : null))
        .then(d => { sharedSuggestData = d; return d; })
        .catch(() => null);
    }
    return sharedSuggestPromise;
  }

  function findExactStaticHub(rawQuery) {
    const s = slugify(rawQuery);
    if (!s) return null;
    if (sharedSuggestData && Array.isArray(sharedSuggestData.h)) {
      const match = sharedSuggestData.h.find(h => h[0] === s);
      if (match) return (!LOCALE_PREFIX && match[0] === '4k-uhd') ? '/4k' : `${LOCALE_PREFIX && !match[3] ? LOCALE_PREFIX : ''}/c/${match[0]}`;
    }
    if (sharedSuggestData && Array.isArray(sharedSuggestData.p)) {
      const pMatch = sharedSuggestData.p.find(p => p[0] === s);
      if (pMatch) return `/pornstar/${pMatch[0]}`;
    }
    if (sharedSuggestData && Array.isArray(sharedSuggestData.j)) {
      const jMatch = sharedSuggestData.j.find(j => j[0] === s);
      if (jMatch) return `/jav/${jMatch[0]}`;
    }
    if (QUICK_CATEGORIES.includes(s)) return `${LOCALE_PREFIX}/c/${s}`;
    return null;
  }

  function initSearch() {
    const form = document.getElementById('lhSearchForm');
    const input = document.getElementById('lhSearchInput');
    const dropdown = document.getElementById('lhSearchDropdown');
    if (!form || !input || !dropdown) return;

    function queryLocalSuggest(rawQ) {
      const q = rawQ.trim().toLowerCase();
      if (!sharedSuggestData || q.length < 2) return null;
      const hubs = [];
      for (const p of (sharedSuggestData.p || [])) {
        if (p[0].includes(q) || p[1].toLowerCase().includes(q)) {
          hubs.push({ title: p[1], href: `/pornstar/${p[0]}`, badge: `STAR ${p[2]}` });
          if (hubs.length >= 3) break;
        }
      }
      for (const j of (sharedSuggestData.j || [])) {
        if (j[0] === q || j[1].toLowerCase().includes(q)) {
          hubs.push({ title: `${j[1]} JAV Studio`, href: `/jav/${j[0]}`, badge: `JAV ${j[2]}` });
          if (hubs.length >= 5) break;
        }
      }
      for (const h of (sharedSuggestData.h || [])) {
        if (h[0].includes(q) || h[1].toLowerCase().includes(q)) {
          const hubHref = (!LOCALE_PREFIX && h[0] === '4k-uhd') ? '/4k' : `${LOCALE_PREFIX && !h[3] ? LOCALE_PREFIX : ''}/c/${h[0]}`;
          hubs.push({ title: h[1], href: hubHref, badge: String(h[2] || 'HUB') });
          if (hubs.length >= 7) break;
        }
      }
      const items = [];
      const qCompact = q.replace(/[-\s]+/g, '');
      for (const v of (sharedSuggestData.v || [])) {
        const tLow = v[1].toLowerCase();
        if (tLow.includes(q) || (qCompact.length >= 4 && tLow.replace(/[-\s]+/g, '').includes(qCompact))) {
          items.push({ title: v[1], href: `/v/${v[0]}-${v[2]}`, badge: v[3] || 'HD' });
          if (items.length >= 6) break;
        }
      }
      return { hubs, items };
    }

    function renderSuggestions(query, remoteData) {
      const q = query.trim().toLowerCase();
      if (!q) {
        dropdown.classList.remove('is-open');
        dropdown.innerHTML = '';
        return;
      }
      const remoteHubs = Array.isArray(remoteData?.hubs) ? remoteData.hubs : [];
      const remoteItems = Array.isArray(remoteData?.items) ? remoteData.items : [];

      let html = '';
      if (remoteHubs.length > 0) {
        html += '<div class="lh-suggest-group-label">Categories &amp; Niches</div>';
        html += remoteHubs.slice(0, 6).map(h =>
          `<a class="lh-suggest-item" href="${escapeHtml(h.href)}"><span>${escapeHtml(h.title)}</span><span class="lh-suggest-tag">${escapeHtml(h.badge || 'HUB')}</span></a>`
        ).join('');
      } else {
        const catMatches = QUICK_CATEGORIES
          .filter(s => s.includes(q) || s.replace(/-/g, ' ').includes(q))
          .slice(0, 5);
        if (catMatches.length > 0) {
          html += '<div class="lh-suggest-group-label">Categories</div>';
          html += catMatches.map(s =>
            `<a class="lh-suggest-item" href="${LOCALE_PREFIX}/c/${encodeURIComponent(s)}"><span>${escapeHtml(formatLabel(s))}</span><span class="lh-suggest-tag">HUB</span></a>`
          ).join('');
        }
      }
      if (remoteItems.length > 0) {
        html += '<div class="lh-suggest-group-label">Videos</div>';
        html += remoteItems.slice(0, 6).map(v =>
          `<a class="lh-suggest-item" href="${escapeHtml(v.href)}"><span>${escapeHtml(v.title)}</span><span class="lh-suggest-tag">${escapeHtml(v.badge || 'HD')}</span></a>`
        ).join('');
      }
      const trimmed = query.trim();
      if (trimmed) {
        const exactHub = findExactStaticHub(trimmed);
        const searchHref = exactHub || `/search?q=${encodeURIComponent(trimmed)}`;
        html += `<a class="lh-suggest-item" href="${escapeHtml(searchHref)}"><span>Search &ldquo;${escapeHtml(trimmed)}&rdquo;</span><span class="lh-suggest-tag">GO</span></a>`;
      }
      dropdown.innerHTML = html;
      dropdown.classList.add('is-open');
    }

    input.addEventListener('focus', () => { loadSharedSuggest(); }, { once: true });

    input.addEventListener('input', () => {
      const val = input.value;
      if (sharedSuggestData) {
        renderSuggestions(val, queryLocalSuggest(val));
        return;
      }
      renderSuggestions(val, null);
      if (val.trim().length >= 2) {
        loadSharedSuggest().then(() => {
          if (input.value === val) renderSuggestions(val, queryLocalSuggest(val));
        });
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = input.value.trim();
      if (!raw) return;
      const exactHub = findExactStaticHub(raw);
      window.location.href = exactHub || `/search?q=${encodeURIComponent(raw)}`;
    });

    document.addEventListener('click', (e) => {
      if (!form.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.classList.remove('is-open');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        const wrap = document.getElementById('lhSearchWrap');
        const toggle = document.getElementById('lhMobileSearchBtn');
        if (wrap && window.innerWidth <= 639) {
          wrap.classList.add('is-mobile-open');
          if (toggle) toggle.setAttribute('aria-expanded', 'true');
        }
        input.focus();
      } else if (e.key === 'Escape') {
        dropdown.classList.remove('is-open');
        const wrap = document.getElementById('lhSearchWrap');
        const toggle = document.getElementById('lhMobileSearchBtn');
        if (wrap) wrap.classList.remove('is-mobile-open');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
        input.blur();
      }
    });

    // Spacious Phone Header Search Drawer Toggle (<= 639px)
    const mobileSearchBtn = document.getElementById('lhMobileSearchBtn');
    const searchWrap = document.getElementById('lhSearchWrap');
    if (mobileSearchBtn && searchWrap) {
      mobileSearchBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = searchWrap.classList.toggle('is-mobile-open');
        mobileSearchBtn.setAttribute('aria-expanded', String(open));
        if (open) {
          loadSharedSuggest();
          setTimeout(() => input.focus(), 40);
        } else {
          dropdown.classList.remove('is-open');
        }
      });
      document.addEventListener('click', (e) => {
        if (searchWrap.classList.contains('is-mobile-open') && !searchWrap.contains(e.target) && !mobileSearchBtn.contains(e.target)) {
          searchWrap.classList.remove('is-mobile-open');
          mobileSearchBtn.setAttribute('aria-expanded', 'false');
          dropdown.classList.remove('is-open');
        }
      });
    }
  }

  // ─── 4B. CONTINUE WATCHING SHELF (Zero HTML bloat, Navboost Return-Visit Retention) ───
  function initContinueWatching() {
    const shelf = document.getElementById('lhContinueShelf');
    if (!shelf) return;
    const hist = Store.getHistory().slice(0, 6);
    if (!hist.length) return;
    const label = shelf.getAttribute('data-label') || 'Continue Watching';
    const itemsHtml = hist.map(item => {
      const title = escapeHtml(item.title || 'Untitled');
      const href = escapeHtml(item.href || `/v/${item.id}`);
      const thumb = escapeHtml(item.thumb || '/assets/icons/favicon-32x32.png');
      const dur = escapeHtml(item.duration || '');
      return `<a href="${href}" class="lh-continue-card"><div class="lh-spot-thumb"><img src="${thumb}" alt="${title}" loading="lazy" width="212" height="119">${dur ? `<span class="lh-badge-dur lh-u-dur">${dur}</span>` : ''}</div><span class="lh-spot-title">${title}</span></a>`;
    }).join('');
    shelf.innerHTML = `<div class="lh-continue-head"><h2>${escapeHtml(label)}</h2><a href="/saved">View History &rarr;</a></div><div class="lh-continue-rail">${itemsHtml}</div>`;
    shelf.hidden = false;
  }

  // ─── 5. HOME QUICK-FILTER CHIPS & ZERO-CLS LIVE LOAD MORE ───
  function buildClientWatchHref(id, title) {
    const s = slugify(title) || id;
    return `/watch?id=${encodeURIComponent(id)}&t=${encodeURIComponent(s)}`;
  }

  function renderCardHtml(v) {
    const title = escapeHtml(v.title || 'Untitled');
    const href = v.href || buildClientWatchHref(v.id, v.title);
    const thumb = escapeHtml(v.thumb || '/assets/icons/favicon-32x32.png');
    const dur = escapeHtml(v.duration || '');
    const views = escapeHtml(v.views || '');
    const date = escapeHtml(v.date || '');
    const saved = Store.isSaved(v.id);
    const relAttr = v.nofollow ? ' rel="nofollow"' : '';
    return `<article class="lh-card"><div class="lh-thumb-wrap"><a href="${escapeHtml(href)}"${relAttr}><img src="${thumb}" alt="${title}" loading="lazy" decoding="async" width="320" height="180"></a><span class="lh-badge-hd">${/\b4k\b/i.test(v.title || '') ? '4K' : 'HD'}</span>${dur ? `<span class="lh-badge-dur">${dur}</span>` : ''}<button type="button" class="lh-save-btn${saved ? ' is-saved' : ''}" data-save-id="${escapeHtml(v.id)}" aria-label="Save" aria-pressed="${saved}"></button></div><div class="lh-card-body"><a href="${escapeHtml(href)}"${relAttr} class="lh-card-title">${title}</a><div class="lh-card-meta">${views ? `<span class="lh-meta-item lh-views">${views}</span>` : ''}${date ? `<span class="lh-meta-item">${date}</span>` : ''}</div></div></article>`;
  }

  function formatCompactViews(n) {
    const num = parseInt(String(n || '0').replace(/\D/g, ''), 10) || 0;
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1_000) return (num / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
    return num > 0 ? String(num) : '';
  }

  function reinsertNativeBanner(targetGrid, nativeWrap) {
    if (!nativeWrap || !targetGrid) return;
    const cards = targetGrid.querySelectorAll('.lh-card');
    if (cards.length >= 12) cards[11].after(nativeWrap);
    else if (cards.length > 0) targetGrid.appendChild(nativeWrap);
  }

  const LIVE_BLOCK_RE = /\b(info\s+in\s+bio|link\s+in\s+bio|telegram|t\.me\/|wa\.me\/|whatsapp|callboy|contact\s+me\s+for\s+sex|bokep|ngentot|ngentod|memek|kontol|colmek|cantik|ojol|janda|bhabhi|chudai|deshi|pinay|kantutan|dit\s+nhau|sub\s+thai|underage|child|loli|shota|preteen|minor|school\s?girls?|smp|bocil)\b|https?:\/\//i;
  const LIVE_BOT_UA_RE = /bot|crawl|spider|slurp|lighthouse|pagespeed|google|bing|yandex|duckduck|applebot|headless/i;
  const LOCALE_LIVE_QUERY = { de: 'german', fr: 'french', es: 'spanish', it: 'italian', nl: 'european', pt: 'latina', pl: 'czech' };

  function isCleanLiveVideo(v) {
    if (!v || !v.id) return false;
    const title = String(v.title || '').trim();
    if (title.length < 14 || LIVE_BLOCK_RE.test(title)) return false;
    if (/(?:^|\s)[A-Za-z]\s+[A-Za-z]\s+[A-Za-z]\s+[A-Za-z]\s+[A-Za-z](?:\s|$)/.test(title)) return false;
    if (/[\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/.test(title)) return false;
    const durSec = Number(v.length_sec || 0);
    if (durSec > 0 && durSec < 120) return false;
    const thumb = v.default_thumb?.src || v.thumbs?.[0]?.src || '';
    if (!thumb) return false;
    return true;
  }

  function mapLiveVideo(v) {
    return {
      id: v.id,
      title: String(v.title || 'Untitled').replace(/\s+/g, ' ').trim(),
      href: buildClientWatchHref(v.id, v.title),
      thumb: v.default_thumb?.src || v.thumbs?.[0]?.src || '',
      duration: v.length_min || '',
      views: formatCompactViews(v.views),
      date: (v.added || '').slice(0, 10),
      nofollow: true,
    };
  }

  function updateSpotlightFromLive(spotlightEl, items) {
    if (!spotlightEl || !Array.isArray(items) || items.length < 5) return;
    const viewsWord = spotlightEl.getAttribute('data-views-word') || 'views';
    const hero = items[0];
    const side = items.slice(1, 5);
    const heroLink = spotlightEl.querySelector('.lh-spot-hero');
    const railEl = spotlightEl.querySelector('.lh-spot-rail');
    if (railEl) {
      railEl.innerHTML = side.map(c =>
        `<a href="${escapeHtml(c.href)}" rel="nofollow" class="lh-spot-item"><div class="lh-spot-thumb"><img src="${escapeHtml(c.thumb)}" alt="${escapeHtml(c.title)}" loading="lazy" decoding="async" width="240" height="135">${c.duration ? `<span class="lh-badge-dur lh-u-dur">${escapeHtml(c.duration)}</span>` : ''}</div><div class="lh-spot-meta"><span class="lh-spot-title">${escapeHtml(c.title)}</span>${c.views ? `<span class="lh-spot-views lh-views">${escapeHtml(c.views)} ${escapeHtml(viewsWord)}</span>` : ''}</div></a>`
      ).join('');
    }
    if (heroLink && hero.thumb) {
      const pre = new Image();
      pre.onload = () => {
        heroLink.href = hero.href;
        heroLink.setAttribute('rel', 'nofollow');
        const img = heroLink.querySelector('.lh-spot-hero-media img');
        if (img) { img.src = hero.thumb; img.alt = hero.title; }
        const durEl = heroLink.querySelector('.lh-spot-dur');
        if (durEl && hero.duration) durEl.textContent = hero.duration;
        const titleEl = heroLink.querySelector('.lh-spot-hero-title');
        if (titleEl) titleEl.textContent = hero.title;
        const subEl = heroLink.querySelector('.lh-spot-hero-sub');
        if (subEl) subEl.innerHTML = `${escapeHtml(hero.views || 'New')} ${hero.views ? escapeHtml(viewsWord) : ''} &bull; Play Free in HD`;
      };
      pre.src = hero.thumb;
    }
  }

  function initHomeFilters() {
    const grid = document.getElementById('lhHomeGrid');
    const filterBar = document.getElementById('lhHomeFilters');
    const loadMoreBtn = document.getElementById('lhLoadMoreBtn');
    const spotlightEl = document.getElementById('lhSpotlight');
    if (!grid) return;

    const homeLang = (grid.getAttribute('data-home-lang') || 'en').toLowerCase();
    const defaultQuery = LOCALE_LIVE_QUERY[homeLang] || 'all';
    const nativeWrap = grid.querySelector('.lh-native-wrap');
    let latestCardsHtml = [...grid.querySelectorAll('.lh-card')].map(el => el.outerHTML).join('');
    let activeQuery = defaultQuery;
    let activeOrder = 'latest';
    let currentPage = 1;

    async function fetchLiveVideos(query, order, page, append) {
      if (!append) {
        if (nativeWrap && nativeWrap.parentNode === grid) nativeWrap.remove();
        grid.innerHTML = Array.from({ length: 12 }, () => '<div class="lh-skeleton-card"></div>').join('');
      }
      try {
        const url = `https://www.eporner.com/api/v2/video/search/?query=${encodeURIComponent(query)}&per_page=36&page=${page}&order=${encodeURIComponent(order)}&thumbsize=big&gay=0&lq=1&format=json`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(res.status);
        const data = await res.json();
        const items = (data.videos || []).filter(isCleanLiveVideo).slice(0, 24).map(mapLiveVideo);
        const html = items.map(renderCardHtml).join('');
        if (append) grid.insertAdjacentHTML('beforeend', html);
        else {
          grid.innerHTML = html || '<div class="lh-empty-box">No videos found for this filter.</div>';
          reinsertNativeBanner(grid, nativeWrap);
        }
        syncSavedUI();
      } catch {
        if (!append) {
          grid.innerHTML = latestCardsHtml;
          reinsertNativeBanner(grid, nativeWrap);
        }
      }
    }

    // Live Daily Auto-Freshness for human visitors (0 Vercel usage, 0 CLS, skipped for search crawlers!)
    if (!LIVE_BOT_UA_RE.test(navigator.userAgent || '')) {
      const todayKey = new Date().toISOString().slice(0, 10);
      const cacheKey = `lh_daily_home_v1:${todayKey}:${homeLang}`;
      const applyDailyItems = (items) => {
        if (!Array.isArray(items) || items.length < 12) return;
        const spotItems = items.slice(0, 5);
        const gridItems = items.slice(5, 29);
        updateSpotlightFromLive(spotlightEl, spotItems);
        const freshHtml = gridItems.map(renderCardHtml).join('');
        latestCardsHtml = freshHtml;
        if (activeOrder === 'latest' && currentPage === 1) {
          if (nativeWrap && nativeWrap.parentNode === grid) nativeWrap.remove();
          grid.innerHTML = freshHtml;
          reinsertNativeBanner(grid, nativeWrap);
          syncSavedUI();
        }
      };

      let cached = null;
      try {
        const raw = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
        if (raw && (Date.now() - raw.ts) < 2700000 && Array.isArray(raw.items) && raw.items.length >= 12) {
          cached = raw.items;
        }
      } catch {}

      if (cached) {
        applyDailyItems(cached);
      } else {
        const liveUrl = `https://www.eporner.com/api/v2/video/search/?query=${encodeURIComponent(defaultQuery)}&per_page=48&page=1&order=latest&thumbsize=big&gay=0&lq=1&format=json`;
        fetch(liveUrl)
          .then(r => (r.ok ? r.json() : null))
          .then(data => {
            if (!data || !Array.isArray(data.videos)) return;
            const seenIds = new Set();
            const clean = [];
            for (const v of data.videos) {
              if (!isCleanLiveVideo(v) || seenIds.has(v.id)) continue;
              seenIds.add(v.id);
              clean.push(mapLiveVideo(v));
              if (clean.length >= 29) break;
            }
            if (clean.length >= 12) {
              try { sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), items: clean })); } catch {}
              applyDailyItems(clean);
            }
          })
          .catch(() => {});
      }
    }

    if (filterBar) {
      filterBar.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-filter-query]');
        if (!btn) return;
        filterBar.querySelectorAll('.lh-filter-btn').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        const q = btn.getAttribute('data-filter-query') || 'all';
        const ord = btn.getAttribute('data-filter-order') || 'latest';
        activeQuery = q === 'all' && ord === 'latest' ? defaultQuery : q;
        activeOrder = ord;
        currentPage = 1;
        if (btn.getAttribute('data-ssr-default') === '1') {
          if (nativeWrap && nativeWrap.parentNode === grid) nativeWrap.remove();
          grid.innerHTML = latestCardsHtml;
          reinsertNativeBanner(grid, nativeWrap);
          syncSavedUI();
          return;
        }
        fetchLiveVideos(activeQuery, activeOrder, 1, false);
      });
    }

    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', () => {
        currentPage += 1;
        loadMoreBtn.disabled = true;
        const origText = loadMoreBtn.textContent;
        loadMoreBtn.textContent = 'Loading...';
        fetchLiveVideos(activeQuery, activeOrder, currentPage, true).finally(() => {
          loadMoreBtn.disabled = false;
          loadMoreBtn.textContent = origText;
        });
      });
    }
  }

  // ─── 5B. STATIC CATEGORY ZERO-COST CLIENT LOAD MORE & SORT ───
  function initStaticCategoryGrid() {
    const grid = document.getElementById('lhCatGrid');
    if (!grid) return;
    const loadBtn = document.getElementById('lhCatLoadMoreBtn');
    const sortSel = document.getElementById('lhCatSortSelect');
    const queryTerm = grid.getAttribute('data-cat-query') || 'viral';
    const nativeWrap = grid.querySelector('.lh-native-wrap');
    const initialCardsHtml = [...grid.querySelectorAll('.lh-card')].map(el => el.outerHTML).join('');
    let activeOrder = 'most-popular';
    let currentPage = 1;

    async function fetchCatVideos(order, page, append) {
      if (!append) {
        if (nativeWrap && nativeWrap.parentNode === grid) nativeWrap.remove();
        grid.innerHTML = Array.from({ length: 12 }, () => '<div class="lh-skeleton-card"></div>').join('');
      }
      try {
        const url = `https://www.eporner.com/api/v2/video/search/?query=${encodeURIComponent(queryTerm)}&per_page=24&page=${page}&order=${encodeURIComponent(order)}&thumbsize=big&gay=0&lq=1&format=json`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(res.status);
        const data = await res.json();
        const items = (data.videos || []).map(v => ({
          id: v.id,
          title: v.title || 'Untitled',
          href: buildClientWatchHref(v.id, v.title),
          thumb: v.default_thumb?.src || v.thumbs?.[0]?.src || '',
          duration: v.length_min || '',
          views: formatCompactViews(v.views),
          date: (v.added || '').slice(0, 10),
          nofollow: true,
        }));
        const html = items.map(renderCardHtml).join('');
        if (append) grid.insertAdjacentHTML('beforeend', html);
        else {
          grid.innerHTML = html || '<div class="lh-empty-box">No videos found.</div>';
          reinsertNativeBanner(grid, nativeWrap);
        }
        syncSavedUI();
      } catch {
        if (!append) {
          grid.innerHTML = initialCardsHtml;
          reinsertNativeBanner(grid, nativeWrap);
        }
      }
    }

    if (sortSel) {
      const urlOrder = new URLSearchParams(window.location.search).get('order');
      if (urlOrder && ['top-rated', 'latest', 'longest'].includes(urlOrder)) {
        sortSel.value = urlOrder;
        activeOrder = urlOrder;
        fetchCatVideos(activeOrder, 1, false);
      }
      sortSel.addEventListener('change', () => {
        activeOrder = sortSel.value || 'most-popular';
        currentPage = 1;
        if (activeOrder === 'most-popular') {
          if (nativeWrap && nativeWrap.parentNode === grid) nativeWrap.remove();
          grid.innerHTML = initialCardsHtml;
          reinsertNativeBanner(grid, nativeWrap);
          syncSavedUI();
          return;
        }
        fetchCatVideos(activeOrder, 1, false);
      });
    }

    if (loadBtn) {
      loadBtn.addEventListener('click', () => {
        currentPage += 1;
        loadBtn.disabled = true;
        const orig = loadBtn.textContent;
        loadBtn.textContent = 'Loading...';
        fetchCatVideos(activeOrder, currentPage, true).finally(() => {
          loadBtn.disabled = false;
          loadBtn.textContent = orig;
        });
      });
    }
  }

  // ─── 6. WATCH PAGE FACADE + THEATER MODE + SAVE/HISTORY ───
  function initWatchPage() {
    const facade = document.querySelector('[data-lh-player-facade]');
    if (facade) {
      const videoMeta = {
        id: facade.getAttribute('data-video-id') || '',
        title: facade.getAttribute('data-title') || document.title,
        href: window.location.pathname,
        thumb: facade.querySelector('img')?.src || '',
        duration: facade.getAttribute('data-duration') || '',
      };

      let mounted = false;
      const mountIframe = () => {
        const embed = facade.getAttribute('data-embed');
        if (!embed || !facade.parentElement) return;
        const shell = facade.parentElement;
        const iframe = document.createElement('iframe');
        iframe.src = embed;
        iframe.allowFullscreen = true;
        iframe.allow = 'autoplay; fullscreen; encrypted-media';
        iframe.title = videoMeta.title;
        shell.innerHTML = '';
        shell.appendChild(iframe);
        Store.recordHistory(videoMeta);
      };

      // Defer DOM replacement by 80ms so the Play click bubbles cleanly to document/window for Adsterra Popunder
      const scheduleMount = () => {
        if (mounted) return;
        mounted = true;
        setTimeout(mountIframe, 80);
      };

      facade.addEventListener('click', scheduleMount);
      facade.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          scheduleMount();
        }
      });
    }

    const theaterBtn = document.getElementById('lhTheaterBtn');
    const watchLayout = document.getElementById('lhWatchLayout');
    if (theaterBtn && watchLayout) {
      const toggleTheater = () => {
        const active = watchLayout.classList.toggle('is-theater');
        theaterBtn.setAttribute('aria-pressed', String(active));
      };
      theaterBtn.addEventListener('click', toggleTheater);
      document.addEventListener('keydown', (e) => {
        const tag = document.activeElement?.tagName;
        if (e.ctrlKey || e.metaKey || e.altKey || tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (e.key === 't' || e.key === 'T') {
          toggleTheater();
        } else if (e.key === 'n' || e.key === 'N') {
          const nextLink = document.getElementById('lhNextVideoBtn') || document.getElementById('lhCwNextBtn');
          if (nextLink && nextLink.href) window.location.href = nextLink.href;
        }
      });
    }

    // Auto-collapse Overview details on phones so mobile viewers reach Up Next & Related faster (100% open & crawlable in HTML)
    if (window.innerWidth <= 767) {
      document.querySelectorAll('details.lh-ov-details[open]').forEach(d => { d.open = false; });
    }

    const copyBtn = document.getElementById('lhShareCopyBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const url = copyBtn.getAttribute('data-copy-url') || window.location.href;
        navigator.clipboard?.writeText(url).then(() => {
          const span = copyBtn.querySelector('span') || copyBtn;
          const orig = span.textContent;
          span.textContent = 'Copied';
          setTimeout(() => { span.textContent = orig; }, 1800);
        }).catch(() => {});
      });
    }

    // Hydrate Up Next sidebar instantaneously (<1ms, 0 extra HTML bloat!) from SSR Related Grid
    const upNext = document.getElementById('lhUpNextList');
    const relGrid = document.getElementById('lhRelatedGrid');
    if (upNext && relGrid && upNext.children.length === 0) {
      const cards = [...relGrid.querySelectorAll('.lh-card')].slice(0, 4);
      upNext.innerHTML = cards.map(c => {
        const link = c.querySelector('.lh-card-title');
        const img = c.querySelector('img');
        const dur = c.querySelector('.lh-badge-dur')?.textContent?.trim() || '';
        const views = c.querySelector('.lh-views')?.textContent?.trim() || '';
        const href = link?.getAttribute('href') || '#';
        const title = link?.textContent?.trim() || '';
        const thumb = img?.getAttribute('src') || '';
        return `<a href="${escapeHtml(href)}" class="lh-upnext-card"><div class="lh-upnext-thumb"><img src="${escapeHtml(thumb)}" alt="${escapeHtml(title)}" loading="lazy" width="160" height="90">${dur ? `<span class="lh-badge-dur lh-u-dur">${escapeHtml(dur)}</span>` : ''}</div><div class="lh-upnext-info"><div class="lh-upnext-title">${escapeHtml(title)}</div>${views ? `<div class="lh-upnext-views">${escapeHtml(views)} views</div>` : ''}</div></a>`;
      }).join('');
    }
  }

  // ─── 7. SAVED & WATCH HISTORY PAGE (/saved) ───
  function initSavedPage() {
    const grid = document.getElementById('lhSavedGrid');
    if (!grid) return;
    const tabs = document.getElementById('lhSavedTabs');
    const clearBtn = document.getElementById('lhClearSavedBtn');
    let activeTab = 'favorites';

    function renderSavedList() {
      const favs = Store.getFavorites();
      const hist = Store.getHistory();
      document.querySelectorAll('[data-history-count]').forEach(el => { el.textContent = String(hist.length); });
      const items = activeTab === 'history' ? hist : favs;
      if (!items.length) {
        grid.innerHTML = activeTab === 'history'
          ? '<div class="lh-empty-box" style="grid-column:1/-1;">No watch history yet. Play any video and it will appear here privately for instant resume. <a href="/trending" style="color:var(--accent);font-weight:700;">Browse Trending</a></div>'
          : '<div class="lh-empty-box" style="grid-column:1/-1;">No saved favorites yet. Tap the bookmark icon on any video card to build your private list — no signup needed. <a href="/trending" style="color:var(--accent);font-weight:700;">Explore Trending</a></div>';
        return;
      }
      grid.innerHTML = items.map(item => renderCardHtml({
        id: item.id,
        title: item.title,
        href: item.href,
        thumb: item.thumb,
        duration: item.duration,
        views: '',
        date: item.savedAt ? new Date(item.savedAt).toISOString().slice(0, 10) : (item.watchedAt ? new Date(item.watchedAt).toISOString().slice(0, 10) : ''),
        nofollow: false,
      })).join('');
      syncSavedUI();
    }

    if (tabs) {
      tabs.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-saved-tab]');
        if (!btn) return;
        tabs.querySelectorAll('.lh-filter-btn').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        activeTab = btn.getAttribute('data-saved-tab') || 'favorites';
        renderSavedList();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (activeTab === 'history') writeList(HISTORY_KEY, []);
        else writeList(FAVORITES_KEY, []);
        syncSavedUI();
        renderSavedList();
      });
    }

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-save-id]') && activeTab === 'favorites') {
        setTimeout(renderSavedList, 10);
      }
    });

    renderSavedList();
  }

  // ─── 7B. ZERO-SERVERLESS CLIENT SEARCH PAGE (/search?q=...) ───
  function initSearchPage() {
    const grid = document.getElementById('lhSearchGrid');
    if (!grid) return;
    const params = new URLSearchParams(window.location.search);
    const rawQ = (params.get('q') || '').trim();
    const sortSel = document.getElementById('lhSearchSort');
    const loadBtn = document.getElementById('lhSearchLoadMoreBtn');
    const heading = document.getElementById('lhSearchHeading');
    const sub = document.getElementById('lhSearchSub');
    const crumb = document.getElementById('lhSearchCrumb');
    const countChip = document.getElementById('lhSearchCountChip');
    const hubBox = document.getElementById('lhSearchHubMatches');
    const searchInput = document.getElementById('lhSearchInput');

    if (searchInput && rawQ) searchInput.value = rawQ;
    if (!rawQ) return;

    let activeOrder = params.get('order') || 'most-popular';
    if (sortSel && ['most-popular', 'top-rated', 'latest', 'longest'].includes(activeOrder)) {
      sortSel.value = activeOrder;
    } else {
      activeOrder = 'most-popular';
    }
    let currentPage = 1;

    document.title = `Search: ${rawQ} — Free 18+ HD Videos | LustHub`;
    if (heading) heading.innerHTML = `Search Results: <span>${escapeHtml(rawQ)}</span>`;
    if (sub) sub.textContent = `Live 1080p & 4K adult streams matching "${rawQ}" — zero signup required.`;
    if (crumb) crumb.textContent = rawQ;

    loadSharedSuggest().then(data => {
      if (!data || !hubBox) return;
      const qLow = rawQ.toLowerCase();
      const hubs = (data.h || []).filter(h => h[0].includes(slugify(rawQ)) || h[1].toLowerCase().includes(qLow)).slice(0, 10);
      if (hubs.length > 0) {
        hubBox.style.display = 'flex';
        hubBox.innerHTML = `<span class="lh-subniche-label">Matching Curated HD Hubs:</span><div class="lh-dir-pills">${hubs.map(h => `<a href="/c/${escapeHtml(h[0])}" class="lh-dir-pill lh-pill-hi">${escapeHtml(h[1])}</a>`).join('')}</div>`;
      }
    });

    async function fetchSearch(order, page, append) {
      if (!append) {
        grid.innerHTML = Array.from({ length: 12 }, () => '<div class="lh-skeleton-card"></div>').join('');
      }
      try {
        const url = `https://www.eporner.com/api/v2/video/search/?query=${encodeURIComponent(rawQ)}&per_page=24&page=${page}&order=${encodeURIComponent(order)}&thumbsize=big&gay=0&lq=1&format=json`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(res.status);
        const data = await res.json();
        const total = Number(data.total_count || 0);
        if (countChip) countChip.textContent = total > 0 ? `${total.toLocaleString('en-US')} results` : 'Live Search';
        const items = (data.videos || []).map(v => ({
          id: v.id,
          title: v.title || 'Untitled',
          href: buildClientWatchHref(v.id, v.title),
          thumb: v.default_thumb?.src || v.thumbs?.[0]?.src || '',
          duration: v.length_min || '',
          views: formatCompactViews(v.views),
          date: (v.added || '').slice(0, 10),
          nofollow: true,
        }));
        const html = items.map(renderCardHtml).join('');
        if (append) grid.insertAdjacentHTML('beforeend', html);
        else grid.innerHTML = html || `<div class="lh-empty-box" style="grid-column:1/-1;">No videos found for &ldquo;${escapeHtml(rawQ)}&rdquo;. <a href="/categories" style="color:var(--accent);font-weight:700;">Browse All Categories</a></div>`;
        if (loadBtn) loadBtn.style.display = items.length >= 24 ? 'inline-flex' : 'none';
        syncSavedUI();
      } catch {
        if (!append) grid.innerHTML = `<div class="lh-empty-box" style="grid-column:1/-1;">Search temporarily unavailable. <a href="/trending" style="color:var(--accent);font-weight:700;">Browse Trending HD</a></div>`;
      }
    }

    if (sortSel) {
      sortSel.addEventListener('change', () => {
        activeOrder = sortSel.value || 'most-popular';
        currentPage = 1;
        fetchSearch(activeOrder, 1, false);
      });
    }
    if (loadBtn) {
      loadBtn.addEventListener('click', () => {
        currentPage += 1;
        loadBtn.disabled = true;
        const orig = loadBtn.textContent;
        loadBtn.textContent = 'Loading...';
        fetchSearch(activeOrder, currentPage, true).finally(() => {
          loadBtn.disabled = false;
          loadBtn.textContent = orig;
        });
      });
    }
    fetchSearch(activeOrder, 1, false);
  }

  // ─── 7C. ZERO-SERVERLESS CLIENT WATCH PAGE (/watch?id=...&t=...) ───
  function initClientWatchPage() {
    const layout = document.querySelector('[data-client-watch="1"]');
    if (!layout) return;
    const params = new URLSearchParams(window.location.search);
    const rawId = (params.get('id') || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const titleEl = document.getElementById('lhCwTitle');
    const crumbEl = document.getElementById('lhCwCrumb');
    const posterEl = document.getElementById('lhCwPoster');
    const durBadge = document.getElementById('lhCwDurBadge');
    const statsEl = document.getElementById('lhCwStats');
    const tagsEl = document.getElementById('lhCwTags');
    const facade = document.getElementById('lhCwFacade');
    const shell = document.getElementById('lhCwPlayerShell');
    const saveBtn = document.getElementById('lhCwSaveBtn');
    const shareBtn = document.getElementById('lhShareCopyBtn');
    const upNextEl = document.getElementById('lhCwUpNext');
    const relatedEl = document.getElementById('lhCwRelated');
    const nextBtn = document.getElementById('lhCwNextBtn');

    if (!rawId || rawId.length < 5) {
      if (titleEl) titleEl.textContent = 'Video Not Found';
      return;
    }

    const fallbackTitle = (params.get('t') || '').replace(/-/g, ' ').trim() || `HD Video ${rawId}`;
    const embedUrl = `https://www.eporner.com/embed/${encodeURIComponent(rawId)}/`;
    const meta = { id: rawId, title: fallbackTitle, href: window.location.pathname + window.location.search, thumb: '', duration: '' };

    let clientMounted = false;
    const mountClientIframe = () => {
      if (!shell) return;
      const iframe = document.createElement('iframe');
      iframe.src = embedUrl;
      iframe.allowFullscreen = true;
      iframe.allow = 'autoplay; fullscreen; encrypted-media';
      iframe.title = meta.title;
      shell.innerHTML = '';
      shell.appendChild(iframe);
      Store.recordHistory(meta);
    };

    const scheduleClientMount = () => {
      if (clientMounted) return;
      clientMounted = true;
      setTimeout(mountClientIframe, 80);
    };

    if (facade) {
      facade.addEventListener('click', scheduleClientMount);
      facade.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); scheduleClientMount(); }
      });
    }

    const updateMetaUI = (v) => {
      meta.title = v?.title || fallbackTitle;
      meta.thumb = v?.default_thumb?.src || v?.thumbs?.[0]?.src || '/assets/icons/og-image.png';
      meta.duration = v?.length_min || '';
      document.title = `${meta.title} | LustHub`;
      if (titleEl) titleEl.textContent = meta.title;
      if (crumbEl) crumbEl.textContent = meta.title;
      if (posterEl && meta.thumb) { posterEl.src = meta.thumb; posterEl.alt = meta.title; }
      if (durBadge && meta.duration) { durBadge.textContent = meta.duration; durBadge.style.display = ''; }
      if (statsEl) {
        const chips = [];
        if (meta.duration) chips.push(`<span class="lh-stat-chip">${escapeHtml(meta.duration)}</span>`);
        if (v?.views) chips.push(`<span class="lh-stat-chip">${Number(v.views).toLocaleString('en-US')} views</span>`);
        if (v?.added) chips.push(`<span class="lh-stat-chip">${escapeHtml(String(v.added).slice(0, 10))}</span>`);
        if (!chips.length) chips.push('<span class="lh-stat-chip">1080p HD</span>');
        statsEl.innerHTML = chips.join('');
      }
      if (saveBtn) {
        saveBtn.setAttribute('data-save-id', rawId);
        saveBtn.setAttribute('data-save-title', meta.title);
        saveBtn.setAttribute('data-save-href', meta.href);
        saveBtn.setAttribute('data-save-thumb', meta.thumb);
        saveBtn.setAttribute('data-save-duration', meta.duration);
        syncSavedUI();
      }
      if (shareBtn) shareBtn.setAttribute('data-copy-url', window.location.href);
      if (tagsEl && v?.keywords) {
        const kw = String(v.keywords).split(',').map(x => x.trim()).filter(x => x && x.length <= 28).slice(0, 8);
        tagsEl.innerHTML = kw.map(k => {
          const hub = findExactStaticHub(k);
          return `<a href="${escapeHtml(hub || `/search?q=${encodeURIComponent(k)}`)}" class="lh-dir-pill"${hub ? '' : ' rel="nofollow"'}>${escapeHtml(k)}</a>`;
        }).join('');
      }
    };

    fetch(`https://www.eporner.com/api/v2/video/id/?id=${encodeURIComponent(rawId)}&thumbsize=big&format=json`)
      .then(r => (r.ok ? r.json() : null))
      .then(v => {
        updateMetaUI(v);
        const relQuery = (v?.keywords ? String(v.keywords).split(',')[0].trim() : '') || fallbackTitle.split(' ').slice(0, 2).join(' ') || 'viral';
        return fetch(`https://www.eporner.com/api/v2/video/search/?query=${encodeURIComponent(relQuery)}&per_page=16&page=1&order=top-weekly&thumbsize=big&gay=0&lq=1&format=json`);
      })
      .then(r => (r && r.ok ? r.json() : null))
      .then(data => {
        const list = (data?.videos || []).filter(x => x && x.id !== rawId).slice(0, 12);
        if (nextBtn && list.length > 0) {
          nextBtn.href = buildClientWatchHref(list[0].id, list[0].title);
        }
        if (upNextEl) {
          upNextEl.innerHTML = list.slice(0, 4).map(c => {
            const href = buildClientWatchHref(c.id, c.title);
            const thumb = c.default_thumb?.src || c.thumbs?.[0]?.src || '';
            const views = formatCompactViews(c.views);
            return `<a href="${escapeHtml(href)}" class="lh-upnext-card" rel="nofollow"><div class="lh-upnext-thumb"><img src="${escapeHtml(thumb)}" alt="${escapeHtml(c.title)}" loading="lazy" width="160" height="90">${c.length_min ? `<span class="lh-badge-dur" style="font-size:0.65rem;padding:1px 5px;right:4px;bottom:4px;">${escapeHtml(c.length_min)}</span>` : ''}</div><div class="lh-upnext-info"><div class="lh-upnext-title">${escapeHtml(c.title)}</div>${views ? `<div class="lh-upnext-views">${escapeHtml(views)} views</div>` : ''}</div></a>`;
          }).join('');
        }
        if (relatedEl) {
          relatedEl.innerHTML = list.map(c => renderCardHtml({
            id: c.id,
            title: c.title || 'Untitled',
            href: buildClientWatchHref(c.id, c.title),
            thumb: c.default_thumb?.src || c.thumbs?.[0]?.src || '',
            duration: c.length_min || '',
            views: formatCompactViews(c.views),
            date: (c.added || '').slice(0, 10),
            nofollow: true,
          })).join('');
          syncSavedUI();
        }
      })
      .catch(() => { updateMetaUI(null); });
  }

  // ─── 8. GLOBAL DELEGATED SAVE / BOOKMARK HANDLER ───
  function initGlobalDelegates() {
    document.addEventListener('click', (e) => {
      const saveBtn = e.target.closest('[data-save-id]');
      if (saveBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = saveBtn.getAttribute('data-save-id');
        if (!id) return;
        const card = saveBtn.closest('.lh-card, [data-video-id]');
        const titleEl = card?.querySelector('.lh-card-title') || document.querySelector('h1.lh-page-title');
        const imgEl = card?.querySelector('img') || document.querySelector('.lh-player-facade img');
        const durEl = card?.querySelector('.lh-badge-dur') || document.querySelector('.lh-p-dur');
        const item = {
          id,
          title: saveBtn.getAttribute('data-save-title') || card?.getAttribute('data-title') || titleEl?.textContent?.trim() || document.title,
          href: saveBtn.getAttribute('data-save-href') || card?.getAttribute('data-href') || (card ? titleEl?.getAttribute('href') : '') || window.location.pathname,
          thumb: saveBtn.getAttribute('data-save-thumb') || card?.getAttribute('data-thumb') || imgEl?.getAttribute('src') || '',
          duration: saveBtn.getAttribute('data-save-duration') || card?.getAttribute('data-duration') || durEl?.textContent?.trim() || '',
        };
        const isNowSaved = Store.toggleFavorite(item);
        const svg = saveBtn.querySelector('svg');
        if (svg) svg.setAttribute('fill', isNowSaved ? 'currentColor' : 'none');
        return;
      }
    });
  }

  // ─── 8B. FRONTEND BROKEN-THUMBNAIL SHIELD (Hides any upstream-deleted 404 card between CI runs) ───
  function initBrokenCardShield() {
    function handleBrokenImg(img) {
      if (!img || img.tagName !== 'IMG' || img.dataset.lhHandledErr) return;
      const src = img.getAttribute('src') || '';
      if (!src || src.startsWith('/assets/')) return;
      img.dataset.lhHandledErr = '1';

      // Watch player facade poster fallback (never hide the player shell!)
      if (img.closest('.lh-player-facade')) {
        img.src = '/assets/icons/og-image.png';
        return;
      }
      // Hide dead video card cleanly (card grid, spotlight quick-pick, up-next, continue watching)
      const deadCard = img.closest('.lh-card, .lh-spot-item, .lh-upnext-card, .lh-continue-card');
      if (deadCard) {
        deadCard.hidden = true;
        deadCard.style.display = 'none';
        return;
      }
      // Fallback for hero spotlight or category tile
      img.src = '/assets/icons/og-image.png';
    }

    document.addEventListener('error', (e) => {
      if (e.target && e.target.tagName === 'IMG') handleBrokenImg(e.target);
    }, true);

    // Sweep images that already failed before deferred JS initialized
    document.querySelectorAll('img').forEach(img => {
      if (img.complete && img.naturalWidth === 0) handleBrokenImg(img);
    });
  }

  // ─── 8C. SUBTLE INTERSECTION-OBSERVER SCROLL REVEAL (Below-Fold Only, Motion-Safe) ───
  function initScrollReveal() {
    const els = document.querySelectorAll('.lh-reveal');
    if (!els.length) return;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -32px 0px', threshold: 0.05 });
    els.forEach(el => io.observe(el));
  }

  // ─── INIT ───
  function init() {
    if (window.location.pathname === '/' && window.location.search) {
      const legacyQ = (new URLSearchParams(window.location.search).get('q') || '').trim();
      if (legacyQ) {
        window.location.replace(`/search?q=${encodeURIComponent(legacyQ)}`);
        return;
      }
    }
    enforceDarkMode();
    initBrokenCardShield();
    initScrollReveal();
    initLangDropdown();
    initSearch();
    initContinueWatching();
    initGlobalDelegates();
    initHomeFilters();
    initStaticCategoryGrid();
    initWatchPage();
    initSavedPage();
    initSearchPage();
    initClientWatchPage();
    syncSavedUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
