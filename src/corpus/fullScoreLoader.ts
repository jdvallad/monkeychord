import { unpackMusicXmlMxlBuffer } from '../core/musicxmlParser';
import { CorpusPiece, QuotesConfig } from '../core/types';

const fullScoreXmlCache = new Map<string, string>();
const inFlightLoads = new Map<string, Promise<string | null>>();

async function fetchFullScoreXml(url: string): Promise<string | null> {
  const cached = fullScoreXmlCache.get(url);
  if (cached) return cached;

  const existing = inFlightLoads.get(url);
  if (existing) return existing;

  const promise = (async () => {
    try {
      if (typeof fetch !== 'function') return null;
      const res = await fetch(url);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const xml = await unpackMusicXmlMxlBuffer(buf);
      fullScoreXmlCache.set(url, xml);
      return xml;
    } catch {
      return null;
    } finally {
      inFlightLoads.delete(url);
    }
  })();

  inFlightLoads.set(url, promise);
  return promise;
}

/**
 * Resolves the real full-length downloaded MusicXML for a piece when `fullScoreUrl`
 * is present, gracefully keeping its fallback XML in offline / unit-test environments.
 */
export async function ensurePieceFullScoreLoaded(
  piece: CorpusPiece
): Promise<CorpusPiece> {
  if (!piece.fullScoreUrl) return piece;
  const fullXml = await fetchFullScoreXml(piece.fullScoreUrl);
  if (!fullXml) return piece;
  return {
    ...piece,
    musicXml: fullXml,
    measuresCount: piece.fullMeasuresCount ?? piece.measuresCount,
  };
}

/**
 * Ensures full `.mxl` scores are fetched before Quotes selection runs.
 * For specific piece IDs, fetches only that piece; for folder/all shuffles,
 * preloads a small shuffled subset so random selection draws from real full scores.
 */
export async function prepareQuotePoolForSelection(
  pool: CorpusPiece[],
  qCfg: QuotesConfig
): Promise<CorpusPiece[]> {
  if (qCfg.pieceId !== 'random' && !qCfg.pieceId.startsWith('folder:')) {
    const idx = pool.findIndex((p) => p.id === qCfg.pieceId);
    if (idx < 0 || !pool[idx].fullScoreUrl) return pool;
    const loaded = await ensurePieceFullScoreLoaded(pool[idx]);
    if (loaded === pool[idx]) return pool;
    const copy = [...pool];
    copy[idx] = loaded;
    return copy;
  }

  const scoped = qCfg.pieceId.startsWith('folder:')
    ? pool.filter((p) => p.folder === qCfg.pieceId.slice('folder:'.length))
    : pool;
  const candidates = (scoped.length > 0 ? scoped : pool).filter(
    (p) => Boolean(p.fullScoreUrl)
  );
  if (candidates.length === 0) return pool;

  // Pick up to 6 candidates to resolve (cached hits are instant; uncached cost ~5ms locally)
  const uncached = candidates.filter((p) => !fullScoreXmlCache.has(p.fullScoreUrl!));
  const pickedUncached: CorpusPiece[] = [];
  if (uncached.length > 0) {
    const temp = [...uncached];
    for (let i = 0; i < Math.min(4, temp.length); i++) {
      const r = i + Math.floor(Math.random() * (temp.length - i));
      [temp[i], temp[r]] = [temp[r], temp[i]];
      pickedUncached.push(temp[i]);
    }
    await Promise.all(pickedUncached.map((p) => ensurePieceFullScoreLoaded(p)));
  }

  return pool.map((p) => {
    if (!p.fullScoreUrl) return p;
    const cached = fullScoreXmlCache.get(p.fullScoreUrl);
    return cached ? { ...p, musicXml: cached } : p;
  });
}
