import { Interval, Note } from 'tonal';
import { keyAlterForStep, keyNameFromFifths, parseMusicXml } from './musicxmlParser';
import { ParsedScore } from './types';

const FIFTHS_TO_MAJOR_TONIC: Record<number, string> = {
  [-7]: 'Cb',
  [-6]: 'Gb',
  [-5]: 'Db',
  [-4]: 'Ab',
  [-3]: 'Eb',
  [-2]: 'Bb',
  [-1]: 'F',
  0: 'C',
  1: 'G',
  2: 'D',
  3: 'A',
  4: 'E',
  5: 'B',
  6: 'F#',
  7: 'C#',
};

const FIFTHS_TO_MINOR_TONIC: Record<number, string> = {
  [-7]: 'Ab',
  [-6]: 'Eb',
  [-5]: 'Bb',
  [-4]: 'F',
  [-3]: 'C',
  [-2]: 'G',
  [-1]: 'D',
  0: 'A',
  1: 'E',
  2: 'B',
  3: 'F#',
  4: 'C#',
  5: 'G#',
  6: 'D#',
  7: 'A#',
};

function alterToAccidentalName(alter: number): string | null {
  if (alter === 1) return 'sharp';
  if (alter === -1) return 'flat';
  if (alter === 0) return 'natural';
  if (alter === 2) return 'double-sharp';
  if (alter === -2) return 'flat-flat';
  return null;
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

function chooseClosestInterval(
  srcFifths: number,
  targetFifths: number,
  mode: 'major' | 'minor'
): string {
  const map = mode === 'minor' ? FIFTHS_TO_MINOR_TONIC : FIFTHS_TO_MAJOR_TONIC;
  const srcTonic = map[Math.max(-7, Math.min(7, srcFifths))] ?? 'C';
  const dstTonic = map[Math.max(-7, Math.min(7, targetFifths))] ?? 'C';

  const candidates = [3, 4, 5].map((oct) => {
    const iv = Interval.distance(`${srcTonic}4`, `${dstTonic}${oct}`);
    const semi = Interval.semitones(iv) ?? 0;
    return { iv, semi };
  });

  candidates.sort((a, b) => Math.abs(a.semi) - Math.abs(b.semi));
  return candidates[0]?.iv ?? '1P';
}

function normalizeToStandardPitch(rawPitch: string): {
  step: string;
  alter: number;
  octave: number;
} {
  let info = Note.get(rawPitch);
  // Simplify double/triple accidentals cleanly
  if (Math.abs(info.alt ?? 0) > 1) {
    const simplified = Note.simplify(rawPitch);
    const sInfo = Note.get(simplified);
    if (!sInfo.empty && Math.abs(sInfo.alt ?? 0) <= 1) {
      info = sInfo;
    }
  }
  return {
    step: (info.letter || 'C').toUpperCase(),
    alter: info.alt ?? 0,
    octave: info.oct ?? 4,
  };
}

/**
 * Transposes any MusicXML document to targetFifths (preserving major/minor mode)
 * with enharmonically clean pitch spelling and recalculated per-measure <accidental> tags.
 */
export function transposeMusicXml(
  xmlString: string,
  targetFifths: number
): {
  transposedXml: string;
  parsed: ParsedScore;
  targetKeyName: string;
  targetFifths: number;
} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const root = doc.documentElement;
  if (!root || root.tagName !== 'score-partwise') {
    const parsed = parseMusicXml(xmlString);
    return {
      transposedXml: xmlString,
      parsed,
      targetKeyName: parsed.measures[0]?.keyName ?? 'C Major',
      targetFifths: parsed.measures[0]?.fifths ?? 0,
    };
  }

  // Detect initial source fifths and mode
  let srcFifths = 0;
  let mode: 'major' | 'minor' = 'major';
  const firstKey = doc.querySelector('measure attributes key');
  if (firstKey) {
    const fTxt = getDirectChildText(firstKey, 'fifths');
    if (fTxt !== null && Number.isFinite(Number(fTxt))) {
      srcFifths = Number(fTxt);
    }
    const mTxt = getDirectChildText(firstKey, 'mode');
    if (mTxt === 'minor' || mTxt === 'major') {
      mode = mTxt;
    }
  }

  const clampedTarget = Math.max(-7, Math.min(7, Math.round(targetFifths)));
  if (clampedTarget === srcFifths) {
    const parsed = parseMusicXml(xmlString);
    return {
      transposedXml: xmlString.trimStart().startsWith('<?xml')
        ? xmlString
        : `<?xml version="1.0" encoding="UTF-8"?>\n${xmlString}`,
      parsed,
      targetKeyName: keyNameFromFifths(clampedTarget, mode),
      targetFifths: clampedTarget,
    };
  }

  const interval = chooseClosestInterval(srcFifths, clampedTarget, mode);
  const deltaFifths = clampedTarget - srcFifths;

  const clonedDoc = doc.cloneNode(true) as Document;
  const parts = Array.from(clonedDoc.documentElement.children).filter(
    (c) => c.tagName === 'part'
  );

  for (const part of parts) {
    let activeFifths = clampedTarget;
    const measures = Array.from(part.children).filter((c) => c.tagName === 'measure');

    for (const measure of measures) {
      const attr = getDirectChild(measure, 'attributes');
      if (attr) {
        const keyEl = getDirectChild(attr, 'key');
        if (keyEl) {
          const fifthsEl = getDirectChild(keyEl, 'fifths');
          const origF = Number(fifthsEl?.textContent?.trim() ?? srcFifths);
          // Shift mid-piece modulations by same delta (wrapping inside -6..+6 if extreme)
          let shifted = origF + deltaFifths;
          while (shifted > 6) shifted -= 12;
          while (shifted < -6) shifted += 12;
          activeFifths = shifted;
          if (fifthsEl) {
            fifthsEl.textContent = String(shifted);
          } else {
            const fNode = clonedDoc.createElement('fifths');
            fNode.textContent = String(shifted);
            keyEl.insertBefore(fNode, keyEl.firstChild);
          }
        }
      }

      // Per-staff measure accidental tracking so <accidental> tags match the new key signature
      const accState = new Map<string, number>();

      for (let i = 0; i < measure.children.length; i++) {
        const ch = measure.children[i];
        if (ch.tagName !== 'note') continue;
        const pitchEl = getDirectChild(ch, 'pitch');
        if (!pitchEl) continue;

        const step = getDirectChildText(pitchEl, 'step') ?? 'C';
        const alter = Number(getDirectChildText(pitchEl, 'alter') ?? 0);
        const octave = Number(getDirectChildText(pitchEl, 'octave') ?? 4);
        const accToken =
          alter === 1
            ? '#'
            : alter === 2
              ? '##'
              : alter === -1
                ? 'b'
                : alter === -2
                  ? 'bb'
                  : '';
        const srcName = `${step}${accToken}${octave}`;
        const transposedRaw = Note.transpose(srcName, interval);
        if (!transposedRaw) continue;

        const nextPitch = normalizeToStandardPitch(transposedRaw);

        // Update <pitch>
        let stepEl = getDirectChild(pitchEl, 'step');
        if (!stepEl) {
          stepEl = clonedDoc.createElement('step');
          pitchEl.appendChild(stepEl);
        }
        stepEl.textContent = nextPitch.step;

        let alterEl = getDirectChild(pitchEl, 'alter');
        if (nextPitch.alter !== 0) {
          if (!alterEl) {
            alterEl = clonedDoc.createElement('alter');
            pitchEl.insertBefore(alterEl, getDirectChild(pitchEl, 'octave'));
          }
          alterEl.textContent = String(nextPitch.alter);
        } else if (alterEl) {
          pitchEl.removeChild(alterEl);
        }

        let octEl = getDirectChild(pitchEl, 'octave');
        if (!octEl) {
          octEl = clonedDoc.createElement('octave');
          pitchEl.appendChild(octEl);
        }
        octEl.textContent = String(nextPitch.octave);

        // Recompute <accidental> against activeFifths
        const staffNum = getDirectChildText(ch, 'staff') ?? '1';
        const stateKey = `${staffNum}:${nextPitch.step}:${nextPitch.octave}`;
        const keyExpected = keyAlterForStep(nextPitch.step, activeFifths);
        const prevAlter = accState.get(stateKey) ?? keyExpected;
        const needsAccidental = nextPitch.alter !== prevAlter;
        accState.set(stateKey, nextPitch.alter);

        const existingAcc = getDirectChild(ch, 'accidental');
        if (needsAccidental) {
          const accName = alterToAccidentalName(nextPitch.alter);
          if (accName) {
            if (existingAcc) {
              existingAcc.textContent = accName;
            } else {
              const accNode = clonedDoc.createElement('accidental');
              accNode.textContent = accName;
              const staffNode = getDirectChild(ch, 'staff');
              if (staffNode) {
                ch.insertBefore(accNode, staffNode);
              } else {
                ch.appendChild(accNode);
              }
            }
          }
        } else if (existingAcc) {
          ch.removeChild(existingAcc);
        }
      }
    }
  }

  const serializer = new XMLSerializer();
  let transposedXml = serializer.serializeToString(clonedDoc);
  if (!transposedXml.trimStart().startsWith('<?xml')) {
    transposedXml = `<?xml version="1.0" encoding="UTF-8"?>\n${transposedXml}`;
  }

  const parsed = parseMusicXml(transposedXml);
  return {
    transposedXml,
    parsed,
    targetKeyName: keyNameFromFifths(clampedTarget, mode),
    targetFifths: clampedTarget,
  };
}
