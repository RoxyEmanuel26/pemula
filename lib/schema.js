/**
 * lib/schema.js
 * Shared Schema.org JSON-LD, HTML escaping, URL normalization, hreflang,
 * anti-spam filtering, duration formatting, and 1-variable global domain helpers.
 * Kept outside api/ so it does not consume Vercel serverless function slots.
 */

export const BASE_URL = (
  process.env.SITE_BASE_URL ||
  process.env.SITEMAP_BASE_URL ||
  'https://www.lusthub.my.id'
).replace(/\/$/, '');

export const SITE_NAME = 'LustHub';
export const SITE_DOMAIN = new URL(BASE_URL).hostname.replace(/^www\./, '');

/** Supported European localized prefixes served under /{lang} and /{lang}/c/:slug. */
export const EU_LOCALES = ['de', 'fr', 'es', 'it', 'nl', 'pt', 'pl'];
export const ALL_LOCALES = ['en', ...EU_LOCALES];

export const LOCALE_OG_MAP = {
  en: 'en_US',
  de: 'de_DE',
  fr: 'fr_FR',
  es: 'es_ES',
  it: 'it_IT',
  nl: 'nl_NL',
  pt: 'pt_PT',
  pl: 'pl_PL',
};

export const LOCALE_LABELS = {
  en: { code: 'EN', name: 'English', region: 'US / UK' },
  de: { code: 'DE', name: 'Deutsch', region: 'DE / AT / CH' },
  fr: { code: 'FR', name: 'Français', region: 'FR / BE / CH' },
  es: { code: 'ES', name: 'Español', region: 'ES / US' },
  it: { code: 'IT', name: 'Italiano', region: 'IT / CH' },
  nl: { code: 'NL', name: 'Nederlands', region: 'NL / BE' },
  pt: { code: 'PT', name: 'Português', region: 'PT / BR' },
  pl: { code: 'PL', name: 'Polski', region: 'PL' },
};

/** High-priority international US & EU English category slugs ordered by global demand (48 hubs). */
export const US_EU_CATEGORIES = [
  'milf', 'blonde', 'brunette', 'latina', 'ebony', 'amateur', 'pov', 'onlyfans', 'european',
  'british', 'german', 'french', 'spanish', 'italian', 'czech', 'russian', 'petite',
  'stepmom', 'stepsis', 'massage', 'casting', 'squirt', 'deepthroat', 'bbw', 'college',
  'big-tits', 'big-ass', 'pawg', 'anal', 'double-penetration', 'blowjob', 'handjob',
  'cumshot', 'hardcore', 'lesbian', 'threesome', 'group-sex', 'creampie', 'interracial',
  'hotwife', 'cuckold', 'pornstar', 'solo', 'lingerie', 'redhead', '4k-uhd', 'cosplay', 'public',
];

/** Regional ID hubs permanently 301-redirected to global hubs to prevent .my.id Tier-3 geo-locking. */
export const REGIONAL_ARCHIVE_HUBS = [
  'indonesia', 'bokep-indo', 'mahasiswi', 'pasutri', 'rumahan', 'artis-indo', 'pantai', 'hot-indo',
];

export const REGIONAL_REDIRECT_MAP = {
  'indonesia': '/c/asian',
  'bokep-indo': '/c/asian',
  'mahasiswi': '/c/college',
  'pasutri': '/c/couple',
  'rumahan': '/c/homemade',
  'artis-indo': '/c/viral',
  'pantai': '/c/outdoor',
  'hot-indo': '/c/amateur',
};

/** Complete curated category hubs (64 pure international hubs + 8 legacy redirected slugs). */
export const CURATED_CATEGORIES = [
  ...US_EU_CATEGORIES,
  'asian', 'indian', 'celebrity', 'couple', 'dance', 'hijab', 'homemade',
  'japanese', 'korean', 'live-cam', 'mature', 'outdoor', 'student',
  'viral', 'hotel', 'tiktok-viral',
  ...REGIONAL_ARCHIVE_HUBS,
];

/** Primary international hubs showcased on US & European homepages and localized across all 8 EU languages (64 hubs, excluding regional ID hubs). */
export const PRIMARY_GLOBAL_CATEGORIES = CURATED_CATEGORIES.filter(s => !REGIONAL_ARCHIVE_HUBS.includes(s));
export const EU_LOCALIZED_CATEGORIES = PRIMARY_GLOBAL_CATEGORIES;

const NON_JAV_PREFIXES = new Set([
  'HD', 'SD', 'VR', 'TV', 'UK', 'US', 'EU', 'RTA', 'POV', 'MILF', 'BBW', 'PAWG', 'FPS', 'UHD',
  'EP', 'PT', 'NO', 'VOL', 'PART', 'CH', 'EPS', 'TOP', 'NEW', 'THE', 'AND', 'FOR', 'HOT', 'BIG',
  'ASS', 'SEX', 'CUM', 'GAY', 'BBC', 'BWC', 'DP', 'BJ', 'HJ', 'JOI', 'CEI', 'NTR', 'PMV', 'HMV',
  'SFM', 'ASMR', 'AI', 'HQ', 'ON', 'IN', 'AT', 'BY', 'TO', 'OF', 'OR', 'MY', 'IS', 'IT', 'GO',
  'ITALY', 'VIRAL', 'GIRL', 'GIRLS', 'BOYS', 'CLIP', 'FULL', 'REAL', 'FREE', 'BEST', 'LIVE',
  'CAM', 'WEB', 'USA', 'EURO', 'MOVIE', 'SCENE', 'VIDEO', 'PORN', 'XXX', 'TEEN', 'ANAL', 'ORAL',
  'SOLO', 'HOME', 'DATE', 'YEAR', 'ROOM', 'CLUB', 'SHOW', 'STAR', 'BABE', 'LADY', 'WIFE', 'MOM',
  'SIS', 'BRO', 'DAD', 'SON', 'DAY', 'AGE', 'OLD', 'RAW', 'PRO', 'MAX', 'VIP', 'RED', 'WET',
  'BAD', 'JAPAN', 'TOKYO', 'ASIAN', 'LATIN', 'CHUB', 'MILFS', 'COCK', 'DICK', 'FUCK', 'TITS',
]);

