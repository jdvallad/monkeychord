import JSZip from 'jszip';
import { MeasureMeta, OnsetEvent, ParsedScore, ScaleMode, TargetNote } from './types';

const STEP_SEMITONE: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];

const MAJOR_NAMES_BY_FIFTHS: Record<number, string> = {
  [-7]: 'Cb Major',
  [-6]: 'Gb Major',
  [-5]: 'Db Major',
  [-4]: 'Ab Major',
  [-3]: 'Eb Major',
  [-2]: 'Bb Major',
  [-1]: 'F Major',
  0: 'C Major',
  1: 'G Major',
  2: 'D Major',
  3: 'A Major',
  4: 'E Major',
  5: 'B Major',
  6: 'F# Major',
  7: 'C# Major',
};

const MINOR_NAMES_BY_FIFTHS: Record<number, string> = {
  [-7]: 'Ab Minor',
  [-6]: 'Eb Minor',
  [-5]: 'Bb Minor',
  [-4]: 'F Minor',
  [-3]: 'C Minor',
  [-2]: 'G Minor',
  [-1]: 'D Minor',
  0: 'A Minor',
  1: 'E Minor',
  2: 'B Minor',
  3: 'F# Minor',
  4: 'C# Minor',
  5: 'G# Minor',
  6: 'D# Minor',
  7: 'A# Minor',
};

const DORIAN_TONICS_BY_FIFTHS: Record<number, string> = {
  [-7]: 'Db',
  [-6]: 'Ab',
  [-5]: 'Eb',
  [-4]: 'Bb',
  [-3]: 'F',
  [-2]: 'C',
  [-1]: 'G',
  0: 'D',
  1: 'A',
  2: 'E',
  3: 'B',
  4: 'F#',
  5: 'C#',
  6: 'G#',
  7: 'D#',
};

const MIXOLYDIAN_TONICS_BY_FIFTHS: Record<number, string> = {
  [-7]: 'Gb',
  [-6]: 'Db',
  [-5]: 'Ab',
  [-4]: 'Eb',
  [-3]: 'Bb',
  [-2]: 'F',
  [-1]: 'C',
  0: 'G',
  1: 'D',
  2: 'A',
  3: 'E',
  4: 'B',
  5: 'F#',
  6: 'C#',
  7: 'G#',
};

const PARALLEL_MODE_FIFTHS_OFFSET: Record<ScaleMode, number> = {
  major: 0,
  mixolydian: -1,
  dorian: -2,
  minor: -3,
  harmonicMinor: -3,
};

/**
 * Convert a key signature (`fifths`) in `fromMode` to the key signature (`fifths`)
 * for the parallel scale in `toMode` keeping the same tonic note (e.g. C Major (0) -> C Minor (-3)).
 * Wraps enharmonically into [-5..+6] (12 standard key signatures).
 */
export function fifthsForParallelMode(
  currentFifths: number,
  fromMode: ScaleMode,
  toMode: ScaleMode
): number {
  const majorFifths = currentFifths - (PARALLEL_MODE_FIFTHS_OFFSET[fromMode] ?? 0);
  const rawNext = majorFifths + (PARALLEL_MODE_FIFTHS_OFFSET[toMode] ?? 0);
  return (((rawNext + 5) % 12) + 12) % 12 - 5;
}

export function keyNameFromFifths(
  fifths: number,
  mode: ScaleMode = 'major'
): string {
  const clamped = Math.max(-7, Math.min(7, Math.round(fifths)));
  if (mode === 'minor') {
    return MINOR_NAMES_BY_FIFTHS[clamped] ?? 'A Minor';
  }
  if (mode === 'harmonicMinor') {
    const base = MINOR_NAMES_BY_FIFTHS[clamped] ?? 'A Minor';
    return base.replace(' Minor', ' Harmonic Minor');
  }
  if (mode === 'dorian') {
    const tonic = DORIAN_TONICS_BY_FIFTHS[clamped] ?? 'D';
    return `${tonic} Dorian`;
  }
  if (mode === 'mixolydian') {
    const tonic = MIXOLYDIAN_TONICS_BY_FIFTHS[clamped] ?? 'G';
    return `${tonic} Mixolydian`;
  }
  return MAJOR_NAMES_BY_FIFTHS[clamped] ?? 'C Major';
}

