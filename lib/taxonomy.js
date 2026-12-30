/**
 * lib/taxonomy.js
 * Data-driven US/EU/JAV Long-Tail Compound Hub definitions (192 high-intent pairs)
 * + unique editorial/FAQ generator + JAV studio code taxonomy.
 * Only hubs with >= MIN_COMPOUND_VIDEOS (12) alive verified videos activate in runtime & sitemap.
 */

import { SITE_DOMAIN, formatCategoryName, formatCompactViews } from './schema.js';

export const MIN_COMPOUND_VIDEOS = 12;

export const COMPOUND_GROUPS = {
  'european': 'European Geo Niches',
  'format-4k': '4K UHD & High-Definition',
  'jav-asian': 'Japanese JAV & Asian',
  'amateur': 'Amateur & Homemade',
  'milf-step': 'MILF, Mature & Family Roleplay',
  'ethnicity': 'Blonde, Brunette, Latina & Ebony',
  'creator-action': 'Creators, Fetish & Hardcore',
};

const R = {
  uhd: /\b(4k|uhd|2160p|ultra\s*hd)\b/i,
  milf: /\b(milf|mature|stepmom|mom)\b/i,
  stepmom: /\b(stepmom|step\s*mom)\b/i,
  stepsis: /\b(stepsis|step\s*sis|stepsister)\b/i,
  amateur: /\b(amateur|homemade|real\s+couple)\b/i,
  homemade: /\bhomemade\b/i,
  pov: /\bpov\b/i,
  blonde: /\bblonde\b/i,
  brunette: /\bbrunette\b/i,
  latina: /\blatina\b/i,
  ebony: /\bebony\b/i,
  redhead: /\bredhead\b/i,
  anal: /\banal\b/i,
  creampie: /\bcreampie\b/i,
  bigTits: /\b(big\s*tits|busty|huge\s*tits|big\s*boobs)\b/i,
  bigAss: /\b(big\s*ass|pawg|thick\s*ass|booty)\b/i,
  pawg: /\bpawg\b/i,
  threesome: /\b(threesome|ffm|mmf)\b/i,
  lesbian: /\blesbian\b/i,
  blowjob: /\b(blowjob|bj|deepthroat|oral)\b/i,
  deepthroat: /\bdeepthroat\b/i,
  cumshot: /\b(cumshot|facial)\b/i,
  hardcore: /\bhardcore\b/i,
  massage: /\bmassage\b/i,
  squirt: /\bsquirt\b/i,
  lingerie: /\b(lingerie|stockings|nylon)\b/i,
  stockings: /\b(stockings|pantyhose|nylon)\b/i,
  doggystyle: /\bdoggystyle\b/i,
  office: /\b(office|secretary|boss)\b/i,
  mature: /\bmature\b/i,
  housewife: /\b(mature|housewife|married)\b/i,
  gangbang: /\b(gangbang|orgy|group)\b/i,
  petite: /\bpetite\b/i,
  vintage: /\b(vintage|classic|retro|198\d|199\d)\b/i,
  bbc: /\b(bbc|interracial|black)\b/i,
  interracial: /\b(interracial|bbc)\b/i,
  onlyfans: /\b(onlyfans|fansly)\b/i,
  solo: /\b(solo|masturb|dildo)\b/i,
  bbw: /\bbbw\b/i,
  hotwife: /\b(hotwife|cuckold)\b/i,
  college: /\b(college|dorm|student)\b/i,
  public: /\b(public|outdoor)\b/i,
  cosplay: /\bcosplay\b/i,
  couple: /\bcouple\b/i,
  european: /\b(european|euro|german|deutsch|french|francaise|spanish|espanol|italian|italiana|czech|prague|british|russian|dutch|polish)\b/i,
  german: /\b(german|deutsch|berlin|munich|hamburg)\b/i,
  french: /\b(french|francaise|paris|lyon)\b/i,
  spanish: /\b(spanish|espanol|madrid|barcelona)\b/i,
  italian: /\b(italian|italiana|italy|rome|milan)\b/i,
  czech: /\b(czech|prague)\b/i,
  british: /\b(british|uk|london)\b/i,
  russian: /\b(russian|slavic|moscow)\b/i,
  jav: /\b(jav|japanese)\b/i,
  engSub: /\b(eng\s*sub|english\s*sub|subtitled)\b/i,
  uncensored: /\b(uncensored|leaked|decensored)\b/i,
  reducingMosaic: /\b(reduc\w*\s+mosaic|mosaic\s+reduc\w*|decensored|uncensored)\b/i,
  wife: /\b(wife|married|housewife|ntr)\b/i,
  asian: /\basian\b/i,
  casting: /\b(casting|agent|streets|amateur|public)\b/i,
  pureCasting: /\bcasting\b/i,
  germanHome: /\b(homemade|amateur|privat)\b/i,
};

function def(slug, name, group, parents, query, rA, rB) {
  return { slug, name, group, parents, query, match: [rA, rB] };
}

