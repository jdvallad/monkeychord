import { ParsedScore } from './types';

export type AccidentalKind = 'sharp' | 'flat' | 'natural' | 'double-sharp' | 'flat-flat' | null;

export interface SpelledPlayedPitch {
  midi: number;
  step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
  alter: number;
  octave: number;
  diatonicStep: number; // octave * 7 + stepIdx (C4 = 28, E4 = 30, G2 = 18)
  accidentalToDisplay: AccidentalKind;
  accidentalGlyph: string; // '♯' | '♭' | '♮' | '𝄪' | '♭♭' | ''
  label: string; // e.g. 'F♯4' or 'F♮4'
  isExactTarget: boolean;
}

const STEPS: Array<'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'> = [
  'C',
  'D',
  'E',
  'F',
  'G',
  'A',
  'B',
];

const STEP_TO_SEMITONE: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const STEP_TO_IDX: Record<string, number> = {
  C: 0,
  D: 1,
  E: 2,
  F: 3,
  G: 4,
  A: 5,
  B: 6,
};

const SHARP_ORDER: Array<'F' | 'C' | 'G' | 'D' | 'A' | 'E' | 'B'> = [
  'F',
  'C',
  'G',
  'D',
  'A',
  'E',
  'B',
];

const FLAT_ORDER: Array<'B' | 'E' | 'A' | 'D' | 'G' | 'C' | 'F'> = [
  'B',
  'E',
  'A',
  'D',
  'G',
  'C',
  'F',
];

const PC_TO_NATURAL: Record<number, 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'> = {
  0: 'C',
  2: 'D',
  4: 'E',
  5: 'F',
  7: 'G',
  9: 'A',
  11: 'B',
};

const CHROMATIC_SHARP: Array<{ step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'; alter: number }> = [
  { step: 'C', alter: 0 },
  { step: 'C', alter: 1 },
  { step: 'D', alter: 0 },
  { step: 'D', alter: 1 },
  { step: 'E', alter: 0 },
  { step: 'F', alter: 0 },
  { step: 'F', alter: 1 },
  { step: 'G', alter: 0 },
  { step: 'G', alter: 1 },
  { step: 'A', alter: 0 },
  { step: 'A', alter: 1 },
  { step: 'B', alter: 0 },
];

const CHROMATIC_FLAT: Array<{ step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'; alter: number }> = [
  { step: 'C', alter: 0 },
  { step: 'D', alter: -1 },
  { step: 'D', alter: 0 },
  { step: 'E', alter: -1 },
  { step: 'E', alter: 0 },
  { step: 'F', alter: 0 },
  { step: 'G', alter: -1 },
  { step: 'G', alter: 0 },
  { step: 'A', alter: -1 },
  { step: 'A', alter: 0 },
  { step: 'B', alter: -1 },
  { step: 'B', alter: 0 },
];

const CHROMATIC_NEUTRAL: Array<{ step: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'; alter: number }> = [
  { step: 'C', alter: 0 },
  { step: 'C', alter: 1 },
  { step: 'D', alter: 0 },
  { step: 'E', alter: -1 },
  { step: 'E', alter: 0 },
  { step: 'F', alter: 0 },
  { step: 'F', alter: 1 },
  { step: 'G', alter: 0 },
  { step: 'G', alter: 1 },
  { step: 'A', alter: 0 },
  { step: 'B', alter: -1 },
  { step: 'B', alter: 0 },
];

export function keyAlterForStep(step: string, fifths: number): number {
  if (fifths > 0 && SHARP_ORDER.slice(0, Math.min(7, fifths)).includes(step as 'F')) {
    return 1;
  }
  if (fifths < 0 && FLAT_ORDER.slice(0, Math.min(7, Math.abs(fifths))).includes(step as 'B')) {
    return -1;
  }
  return 0;
}

function alterToAccidental(alter: number): { kind: AccidentalKind; glyph: string } {
  if (alter === 1) return { kind: 'sharp', glyph: '♯' };
  if (alter === -1) return { kind: 'flat', glyph: '♭' };
  if (alter === 0) return { kind: 'natural', glyph: '♮' };
  if (alter === 2) return { kind: 'double-sharp', glyph: '𝄪' };
  if (alter === -2) return { kind: 'flat-flat', glyph: '♭♭' };
  return { kind: null, glyph: '' };
}

function midiForSpelling(step: string, alter: number, octave: number): number {
  return (octave + 1) * 12 + (STEP_TO_SEMITONE[step] ?? 0) + alter;
}

/**
 * Computes how a pressed MIDI note should sit on the staff (line/space + modifier)
 * given the active key signature, earlier accidentals in the same measure, and current target notes.
 */