export function normalizeUrl(url) {
  if (!url || typeof url !== 'string') return '';
  return url.trim().replace(/(https?:\/\/)|(\/)+/g, (m, proto) => proto || '/');
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function decodeMojibake(text) {
  const str = String(text || '').trim();
  if (!/[ÃÂâ]/.test(str)) return str;
  try {
    const decoded = Buffer.from(str, 'latin1').toString('utf8');
    return decoded.includes('\uFFFD') ? str : decoded;
  } catch {
    return str;
  }
}

export function slugify(text, maxLen = 80, fallback = 'video') {
  const clean = decodeMojibake(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
  return clean || String(fallback || 'video');
}

const KNOWN_JOINED_JAV_PREFIXES = new Set([
  'SSIS', 'SONE', 'SNIS', 'IPZZ', 'IPX', 'JUR', 'JUQ', 'JUL', 'DLDSS', 'FSDSS', 'ATID', 'NSPS', 'ADN', 'GVH',
  'MIDA', 'MIDV', 'MIDE', 'MIAA', 'MIAB', 'ROYD', 'PRED', 'PPPD', 'PPPE', 'STARS', 'START', 'SDDE', 'SDNM',
  'CAWD', 'WAAA', 'VENX', 'VENU', 'ROE', 'ABP', 'ABW', 'EBOD', 'MEYD', 'JUL', 'OFJE', 'HUNTC', 'HMN', 'DASD',
  'BLK', 'BF', 'CJOD', 'JUFE', 'MIFD', 'MIRD', 'MVSD', 'NKKD', 'REAL', 'SAME', 'SHKD', 'SSNI', 'TEK', 'VEC',
]);

export const JAV_STUDIO_NAMES = {
  FC2: 'FC2-PPV',
  SSIS: 'S1 No.1 Style',
  SONE: 'S1 No.1 Style',
  SNIS: 'S1 No.1 Style',
  JUR: 'Madonna',
  JUQ: 'Madonna',
  JUL: 'Madonna',
  ROE: 'Madonna',
  ATID: 'Attackers',
  ADN: 'Attackers',
  SAME: 'Attackers',
  SHKD: 'Attackers',
  DLDSS: 'Dahlia',
  FSDSS: 'Faleno',
  IPX: 'IdeaPocket',
  IPZZ: 'IdeaPocket',
  MIDV: 'Moodyz',
  MIDE: 'Moodyz',
  MIDA: 'Moodyz',
  MIAA: 'Moodyz',
  MIRD: 'Moodyz',
  STARS: 'SOD Create',
  START: 'SOD Create',
  SDDE: 'SOD Create',
  SDNM: 'SOD Create',
  ROYD: 'Royal',
  NSPS: 'Nagae Style',
  GVH: 'Glory Quest',
  WAAA: 'Wanz Factory',
  HMN: 'Honnaka',
  JUFE: 'Fitch',
  HUNTC: 'Hunter',
  PRED: 'Premium',
  PPPD: 'Oppai',
  EBOD: 'E-Body',
  MEYD: 'Tameike Goro',
  CAWD: 'Kawaii',
  ABW: 'Prestige',
  ABP: 'Prestige',
  VENX: 'Venus',
  VENU: 'Venus',
  DASD: 'Das!',
};

export function getJavStudioDisplayName(prefix) {
  const up = String(prefix || '').toUpperCase();
  const brand = JAV_STUDIO_NAMES[up];
  if (!brand) return `${up} Studio`;
  return brand.toUpperCase().includes(up) ? brand : `${brand} (${up})`;
}

function hashAnchorKey(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const ANCHOR_VARIANTS = {
  en: [
    l => l,
    l => /\b(videos?|clips?|scenes?|movies?)\b/i.test(l) ? `free ${l}` : `${l} HD videos`,
    l => /\b(videos?|clips?|scenes?|movies?)\b/i.test(l) ? `watch ${l}` : `free ${l} clips`,
    l => /\b(videos?|clips?|scenes?|movies?)\b/i.test(l) ? `top ${l}` : `${l} scenes`,
    l => /\b(4k|hd|uhd)\b/i.test(l) ? `${l} archive` : `${l} in HD`,
    l => `watch ${l} free`,
  ],
  de: [l => l, l => `${l} HD`, l => `${l} Pornos`, l => `${l} Videos`, l => `${l} Clips`],
  fr: [l => l, l => `${l} HD`, l => `vidéos ${l}`, l => `porno ${l}`, l => `clips ${l}`],
  es: [l => l, l => `${l} HD`, l => `videos ${l}`, l => `porno ${l}`, l => `escenas ${l}`],
  it: [l => l, l => `${l} HD`, l => `video ${l}`, l => `porno ${l}`, l => `clip ${l}`],
  nl: [l => l, l => `${l} HD`, l => `${l} porno`, l => `${l} video's`, l => `${l} clips`],
  pt: [l => l, l => `${l} HD`, l => `vídeos ${l}`, l => `porno ${l}`, l => `cenas ${l}`],
  pl: [l => l, l => `${l} HD`, l => `filmy ${l}`, l => `porno ${l}`, l => `klipy ${l}`],
};

/**
 * Deterministic descriptive anchor variation per (source, target) pair so hubs receive >= 5 distinct natural anchors.
 */
export function pickVariedAnchor(label, targetSlug, sourceKey = '', lang = 'en') {
  const clean = String(label || '').trim();
  if (!clean) return '';
  const list = ANCHOR_VARIANTS[lang] || ANCHOR_VARIANTS.en;
  const idx = hashAnchorKey(`${sourceKey}|${targetSlug}`) % list.length;
  return list[idx](clean);
}

/**
 * Renders a semantic, mobile-safe SSR HTML <table> with <caption>, <thead>, and scope="col|row" cells.
 */
export function renderMetricsTableHtml(caption, headers = [], rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return '';
  const thHtml = headers.map(h => `<th scope="col">${escapeHtml(h)}</th>`).join('');
  const bodyRows = rows.map(r => {
    const cells = r.map((cell, ci) => {
      const content = cell && typeof cell === 'object' && cell.rawHtml !== undefined
        ? cell.rawHtml
        : escapeHtml(cell);
      return ci === 0 ? `<th scope="row">${content}</th>` : `<td>${content}</td>`;
    }).join('');
    return `<tr>${cells}</tr>`;
  }).join('');
  return `<div class="lh-table-wrap"><table class="lh-metrics-table"><caption>${escapeHtml(caption)}</caption><thead><tr>${thHtml}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
}

export function cleanSourceTitle(title) {
  const decoded = decodeMojibake(title)
    .replace(/[\u0080-\u009F]|ðŸ[\x80-\xBF]{1,3}|â€[\x80-\xBF]|ï¸\x8f/g, ' ')
    .replace(/\s*\u2014\s*/g, ', ')
    .replace(/[<>]/g, ' ')
    .replace(/\s*https?:\/\/\S+/gi, '')
    .replace(/\.(?:mp4|mkv|avi|mov|wmv|flv|webm|m4v)\b/gi, '')
    .replace(/\s+(?:American\s+British\s+German|Canadian\s+Swiss\s+Australian)[\s\S]*$/i, '')
    .replace(/\s*\((?:TT|IG|TG|Twitter|Insta(?:gram)?)\s*[:-]*\s*@[a-z0-9_.]+\)/gi, '')
    .replace(/\s*(?:\||-|\u2014)?\s*(?:on\s+)?(?:tg|telegram)\s*[:-]*\s*@[a-z0-9_]+.*$/i, '')
    .replace(/\s*=>\s*join\s+@.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!decoded) return '';
  return decoded
    .replace(/\s+(?=[a-zA-Z]*\d)(?=\d*[a-zA-Z])(?!(?:1080p|2160p|720p|480p|60fps|4k|uhd|3d|hd|18\+|20\d\d)$)[A-Za-z0-9]{4,8}$/i, '')
    .replace(/[,\s|:/-]+$/g, '')
    .trim();
}

export function extractJavCode(title) {
  const raw = decodeMojibake(title);
  if (!raw) return null;

  const fc2Match = raw.match(/\bFC2[-\s]?PPV[-\s]?(\d{5,8})\b/i);
  if (fc2Match) return `FC2-PPV-${fc2Match[1]}`;

  const maskedMatch = raw.match(/\b([A-Z]\*[A-Z](?:\*[A-Z]){1,3})[-\s](\d{3,5})\b/i);
  if (maskedMatch) {
    const cleanPrefix = maskedMatch[1].replace(/\*/g, '').toUpperCase();
    if (!NON_JAV_PREFIXES.has(cleanPrefix)) {
      return `${cleanPrefix}-${maskedMatch[2]}`;
    }
  }

  // Match hyphenated studio codes (e.g. SSIS-123, START-284, SONE-101)
  const hyphenMatch = raw.match(/\b([A-Z]{2,5})-(\d{3,4})\b/i);
  if (hyphenMatch) {
    const prefix = hyphenMatch[1].toUpperCase();
    const num = Number(hyphenMatch[2]);
    if (!NON_JAV_PREFIXES.has(prefix) && !(num >= 1950 && num <= 2035)) {
      return `${prefix}-${hyphenMatch[2]}`;
    }
  }

  // Match uppercase space-separated JAV studio codes at start or clearly formatted (e.g. SAN 501, PRWF 011, IPZZ 312)
  const spaceMatch = raw.match(/(?:^|[\s[\](])([A-Z]{2,5})\s+(\d{3,4})\b/);
  if (spaceMatch) {
    const prefix = spaceMatch[1].toUpperCase();
    const num = Number(spaceMatch[2]);
    if (!NON_JAV_PREFIXES.has(prefix) && !(num >= 1950 && num <= 2035)) {
      return `${prefix}-${spaceMatch[2]}`;
    }
  }

  // Match joined major JAV studio codes without space/hyphen (e.g. SSIS469RM, SONE097, JUR325)
  const joinedMatch = raw.match(/\b([A-Z]{2,5})(\d{3,4})(?:RM|UNC|HD|SUB)?\b/i);
  if (joinedMatch) {
    const prefix = joinedMatch[1].toUpperCase();
    const num = Number(joinedMatch[2]);
    if (KNOWN_JOINED_JAV_PREFIXES.has(prefix) && !(num >= 1950 && num <= 2035)) {
      return `${prefix}-${joinedMatch[2]}`;
    }
  }
  return null;
}

export function isSpamVideoTitle(title) {
  const raw = decodeMojibake(title).replace(/\s+/g, ' ').trim();
  const cleaned = cleanSourceTitle(raw).trim();
  if (!cleaned) return true;
  const alnum = cleaned.replace(/[^a-z0-9]/gi, '');
  if (alnum.length < 5) return true;
  if (/^\d+$/.test(alnum)) return true;
  if (/^[a-z0-9._-]+@[a-z0-9._-]+$/i.test(raw)) return true;
  if (/\b(?:sex|porn|xxx|vid|video|clip)\d{3,}\b/i.test(cleaned)) return true;
  if (/\b(?:callboy|contact\s+me\s+for\s+sex|massage\s+services?\s+available|unsatisfied\s*,?\s*divorce|info\s+in\s+bio|link\s+in\s+bio|check\s+(?:my\s+)?bio|dm\s+(?:me\s+)?for\s+full|telegram\s+link|whatsapp\s+number|click\s+(?:the\s+)?link)\b/i.test(raw)) return true;
  if (/(?:^|\s)[A-Za-z]\s+[A-Za-z]\s+[A-Za-z]\s+[A-Za-z]\s+[A-Za-z](?:\s|$)/.test(raw)) return true;
  if (/(?:\btg\s*[:-]+\s*@|\btg\s+@|\binsta(?:gram)?\s*[&-:\s]*@|\bjoin\s+@|t\.me\/|wa\.me\/|for\s+full\s+videos?\s*tg)/i.test(raw)) return true;
  if (/^(?:https?:\/\/|www\.)/i.test(cleaned)) return true;
  if (/\b(\w{2,})\b(?:\s+\1\b){3,}/i.test(cleaned)) return true;

  // Strict Child Safety & Adult Compliance Shield (protects Google index & Adsterra account; allows valid JAV codes like SMA-615)
  const deLeeted = raw
    .replace(/[€3]/g, 'e')
    .replace(/[@4]/g, 'a')
    .replace(/0/g, 'o')
    .replace(/[!1]/g, 'i')
    .replace(/[$5]/g, 's')
    .replace(/7/g, 't');
  if (/\b(?:telegram|t\.me\/|wa\.me\/|link\s+in\s+bio)\b/i.test(deLeeted)) {
    return true;
  }
  if (/\b(?:smp|abg|remaja|anak|bocil|pelajar|siswi|underage|child|children|kid|kids|loli|shota|preteen|minor|14yo|15yo|16yo|17yo|school\s?girls?|after\s+school)\b/i.test(raw)) {
    return true;
  }
  if (/\b(?:school\s?girls?|underage|preteen|mom\s+son|sis\s+bro)\b/i.test(deLeeted)) {
    return true;
  }
  if (/\b(?:cewek?|sekolah|seragam|bandung|jakarta|indo|indonesia|viral|cantik|mesum|bokep|colmek|ngentot|dikocokin)\b.*\bsma\b|\bsma\b.*\b(?:bandung|jakarta|indo|indonesia|viral|cantik|hot|mesum|colmek|ngentot|enak|bokep|cewek?)\b/i.test(raw)) {
    return true;
  }
  return false;
}

/**
 * Smart SERP title cleaner: prevents unbalanced brackets, trailing dangling punctuation,
 * doubled FC2-PPV/JAV codes, and guarantees <= maxLen chars before optional brand suffix.
 */
function stripUnmatchedBrackets(str) {
  const chars = [...String(str || '')];
  const remove = new Set();
  for (const [open, close] of [['(', ')'], ['[', ']']]) {
    const stack = [];
    for (let i = 0; i < chars.length; i++) {
      if (chars[i] === open) stack.push(i);
      else if (chars[i] === close) {
        if (stack.length > 0) stack.pop();
        else remove.add(i);
      }
    }
    for (const idx of stack) remove.add(idx);
  }
  if (remove.size === 0) return chars.join('');
  return chars.filter((_, i) => !remove.has(i)).join('').replace(/\s+/g, ' ').trim();
}

export function truncateCleanClause(str, maxLen) {
  let out = String(str || '')
    .replace(/([a-z])\[([a-z])/gi, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();

  let cut = out;
  if (cut.length > maxLen) {
    cut = cut.slice(0, maxLen).trim();
    const lastSpace = cut.lastIndexOf(' ');
    if (lastSpace > Math.floor(maxLen * 0.45)) cut = cut.slice(0, lastSpace).trim();
  }

  // Always drop unclosed trailing '(' or '[' clauses even if string was already <= maxLen
  for (const [open, close] of [['(', ')'], ['[', ']']]) {
    while (cut.split(open).length > cut.split(close).length) {
      const idx = cut.lastIndexOf(open);
      if (idx > 14 && !cut.slice(idx).includes(close)) {
        cut = cut.slice(0, idx).trim();
      } else {
        break;
      }
    }
  }
  cut = stripUnmatchedBrackets(cut);
  cut = cut.replace(/[\s\-–—,:;&|!(/\[+]+$/g, '').trim();
  cut = stripUnmatchedBrackets(cut);
  return cut || out.slice(0, maxLen).replace(/[\s\-–—,:;&|!(/\[\])]+$/g, '').trim();
}

export function buildCleanVideoTitle(title, durationSec = 0, javCode = null, maxTotal = 60, brand = ' | LustHub') {
  let core = humanizeCopy(cleanSourceTitle(title) || String(title || '').trim());
  const is4k = /\b(4k|2160p|uhd)\b/i.test(core);
  const durMin = durationSec >= 60 ? Math.round(durationSec / 60) : 0;
  const qual = is4k ? '4K' : '1080p';
  const fullSpec = durMin > 0 ? ` (${durMin} min, ${qual}) \u2013 Free` : ` (${qual}) \u2013 Free`;
  const shortSpec = durMin > 0 ? ` (${durMin}m ${qual})` : ` (${qual})`;

  if (javCode) {
    // Normalize FC2PPV / spaced JAV codes in-place without EVER duplicating the prefix!
    const fc2m = javCode.match(/^FC2-PPV-(\d+)$/i);
    if (fc2m) {
      const fc2Re = new RegExp(`\\bFC2[-\\s]?PPV[-\\s]?${fc2m[1]}\\b`, 'gi');
      if (fc2Re.test(core)) {
        core = core.replace(fc2Re, javCode);
      } else {
        core = `${javCode} ${core}`;
      }
    } else {
      const [prefix, num] = javCode.split('-');
      const codeRe = new RegExp(`\\b${prefix}[-\\s]?${num}\\b`, 'gi');
      if (codeRe.test(core)) {
        core = core.replace(codeRe, javCode);
      } else if (!core.toUpperCase().replace(/[^A-Z0-9]/g, '').includes(javCode.replace(/[^A-Z0-9]/g, ''))) {
        core = `${javCode} ${core}`;
      }
    }
    // Collapse accidental duplicate adjacent JAV code tokens
    const dupRe = new RegExp(`(${javCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?:\\s+\\1)+`, 'gi');
    core = core.replace(dupRe, '$1').replace(/\s+/g, ' ').trim();
  }

  // Balance any already-unclosed brackets in source titles
  core = truncateCleanClause(core, 220);

  const maxForFull = maxTotal - fullSpec.length - brand.length;
  if (core.length <= maxForFull) {
    return `${core}${fullSpec}${brand}`;
  }
  const maxForShort = maxTotal - shortSpec.length - brand.length;
  if (core.length <= maxForShort) {
    return `${core}${shortSpec}${brand}`;
  }

  const maxBare = maxTotal - brand.length;
  // V9 Anti-Short-Truncation Recovery: prevent leading/early `[tag]` or `(Country 1997, Cast...)` from chopping titles down to < 35 chars!
  let cut = truncateCleanClause(core, maxBare);
  if (cut.length < 28 && core.length > cut.length + 8) {
    // Case A: square brackets right after JAV code or start (e.g., "FC2-PPV-4807332 [4K High Def...] Married Woman")
    const unwrapped = core.replace(/\[([^\]]{2,48})\]/g, ' $1 ').replace(/\s+/g, ' ').trim();
    const unwrappedCut = truncateCleanClause(unwrapped, maxBare);
    if (unwrappedCut.length > cut.length + 6) {
      cut = unwrappedCut;
    }
    // Case B: long parenthetical metadata "(Italy 1997, Anita Dark, ...)" — recover concise first clue (e.g. "Italy 1997")
    const parenM = core.match(/^([^(]{6,34})\s*\(([^)]{3,90})\)/);
    if (parenM && cut.length < 30) {
      const leadPart = parenM[1].trim();
      const firstClue = parenM[2].split(/[,;]/)[0].trim();
      if (firstClue && firstClue.length <= 16) {
        const clueSpec = durMin > 0 ? ` (${firstClue}, ${durMin}m ${qual})` : ` (${firstClue}, ${qual})`;
        if (leadPart.length + clueSpec.length + brand.length <= maxTotal) {
          return `${leadPart}${clueSpec}${brand}`;
        }
        const bareClue = ` (${firstClue})`;
        if (leadPart.length + bareClue.length + brand.length <= maxTotal) {
          cut = `${leadPart}${bareClue}`;
        }
      }
    }
  }

  // If truncation still left room for duration/quality spec (e.g. "(104m HD)"), append it to maximize SERP CTR!
  if (cut.length + fullSpec.length + brand.length <= maxTotal) {
    return `${cut}${fullSpec}${brand}`;
  }
  if (cut.length + shortSpec.length + brand.length <= maxTotal) {
    return `${cut}${shortSpec}${brand}`;
  }
  return `${cut}${brand}`;
}

/**
 * Deterministic copy cleaner removing AI-writing tells (em-dashes & cliché buzzwords) for natural Tier-1 prose.
 */
export function humanizeCopy(text) {
  let out = String(text || '').trim();
  if (!out) return '';
  out = out
    .replace(/\s*\u2014\s*/g, ', ')
    .replace(/\s*\u2013\s*/g, ' - ')
    .replace(/\bdelve\s+into\b/gi, 'explore')
    .replace(/\bdelves\s+into\b/gi, 'explores')
    .replace(/\bdive\s+into\b/gi, 'browse')
    .replace(/\bimmerse\s+yourself\s+in\b/gi, 'explore')
    .replace(/\bimmerse(s|d|ing)?\b/gi, 'step')
    .replace(/\bseamlessly\b/gi, 'smoothly')
    .replace(/\bseamless\b/gi, 'smooth')
    .replace(/\bunleash(es|ed|ing)?\b/gi, 'show')
    .replace(/\bnext-gen\b/gi, 'fast')
    .replace(/\bgame-changer\b/gi, 'upgrade')
    .replace(/\bpremier\b/gi, 'verified')
    .replace(/\bimmaculate\b/gi, 'sharp')
    .replace(/\bpristine\b/gi, 'sharp')
    .replace(/\bunparalleled\b/gi, 'standout')
    .replace(/\bunveil(s|ed|ing)?\b/gi, (_, sfx) => `show${sfx || ''}`)
    .replace(/\bunpretentious\b/gi, 'real')
    .replace(/\bcaptivating\b/gi, 'engaging')
    .replace(/\bcaptivate(s)?\b/gi, (_, sfx) => `draw${sfx || ''}`)
    .replace(/\btantalizing\b/gi, 'teasing')
    .replace(/\balluring\b/gi, 'striking')
    .replace(/\benticing\b/gi, 'appealing')
    .replace(/\bmesmerizing\b/gi, 'focused')
    .replace(/\belectrifying\b/gi, 'energetic')
    .replace(/\bunforgettable\b/gi, 'memorable')
    .replace(/\bvibrant\b/gi, 'vivid')
    .replace(/\bhigh-octane\b/gi, 'intense')
    .replace(/\bembark\s+on\b/gi, 'start')
    .replace(/\bembark(s|ed|ing)?\b/gi, 'start')
    .replace(/\btestament\s+to\b/gi, 'proof of')
    .replace(/\btestament\b/gi, 'example')
    .replace(/\boffering\s+viewers\b/gi, 'giving viewers')
    .replace(/\bcurated\s+selection\b/gi, 'verified collection')
    .replace(/\bshowcases\b/gi, 'features')
    .replace(/\bshowcase\b/gi, 'feature')
    .replace(/\btapestry\b/gi, 'mix')
    .replace(/\brealm\b/gi, 'world')
    .replace(/\bcrucial\b/gi, 'key')
    .replace(/\belevate(s|d)?\b/gi, (_, sfx) => `upgrade${sfx || ''}`)
    .replace(/\bin\s+the\s+realm\s+of\b/gi, 'in')
    .replace(/\bin\s+the\s+landscape\s+of\b/gi, 'in')
    .replace(/\butilize(s|d)?\b/gi, (_, sfx) => `use${sfx || ''}`)
    .replace(/\bfacilitate(s|d)?\b/gi, (_, sfx) => `help${sfx || ''}`)
    .replace(/\bfurthermore\b,?\s*/gi, 'Also, ')
    .replace(/\bmoreover\b,?\s*/gi, 'Also, ')
    .replace(/,\s*,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return out;
}

export function formatIsoDuration(seconds) {
  const total = Math.floor(Number(seconds) || 0);
  if (!Number.isFinite(total) || total <= 0) return undefined;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  let out = 'PT';
  if (hours > 0) out += `${hours}H`;
  if (minutes > 0) out += `${minutes}M`;
  if (secs > 0 || out === 'PT') out += `${secs}S`;
  return out;
}

export function formatDurationBadge(sec) {
  const total = Math.floor(Number(sec) || 0);
  if (!Number.isFinite(total) || total <= 0) return '';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatHumanDuration(sec) {
  const total = Math.floor(Number(sec) || 0);
  if (!Number.isFinite(total) || total <= 0) return '';
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (s > 0 || parts.length === 0) parts.push(`${s}s`);
  return parts.join(' ');
}

export function formatCompactViews(val) {
  const num = parseInt(String(val || '0').replace(/\D/g, ''), 10) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return num > 0 ? String(num) : '';
}

export function formatCategoryName(slug) {
  if (!slug) return 'All';
  const uppercaseWords = new Set(['fps', 'hd', 'jav', 'pov', 'bbw', 'vr', 'milf', '4k', 'uhd', 'pawg', 'dp', 'bbc']);
  const specialLabels = {
    'onlyfans': 'OnlyFans',
    'tiktok-viral': 'TikTok Viral',
    '4k-uhd': '4K UHD',
    'english-sub-jav': 'English Sub JAV',
  };
  if (specialLabels[slug]) return specialLabels[slug];
  return slug
    .split('-')
    .map(word => uppercaseWords.has(word.toLowerCase())
      ? word.toUpperCase()
      : word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function buildLocalizedUrl(lang, pathSuffix = '') {
  const cleanSuffix = pathSuffix && pathSuffix !== '/'
    ? (pathSuffix.startsWith('/') ? pathSuffix : `/${pathSuffix}`)
    : '';
  if (!lang || lang === 'en') {
    if (cleanSuffix === '/c/4k-uhd') return normalizeUrl(`${BASE_URL}/4k`);
    return normalizeUrl(cleanSuffix ? `${BASE_URL}${cleanSuffix}` : `${BASE_URL}/`);
  }
  return normalizeUrl(`${BASE_URL}/${lang}${cleanSuffix}`);
}

export function buildHreflangEntries(pathSuffix = '') {
  const entries = ALL_LOCALES.map(locale => ({
    hreflang: locale,
    href: buildLocalizedUrl(locale, pathSuffix),
  }));
  entries.push({
    hreflang: 'x-default',
    href: buildLocalizedUrl('en', pathSuffix),
  });
  return entries;
}

export function buildHreflangHtml(pathSuffix = '') {
  return buildHreflangEntries(pathSuffix)
    .map(({ hreflang, href }) => `    <link rel="alternate" hreflang="${escapeHtml(hreflang)}" href="${escapeHtml(href)}">`)
    .join('\n');
}

export function buildOgLocaleMetaHtml(activeLang = 'en') {
  const current = LOCALE_OG_MAP[activeLang] || 'en_US';
  const alternates = ALL_LOCALES
    .filter(l => l !== activeLang)
    .map(l => `    <meta property="og:locale:alternate" content="${LOCALE_OG_MAP[l]}">`)
    .join('\n');
  return `    <meta property="og:locale" content="${current}">\n${alternates}`;
}

export function buildLanguageSwitcherHtml(activeLang = 'en', pathSuffix = '') {
  const links = ALL_LOCALES.map(locale => {
    const meta = LOCALE_LABELS[locale];
    const href = buildLocalizedUrl(locale, pathSuffix).replace(BASE_URL, '') || '/';
    const isActive = locale === activeLang;
    return `<a href="${escapeHtml(href)}" hreflang="${escapeHtml(locale)}" class="lh-lang-pill${isActive ? ' is-active' : ''}" title="${escapeHtml(meta.name)}"${isActive ? ' aria-current="page"' : ''}>${meta.code}</a>`;
  }).join('');
  return `<nav class="lh-lang-bar" aria-label="Language">${links}</nav>`;
}

export function createWebSiteSchema(options = {}) {
  const lang = options.lang || 'en';
  const url = normalizeUrl(options.url || buildLocalizedUrl(lang, ''));
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${BASE_URL}/#website`,
    'name': SITE_DOMAIN,
    'alternateName': SITE_NAME,
    'url': url,
    'description': options.description || 'Free 18+ 4K and 1080p HD adult streaming across the US, UK, Canada, Australia, and Europe with zero signup.',
    'inLanguage': lang,
    'publisher': { '@id': `${BASE_URL}/#organization` },
    'potentialAction': {
      '@type': 'SearchAction',
      'target': {
        '@type': 'EntryPoint',
        'urlTemplate': `${BASE_URL}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function createOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${BASE_URL}/#organization`,
    'name': SITE_DOMAIN,
    'alternateName': SITE_NAME,
    'url': `${BASE_URL}/`,
    'logo': {
      '@type': 'ImageObject',
      'url': `${BASE_URL}/assets/icons/android-chrome-512x512.png`,
      'width': 512,
      'height': 512,
    },
    'description': 'High-speed mobile-first 18+ 4K and HD streaming platform built for North America, Europe, and global viewers.',
    'foundingDate': '2026',
    'publishingPrinciples': `${BASE_URL}/dmca`,
    'contactPoint': {
      '@type': 'ContactPoint',
      'contactType': 'customer support',
      'email': `admin@${SITE_DOMAIN}`,
      'url': `${BASE_URL}/contact`,
      'availableLanguage': ['en', 'de', 'fr', 'es', 'it', 'nl', 'pt', 'pl'],
    },
  };
}

export function createWebPageSchema(options = {}) {
  const url = normalizeUrl(options.url || `${BASE_URL}/`);
  const node = {
    '@type': options.type || 'WebPage',
    '@id': `${url}#webpage`,
    'url': url,
    'name': options.name || SITE_NAME,
    'inLanguage': options.inLanguage || 'en',
    'isPartOf': { '@id': `${BASE_URL}/#website` },
    'breadcrumb': { '@id': `${url}#breadcrumb` },
  };
  if (options.description) node.description = options.description;
  if (options.image) {
    node.primaryImageOfPage = {
      '@type': 'ImageObject',
      'url': normalizeUrl(options.image),
    };
  }
  return node;
}

export function createBreadcrumbSchema(items = [], pageUrl = null) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': items.map((item, index) => {
      const fullUrl = item.url.startsWith('http')
        ? item.url
        : `${BASE_URL}${item.url.startsWith('/') ? '' : '/'}${item.url}`;
      return {
        '@type': 'ListItem',
        'position': index + 1,
        'name': item.name,
        'item': normalizeUrl(fullUrl),
      };
    }),
  };
  if (pageUrl) schema['@id'] = `${normalizeUrl(pageUrl)}#breadcrumb`;
  return schema;
}

export function buildGraphSchema(nodes = []) {
  const clean = nodes.filter(Boolean).map(node => {
    const copy = { ...node };
    delete copy['@context'];
    return copy;
  });
  return { '@context': 'https://schema.org', '@graph': clean };
}

export function createVideoObjectSchema(video = {}, options = {}) {
  const canonicalUrl = normalizeUrl(options.canonicalUrl || `${BASE_URL}/v/${video.id}`);
  const title = options.title || video.title || 'Adult Video';
  const description = options.description || `Watch ${title} in full HD on ${SITE_DOMAIN}.`;

  let thumbUrl =
    options.thumbnailUrl ||
    video.default_thumb?.src ||
    (video.thumbs && video.thumbs[0]?.src) ||
    `${BASE_URL}/assets/icons/og-image.png`;
  if (!thumbUrl.startsWith('http')) {
    thumbUrl = `${BASE_URL}${thumbUrl.startsWith('/') ? '' : '/'}${thumbUrl}`;
  }
  thumbUrl = normalizeUrl(thumbUrl);

  let uploadISO = '2026-01-01T00:00:00Z';
  const rawDate = options.uploadDate || video.added || video.published;
  if (rawDate) {
    const formatted = String(rawDate).trim().replace(' ', 'T');
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      uploadISO = `${formatted}T00:00:00Z`;
    } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(formatted)) {
      uploadISO = formatted.length === 16 ? `${formatted}:00Z` : `${formatted}Z`;
    } else if (formatted.includes('Z') || /[+-]\d{2}:?\d{2}$/.test(formatted)) {
      uploadISO = formatted;
    } else {
      const parsed = Date.parse(formatted);
      if (Number.isFinite(parsed)) uploadISO = new Date(parsed).toISOString().replace(/\.\d{3}Z$/, 'Z');
    }
  }

  const durationSec = Number(options.durationSec || video.length_sec || video.duration || 0);
  const durationISO = formatIsoDuration(durationSec);
  const rawEmbed = options.embedUrl || video.embed || video.player || undefined;
  const embedUrl = rawEmbed ? normalizeUrl(rawEmbed) : undefined;
  const viewCount = parseInt(String(options.views ?? video.views ?? '0').replace(/\D/g, ''), 10) || 0;

  const schema = {
    '@type': 'VideoObject',
    '@id': `${canonicalUrl}#video`,
    'name': title,
    'description': description,
    'thumbnailUrl': [thumbUrl],
    'uploadDate': uploadISO,
    'url': canonicalUrl,
    'mainEntityOfPage': { '@id': `${canonicalUrl}#webpage` },
    'inLanguage': options.inLanguage || 'en',
    'isAccessibleForFree': true,
    'isFamilyFriendly': false,
    'contentRating': 'RTA-5042-1996-1400-1577-RTA',
    'potentialAction': {
      '@type': 'WatchAction',
      'target': canonicalUrl,
    },
    'publisher': {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      'name': SITE_DOMAIN,
      'logo': {
        '@type': 'ImageObject',
        'url': `${BASE_URL}/assets/icons/android-chrome-512x512.png`,
        'width': 512,
        'height': 512,
      },
    },
  };

  if (Array.isArray(options.actors) && options.actors.length > 0) {
    schema.actor = options.actors.map(a => ({
      '@type': 'Person',
      '@id': `${BASE_URL}/pornstar/${a.slug}#person`,
      'name': a.name,
      'url': `${BASE_URL}/pornstar/${a.slug}`,
    }));
  }
  if (Array.isArray(options.genres) && options.genres.length > 0) {
    schema.genre = options.genres.slice(0, 3);
  }
  if (options.studio && options.studio.slug && options.studio.prefix) {
    schema.productionCompany = {
      '@type': 'Organization',
      '@id': `${BASE_URL}/jav/${options.studio.slug}#studio`,
      'name': getJavStudioDisplayName(options.studio.prefix),
      'url': `${BASE_URL}/jav/${options.studio.slug}`,
    };
  }

  if (options.contentUrl && /\.(mp4|webm|m3u8)(\?|$)/i.test(options.contentUrl)) {
    schema.contentUrl = normalizeUrl(options.contentUrl);
  }
  if (durationISO) schema.duration = durationISO;
  if (embedUrl) schema.embedUrl = embedUrl;
  if (Array.isArray(options.keywords) && options.keywords.length > 0) {
    schema.keywords = options.keywords.join(', ');
  } else if (typeof options.keywords === 'string' && options.keywords.trim()) {
    schema.keywords = options.keywords.trim();
  }
  if (viewCount > 0) {
    schema.interactionStatistic = {
      '@type': 'InteractionCounter',
      'interactionType': { '@type': 'WatchAction' },
      'userInteractionCount': viewCount,
    };
  }

  return schema;
}