export const COMPOUND_HUB_DEFS = [
  // 1. European Geo x Niche (Massive EU search volume, low competition)
  def('european-amateur', 'European Amateur', 'european', ['european', 'amateur'], 'european amateur', R.european, R.amateur),
  def('european-milf', 'European MILF', 'european', ['european', 'milf'], 'european milf', R.european, R.milf),
  def('european-anal', 'European Anal', 'european', ['european', 'anal'], 'european anal', R.european, R.anal),
  def('european-blonde', 'European Blonde', 'european', ['european', 'blonde'], 'european blonde', R.european, R.blonde),
  def('european-brunette', 'European Brunette', 'european', ['european', 'brunette'], 'european brunette', R.european, R.brunette),
  def('european-big-tits', 'European Big Tits', 'european', ['european', 'big-tits'], 'european big tits', R.european, R.bigTits),
  def('european-creampie', 'European Creampie', 'european', ['european', 'creampie'], 'european creampie', R.european, R.creampie),
  def('european-pov', 'European POV', 'european', ['european', 'pov'], 'european pov', R.european, R.pov),
  def('european-threesome', 'European Threesome', 'european', ['european', 'threesome'], 'european threesome', R.european, R.threesome),
  def('european-lesbian', 'European Lesbian', 'european', ['european', 'lesbian'], 'european lesbian', R.european, R.lesbian),
  def('german-amateur', 'German Amateur', 'european', ['german', 'amateur'], 'german amateur', R.german, R.amateur),
  def('german-milf', 'German MILF', 'european', ['german', 'milf'], 'german milf', R.german, R.milf),
  def('german-anal', 'German Anal', 'european', ['german', 'anal'], 'german anal', R.german, R.anal),
  def('german-blonde', 'German Blonde', 'european', ['german', 'blonde'], 'german blonde', R.german, R.blonde),
  def('german-big-tits', 'German Big Tits', 'european', ['german', 'big-tits'], 'german big tits', R.german, R.bigTits),
  def('french-amateur', 'French Amateur', 'european', ['french', 'amateur'], 'french amateur', R.french, R.amateur),
  def('french-milf', 'French MILF', 'european', ['french', 'milf'], 'french milf', R.french, R.milf),
  def('french-anal', 'French Anal', 'european', ['french', 'anal'], 'french anal', R.french, R.anal),
  def('spanish-amateur', 'Spanish Amateur', 'european', ['spanish', 'amateur'], 'spanish amateur', R.spanish, R.amateur),
  def('spanish-milf', 'Spanish MILF', 'european', ['spanish', 'milf'], 'spanish milf', R.spanish, R.milf),
  def('italian-amateur', 'Italian Amateur', 'european', ['italian', 'amateur'], 'italian amateur', R.italian, R.amateur),
  def('italian-milf', 'Italian MILF', 'european', ['italian', 'milf'], 'italian milf', R.italian, R.milf),
  def('czech-casting', 'Czech Casting', 'european', ['czech', 'casting'], 'czech casting', R.czech, R.casting),
  def('czech-amateur', 'Czech Amateur', 'european', ['czech', 'amateur'], 'czech amateur', R.czech, R.amateur),
  def('british-amateur', 'British Amateur', 'european', ['british', 'amateur'], 'british amateur', R.british, R.amateur),
  def('british-milf', 'British MILF', 'european', ['british', 'milf'], 'british milf', R.british, R.milf),
  def('russian-amateur', 'Russian Amateur', 'european', ['russian', 'amateur'], 'russian amateur', R.russian, R.amateur),
  def('russian-anal', 'Russian Anal', 'european', ['russian', 'anal'], 'russian anal', R.russian, R.anal),
  def('russian-milf', 'Russian MILF', 'european', ['russian', 'milf'], 'russian milf', R.russian, R.milf),

  // 2. 4K UHD Format x Niche
  def('4k-milf', '4K MILF', 'format-4k', ['4k-uhd', 'milf'], '4k milf', R.uhd, R.milf),
  def('4k-amateur', '4K Amateur', 'format-4k', ['4k-uhd', 'amateur'], '4k amateur', R.uhd, R.amateur),
  def('4k-pov', '4K POV', 'format-4k', ['4k-uhd', 'pov'], '4k pov', R.uhd, R.pov),
  def('4k-blonde', '4K Blonde', 'format-4k', ['4k-uhd', 'blonde'], '4k blonde', R.uhd, R.blonde),
  def('4k-brunette', '4K Brunette', 'format-4k', ['4k-uhd', 'brunette'], '4k brunette', R.uhd, R.brunette),
  def('4k-latina', '4K Latina', 'format-4k', ['4k-uhd', 'latina'], '4k latina', R.uhd, R.latina),
  def('4k-anal', '4K Anal', 'format-4k', ['4k-uhd', 'anal'], '4k anal', R.uhd, R.anal),
  def('4k-creampie', '4K Creampie', 'format-4k', ['4k-uhd', 'creampie'], '4k creampie', R.uhd, R.creampie),
  def('4k-big-tits', '4K Big Tits', 'format-4k', ['4k-uhd', 'big-tits'], '4k big tits', R.uhd, R.bigTits),
  def('4k-big-ass', '4K Big Ass', 'format-4k', ['4k-uhd', 'big-ass'], '4k big ass', R.uhd, R.bigAss),
  def('4k-threesome', '4K Threesome', 'format-4k', ['4k-uhd', 'threesome'], '4k threesome', R.uhd, R.threesome),
  def('4k-lesbian', '4K Lesbian', 'format-4k', ['4k-uhd', 'lesbian'], '4k lesbian', R.uhd, R.lesbian),
  def('4k-ebony', '4K Ebony', 'format-4k', ['4k-uhd', 'ebony'], '4k ebony', R.uhd, R.ebony),
  def('4k-european', '4K European', 'format-4k', ['4k-uhd', 'european'], '4k european', R.uhd, R.european),
  def('4k-onlyfans', '4K OnlyFans', 'format-4k', ['4k-uhd', 'onlyfans'], '4k onlyfans', R.uhd, R.onlyfans),
  def('4k-massage', '4K Massage', 'format-4k', ['4k-uhd', 'massage'], '4k massage', R.uhd, R.massage),
  def('4k-blowjob', '4K Blowjob', 'format-4k', ['4k-uhd', 'blowjob'], '4k blowjob', R.uhd, R.blowjob),
  def('4k-hardcore', '4K Hardcore', 'format-4k', ['4k-uhd', 'hardcore'], '4k hardcore', R.uhd, R.hardcore),

  // 3. Japanese JAV & Asian Long-Tail
  def('english-sub-jav', 'English Sub JAV', 'jav-asian', ['japanese', 'asian'], 'japanese english sub', R.jav, R.engSub),
  def('uncensored-jav', 'Uncensored JAV', 'jav-asian', ['japanese', 'asian'], 'uncensored jav', R.jav, R.uncensored),
  def('japanese-milf', 'Japanese MILF', 'jav-asian', ['japanese', 'milf'], 'japanese milf', R.jav, R.milf),
  def('japanese-creampie', 'Japanese Creampie', 'jav-asian', ['japanese', 'creampie'], 'japanese creampie', R.jav, R.creampie),
  def('japanese-massage', 'Japanese Massage', 'jav-asian', ['japanese', 'massage'], 'japanese massage', R.jav, R.massage),
  def('japanese-big-tits', 'Japanese Big Tits', 'jav-asian', ['japanese', 'big-tits'], 'japanese big tits', R.jav, R.bigTits),
  def('asian-amateur', 'Asian Amateur', 'jav-asian', ['asian', 'amateur'], 'asian amateur', R.asian, R.amateur),
  def('asian-creampie', 'Asian Creampie', 'jav-asian', ['asian', 'creampie'], 'asian creampie', R.asian, R.creampie),
  def('asian-pov', 'Asian POV', 'jav-asian', ['asian', 'pov'], 'asian pov', R.asian, R.pov),
  def('asian-milf', 'Asian MILF', 'jav-asian', ['asian', 'milf'], 'asian milf', R.asian, R.milf),
  def('asian-anal', 'Asian Anal', 'jav-asian', ['asian', 'anal'], 'asian anal', R.asian, R.anal),
  def('asian-blowjob', 'Asian Blowjob', 'jav-asian', ['asian', 'blowjob'], 'asian blowjob', R.asian, R.blowjob),
  def('asian-massage', 'Asian Massage', 'jav-asian', ['asian', 'massage'], 'asian massage', R.asian, R.massage),
  def('asian-big-tits', 'Asian Big Tits', 'jav-asian', ['asian', 'big-tits'], 'asian big tits', R.asian, R.bigTits),

  // 4. Amateur & Homemade
  def('amateur-pov', 'Amateur POV', 'amateur', ['amateur', 'pov'], 'amateur pov', R.amateur, R.pov),
  def('amateur-creampie', 'Amateur Creampie', 'amateur', ['amateur', 'creampie'], 'amateur creampie', R.amateur, R.creampie),
  def('amateur-anal', 'Amateur Anal', 'amateur', ['amateur', 'anal'], 'amateur anal', R.amateur, R.anal),
  def('amateur-blowjob', 'Amateur Blowjob', 'amateur', ['amateur', 'blowjob'], 'amateur blowjob', R.amateur, R.blowjob),
  def('amateur-threesome', 'Amateur Threesome', 'amateur', ['amateur', 'threesome'], 'amateur threesome', R.amateur, R.threesome),
  def('amateur-lesbian', 'Amateur Lesbian', 'amateur', ['amateur', 'lesbian'], 'amateur lesbian', R.amateur, R.lesbian),
  def('amateur-squirt', 'Amateur Squirt', 'amateur', ['amateur', 'squirt'], 'amateur squirt', R.amateur, R.squirt),
  def('amateur-milf', 'Amateur MILF', 'amateur', ['amateur', 'milf'], 'amateur milf', R.amateur, R.milf),
  def('amateur-blonde', 'Amateur Blonde', 'amateur', ['amateur', 'blonde'], 'amateur blonde', R.amateur, R.blonde),
  def('amateur-brunette', 'Amateur Brunette', 'amateur', ['amateur', 'brunette'], 'amateur brunette', R.amateur, R.brunette),
  def('amateur-latina', 'Amateur Latina', 'amateur', ['amateur', 'latina'], 'amateur latina', R.amateur, R.latina),
  def('amateur-ebony', 'Amateur Ebony', 'amateur', ['amateur', 'ebony'], 'amateur ebony', R.amateur, R.ebony),
  def('amateur-big-tits', 'Amateur Big Tits', 'amateur', ['amateur', 'big-tits'], 'amateur big tits', R.amateur, R.bigTits),
  def('amateur-big-ass', 'Amateur Big Ass', 'amateur', ['amateur', 'big-ass'], 'amateur big ass', R.amateur, R.bigAss),
  def('amateur-interracial', 'Amateur Interracial', 'amateur', ['amateur', 'interracial'], 'amateur interracial', R.amateur, R.interracial),
  def('amateur-couple', 'Amateur Couple', 'amateur', ['amateur', 'homemade'], 'amateur couple', R.amateur, R.couple),
  def('homemade-creampie', 'Homemade Creampie', 'amateur', ['homemade', 'creampie'], 'homemade creampie', R.homemade, R.creampie),
  def('homemade-pov', 'Homemade POV', 'amateur', ['homemade', 'pov'], 'homemade pov', R.homemade, R.pov),
  def('homemade-anal', 'Homemade Anal', 'amateur', ['homemade', 'anal'], 'homemade anal', R.homemade, R.anal),
  def('homemade-blowjob', 'Homemade Blowjob', 'amateur', ['homemade', 'blowjob'], 'homemade blowjob', R.homemade, R.blowjob),

  // 5. MILF, Stepmom & Stepsis
  def('milf-anal', 'MILF Anal', 'milf-step', ['milf', 'anal'], 'milf anal', R.milf, R.anal),
  def('milf-creampie', 'MILF Creampie', 'milf-step', ['milf', 'creampie'], 'milf creampie', R.milf, R.creampie),
  def('milf-pov', 'MILF POV', 'milf-step', ['milf', 'pov'], 'milf pov', R.milf, R.pov),
  def('milf-threesome', 'MILF Threesome', 'milf-step', ['milf', 'threesome'], 'milf threesome', R.milf, R.threesome),
  def('milf-lesbian', 'MILF Lesbian', 'milf-step', ['milf', 'lesbian'], 'milf lesbian', R.milf, R.lesbian),
  def('milf-big-tits', 'MILF Big Tits', 'milf-step', ['milf', 'big-tits'], 'milf big tits', R.milf, R.bigTits),
  def('milf-big-ass', 'MILF Big Ass', 'milf-step', ['milf', 'big-ass'], 'milf big ass', R.milf, R.bigAss),
  def('milf-blowjob', 'MILF Blowjob', 'milf-step', ['milf', 'blowjob'], 'milf blowjob', R.milf, R.blowjob),
  def('milf-interracial', 'MILF Interracial', 'milf-step', ['milf', 'interracial'], 'milf interracial', R.milf, R.interracial),
  def('milf-massage', 'MILF Massage', 'milf-step', ['milf', 'massage'], 'milf massage', R.milf, R.massage),
  def('milf-squirt', 'MILF Squirt', 'milf-step', ['milf', 'squirt'], 'milf squirt', R.milf, R.squirt),
  def('milf-lingerie', 'MILF Lingerie', 'milf-step', ['milf', 'lingerie'], 'milf lingerie', R.milf, R.lingerie),
  def('stepmom-pov', 'Stepmom POV', 'milf-step', ['stepmom', 'pov'], 'stepmom pov', R.stepmom, R.pov),
  def('stepmom-creampie', 'Stepmom Creampie', 'milf-step', ['stepmom', 'creampie'], 'stepmom creampie', R.stepmom, R.creampie),
  def('stepmom-big-tits', 'Stepmom Big Tits', 'milf-step', ['stepmom', 'big-tits'], 'stepmom big tits', R.stepmom, R.bigTits),
  def('stepsis-pov', 'Stepsis POV', 'milf-step', ['stepsis', 'pov'], 'stepsis pov', R.stepsis, R.pov),
  def('stepsis-creampie', 'Stepsis Creampie', 'milf-step', ['stepsis', 'creampie'], 'stepsis creampie', R.stepsis, R.creampie),
  def('stepsis-anal', 'Stepsis Anal', 'milf-step', ['stepsis', 'anal'], 'stepsis anal', R.stepsis, R.anal),

  // 6. Blonde, Brunette, Latina, Ebony, Redhead
  def('blonde-milf', 'Blonde MILF', 'ethnicity', ['blonde', 'milf'], 'blonde milf', R.blonde, R.milf),
  def('blonde-anal', 'Blonde Anal', 'ethnicity', ['blonde', 'anal'], 'blonde anal', R.blonde, R.anal),
  def('blonde-creampie', 'Blonde Creampie', 'ethnicity', ['blonde', 'creampie'], 'blonde creampie', R.blonde, R.creampie),
  def('blonde-pov', 'Blonde POV', 'ethnicity', ['blonde', 'pov'], 'blonde pov', R.blonde, R.pov),
  def('blonde-big-tits', 'Blonde Big Tits', 'ethnicity', ['blonde', 'big-tits'], 'blonde big tits', R.blonde, R.bigTits),
  def('blonde-big-ass', 'Blonde Big Ass', 'ethnicity', ['blonde', 'big-ass'], 'blonde big ass', R.blonde, R.bigAss),
  def('blonde-blowjob', 'Blonde Blowjob', 'ethnicity', ['blonde', 'blowjob'], 'blonde blowjob', R.blonde, R.blowjob),
  def('blonde-threesome', 'Blonde Threesome', 'ethnicity', ['blonde', 'threesome'], 'blonde threesome', R.blonde, R.threesome),
  def('blonde-lesbian', 'Blonde Lesbian', 'ethnicity', ['blonde', 'lesbian'], 'blonde lesbian', R.blonde, R.lesbian),
  def('blonde-interracial', 'Blonde Interracial', 'ethnicity', ['blonde', 'interracial'], 'blonde interracial', R.blonde, R.interracial),
  def('brunette-milf', 'Brunette MILF', 'ethnicity', ['brunette', 'milf'], 'brunette milf', R.brunette, R.milf),
  def('brunette-anal', 'Brunette Anal', 'ethnicity', ['brunette', 'anal'], 'brunette anal', R.brunette, R.anal),
  def('brunette-creampie', 'Brunette Creampie', 'ethnicity', ['brunette', 'creampie'], 'brunette creampie', R.brunette, R.creampie),
  def('brunette-pov', 'Brunette POV', 'ethnicity', ['brunette', 'pov'], 'brunette pov', R.brunette, R.pov),
  def('brunette-big-tits', 'Brunette Big Tits', 'ethnicity', ['brunette', 'big-tits'], 'brunette big tits', R.brunette, R.bigTits),
  def('brunette-big-ass', 'Brunette Big Ass', 'ethnicity', ['brunette', 'big-ass'], 'brunette big ass', R.brunette, R.bigAss),
  def('brunette-blowjob', 'Brunette Blowjob', 'ethnicity', ['brunette', 'blowjob'], 'brunette blowjob', R.brunette, R.blowjob),
  def('brunette-threesome', 'Brunette Threesome', 'ethnicity', ['brunette', 'threesome'], 'brunette threesome', R.brunette, R.threesome),
  def('brunette-lesbian', 'Brunette Lesbian', 'ethnicity', ['brunette', 'lesbian'], 'brunette lesbian', R.brunette, R.lesbian),
  def('latina-anal', 'Latina Anal', 'ethnicity', ['latina', 'anal'], 'latina anal', R.latina, R.anal),
  def('latina-big-ass', 'Latina Big Ass', 'ethnicity', ['latina', 'big-ass'], 'latina big ass', R.latina, R.bigAss),
  def('latina-big-tits', 'Latina Big Tits', 'ethnicity', ['latina', 'big-tits'], 'latina big tits', R.latina, R.bigTits),
  def('latina-creampie', 'Latina Creampie', 'ethnicity', ['latina', 'creampie'], 'latina creampie', R.latina, R.creampie),
  def('latina-pov', 'Latina POV', 'ethnicity', ['latina', 'pov'], 'latina pov', R.latina, R.pov),
  def('latina-milf', 'Latina MILF', 'ethnicity', ['latina', 'milf'], 'latina milf', R.latina, R.milf),
  def('latina-blowjob', 'Latina Blowjob', 'ethnicity', ['latina', 'blowjob'], 'latina blowjob', R.latina, R.blowjob),
  def('ebony-anal', 'Ebony Anal', 'ethnicity', ['ebony', 'anal'], 'ebony anal', R.ebony, R.anal),
  def('ebony-big-ass', 'Ebony Big Ass', 'ethnicity', ['ebony', 'big-ass'], 'ebony big ass', R.ebony, R.bigAss),
  def('ebony-big-tits', 'Ebony Big Tits', 'ethnicity', ['ebony', 'big-tits'], 'ebony big tits', R.ebony, R.bigTits),
  def('ebony-creampie', 'Ebony Creampie', 'ethnicity', ['ebony', 'creampie'], 'ebony creampie', R.ebony, R.creampie),
  def('ebony-pov', 'Ebony POV', 'ethnicity', ['ebony', 'pov'], 'ebony pov', R.ebony, R.pov),
  def('ebony-milf', 'Ebony MILF', 'ethnicity', ['ebony', 'milf'], 'ebony milf', R.ebony, R.milf),
  def('ebony-blowjob', 'Ebony Blowjob', 'ethnicity', ['ebony', 'blowjob'], 'ebony blowjob', R.ebony, R.blowjob),
  def('redhead-milf', 'Redhead MILF', 'ethnicity', ['redhead', 'milf'], 'redhead milf', R.redhead, R.milf),
  def('redhead-anal', 'Redhead Anal', 'ethnicity', ['redhead', 'anal'], 'redhead anal', R.redhead, R.anal),
  def('redhead-pov', 'Redhead POV', 'ethnicity', ['redhead', 'pov'], 'redhead pov', R.redhead, R.pov),
  def('redhead-creampie', 'Redhead Creampie', 'ethnicity', ['redhead', 'creampie'], 'redhead creampie', R.redhead, R.creampie),

  // 7. Creator, Action & Fetish Long-Tail
  def('onlyfans-milf', 'OnlyFans MILF', 'creator-action', ['onlyfans', 'milf'], 'onlyfans milf', R.onlyfans, R.milf),
  def('onlyfans-amateur', 'OnlyFans Amateur', 'creator-action', ['onlyfans', 'amateur'], 'onlyfans amateur', R.onlyfans, R.amateur),
  def('onlyfans-solo', 'OnlyFans Solo', 'creator-action', ['onlyfans', 'solo'], 'onlyfans solo', R.onlyfans, R.solo),
  def('onlyfans-blonde', 'OnlyFans Blonde', 'creator-action', ['onlyfans', 'blonde'], 'onlyfans blonde', R.onlyfans, R.blonde),
  def('onlyfans-brunette', 'OnlyFans Brunette', 'creator-action', ['onlyfans', 'brunette'], 'onlyfans brunette', R.onlyfans, R.brunette),
  def('onlyfans-latina', 'OnlyFans Latina', 'creator-action', ['onlyfans', 'latina'], 'onlyfans latina', R.onlyfans, R.latina),
  def('onlyfans-big-tits', 'OnlyFans Big Tits', 'creator-action', ['onlyfans', 'big-tits'], 'onlyfans big tits', R.onlyfans, R.bigTits),
  def('onlyfans-big-ass', 'OnlyFans Big Ass', 'creator-action', ['onlyfans', 'big-ass'], 'onlyfans big ass', R.onlyfans, R.bigAss),
  def('onlyfans-anal', 'OnlyFans Anal', 'creator-action', ['onlyfans', 'anal'], 'onlyfans anal', R.onlyfans, R.anal),
  def('onlyfans-creampie', 'OnlyFans Creampie', 'creator-action', ['onlyfans', 'creampie'], 'onlyfans creampie', R.onlyfans, R.creampie),
  def('onlyfans-pov', 'OnlyFans POV', 'creator-action', ['onlyfans', 'pov'], 'onlyfans pov', R.onlyfans, R.pov),
  def('pawg-anal', 'PAWG Anal', 'creator-action', ['pawg', 'anal'], 'pawg anal', R.pawg, R.anal),
  def('pawg-creampie', 'PAWG Creampie', 'creator-action', ['pawg', 'creampie'], 'pawg creampie', R.pawg, R.creampie),
  def('pawg-pov', 'PAWG POV', 'creator-action', ['pawg', 'pov'], 'pawg pov', R.pawg, R.pov),
  def('pawg-interracial', 'PAWG Interracial', 'creator-action', ['pawg', 'interracial'], 'pawg interracial', R.pawg, R.interracial),
  def('big-tits-pov', 'Big Tits POV', 'creator-action', ['big-tits', 'pov'], 'big tits pov', R.bigTits, R.pov),
  def('big-tits-creampie', 'Big Tits Creampie', 'creator-action', ['big-tits', 'creampie'], 'big tits creampie', R.bigTits, R.creampie),
  def('big-tits-anal', 'Big Tits Anal', 'creator-action', ['big-tits', 'anal'], 'big tits anal', R.bigTits, R.anal),
  def('big-tits-blowjob', 'Big Tits Blowjob', 'creator-action', ['big-tits', 'blowjob'], 'big tits blowjob', R.bigTits, R.blowjob),
  def('big-tits-lesbian', 'Big Tits Lesbian', 'creator-action', ['big-tits', 'lesbian'], 'big tits lesbian', R.bigTits, R.lesbian),
  def('big-tits-massage', 'Big Tits Massage', 'creator-action', ['big-tits', 'massage'], 'big tits massage', R.bigTits, R.massage),
  def('big-ass-anal', 'Big Ass Anal', 'creator-action', ['big-ass', 'anal'], 'big ass anal', R.bigAss, R.anal),
  def('big-ass-pov', 'Big Ass POV', 'creator-action', ['big-ass', 'pov'], 'big ass pov', R.bigAss, R.pov),
  def('big-ass-creampie', 'Big Ass Creampie', 'creator-action', ['big-ass', 'creampie'], 'big ass creampie', R.bigAss, R.creampie),
  def('big-ass-interracial', 'Big Ass Interracial', 'creator-action', ['big-ass', 'interracial'], 'big ass interracial', R.bigAss, R.interracial),
  def('anal-creampie', 'Anal Creampie', 'creator-action', ['anal', 'creampie'], 'anal creampie', R.anal, R.creampie),
  def('anal-pov', 'Anal POV', 'creator-action', ['anal', 'pov'], 'anal pov', R.anal, R.pov),
  def('anal-threesome', 'Anal Threesome', 'creator-action', ['anal', 'threesome'], 'anal threesome', R.anal, R.threesome),
  def('anal-interracial', 'Anal Interracial', 'creator-action', ['anal', 'interracial'], 'anal interracial', R.anal, R.interracial),
  def('pov-blowjob', 'POV Blowjob', 'creator-action', ['pov', 'blowjob'], 'pov blowjob', R.pov, R.blowjob),
  def('pov-creampie', 'POV Creampie', 'creator-action', ['pov', 'creampie'], 'pov creampie', R.pov, R.creampie),
  def('pov-cumshot', 'POV Cumshot', 'creator-action', ['pov', 'cumshot'], 'pov cumshot', R.pov, R.cumshot),
  def('lesbian-massage', 'Lesbian Massage', 'creator-action', ['lesbian', 'massage'], 'lesbian massage', R.lesbian, R.massage),
  def('lesbian-squirt', 'Lesbian Squirt', 'creator-action', ['lesbian', 'squirt'], 'lesbian squirt', R.lesbian, R.squirt),
  def('lesbian-lingerie', 'Lesbian Lingerie', 'creator-action', ['lesbian', 'lingerie'], 'lesbian lingerie', R.lesbian, R.lingerie),
  def('threesome-creampie', 'Threesome Creampie', 'creator-action', ['threesome', 'creampie'], 'threesome creampie', R.threesome, R.creampie),
  def('threesome-pov', 'Threesome POV', 'creator-action', ['threesome', 'pov'], 'threesome pov', R.threesome, R.pov),
  def('bbw-anal', 'BBW Anal', 'creator-action', ['bbw', 'anal'], 'bbw anal', R.bbw, R.anal),
  def('bbw-big-tits', 'BBW Big Tits', 'creator-action', ['bbw', 'big-tits'], 'bbw big tits', R.bbw, R.bigTits),
  def('bbw-blowjob', 'BBW Blowjob', 'creator-action', ['bbw', 'blowjob'], 'bbw blowjob', R.bbw, R.blowjob),
  def('bbw-creampie', 'BBW Creampie', 'creator-action', ['bbw', 'creampie'], 'bbw creampie', R.bbw, R.creampie),
  def('hotwife-creampie', 'Hotwife Creampie', 'creator-action', ['hotwife', 'creampie'], 'hotwife creampie', R.hotwife, R.creampie),
  def('hotwife-interracial', 'Hotwife Interracial', 'creator-action', ['hotwife', 'interracial'], 'hotwife interracial', R.hotwife, R.interracial),
  def('hotwife-threesome', 'Hotwife Threesome', 'creator-action', ['hotwife', 'threesome'], 'hotwife threesome', R.hotwife, R.threesome),
  def('college-amateur', 'College Amateur', 'creator-action', ['college', 'amateur'], 'college amateur', R.college, R.amateur),
  def('college-pov', 'College POV', 'creator-action', ['college', 'pov'], 'college pov', R.college, R.pov),
  def('public-amateur', 'Public Amateur', 'creator-action', ['public', 'amateur'], 'public amateur', R.public, R.amateur),
  def('public-blowjob', 'Public Blowjob', 'creator-action', ['public', 'blowjob'], 'public blowjob', R.public, R.blowjob),
  def('deepthroat-pov', 'Deepthroat POV', 'creator-action', ['deepthroat', 'pov'], 'deepthroat pov', R.deepthroat, R.pov),
  def('deepthroat-cumshot', 'Deepthroat Cumshot', 'creator-action', ['deepthroat', 'cumshot'], 'deepthroat cumshot', R.deepthroat, R.cumshot),
  def('lingerie-pov', 'Lingerie POV', 'creator-action', ['lingerie', 'pov'], 'lingerie pov', R.lingerie, R.pov),
  def('lingerie-anal', 'Lingerie Anal', 'creator-action', ['lingerie', 'anal'], 'lingerie anal', R.lingerie, R.anal),
  def('cosplay-pov', 'Cosplay POV', 'creator-action', ['cosplay', 'pov'], 'cosplay pov', R.cosplay, R.pov),
  def('solo-squirt', 'Solo Squirt', 'creator-action', ['solo', 'squirt'], 'solo squirt', R.solo, R.squirt),
  def('interracial-creampie', 'Interracial Creampie', 'creator-action', ['interracial', 'creampie'], 'interracial creampie', R.interracial, R.creampie),
  def('interracial-threesome', 'Interracial Threesome', 'creator-action', ['interracial', 'threesome'], 'interracial threesome', R.interracial, R.threesome),

  // 8. V7 High-Volume Tier-1 / EU / JAV Expansion (+20 Verified Niches)
  def('4k-japanese', '4K Japanese JAV', 'format-4k', ['4k-uhd', 'japanese'], '4k japanese jav', R.uhd, R.jav),
  def('japanese-mature', 'Japanese Mature & Housewife', 'jav-asian', ['japanese', 'mature'], 'japanese mature', R.jav, R.housewife),
  def('japanese-gangbang', 'Japanese Gangbang & Group', 'jav-asian', ['japanese', 'group-sex'], 'japanese gangbang', R.jav, R.gangbang),
  def('japanese-anal', 'Japanese Anal', 'jav-asian', ['japanese', 'anal'], 'japanese anal', R.jav, R.anal),
  def('japanese-lesbian', 'Japanese Lesbian', 'jav-asian', ['japanese', 'lesbian'], 'japanese lesbian', R.jav, R.lesbian),
  def('vintage-european', 'Vintage European Classics', 'european', ['european', 'mature'], 'vintage european', R.vintage, R.european),
  def('german-threesome', 'German Threesome & Orgy', 'european', ['german', 'threesome'], 'german threesome', R.german, R.gangbang),
  def('italian-anal', 'Italian Anal', 'european', ['italian', 'anal'], 'italian anal', R.italian, R.anal),
  def('mature-anal', 'Mature Anal', 'milf-step', ['mature', 'anal'], 'mature anal', R.mature, R.anal),
  def('milf-stockings', 'MILF in Stockings', 'milf-step', ['milf', 'lingerie'], 'milf stockings', R.milf, R.stockings),
  def('milf-doggystyle', 'MILF Doggystyle', 'milf-step', ['milf', 'big-ass'], 'milf doggystyle', R.milf, R.doggystyle),
  def('office-milf', 'Office & Secretary MILF', 'milf-step', ['milf', 'mature'], 'office milf', R.office, R.milf),
  def('hotwife-bbc', 'Hotwife BBC & Interracial', 'creator-action', ['hotwife', 'interracial'], 'hotwife bbc', R.hotwife, R.bbc),
  def('big-tits-squirt', 'Big Tits Squirt', 'creator-action', ['big-tits', 'squirt'], 'big tits squirt', R.bigTits, R.squirt),
  def('petite-anal', 'Petite Anal', 'creator-action', ['petite', 'anal'], 'petite anal', R.petite, R.anal),
  def('petite-creampie', 'Petite Creampie', 'creator-action', ['petite', 'creampie'], 'petite creampie', R.petite, R.creampie),
  def('amateur-massage', 'Amateur Massage', 'amateur', ['amateur', 'massage'], 'amateur massage', R.amateur, R.massage),
  def('blonde-stockings', 'Blonde in Stockings', 'ethnicity', ['blonde', 'lingerie'], 'blonde stockings', R.blonde, R.stockings),
  def('blonde-massage', 'Blonde Massage', 'ethnicity', ['blonde', 'massage'], 'blonde massage', R.blonde, R.massage),
  def('latina-threesome', 'Latina Threesome', 'ethnicity', ['latina', 'threesome'], 'latina threesome', R.latina, R.threesome),

  // 9. V9 High-Volume Tier-1 / JAV / European Vintage Expansion (+25 Verified Niches >= 35 Videos)
  def('japanese-blowjob', 'Japanese Blowjob & Oral', 'jav-asian', ['japanese', 'blowjob'], 'japanese blowjob', R.jav, R.blowjob),
  def('japanese-wife', 'Japanese Married Wife & NTR', 'jav-asian', ['japanese', 'mature'], 'japanese wife', R.jav, R.wife),
  def('reducing-mosaic-jav', 'Reducing Mosaic JAV', 'jav-asian', ['japanese', 'asian'], 'reducing mosaic jav', R.jav, R.reducingMosaic),
  def('japanese-office', 'Japanese Office & Secretary', 'jav-asian', ['japanese', 'mature'], 'japanese office', R.jav, R.office),
  def('japanese-threesome', 'Japanese Threesome', 'jav-asian', ['japanese', 'threesome'], 'japanese threesome', R.jav, R.threesome),
  def('japanese-pov', 'Japanese POV', 'jav-asian', ['japanese', 'pov'], 'japanese pov', R.jav, R.pov),
  def('japanese-stockings', 'Japanese Stockings & Lingerie', 'jav-asian', ['japanese', 'lingerie'], 'japanese stockings', R.jav, R.stockings),
  def('german-homemade', 'German Homemade & Private', 'european', ['german', 'homemade'], 'german homemade', R.german, R.germanHome),
  def('european-group-sex', 'European Group Sex & Orgy', 'european', ['european', 'group-sex'], 'european group sex', R.european, R.gangbang),
  def('european-casting', 'European Casting', 'european', ['european', 'casting'], 'european casting', R.european, R.pureCasting),
  def('vintage-milf', 'Vintage MILF & Mature', 'milf-step', ['mature', 'milf'], 'vintage milf', R.vintage, R.milf),
  def('vintage-italian', 'Vintage Italian Classics', 'european', ['italian', 'european'], 'vintage italian', R.vintage, R.italian),
  def('vintage-french', 'Vintage French Classics', 'european', ['french', 'european'], 'vintage french', R.vintage, R.french),
  def('vintage-german', 'Vintage German Classics', 'european', ['german', 'european'], 'vintage german', R.vintage, R.german),
  def('vintage-anal', 'Vintage Anal Classics', 'creator-action', ['anal', 'european'], 'vintage anal', R.vintage, R.anal),
  def('vintage-blonde', 'Vintage Blonde Classics', 'ethnicity', ['blonde', 'european'], 'vintage blonde', R.vintage, R.blonde),
  def('blowjob-cumshot', 'Blowjob & Facial Cumshot', 'creator-action', ['blowjob', 'cumshot'], 'blowjob cumshot', R.blowjob, R.cumshot),
  def('hardcore-anal', 'Hardcore Anal', 'creator-action', ['hardcore', 'anal'], 'hardcore anal', R.hardcore, R.anal),
  def('hardcore-creampie', 'Hardcore Creampie', 'creator-action', ['hardcore', 'creampie'], 'hardcore creampie', R.hardcore, R.creampie),
  def('big-tits-big-ass', 'Big Tits & Big Ass', 'creator-action', ['big-tits', 'big-ass'], 'big tits big ass', R.bigTits, R.bigAss),
  def('big-ass-blowjob', 'Big Ass & Blowjob', 'creator-action', ['big-ass', 'blowjob'], 'big ass blowjob', R.bigAss, R.blowjob),
  def('interracial-anal', 'Interracial Anal', 'creator-action', ['interracial', 'anal'], 'interracial anal', R.interracial, R.anal),
  def('mature-creampie', 'Mature Creampie', 'milf-step', ['mature', 'creampie'], 'mature creampie', R.mature, R.creampie),
  def('amateur-doggystyle', 'Amateur Doggystyle', 'amateur', ['amateur', 'big-ass'], 'amateur doggystyle', R.amateur, R.doggystyle),
  def('latina-spanish', 'Latina & Spanish HD', 'ethnicity', ['latina', 'spanish'], 'latina spanish', R.latina, R.spanish),
];