export function spellMidiForScoreContext(
  midi: number,
  score: ParsedScore,
  eventIndex: number
): SpelledPlayedPitch {
  const curEv = score.events[eventIndex] ?? score.events[0];
  const measureIdx = curEv?.measureIndex ?? 0;
  const measureMeta = score.measures[measureIdx] ?? score.measures[0];
  const fifths = measureMeta?.fifths ?? 0;

  // Build active measure accidental state from prior events in the same measure
  const priorAlters = new Map<string, number>();
  for (const ev of score.events) {
    if (ev.measureIndex !== measureIdx) continue;
    if (ev.index >= eventIndex) break;
    for (const n of ev.notes) {
      priorAlters.set(`${n.step}${n.octave}`, n.alter);
    }
  }

  const getPriorAlter = (step: string, octave: number): number => {
    const key = `${step}${octave}`;
    if (priorAlters.has(key)) return priorAlters.get(key)!;
    return keyAlterForStep(step, fifths);
  };

  // Current event's printed target alters (handles inline # / b / natural on the current beat)
  const targetNotes = curEv?.notes ?? [];
  const curTargetAlters = new Map<string, number>();
  for (const tn of targetNotes) {
    curTargetAlters.set(`${tn.step}${tn.octave}`, tn.alter);
  }
  const getEffectiveStaffAlter = (step: string, octave: number): number => {
    const key = `${step}${octave}`;
    if (curTargetAlters.has(key)) return curTargetAlters.get(key)!;
    return getPriorAlter(step, octave);
  };

  // 1. Exact target pitch match -> use printed score spelling
  const exactTarget = targetNotes.find((tn) => tn.midi === midi);
  if (exactTarget) {
    const step = exactTarget.step as 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
    const prior = getPriorAlter(step, exactTarget.octave);
    const needsMod = exactTarget.hasInlineAccidental || exactTarget.alter !== prior;
    const mod = needsMod
      ? alterToAccidental(exactTarget.alter)
      : { kind: null as AccidentalKind, glyph: '' };
    return {
      midi,
      step,
      alter: exactTarget.alter,
      octave: exactTarget.octave,
      diatonicStep: exactTarget.octave * 7 + (STEP_TO_IDX[step] ?? 0),
      accidentalToDisplay: mod.kind,
      accidentalGlyph: mod.glyph,
      label: `${step}${alterToAccidentalForName(exactTarget.alter)}${exactTarget.octave}`,
      isExactTarget: true,
    };
  }

  // 2. Check if any diatonic step in this key/measure naturally resolves to `midi`
  const approxOct = Math.floor(midi / 12) - 1;
  for (let oct = approxOct - 1; oct <= approxOct + 1; oct++) {
    for (const step of STEPS) {
      const activeAlter = getPriorAlter(step, oct);
      if (midiForSpelling(step, activeAlter, oct) === midi) {
        const effAlter = getEffectiveStaffAlter(step, oct);
        const mod =
          activeAlter !== effAlter
            ? alterToAccidental(activeAlter)
            : { kind: null as AccidentalKind, glyph: '' };
        return {
          midi,
          step,
          alter: activeAlter,
          octave: oct,
          diatonicStep: oct * 7 + STEP_TO_IDX[step],
          accidentalToDisplay: mod.kind,
          accidentalGlyph: mod.glyph,
          label: `${step}${mod.glyph || alterToAccidentalForName(activeAlter)}${oct}`,
          isExactTarget: false,
        };
      }
    }
  }

  // 3. Check if `midi` is a white-key natural whose step is currently sharped/flatted in the key/measure
  const pc = ((midi % 12) + 12) % 12;
  const naturalStep = PC_TO_NATURAL[pc];
  if (naturalStep) {
    const oct = approxOct;
    const effAlter = getEffectiveStaffAlter(naturalStep, oct);
    const mod =
      effAlter !== 0
        ? alterToAccidental(0)
        : { kind: null as AccidentalKind, glyph: '' };
    return {
      midi,
      step: naturalStep,
      alter: 0,
      octave: oct,
      diatonicStep: oct * 7 + STEP_TO_IDX[naturalStep],
      accidentalToDisplay: mod.kind,
      accidentalGlyph: mod.glyph,
      label: `${naturalStep}${mod.glyph}${oct}`,
      isExactTarget: false,
    };
  }

  // 4. Out-of-key accidental: check nearby target note within +-1 semitone for most intuitive spelling
  let chosenStep: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
  let chosenAlter: number;
  let chosenOctave = approxOct;

  const nearTarget = targetNotes.find((tn) => Math.abs(tn.midi - midi) === 1);
  if (nearTarget && nearTarget.alter === 0) {
    const step = nearTarget.step as 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
    chosenStep = step;
    chosenOctave = nearTarget.octave;
    chosenAlter = midi - nearTarget.midi;
  } else {
    const table =
      fifths < 0 ? CHROMATIC_FLAT : fifths > 0 ? CHROMATIC_SHARP : CHROMATIC_NEUTRAL;
    const picked = table[pc];
    chosenStep = picked.step;
    chosenAlter = picked.alter;
  }

  const effAlter = getEffectiveStaffAlter(chosenStep, chosenOctave);
  const mod =
    chosenAlter !== effAlter
      ? alterToAccidental(chosenAlter)
      : { kind: null as AccidentalKind, glyph: '' };

  return {
    midi,
    step: chosenStep,
    alter: chosenAlter,
    octave: chosenOctave,
    diatonicStep: chosenOctave * 7 + STEP_TO_IDX[chosenStep],
    accidentalToDisplay: mod.kind,
    accidentalGlyph: mod.glyph,
    label: `${chosenStep}${alterToAccidentalForName(chosenAlter)}${chosenOctave}`,
    isExactTarget: false,
  };
}

function alterToAccidentalForName(alter: number): string {
  if (alter === 1) return '♯';
  if (alter === -1) return '♭';
  if (alter === 2) return '𝄪';
  if (alter === -2) return '♭♭';
  return '';
}
