import {
  CoreSkillId,
  KeyPoolMode,
  QuotesConfig,
  StaffMode,
  TempoRunSummary,
  TestModeKind,
  WordsConfig,
  WordsPattern,
  WordsRange,
} from './types';

export type { CoreSkillId };

export interface CoreSkillDefinition {
  id: CoreSkillId;
  shortLabel: string;
  label: string;
  description: string;
}

export const CORE_SKILLS: readonly CoreSkillDefinition[] = [
  {
    id: 'treble-clef',
    shortLabel: 'Treble',
    label: 'Treble Clef Reading (C4–C6)',
    description:
      'Right-hand sight-reading from 5-key home row up through upper ledger lines.',
  },
  {
    id: 'bass-clef',
    shortLabel: 'Bass',
    label: 'Bass Clef Reading (C2–C4)',
    description:
      'Left-hand sight-reading from C3–G3 home row down into lower ledger lines.',
  },
  {
    id: 'rhythm-pulse',
    shortLabel: 'Flow',
    label: 'Metronome & Timing Lock-In',
    description:
      'Playing cleanly inside the strict ±35ms/±150ms beat pocket from 60 to 126 BPM.',
  },
  {
    id: 'subdivisions',
    shortLabel: 'Rhythm',
    label: 'Rhythmic Subdivisions',
    description:
      'Reading mixed half, quarter, eighth-note, and dotted rhythms smoothly on sight.',
  },
  {
    id: 'key-signatures',
    shortLabel: 'Keys',
    label: 'Key Signatures (Easy → 12 Keys)',
    description:
      'Recognizing sharps & flats automatically across all 12 major/minor key signatures.',
  },
  {
    id: 'accidentals',
    shortLabel: '#♭ Acc',
    label: 'Inline Accidentals (# ♭ ♮)',
    description:
      'Spotting and executing mid-measure chromatic alters accurately on the fly.',
  },
  {
    id: 'harmonic-shapes',
    shortLabel: 'Chords',
    label: 'Intervals, Triads & 7ths',
    description:
      'Instant visual recognition of stacked 2-note intervals, triads, inversions, and 7ths.',
  },
  {
    id: 'arpeggios-leaps',
    shortLabel: 'Leaps',
    label: 'Arpeggios & Wide Register Shifts',
    description:
      'Navigating broken chords and multi-octave jumps cleanly across the 4-octave board.',
  },
  {
    id: 'two-hand-sync',
    shortLabel: '2-Hand',
    label: 'Two-Hand Grand Staff Sync',
    description:
      'Coordinating independent bass & treble staves together in real time.',
  },
  {
    id: 'cold-repertoire',
    shortLabel: 'Quotes',
    label: 'Real Repertoire & Transposition',
    description:
      'Cold-reading real classical excerpts in original keys and transposed into any key.',
  },
] as const;

export interface CoreSkillProgress {
  id: CoreSkillId;
  shortLabel: string;
  label: string;
  description: string;
  clearedStages: number;
  totalStages: number;
  curriculumPct: number;
  runs: number;
  bestBpm: number;
  bestNpm: number;
  avgAccuracy: number;
  masteryPct: number;
}

export interface RoadmapStage {
  id: string;
  phaseIndex: number; // 1..24
  phaseTitle: string;
  levelNumber: number; // 1..3 within phase
  code: string; // e.g. '1.1', '24.3'
  order: number; // 1..72 global
  title: string;
  subtitle: string;
  goalSummary: string;
  skills: CoreSkillId[];
  modeKind: TestModeKind;
  wordsConfig: WordsConfig;
  quotesConfig: QuotesConfig;
  /** 0 = Wait Mode; > 0 = exact Tempo Mode BPM set & enforced by Training Mode */
  targetBpm: number;
  recommendedHints: boolean;
  /** Strict pass criteria (every criterion must pass for a run to count) */
  requireTempo: boolean;
  minBpm: number;
  requireNoHints: boolean;
  goalRuns: number;
  minAccuracy: number;
  minNpm: number;
  minTotalNotes: number;
  minDistinctKeys?: number;
  minDistinctPieces?: number;
  silverNpm: number;
  goldNpm: number;
  allowedPatterns: Array<WordsPattern | 'quote'>;
  allowedStaffs: StaffMode[];
  allowedRanges: WordsRange[];
}

export interface StageProgress {
  stage: RoadmapStage;
  qualifyingRuns: number;
  attempts: number;
  distinctKeys: number;
  distinctPieces: number;
  bestBpm: number;
  bestNpm: number;
  bestAccuracy: number;
  stars: 0 | 1 | 2 | 3;
  completed: boolean;
  unlocked: boolean;
  progressPct: number;
}

export interface PhaseProgress {
  phaseIndex: number;
  phaseTitle: string;
  levels: StageProgress[];
  completedLevels: number;
  totalLevels: number;
  completed: boolean;
  unlocked: boolean;
  progressPct: number;
}

export interface SkillMetric {
  key: string;
  label: string;
  runs: number;
  bestBpm: number;
  bestNpm: number;
  avgAccuracy: number;
  masteryPct: number;
}

export interface RoadmapEvaluation {
  phases: PhaseProgress[];
  stages: StageProgress[];
  nextStage: RoadmapStage;
  completedCount: number;
  totalStars: number;
  maxStars: number;
  overallPct: number;
  totalXp: number;
  level: number;
  rankTitle: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  levelPct: number;
  skillBreakdown: {
    patterns: SkillMetric[];
    hands: SkillMetric[];
    ranges: SkillMetric[];
  };
  coreSkills: CoreSkillProgress[];
}

const DEFAULT_QUOTES_BASE: QuotesConfig = {
  pieceId: 'random',
  sliceMeasures: 4,
  randomSlice: true,
  randomKey: false,
  randomKeyPool: 'all12',
  fixedKeyFifths: null,
};

interface StageInput {
  id: string;
  phaseIndex: number;
  phaseTitle: string;
  levelNumber: number;
  title: string;
  subtitle: string;
  goalSummary: string;
  skills: CoreSkillId[];
  modeKind?: TestModeKind;
  pattern?: WordsPattern;
  staff: StaffMode;
  range: WordsRange;
  keyPool?: KeyPoolMode;
  accidentals?: boolean;
  inversions?: boolean;
  rhythms?: boolean;
  measures?: 4 | 6 | 8 | 12;
  quotesConfig?: QuotesConfig;
  targetBpm: number;
  goalRuns: number;
  minAccuracy: number;
  minNpm: number;
  minTotalNotes: number;
  minDistinctKeys?: number;
  minDistinctPieces?: number;
  silverNpm: number;
  goldNpm: number;
  allowedPatterns: Array<WordsPattern | 'quote'>;
  allowedStaffs: StaffMode[];
  allowedRanges: WordsRange[];
}

let stageOrderCounter = 0;

function makeStage(cfg: StageInput): RoadmapStage {
  stageOrderCounter += 1;
  const isQuotes = cfg.modeKind === 'quotes';
  const wordsMeasures: 4 | 8 | 12 =
    cfg.measures === 6 ? 4 : cfg.measures ?? 8;
  return {
    id: cfg.id,
    phaseIndex: cfg.phaseIndex,
    phaseTitle: cfg.phaseTitle,
    levelNumber: cfg.levelNumber,
    code: `${cfg.phaseIndex}.${cfg.levelNumber}`,
    order: stageOrderCounter,
    title: cfg.title,
    subtitle: cfg.subtitle,
    goalSummary: cfg.goalSummary,
    skills: cfg.skills,
    modeKind: cfg.modeKind ?? 'words',
    wordsConfig: {
      pattern: cfg.pattern ?? (isQuotes ? 'mixed' : 'notes'),
      staff: cfg.staff,
      keyPool: cfg.keyPool ?? 'locked',
      lockedKeyFifths: 0,
      lockedMode: 'major',
      range: cfg.range,
      accidentals: cfg.accidentals ?? false,
      inversions: cfg.inversions ?? false,
      rhythms: cfg.rhythms ?? false,
      measures: wordsMeasures,
    },
    quotesConfig: cfg.quotesConfig ?? DEFAULT_QUOTES_BASE,
    targetBpm: cfg.targetBpm,
    recommendedHints: false,
    requireTempo: cfg.targetBpm > 0,
    minBpm: cfg.targetBpm,
    requireNoHints: true,
    goalRuns: cfg.goalRuns,
    minAccuracy: cfg.minAccuracy,
    minNpm: cfg.minNpm,
    minTotalNotes: cfg.minTotalNotes,
    minDistinctKeys: cfg.minDistinctKeys,
    minDistinctPieces: cfg.minDistinctPieces,
    silverNpm: cfg.silverNpm,
    goldNpm: cfg.goldNpm,
    allowedPatterns: cfg.allowedPatterns,
    allowedStaffs: cfg.allowedStaffs,
    allowedRanges: cfg.allowedRanges,
  };
}