export const COMPOUND_BY_SLUG = new Map(COMPOUND_HUB_DEFS.map(d => [d.slug, d]));

export const COMPOUNDS_BY_PARENT = new Map();
for (const d of COMPOUND_HUB_DEFS) {
  for (const p of d.parents) {
    if (!COMPOUNDS_BY_PARENT.has(p)) COMPOUNDS_BY_PARENT.set(p, []);
    COMPOUNDS_BY_PARENT.get(p).push(d);
  }
}

const GROUP_ANGLES = {
  'european': 'regional European productions and authentic amateur scenes filmed across Germany, France, Spain, Italy, the UK, and Czech studios',
  'format-4k': 'sharp 4K UHD and 60fps high-bitrate streams engineered for modern retina phones, tablets, and large desktop displays',
  'jav-asian': 'Japanese studio releases, uncensored clips, English-subtitled JAV scenes, and Asian creator showcases indexed by release code',
  'amateur': 'real-couple bedroom sessions and unscripted homemade clips without artificial studio lighting or paywall teasers',
  'milf-step': 'experienced performers, mature roleplay storylines, and full-length scenarios ranked by real viewer completion',
  'ethnicity': 'top-rated American, British, European, and international performers sorted by popularity, length, and recent additions',
  'creator-action': 'creator showcases, high-intensity POV action, and full-length specialty releases curated for zero-buffer HTML5 playback',
};