export function keyAlterForStep(step: string, fifths: number): number {
  const s = step.toUpperCase();
  if (fifths > 0) {
    return SHARP_ORDER.slice(0, Math.min(7, fifths)).includes(s) ? 1 : 0;
  }
  if (fifths < 0) {
    return FLAT_ORDER.slice(0, Math.min(7, -fifths)).includes(s) ? -1 : 0;
  }
  return 0;
}

export function pitchToMidi(step: string, alter: number, octave: number): number {
  const base = STEP_SEMITONE[step.toUpperCase()] ?? 0;
  return (octave + 1) * 12 + base + alter;
}

export function formatPitchName(step: string, alter: number, octave: number): string {
  const acc =
    alter === 1
      ? '#'
      : alter === 2
        ? '##'
        : alter === -1
          ? 'b'
          : alter === -2
            ? 'bb'
            : '';
  return `${step.toUpperCase()}${acc}${octave}`;
}

export async function unpackMusicXmlMxlBuffer(
  buffer: ArrayBuffer | Uint8Array
): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);

  // Check META-INF/container.xml for rootfile path
  const containerFile = zip.file('META-INF/container.xml');
  if (containerFile) {
    const containerText = await containerFile.async('text');
    const match = containerText.match(/full-path=["']([^"']+)["']/i);
    if (match && match[1]) {
      const target = zip.file(match[1]);
      if (target) {
        return await target.async('text');
      }
    }
  }

  // Fallback: first .musicxml or .xml outside META-INF
  for (const [name, entry] of Object.entries(zip.files)) {
    if (
      !entry.dir &&
      !name.startsWith('META-INF/') &&
      /\.(musicxml|xml)$/i.test(name)
    ) {
      return await entry.async('text');
    }
  }

  throw new Error('Could not find a MusicXML document inside the .mxl archive.');
}

export async function unpackMusicXmlFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.mxl')) {
    return await file.text();
  }

  const buffer = await file.arrayBuffer();
  return unpackMusicXmlMxlBuffer(buffer);
}

function getDirectChildText(el: Element, tag: string): string | null {
  for (let i = 0; i < el.children.length; i++) {
    if (el.children[i].tagName === tag) {
      return el.children[i].textContent?.trim() ?? null;
    }
  }
  return null;
}

function getDirectChild(el: Element, tag: string): Element | null {
  for (let i = 0; i < el.children.length; i++) {
    if (el.children[i].tagName === tag) {
      return el.children[i];
    }
  }
  return null;
}

const BEAT_UNIT_QUARTER_MULT: Record<string, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  '16th': 0.25,
  '32nd': 0.125,
};

function parseTempoFromElement(el: Element): number | null {
  const soundEls = el.getElementsByTagName('sound');
  for (let i = 0; i < soundEls.length; i++) {
    const tempoAttr = soundEls[i].getAttribute('tempo');
    if (tempoAttr) {
      const parsed = Number(tempoAttr);
      if (Number.isFinite(parsed) && parsed > 10 && parsed < 400) {
        return Math.round(parsed);
      }
    }
  }

  const metronomes = el.getElementsByTagName('metronome');
  for (let i = 0; i < metronomes.length; i++) {
    const metEl = metronomes[i];
    const perMin = getDirectChildText(metEl, 'per-minute');
    if (!perMin) continue;
    const rawNum = Number(perMin.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(rawNum) || rawNum <= 10 || rawNum >= 400) continue;
    const unit = getDirectChildText(metEl, 'beat-unit')?.toLowerCase() ?? 'quarter';
    const hasDot = getDirectChild(metEl, 'beat-unit-dot') !== null;
    const mult = (BEAT_UNIT_QUARTER_MULT[unit] ?? 1) * (hasDot ? 1.5 : 1);
    const quarterBpm = Math.round(rawNum * mult);
    if (quarterBpm > 10 && quarterBpm < 400) {
      return quarterBpm;
    }
  }

  const perMinuteEls = el.getElementsByTagName('per-minute');
  for (let i = 0; i < perMinuteEls.length; i++) {
    const txt = perMinuteEls[i].textContent?.trim();
    if (txt) {
      const parsed = Number(txt.replace(/[^\d.]/g, ''));
      if (Number.isFinite(parsed) && parsed > 10 && parsed < 400) {
        return Math.round(parsed);
      }
    }
  }

  return null;
}

