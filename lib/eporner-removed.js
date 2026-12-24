/**
 * lib/eporner-removed.js
 * O(1)-memory streaming matcher against Eporner's official bulk removed-video feed
 * (https://www.eporner.com/api/v2/video/removed/?format=txt — 13.5M+ newline-delimited IDs).
 *
 * Instead of loading 13.5M IDs into RAM (~900 MB) or failing JSON.parse(), we stream chunks
 * line-by-line and check membership against ONLY our local candidateIdSet (~20K IDs, < 15 MB RAM).
 */

const REMOVED_FEED_URL = 'https://www.eporner.com/api/v2/video/removed/?format=txt';
const DEFAULT_UA = 'lusthub-liveness-bot/2.0 (+https://www.lusthub.my.id/robots.txt)';

/**
 * Streams Eporner's removed-video feed and returns only IDs present in candidateIdSet.
 * @param {Set<string>} candidateIdSet
 * @param {{ userAgent?: string, timeoutMs?: number }} [options]
 * @returns {Promise<{ ok: boolean, removed: Set<string>, scannedLines: number, elapsedMs: number, error?: string }>}
 */
export async function findRemovedFromEpornerBulk(candidateIdSet, options = {}) {
  const t0 = performance.now();
  const matched = new Set();
  if (!candidateIdSet || candidateIdSet.size === 0) {
    return { ok: true, removed: matched, scannedLines: 0, elapsedMs: 0 };
  }

  const userAgent = options.userAgent || DEFAULT_UA;
  const timeoutMs = options.timeoutMs || 120000;

  try {
    const res = await fetch(REMOVED_FEED_URL, {
      headers: { Accept: 'text/plain, */*', 'User-Agent': userAgent },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok || !res.body) {
      return {
        ok: false,
        removed: matched,
        scannedLines: 0,
        elapsedMs: Math.round(performance.now() - t0),
        error: `HTTP ${res.status}`,
      };
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let leftover = '';
    let scannedLines = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = leftover + decoder.decode(value, { stream: true });
      const lines = chunk.split(/\r?\n/);
      leftover = lines.pop() || '';
      for (let i = 0; i < lines.length; i++) {
        const id = lines[i].trim();
        if (!id) continue;
        scannedLines++;
        if (candidateIdSet.has(id)) matched.add(id);
      }
    }

    const tail = (leftover + decoder.decode()).trim();
    if (tail) {
      scannedLines++;
      if (candidateIdSet.has(tail)) matched.add(tail);
    }

    return {
      ok: true,
      removed: matched,
      scannedLines,
      elapsedMs: Math.round(performance.now() - t0),
    };
  } catch (err) {
    return {
      ok: false,
      removed: matched,
      scannedLines: 0,
      elapsedMs: Math.round(performance.now() - t0),
      error: err?.message || String(err),
    };
  }
}