function hashSlug(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildCompoundEditorial(defItem, verifiedCount = 0, stats = null, insights = null) {
  const name = defItem.name;
  const lowName = name.toLowerCase();
  const groupTitle = COMPOUND_GROUPS[defItem.group] || 'Curated HD Niches';
  const angle = GROUP_ANGLES[defItem.group] || GROUP_ANGLES['creator-action'];
  const cnt = Number(stats?.[0] || verifiedCount || 0);
  const avgMin = Number(stats?.[1] || 0);
  const longCnt = Number(stats?.[2] || 0);
  const uhdCnt = Number(stats?.[3] || 0);
  const maxMin = Number(insights?.m || 0);
  const totalViews = Number(insights?.v || 0);
  const viewsStr = totalViews >= 10000 ? formatCompactViews(totalViews) : '';
  const newestYm = insights?.n || '';
  const starNames = (insights?.s || []).map(x => x[1]).slice(0, 4);
  const coTagNames = (insights?.t || []).map(t => formatCategoryName(t)).slice(0, 4);
  const studioNames = (insights?.j || []).map(x => x[1]).slice(0, 4);
  const seed = hashSlug(defItem.slug);

  const countPhrase = cnt > 0 ? `${cnt.toLocaleString('en-US')} active` : 'verified';
  const runtimeBit = maxMin > avgMin && avgMin > 0
    ? `averaging ${avgMin} minutes and reaching up to ${maxMin} minutes`
    : (avgMin > 0 ? `with an average length of ${avgMin} minutes` : '');
  const viewsBit = viewsStr ? `backed by ${viewsStr}+ recorded views` : '';
  const starBit = starNames.length > 0 ? `notable appearances from ${starNames.join(', ')}` : '';
  const coTagBit = coTagNames.length > 0 ? `frequent pairings with ${coTagNames.join(', ')}` : '';
  const studioBit = studioNames.length > 0 ? `studio labels including ${studioNames.join(', ')}` : '';
  const freshBit = newestYm ? `recent additions dated ${newestYm}` : '';

  const p1Templates = [
    `This dedicated ${name} hub brings together ${countPhrase} 1080p and 4K releases on ${SITE_DOMAIN}${viewsBit ? `, ${viewsBit}` : ''}. Built around ${angle}, it isolates true ${lowName} scenes${coTagBit ? ` alongside ${coTagBit}` : ''} without burying them inside broad general feeds.`,
    `Browse ${countPhrase} ${name} videos vetted for working HTML5 playback${runtimeBit ? `, ${runtimeBit}` : ''}. Focused on ${angle}, this collection highlights ${starBit || (coTagBit ? coTagBit : `focused ${lowName} releases`)}${freshBit ? ` with ${freshBit}` : ''}.`,
    `Designed for viewers searching specifically for ${lowName} scenes, this archive currently holds ${countPhrase} clips on ${SITE_DOMAIN}${longCnt > 0 ? `, including ${longCnt.toLocaleString('en-US')} full-length 20m+ features` : ''}. Highlights include ${[starBit, studioBit, coTagBit].filter(Boolean).join(' and ') || angle}.`,
    `Explore ${countPhrase} curated ${name} streams${uhdCnt > 0 ? ` (${uhdCnt.toLocaleString('en-US')} available in 4K UHD)` : ''}${viewsBit ? ` totaling ${viewsStr}+ views` : ''}. Every listing matches strict ${lowName} criteria drawn from ${angle}${runtimeBit ? `, ${runtimeBit}` : ''}.`,
    `Inside the ${name} collection on ${SITE_DOMAIN}, ${countPhrase} working HD streams are organized by viewer demand and runtime${maxMin > 0 ? ` up to ${maxMin} min` : ''}. ${starBit ? `Featured performers in this niche include ${starNames.join(', ')}. ` : ''}${coTagBit ? `Viewers here also explore ${coTagBit}.` : `Coverage centers on ${angle}.`}`,
    `Updated automatically against upstream removals, the ${name} section delivers ${countPhrase} playable scenes focused on ${angle}${freshBit ? `, refreshed with ${freshBit}` : ''}. ${[studioBit ? `Catalog codes span ${studioBit}` : '', runtimeBit ? `Scenes run ${runtimeBit}` : '', viewsBit ? `Accumulated demand exceeds ${viewsStr} views` : ''].filter(Boolean).join('. ')}.`,
  ];

  const p2Templates = [
    `Playback runs directly inside Safari, Chrome, Edge, or Firefox on phones, tablets, and desktop screens with no login wall, credit card, or app install. Use the top sort filter to switch between Most Popular, Top Rated, Latest, and Longest ${name} clips.`,
    `All ${lowName} streams adapt automatically to 5G, Wi-Fi, or desktop connections with zero account prompts. ${longCnt > 0 ? `Looking for longer uncut features? Filter by Longest to pull up all ${longCnt} extended 20m+ releases first.` : `Tap the bookmark icon on any thumbnail to build a private local Favorites list inside your browser.`}`,
    `Dead embeds are stripped automatically before pages publish, keeping the ${name} grid fast and reliable across US, UK, and European networks. ${coTagNames.length > 0 ? `Related tags commonly overlapping this hub include ${coTagNames.join(', ')}.` : ''}`,
    `Whether you watch on an iPhone, Android tablet, or 4K desktop monitor, every ${lowName} page opens straight into an instant HTML5 player with Theater Mode (T) and one-tap Next Video (N) navigation.`,
    `Unlike cluttered tube directories, this ${name} hub separates verified ${groupTitle.toLowerCase()} from spam uploads and broken links${uhdCnt > 0 ? `, surfacing ${uhdCnt} ultra-sharp 4K clips right alongside 1080p releases` : ''}.`,
    `Bookmarks and Continue Watching stay strictly in your own browser storage, with nothing synced to external servers. Reorder ${name} listings anytime by rating, length, or newest uploads.`,
  ];

  const titleTemplates = [
    `${name} HD Archive: ${groupTitle}`,
    `Verified ${name} Collection (${cnt > 0 ? `${cnt}+ Clips` : groupTitle})`,
    `About the ${name} Hub on ${SITE_DOMAIN}`,
    `${name} Streaming Metrics & Highlights`,
    `Curated ${name} Releases & Top Tags`,
    `${name} Full-Length & 4K Overview`,
  ];

  const faqSets = [
    [
      {
        question: `What makes the ${name} hub different from general categories?`,
        answer: `Every clip here satisfies both parent niches (${defItem.parents.map(formatCategoryName).join(' + ')}) and passes automated playback checks. Right now ${cnt > 0 ? `${cnt.toLocaleString('en-US')} working ${lowName} videos` : `verified ${lowName} scenes`} are indexed${coTagBit ? `, with ${coTagBit}` : ''}.`,
      },
      {
        question: `How long are typical ${name} videos in this archive?`,
        answer: avgMin > 0
          ? `${name} clips average ${avgMin} minutes${maxMin > avgMin ? ` and reach up to ${maxMin} minutes` : ''}${longCnt > 0 ? `, including ${longCnt} full-length 20m+ movies` : ''}.`
          : `Runtimes span short 5-minute highlights to uncut 30–60 minute features; select Longest in the sort menu to filter full movies.`,
      },
    ],
    [
      {
        question: `Which performers or sub-topics appear most often in ${name}?`,
        answer: starNames.length > 0
          ? `Verified stars with multiple clips here include ${starNames.join(', ')}${coTagNames.length > 0 ? `, commonly tagged with ${coTagNames.join(', ')}` : ''}.`
          : `Top overlapping sub-topics in ${name} include ${coTagNames.length > 0 ? coTagNames.join(', ') : defItem.parents.map(formatCategoryName).join(' and ')}${studioNames.length > 0 ? ` across studios like ${studioNames.join(', ')}` : ''}.`,
      },
      {
        question: `Do I need an account to watch ${name} streams in 1080p or 4K?`,
        answer: `No signup or subscription is required. All ${cnt > 0 ? `${cnt.toLocaleString('en-US')} ` : ''}${lowName} scenes stream free in your mobile or desktop browser${uhdCnt > 0 ? `, including ${uhdCnt} native 4K UHD releases` : ''}.`,
      },
    ],
    [
      {
        question: `How fresh is the ${name} catalog on ${SITE_DOMAIN}?`,
        answer: `Automated checks refresh ${lowName} listings and remove deleted upstream embeds every cycle${newestYm ? `, with recent additions from ${newestYm}` : ''}${viewsStr ? ` and ${viewsStr}+ cumulative views` : ''}.`,
      },
      {
        question: `Can I save favorite ${name} scenes privately without logging in?`,
        answer: `Yes. Click the bookmark icon on any ${name} card to store it privately in local browser storage on iOS, Android, or desktop.`,
      },
    ],
  ];

  return {
    title: titleTemplates[seed % titleTemplates.length],
    paragraphs: [
      p1Templates[seed % p1Templates.length].replace(/\s+/g, ' ').trim(),
      p2Templates[(seed >>> 3) % p2Templates.length].replace(/\s+/g, ' ').trim(),
    ],
    faq: faqSets[(seed >>> 6) % faqSets.length],
  };
}