const DYNAMIC_VELOCITY_MAP: Record<string, number> = {
  pppp: 24,
  ppp: 32,
  pp: 46,
  p: 60,
  mp: 74,
  mf: 88,
  f: 104,
  ff: 116,
  fff: 124,
  ffff: 127,
  fp: 102,
  sf: 108,
  sfz: 112,
  sffz: 118,
  rf: 104,
  rfz: 108,
  fz: 106,
};

const DEFAULT_VELOCITY = 84;

interface DynamicPoint {
  beatPos: number;
  staff: number | null;
  velocity: number;
  label?: string;
}

interface WedgeSpan {
  startBeat: number;
  endBeat: number;
  dir: 'cresc' | 'dim';
  staff: number | null;
}

function clampVelocity(v: number): number {
  return Math.round(Math.max(16, Math.min(127, v)));
}

function parseDirectionMarking(dirEl: Element): { velocity: number; label?: string } | null {
  const dynEls = dirEl.getElementsByTagName('dynamics');
  for (let i = 0; i < dynEls.length; i++) {
    for (let c = 0; c < dynEls[i].children.length; c++) {
      const tag = dynEls[i].children[c].tagName.toLowerCase();
      if (tag in DYNAMIC_VELOCITY_MAP) {
        return { velocity: DYNAMIC_VELOCITY_MAP[tag], label: tag };
      }
    }
  }
  const soundEls = dirEl.getElementsByTagName('sound');
  for (let i = 0; i < soundEls.length; i++) {
    const dynAttr = soundEls[i].getAttribute('dynamics');
    if (dynAttr) {
      const pct = Number(dynAttr);
      if (Number.isFinite(pct) && pct > 0) {
        // MusicXML <sound dynamics="100"/> corresponds to ~90 MIDI velocity
        return { velocity: clampVelocity((pct / 100) * 90) };
      }
    }
  }
  return null;
}

function resolveDynamicAt(
  beatPos: number,
  staff: number,
  points: DynamicPoint[],
  wedges: WedgeSpan[]
): { velocity: number; dynamicLabel?: string } {
  let activePoint: DynamicPoint | null = null;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (pt.beatPos > beatPos + 0.0001) break;
    if (pt.staff === null || pt.staff === staff || !activePoint) {
      activePoint = pt;
    } else if (pt.beatPos >= activePoint.beatPos) {
      // Prefer same-staff marking on ties, otherwise allow grand-staff direction on staff 1
      if (pt.staff === staff || activePoint.staff !== staff) {
        activePoint = pt;
      }
    }
  }

  let velocity = activePoint?.velocity ?? DEFAULT_VELOCITY;
  const dynamicLabel = activePoint?.label;

  // Apply hairpin crescendo / diminuendo interpolation when inside an active wedge
  for (let i = 0; i < wedges.length; i++) {
    const w = wedges[i];
    if (w.staff !== null && w.staff !== staff) continue;
    if (beatPos < w.startBeat - 0.0001 || beatPos > w.endBeat + 0.0001) continue;
    const span = Math.max(0.25, w.endBeat - w.startBeat);
    const t = Math.max(0, Math.min(1, (beatPos - w.startBeat) / span));

    // Anchor start velocity at wedge start and check if an explicit dynamic immediately follows wedge end
    let startVel = DEFAULT_VELOCITY;
    for (let j = 0; j < points.length; j++) {
      if (points[j].beatPos <= w.startBeat + 0.0001) {
        startVel = points[j].velocity;
      } else {
        break;
      }
    }
    let targetVel =
      w.dir === 'cresc' ? Math.min(122, startVel + 22) : Math.max(36, startVel - 22);
    for (let j = 0; j < points.length; j++) {
      const p = points[j];
      if (p.beatPos >= w.endBeat - 0.01 && p.beatPos <= w.endBeat + 1.01) {
        targetVel = p.velocity;
        break;
      }
    }
    velocity = clampVelocity(startVel + t * (targetVel - startVel));
  }

  return { velocity, dynamicLabel };
}