export const ROADMAP_STAGES: RoadmapStage[] = [
  // ========== ACT I · SINGLE-HAND HOME ROW & 1-OCTAVE FOUNDATIONS (PHASES 1–6) ==========
  makeStage({
    id: 'p1-l1-rh-homerow',
    phaseIndex: 1,
    phaseTitle: 'Phase 1 · Home Row Foundations (5-Key, C Major)',
    levelNumber: 1,
    title: 'Right Hand Home Row',
    subtitle: 'treble · 5-key (C4–G4) · C Major · quarter notes · 8b · Note Mode',
    goalSummary: '10 runs · ≥94% acc · ≥38 NPM (hints OFF)',
    skills: ['treble-clef'],
    staff: 'treble',
    range: '5key',
    targetBpm: 0,
    goalRuns: 10,
    minAccuracy: 0.94,
    minNpm: 38,
    minTotalNotes: 24,
    silverNpm: 55,
    goldNpm: 72,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['5key', '1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p1-l2-lh-homerow',
    phaseIndex: 1,
    phaseTitle: 'Phase 1 · Home Row Foundations (5-Key, C Major)',
    levelNumber: 2,
    title: 'Left Hand Bass Home Row',
    subtitle: 'bass · 5-key (C3–G3) · C Major · quarter notes · 8b · Note Mode',
    goalSummary: '10 runs · ≥94% acc · ≥36 NPM on Bass Clef',
    skills: ['bass-clef'],
    staff: 'bass',
    range: '5key',
    targetBpm: 0,
    goalRuns: 10,
    minAccuracy: 0.94,
    minNpm: 36,
    minTotalNotes: 24,
    silverNpm: 52,
    goldNpm: 68,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['5key', '1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p1-l3-homerow-tempo',
    phaseIndex: 1,
    phaseTitle: 'Phase 1 · Home Row Foundations (5-Key, C Major)',
    levelNumber: 3,
    title: 'Right Hand Metronome Lock-In',
    subtitle: 'treble · 5-key (C4–G4) · C Major · quarter notes · 8b · 60 BPM',
    goalSummary: '12 runs at 60 BPM · ≥92% score',
    skills: ['treble-clef', 'rhythm-pulse'],
    staff: 'treble',
    range: '5key',
    targetBpm: 60,
    goalRuns: 12,
    minAccuracy: 0.92,
    minNpm: 45,
    minTotalNotes: 20,
    silverNpm: 70,
    goldNpm: 90,
    allowedPatterns: ['notes', 'mixed'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['5key', '1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p2-l1-lh-homerow-tempo',
    phaseIndex: 2,
    phaseTitle: 'Phase 2 · Home Row Timing & Subdivisions (5-Key)',
    levelNumber: 1,
    title: 'Left Hand Metronome Lock-In',
    subtitle: 'bass · 5-key (C3–G3) · C Major · quarter notes · 8b · 60 BPM',
    goalSummary: '12 runs at 60 BPM · ≥92% score on Bass Clef',
    skills: ['bass-clef', 'rhythm-pulse'],
    staff: 'bass',
    range: '5key',
    targetBpm: 60,
    goalRuns: 12,
    minAccuracy: 0.92,
    minNpm: 45,
    minTotalNotes: 20,
    silverNpm: 68,
    goldNpm: 88,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['5key', '1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p2-l2-cadence-subdiv',
    phaseIndex: 2,
    phaseTitle: 'Phase 2 · Home Row Timing & Subdivisions (5-Key)',
    levelNumber: 2,
    title: 'Subdivision & Rests Cadence',
    subtitle: 'cadence · 8th notes, dotted values, rests & holds · 8b · 60 BPM',
    goalSummary: '6 Cadence runs at 60 BPM · ≥90% beat timing & hold fidelity',
    skills: ['rhythm-pulse', 'subdivisions'],
    pattern: 'cadence',
    staff: 'treble',
    range: '5key',
    rhythms: true,
    targetBpm: 60,
    goalRuns: 6,
    minAccuracy: 0.9,
    minNpm: 36,
    minTotalNotes: 18,
    silverNpm: 55,
    goldNpm: 75,
    allowedPatterns: ['cadence'],
    allowedStaffs: ['treble', 'bass', 'grand'],
    allowedRanges: ['5key', '1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p2-l2-rh-5key-rhythm',
    phaseIndex: 2,
    phaseTitle: 'Phase 2 · Home Row Timing & Subdivisions (5-Key)',
    levelNumber: 3,
    title: 'Right Hand 5-Key Rhythms',
    subtitle: 'treble · 5-key (C4–G4) · C Major · notes + rhythm · 8b · 60 BPM',
    goalSummary: '14 runs at 60 BPM · ≥92% score with 8th/dotted rhythms',
    skills: ['treble-clef', 'rhythm-pulse', 'subdivisions'],
    staff: 'treble',
    range: '5key',
    rhythms: true,
    targetBpm: 60,
    goalRuns: 14,
    minAccuracy: 0.92,
    minNpm: 50,
    minTotalNotes: 24,
    silverNpm: 74,
    goldNpm: 95,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['5key', '1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p2-l3-lh-5key-rhythm',
    phaseIndex: 2,
    phaseTitle: 'Phase 2 · Home Row Timing & Subdivisions (5-Key)',
    levelNumber: 4,
    title: 'Left Hand 5-Key Rhythms',
    subtitle: 'bass · 5-key (C3–G3) · C Major · notes + rhythm · 8b · 60 BPM',
    goalSummary: '14 runs at 60 BPM · ≥92% score on Bass rhythms',
    skills: ['bass-clef', 'rhythm-pulse', 'subdivisions'],
    staff: 'bass',
    range: '5key',
    rhythms: true,
    targetBpm: 60,
    goalRuns: 14,
    minAccuracy: 0.92,
    minNpm: 50,
    minTotalNotes: 24,
    silverNpm: 72,
    goldNpm: 92,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['5key', '1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p3-l1-rh-1oct-wait',
    phaseIndex: 3,
    phaseTitle: 'Phase 3 · One-Octave Expansion (C Major)',
    levelNumber: 1,
    title: 'Right Hand 1-Octave Explorer',
    subtitle: 'treble · 1-oct (C4–C5) · C Major · quarter notes · 8b · Note Mode',
    goalSummary: '10 runs · ≥94% acc across full C4–C5 octave',
    skills: ['treble-clef'],
    staff: 'treble',
    range: '1oct',
    targetBpm: 0,
    goalRuns: 10,
    minAccuracy: 0.94,
    minNpm: 46,
    minTotalNotes: 24,
    silverNpm: 66,
    goldNpm: 86,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p3-l2-rh-1oct-tempo',
    phaseIndex: 3,
    phaseTitle: 'Phase 3 · One-Octave Expansion (C Major)',
    levelNumber: 2,
    title: 'Right Hand 1-Octave Pulse',
    subtitle: 'treble · 1-oct (C4–C5) · C Major · quarter notes · 8b · 64 BPM',
    goalSummary: '14 runs at 64 BPM · ≥92% score across C4–C5',
    skills: ['treble-clef', 'rhythm-pulse'],
    staff: 'treble',
    range: '1oct',
    targetBpm: 64,
    goalRuns: 14,
    minAccuracy: 0.92,
    minNpm: 52,
    minTotalNotes: 24,
    silverNpm: 76,
    goldNpm: 96,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p3-l3-lh-1oct-tempo',
    phaseIndex: 3,
    phaseTitle: 'Phase 3 · One-Octave Expansion (C Major)',
    levelNumber: 3,
    title: 'Bass Clef 1-Octave Pulse',
    subtitle: 'bass · 1-oct (C3–C4) · C Major · quarter notes · 8b · 62 BPM',
    goalSummary: '14 runs at 62 BPM · ≥92% score across C3–C4',
    skills: ['bass-clef', 'rhythm-pulse'],
    staff: 'bass',
    range: '1oct',
    targetBpm: 62,
    goalRuns: 14,
    minAccuracy: 0.92,
    minNpm: 48,
    minTotalNotes: 24,
    silverNpm: 72,
    goldNpm: 92,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p4-l1-cadence-holds',
    phaseIndex: 4,
    phaseTitle: 'Phase 4 · One-Octave Rhythms & First Classics (C Major)',
    levelNumber: 1,
    title: 'Hold & Syncopation Cadence',
    subtitle: 'cadence · sustained holds, 8ths & rests · 8b · 66 BPM',
    goalSummary: '6 Cadence runs at 66 BPM · ≥90% rhythm & full note holds',
    skills: ['rhythm-pulse', 'subdivisions'],
    pattern: 'cadence',
    staff: 'treble',
    range: '1oct',
    rhythms: true,
    targetBpm: 66,
    goalRuns: 6,
    minAccuracy: 0.9,
    minNpm: 42,
    minTotalNotes: 20,
    silverNpm: 62,
    goldNpm: 82,
    allowedPatterns: ['cadence'],
    allowedStaffs: ['treble', 'bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p4-l1-rh-1oct-rhythm',
    phaseIndex: 4,
    phaseTitle: 'Phase 4 · One-Octave Rhythms & First Classics (C Major)',
    levelNumber: 2,
    title: 'Treble 1-Octave Rhythms',
    subtitle: 'treble · 1-oct (C4–C5) · C Major · notes + rhythm · 8b · 66 BPM',
    goalSummary: '14 runs at 66 BPM · ≥92% score',
    skills: ['treble-clef', 'rhythm-pulse', 'subdivisions'],
    staff: 'treble',
    range: '1oct',
    rhythms: true,
    targetBpm: 66,
    goalRuns: 14,
    minAccuracy: 0.92,
    minNpm: 56,
    minTotalNotes: 24,
    silverNpm: 80,
    goldNpm: 102,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p4-l2-lh-1oct-rhythm',
    phaseIndex: 4,
    phaseTitle: 'Phase 4 · One-Octave Rhythms & First Classics (C Major)',
    levelNumber: 3,
    title: 'Bass 1-Octave Rhythms',
    subtitle: 'bass · 1-oct (C3–C4) · C Major · notes + rhythm · 8b · 64 BPM',
    goalSummary: '14 Bass runs at 64 BPM · ≥92% score',
    skills: ['bass-clef', 'rhythm-pulse', 'subdivisions'],
    staff: 'bass',
    range: '1oct',
    rhythms: true,
    targetBpm: 64,
    goalRuns: 14,
    minAccuracy: 0.92,
    minNpm: 52,
    minTotalNotes: 24,
    silverNpm: 76,
    goldNpm: 96,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p4-l3-quotes-1oct-cmaj',
    phaseIndex: 4,
    phaseTitle: 'Phase 4 · One-Octave Rhythms & First Classics (C Major)',
    levelNumber: 4,
    title: 'First Real Pieces (C Major)',
    subtitle: 'quotes · treble · 1-oct · fixed C Major · 4b · 62 BPM',
    goalSummary: '14 Quotes runs across ≥5 pieces in C Major at 62 BPM · ≥90%',
    skills: ['treble-clef', 'rhythm-pulse', 'subdivisions', 'cold-repertoire'],
    modeKind: 'quotes',
    staff: 'treble',
    range: '1oct',
    keyPool: 'locked',
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 4,
      randomSlice: true,
      randomKey: false,
      randomKeyPool: 'easy',
      fixedKeyFifths: 0,
    },
    targetBpm: 62,
    goalRuns: 14,
    minAccuracy: 0.9,
    minNpm: 48,
    minTotalNotes: 12,
    minDistinctPieces: 5,
    silverNpm: 72,
    goldNpm: 92,
    allowedPatterns: ['quote'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p5-l1-easy-keys-wait',
    phaseIndex: 5,
    phaseTitle: 'Phase 5 · Easy Key Signatures (G, D, F, Bb · 1-Oct)',
    levelNumber: 1,
    title: 'Easy Key Signatures Explorer',
    subtitle: 'treble · 1-oct · easy keys (G, D, F, Bb) · 8b · Note Mode',
    goalSummary: '8 Wait runs across ≥3 easy keys · ≥94% acc',
    skills: ['treble-clef', 'key-signatures'],
    staff: 'treble',
    range: '1oct',
    keyPool: 'easy',
    targetBpm: 0,
    goalRuns: 8,
    minAccuracy: 0.94,
    minNpm: 42,
    minTotalNotes: 24,
    minDistinctKeys: 3,
    silverNpm: 62,
    goldNpm: 82,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p5-l1-rh-1oct-easy',
    phaseIndex: 5,
    phaseTitle: 'Phase 5 · Easy Key Signatures (G, D, F, Bb · 1-Oct)',
    levelNumber: 2,
    title: 'Treble Easy Keys (Quarter Notes)',
    subtitle: 'treble · 1-oct · easy keys · quarter notes · 8b · 64 BPM',
    goalSummary: '15 runs across ≥4 keys at 64 BPM · ≥92%',
    skills: ['treble-clef', 'key-signatures', 'rhythm-pulse'],
    staff: 'treble',
    range: '1oct',
    keyPool: 'easy',
    targetBpm: 64,
    goalRuns: 15,
    minAccuracy: 0.92,
    minNpm: 52,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 76,
    goldNpm: 96,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p5-l2-lh-1oct-easy',
    phaseIndex: 5,
    phaseTitle: 'Phase 5 · Easy Key Signatures (G, D, F, Bb · 1-Oct)',
    levelNumber: 3,
    title: 'Bass Easy Keys (Quarter Notes)',
    subtitle: 'bass · 1-oct · easy keys · quarter notes · 8b · 64 BPM',
    goalSummary: '15 Bass runs across ≥4 keys at 64 BPM · ≥92%',
    skills: ['bass-clef', 'key-signatures', 'rhythm-pulse'],
    staff: 'bass',
    range: '1oct',
    keyPool: 'easy',
    targetBpm: 64,
    goalRuns: 15,
    minAccuracy: 0.92,
    minNpm: 52,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 74,
    goldNpm: 94,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p5-l3-rh-easy-rhythm',
    phaseIndex: 5,
    phaseTitle: 'Phase 5 · Easy Key Signatures (G, D, F, Bb · 1-Oct)',
    levelNumber: 4,
    title: 'Treble Easy Keys + Rhythm',
    subtitle: 'treble · 1-oct · easy keys · notes + rhythm · 8b · 70 BPM',
    goalSummary: '16 runs across ≥4 keys at 70 BPM · ≥92%',
    skills: ['treble-clef', 'key-signatures', 'subdivisions', 'rhythm-pulse'],
    staff: 'treble',
    range: '1oct',
    keyPool: 'easy',
    rhythms: true,
    targetBpm: 70,
    goalRuns: 16,
    minAccuracy: 0.92,
    minNpm: 60,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 84,
    goldNpm: 106,
    allowedPatterns: ['notes', 'mixed'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p6-l1-lh-easy-rhythm',
    phaseIndex: 6,
    phaseTitle: 'Phase 6 · Bass Parity & Early Classical Repertoire',
    levelNumber: 1,
    title: 'Bass Easy Keys + Rhythm',
    subtitle: 'bass · 1-oct · easy keys · notes + rhythm · 8b · 68 BPM',
    goalSummary: '16 Bass runs across ≥4 keys at 68 BPM · ≥92%',
    skills: ['bass-clef', 'key-signatures', 'subdivisions', 'rhythm-pulse'],
    staff: 'bass',
    range: '1oct',
    keyPool: 'easy',
    rhythms: true,
    targetBpm: 68,
    goalRuns: 16,
    minAccuracy: 0.92,
    minNpm: 56,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 80,
    goldNpm: 100,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p6-l2-quotes-rh-orig',
    phaseIndex: 6,
    phaseTitle: 'Phase 6 · Bass Parity & Early Classical Repertoire',
    levelNumber: 2,
    title: 'Early Classics · Right Hand',
    subtitle: 'quotes · treble · 1-oct · original keys · 4b · 68 BPM',
    goalSummary: '16 Quotes runs across ≥5 pieces at 68 BPM · ≥90%',
    skills: [
      'treble-clef',
      'key-signatures',
      'subdivisions',
      'rhythm-pulse',
      'cold-repertoire',
    ],
    modeKind: 'quotes',
    staff: 'treble',
    range: '1oct',
    keyPool: 'easy',
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 4,
      randomSlice: true,
      randomKey: false,
      randomKeyPool: 'easy',
      fixedKeyFifths: null,
    },
    targetBpm: 68,
    goalRuns: 16,
    minAccuracy: 0.9,
    minNpm: 54,
    minTotalNotes: 12,
    minDistinctPieces: 5,
    silverNpm: 78,
    goldNpm: 98,
    allowedPatterns: ['quote'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p6-l3-quotes-lh-orig',
    phaseIndex: 6,
    phaseTitle: 'Phase 6 · Bass Parity & Early Classical Repertoire',
    levelNumber: 3,
    title: 'Early Classics · Left Hand',
    subtitle: 'quotes · bass · 1-oct · original keys · 4b · 66 BPM',
    goalSummary: '16 Bass Quotes across ≥5 pieces at 66 BPM · ≥90%',
    skills: [
      'bass-clef',
      'key-signatures',
      'subdivisions',
      'rhythm-pulse',
      'cold-repertoire',
    ],
    modeKind: 'quotes',
    staff: 'bass',
    range: '1oct',
    keyPool: 'easy',
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 4,
      randomSlice: true,
      randomKey: false,
      randomKeyPool: 'easy',
      fixedKeyFifths: null,
    },
    targetBpm: 66,
    goalRuns: 16,
    minAccuracy: 0.9,
    minNpm: 48,
    minTotalNotes: 8,
    minDistinctPieces: 5,
    silverNpm: 72,
    goldNpm: 92,
    allowedPatterns: ['quote'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  // ========== ACT II · INTERVALS, #♭ ACCIDENTALS, 12 KEYS & CHORDS (PHASES 7–12) ==========
  makeStage({
    id: 'p7-l1-intervals-wait',
    phaseIndex: 7,
    phaseTitle: 'Phase 7 · Harmonic Intervals (2-Note Reading, 1-Oct)',
    levelNumber: 1,
    title: 'Harmonic Intervals Decoder',
    subtitle: 'treble · 1-oct · C Major · 2-note intervals · 8b · Note Mode',
    goalSummary: '8 Wait runs · ≥94% acc on stacked 2-note intervals',
    skills: ['treble-clef', 'harmonic-shapes'],
    pattern: 'intervals',
    staff: 'treble',
    range: '1oct',
    targetBpm: 0,
    goalRuns: 8,
    minAccuracy: 0.94,
    minNpm: 46,
    minTotalNotes: 24,
    silverNpm: 70,
    goldNpm: 92,
    allowedPatterns: ['intervals'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p7-l1-rh-intervals-cmaj',
    phaseIndex: 7,
    phaseTitle: 'Phase 7 · Harmonic Intervals (2-Note Reading, 1-Oct)',
    levelNumber: 2,
    title: 'Right Hand Intervals (C Major)',
    subtitle: 'treble · 1-oct · C Major · intervals · 8b · 60 BPM',
    goalSummary: '14 runs at 60 BPM · ≥92% on 2-note shapes',
    skills: ['treble-clef', 'harmonic-shapes', 'rhythm-pulse'],
    pattern: 'intervals',
    staff: 'treble',
    range: '1oct',
    targetBpm: 60,
    goalRuns: 14,
    minAccuracy: 0.92,
    minNpm: 62,
    minTotalNotes: 24,
    silverNpm: 88,
    goldNpm: 112,
    allowedPatterns: ['intervals'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p7-l2-lh-intervals-cmaj',
    phaseIndex: 7,
    phaseTitle: 'Phase 7 · Harmonic Intervals (2-Note Reading, 1-Oct)',
    levelNumber: 3,
    title: 'Left Hand Intervals (C Major)',
    subtitle: 'bass · 1-oct · C Major · intervals · 8b · 60 BPM',
    goalSummary: '14 Bass runs at 60 BPM · ≥92% on 2-note shapes',
    skills: ['bass-clef', 'harmonic-shapes', 'rhythm-pulse'],
    pattern: 'intervals',
    staff: 'bass',
    range: '1oct',
    targetBpm: 60,
    goalRuns: 14,
    minAccuracy: 0.92,
    minNpm: 62,
    minTotalNotes: 24,
    silverNpm: 86,
    goldNpm: 110,
    allowedPatterns: ['intervals'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p7-l3-rh-intervals-easy-rhythm',
    phaseIndex: 7,
    phaseTitle: 'Phase 7 · Harmonic Intervals (2-Note Reading, 1-Oct)',
    levelNumber: 4,
    title: 'Treble Intervals in Easy Keys + Rhythm',
    subtitle: 'treble · 1-oct · easy keys · intervals + rhythm · 8b · 70 BPM',
    goalSummary: '16 runs across ≥4 keys at 70 BPM · ≥92%',
    skills: [
      'treble-clef',
      'harmonic-shapes',
      'key-signatures',
      'subdivisions',
      'rhythm-pulse',
    ],
    pattern: 'intervals',
    staff: 'treble',
    range: '1oct',
    keyPool: 'easy',
    rhythms: true,
    targetBpm: 70,
    goalRuns: 16,
    minAccuracy: 0.92,
    minNpm: 74,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 102,
    goldNpm: 128,
    allowedPatterns: ['intervals'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p8-l1-lh-intervals-easy-rhythm',
    phaseIndex: 8,
    phaseTitle: 'Phase 8 · Bass Intervals & Inline #♭ Accidentals',
    levelNumber: 1,
    title: 'Bass Intervals in Easy Keys + Rhythm',
    subtitle: 'bass · 1-oct · easy keys · intervals + rhythm · 8b · 68 BPM',
    goalSummary: '16 Bass runs across ≥4 keys at 68 BPM · ≥92%',
    skills: [
      'bass-clef',
      'harmonic-shapes',
      'key-signatures',
      'subdivisions',
      'rhythm-pulse',
    ],
    pattern: 'intervals',
    staff: 'bass',
    range: '1oct',
    keyPool: 'easy',
    rhythms: true,
    targetBpm: 68,
    goalRuns: 16,
    minAccuracy: 0.92,
    minNpm: 70,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 98,
    goldNpm: 124,
    allowedPatterns: ['intervals'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p8-l2-rh-acc-easy',
    phaseIndex: 8,
    phaseTitle: 'Phase 8 · Bass Intervals & Inline #♭ Accidentals',
    levelNumber: 2,
    title: 'Treble Inline #♭ Accidentals (Easy Keys)',
    subtitle: 'treble · 1-oct · easy keys · notes + #♭ + rhythm · 8b · 68 BPM',
    goalSummary: '16 runs across ≥4 keys with chromatic accidentals at 68 BPM · ≥92%',
    skills: [
      'treble-clef',
      'accidentals',
      'key-signatures',
      'subdivisions',
      'rhythm-pulse',
    ],
    staff: 'treble',
    range: '1oct',
    keyPool: 'easy',
    accidentals: true,
    rhythms: true,
    targetBpm: 68,
    goalRuns: 16,
    minAccuracy: 0.92,
    minNpm: 60,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 84,
    goldNpm: 106,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p8-l3-lh-acc-easy',
    phaseIndex: 8,
    phaseTitle: 'Phase 8 · Bass Intervals & Inline #♭ Accidentals',
    levelNumber: 3,
    title: 'Bass Inline #♭ Accidentals (Easy Keys)',
    subtitle: 'bass · 1-oct · easy keys · notes + #♭ + rhythm · 8b · 66 BPM',
    goalSummary: '16 Bass runs across ≥4 keys with chromatic accidentals · ≥92%',
    skills: [
      'bass-clef',
      'accidentals',
      'key-signatures',
      'subdivisions',
      'rhythm-pulse',
    ],
    staff: 'bass',
    range: '1oct',
    keyPool: 'easy',
    accidentals: true,
    rhythms: true,
    targetBpm: 66,
    goalRuns: 16,
    minAccuracy: 0.92,
    minNpm: 56,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 80,
    goldNpm: 100,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p9-l1-rh-12keys-wait',
    phaseIndex: 9,
    phaseTitle: 'Phase 9 · All 12 Key Signatures (Wait → Pulse)',
    levelNumber: 1,
    title: 'All 12 Keys Explorer · Right Hand',
    subtitle: 'treble · 1-oct · 12 keys · quarter notes · 8b · Note Mode',
    goalSummary: '14 runs across ≥8 keys · ≥94% acc (black-key fluency)',
    skills: ['treble-clef', 'key-signatures'],
    staff: 'treble',
    range: '1oct',
    keyPool: 'all12',
    targetBpm: 0,
    goalRuns: 14,
    minAccuracy: 0.94,
    minNpm: 48,
    minTotalNotes: 24,
    minDistinctKeys: 8,
    silverNpm: 68,
    goldNpm: 88,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p9-l2-lh-12keys-wait',
    phaseIndex: 9,
    phaseTitle: 'Phase 9 · All 12 Key Signatures (Wait → Pulse)',
    levelNumber: 2,
    title: 'All 12 Keys Explorer · Left Hand',
    subtitle: 'bass · 1-oct · 12 keys · quarter notes · 8b · Note Mode',
    goalSummary: '14 Bass runs across ≥8 keys · ≥94% acc',
    skills: ['bass-clef', 'key-signatures'],
    staff: 'bass',
    range: '1oct',
    keyPool: 'all12',
    targetBpm: 0,
    goalRuns: 14,
    minAccuracy: 0.94,
    minNpm: 46,
    minTotalNotes: 24,
    minDistinctKeys: 8,
    silverNpm: 66,
    goldNpm: 86,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p9-l3-rh-12keys-pulse',
    phaseIndex: 9,
    phaseTitle: 'Phase 9 · All 12 Key Signatures (Wait → Pulse)',
    levelNumber: 3,
    title: 'All 12 Keys Steady Pulse (RH)',
    subtitle: 'treble · 1-oct · 12 keys · quarter notes · 8b · 66 BPM',
    goalSummary: '16 runs across ≥8 keys at 66 BPM · ≥92%',
    skills: ['treble-clef', 'key-signatures', 'rhythm-pulse'],
    staff: 'treble',
    range: '1oct',
    keyPool: 'all12',
    targetBpm: 66,
    goalRuns: 16,
    minAccuracy: 0.92,
    minNpm: 54,
    minTotalNotes: 24,
    minDistinctKeys: 8,
    silverNpm: 78,
    goldNpm: 98,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p10-l1-lh-12keys-acc',
    phaseIndex: 10,
    phaseTitle: 'Phase 10 · Full Chromatic Single-Hand Fluency & Transposition',
    levelNumber: 1,
    title: 'Bass 12 Keys + #♭ + Rhythm',
    subtitle: 'bass · 1-oct · 12 keys · notes + #♭ + rhythm · 8b · 72 BPM',
    goalSummary: '18 Bass runs across ≥8 keys at 72 BPM · ≥92%',
    skills: [
      'bass-clef',
      'key-signatures',
      'accidentals',
      'subdivisions',
      'rhythm-pulse',
    ],
    staff: 'bass',
    range: '1oct',
    keyPool: 'all12',
    accidentals: true,
    rhythms: true,
    targetBpm: 72,
    goalRuns: 18,
    minAccuracy: 0.92,
    minNpm: 60,
    minTotalNotes: 24,
    minDistinctKeys: 8,
    silverNpm: 84,
    goldNpm: 108,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p10-l2-rh-12keys-acc',
    phaseIndex: 10,
    phaseTitle: 'Phase 10 · Full Chromatic Single-Hand Fluency & Transposition',
    levelNumber: 2,
    title: 'Treble 12 Keys + #♭ + Rhythm',
    subtitle: 'treble · 1-oct · 12 keys · notes + #♭ + rhythm · 8b · 76 BPM',
    goalSummary: '18 runs across ≥8 keys at 76 BPM · ≥92%',
    skills: [
      'treble-clef',
      'key-signatures',
      'accidentals',
      'subdivisions',
      'rhythm-pulse',
    ],
    staff: 'treble',
    range: '1oct',
    keyPool: 'all12',
    accidentals: true,
    rhythms: true,
    targetBpm: 76,
    goalRuns: 18,
    minAccuracy: 0.92,
    minNpm: 64,
    minTotalNotes: 24,
    minDistinctKeys: 8,
    silverNpm: 88,
    goldNpm: 112,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p10-l3-quotes-1oct-12k',
    phaseIndex: 10,
    phaseTitle: 'Phase 10 · Full Chromatic Single-Hand Fluency & Transposition',
    levelNumber: 3,
    title: '1-Octave Transposed Classics (12 Keys)',
    subtitle: 'quotes · treble · 1-oct · rand 12 keys · 6b · 74 BPM',
    goalSummary: '18 Quotes across ≥6 pieces & ≥6 keys at 74 BPM · ≥91%',
    skills: [
      'treble-clef',
      'key-signatures',
      'accidentals',
      'subdivisions',
      'cold-repertoire',
    ],
    modeKind: 'quotes',
    staff: 'treble',
    range: '1oct',
    keyPool: 'all12',
    accidentals: true,
    rhythms: true,
    measures: 6,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 6,
      randomSlice: true,
      randomKey: true,
      randomKeyPool: 'all12',
      fixedKeyFifths: null,
    },
    targetBpm: 74,
    goalRuns: 18,
    minAccuracy: 0.91,
    minNpm: 58,
    minTotalNotes: 16,
    minDistinctKeys: 6,
    minDistinctPieces: 6,
    silverNpm: 82,
    goldNpm: 104,
    allowedPatterns: ['quote'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p11-l1-triads-wait',
    phaseIndex: 11,
    phaseTitle: 'Phase 11 · Triads & Inversions (Both Hands Solo, 1-Oct)',
    levelNumber: 1,
    title: 'Root Triad Shapes Decoder',
    subtitle: 'treble · 1-oct · easy keys · root triads · 8b · Note Mode',
    goalSummary: '8 Wait runs across ≥3 keys · ≥94% acc on 3-note chords',
    skills: ['treble-clef', 'harmonic-shapes', 'key-signatures'],
    pattern: 'triads',
    staff: 'treble',
    range: '1oct',
    keyPool: 'easy',
    inversions: false,
    targetBpm: 0,
    goalRuns: 8,
    minAccuracy: 0.94,
    minNpm: 56,
    minTotalNotes: 24,
    minDistinctKeys: 3,
    silverNpm: 84,
    goldNpm: 112,
    allowedPatterns: ['triads'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p11-l1-rh-triads-root',
    phaseIndex: 11,
    phaseTitle: 'Phase 11 · Triads & Inversions (Both Hands Solo, 1-Oct)',
    levelNumber: 2,
    title: 'Right Hand Root Triads (Easy Keys)',
    subtitle: 'treble · 1-oct · easy keys · root triads · 8b · 68 BPM',
    goalSummary: '15 runs across ≥4 keys at 68 BPM · ≥92%',
    skills: ['treble-clef', 'harmonic-shapes', 'key-signatures', 'rhythm-pulse'],
    pattern: 'triads',
    staff: 'treble',
    range: '1oct',
    keyPool: 'easy',
    inversions: false,
    targetBpm: 68,
    goalRuns: 15,
    minAccuracy: 0.92,
    minNpm: 84,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 116,
    goldNpm: 145,
    allowedPatterns: ['triads'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p11-l2-lh-triads-root',
    phaseIndex: 11,
    phaseTitle: 'Phase 11 · Triads & Inversions (Both Hands Solo, 1-Oct)',
    levelNumber: 3,
    title: 'Left Hand Root Triads (Easy Keys)',
    subtitle: 'bass · 1-oct · easy keys · root triads · 8b · 66 BPM',
    goalSummary: '15 Bass runs across ≥4 keys at 66 BPM · ≥92%',
    skills: ['bass-clef', 'harmonic-shapes', 'key-signatures', 'rhythm-pulse'],
    pattern: 'triads',
    staff: 'bass',
    range: '1oct',
    keyPool: 'easy',
    inversions: false,
    targetBpm: 66,
    goalRuns: 15,
    minAccuracy: 0.92,
    minNpm: 80,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 112,
    goldNpm: 140,
    allowedPatterns: ['triads'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p11-l3-rh-triads-inv-12k',
    phaseIndex: 11,
    phaseTitle: 'Phase 11 · Triads & Inversions (Both Hands Solo, 1-Oct)',
    levelNumber: 4,
    title: 'Treble Triads & Inversions (12 Keys)',
    subtitle: 'treble · 1-oct · 12 keys · triads + inv · 8b · 76 BPM',
    goalSummary: '18 runs across ≥6 keys at 76 BPM · ≥90%',
    skills: ['treble-clef', 'harmonic-shapes', 'key-signatures', 'rhythm-pulse'],
    pattern: 'triads',
    staff: 'treble',
    range: '1oct',
    keyPool: 'all12',
    inversions: true,
    targetBpm: 76,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 95,
    minTotalNotes: 28,
    minDistinctKeys: 6,
    silverNpm: 130,
    goldNpm: 165,
    allowedPatterns: ['triads', 'arpeggios'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  makeStage({
    id: 'p12-l1-lh-triads-inv-12k',
    phaseIndex: 12,
    phaseTitle: 'Phase 12 · 7th Chords, Bass Inversions & Spiral Solo Mix',
    levelNumber: 1,
    title: 'Bass Triads & Inversions (12 Keys)',
    subtitle: 'bass · 1-oct · 12 keys · triads + inv · 8b · 72 BPM',
    goalSummary: '18 Bass runs across ≥6 keys at 72 BPM · ≥90%',
    skills: ['bass-clef', 'harmonic-shapes', 'key-signatures', 'rhythm-pulse'],
    pattern: 'triads',
    staff: 'bass',
    range: '1oct',
    keyPool: 'all12',
    inversions: true,
    targetBpm: 72,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 90,
    minTotalNotes: 28,
    minDistinctKeys: 6,
    silverNpm: 124,
    goldNpm: 155,
    allowedPatterns: ['triads', 'arpeggios'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p12-l2-sevenths-wait',
    phaseIndex: 12,
    phaseTitle: 'Phase 12 · 7th Chords, Bass Inversions & Spiral Solo Mix',
    levelNumber: 2,
    title: '7th Chord Shapes Decoder',
    subtitle: 'treble · 1-oct · easy keys · 7th chords · 8b · Note Mode',
    goalSummary: '8 Wait runs across ≥3 keys · ≥93% acc on 4-note chords',
    skills: ['treble-clef', 'harmonic-shapes', 'key-signatures'],
    pattern: 'sevenths',
    staff: 'treble',
    range: '1oct',
    keyPool: 'easy',
    inversions: false,
    targetBpm: 0,
    goalRuns: 8,
    minAccuracy: 0.93,
    minNpm: 64,
    minTotalNotes: 24,
    minDistinctKeys: 3,
    silverNpm: 96,
    goldNpm: 128,
    allowedPatterns: ['sevenths'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p12-l2-rh-sevenths-easy',
    phaseIndex: 12,
    phaseTitle: 'Phase 12 · 7th Chords, Bass Inversions & Spiral Solo Mix',
    levelNumber: 3,
    title: '7th Chords & Inversions (Easy → 12 Keys)',
    subtitle: 'treble · 1-oct · 12 keys · 7th chords + inv · 8b · 74 BPM',
    goalSummary: '18 runs across ≥6 keys at 74 BPM · ≥90%',
    skills: ['treble-clef', 'harmonic-shapes', 'key-signatures', 'rhythm-pulse'],
    pattern: 'sevenths',
    staff: 'treble',
    range: '1oct',
    keyPool: 'all12',
    inversions: true,
    targetBpm: 74,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 105,
    minTotalNotes: 28,
    minDistinctKeys: 6,
    silverNpm: 140,
    goldNpm: 175,
    allowedPatterns: ['sevenths', 'triads'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),
  makeStage({
    id: 'p12-l3-solo-spiral-mixed',
    phaseIndex: 12,
    phaseTitle: 'Phase 12 · 7th Chords, Bass Inversions & Spiral Solo Mix',
    levelNumber: 4,
    title: 'Single-Hand Spiral Mix (12 Keys)',
    subtitle: 'treble · 1-oct · 12 keys · mixed + #♭ + inv + rhythm · 8b · 80 BPM',
    goalSummary: '18 mixed synthesis runs across ≥8 keys at 80 BPM · ≥92%',
    skills: [
      'treble-clef',
      'key-signatures',
      'accidentals',
      'harmonic-shapes',
      'subdivisions',
      'rhythm-pulse',
    ],
    pattern: 'mixed',
    staff: 'treble',
    range: '1oct',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    targetBpm: 80,
    goalRuns: 18,
    minAccuracy: 0.92,
    minNpm: 88,
    minTotalNotes: 28,
    minDistinctKeys: 8,
    silverNpm: 122,
    goldNpm: 155,
    allowedPatterns: ['mixed'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['1oct', '2oct', 'full'],
  }),

  // ========== ACT III · TWO-HAND GRAND STAFF & 2-OCTAVE FLUENCY (PHASES 13–17) ==========
  makeStage({
    id: 'p13-l1-grand-wait',
    phaseIndex: 13,
    phaseTitle: 'Phase 13 · First Two-Hand Reading (Grand Staff, C Major)',
    levelNumber: 1,
    title: 'Two-Hand Grand Staff Bridge',
    subtitle: 'grand · 2-oct (C3–C5) · C Major · quarter notes · 8b · Note Mode',
    goalSummary: '12 two-hand runs · ≥94% acc (reading both staves unpaced)',
    skills: ['two-hand-sync', 'treble-clef', 'bass-clef'],
    staff: 'grand',
    range: '2oct',
    targetBpm: 0,
    goalRuns: 12,
    minAccuracy: 0.94,
    minNpm: 48,
    minTotalNotes: 28,
    silverNpm: 70,
    goldNpm: 95,
    allowedPatterns: ['notes'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p13-l2-grand-cadence',
    phaseIndex: 13,
    phaseTitle: 'Phase 13 · First Two-Hand Reading (Grand Staff, C Major)',
    levelNumber: 2,
    title: 'Two-Hand Pulse & Hold Cadence',
    subtitle: 'grand · cadence interlocking two-hand rhythms + holds · 8b · 62 BPM',
    goalSummary: '6 Cadence runs at 62 BPM · ≥90% two-hand pulse & holds',
    skills: ['two-hand-sync', 'rhythm-pulse', 'subdivisions'],
    pattern: 'cadence',
    staff: 'grand',
    range: '2oct',
    rhythms: true,
    targetBpm: 62,
    goalRuns: 6,
    minAccuracy: 0.9,
    minNpm: 42,
    minTotalNotes: 20,
    silverNpm: 65,
    goldNpm: 88,
    allowedPatterns: ['cadence'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p13-l2-grand-c-pulse',
    phaseIndex: 13,
    phaseTitle: 'Phase 13 · First Two-Hand Reading (Grand Staff, C Major)',
    levelNumber: 3,
    title: 'Two-Hand Steady Pulse (C Major)',
    subtitle: 'grand · 2-oct · C Major · quarter notes · 8b · 60 BPM',
    goalSummary: '15 two-hand runs at 60 BPM · ≥92%',
    skills: ['two-hand-sync', 'treble-clef', 'bass-clef', 'rhythm-pulse'],
    staff: 'grand',
    range: '2oct',
    targetBpm: 60,
    goalRuns: 15,
    minAccuracy: 0.92,
    minNpm: 56,
    minTotalNotes: 28,
    silverNpm: 80,
    goldNpm: 104,
    allowedPatterns: ['notes'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p13-l3-grand-c-rhythm',
    phaseIndex: 13,
    phaseTitle: 'Phase 13 · First Two-Hand Reading (Grand Staff, C Major)',
    levelNumber: 4,
    title: 'Two-Hand Rhythmic Independence',
    subtitle: 'grand · 2-oct · C Major · notes + rhythm · 8b · 64 BPM',
    goalSummary: '15 two-hand runs at 64 BPM · ≥92%',
    skills: [
      'two-hand-sync',
      'treble-clef',
      'bass-clef',
      'subdivisions',
      'rhythm-pulse',
    ],
    staff: 'grand',
    range: '2oct',
    rhythms: true,
    targetBpm: 64,
    goalRuns: 15,
    minAccuracy: 0.92,
    minNpm: 62,
    minTotalNotes: 28,
    silverNpm: 88,
    goldNpm: 112,
    allowedPatterns: ['notes'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),

  makeStage({
    id: 'p14-l1-grand-easy-notes',
    phaseIndex: 14,
    phaseTitle: 'Phase 14 · Two-Hand Easy Keys & First Classics (2-Oct)',
    levelNumber: 1,
    title: 'Two-Hand Easy Keys (Quarter Notes)',
    subtitle: 'grand · 2-oct · easy keys · quarter notes · 8b · 64 BPM',
    goalSummary: '16 runs across ≥4 keys at 64 BPM · ≥92%',
    skills: ['two-hand-sync', 'key-signatures', 'rhythm-pulse'],
    staff: 'grand',
    range: '2oct',
    keyPool: 'easy',
    targetBpm: 64,
    goalRuns: 16,
    minAccuracy: 0.92,
    minNpm: 60,
    minTotalNotes: 28,
    minDistinctKeys: 4,
    silverNpm: 84,
    goldNpm: 108,
    allowedPatterns: ['notes'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p14-l2-grand-easy-rhythm',
    phaseIndex: 14,
    phaseTitle: 'Phase 14 · Two-Hand Easy Keys & First Classics (2-Oct)',
    levelNumber: 2,
    title: 'Two-Hand Easy Keys + Rhythm',
    subtitle: 'grand · 2-oct · easy keys · notes + rhythm · 8b · 68 BPM',
    goalSummary: '16 runs across ≥4 keys at 68 BPM · ≥92%',
    skills: ['two-hand-sync', 'key-signatures', 'subdivisions', 'rhythm-pulse'],
    staff: 'grand',
    range: '2oct',
    keyPool: 'easy',
    rhythms: true,
    targetBpm: 68,
    goalRuns: 16,
    minAccuracy: 0.92,
    minNpm: 68,
    minTotalNotes: 28,
    minDistinctKeys: 4,
    silverNpm: 94,
    goldNpm: 118,
    allowedPatterns: ['notes'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p14-l3-grand-quotes-easy',
    phaseIndex: 14,
    phaseTitle: 'Phase 14 · Two-Hand Easy Keys & First Classics (2-Oct)',
    levelNumber: 3,
    title: 'First Two-Hand Classics (2-Oct)',
    subtitle: 'quotes · grand · 2-oct · original keys · 4b · 68 BPM',
    goalSummary: '18 two-hand Quotes across ≥6 pieces at 68 BPM · ≥90%',
    skills: [
      'two-hand-sync',
      'treble-clef',
      'bass-clef',
      'subdivisions',
      'cold-repertoire',
    ],
    modeKind: 'quotes',
    staff: 'grand',
    range: '2oct',
    keyPool: 'easy',
    rhythms: true,
    measures: 4,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 4,
      randomSlice: true,
      randomKey: false,
      randomKeyPool: 'easy',
      fixedKeyFifths: null,
    },
    targetBpm: 68,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 76,
    minTotalNotes: 14,
    minDistinctPieces: 6,
    silverNpm: 108,
    goldNpm: 136,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),

  makeStage({
    id: 'p15-l1-grand-prog-root',
    phaseIndex: 15,
    phaseTitle: 'Phase 15 · Two-Hand Harmony & Accompaniment (2-Oct)',
    levelNumber: 1,
    title: 'Two-Hand Root Progressions',
    subtitle: 'grand · 2-oct · easy keys · progressions (root) · 8b · 66 BPM',
    goalSummary: '16 progression runs across ≥4 keys at 66 BPM · ≥91%',
    skills: [
      'two-hand-sync',
      'harmonic-shapes',
      'key-signatures',
      'rhythm-pulse',
    ],
    pattern: 'progressions',
    staff: 'grand',
    range: '2oct',
    keyPool: 'easy',
    inversions: false,
    targetBpm: 66,
    goalRuns: 16,
    minAccuracy: 0.91,
    minNpm: 78,
    minTotalNotes: 28,
    minDistinctKeys: 4,
    silverNpm: 110,
    goldNpm: 138,
    allowedPatterns: ['progressions', 'triads'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p15-l2-grand-prog-inv',
    phaseIndex: 15,
    phaseTitle: 'Phase 15 · Two-Hand Harmony & Accompaniment (2-Oct)',
    levelNumber: 2,
    title: 'Two-Hand Inverted Progressions',
    subtitle: 'grand · 2-oct · easy keys · progressions + inv · 8b · 72 BPM',
    goalSummary: '18 runs across ≥4 keys at 72 BPM · ≥90%',
    skills: [
      'two-hand-sync',
      'harmonic-shapes',
      'key-signatures',
      'rhythm-pulse',
    ],
    pattern: 'progressions',
    staff: 'grand',
    range: '2oct',
    keyPool: 'easy',
    inversions: true,
    targetBpm: 72,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 86,
    minTotalNotes: 28,
    minDistinctKeys: 4,
    silverNpm: 120,
    goldNpm: 150,
    allowedPatterns: ['progressions'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p15-l3-grand-arpeggios-easy',
    phaseIndex: 15,
    phaseTitle: 'Phase 15 · Two-Hand Harmony & Accompaniment (2-Oct)',
    levelNumber: 3,
    title: 'Two-Hand 2-Octave Arpeggios',
    subtitle: 'grand · 2-oct · easy keys · arpeggios + inv · 8b · 72 BPM',
    goalSummary: '18 arpeggio runs across ≥4 keys at 72 BPM · ≥90%',
    skills: [
      'two-hand-sync',
      'arpeggios-leaps',
      'harmonic-shapes',
      'key-signatures',
    ],
    pattern: 'arpeggios',
    staff: 'grand',
    range: '2oct',
    keyPool: 'easy',
    inversions: true,
    targetBpm: 72,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 90,
    minTotalNotes: 28,
    minDistinctKeys: 4,
    silverNpm: 126,
    goldNpm: 158,
    allowedPatterns: ['arpeggios'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),

  makeStage({
    id: 'p16-l1-12k-cadence',
    phaseIndex: 16,
    phaseTitle: 'Phase 16 · Two-Hand Chromaticism & 7th Chords (12 Keys)',
    levelNumber: 1,
    title: 'Brisk Chromatic Pocket Cadence',
    subtitle: 'grand · cadence brisk subdivisions & rests · 8b · 76 BPM',
    goalSummary: '6 Cadence runs at 76 BPM · ≥91% beat precision & holds',
    skills: ['two-hand-sync', 'rhythm-pulse', 'subdivisions'],
    pattern: 'cadence',
    staff: 'grand',
    range: '2oct',
    rhythms: true,
    targetBpm: 76,
    goalRuns: 6,
    minAccuracy: 0.91,
    minNpm: 52,
    minTotalNotes: 22,
    silverNpm: 76,
    goldNpm: 100,
    allowedPatterns: ['cadence'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p16-l1-grand-12k-acc',
    phaseIndex: 16,
    phaseTitle: 'Phase 16 · Two-Hand Chromaticism & 7th Chords (12 Keys)',
    levelNumber: 2,
    title: 'Two-Hand 12 Keys + #♭ + Rhythm',
    subtitle: 'grand · 2-oct · 12 keys · notes + #♭ + rhythm · 8b · 74 BPM',
    goalSummary: '18 runs across ≥8 keys at 74 BPM · ≥92%',
    skills: [
      'two-hand-sync',
      'key-signatures',
      'accidentals',
      'subdivisions',
      'rhythm-pulse',
    ],
    staff: 'grand',
    range: '2oct',
    keyPool: 'all12',
    accidentals: true,
    rhythms: true,
    targetBpm: 74,
    goalRuns: 18,
    minAccuracy: 0.92,
    minNpm: 72,
    minTotalNotes: 28,
    minDistinctKeys: 8,
    silverNpm: 100,
    goldNpm: 126,
    allowedPatterns: ['notes'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p16-l2-grand-sevenths-12k',
    phaseIndex: 16,
    phaseTitle: 'Phase 16 · Two-Hand Chromaticism & 7th Chords (12 Keys)',
    levelNumber: 3,
    title: 'Two-Hand 7th Chords (12 Keys)',
    subtitle: 'grand · 2-oct · 12 keys · sevenths + inv · 8b · 74 BPM',
    goalSummary: '18 runs across ≥6 keys at 74 BPM · ≥90%',
    skills: ['two-hand-sync', 'harmonic-shapes', 'key-signatures', 'rhythm-pulse'],
    pattern: 'sevenths',
    staff: 'grand',
    range: '2oct',
    keyPool: 'all12',
    inversions: true,
    targetBpm: 74,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 100,
    minTotalNotes: 28,
    minDistinctKeys: 6,
    silverNpm: 136,
    goldNpm: 170,
    allowedPatterns: ['sevenths', 'triads'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p16-l3-grand-2oct-mixed',
    phaseIndex: 16,
    phaseTitle: 'Phase 16 · Two-Hand Chromaticism & 7th Chords (12 Keys)',
    levelNumber: 4,
    title: 'Two-Hand 2-Octave Spiral Synthesis',
    subtitle: 'grand · 2-oct · 12 keys · mixed + #♭ + inv + rhythm · 8b · 78 BPM',
    goalSummary: '20 mixed runs across ≥8 keys at 78 BPM · ≥91%',
    skills: [
      'two-hand-sync',
      'harmonic-shapes',
      'accidentals',
      'subdivisions',
      'key-signatures',
      'rhythm-pulse',
    ],
    pattern: 'mixed',
    staff: 'grand',
    range: '2oct',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    targetBpm: 78,
    goalRuns: 20,
    minAccuracy: 0.91,
    minNpm: 96,
    minTotalNotes: 28,
    minDistinctKeys: 8,
    silverNpm: 132,
    goldNpm: 168,
    allowedPatterns: ['mixed'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),

  makeStage({
    id: 'p17-l1-grand-2oct-quotes-orig',
    phaseIndex: 17,
    phaseTitle: 'Phase 17 · 2-Octave Classical Repertoire & Transposition',
    levelNumber: 1,
    title: '2-Octave Classics (Original Keys · 6b)',
    subtitle: 'quotes · grand · 2-oct · original keys · 6b · 78 BPM',
    goalSummary: '18 6-bar Quotes across ≥8 pieces at 78 BPM · ≥90%',
    skills: [
      'two-hand-sync',
      'cold-repertoire',
      'subdivisions',
      'harmonic-shapes',
    ],
    modeKind: 'quotes',
    staff: 'grand',
    range: '2oct',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 6,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 6,
      randomSlice: true,
      randomKey: false,
      randomKeyPool: 'all12',
      fixedKeyFifths: null,
    },
    targetBpm: 78,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 92,
    minTotalNotes: 18,
    minDistinctPieces: 8,
    silverNpm: 126,
    goldNpm: 158,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p17-l2-grand-2oct-quotes-easy',
    phaseIndex: 17,
    phaseTitle: 'Phase 17 · 2-Octave Classical Repertoire & Transposition',
    levelNumber: 2,
    title: '2-Octave Transposed Classics (Easy Keys)',
    subtitle: 'quotes · grand · 2-oct · rand easy keys · 6b · 78 BPM',
    goalSummary: '18 transposed Quotes across ≥8 pieces at 78 BPM · ≥90%',
    skills: ['two-hand-sync', 'cold-repertoire', 'key-signatures', 'subdivisions'],
    modeKind: 'quotes',
    staff: 'grand',
    range: '2oct',
    keyPool: 'easy',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 6,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 6,
      randomSlice: true,
      randomKey: true,
      randomKeyPool: 'easy',
      fixedKeyFifths: null,
    },
    targetBpm: 78,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 94,
    minTotalNotes: 18,
    minDistinctPieces: 8,
    silverNpm: 128,
    goldNpm: 162,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),
  makeStage({
    id: 'p17-l3-grand-2oct-quotes-12k',
    phaseIndex: 17,
    phaseTitle: 'Phase 17 · 2-Octave Classical Repertoire & Transposition',
    levelNumber: 3,
    title: '2-Octave Transposed Classics (12 Keys)',
    subtitle: 'quotes · grand · 2-oct · rand 12 keys · 6b · 82 BPM',
    goalSummary: '20 Quotes across ≥8 pieces & ≥6 keys at 82 BPM · ≥90%',
    skills: [
      'two-hand-sync',
      'cold-repertoire',
      'key-signatures',
      'accidentals',
      'rhythm-pulse',
    ],
    modeKind: 'quotes',
    staff: 'grand',
    range: '2oct',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 6,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 6,
      randomSlice: true,
      randomKey: true,
      randomKeyPool: 'all12',
      fixedKeyFifths: null,
    },
    targetBpm: 82,
    goalRuns: 20,
    minAccuracy: 0.9,
    minNpm: 102,
    minTotalNotes: 18,
    minDistinctKeys: 6,
    minDistinctPieces: 8,
    silverNpm: 138,
    goldNpm: 172,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['2oct', 'full'],
  }),

  // ========== ACT IV · 4-OCTAVE COMPASS, LEDGER LINES & CONCERT MASTERY (PHASES 18–24) ==========
  makeStage({
    id: 'p18-l1-rh-ledger-wait',
    phaseIndex: 18,
    phaseTitle: 'Phase 18 · Single-Hand Ledger Lines (4-Octave C2–C6)',
    levelNumber: 1,
    title: 'High Treble Ledger Lines (C4–B5)',
    subtitle: 'treble · full (4-oct) · easy keys · quarter notes · 8b · Note Mode',
    goalSummary: '12 runs across ≥4 keys · ≥94% acc reading upper ledger lines',
    skills: ['treble-clef', 'key-signatures'],
    staff: 'treble',
    range: 'full',
    keyPool: 'easy',
    targetBpm: 0,
    goalRuns: 12,
    minAccuracy: 0.94,
    minNpm: 50,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 74,
    goldNpm: 96,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p18-l2-lh-ledger-wait',
    phaseIndex: 18,
    phaseTitle: 'Phase 18 · Single-Hand Ledger Lines (4-Octave C2–C6)',
    levelNumber: 2,
    title: 'Low Bass Ledger Lines (D2–D4)',
    subtitle: 'bass · full (4-oct) · easy keys · quarter notes · 8b · Note Mode',
    goalSummary: '12 Bass runs across ≥4 keys · ≥94% acc below staff',
    skills: ['bass-clef', 'key-signatures'],
    staff: 'bass',
    range: 'full',
    keyPool: 'easy',
    targetBpm: 0,
    goalRuns: 12,
    minAccuracy: 0.94,
    minNpm: 48,
    minTotalNotes: 24,
    minDistinctKeys: 4,
    silverNpm: 72,
    goldNpm: 94,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p18-l3-rh-4oct-pulse',
    phaseIndex: 18,
    phaseTitle: 'Phase 18 · Single-Hand Ledger Lines (4-Octave C2–C6)',
    levelNumber: 3,
    title: 'Treble 4-Octave Fluency (12 Keys)',
    subtitle: 'treble · full (4-oct) · 12 keys · notes + #♭ + rhythm · 8b · 74 BPM',
    goalSummary: '18 runs across ≥8 keys at 74 BPM · ≥92%',
    skills: [
      'treble-clef',
      'key-signatures',
      'accidentals',
      'subdivisions',
      'rhythm-pulse',
    ],
    staff: 'treble',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    rhythms: true,
    targetBpm: 74,
    goalRuns: 18,
    minAccuracy: 0.92,
    minNpm: 68,
    minTotalNotes: 24,
    minDistinctKeys: 8,
    silverNpm: 96,
    goldNpm: 120,
    allowedPatterns: ['notes'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['full'],
  }),

  makeStage({
    id: 'p19-l1-lh-4oct-pulse',
    phaseIndex: 19,
    phaseTitle: 'Phase 19 · Left Hand Ledger Mastery & Solo Arpeggios',
    levelNumber: 1,
    title: 'Bass 4-Octave Fluency (12 Keys)',
    subtitle: 'bass · full (4-oct) · 12 keys · notes + #♭ + rhythm · 8b · 72 BPM',
    goalSummary: '18 Bass runs across ≥8 keys at 72 BPM · ≥92%',
    skills: [
      'bass-clef',
      'key-signatures',
      'accidentals',
      'subdivisions',
      'rhythm-pulse',
    ],
    staff: 'bass',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    rhythms: true,
    targetBpm: 72,
    goalRuns: 18,
    minAccuracy: 0.92,
    minNpm: 64,
    minTotalNotes: 24,
    minDistinctKeys: 8,
    silverNpm: 90,
    goldNpm: 114,
    allowedPatterns: ['notes'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p19-l2-rh-4oct-arpeggios',
    phaseIndex: 19,
    phaseTitle: 'Phase 19 · Left Hand Ledger Mastery & Solo Arpeggios',
    levelNumber: 2,
    title: 'Treble Wide Arpeggios & Leaps',
    subtitle: 'treble · full (4-oct) · 12 keys · arpeggios + #♭ + inv · 8b · 80 BPM',
    goalSummary: '18 runs across ≥6 keys at 80 BPM · ≥90%',
    skills: [
      'treble-clef',
      'arpeggios-leaps',
      'harmonic-shapes',
      'accidentals',
      'key-signatures',
    ],
    pattern: 'arpeggios',
    staff: 'treble',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    targetBpm: 80,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 96,
    minTotalNotes: 28,
    minDistinctKeys: 6,
    silverNpm: 132,
    goldNpm: 165,
    allowedPatterns: ['arpeggios'],
    allowedStaffs: ['treble', 'grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p19-l3-lh-4oct-arpeggios',
    phaseIndex: 19,
    phaseTitle: 'Phase 19 · Left Hand Ledger Mastery & Solo Arpeggios',
    levelNumber: 3,
    title: 'Bass Wide Arpeggios & Leaps',
    subtitle: 'bass · full (4-oct) · 12 keys · arpeggios + #♭ + inv · 8b · 78 BPM',
    goalSummary: '18 Bass runs across ≥6 keys at 78 BPM · ≥90%',
    skills: [
      'bass-clef',
      'arpeggios-leaps',
      'harmonic-shapes',
      'accidentals',
      'key-signatures',
    ],
    pattern: 'arpeggios',
    staff: 'bass',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    targetBpm: 78,
    goalRuns: 18,
    minAccuracy: 0.9,
    minNpm: 92,
    minTotalNotes: 28,
    minDistinctKeys: 6,
    silverNpm: 126,
    goldNpm: 158,
    allowedPatterns: ['arpeggios'],
    allowedStaffs: ['bass', 'grand'],
    allowedRanges: ['full'],
  }),

  makeStage({
    id: 'p20-l1-grand-4oct-wait',
    phaseIndex: 20,
    phaseTitle: 'Phase 20 · 4-Octave Two-Hand Integration (C2–C6)',
    levelNumber: 1,
    title: '4-Octave Two-Hand Ledger Bridge',
    subtitle: 'grand · full (C2–C6) · easy keys · quarter notes · 8b · Note Mode',
    goalSummary: '14 two-hand runs across ≥4 keys · ≥94% acc',
    skills: ['two-hand-sync', 'treble-clef', 'bass-clef', 'key-signatures'],
    staff: 'grand',
    range: 'full',
    keyPool: 'easy',
    targetBpm: 0,
    goalRuns: 14,
    minAccuracy: 0.94,
    minNpm: 52,
    minTotalNotes: 28,
    minDistinctKeys: 4,
    silverNpm: 76,
    goldNpm: 100,
    allowedPatterns: ['notes'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p20-l2-grand-4oct-notes-12k',
    phaseIndex: 20,
    phaseTitle: 'Phase 20 · 4-Octave Two-Hand Integration (C2–C6)',
    levelNumber: 2,
    title: '4-Octave Two-Hand Steady Pulse (12 Keys)',
    subtitle: 'grand · full (C2–C6) · 12 keys · notes + #♭ + rhythm · 8b · 76 BPM',
    goalSummary: '18 runs across ≥8 keys at 76 BPM · ≥92%',
    skills: [
      'two-hand-sync',
      'key-signatures',
      'accidentals',
      'subdivisions',
      'rhythm-pulse',
    ],
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    rhythms: true,
    targetBpm: 76,
    goalRuns: 18,
    minAccuracy: 0.92,
    minNpm: 78,
    minTotalNotes: 28,
    minDistinctKeys: 8,
    silverNpm: 108,
    goldNpm: 136,
    allowedPatterns: ['notes'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p20-l3-grand-4oct-arpeggios',
    phaseIndex: 20,
    phaseTitle: 'Phase 20 · 4-Octave Two-Hand Integration (C2–C6)',
    levelNumber: 3,
    title: 'Wide-Compass Two-Hand Arpeggios',
    subtitle: 'grand · full (C2–C6) · 12 keys · arpeggios + #♭ + inv · 8b · 86 BPM',
    goalSummary: '20 runs across ≥6 keys at 86 BPM · ≥90%',
    skills: [
      'two-hand-sync',
      'arpeggios-leaps',
      'harmonic-shapes',
      'accidentals',
      'rhythm-pulse',
    ],
    pattern: 'arpeggios',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    targetBpm: 86,
    goalRuns: 20,
    minAccuracy: 0.9,
    minNpm: 112,
    minTotalNotes: 28,
    minDistinctKeys: 6,
    silverNpm: 150,
    goldNpm: 185,
    allowedPatterns: ['arpeggios'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),

  makeStage({
    id: 'p21-l1-grand-4oct-prog',
    phaseIndex: 21,
    phaseTitle: 'Phase 21 · 4-Octave Harmonies, Classics & Synthesis',
    levelNumber: 1,
    title: '4-Octave Chord Progressions',
    subtitle: 'grand · full (C2–C6) · 12 keys · progressions + #♭ + inv · 8b · 88 BPM',
    goalSummary: '20 progression runs across ≥6 keys at 88 BPM · ≥90%',
    skills: [
      'two-hand-sync',
      'harmonic-shapes',
      'key-signatures',
      'accidentals',
      'rhythm-pulse',
    ],
    pattern: 'progressions',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    targetBpm: 88,
    goalRuns: 20,
    minAccuracy: 0.9,
    minNpm: 115,
    minTotalNotes: 28,
    minDistinctKeys: 6,
    silverNpm: 155,
    goldNpm: 192,
    allowedPatterns: ['progressions'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p21-l2-grand-4oct-quotes',
    phaseIndex: 21,
    phaseTitle: 'Phase 21 · 4-Octave Harmonies, Classics & Synthesis',
    levelNumber: 2,
    title: '4-Octave Classical Works (Original Keys)',
    subtitle: 'quotes · grand · full (C2–C6) · original keys · 6b · 88 BPM',
    goalSummary: '20 6-bar Quotes across ≥10 pieces at 88 BPM · ≥91%',
    skills: [
      'two-hand-sync',
      'cold-repertoire',
      'arpeggios-leaps',
      'subdivisions',
    ],
    modeKind: 'quotes',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 6,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 6,
      randomSlice: true,
      randomKey: false,
      randomKeyPool: 'all12',
      fixedKeyFifths: null,
    },
    targetBpm: 88,
    goalRuns: 20,
    minAccuracy: 0.91,
    minNpm: 112,
    minTotalNotes: 22,
    minDistinctPieces: 10,
    silverNpm: 150,
    goldNpm: 190,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p21-l3-grand-4oct-mixed',
    phaseIndex: 21,
    phaseTitle: 'Phase 21 · 4-Octave Harmonies, Classics & Synthesis',
    levelNumber: 3,
    title: '4-Octave Spiral Mixed Synthesis',
    subtitle: 'grand · full (C2–C6) · 12 keys · mixed + #♭ + inv · 8b · 92 BPM',
    goalSummary: '22 mixed synthesis runs across ≥8 keys at 92 BPM · ≥92%',
    skills: [
      'two-hand-sync',
      'harmonic-shapes',
      'accidentals',
      'subdivisions',
      'key-signatures',
      'arpeggios-leaps',
    ],
    pattern: 'mixed',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    targetBpm: 92,
    goalRuns: 22,
    minAccuracy: 0.92,
    minNpm: 116,
    minTotalNotes: 28,
    minDistinctKeys: 8,
    silverNpm: 158,
    goldNpm: 198,
    allowedPatterns: ['mixed'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),

  makeStage({
    id: 'p22-l1-4oct-12bar-endurance',
    phaseIndex: 22,
    phaseTitle: 'Phase 22 · Long-Form Endurance & Sight-Transposition',
    levelNumber: 1,
    title: '12-Bar 4-Octave Endurance',
    subtitle: 'grand · full (C2–C6) · 12 keys · mixed + #♭ + inv · 12b · 96 BPM',
    goalSummary: '24 12-bar runs across ≥8 keys at 96 BPM · ≥92%',
    skills: [
      'two-hand-sync',
      'rhythm-pulse',
      'subdivisions',
      'harmonic-shapes',
      'accidentals',
    ],
    pattern: 'mixed',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 12,
    targetBpm: 96,
    goalRuns: 24,
    minAccuracy: 0.92,
    minNpm: 120,
    minTotalNotes: 36,
    minDistinctKeys: 8,
    silverNpm: 165,
    goldNpm: 205,
    allowedPatterns: ['mixed'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p22-l2-4oct-transposed-easy',
    phaseIndex: 22,
    phaseTitle: 'Phase 22 · Long-Form Endurance & Sight-Transposition',
    levelNumber: 2,
    title: '4-Octave Transposed Repertoire (Easy Pool)',
    subtitle: 'quotes · grand · full (C2–C6) · rand easy keys · 6b · 94 BPM',
    goalSummary: '20 Quotes across ≥10 pieces at 94 BPM · ≥91%',
    skills: [
      'two-hand-sync',
      'cold-repertoire',
      'key-signatures',
      'rhythm-pulse',
    ],
    modeKind: 'quotes',
    staff: 'grand',
    range: 'full',
    keyPool: 'easy',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 6,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 6,
      randomSlice: true,
      randomKey: true,
      randomKeyPool: 'easy',
      fixedKeyFifths: null,
    },
    targetBpm: 94,
    goalRuns: 20,
    minAccuracy: 0.91,
    minNpm: 122,
    minTotalNotes: 22,
    minDistinctPieces: 10,
    silverNpm: 162,
    goldNpm: 202,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p22-l3-4oct-transposed-12k',
    phaseIndex: 22,
    phaseTitle: 'Phase 22 · Long-Form Endurance & Sight-Transposition',
    levelNumber: 3,
    title: '4-Octave Transposed Repertoire (12 Keys)',
    subtitle: 'quotes · grand · full (C2–C6) · rand 12 keys · 6b · 100 BPM',
    goalSummary: '24 Quotes across ≥12 pieces & ≥8 keys at 100 BPM · ≥92%',
    skills: [
      'two-hand-sync',
      'cold-repertoire',
      'key-signatures',
      'accidentals',
      'rhythm-pulse',
    ],
    modeKind: 'quotes',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 6,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 6,
      randomSlice: true,
      randomKey: true,
      randomKeyPool: 'all12',
      fixedKeyFifths: null,
    },
    targetBpm: 100,
    goalRuns: 24,
    minAccuracy: 0.92,
    minNpm: 130,
    minTotalNotes: 22,
    minDistinctKeys: 8,
    minDistinctPieces: 12,
    silverNpm: 170,
    goldNpm: 215,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),

  makeStage({
    id: 'p23-l1-rapid-progressions',
    phaseIndex: 23,
    phaseTitle: 'Phase 23 · Brisk Concert Sight-Reading (104–114 BPM)',
    levelNumber: 1,
    title: 'Rapid 4-Octave Harmonies',
    subtitle: 'grand · full (C2–C6) · 12 keys · progressions + #♭ + inv · 12b · 104 BPM',
    goalSummary: '25 12-bar runs across ≥8 keys at 104 BPM · ≥92%',
    skills: [
      'two-hand-sync',
      'harmonic-shapes',
      'rhythm-pulse',
      'key-signatures',
      'accidentals',
    ],
    pattern: 'progressions',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 12,
    targetBpm: 104,
    goalRuns: 25,
    minAccuracy: 0.92,
    minNpm: 145,
    minTotalNotes: 40,
    minDistinctKeys: 8,
    silverNpm: 190,
    goldNpm: 235,
    allowedPatterns: ['progressions', 'mixed'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p23-l2-brisk-arpeggios',
    phaseIndex: 23,
    phaseTitle: 'Phase 23 · Brisk Concert Sight-Reading (104–114 BPM)',
    levelNumber: 2,
    title: 'Brisk 4-Octave Arpeggios & Leaps',
    subtitle: 'grand · full (C2–C6) · 12 keys · arpeggios + #♭ + inv · 12b · 112 BPM',
    goalSummary: '25 12-bar runs across ≥8 keys at 112 BPM · ≥92%',
    skills: [
      'two-hand-sync',
      'arpeggios-leaps',
      'rhythm-pulse',
      'accidentals',
      'key-signatures',
    ],
    pattern: 'arpeggios',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 12,
    targetBpm: 112,
    goalRuns: 25,
    minAccuracy: 0.92,
    minNpm: 155,
    minTotalNotes: 40,
    minDistinctKeys: 8,
    silverNpm: 200,
    goldNpm: 245,
    allowedPatterns: ['arpeggios'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p23-l3-fast-transposed-quotes',
    phaseIndex: 23,
    phaseTitle: 'Phase 23 · Brisk Concert Sight-Reading (104–114 BPM)',
    levelNumber: 3,
    title: 'Fast Transposed Classics (8 Bars)',
    subtitle: 'quotes · grand · full (C2–C6) · rand 12 keys · 8b · 114 BPM',
    goalSummary: '25 8-bar Quotes across ≥12 pieces at 114 BPM · ≥92%',
    skills: [
      'two-hand-sync',
      'cold-repertoire',
      'rhythm-pulse',
      'key-signatures',
      'subdivisions',
    ],
    modeKind: 'quotes',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 8,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 8,
      randomSlice: true,
      randomKey: true,
      randomKeyPool: 'all12',
      fixedKeyFifths: null,
    },
    targetBpm: 114,
    goalRuns: 25,
    minAccuracy: 0.92,
    minNpm: 155,
    minTotalNotes: 30,
    minDistinctPieces: 12,
    silverNpm: 200,
    goldNpm: 248,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),

  makeStage({
    id: 'p24-l1-virtuoso-sprint',
    phaseIndex: 24,
    phaseTitle: 'Phase 24 · Grand Sight-Reading Virtuoso (120–126 BPM)',
    levelNumber: 1,
    title: 'High-Speed Mixed Mastery',
    subtitle: 'grand · full (C2–C6) · 12 keys · mixed + #♭ + inv · 12b · 120 BPM',
    goalSummary: '30 12-bar runs across ≥10 keys at 120 BPM · ≥94%',
    skills: [
      'two-hand-sync',
      'harmonic-shapes',
      'subdivisions',
      'accidentals',
      'rhythm-pulse',
    ],
    pattern: 'mixed',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 12,
    targetBpm: 120,
    goalRuns: 30,
    minAccuracy: 0.94,
    minNpm: 165,
    minTotalNotes: 40,
    minDistinctKeys: 10,
    silverNpm: 210,
    goldNpm: 260,
    allowedPatterns: ['mixed'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p24-l2-concert-full-pieces',
    phaseIndex: 24,
    phaseTitle: 'Phase 24 · Grand Sight-Reading Virtuoso (120–126 BPM)',
    levelNumber: 2,
    title: 'Concert Full-Piece Repertoire',
    subtitle: 'quotes · grand · full (C2–C6) · original keys · full piece · 122 BPM',
    goalSummary: '25 full-score Quotes across ≥14 pieces at 122 BPM · ≥94%',
    skills: [
      'two-hand-sync',
      'cold-repertoire',
      'arpeggios-leaps',
      'subdivisions',
      'rhythm-pulse',
    ],
    modeKind: 'quotes',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 8,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 0,
      randomSlice: false,
      randomKey: false,
      randomKeyPool: 'all12',
      fixedKeyFifths: null,
    },
    targetBpm: 122,
    goalRuns: 25,
    minAccuracy: 0.94,
    minNpm: 168,
    minTotalNotes: 32,
    minDistinctPieces: 14,
    silverNpm: 215,
    goldNpm: 265,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
  makeStage({
    id: 'p24-l3-grand-mastery-exam',
    phaseIndex: 24,
    phaseTitle: 'Phase 24 · Grand Sight-Reading Virtuoso (120–126 BPM)',
    levelNumber: 3,
    title: '4-Octave Grand Mastery Exam',
    subtitle: 'quotes · grand · full (C2–C6) · rand 12 keys · 8b · 126 BPM',
    goalSummary: '30 Quotes across ≥15 pieces & ≥10 keys at 126 BPM · ≥94%',
    skills: [
      'treble-clef',
      'bass-clef',
      'rhythm-pulse',
      'subdivisions',
      'key-signatures',
      'accidentals',
      'harmonic-shapes',
      'arpeggios-leaps',
      'two-hand-sync',
      'cold-repertoire',
    ],
    modeKind: 'quotes',
    staff: 'grand',
    range: 'full',
    keyPool: 'all12',
    accidentals: true,
    inversions: true,
    rhythms: true,
    measures: 8,
    quotesConfig: {
      pieceId: 'random',
      sliceMeasures: 8,
      randomSlice: true,
      randomKey: true,
      randomKeyPool: 'all12',
      fixedKeyFifths: null,
    },
    targetBpm: 126,
    goalRuns: 30,
    minAccuracy: 0.94,
    minNpm: 175,
    minTotalNotes: 32,
    minDistinctKeys: 10,
    minDistinctPieces: 15,
    silverNpm: 220,
    goldNpm: 270,
    allowedPatterns: ['quote'],
    allowedStaffs: ['grand'],
    allowedRanges: ['full'],
  }),
];

const STAGE_BY_ID = new Map(ROADMAP_STAGES.map((s) => [s.id, s]));

const RANK_TITLES = [
  'Note Finder',
  'Staff Explorer',
  'Home-Row Reader',
  'Clef Navigator',
  'Octave Sight Reader',
  'Beat Keeper',
  'Chord Spotter',
  'Harmonic Reader',
  'Two-Hand Pianist',
  'Score Sprinter',
  'Grand Staff Adept',
  '4-Octave Reader',
  'Repertoire Reader',
  'Concert Sight-Reader',
  'Maestro Sight-Reader',
];

export function effectiveRunAccuracy(run: TempoRunSummary): number {
  return run.mode === 'wait' ? run.pitchAccuracy : run.scoreRun;
}

export function runMatchesStageStructure(
  run: TempoRunSummary,
  stage: RoadmapStage
): boolean {
  if (run.trainingMode !== true) return false;
  if (stage.requireNoHints && run.hintsUsed !== false) return false;
  if (stage.requireTempo && run.mode !== 'tempo') return false;
  if (run.roadmapStepId) {
    return run.roadmapStepId === stage.id;
  }

  const pat = run.pattern ?? (run.sourceKind === 'quotes' ? 'quote' : undefined);
  if (!pat || !stage.allowedPatterns.includes(pat)) return false;

  if (!run.staff || !stage.allowedStaffs.includes(run.staff)) return false;
  if (!run.range || !stage.allowedRanges.includes(run.range)) return false;

  return true;
}

export function getRunStageMissReason(
  run: TempoRunSummary,
  stage: RoadmapStage
): string | null {
  if (run.trainingMode !== true) {
    return 'Only Training Mode runs count toward Roadmap mastery.';
  }
  if (stage.requireNoHints && run.hintsUsed !== false) {
    return 'Turn hints OFF for this level to count.';
  }
  if (stage.requireTempo && run.mode !== 'tempo') {
    return stage.wordsConfig.pattern === 'cadence'
      ? `Requires Rhythm/Cadence mode at ${stage.minBpm} BPM.`
      : `Requires Flow Mode at ${stage.minBpm} BPM.`;
  }
  if (stage.minBpm > 0 && run.bpm < stage.minBpm) {
    return `Requires ≥ ${stage.minBpm} BPM (played at ${run.bpm} BPM).`;
  }
  if (run.totalNotes < stage.minTotalNotes) {
    return `Need at least ${stage.minTotalNotes} notes (this snippet had ${run.totalNotes}).`;
  }
  const acc = effectiveRunAccuracy(run);
  if (acc < stage.minAccuracy) {
    return `Need ≥${Math.round(stage.minAccuracy * 100)}% accuracy (got ${Math.round(
      acc * 100
    )}%).`;
  }
  if (stage.minNpm > 0 && Math.round(run.npm) < stage.minNpm) {
    return `Need ≥${stage.minNpm} notes/min reading speed (got ${Math.round(run.npm)} NPM).`;
  }
  if (
    stage.requireTempo &&
    run.holdAccuracy !== undefined &&
    run.holdAccuracy < 0.72
  ) {
    return `Hold notes closer to full written duration (${Math.round(
      run.holdAccuracy * 100
    )}% hold accuracy, need ≥72%).`;
  }
  if (!runMatchesStageStructure(run, stage)) {
    return 'Settings did not match this level requirement.';
  }
  return null;
}

export function runQualifiesForStage(
  run: TempoRunSummary,
  stage: RoadmapStage
): boolean {
  return getRunStageMissReason(run, stage) === null;
}

export function computeRunXp(run: TempoRunSummary): number {
  const acc = Math.max(0.2, effectiveRunAccuracy(run));
  const base = 25 + Math.min(80, run.totalNotes * 2);
  const handMult = run.staff === 'grand' ? 1.35 : 1.0;
  const rangeMult =
    run.range === 'full'
      ? 1.3
      : run.range === '2oct'
        ? 1.2
        : run.range === '1oct'
          ? 1.1
          : 1.0;
  const modeMult = run.mode === 'tempo' ? 1.25 : 1.0;
  return Math.round(base * acc * handMult * rangeMult * modeMult);
}

function runExercisesSkill(run: TempoRunSummary, skillId: CoreSkillId): boolean {
  const stage = run.roadmapStepId ? STAGE_BY_ID.get(run.roadmapStepId) : undefined;
  if (stage && stage.skills.includes(skillId)) {
    return true;
  }

  switch (skillId) {
    case 'treble-clef':
      return run.staff === 'treble' || run.staff === 'grand';
    case 'bass-clef':
      return run.staff === 'bass' || run.staff === 'grand';
    case 'rhythm-pulse':
      return run.mode === 'tempo';
    case 'subdivisions':
      return (
        Boolean(stage?.wordsConfig.rhythms) ||
        run.sourceKind === 'quotes' ||
        run.pattern === 'cadence'
      );
    case 'key-signatures':
      return (
        run.keyName !== 'C Major' ||
        (run.keyPool !== undefined && run.keyPool !== 'locked')
      );
    case 'accidentals':
      return Boolean(stage?.wordsConfig.accidentals);
    case 'harmonic-shapes':
      return (
        run.pattern === 'intervals' ||
        run.pattern === 'triads' ||
        run.pattern === 'sevenths' ||
        run.pattern === 'progressions' ||
        run.pattern === 'mixed'
      );
    case 'arpeggios-leaps':
      return run.pattern === 'arpeggios' || run.range === 'full';
    case 'two-hand-sync':
      return run.staff === 'grand';
    case 'cold-repertoire':
      return run.sourceKind === 'quotes' || run.pattern === 'quote';
  }
}

function computeCoreSkills(
  runs: TempoRunSummary[],
  stages: StageProgress[]
): CoreSkillProgress[] {
  return CORE_SKILLS.map((def) => {
    const stageEntries = stages.filter((s) => s.stage.skills.includes(def.id));
    const totalStages = stageEntries.length;
    const clearedStages = stageEntries.filter((s) => s.completed).length;
    const curriculumPct =
      totalStages > 0 ? Math.round((clearedStages / totalStages) * 100) : 0;

    const matchedRuns = runs.filter((r) => runExercisesSkill(r, def.id));
    if (matchedRuns.length === 0) {
      return {
        ...def,
        clearedStages,
        totalStages,
        curriculumPct,
        runs: 0,
        bestBpm: 0,
        bestNpm: 0,
        avgAccuracy: 0,
        masteryPct: curriculumPct,
      };
    }

    const bestBpm = Math.round(Math.max(...matchedRuns.map((r) => r.bpm)));
    const bestNpm = Math.round(Math.max(...matchedRuns.map((r) => r.npm)));
    const avgAccuracy =
      matchedRuns.reduce((a, r) => a + effectiveRunAccuracy(r), 0) /
      matchedRuns.length;

    const curriculumRatio = totalStages > 0 ? clearedStages / totalStages : 0;
    const volumeFactor = Math.min(1, matchedRuns.length / 25);
    const masteryPct = Math.min(
      100,
      Math.max(
        clearedStages > 0 ? 5 : 3,
        Math.round(
          (0.6 * curriculumRatio + 0.2 * volumeFactor + 0.2 * avgAccuracy) * 100
        )
      )
    );

    return {
      ...def,
      clearedStages,
      totalStages,
      curriculumPct,
      runs: matchedRuns.length,
      bestBpm,
      bestNpm,
      avgAccuracy,
      masteryPct,
    };
  });
}

function computeSkillGroups(runs: TempoRunSummary[]): RoadmapEvaluation['skillBreakdown'] {
  const summarize = (
    defs: Array<{ key: string; label: string; targetNpm: number }>,
    extractKey: (r: TempoRunSummary) => string | undefined
  ): SkillMetric[] => {
    return defs.map(({ key, label, targetNpm }) => {
      const matched = runs.filter((r) => extractKey(r) === key);
      if (matched.length === 0) {
        return {
          key,
          label,
          runs: 0,
          bestBpm: 0,
          bestNpm: 0,
          avgAccuracy: 0,
          masteryPct: 0,
        };
      }
      const bestBpm = Math.round(Math.max(...matched.map((r) => r.bpm)));
      const bestNpm = Math.round(Math.max(...matched.map((r) => r.npm)));
      const avgAccuracy =
        matched.reduce((a, r) => a + effectiveRunAccuracy(r), 0) / matched.length;
      const runFactor = Math.min(1, matched.length / 10);
      const speedFactor = Math.min(1, bestNpm / targetNpm);
      const masteryPct = Math.round(
        (0.45 * runFactor + 0.35 * speedFactor + 0.2 * avgAccuracy) * 100
      );
      return {
        key,
        label,
        runs: matched.length,
        bestBpm,
        bestNpm,
        avgAccuracy,
        masteryPct: Math.min(100, Math.max(5, masteryPct)),
      };
    });
  };

  const patterns = summarize(
    [
      { key: 'notes', label: 'Notes', targetNpm: 90 },
      { key: 'intervals', label: 'Intervals', targetNpm: 110 },
      { key: 'triads', label: 'Triads', targetNpm: 140 },
      { key: 'sevenths', label: '7th Chords', targetNpm: 155 },
      { key: 'arpeggios', label: 'Arpeggios', targetNpm: 150 },
      { key: 'progressions', label: 'Markov Chords', targetNpm: 160 },
      { key: 'mixed', label: 'Mixed', targetNpm: 160 },
      { key: 'cadence', label: 'Cadence (Rhythm)', targetNpm: 80 },
      { key: 'quote', label: 'Real Quotes', targetNpm: 165 },
    ],
    (r) => r.pattern ?? (r.sourceKind === 'quotes' ? 'quote' : undefined)
  );

  const hands = summarize(
    [
      { key: 'treble', label: 'Right Hand (Treble)', targetNpm: 100 },
      { key: 'bass', label: 'Left Hand (Bass)', targetNpm: 95 },
      { key: 'grand', label: 'Both Hands (Grand)', targetNpm: 165 },
    ],
    (r) => r.staff
  );

  const ranges = summarize(
    [
      { key: '5key', label: '5-Key', targetNpm: 80 },
      { key: '1oct', label: '1-Octave', targetNpm: 110 },
      { key: '2oct', label: '2-Octave', targetNpm: 150 },
      { key: 'full', label: '4-Octave (C2–C6)', targetNpm: 180 },
    ],
    (r) => r.range
  );

  return { patterns, hands, ranges };
}

export function evaluateRoadmapProgress(runs: TempoRunSummary[]): RoadmapEvaluation {
  let allPriorCompleted = true;
  let totalStars = 0;

  const stages: StageProgress[] = ROADMAP_STAGES.map((stage, idx) => {
    const unlocked = idx === 0 || allPriorCompleted;
    const structuralMatches = runs.filter((r) => runMatchesStageStructure(r, stage));
    const qualifying = structuralMatches.filter((r) => runQualifiesForStage(r, stage));

    const distinctKeys = new Set(qualifying.map((r) => r.keyName)).size;
    const distinctPieces = new Set(qualifying.map((r) => r.sourceTitle)).size;

    const bestBpm =
      structuralMatches.length > 0
        ? Math.round(Math.max(...structuralMatches.map((r) => r.bpm)))
        : 0;
    const bestNpm =
      structuralMatches.length > 0
        ? Math.round(Math.max(...structuralMatches.map((r) => r.npm)))
        : 0;
    const bestAccuracy =
      structuralMatches.length > 0
        ? Math.max(...structuralMatches.map(effectiveRunAccuracy))
        : 0;

    const hasKeysVariety =
      !stage.minDistinctKeys || distinctKeys >= stage.minDistinctKeys;
    const hasPieceVariety =
      !stage.minDistinctPieces || distinctPieces >= stage.minDistinctPieces;

    const completed =
      unlocked &&
      qualifying.length >= stage.goalRuns &&
      hasKeysVariety &&
      hasPieceVariety;

    let stars: 0 | 1 | 2 | 3 = 0;
    if (completed) {
      stars = 1;
      const qualBestNpm = Math.max(...qualifying.map((r) => r.npm));
      const qualBestAcc = Math.max(...qualifying.map(effectiveRunAccuracy));
      if (qualBestNpm >= stage.silverNpm || qualBestAcc >= 0.96) {
        stars = 2;
      }
      if (qualBestNpm >= stage.goldNpm && qualBestAcc >= 0.98) {
        stars = 3;
      }
    }
    totalStars += stars;
    allPriorCompleted = allPriorCompleted && completed;

    const runsRatio = Math.min(1, qualifying.length / stage.goalRuns);
    const varietyRatio = stage.minDistinctKeys
      ? Math.min(1, distinctKeys / stage.minDistinctKeys)
      : stage.minDistinctPieces
        ? Math.min(1, distinctPieces / stage.minDistinctPieces)
        : 1;
    const progressPct = Math.min(
      100,
      Math.round((runsRatio * 0.75 + varietyRatio * 0.25) * 100)
    );

    return {
      stage,
      qualifyingRuns: qualifying.length,
      attempts: structuralMatches.length,
      distinctKeys,
      distinctPieces,
      bestBpm,
      bestNpm,
      bestAccuracy,
      stars,
      completed,
      unlocked,
      progressPct:
        stage.minDistinctKeys || stage.minDistinctPieces
          ? completed
            ? 100
            : Math.min(99, progressPct)
          : Math.min(100, Math.round(runsRatio * 100)),
    };
  });

  const phaseMap = new Map<number, PhaseProgress>();
  for (const sp of stages) {
    let p = phaseMap.get(sp.stage.phaseIndex);
    if (!p) {
      p = {
        phaseIndex: sp.stage.phaseIndex,
        phaseTitle: sp.stage.phaseTitle,
        levels: [],
        completedLevels: 0,
        totalLevels: 0,
        completed: false,
        unlocked: false,
        progressPct: 0,
      };
      phaseMap.set(sp.stage.phaseIndex, p);
    }
    p.levels.push(sp);
  }

  const phases = Array.from(phaseMap.values())
    .sort((a, b) => a.phaseIndex - b.phaseIndex)
    .map((p) => {
      const completedLevels = p.levels.filter((l) => l.completed).length;
      const totalLevels = p.levels.length;
      const completed = completedLevels === totalLevels && totalLevels > 0;
      const unlocked = p.levels.some((l) => l.unlocked);
      return {
        ...p,
        completedLevels,
        totalLevels,
        completed,
        unlocked,
        progressPct:
          totalLevels > 0 ? Math.round((completedLevels / totalLevels) * 100) : 0,
      };
    });

  const completedCount = stages.filter((s) => s.completed).length;
  const maxStars = ROADMAP_STAGES.length * 3;
  const overallPct = Math.round((completedCount / ROADMAP_STAGES.length) * 100);
  const nextProgress = stages.find((s) => !s.completed) ?? stages[stages.length - 1];

  const runXp = runs.reduce((acc, r) => acc + computeRunXp(r), 0);
  const starXp = totalStars * 100;
  const totalXp = runXp + starXp;

  let level = 1;
  let remaining = totalXp;
  let needed = 200;
  while (remaining >= needed && level < 99) {
    remaining -= needed;
    level++;
    needed = 200 + (level - 1) * 120;
  }

  const rankTitle =
    RANK_TITLES[Math.min(RANK_TITLES.length - 1, level - 1)] ?? 'Maestro Sight-Reader';

  return {
    phases,
    stages,
    nextStage: nextProgress.stage,
    completedCount,
    totalStars,
    maxStars,
    overallPct,
    totalXp,
    level,
    rankTitle,
    xpIntoLevel: remaining,
    xpForNextLevel: needed,
    levelPct: Math.min(100, Math.round((remaining / needed) * 100)),
    skillBreakdown: computeSkillGroups(runs),
    coreSkills: computeCoreSkills(runs, stages),
  };
}

export function getStageById(id: string | null | undefined): RoadmapStage | null {
  if (!id) return null;
  return ROADMAP_STAGES.find((s) => s.id === id) ?? null;
}

export function describeWordsKeyPool(keyPool: KeyPoolMode): string {
  if (keyPool === 'locked') return 'C Major';
  if (keyPool === 'easy') return 'Easy keys';
  return 'All 12 keys';
}
