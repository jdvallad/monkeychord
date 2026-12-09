import { ParsedScore } from './types';
import { parseMusicXml } from './musicxmlParser';

function getDirectChild(el: Element, tag: string): Element | null {
  for (let i = 0; i < el.children.length; i++) {
    if (el.children[i].tagName === tag) return el.children[i];
  }
  return null;
}

function getDirectChildText(el: Element, tag: string): string | null {
  const child = getDirectChild(el, tag);
  return child ? child.textContent?.trim() ?? null : null;
}

/**
 * Slices a contiguous window of measures [startMeasureIdx, startMeasureIdx + count)
 * from a full MusicXML document while carrying forward the active <attributes>
 * (divisions, key signature, time signature, staves, clefs) and tempo into the first sliced measure.
 * Also strips dangling <tie type="stop"/> on the entry measure so OSMD renders cleanly.
 */
export function sliceMusicXmlMeasures(
  xmlString: string,
  startMeasureIdx: number,
  measureCount: number,
  allowPartialTail = false,
  skipParse = false
): { slicedXml: string; parsed: ParsedScore; startMeasure: number; endMeasure: number } {
  if (measureCount <= 0) {
    const parsed = parseMusicXml(xmlString);
    return {
      slicedXml: xmlString,
      parsed,
      startMeasure: 1,
      endMeasure: parsed.totalMeasures,
    };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const root = doc.documentElement;
  if (!root || root.tagName !== 'score-partwise') {
    const parsed = parseMusicXml(xmlString);
    return {
      slicedXml: xmlString,
      parsed,
      startMeasure: 1,
      endMeasure: parsed.totalMeasures,
    };
  }

  const parts = Array.from(root.children).filter((c) => c.tagName === 'part');
  if (parts.length === 0) {
    const parsed = parseMusicXml(xmlString);
    return { slicedXml: xmlString, parsed, startMeasure: 1, endMeasure: parsed.totalMeasures };
  }

  const totalMeasures = Array.from(parts[0].children).filter(
    (c) => c.tagName === 'measure'
  ).length;

  if (measureCount <= 0 || measureCount >= totalMeasures) {
    const parsed = parseMusicXml(xmlString);
    return {
      slicedXml: xmlString,
      parsed,
      startMeasure: 1,
      endMeasure: totalMeasures,
    };
  }

  const safeStart = allowPartialTail
    ? Math.max(0, Math.min(startMeasureIdx, totalMeasures - 1))
    : Math.max(0, Math.min(startMeasureIdx, totalMeasures - measureCount));
  const safeEnd = Math.min(totalMeasures, safeStart + measureCount);

  // Clone the whole document and trim each part's measures
  const clonedDoc = doc.cloneNode(true) as Document;
  const clonedRoot = clonedDoc.documentElement;
  const clonedParts = Array.from(clonedRoot.children).filter((c) => c.tagName === 'part');

  for (const part of clonedParts) {
    const measures = Array.from(part.children).filter((c) => c.tagName === 'measure');
    if (measures.length === 0) continue;

    // Accumulate effective attributes up to safeStart
    let lastDivisions: Element | null = null;
    let lastKey: Element | null = null;
    let lastTime: Element | null = null;
    let lastStaves: Element | null = null;
    const lastClefs = new Map<string, Element>();
    let lastTempoEl: Element | null = null;
    let openingTempoEl: Element | null = null;
    let openingTempoBpm: number | null = null;

    const extractNumericTempo = (el: Element): number | null => {
      if (el.tagName === 'sound') {
        const v = Number(el.getAttribute('tempo'));
        return Number.isFinite(v) && v > 0 ? v : null;
      }
      const s = el.getElementsByTagName('sound')[0];
      if (s) {
        const v = Number(s.getAttribute('tempo'));
        if (Number.isFinite(v) && v > 0) return v;
      }
      const pm = el.getElementsByTagName('per-minute')[0]?.textContent?.trim();
      if (pm) {
        const v = Number(pm.replace(/[^\d.]/g, ''));
        if (Number.isFinite(v) && v > 0) return v;
      }
      return null;
    };

    const isTempoElement = (ch: Element): boolean =>
      (ch.tagName === 'sound' && Boolean(ch.getAttribute('tempo'))) ||
      (ch.tagName === 'direction' &&
        (Array.from(ch.getElementsByTagName('sound')).some((s) =>
          Boolean(s.getAttribute('tempo'))
        ) ||
          ch.getElementsByTagName('metronome').length > 0));

    for (let i = 0; i <= safeStart && i < measures.length; i++) {
      const m = measures[i];
      const attr = getDirectChild(m, 'attributes');
      if (attr) {
        const d = getDirectChild(attr, 'divisions');
        if (d) lastDivisions = d.cloneNode(true) as Element;
        const k = getDirectChild(attr, 'key');
        if (k) lastKey = k.cloneNode(true) as Element;
        const t = getDirectChild(attr, 'time');
        if (t) lastTime = t.cloneNode(true) as Element;
        const st = getDirectChild(attr, 'staves');
        if (st) lastStaves = st.cloneNode(true) as Element;
        for (let ci = 0; ci < attr.children.length; ci++) {
          const ch = attr.children[ci];
          if (ch.tagName === 'clef') {
            const num = ch.getAttribute('number') ?? '1';
            lastClefs.set(num, ch.cloneNode(true) as Element);
          }
        }
      }
      for (let si = 0; si < m.children.length; si++) {
        const ch = m.children[si];
        if (isTempoElement(ch)) {
          const bpm = extractNumericTempo(ch);
          if (!openingTempoEl) {
            openingTempoEl = ch.cloneNode(true) as Element;
            openingTempoBpm = bpm;
            lastTempoEl = openingTempoEl;
          } else if (
            bpm === null ||
            (bpm >= 40 &&
              bpm <= 185 &&
              (openingTempoBpm === null || bpm >= openingTempoBpm * 0.65))
          ) {
            // Avoid copying transient ritardandos / extreme fermata slowdowns (e.g. 20-35 BPM)
            lastTempoEl = ch.cloneNode(true) as Element;
          }
        }
      }
    }

    // Remove measures outside [safeStart, safeEnd)
    for (let i = 0; i < measures.length; i++) {
      if (i < safeStart || i >= safeEnd) {
        part.removeChild(measures[i]);
      }
    }

    const firstKept = Array.from(part.children).find((c) => c.tagName === 'measure');
    if (firstKept) {
      // Ensure first measure carries full active attributes
      let attr = getDirectChild(firstKept, 'attributes');
      if (!attr) {
        attr = clonedDoc.createElement('attributes');
        firstKept.insertBefore(attr, firstKept.firstChild);
      }

      if (lastDivisions && !getDirectChild(attr, 'divisions')) {
        attr.appendChild(lastDivisions);
      }
      if (lastKey && !getDirectChild(attr, 'key')) {
        attr.appendChild(lastKey);
      }
      if (lastTime && !getDirectChild(attr, 'time')) {
        attr.appendChild(lastTime);
      }
      if (lastStaves && !getDirectChild(attr, 'staves')) {
        attr.appendChild(lastStaves);
      }
      const existingClefs = new Set(
        Array.from(attr.children)
          .filter((c) => c.tagName === 'clef')
          .map((c) => c.getAttribute('number') ?? '1')
      );
      for (const [num, clefEl] of lastClefs.entries()) {
        if (!existingClefs.has(num)) {
          attr.appendChild(clefEl);
        }
      }

      // Preserve tempo marking (<sound tempo> or <direction><metronome>/<sound>) on first measure
      if (
        lastTempoEl &&
        !Array.from(firstKept.children).some((c) => isTempoElement(c))
      ) {
        firstKept.insertBefore(lastTempoEl, attr.nextSibling);
      }

      // Strip only dangling tie="stop" from before the slice (preserve intra-measure ties)
      const firstNotes = Array.from(firstKept.getElementsByTagName('note'));
      const activeTieStarts = new Set<string>();
      for (const noteEl of firstNotes) {
        const pitchEl = getDirectChild(noteEl, 'pitch');
        const pitchKey = pitchEl
          ? `${getDirectChildText(pitchEl, 'step') ?? ''}:${getDirectChildText(pitchEl, 'alter') ?? '0'}:${getDirectChildText(pitchEl, 'octave') ?? ''}`
          : '';
        const ties = Array.from(noteEl.getElementsByTagName('tie'));
        const hasStop = ties.some((t) => t.getAttribute('type') === 'stop');
        const hasStart = ties.some((t) => t.getAttribute('type') === 'start');

        if (hasStop && !activeTieStarts.has(pitchKey)) {
          for (const tie of ties) {
            if (tie.getAttribute('type') === 'stop') {
              tie.parentNode?.removeChild(tie);
            }
          }
          const notations = getDirectChild(noteEl, 'notations');
          if (notations) {
            const tieds = Array.from(notations.getElementsByTagName('tied'));
            for (const td of tieds) {
              if (td.getAttribute('type') === 'stop') {
                td.parentNode?.removeChild(td);
              }
            }
          }
        } else if (hasStop && activeTieStarts.has(pitchKey)) {
          activeTieStarts.delete(pitchKey);
        }

        if (hasStart && pitchKey) {
          activeTieStarts.add(pitchKey);
        }
      }
    }

    // Also strip dangling tie="start" on the very last measure if it ties past the slice
    const keptMeasures = Array.from(part.children).filter((c) => c.tagName === 'measure');
    const lastKept = keptMeasures[keptMeasures.length - 1];
    if (lastKept) {
      // Check trailing ties on notes near end of last measure: safe to keep or strip if at end
      const notes = Array.from(lastKept.getElementsByTagName('note'));
      for (let ni = notes.length - 1; ni >= 0; ni--) {
        const n = notes[ni];
        const ties = Array.from(n.getElementsByTagName('tie'));
        const hasStart = ties.some((t) => t.getAttribute('type') === 'start');
        if (!hasStart) break;
        ties
          .filter((t) => t.getAttribute('type') === 'start')
          .forEach((t) => t.parentNode?.removeChild(t));
        const tieds = Array.from(n.getElementsByTagName('tied'));
        tieds
          .filter((t) => t.getAttribute('type') === 'start')
          .forEach((t) => t.parentNode?.removeChild(t));
      }
    }

    // Remove <print new-page="yes"/> or system breaks that create awkward gaps in short slices
    for (const m of keptMeasures) {
      const prints = Array.from(m.children).filter((c) => c.tagName === 'print');
      for (const pr of prints) {
        m.removeChild(pr);
      }
      // Make sure firstKept measure numbers are sequential or preserved nicely
      const barline = getDirectChild(m, 'barline');
      if (barline && getDirectChildText(barline, 'bar-style') === 'light-heavy') {
        m.removeChild(barline);
      }
    }
  }

  const serializer = new XMLSerializer();
  let slicedXml = serializer.serializeToString(clonedDoc);
  if (!slicedXml.trimStart().startsWith('<?xml')) {
    slicedXml = `<?xml version="1.0" encoding="UTF-8"?>\n${slicedXml}`;
  }
  const parsed: ParsedScore = skipParse
    ? {
        title: '',
        nativeBpm: 100,
        totalMeasures: safeEnd - safeStart,
        totalBeats: 0,
        measures: [],
        events: [],
        musicXml: slicedXml,
      }
    : parseMusicXml(slicedXml);

  return {
    slicedXml,
    parsed,
    startMeasure: safeStart + 1,
    endMeasure: safeEnd,
  };
}
