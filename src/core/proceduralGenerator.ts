import { Key, Note, Scale } from 'tonal';
import { keyAlterForStep, keyNameFromFifths, parseMusicXml } from './musicxmlParser';
import { ParsedScore, ScaleMode, StaffMode, WordsConfig } from './types';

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

const FIFTHS_TO_DORIAN_TONIC: Record<number, string> = {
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

const FIFTHS_TO_MIXOLYDIAN_TONIC: Record<number, string> = {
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

const ALL_12_FIFTHS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
const EASY_FIFTHS = [-2, -1, 0, 1, 2];

// Markov transition matrix across scale degrees 0..6 (I..vii)
const HARMONIC_MARKOV: Record<number, number[]> = {
  0: [3, 4, 5, 1, 2, 3, 4], // I -> IV, V, vi, ii, iii
  1: [4, 4, 4, 6, 0], // ii -> V, vii, I
  2: [5, 3, 1, 5], // iii -> vi, IV, ii
  3: [4, 0, 1, 5], // IV -> V, I, ii, vi
  4: [0, 0, 0, 5, 3], // V -> I, vi, IV
  5: [1, 3, 4, 0, 2], // vi -> ii, IV, V, I, iii
  6: [0, 2, 5], // vii -> I, iii, vi
};

type ProgressionTexture = 'block' | 'alberti' | 'waltz' | 'broken' | 'stride';

interface GenPitch {
  step: string;
  alter: number;
  octave: number;
  midi: number;
}

interface GenVoiceEvent {
  durationDivs: number; // divisions=4 -> quarter=4, half=8, eighth=2, whole=16
  pitches: GenPitch[]; // empty = rest, sorted ascending by midi
  staff: 1 | 2;
}

export function getScalePitchClassNames(
  fifths: number,
  mode: ScaleMode
): readonly string[] {
  if (mode === 'minor') {
    const tonic = FIFTHS_TO_MINOR_TONIC[fifths] ?? 'A';
    return Key.minorKey(tonic).natural.scale;
  }
  if (mode === 'harmonicMinor') {
    const tonic = FIFTHS_TO_MINOR_TONIC[fifths] ?? 'A';
    return Key.minorKey(tonic).harmonic.scale;
  }
  if (mode === 'dorian') {
    const tonic = FIFTHS_TO_DORIAN_TONIC[fifths] ?? 'D';
    return Scale.get(`${tonic} dorian`).notes;
  }
  if (mode === 'mixolydian') {
    const tonic = FIFTHS_TO_MIXOLYDIAN_TONIC[fifths] ?? 'G';
    return Scale.get(`${tonic} mixolydian`).notes;
  }
  const tonic = FIFTHS_TO_MAJOR_TONIC[fifths] ?? 'C';
  return Key.majorKey(tonic).scale;
}

export function getScalePitchClassSet(fifths: number, mode: ScaleMode): Set<number> {
  const pcs = new Set<number>();
  for (const name of getScalePitchClassNames(fifths, mode)) {
    const chroma = Note.chroma(name);
    if (chroma !== undefined && chroma !== null) {
      pcs.add(chroma);
    }
  }
  return pcs;
}

function buildDiatonicLadder(
  fifths: number,
  mode: ScaleMode,
  minMidi: number,
  maxMidi: number
): GenPitch[] {
  const scalePitchClasses = getScalePitchClassNames(fifths, mode);

  const ladder: GenPitch[] = [];
  for (let oct = 1; oct <= 7; oct++) {
    for (const pc of scalePitchClasses) {
      const info = Note.get(`${pc}${oct}`);
      if (info.midi !== null && info.midi >= minMidi && info.midi <= maxMidi) {
        ladder.push({
          step: info.letter,
          alter: info.alt ?? 0,
          octave: info.oct ?? oct,
          midi: info.midi,
        });
      }
    }
  }
  ladder.sort((a, b) => a.midi - b.midi);
  return ladder;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function sortUniquePitches(pitches: GenPitch[]): GenPitch[] {
  const seen = new Set<number>();
  return [...pitches]
    .sort((a, b) => a.midi - b.midi)
    .filter((p) => {
      if (seen.has(p.midi)) return false;
      seen.add(p.midi);
      return true;
    });
}

function alterToAccidentalName(alter: number): string | null {
  if (alter === 1) return 'sharp';
  if (alter === -1) return 'flat';
  if (alter === 0) return 'natural';
  if (alter === 2) return 'double-sharp';
  if (alter === -2) return 'flat-flat';
  return null;
}

function applyChromaticAccidental(p: GenPitch, fifths: number): GenPitch {
  const shift = Math.random() < 0.5 ? 1 : -1;
  const nextAlter = p.alter + shift;
  if (Math.abs(nextAlter) > 1) {
    const alt2 = p.alter - shift;
    return { ...p, alter: alt2, midi: p.midi - shift };
  }
  if (nextAlter === keyAlterForStep(p.step, fifths)) {
    const altShift = shift === 1 ? -1 : 1;
    if (Math.abs(p.alter + altShift) > 1) return p;
    return { ...p, alter: p.alter + altShift, midi: p.midi + altShift };
  }
  return { ...p, alter: nextAlter, midi: p.midi + shift };
}

function pickKeyForTest(
  config: WordsConfig,
  avoidFifths?: number
): { fifths: number; mode: ScaleMode } {
  if (config.keyPool === 'locked') {
    return { fifths: config.lockedKeyFifths, mode: config.lockedMode };
  }
  const pool = config.keyPool === 'easy' ? EASY_FIFTHS : ALL_12_FIFTHS;
  const filtered =
    avoidFifths !== undefined && pool.length > 1
      ? pool.filter((f) => f !== avoidFifths)
      : pool;
  const fifths = pickRandom(filtered);
  // Diversify across major, natural minor, and harmonic minor (#7 leading tones)
  const roll = Math.random();
  const mode: ScaleMode =
    roll < 0.55 ? 'major' : roll < 0.8 ? 'minor' : 'harmonicMinor';
  return { fifths, mode };
}

function pickMeterAndTempo(config: WordsConfig): {
  beats: 4 | 3 | 2;
  beatType: 4;
  measureDivs: number;
  nativeBpm: number;
} {
  if (!config.rhythms) {
    return { beats: 4, beatType: 4, measureDivs: 16, nativeBpm: 100 };
  }
  const roll = Math.random();
  if (roll < 0.6) {
    return { beats: 4, beatType: 4, measureDivs: 16, nativeBpm: 104 };
  }
  if (roll < 0.85) {
    return { beats: 3, beatType: 4, measureDivs: 12, nativeBpm: 112 };
  }
  return { beats: 2, beatType: 4, measureDivs: 8, nativeBpm: 98 };
}

function pickRhythmPattern(useRhythms: boolean, beats: 4 | 3 | 2): number[] {
  if (!useRhythms) {
    return Array.from({ length: beats }, () => 4);
  }
  if (beats === 3) {
    return pickRandom([
      [4, 4, 4],
      [8, 4],
      [4, 8],
      [6, 2, 4],
      [4, 2, 2, 4],
      [2, 2, 4, 4],
      [12],
    ]);
  }
  if (beats === 2) {
    return pickRandom([
      [4, 4],
      [2, 2, 4],
      [4, 2, 2],
      [6, 2],
      [8],
    ]);
  }
  return pickRandom([
    [4, 4, 4, 4],
    [8, 4, 4],
    [4, 4, 8],
    [8, 8],
    [4, 8, 4],
    [4, 2, 2, 4, 4],
    [2, 2, 4, 4, 4],
    [4, 4, 2, 2, 4],
    [6, 2, 4, 4],
    [6, 2, 8],
  ]);
}

function pickCadencePattern(useRhythms: boolean, beats: 4 | 3 | 2): number[] {
  if (beats === 3) {
    return useRhythms
      ? pickRandom([
          [4, 4, 4],
          [8, 4],
          [4, 8],
          [6, 2, 4],
          [4, 2, 2, 4],
          [2, 2, -4, 4],
          [8, -4],
          [12],
        ])
      : pickRandom([
          [4, 4, 4],
          [8, 4],
          [4, 8],
          [4, -4, 4],
          [8, -4],
          [12],
        ]);
  }
  if (beats === 2) {
    return useRhythms
      ? pickRandom([
          [4, 4],
          [2, 2, 4],
          [6, 2],
          [4, -4],
          [8],
        ])
      : pickRandom([
          [4, 4],
          [8],
          [4, -4],
        ]);
  }
  if (!useRhythms) {
    return pickRandom([
      [4, 4, 4, 4],
      [8, 8],
      [8, 4, 4],
      [4, 4, 8],
      [12, 4],
      [16],
      [4, -4, 4, 4],
      [8, -4, 4],
      [4, 4, -8],
      [4, -4, 8],
    ]);
  }
  return pickRandom([
    [2, 2, 4, 8],
    [6, 2, 4, 4],
    [6, 2, 8],
    [4, 2, 2, -4, 4],
    [2, 4, 2, 4, 4],
    [-2, 2, 4, 8],
    [8, 2, 2, 4],
    [4, -4, 2, 2, 4],
    [12, -4],
  ]);
}

export function generateProceduralTest(
  config: WordsConfig,
  options?: { avoidFifths?: number }
): {
  score: ParsedScore;
  fifths: number;
  mode: ScaleMode;
} {
  const isCadence = config.pattern === 'cadence';
  const pickedKey = isCadence
    ? { fifths: 0, mode: 'major' as ScaleMode }
    : pickKeyForTest(config, options?.avoidFifths);
  const { fifths, mode } = pickedKey;
  const keyLabel = isCadence ? 'Rhythm Pulse' : keyNameFromFifths(fifths, mode);
  const effectiveStaffMode: StaffMode = isCadence
    ? config.staff === 'bass'
      ? 'bass'
      : 'treble'
    : config.staff;
  const { beats, beatType, measureDivs, nativeBpm } = isCadence
    ? pickMeterAndTempo({ ...config, rhythms: config.rhythms })
    : pickMeterAndTempo(config);

  const fullRhLadder = buildDiatonicLadder(fifths, mode, 60, 83); // C4..B5
  const fullLhLadder = buildDiatonicLadder(fifths, mode, 38, 62); // D2..D4

  const rangeMode = config.range ?? 'full';
  const rhLadder =
    rangeMode === '5key'
      ? fullRhLadder.slice(0, Math.min(5, fullRhLadder.length))
      : rangeMode === '1oct'
        ? buildDiatonicLadder(fifths, mode, 60, 72)
        : rangeMode === '2oct'
          ? buildDiatonicLadder(fifths, mode, 60, config.staff === 'grand' ? 72 : 84)
          : fullRhLadder;

  const bass5KeyLadder = buildDiatonicLadder(fifths, mode, 48, 60); // C3..C4
  const lhLadder =
    rangeMode === '5key'
      ? bass5KeyLadder.slice(0, Math.min(5, bass5KeyLadder.length))
      : rangeMode === '1oct'
        ? buildDiatonicLadder(fifths, mode, 48, 60)
        : rangeMode === '2oct'
          ? buildDiatonicLadder(
              fifths,
              mode,
              config.staff === 'grand' ? 48 : 36,
              60
            )
          : fullLhLadder;

  const isGrand = effectiveStaffMode === 'grand';
  const defaultStaff: 1 | 2 = effectiveStaffMode === 'bass' ? 2 : 1;

  // Choose musical accompaniment texture for progressions / arpeggios
  const texture: ProgressionTexture =
    beats === 3
      ? pickRandom(['waltz', 'broken', 'block'])
      : pickRandom(['block', 'alberti', 'broken', 'stride']);

  let rhCursor = Math.floor(rhLadder.length / 3);
  let lhCursor = Math.floor(lhLadder.length / 2);
  let harmonicDegree = 0;

  const measuresXml: string[] = [];

  for (let mIdx = 0; mIdx < config.measures; mIdx++) {
    const rhDurations = pickRhythmPattern(config.rhythms, beats);
    const lhDurations =
      config.pattern === 'progressions' ||
      config.pattern === 'triads' ||
      config.pattern === 'sevenths'
        ? beats === 3
          ? [4, 4, 4]
          : beats === 2
            ? [4, 4]
            : config.rhythms
              ? pickRandom([
                  [8, 8],
                  [16],
                  [4, 4, 8],
                ])
              : [4, 4, 4, 4]
        : pickRhythmPattern(config.rhythms, beats);

    const rhEvents: GenVoiceEvent[] = [];
    const lhEvents: GenVoiceEvent[] = [];

    const measureChordDegrees: number[] = [];
    for (let i = 0; i < 4; i++) {
      if (i === 0 && mIdx === 0) {
        measureChordDegrees.push(0);
      } else {
        const nextChoices = HARMONIC_MARKOV[harmonicDegree] ?? [0, 3, 4];
        harmonicDegree = pickRandom(nextChoices);
        measureChordDegrees.push(harmonicDegree);
      }
    }
    const barDegree = measureChordDegrees[0];

    const findDegreeIdx = (ladder: GenPitch[], deg: number): number => {
      const maxBase = Math.max(0, ladder.length - 5);
      const candidates = ladder
        .map((p, li) => ({ p, li }))
        .filter((_, li) => li <= maxBase && li % 7 === deg);
      if (candidates.length > 0) return pickRandom(candidates).li;
      return Math.max(0, Math.min(maxBase, deg));
    };

    const buildChordFromLadder = (
      ladder: GenPitch[],
      baseIdx: number,
      allowInversion: boolean,
      includeSeventh = false
    ): GenPitch[] => {
      const safeBase = Math.max(0, Math.min(baseIdx, Math.max(0, ladder.length - 5)));
      const root = ladder[safeBase];
      const third = ladder[Math.min(ladder.length - 1, safeBase + 2)];
      const fifth = ladder[Math.min(ladder.length - 1, safeBase + 4)];
      const hasSeventh = safeBase + 6 < ladder.length;
      const seventh = hasSeventh ? ladder[safeBase + 6] : undefined;
      const baseNotes =
        includeSeventh && seventh ? [root, third, fifth, seventh] : [root, third, fifth];

      if (!allowInversion) return sortUniquePitches(baseNotes);

      const inv = Math.floor(Math.random() * (includeSeventh ? 4 : 3));
      if (inv === 1 && safeBase + 7 < ladder.length) {
        return sortUniquePitches(
          includeSeventh && seventh
            ? [third, fifth, seventh, ladder[safeBase + 7]]
            : [third, fifth, ladder[safeBase + 7]]
        );
      }
      if (inv === 2 && safeBase >= 3) {
        return sortUniquePitches(
          includeSeventh
            ? [ladder[safeBase - 3], ladder[safeBase - 1], root, third]
            : [ladder[safeBase - 3], root, third]
        );
      }
      if (inv === 3 && includeSeventh && safeBase >= 1 && safeBase + 4 < ladder.length) {
        return sortUniquePitches([
          ladder[safeBase - 1],
          root,
          third,
          fifth,
        ]);
      }
      return sortUniquePitches(baseNotes);
    };

    const generateArpeggioEvents = (
      ladder: GenPitch[],
      deg: number,
      staff: 1 | 2
    ): GenVoiceEvent[] => {
      const base = findDegreeIdx(ladder, deg);
      const safe = Math.max(0, Math.min(base, Math.max(0, ladder.length - 5)));
      const p1 = ladder[safe];
      const p3 = ladder[Math.min(ladder.length - 1, safe + 2)];
      const p5 = ladder[Math.min(ladder.length - 1, safe + 4)];
      const p8 = ladder[Math.min(ladder.length - 1, safe + 7)];

      const stepDivs = config.rhythms ? 2 : 4; // 8ths with rhythm, quarters without
      const count = measureDivs / stepDivs;
      const patternCycle =
        texture === 'alberti'
          ? [p1, p5, p3, p5]
          : texture === 'waltz'
            ? [p1, p3, p5]
            : [p1, p3, p5, p8, p5, p3, p1, p5];

      const out: GenVoiceEvent[] = [];
      for (let i = 0; i < count; i++) {
        let note = patternCycle[i % patternCycle.length];
        if (config.accidentals && i === count - 1 && Math.random() < 0.2) {
          note = applyChromaticAccidental(note, fifths);
        }
        out.push({ durationDivs: stepDivs, pitches: [note], staff });
      }
      return out;
    };

    const generateSingleHandEvents = (
      durations: number[],
      ladder: GenPitch[],
      staff: 1 | 2,
      isPrimaryRH: boolean
    ): GenVoiceEvent[] => {
      let cursor = isPrimaryRH ? rhCursor : lhCursor;
      const out: GenVoiceEvent[] = [];
      // Melodic phrase direction bias per bar
      const phraseDir = Math.random() < 0.5 ? 1 : -1;

      durations.forEach((dur, idx) => {
        const deg = measureChordDegrees[idx % measureChordDegrees.length];
        let pitches: GenPitch[] = [];

        if (config.pattern === 'notes') {
          const stepRoll = Math.random();
          const stepDelta =
            stepRoll < 0.55
              ? phraseDir * pickRandom([1, 1, 2])
              : stepRoll < 0.85
                ? -phraseDir * pickRandom([1, 2])
                : pickRandom([-4, -3, 3, 4, 5, -5]);
          cursor = Math.max(0, Math.min(ladder.length - 1, cursor + stepDelta));
          let p = ladder[cursor];
          if (config.accidentals && Math.random() < 0.16) {
            p = applyChromaticAccidental(p, fifths);
          }
          pitches = [p];
        } else if (config.pattern === 'intervals') {
          const stepDelta = pickRandom([-2, -1, 0, 1, 2]);
          const maxSpan = Math.min(4, Math.max(1, ladder.length - 2));
          cursor = Math.max(0, Math.min(Math.max(0, ladder.length - 1 - maxSpan), cursor + stepDelta));
          const span = Math.min(
            ladder.length - 1 - cursor,
            pickRandom([1, 2, 2, 3, 4, 5, 7])
          );
          const p1 = ladder[cursor];
          let p2 = ladder[Math.min(ladder.length - 1, cursor + Math.max(1, span))];
          if (config.accidentals && Math.random() < 0.14) {
            p2 = applyChromaticAccidental(p2, fifths);
          }
          pitches = sortUniquePitches([p1, p2]);
        } else if (config.pattern === 'triads') {
          const chosen = findDegreeIdx(ladder, deg);
          cursor = chosen;
          const add7th = config.accidentals && Math.random() < 0.22;
          pitches = buildChordFromLadder(ladder, chosen, config.inversions, add7th);
        } else if (config.pattern === 'sevenths') {
          const chosen = findDegreeIdx(ladder, barDegree);
          cursor = chosen;
          if (staff === 2 && isGrand) {
            // Left hand anchors root + 5th while right hand reads full 4-note 7th voicing
            pitches =
              chosen + 4 < ladder.length
                ? sortUniquePitches([ladder[chosen], ladder[chosen + 4]])
                : [ladder[chosen]];
          } else {
            pitches = buildChordFromLadder(ladder, chosen, config.inversions, true);
            if (config.accidentals && Math.random() < 0.14 && pitches.length > 1) {
              const targetIdx = Math.min(pitches.length - 1, pitches.length > 3 ? 3 : 1);
              pitches[targetIdx] = applyChromaticAccidental(pitches[targetIdx], fifths);
              pitches = sortUniquePitches(pitches);
            }
          }
        } else if (config.pattern === 'progressions') {
          const chosen = findDegreeIdx(ladder, barDegree);
          if (staff === 2 && isGrand) {
            if (texture === 'stride' && idx % 2 === 1) {
              pitches = buildChordFromLadder(
                ladder,
                Math.min(Math.max(0, ladder.length - 5), chosen + 2),
                false
              );
            } else if (texture === 'waltz' && idx > 0 && chosen + 4 < ladder.length) {
              pitches = sortUniquePitches([ladder[chosen + 2], ladder[chosen + 4]]);
            } else {
              const useFifth = dur >= 8 || Math.random() < 0.5;
              pitches =
                useFifth && chosen + 4 < ladder.length
                  ? sortUniquePitches([ladder[chosen], ladder[chosen + 4]])
                  : [ladder[chosen]];
            }
          } else {
            const add7th = deg === 4 && Math.random() < 0.35; // V7 spice
            pitches = buildChordFromLadder(ladder, chosen, config.inversions, add7th);
            if (config.accidentals && Math.random() < 0.12 && pitches.length > 1) {
              pitches[1] = applyChromaticAccidental(pitches[1], fifths);
              pitches = sortUniquePitches(pitches);
            }
          }
        } else {
          // mixed sight-reading
          const modeRoll = Math.random();
          if (staff === 2 && isGrand) {
            const chosen = findDegreeIdx(ladder, barDegree);
            pitches =
              dur >= 8 && chosen + 4 < ladder.length
                ? sortUniquePitches([ladder[chosen], ladder[chosen + 4]])
                : [ladder[Math.max(0, Math.min(ladder.length - 1, chosen + (idx % 2 === 1 ? 4 : 0)))]];
          } else if (modeRoll < 0.5) {
            const stepDelta = pickRandom([-2, -1, 1, 1, 2, -3, 3]);
            cursor = Math.max(0, Math.min(ladder.length - 1, cursor + stepDelta));
            let p = ladder[cursor];
            if (config.accidentals && Math.random() < 0.14) {
              p = applyChromaticAccidental(p, fifths);
            }
            pitches = [p];
          } else if (modeRoll < 0.8) {
            const maxIdx = Math.max(0, ladder.length - 3);
            cursor = Math.max(0, Math.min(maxIdx, cursor + pickRandom([-1, 0, 1])));
            const upperIdx = Math.min(ladder.length - 1, cursor + pickRandom([2, 3, 4]));
            pitches = sortUniquePitches([ladder[cursor], ladder[upperIdx]]);
          } else {
            cursor = Math.max(0, Math.min(Math.max(0, ladder.length - 5), cursor));
            pitches = buildChordFromLadder(ladder, cursor, config.inversions);
          }
        }

        out.push({ durationDivs: dur, pitches: sortUniquePitches(pitches), staff });
      });

      if (isPrimaryRH) rhCursor = cursor;
      else lhCursor = cursor;
      return out;
    };

    if (isCadence) {
      const cells = pickCadencePattern(config.rhythms, beats);
      const anchorPitch: GenPitch =
        defaultStaff === 2
          ? { step: 'C', alter: 0, octave: 3, midi: 48 }
          : { step: 'C', alter: 0, octave: 4, midi: 60 };
      const targetList = defaultStaff === 1 ? rhEvents : lhEvents;
      for (const dur of cells) {
        if (dur < 0) {
          targetList.push({
            durationDivs: Math.abs(dur),
            pitches: [],
            staff: defaultStaff,
          });
        } else {
          targetList.push({
            durationDivs: dur,
            pitches: [anchorPitch],
            staff: defaultStaff,
          });
        }
      }
    } else if (config.pattern === 'arpeggios') {
      if (isGrand) {
        if (mIdx % 2 === 0) {
          rhEvents.push(...generateArpeggioEvents(rhLadder, barDegree, 1));
          const lhBase = findDegreeIdx(lhLadder, barDegree);
          lhEvents.push({
            durationDivs: measureDivs,
            pitches: sortUniquePitches([lhLadder[lhBase], lhLadder[Math.min(lhLadder.length - 1, lhBase + 4)]]),
            staff: 2,
          });
        } else {
          lhEvents.push(...generateArpeggioEvents(lhLadder, barDegree, 2));
          const rhBase = findDegreeIdx(rhLadder, barDegree);
          rhEvents.push({
            durationDivs: measureDivs,
            pitches: buildChordFromLadder(rhLadder, rhBase, config.inversions),
            staff: 1,
          });
        }
      } else if (defaultStaff === 1) {
        rhEvents.push(...generateArpeggioEvents(rhLadder, barDegree, 1));
      } else {
        lhEvents.push(...generateArpeggioEvents(lhLadder, barDegree, 2));
      }
    } else if (isGrand) {
      if (config.pattern === 'notes' || config.pattern === 'intervals') {
        const useRightHand = mIdx % 2 === 0;
        if (useRightHand) {
          rhEvents.push(...generateSingleHandEvents(rhDurations, rhLadder, 1, true));
          lhEvents.push({ durationDivs: measureDivs, pitches: [], staff: 2 });
        } else {
          rhEvents.push({ durationDivs: measureDivs, pitches: [], staff: 1 });
          lhEvents.push(...generateSingleHandEvents(lhDurations, lhLadder, 2, false));
        }
      } else if (config.pattern === 'progressions' && texture === 'alberti') {
        rhEvents.push(...generateSingleHandEvents(rhDurations, rhLadder, 1, true));
        lhEvents.push(...generateArpeggioEvents(lhLadder, barDegree, 2));
      } else {
        rhEvents.push(...generateSingleHandEvents(rhDurations, rhLadder, 1, true));
        lhEvents.push(...generateSingleHandEvents(lhDurations, lhLadder, 2, false));
      }
    } else if (defaultStaff === 1) {
      rhEvents.push(...generateSingleHandEvents(rhDurations, rhLadder, 1, true));
    } else {
      lhEvents.push(...generateSingleHandEvents(lhDurations, lhLadder, 2, false));
    }

    measuresXml.push(
      renderMeasureXml({
        measureNumber: mIdx + 1,
        isFirst: mIdx === 0,
        fifths,
        mode,
        beats,
        beatType,
        measureDivs,
        nativeBpm,
        staffMode: effectiveStaffMode,
        rhEvents,
        lhEvents,
      })
    );
  }

  const patternLabel =
    config.pattern === 'sevenths'
      ? '7th Chords'
      : config.pattern.charAt(0).toUpperCase() + config.pattern.slice(1);
  const title = isCadence
    ? `Cadence · ${config.rhythms ? 'Subdivisions & Rests' : 'Pulse & Holds'}`
    : `Words · ${patternLabel} in ${keyLabel}`;

  const cadenceMetadata = isCadence
    ? `  <identification>\n    <miscellaneous>\n      <miscellaneous-field name="monkeychord-cadence">true</miscellaneous-field>\n    </miscellaneous>\n  </identification>\n`
    : '';

  const musicXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtd/partwise.dtd">
<score-partwise version="3.1">
  <work>
    <work-title>${escapeXml(title)}</work-title>
  </work>
${cadenceMetadata}  <part-list>
    <score-part id="P1">
      <part-name>Piano</part-name>
    </score-part>
  </part-list>
  <part id="P1">
${measuresXml.join('\n')}
  </part>
</score-partwise>`;

  const score = parseMusicXml(musicXml, title);
  for (const m of score.measures) {
    m.mode = mode;
    m.keyName = keyLabel;
  }
  return { score, fifths, mode };
}

function durationDivsToTypeAndDot(divs: number): { type: string; dot: boolean } {
  switch (divs) {
    case 16:
      return { type: 'whole', dot: false };
    case 12:
      return { type: 'half', dot: true };
    case 8:
      return { type: 'half', dot: false };
    case 6:
      return { type: 'quarter', dot: true };
    case 4:
      return { type: 'quarter', dot: false };
    case 3:
      return { type: 'eighth', dot: true };
    case 2:
      return { type: 'eighth', dot: false };
    case 1:
      return { type: '16th', dot: false };
    default:
      return { type: 'quarter', dot: false };
  }
}

function renderMeasureXml(opts: {
  measureNumber: number;
  isFirst: boolean;
  fifths: number;
  mode: ScaleMode;
  beats: number;
  beatType: number;
  measureDivs: number;
  nativeBpm: number;
  staffMode: StaffMode;
  rhEvents: GenVoiceEvent[];
  lhEvents: GenVoiceEvent[];
}): string {
  const {
    measureNumber,
    isFirst,
    fifths,
    mode,
    beats,
    beatType,
    measureDivs,
    nativeBpm,
    staffMode,
    rhEvents,
    lhEvents,
  } = opts;

  const lines: string[] = [`    <measure number="${measureNumber}">`];
  if (isFirst) {
    const xmlMode = mode === 'harmonicMinor' ? 'minor' : mode;
    lines.push('      <attributes>');
    lines.push('        <divisions>4</divisions>');
    lines.push('        <key>');
    lines.push(`          <fifths>${fifths}</fifths>`);
    lines.push(`          <mode>${xmlMode}</mode>`);
    lines.push('        </key>');
    lines.push('        <time>');
    lines.push(`          <beats>${beats}</beats>`);
    lines.push(`          <beat-type>${beatType}</beat-type>`);
    lines.push('        </time>');
    if (staffMode === 'grand') {
      lines.push('        <staves>2</staves>');
      lines.push('        <clef number="1"><sign>G</sign><line>2</line></clef>');
      lines.push('        <clef number="2"><sign>F</sign><line>4</line></clef>');
    } else if (staffMode === 'treble') {
      lines.push('        <clef><sign>G</sign><line>2</line></clef>');
    } else {
      lines.push('        <clef><sign>F</sign><line>4</line></clef>');
    }
    lines.push('      </attributes>');
    lines.push('      <direction placement="above">');
    lines.push(
      `        <direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${nativeBpm}</per-minute></metronome></direction-type>`
    );
    lines.push(`        <sound tempo="${nativeBpm}"/>`);
    lines.push('      </direction>');
  }

  const renderEvents = (
    events: GenVoiceEvent[],
    voice: string,
    staffNumber: number | null
  ) => {
    const accState = new Map<string, number>();
    for (const ev of events) {
      const { type, dot } = durationDivsToTypeAndDot(ev.durationDivs);
      if (ev.pitches.length === 0) {
        lines.push('      <note>');
        if (ev.durationDivs === measureDivs) {
          lines.push('        <rest measure="yes"/>');
        } else {
          lines.push('        <rest/>');
        }
        lines.push(`        <duration>${ev.durationDivs}</duration>`);
        lines.push(`        <voice>${voice}</voice>`);
        lines.push(`        <type>${type}</type>`);
        if (dot) lines.push('        <dot/>');
        if (staffNumber !== null) lines.push(`        <staff>${staffNumber}</staff>`);
        lines.push('      </note>');
        continue;
      }

      ev.pitches.forEach((p, pIdx) => {
        const keyExpected = keyAlterForStep(p.step, fifths);
        const stateKey = `${p.step}:${p.octave}`;
        const prevAlter = accState.get(stateKey) ?? keyExpected;
        const needsAccidental = p.alter !== prevAlter;
        accState.set(stateKey, p.alter);

        lines.push('      <note>');
        if (pIdx > 0) lines.push('        <chord/>');
        lines.push('        <pitch>');
        lines.push(`          <step>${p.step}</step>`);
        if (p.alter !== 0) lines.push(`          <alter>${p.alter}</alter>`);
        lines.push(`          <octave>${p.octave}</octave>`);
        lines.push('        </pitch>');
        lines.push(`        <duration>${ev.durationDivs}</duration>`);
        lines.push(`        <voice>${voice}</voice>`);
        lines.push(`        <type>${type}</type>`);
        if (dot) lines.push('        <dot/>');
        if (needsAccidental) {
          const accName = alterToAccidentalName(p.alter);
          if (accName) lines.push(`        <accidental>${accName}</accidental>`);
        }
        if (staffNumber !== null) lines.push(`        <staff>${staffNumber}</staff>`);
        lines.push('      </note>');
      });
    }
  };

  if (staffMode === 'grand') {
    renderEvents(rhEvents, '1', 1);
    lines.push(`      <backup><duration>${measureDivs}</duration></backup>`);
    renderEvents(lhEvents, '2', 2);
  } else if (staffMode === 'treble') {
    renderEvents(rhEvents, '1', null);
  } else {
    renderEvents(lhEvents, '1', null);
  }

  lines.push('    </measure>');
  return lines.join('\n');
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
