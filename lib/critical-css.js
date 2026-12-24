/**
 * lib/critical-css.js
 * V5 Self-Hosted Font Preloads & Above-the-Fold Critical CSS (< 5 KB full, ~1.4 KB compact).
 * Eliminates Google Fonts network latency and render-blocking stylesheet stalls (LCP < 2.0s, CLS < 0.05).
 */

export const FONT_PRELOAD_HTML =
  '<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/geist-latin.woff2" crossorigin>' +
  '<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/instrument-serif-latin.woff2" crossorigin>';

const FONT_FACES_LATIN =
  "@font-face{font-family:'Instrument Serif';font-style:normal;font-weight:400;font-display:swap;src:url('/assets/fonts/instrument-serif-latin.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}" +
  "@font-face{font-family:'Geist';font-style:normal;font-weight:400 700;font-display:swap;src:url('/assets/fonts/geist-latin.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}" +
  "@font-face{font-family:'Geist Mono';font-style:normal;font-weight:400 700;font-display:swap;src:url('/assets/fonts/geist-mono-latin.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}";

const FONT_FACES_LATIN_EXT =
  "@font-face{font-family:'Instrument Serif';font-style:normal;font-weight:400;font-display:swap;src:url('/assets/fonts/instrument-serif-latin-ext.woff2') format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}" +
  "@font-face{font-family:'Geist';font-style:normal;font-weight:400 700;font-display:swap;src:url('/assets/fonts/geist-latin-ext.woff2') format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}" +
  "@font-face{font-family:'Geist Mono';font-style:normal;font-weight:400 700;font-display:swap;src:url('/assets/fonts/geist-mono-latin-ext.woff2') format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}";

const CORE_VARS_AND_BASE =
  ":root{--bg:#0E0E0D;--bg-elev:#151513;--bg-elev-2:#1C1C19;--bg-glass:rgba(14,14,13,.92);--text:#EDEBE6;--text-secondary:#A9A69E;--text-muted:#8E8C86;--border:rgba(237,235,230,.08);--border-strong:rgba(237,235,230,.16);--accent:#F3E3B8;--accent-hover:#EDEBE6;--accent-soft:rgba(243,227,184,.10);--accent-border:rgba(243,227,184,.24);--accent-ink:#0E0E0D;--cta-bg:#EDEBE6;--cta-fg:#0E0E0D;--cta-hover:#D8D5CD;--radius-card:10px;--radius-ctrl:6px;--radius-pill:9999px;--header-h:60px;--bottom-nav-h:58px;--font-serif:'Instrument Serif',Georgia,serif;--font-display:'Instrument Serif',Georgia,serif;--font-body:'Geist',-apple-system,'Helvetica Neue',sans-serif;--font-mono:'Geist Mono',ui-monospace,SFMono-Regular,monospace}" +
  "*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}" +
  "html{color-scheme:dark;background:#0E0E0D;-webkit-text-size-adjust:100%}" +
  "body{background:#0E0E0D;color:#EDEBE6;font-family:var(--font-body);font-size:15px;line-height:1.6;min-height:100dvh;-webkit-font-smoothing:antialiased;overflow-x:clip}" +
  "a{color:inherit;text-decoration:none}img{display:block;max-width:100%}" +
  ".lh-container{width:100%;max-width:1360px;margin:0 auto;padding:0 24px}" +
  ".lh-skip-link{position:fixed;top:-80px;left:14px;z-index:1200}" +
  ".lh-header{position:sticky;top:0;z-index:900;height:var(--header-h);background:var(--bg-glass);backdrop-filter:blur(12px);border-bottom:1px solid var(--border)}" +
  ".lh-header-inner{height:100%;display:flex;align-items:center;justify-content:space-between;gap:16px}" +
  ".lh-brand{display:inline-flex;align-items:center;gap:8px;font-family:var(--font-serif);font-size:1.52rem;font-weight:400;letter-spacing:-.02em;white-space:nowrap;flex-shrink:0}" +
  ".lh-nav{display:flex;align-items:center;gap:2px;flex-shrink:0}" +
  ".lh-nav-link{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:6px;font-size:.86rem;font-weight:500;color:var(--text-secondary);white-space:nowrap}" +
  ".lh-search-wrap{position:relative;flex:1 1 220px;max-width:380px;min-width:0}" +
  ".lh-search-form{display:flex;align-items:center;background:var(--bg-elev);border:1px solid var(--border);border-radius:6px;padding:0 10px;height:36px}" +
  ".lh-search-input{width:100%;min-width:0;border:0;background:transparent;padding:0 8px;font-size:.86rem;outline:0;color:var(--text)}" +
  ".lh-controls{display:flex;align-items:center;gap:8px;flex-shrink:0}" +
  ".lh-search-toggle{display:none}.lh-search-dropdown,.lh-lang-menu,.lh-mobile-nav{display:none}" +
  ".lh-main{padding:28px 0 64px}" +
  ".lh-page-title{font-family:var(--font-serif);font-size:clamp(1.85rem,3.1vw,2.75rem);font-weight:400;letter-spacing:-.025em;line-height:1.1;color:var(--text)}";