export function createItemListSchema(name, description, items = []) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    'name': name,
    'description': description,
    'numberOfItems': items.length,
    'itemListElement': items.map((item, index) => {
      const fullUrl = item.url.startsWith('http')
        ? item.url
        : `${BASE_URL}${item.url.startsWith('/') ? '' : '/'}${item.url}`;
      const entry = {
        '@type': 'ListItem',
        'position': index + 1,
        'name': item.title,
        'url': normalizeUrl(fullUrl),
      };
      if (item.image) entry.image = normalizeUrl(item.image);
      return entry;
    }),
  };
}

export function serializeSchema(schema) {
  const json = JSON.stringify(schema).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

export function expandRuntimeVideo(rec) {
  if (!rec || typeof rec !== 'object') return null;
  if (rec.video_id) {
    if (rec.status !== 'enriched' || !rec.model || rec.model === 'mock-enricher') return null;
    if (isSpamVideoTitle(rec.title)) return null;
    return rec;
  }
  if (!rec.id) return null;
  return {
    video_id: rec.id,
    title: rec.t || '',
    slug: rec.s || rec.id,
    thumbnail: rec.th || '',
    seo_title: rec.st || '',
    meta_description: rec.md || '',
    summary: rec.sm || '',
    highlights: Array.isArray(rec.hl) ? rec.hl : [],
    tags: Array.isArray(rec.tg) ? rec.tg : [],
    faq: Array.isArray(rec.fq)
      ? rec.fq.map(pair => Array.isArray(pair) ? { question: pair[0], answer: pair[1] } : pair)
      : [],
    generated_at: rec.at || '',
    views: Number(rec.vw || 0),
    duration: Number(rec.du || 0),
    rating: Number(rec.rt || 0),
    ix: rec.ix === 1 ? 1 : (rec.ix === 0 ? 0 : undefined),
    dupOf: rec.dp || '',
    status: 'enriched',
    model: 'runtime',
  };
}
