import { parseMusicXml } from './musicxmlParser';
import { sliceMusicXmlMeasures } from './musicxmlSlicer';
import { transposeMusicXml } from './musicxmlTransposer';
import {
  CorpusPiece,
  ParsedScore,
  QuotesConfig,
  StaffMode,
  WordsRange,
} from './types';

interface CachedSlice {
  slicedXml: string;
  startMeasure: number;
  endMeasure: number;
  parsed: ParsedScore;
  minMidi: number;
  maxMidi: number;
  span: number;
}

const sliceCache = new Map<string, CachedSlice>();
const MAX_SLICE_CACHE = 400;

function getEvaluatedSlice(
  piece: CorpusPiece,
  startIdx: number,
  sliceLen: number,
  staffMode: StaffMode
): CachedSlice | null {
  const key = `${piece.id}:${piece.musicXml.length}:${startIdx}:${sliceLen}:${staffMode}`;
  const cached = sliceCache.get(key);
  if (cached) return cached;

  try {
    const sliced = sliceMusicXmlMeasures(piece.musicXml, startIdx, sliceLen);
    const filteredXml = filterMusicXmlStaff(sliced.slicedXml, staffMode);
    const parsed = parseMusicXml(filteredXml, piece.title);
    const { minMidi, maxMidi, span } = getScorePitchSpan(parsed);
    const entry: CachedSlice = {
      slicedXml: filteredXml,
      startMeasure: sliced.startMeasure,
      endMeasure: sliced.endMeasure,
      parsed,
      minMidi,
      maxMidi,
      span,
    };
    if (sliceCache.size >= MAX_SLICE_CACHE) {
      sliceCache.clear();
    }
    sliceCache.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function getDirectChild(el: Element, tag: string): Element | null {
  for (let i = 0; i < el.children.length; i++) {
    if (el.children[i].tagName === tag) return el.children[i];
  }
  return null;
}

function getDirectChildText(el: Element, tag: string): string | null {
  const ch = getDirectChild(el, tag);
  return ch ? ch.textContent?.trim() ?? null : null;
}

/**
 * Isolates a single hand (staff 1 = treble/RH, staff 2 = bass/LH) from a grand-staff MusicXML.
 * For single-staff MusicXML, returns as-is for treble.
 */
export function filterMusicXmlStaff(
  xmlString: string,
  staffMode: StaffMode
): string {
  if (staffMode === 'grand') return xmlString;

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const root = doc.documentElement;
  if (!root || root.tagName !== 'score-partwise') return xmlString;

  const parts = Array.from(root.children).filter((c) => c.tagName === 'part');
  if (parts.length === 0) return xmlString;

  // Check if this score actually has 2 staves in part 1
  const hasTwoStaves = Array.from(doc.getElementsByTagName('staves')).some(
    (s) => Number(s.textContent?.trim()) >= 2
  );
  if (!hasTwoStaves && parts.length === 1) {
    return xmlString;
  }

  const targetStaff = staffMode === 'treble' ? '1' : '2';
  const clonedDoc = doc.cloneNode(true) as Document;
  const clonedParts = Array.from(clonedDoc.documentElement.children).filter(
    (c) => c.tagName === 'part'
  );

  const partToProcess =
    clonedParts.length >= 2 && staffMode === 'bass'
      ? clonedParts[1]
      : clonedParts[0];

  // If 2 parts, preserve opening tempo from Part 1 before removing the other part
  if (clonedParts.length >= 2) {
    const firstP1Measure = Array.from(clonedParts[0].children).find(
      (c) => c.tagName === 'measure'
    );
    const targetM1 = Array.from(partToProcess.children).find(
      (c) => c.tagName === 'measure'
    );
    if (
      firstP1Measure &&
      targetM1 &&
      partToProcess !== clonedParts[0] &&
      partToProcess.getElementsByTagName('sound').length === 0 &&
      partToProcess.getElementsByTagName('metronome').length === 0
    ) {
      for (let ci = 0; ci < firstP1Measure.children.length; ci++) {
        const ch = firstP1Measure.children[ci];
        const hasTempo =
          (ch.tagName === 'sound' && Boolean(ch.getAttribute('tempo'))) ||
          (ch.tagName === 'direction' &&
            (Array.from(ch.getElementsByTagName('sound')).some((s) =>
              Boolean(s.getAttribute('tempo'))
            ) ||
              ch.getElementsByTagName('metronome').length > 0));
        if (hasTempo) {
          const attr = getDirectChild(targetM1, 'attributes');
          targetM1.insertBefore(
            ch.cloneNode(true),
            attr ? attr.nextSibling : targetM1.firstChild
          );
          break;
        }
      }
    }

    const keepId = partToProcess.getAttribute('id');
    for (const p of clonedParts) {
      if (p !== partToProcess) {
        clonedDoc.documentElement.removeChild(p);
      }
    }
    const partList = getDirectChild(clonedDoc.documentElement, 'part-list');
    if (partList && keepId) {
      Array.from(partList.children).forEach((sp) => {
        if (sp.tagName === 'score-part' && sp.getAttribute('id') !== keepId) {
          partList.removeChild(sp);
        }
      });
    }
  }

  const measures = Array.from(partToProcess.children).filter(
    (c) => c.tagName === 'measure'
  );

  for (const measure of measures) {
    const attr = getDirectChild(measure, 'attributes');
    if (attr) {
      const stavesEl = getDirectChild(attr, 'staves');
      if (stavesEl) attr.removeChild(stavesEl);

      const clefs = Array.from(attr.children).filter((c) => c.tagName === 'clef');
      if (clefs.length > 1) {
        const chosenClef =
          clefs.find((c) => (c.getAttribute('number') ?? '1') === targetStaff) ??
          clefs[0];
        for (const c of clefs) {
          if (c !== chosenClef) attr.removeChild(c);
        }
        chosenClef.removeAttribute('number');
      }
    }

    // Drop notes belonging to the other staff, and drop <backup>/<forward> belonging to multi-staff rewind
    const children = Array.from(measure.children);
    for (const ch of children) {
      if (ch.tagName === 'backup' || ch.tagName === 'forward') {
        measure.removeChild(ch);
        continue;
      }
      if (ch.tagName === 'note') {
        const st = getDirectChildText(ch, 'staff') ?? '1';
        if (hasTwoStaves && st !== targetStaff) {
          measure.removeChild(ch);
        } else {
          const staffEl = getDirectChild(ch, 'staff');
          if (staffEl) ch.removeChild(staffEl);
        }
      }
    }
  }

  const serializer = new XMLSerializer();
  let out = serializer.serializeToString(clonedDoc);
  if (!out.trimStart().startsWith('<?xml')) {
    out = `<?xml version="1.0" encoding="UTF-8"?>\n${out}`;
  }
  return out;
}

export function getScorePitchSpan(score: ParsedScore): {
  minMidi: number;
  maxMidi: number;
  span: number;
} {
  let minMidi = Infinity;
  let maxMidi = -Infinity;
  for (const ev of score.events) {
    for (const p of ev.pitches) {
      if (p < minMidi) minMidi = p;
      if (p > maxMidi) maxMidi = p;
    }
  }
  if (!Number.isFinite(minMidi) || !Number.isFinite(maxMidi)) {
    return { minMidi: 60, maxMidi: 60, span: 0 };
  }
  return { minMidi, maxMidi, span: maxMidi - minMidi };
}

export function maxSemitonesForRange(range: WordsRange): number {
  if (range === '5key') return 7;
  if (range === '1oct') return 12;
  if (range === '2oct') return 24;
  return 128; // full keyboard range (unrestricted)
}

export interface QuoteSelectionResult {
  score: ParsedScore;
  piece: CorpusPiece;
  startMeasure: number;
  endMeasure: number;
  targetFifths?: number;
  rangeNotice: string | null;
}

/**
 * Selects a Quotes slice matching piece selection, staff mode, range constraint (5-key / 1-oct / full),
 * and optional 12-key random transposition.
 */
export function selectQuoteForConfig(
  pieces: CorpusPiece[],
  qCfg: QuotesConfig,
  staffMode: StaffMode,
  range: WordsRange,
  avoidFifths?: number
): QuoteSelectionResult {
  const maxSpan = maxSemitonesForRange(range);
  let targetPieces: CorpusPiece[];
  if (qCfg.pieceId === 'random') {
    targetPieces = pieces;
  } else if (qCfg.pieceId.startsWith('folder:')) {
    const folderId = qCfg.pieceId.slice('folder:'.length);
    const matching = pieces.filter((p) => p.folder === folderId);
    targetPieces = matching.length > 0 ? matching : pieces;
  } else {
    targetPieces = pieces.some((p) => p.id === qCfg.pieceId)
      ? pieces.filter((p) => p.id === qCfg.pieceId)
      : pieces;
  }

  interface Candidate {
    piece: CorpusPiece;
    startIdx: number;
    slicedXml: string;
    startMeasure: number;
    endMeasure: number;
    parsed: ParsedScore;
  }

  const sliceLen = qCfg.sliceMeasures;
  const shuffledPieces = shuffleArray(targetPieces);
  const pieceQueues = shuffledPieces.map((piece) => {
    const stepCount =
      sliceLen > 0 && sliceLen < piece.measuresCount
        ? piece.measuresCount - sliceLen + 1
        : 1;
    const starts =
      sliceLen > 0 && !qCfg.randomSlice
        ? [0]
        : shuffleArray(Array.from({ length: stepCount }, (_, i) => i));
    return { piece, starts };
  });

  // Interleave round-robin across shuffled pieces and stop at the first valid match
  const probes: Array<{ piece: CorpusPiece; startIdx: number }> = [];
  const maxStarts = pieceQueues.reduce((m, q) => Math.max(m, q.starts.length), 0);
  for (let round = 0; round < maxStarts; round++) {
    for (const q of pieceQueues) {
      if (round < q.starts.length) {
        probes.push({ piece: q.piece, startIdx: q.starts[round] });
      }
    }
  }

  let rangeNotice: string | null = null;
  let chosen: Candidate | null = null;
  let fallbackSpanCandidate: Candidate | null = null;
  const MAX_PROBES = 48;
  const probeLimit = Math.min(probes.length, MAX_PROBES);

  for (let i = 0; i < probeLimit; i++) {
    const { piece, startIdx } = probes[i];
    const evaluated = getEvaluatedSlice(piece, startIdx, sliceLen, staffMode);
    if (!evaluated || evaluated.parsed.events.length < 3) continue;

    if (evaluated.span <= maxSpan) {
      const candidate: Candidate = {
        piece,
        startIdx,
        slicedXml: evaluated.slicedXml,
        startMeasure: evaluated.startMeasure,
        endMeasure: evaluated.endMeasure,
        parsed: evaluated.parsed,
      };
      if (range === '1oct' && staffMode !== 'grand') {
        const octBase = Math.floor(evaluated.minMidi / 12) * 12;
        if (evaluated.maxMidi <= octBase + 12) {
          chosen = candidate;
          break;
        }
        if (!fallbackSpanCandidate) fallbackSpanCandidate = candidate;
      } else if (range === '2oct') {
        const octBase = Math.floor(evaluated.minMidi / 12) * 12;
        if (evaluated.maxMidi <= octBase + 24) {
          chosen = candidate;
          break;
        }
        if (!fallbackSpanCandidate) fallbackSpanCandidate = candidate;
      } else {
        if (evaluated.minMidi >= 36 && evaluated.maxMidi <= 84) {
          chosen = candidate;
          break;
        }
        if (!fallbackSpanCandidate) fallbackSpanCandidate = candidate;
      }
    }
  }

  if (!chosen && fallbackSpanCandidate) {
    chosen = fallbackSpanCandidate;
  }

  if (!chosen) {
    // Fallback if user selected a specific piece or grand staff that has no slice within <=7 or <=12 semitones
    const fallbackPair = probes[0] ?? { piece: targetPieces[0] ?? pieces[0], startIdx: 0 };
    const evaluated =
      getEvaluatedSlice(fallbackPair.piece, fallbackPair.startIdx, sliceLen, staffMode) ??
      (() => {
        const sliced = sliceMusicXmlMeasures(fallbackPair.piece.musicXml, 0, sliceLen);
        const filteredXml = filterMusicXmlStaff(sliced.slicedXml, staffMode);
        const parsed = parseMusicXml(filteredXml, fallbackPair.piece.title);
        return {
          slicedXml: filteredXml,
          startMeasure: sliced.startMeasure,
          endMeasure: sliced.endMeasure,
          parsed,
          span: getScorePitchSpan(parsed).span,
        };
      })();

    chosen = {
      piece: fallbackPair.piece,
      startIdx: fallbackPair.startIdx,
      slicedXml: evaluated.slicedXml,
      startMeasure: evaluated.startMeasure,
      endMeasure: evaluated.endMeasure,
      parsed: evaluated.parsed,
    };
    const rangeLabel =
      range === '5key'
        ? '5-key (≤7 st)'
        : range === '1oct'
          ? '1-oct (≤12 st)'
          : range === '2oct'
            ? '2-oct (≤24 st)'
            : 'full range';
    if (range !== 'full') {
      rangeNotice =
        staffMode === 'grand'
          ? `No two-hand Quotes fit inside ${rangeLabel}. Try switching Hands to "treble" or widening Range to "full".`
          : `This piece spans wider than ${rangeLabel}. Showing closest slice (switch to "Shuffle" or widen Range).`;
    }
  }

  let finalParsed = chosen.parsed;
  let targetFifths: number | undefined;

  if (qCfg.randomKey) {
    const basePool =
      qCfg.randomKeyPool === 'easy'
        ? [-2, -1, 0, 1, 2]
        : [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
    const pool = shuffleArray(basePool.filter((f) => f !== avoidFifths));
    const candidates = pool.length > 0 ? pool.slice(0, 6) : [basePool[0] ?? 0];
    let bestTr = transposeMusicXml(chosen.slicedXml, candidates[0]);
    if (range === 'full') {
      for (const f of candidates) {
        const attempt = f === candidates[0] ? bestTr : transposeMusicXml(chosen.slicedXml, f);
        const spanInfo = getScorePitchSpan(attempt.parsed);
        if (spanInfo.minMidi >= 36 && spanInfo.maxMidi <= 84) {
          bestTr = attempt;
          break;
        }
      }
    }
    finalParsed = bestTr.parsed;
    targetFifths = bestTr.targetFifths;
  } else if (
    qCfg.fixedKeyFifths !== undefined &&
    qCfg.fixedKeyFifths !== null
  ) {
    const tr = transposeMusicXml(chosen.slicedXml, qCfg.fixedKeyFifths);
    finalParsed = tr.parsed;
    targetFifths = tr.targetFifths;
  }

  // Built-in corpus entries carry curated playable quarter-note BPMs so Original Tempo Lock
  // stays consistent between previews, full MXL hydration, and mid-piece slices.
  if (chosen.piece.isBuiltIn && chosen.piece.nativeBpm > 0) {
    finalParsed = {
      ...finalParsed,
      nativeBpm: chosen.piece.nativeBpm,
    };
  } else {
    const hasExplicitTempo =
      /\btempo=["'][\d.]+["']/i.test(chosen.slicedXml) ||
      /<per-minute>/i.test(chosen.slicedXml);
    if (!hasExplicitTempo && chosen.piece.nativeBpm > 0) {
      finalParsed = {
        ...finalParsed,
        nativeBpm: chosen.piece.nativeBpm,
      };
    }
  }

  return {
    score: finalParsed,
    piece: chosen.piece,
    startMeasure: chosen.startMeasure,
    endMeasure: chosen.endMeasure,
    targetFifths,
    rangeNotice,
  };
}
