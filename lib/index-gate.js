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

// Tier-3 Indonesian / Malay / Hindi / Urdu / Desi / Tagalog / Vietnamese slang & Indian-escort-city markers (avoids French/German cognates like standalone "tante")
export const NON_EN_TIER3_RE = /\b(ngentot|ngentod|bokep|sampek|berujung|mainnya|cewek|choda|chudai|chudwaya|chudwati|bhabhi|bhabi|lejaakr|memek|kontol|colmek|ngewe|mertua|mantu|pasutri|mahasiswi|rumahan|tobrut|sepong|sange|crot|binal|ukhti|skandal|mantep|manteb|mantap|dengerin|entot|punjabi|hindi|tamil|mallu|desi|deshi|pakistani|jakarta|bandung|indo|indonesia|jilbab|kosan|kost|ayanknya|brondong|emak|kakak|sampe|muncrat|meki|punjab|urdu|marathi|telugu|bengali|kerala|kannada|gujarati|haryanvi|bhojpuri|rajasthani|malay|melayu|tudung|aweks?|awek|abg|coly|colok|pepek|tempik|bugil|mesum|ngocok|lonte|bispak|open\s*bo|pejuh|nenen|toket|bohai|montok|bening|cantik|pacar(?:an)?|mantan|selingkuh|goyang|bercinta|dugem|enak(?:nya)?|malam\s+minggu|bareng|ojol|terbaru|tetangga(?:ku)?|kasur|intip|ibu\s+kost|perawan|bule|jatah|janda|pak\s+rt|masuk\s+ke\s+rumah|dinas\s+luar|main\s+sama|sekretaris|diperkosa|pemersatu|hijabers|jilboobs|pulang\s+gawe|jebakan|disimpen|dulu|ngajak|minta|sambil|sama\s+stw|budak|jom|sedap|lancap|tetek|cipap|kote|puki|yang\s+(?:cantik|hot|seksi|montok|bohai|bening|gede)|dengan\s+(?:pacar|mantan|tetangga|kang|ibu|tante|cewek|bule|suami|istri)|sama\s+(?:pacar|mantan|tante|cewek|ibu|suami|istri|brondong)|di\s+(?:kost|hotel|kamar|mobil|toilet|kebun|sawah)|tante\s+(?:tobrut|digangbang|indo|montok|sange|girang|genit|nakal|prank|ngasih|asal)|pinay|tinira|patalikod|kantutan|kantot|iyutan|iyot|jakol|chupa|libog|pepe|titi|sarap|tikiman|bayaw|eabab|kabang|swerte|kuya|vivamax|tagalog|filipin[ao]s?|philipin[ao]s?|cebuana|dit\s+nhau|bu\s+cac|gai\s+xinh|phim\s+sex|clip\s+sex|viet\s*nam|sex\s+viet|pinayhunter|devar|jija|sali|saali|sasur|bahu|lund|chut|gaand|gand|boobe|maza\s+liya|ke\s+sath|ne\s+sex|sex\s+kiya|ladki|kaamwali|oyo\s+mein|room\s+mein|ghar\s+mein|raat\s+mein|lahore|karachi|islamabad|noida|patna|kolkata|gurgaon|lucknow|jaipur|indore|bhopal|kanpur|nagpur|surat|vadodara|ludhiana|chandigarh|coimbatore|madurai|chennai|hyderabad|bangalore|mumbai|pune|delhi|sub\s+thai)\b/i;

