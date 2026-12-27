/**
 * lib/index-gate.js
 * V5 Single Source of Truth for Search Index Quality Gating.
 * Keeps Tier-1 US/EU/JAV high-demand pages indexed while cleanly setting
 * `noindex, follow` on low-demand (<5K views), Tier-3 non-English, explicit
 * blood-family, mojibake, or thin pages (pages stay live & monetized with Adsterra).
 */

import { cleanSourceTitle, extractJavCode, isSpamVideoTitle } from './schema.js';

export const MIN_INDEX_VIEWS = 5000;
export const MIN_INDEX_DURATION_SEC = 120;
export const MIN_INDEX_TITLE_LEN = 16;
export const MIN_INDEX_SUMMARY_LEN = 90;

export const UHD_RE = /\b(4k|2160p|uhd|ultra\s*hd)\b/i;

// Tier-3 Indonesian / Malay / Hindi / Urdu / Desi / Tagalog / Vietnamese slang markers (avoids French/German cognates like "tante")
export const NON_EN_TIER3_RE = /\b(ngentot|bokep|sampek|berujung|mainnya|cewek|choda|chudai|bhabhi|lejaakr|memek|kontol|colmek|ngewe|mertua|mantu|pasutri|mahasiswi|rumahan|tobrut|sepong|sange|crot|binal|ukhti|skandal|mantep|dengerin|entot|punjabi|hindi|tamil|mallu|desi|pakistani|jakarta|bandung|indo|indonesia|jilbab|kosan|ayanknya|brondong|emak|kakak|sampe|muncrat|meki|punjab|urdu|marathi|telugu|bengali|malay|melayu|tudung|aweks?|awek|abg|coly|colok|pepek|tempik|bugil|mesum|ngocok|lonte|bispak|open\s*bo|tante\s+(?:tobrut|digangbang|indo|montok|sange|girang|genit|nakal)|pinay|tinira|patalikod|kantutan|kantot|iyutan|iyot|jakol|chupa|libog|pepe|titi|sarap|tikiman|bayaw|eabab|kabang|swerte|kuya|vivamax|tagalog|filipin[ao]s?|philipin[ao]s?|cebuana|dit\s+nhau|bu\s+cac|gai\s+xinh|phim\s+sex|clip\s+sex|viet\s*nam|sex\s+viet|pinayhunter)\b/i;

// Explicit blood-family incest markers (mainstream "stepmom"/"stepsis" roleplay remains allowed)
export const REAL_FAMILY_RE = /\b(incest|virgin\s+son|mother\s*(?:&|and|-)\s*(?:her\s+)?(?:virgin\s+)?son|son\s+fucks?\s+(?:his\s+)?(?:real\s+)?(?:mom|mother)\b|real\s+(?:mom|mother|sister|dad|father|brother|daughter)\b|daughter\s*(?:&|and|-)\s*(?:her\s+)?(?:real\s+)?father|my\s+real\s+(?:mom|mother|sister|son|daughter)|brother\s+fucks?\s+(?:his\s+)?(?:real\s+)?sister|father\s+fucks?\s+(?:his\s+)?(?:real\s+)?daughter|fucks?\s+(?:his|her)\s+own\s+(?:mom|mother|son|sister|daughter|father|brother)|mom\s+son\s+sex)\b/i;

// Broken UTF-8/Latin1 mojibake artifacts in titles
export const BROKEN_MOJIBAKE_RE = /[ÃÂð]|í\s*´|ê¹|â€[\x80-\x9f]|ï¸/;

export function deLeet(str) {
  return String(str || '')
    .replace(/[€3]/g, 'e')
    .replace(/[@4]/g, 'a')
    .replace(/[0]/g, 'o')
    .replace(/[!1]/g, 'i')
    .replace(/[$5]/g, 's')
    .replace(/[7]/g, 't');
}

export function isNonEnglishTier3(text) {
  return NON_EN_TIER3_RE.test(String(text || ''));
}

export function isExplicitBloodFamily(title) {
  const raw = String(title || '');
  if (REAL_FAMILY_RE.test(raw)) return true;
  const deleeted = deLeet(raw);
  if (/\b(?:mom\s+son|sis\s+bro|incest)\b/i.test(deleeted)) return true;
  return false;
}

export function hasBrokenMojibake(title) {
  return BROKEN_MOJIBAKE_RE.test(String(title || ''));
}

export function is4kVideo(v) {
  if (!v) return false;
  if (v.is4k === true || v.isUhd === true) return true;
  const title = v.title || v.t || '';
  const tags = Array.isArray(v.tags) ? v.tags : (Array.isArray(v.tg) ? v.tg : []);
  return UHD_RE.test(`${title} ${tags.join(' ')}`);
}

/**
 * Evaluates whether a video watch page merits search-engine indexation.
 * Accepts either expanded records (`title`, `views`, `duration`, `summary`, `tags`, `status`)
 * or compact shard records (`t`, `vw`, `du`, `sm`, `tg`, `st`).
 */
export function evaluateIndexGate(v) {
  if (!v || typeof v !== 'object') return { indexable: false, reason: 'empty' };
  if (v.compliance_blocked) return { indexable: false, reason: 'compliance' };

  const status = v.status || 'enriched';
  if (status !== 'enriched') return { indexable: false, reason: 'not-enriched' };

  const rawTitle = String(v.title || v.t || '').trim();
  const title = cleanSourceTitle(rawTitle) || rawTitle;
  if (!title || isSpamVideoTitle(rawTitle) || isSpamVideoTitle(title)) {
    return { indexable: false, reason: 'spam' };
  }

  const tags = Array.isArray(v.tags) ? v.tags : (Array.isArray(v.tg) ? v.tg : []);
  const hay = `${title} ${tags.join(' ')}`;

  if (isNonEnglishTier3(title) || isNonEnglishTier3(hay)) {
    return { indexable: false, reason: 'non-en-tier3' };
  }

  if (isExplicitBloodFamily(rawTitle) || isExplicitBloodFamily(title)) {
    return { indexable: false, reason: 'blood-family' };
  }

  if (hasBrokenMojibake(rawTitle)) {
    return { indexable: false, reason: 'mojibake' };
  }

  const seoTitle = String(v.seo_title || v.st || '');
  const javCode = v.javCode || extractJavCode(title) || extractJavCode(seoTitle);
  const uhd = is4kVideo(v);

  if (!javCode && title.length < MIN_INDEX_TITLE_LEN) {
    return { indexable: false, reason: 'short-title' };
  }

  const summary = String(v.summary || v.sm || '').trim();
  if (summary && summary.length < MIN_INDEX_SUMMARY_LEN && !javCode && !uhd) {
    return { indexable: false, reason: 'thin-summary' };
  }

  const duration = Number(v.duration ?? v.du ?? 0);
  if (duration > 0 && duration < MIN_INDEX_DURATION_SEC && !uhd && !javCode) {
    return { indexable: false, reason: 'short-clip' };
  }

  const views = Number(v.views ?? v.vw ?? 0);
  const strongDemand = views >= MIN_INDEX_VIEWS || uhd || Boolean(javCode);
  if (!strongDemand) {
    return { indexable: false, reason: 'low-views' };
  }

  return { indexable: true, reason: 'pass', is4k: uhd, javCode: javCode || null };
}

export function isIndexable(v) {
  return evaluateIndexGate(v).indexable;
}