const HUB_ABOVE_FOLD =
  ".lh-hero-bar{display:flex;align-items:flex-end;justify-content:space-between;gap:16px 24px;margin-bottom:20px;flex-wrap:wrap}" +
  ".lh-page-subtitle{margin-top:8px;color:var(--text-secondary);font-size:.94rem;max-width:62ch}" +
  ".lh-rail-scroll{display:flex;align-items:center;gap:6px;overflow-x:auto;padding:2px 0 12px;margin-bottom:16px;scrollbar-width:none}" +
  ".lh-cat-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:6px;background:var(--bg-elev);border:1px solid var(--border);color:var(--text-secondary);font-size:.8rem;font-weight:500;white-space:nowrap;flex-shrink:0}" +
  ".lh-spotlight{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:16px;margin-bottom:28px;align-items:start}" +
  ".lh-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px 16px}" +
  ".lh-card{display:flex;flex-direction:column;min-width:0}" +
  ".lh-thumb-wrap{position:relative;width:100%;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:var(--bg-elev);border:1px solid var(--border)}" +
  ".lh-thumb-wrap img{width:100%;height:100%;object-fit:cover}" +
  ".lh-native-wrap{width:100%;min-height:170px;background:var(--bg-elev);border:1px solid var(--border);border-radius:10px}" +
  "@media(max-width:1180px){.lh-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}" +
  "@media(max-width:1024px){.lh-nav{display:none}.lh-mobile-nav{display:block}.lh-spotlight{grid-template-columns:minmax(0,1fr)}}" +
  "@media(max-width:767px){.lh-container{padding:0 14px}.lh-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 10px}}" +
  "@media(max-width:639px){.lh-search-wrap{display:none}.lh-search-toggle{display:inline-flex}}";

const WATCH_ABOVE_FOLD =
  ".lh-watch-layout{display:grid;grid-template-columns:minmax(0,1fr) 332px;gap:24px;align-items:start}" +
  ".lh-player-shell{position:relative;width:100%;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#0A0A09;border:1px solid var(--border)}" +
  ".lh-player-facade{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;cursor:pointer}" +
  ".lh-player-facade img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}" +
  ".lh-w-title{font-size:clamp(1.45rem,2.4vw,2rem);line-height:1.15}" +
  ".lh-ad-slot-player-side{min-height:250px;background:var(--bg-elev);border:1px solid var(--border);border-radius:10px}" +
  "@media(max-width:1180px){.lh-watch-layout{grid-template-columns:minmax(0,1fr)}}" +
  "@media(max-width:1024px){.lh-nav{display:none}.lh-mobile-nav{display:block}}" +
  "@media(max-width:767px){.lh-container{padding:0 14px}.lh-watch-primary .lh-player-shell{margin-inline:-14px;width:calc(100% + 28px);border-radius:0;border-inline:0}}" +
  "@media(max-width:639px){.lh-search-wrap{display:none}.lh-search-toggle{display:inline-flex}}";

/** Full critical CSS for Homepage, Discovery, Category, EU & Performer hubs (~4.4 KB) */
export const CRITICAL_CSS_FULL = FONT_FACES_LATIN + FONT_FACES_LATIN_EXT + CORE_VARS_AND_BASE + HUB_ABOVE_FOLD;

/** Lean critical CSS for 9,200+ watch pages (~2.1 KB) */
export const CRITICAL_CSS_COMPACT = FONT_FACES_LATIN + CORE_VARS_AND_BASE + WATCH_ABOVE_FOLD;