// Unmistakable single Indonesian/Malay words & phrases (0 English/EU false positives)
const ID_SINGLE_RE = /\b(pengajian|gersang|pamit|ijin|pijat|mbak|tukang\s+kebun|orang\s+tua|ilmu\s+pijat|ai\s+drama\s*-\s*(?:ijin|mba|mas|pak|bu)|pak\s+[a-z]{3,}|mba\s+[a-z]{3,}|mas\s+(?:aldi|budi|agus|joko|andi|dedi|eko|rudi|toni|yanto|heri)|istri\s+(?:tetangga|orang|teman|bos|muda|cantik|nakal|selingkuh)|suami\s+(?:orang|tidur|kerja|pergi|pulang)|kamar\s+mandi|buka\s+baju|ganti\s+baju|tidur\s+bareng|tidur\s+sama|main\s+belakang|main\s+kasar|ngintip|diintip|dipaksa|dirayu|digoda|digenjot|diembat|digilir|diboking|booking\s+cewek|pijat\s+plus|terapis\s+pijat|cewek\s+pijat|ibu\s+muda|tante\s+muda|tante\s+girang|duda|perjaka|brondong|kepergok|ketahuan|kebelet|nafsu|birahi|desahan|mendesah|nyepong|disepong|ngemut|dikocok|ngocokin|dimasukin|keluar\s+didalam|crot\s+didalam|crot\s+dimuka|kencingin|becek|sempit|gede\s+banget|enak\s+banget|mantap\s+banget|perkosa|memperkosa|diperkosa)\b/i;

// Multi-token Indonesian/Malay function-word set (>= 2 distinct tokens in title => guaranteed Indonesian/Malay)
const ID_FUNC_SET = new Set([
  'aku', 'kamu', 'yang', 'dengan', 'untuk', 'dari', 'mau', 'bisa', 'udah', 'sudah', 'tidak', 'nggak',
  'sama', 'atau', 'tapi', 'karena', 'kalau', 'bikin', 'lagi', 'buat', 'pijat', 'orang', 'tua', 'rumah',
  'kamar', 'tukang', 'kebun', 'istri', 'suami', 'tetangga', 'malam', 'siang', 'pulang', 'pergi', 'tidur',
  'mandi', 'masuk', 'keluar', 'baru', 'lama', 'enak', 'banget', 'sekali', 'sendiri', 'bersama', 'cewek',
  'cowok', 'gadis', 'wanita', 'pria', 'mbak', 'mba', 'pak', 'ibu', 'bapak', 'adik', 'kakak', 'teman',
  'bos', 'kantor', 'mobil', 'jalan', 'belakang', 'depan', 'atas', 'bawah', 'dalam', 'luar',
  'punya', 'kasih', 'minta', 'ambil', 'lihat', 'dengar', 'bilang', 'tanya', 'jawab',
  'kena', 'kenapa', 'gimana', 'dimana', 'kapan', 'siapa', 'berapa', 'semua', 'banyak', 'sedikit',
  'besar', 'kecil', 'panjang', 'pendek', 'putih', 'hitam', 'merah', 'basah', 'panas', 'dingin',
  'pelan', 'cepat', 'keras', 'lembut', 'nikmat', 'puas', 'lemas', 'capek', 'malu', 'takut', 'berani',
]);

// Non-Latin script detector for low-demand Thai or predominantly untranslated CJK/Arabic/Devanagari titles
const THAI_SCRIPT_RE = /[\u0E00-\u0E7F]/;
const NON_LATIN_CHAR_RE = /[\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/g;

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
  const s = String(text || '');
  if (!s) return false;
  if (NON_EN_TIER3_RE.test(s) || ID_SINGLE_RE.test(s)) return true;
  const tokens = s.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  let hits = 0;
  const seen = new Set();
  for (const t of tokens) {
    if (ID_FUNC_SET.has(t) && !seen.has(t)) {
      seen.add(t);
      hits++;
      if (hits >= 2) return true;
    }
  }
  return false;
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

  // Block Thai script or predominantly non-Latin titles that lack meaningful English text
  if (THAI_SCRIPT_RE.test(title)) {
    return { indexable: false, reason: 'non-en-script' };
  }
  const nonLatinMatches = title.match(NON_LATIN_CHAR_RE) || [];
  const latinLetters = (title.match(/[A-Za-z]/g) || []).length;
  if (nonLatinMatches.length >= 6 && latinLetters < 16) {
    return { indexable: false, reason: 'non-en-script' };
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