function hasTieType(noteEl: Element, tieType: 'start' | 'stop'): boolean {
  const tieEls = noteEl.getElementsByTagName('tie');
  for (let i = 0; i < tieEls.length; i++) {
    if (tieEls[i].getAttribute('type') === tieType) return true;
  }
  const tiedEls = noteEl.getElementsByTagName('tied');
  for (let i = 0; i < tiedEls.length; i++) {
    if (tiedEls[i].getAttribute('type') === tieType) return true;
  }
  return false;
}

export function parseMusicXml(xmlString: string, fallbackTitle = 'Untitled Score'): ParsedScore {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr) {
    throw new Error(`Invalid MusicXML: ${parseErr.textContent?.slice(0, 120) ?? 'parse error'}`);
  }

  const root = doc.documentElement;
  if (!root || (root.tagName !== 'score-partwise' && root.tagName !== 'score-timewise')) {
    throw new Error('Expected a <score-partwise> or <score-timewise> MusicXML root.');
  }

  const titleEl =
    doc.querySelector('work > work-title') ||
    doc.querySelector('movement-title');
  const title = titleEl?.textContent?.trim() || fallbackTitle;

  const composerEl = doc.querySelector('identification > creator[type="composer"]');
  const composer = composerEl?.textContent?.trim() || undefined;
  const isCadence =
    doc
      .querySelector('identification > miscellaneous > miscellaneous-field[name="monkeychord-cadence"]')
      ?.textContent?.trim() === 'true';

  // Collect parts
  let partElements: Element[] = [];
  if (root.tagName === 'score-partwise') {
    partElements = Array.from(root.children).filter((c) => c.tagName === 'part');
  } else {
    // Convert timewise measures mentally: collect part IDs from part-list
    const measureEls = Array.from(root.children).filter((c) => c.tagName === 'measure');
    const partMap = new Map<string, Element[]>();
    for (const mEl of measureEls) {
      const mNum = mEl.getAttribute('number') ?? '1';
      const partsInM = Array.from(mEl.children).filter((c) => c.tagName === 'part');
      for (const pEl of partsInM) {
        const pid = pEl.getAttribute('id') ?? 'P1';
        const clonedMeasure = doc.createElement('measure');
        clonedMeasure.setAttribute('number', mNum);
        Array.from(pEl.children).forEach((ch) => clonedMeasure.appendChild(ch.cloneNode(true)));
        const list = partMap.get(pid) ?? [];
        list.push(clonedMeasure);
        partMap.set(pid, list);
      }
    }
    partElements = Array.from(partMap.entries()).map(([pid, measures]) => {
      const part = doc.createElement('part');
      part.setAttribute('id', pid);
      measures.forEach((m) => part.appendChild(m));
      return part;
    });
  }

  if (partElements.length === 0) {
    throw new Error('MusicXML contains no <part> elements.');
  }

  // Use up to 2 parts if piano is split across P1 (RH) and P2 (LH), otherwise primary part
  const activeParts = partElements.slice(0, 2);
  const primaryMeasures = Array.from(activeParts[0].children).filter(
    (c) => c.tagName === 'measure'
  );

  let divisions = 1;
  let fifths = 0;
  let mode: ScaleMode = 'major';
  let beats = 4;
  let beatType = 4;
  let nativeBpm: number | null = parseTempoFromElement(root);

  const measuresMeta: MeasureMeta[] = [];

  interface RawNoteAtBeat {
    measureIndex: number;
    measureNumber: number;
    beatPos: number;
    note: TargetNote;
    durationBeats: number;
  }

  interface PendingRawNote extends RawNoteAtBeat {
    pIdx: number;
    staffNum: 1 | 2;
    hasAccent: boolean;
    hasTieStart: boolean;
  }

  const allRawNotes: PendingRawNote[] = [];
  const partDynamicPoints: DynamicPoint[][] = Array.from(
    { length: activeParts.length },
    () => []
  );
  const partWedgeSpans: WedgeSpan[][] = Array.from(
    { length: activeParts.length },
    () => []
  );
  let runningBeatStart = 0;

  // Per-part running state for divisions (parts may specify separate divisions)
  const partDivisions = new Array<number>(activeParts.length).fill(1);
  const partBeatLookup = new Map<number, number>(); // measureIndex -> startBeat

  // Pass 1: Build MeasureMeta from primary part and collect tempo/key/time
  for (let mIdx = 0; mIdx < primaryMeasures.length; mIdx++) {
    const mEl = primaryMeasures[mIdx];
    const measureNumber = Number(mEl.getAttribute('number') ?? mIdx + 1) || mIdx + 1;

    const attrEl = getDirectChild(mEl, 'attributes');
    if (attrEl) {
      const divTxt = getDirectChildText(attrEl, 'divisions');
      if (divTxt && Number(divTxt) > 0) {
        divisions = Number(divTxt);
        partDivisions[0] = divisions;
      }

      const keyEl = getDirectChild(attrEl, 'key');
      if (keyEl) {
        const fTxt = getDirectChildText(keyEl, 'fifths');
        if (fTxt !== null && Number.isFinite(Number(fTxt))) {
          fifths = Number(fTxt);
        }
        const mTxt = getDirectChildText(keyEl, 'mode');
        if (
          mTxt === 'minor' ||
          mTxt === 'major' ||
          mTxt === 'dorian' ||
          mTxt === 'mixolydian'
        ) {
          mode = mTxt;
        } else if (mTxt === 'harmonic-minor' || mTxt === 'harmonicMinor') {
          mode = 'harmonicMinor';
        }
      }

      const timeEl = getDirectChild(attrEl, 'time');
      if (timeEl) {
        const bTxt = getDirectChildText(timeEl, 'beats');
        const btTxt = getDirectChildText(timeEl, 'beat-type');
        if (bTxt && Number(bTxt) > 0) beats = Number(bTxt);
        if (btTxt && Number(btTxt) > 0) beatType = Number(btTxt);
      }
    }

    if (nativeBpm === null) {
      nativeBpm = parseTempoFromElement(mEl);
    }

    // Measure duration in quarter-note beats from time signature,
    // or fallback to actual note span if pickup/anacrusis measure!
    const nominalQuarterBeats = (beats * 4) / beatType;
    let maxTicksInMeasure = 0;
    let cursorTicks = 0;
    let lastNoteStart = 0;
    for (let i = 0; i < mEl.children.length; i++) {
      const ch = mEl.children[i];
      if (ch.tagName === 'note') {
        const isChord = getDirectChild(ch, 'chord') !== null;
        const isGrace = getDirectChild(ch, 'grace') !== null;
        const durTxt = getDirectChildText(ch, 'duration');
        const dur = isGrace ? 0 : Number(durTxt ?? 0);
        if (!isChord) {
          lastNoteStart = cursorTicks;
          cursorTicks += dur;
        }
        maxTicksInMeasure = Math.max(maxTicksInMeasure, lastNoteStart + dur, cursorTicks);
      } else if (ch.tagName === 'backup') {
        const dur = Number(getDirectChildText(ch, 'duration') ?? 0);
        cursorTicks = Math.max(0, cursorTicks - dur);
      } else if (ch.tagName === 'forward') {
        const dur = Number(getDirectChildText(ch, 'duration') ?? 0);
        cursorTicks += dur;
        maxTicksInMeasure = Math.max(maxTicksInMeasure, cursorTicks);
      }
    }

    const actualSpanBeats =
      partDivisions[0] > 0 ? maxTicksInMeasure / partDivisions[0] : nominalQuarterBeats;
    const isImplicit = mEl.getAttribute('implicit') === 'yes';
    const measureDurationBeats =
      isImplicit && actualSpanBeats > 0 && actualSpanBeats < nominalQuarterBeats
        ? actualSpanBeats
        : actualSpanBeats > 0 && actualSpanBeats < nominalQuarterBeats && mIdx === 0
          ? actualSpanBeats // pickup measure
          : nominalQuarterBeats;

    partBeatLookup.set(mIdx, runningBeatStart);
    measuresMeta.push({
      index: mIdx,
      measureNumber,
      startBeat: roundBeat(runningBeatStart),
      durationBeats: roundBeat(measureDurationBeats),
      beats,
      beatType,
      fifths,
      mode,
      keyName: keyNameFromFifths(fifths, mode),
    });

    runningBeatStart += measureDurationBeats;
  }

  // Pass 2: Extract note onsets from active parts
  for (let pIdx = 0; pIdx < activeParts.length; pIdx++) {
    const partEl = activeParts[pIdx];
    const partMeasures = Array.from(partEl.children).filter(
      (c) => c.tagName === 'measure'
    );
    let pDiv = 1;
    let pFifths = 0;
    const openWedges = new Map<
      string,
      { startBeat: number; dir: 'cresc' | 'dim'; staff: number | null }
    >();

    for (let mIdx = 0; mIdx < Math.min(partMeasures.length, measuresMeta.length); mIdx++) {
      const mEl = partMeasures[mIdx];
      const meta = measuresMeta[mIdx];
      const attrEl = getDirectChild(mEl, 'attributes');
      if (attrEl) {
        const divTxt = getDirectChildText(attrEl, 'divisions');
        if (divTxt && Number(divTxt) > 0) pDiv = Number(divTxt);
        const keyEl = getDirectChild(attrEl, 'key');
        if (keyEl) {
          const fTxt = getDirectChildText(keyEl, 'fifths');
          if (fTxt !== null && Number.isFinite(Number(fTxt))) {
            pFifths = Number(fTxt);
          }
        }
      }

      // Track measure accidental state per (staff, step, octave)
      const measureAccState = new Map<string, number>();

      let cursorTicks = 0;
      let lastNoteStartTicks = 0;

      for (let i = 0; i < mEl.children.length; i++) {
        const ch = mEl.children[i];
        if (ch.tagName === 'backup') {
          const dur = Number(getDirectChildText(ch, 'duration') ?? 0);
          cursorTicks = Math.max(0, cursorTicks - dur);
          continue;
        }
        if (ch.tagName === 'forward') {
          const dur = Number(getDirectChildText(ch, 'duration') ?? 0);
          cursorTicks += dur;
          continue;
        }
        if (ch.tagName === 'direction') {
          const offsetTicks = Number(getDirectChildText(ch, 'offset') ?? 0);
          const dirBeatPos = roundBeat(
            meta.startBeat + Math.max(0, cursorTicks + offsetTicks) / pDiv
          );
          const dirStaffTxt = getDirectChildText(ch, 'staff');
          const dirStaff = dirStaffTxt ? Number(dirStaffTxt) : null;
          const marking = parseDirectionMarking(ch);
          if (marking) {
            partDynamicPoints[pIdx].push({
              beatPos: dirBeatPos,
              staff: Number.isFinite(dirStaff) ? dirStaff : null,
              velocity: marking.velocity,
              label: marking.label,
            });
          }
          const wedges = ch.getElementsByTagName('wedge');
          for (let wIdx = 0; wIdx < wedges.length; wIdx++) {
            const wEl = wedges[wIdx];
            const wType = (wEl.getAttribute('type') ?? '').toLowerCase();
            const wKey = wEl.getAttribute('number') ?? '1';
            if (wType === 'crescendo' || wType === 'diminuendo') {
              openWedges.set(wKey, {
                startBeat: dirBeatPos,
                dir: wType === 'crescendo' ? 'cresc' : 'dim',
                staff: Number.isFinite(dirStaff) ? dirStaff : null,
              });
            } else if (wType === 'stop') {
              const started = openWedges.get(wKey);
              if (started && dirBeatPos > started.startBeat) {
                partWedgeSpans[pIdx].push({
                  startBeat: started.startBeat,
                  endBeat: dirBeatPos,
                  dir: started.dir,
                  staff: started.staff,
                });
              }
              openWedges.delete(wKey);
            }
          }
          continue;
        }
        if (ch.tagName === 'sound') {
          const dynAttr = ch.getAttribute('dynamics');
          if (dynAttr) {
            const pct = Number(dynAttr);
            if (Number.isFinite(pct) && pct > 0) {
              partDynamicPoints[pIdx].push({
                beatPos: roundBeat(meta.startBeat + cursorTicks / pDiv),
                staff: null,
                velocity: clampVelocity((pct / 100) * 90),
              });
            }
          }
          continue;
        }
        if (ch.tagName !== 'note') continue;

        const isChord = getDirectChild(ch, 'chord') !== null;
        const isGrace = getDirectChild(ch, 'grace') !== null;
        const isRest = getDirectChild(ch, 'rest') !== null;
        const isHiddenPlayback = ch.getAttribute('print-object') === 'no';
        const durTxt = getDirectChildText(ch, 'duration');
        const durTicks = isGrace ? 0 : Number(durTxt ?? 0);

        const noteStartTicks = isChord ? lastNoteStartTicks : cursorTicks;
        if (!isChord) {
          lastNoteStartTicks = cursorTicks;
          cursorTicks += durTicks;
        }

        if (isRest || isGrace || isHiddenPlayback) continue;

        const pitchEl = getDirectChild(ch, 'pitch');
        if (!pitchEl) continue;

        const step = getDirectChildText(pitchEl, 'step') ?? 'C';
        const alter = Number(getDirectChildText(pitchEl, 'alter') ?? 0);
        const octave = Number(getDirectChildText(pitchEl, 'octave') ?? 4);
        const midi = pitchToMidi(step, alter, octave);

        const staffTxt = getDirectChildText(ch, 'staff');
        const staffNum: 1 | 2 =
          activeParts.length === 2 && pIdx === 1
            ? 2
            : staffTxt === '2'
              ? 2
              : 1;
        const voice = getDirectChildText(ch, 'voice') ?? '1';

        const accEl = getDirectChild(ch, 'accidental');
        const accCautionary = accEl?.getAttribute('cautionary') === 'yes';
        const keyExpectedAlter = keyAlterForStep(step, pFifths);
        const stateKey = `${staffNum}:${step}:${octave}`;
        const prevStateAlter = measureAccState.get(stateKey) ?? keyExpectedAlter;

        // Check whether this note carries an inline accidental outside key signature
        const hasExplicitPrintedAccidental = accEl !== null && !accCautionary;
        const differsFromKey = alter !== keyExpectedAlter;
        const cancelsPriorMeasureAcc =
          hasExplicitPrintedAccidental && prevStateAlter !== alter;
        const hasInlineAccidental =
          (hasExplicitPrintedAccidental && (differsFromKey || cancelsPriorMeasureAcc)) ||
          (!accEl && alter !== prevStateAlter && differsFromKey);

        measureAccState.set(stateKey, alter);

        // Skip tied continuations (not a new note onset!)
        if (hasTieType(ch, 'stop')) continue;
        const hasTieStart = hasTieType(ch, 'start');

        const beatPos = roundBeat(meta.startBeat + noteStartTicks / pDiv);
        const durationBeats = roundBeat(durTicks / pDiv);

        const notationsEl = getDirectChild(ch, 'notations');
        const articulationsEl = notationsEl ? getDirectChild(notationsEl, 'articulations') : null;
        const isStaccato = Boolean(
          articulationsEl &&
            (getDirectChild(articulationsEl, 'staccato') ||
              getDirectChild(articulationsEl, 'staccatissimo') ||
              getDirectChild(articulationsEl, 'spiccato'))
        );
        const hasAccent = Boolean(
          articulationsEl &&
            (getDirectChild(articulationsEl, 'accent') ||
              getDirectChild(articulationsEl, 'strong-accent'))
        );

        allRawNotes.push({
          pIdx,
          staffNum,
          hasAccent,
          hasTieStart,
          measureIndex: mIdx,
          measureNumber: meta.measureNumber,
          beatPos,
          durationBeats,
          note: {
            midi,
            pitchName: formatPitchName(step, alter, octave),
            step: step.toUpperCase(),
            alter,
            octave,
            staff: staffNum,
            voice,
            hasInlineAccidental,
            ...(isStaccato ? { isStaccato: true } : {}),
          },
        });
      }
    }
  }

  // Resolve dynamics & articulations onto extracted notes now that all <direction>/<wedge> events are indexed
  for (const pts of partDynamicPoints) {
    pts.sort((a, b) => a.beatPos - b.beatPos);
  }
  for (const wedges of partWedgeSpans) {
    wedges.sort((a, b) => a.startBeat - b.startBeat);
  }

  const resolvedDynamicLabels = new Map<RawNoteAtBeat, string>();
  for (const item of allRawNotes) {
    const dyn = resolveDynamicAt(
      item.beatPos,
      item.staffNum,
      partDynamicPoints[item.pIdx],
      partWedgeSpans[item.pIdx]
    );
    const finalVel = item.hasAccent ? clampVelocity(dyn.velocity + 14) : dyn.velocity;
    item.note.velocity = finalVel;
    if (dyn.dynamicLabel) {
      resolvedDynamicLabels.set(item, dyn.dynamicLabel);
    }
  }

  // Group into vertical onset events by quantized beatPos
  const grouped = new Map<number, PendingRawNote[]>();
  for (const item of allRawNotes) {
    const list = grouped.get(item.beatPos) ?? [];
    list.push(item);
    grouped.set(item.beatPos, list);
  }

  const sortedBeats = Array.from(grouped.keys()).sort((a, b) => a - b);

  // Track previous pitches per staff for same-hand semitone leap Delta_i
  let prevStaff1: number[] | null = null;
  let prevStaff2: number[] | null = null;

  const events: OnsetEvent[] = sortedBeats.map((beatPos, idx) => {
    const items = grouped.get(beatPos)!;
    const notes = items.map((x) => x.note);

    // Sort notes bottom-to-top for deterministic display
    notes.sort((a, b) => a.midi - b.midi);

    const uniquePitches = Array.from(new Set(notes.map((n) => n.midi))).sort(
      (a, b) => a - b
    );
    const staff1Pitches = notes.filter((n) => n.staff === 1).map((n) => n.midi);
    const staff2Pitches = notes.filter((n) => n.staff === 2).map((n) => n.midi);

    const hasStaff1 = staff1Pitches.length > 0;
    const hasStaff2 = staff2Pitches.length > 0;
    const bothHands: 0 | 1 = hasStaff1 && hasStaff2 ? 1 : 0;

    // Count unique inline accidentals on this onset
    const accidentalCount = notes.filter((n) => n.hasInlineAccidental).length;

    let leap1 = 0;
    if (hasStaff1) {
      if (prevStaff1 && prevStaff1.length > 0) {
        leap1 = Math.max(
          Math.abs(Math.min(...staff1Pitches) - Math.min(...prevStaff1)),
          Math.abs(Math.max(...staff1Pitches) - Math.max(...prevStaff1))
        );
      }
      prevStaff1 = staff1Pitches;
    }

    let leap2 = 0;
    if (hasStaff2) {
      if (prevStaff2 && prevStaff2.length > 0) {
        leap2 = Math.max(
          Math.abs(Math.min(...staff2Pitches) - Math.min(...prevStaff2)),
          Math.abs(Math.max(...staff2Pitches) - Math.max(...prevStaff2))
        );
      }
      prevStaff2 = staff2Pitches;
    }

    const nextBeat =
      idx + 1 < sortedBeats.length ? sortedBeats[idx + 1] : runningBeatStart;
    const durationBeats = roundBeat(Math.max(0.125, nextBeat - beatPos));
    const maxWrittenDur = Math.max(...items.map((x) => x.durationBeats));
    const anyTieOut = items.some((x) => x.hasTieStart);
    const holdBeats = anyTieOut
      ? durationBeats
      : roundBeat(Math.max(0.125, Math.min(durationBeats, maxWrittenDur)));

    const maxVel = Math.max(...notes.map((n) => n.velocity ?? DEFAULT_VELOCITY));
    let dynamicLabel: string | undefined;
    for (const item of items) {
      const lbl = resolvedDynamicLabels.get(item);
      if (lbl) {
        dynamicLabel = lbl;
        break;
      }
    }
    const allStaccato = notes.length > 0 && notes.every((n) => Boolean(n.isStaccato));

    return {
      index: idx,
      measureIndex: items[0].measureIndex,
      measureNumber: items[0].measureNumber,
      beatPos,
      durationBeats,
      holdBeats,
      notes,
      pitches: uniquePitches,
      N: uniquePitches.length,
      bothHands,
      A: accidentalCount,
      leap: Math.max(leap1, leap2),
      velocity: maxVel,
      ...(dynamicLabel ? { dynamicLabel } : {}),
      ...(allStaccato ? { isStaccato: true } : {}),
    };
  });

  return {
    title,
    composer,
    nativeBpm: nativeBpm ?? 100,
    totalMeasures: measuresMeta.length,
    totalBeats: roundBeat(runningBeatStart),
    measures: measuresMeta,
    events,
    musicXml: xmlString,
    ...(isCadence ? { isCadence: true } : {}),
  };
}

function roundBeat(v: number): number {
  return Math.round(v * 10000) / 10000;
}
