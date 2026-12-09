export type StaffMode = 'grand' | 'treble' | 'bass';

export type WordsPattern =
  | 'notes'
  | 'intervals'
  | 'triads'
  | 'sevenths'
  | 'arpeggios'
  | 'progressions'
  | 'mixed'
  | 'cadence';

export type ScaleMode =
  | 'major'
  | 'minor'
  | 'harmonicMinor'
  | 'dorian'
  | 'mixolydian';

export type KeyPoolMode = 'all12' | 'easy' | 'locked';

export type WordsRange = '5key' | '1oct' | '2oct' | 'full';

export interface WordsConfig {
  pattern: WordsPattern;
  staff: StaffMode;
  keyPool: KeyPoolMode;
  lockedKeyFifths: number; // -7 .. +7
  lockedMode: ScaleMode;
  range?: WordsRange;
  accidentals: boolean;
  inversions: boolean;
  rhythms: boolean;
  measures: 4 | 8 | 12;
}

export interface QuotesConfig {
  pieceId: string; // 'random' or specific piece id
  sliceMeasures: 4 | 6 | 8 | 0; // 0 = full piece
  randomSlice: boolean;
  randomKey?: boolean;
  randomKeyPool?: 'all12' | 'easy';
  fixedKeyFifths?: number | null; // null/undefined = original written key
}

export type TestModeKind = 'words' | 'quotes';
export type PracticeMode = 'training' | 'tempo' | 'rhythm' | 'wait';

export interface TargetNote {
  midi: number;
  pitchName: string; // e.g. 'C4', 'F#4'
  step: string; // 'C'..'B'
  alter: number; // -2..+2
  octave: number;
  staff: 1 | 2; // 1 = treble/RH, 2 = bass/LH
  voice: string;
  hasInlineAccidental: boolean;
  isGrace?: boolean;
  isStaccato?: boolean;
  velocity?: number; // 1..127 from MusicXML dynamics/articulations
}

export interface OnsetEvent {
  index: number;
  measureIndex: number; // 0-based within slice
  measureNumber: number; // 1-based original measure number
  beatPos: number; // quarter-note beats from start of slice
  durationBeats: number;
  holdBeats?: number; // actual sounding note duration (stops before rests)
  notes: TargetNote[];
  pitches: number[]; // unique MIDI pitches sorted ascending
  N: number; // pitches.length
  bothHands: 0 | 1;
  A: number; // count of inline accidentals outside active key signature
  leap: number; // max semitone leap from previous onset in same hand
  velocity?: number; // target expressive MIDI velocity (1..127)
  dynamicLabel?: string; // e.g. 'mp', 'ff'
  isStaccato?: boolean;
}

export interface MeasureMeta {
  index: number; // 0-based within slice
  measureNumber: number;
  startBeat: number;
  durationBeats: number;
  beats: number;
  beatType: number;
  fifths: number;
  mode: ScaleMode;
  keyName: string;
}

export interface ParsedScore {
  title: string;
  composer?: string;
  nativeBpm: number;
  totalMeasures: number;
  totalBeats: number;
  measures: MeasureMeta[];
  events: OnsetEvent[];
  musicXml: string;
  isCadence?: boolean;
}

export interface WeightParams {
  polyphony: number; // default 0.35
  bothHands: number; // default 0.50
  accidental: number; // default 0.30
  leap: number; // default 0.05
}

export interface DifficultyAnalysis {
  eventWeights: number[];
  measureDensities: number[]; // d_j: weight per beat in each measure
  wBeat: number; // Power mean L^p (or blended) W_snippet in weight/beat
  meanDensity: number;
  peakDensity: number;
  totalWeight: number;
}

export interface SolvedTempo {
  isWaitMode: boolean;
  bpm: number;
  nativeBpm: number;
  percentOfNative: number;
  isOverdrive: boolean;
  wTarget: number;
  wBeat: number;
}

export interface WaitEventLog {
  id?: number;
  timestamp: number;
  eventIndex: number;
  pitches: number[];
  pitchNames: string[];
  keyName: string;
  fifths: number;
  elapsedMs: number;
  misses: number;
  penalizedMs: number; // y_i = min(t_i, t_max) + lambda * m_i
  N: number;
  bothHands: 0 | 1;
  A: number;
  leap: number;
}

export interface TempoNoteResult {
  eventIndex: number;
  midi: number;
  pitchName: string;
  staff: 1 | 2;
  targetTimeMs: number;
  hitTimeMs: number | null;
  releaseTimeMs?: number | null;
  heldMs?: number | null;
  expectedHoldMs?: number;
  holdScore?: number; // 0..1 hold-duration faithfulness
  playedVelocity?: number;
  deltaMs: number | null; // signed t - t*_i
  score: number; // s(dt) combined with hold faithfulness in [0, 1], 0 if missed
  status: 'matched' | 'missed';
}

export interface TempoExtraNote {
  timeMs: number;
  midi: number;
  pitchName: string;
}

export interface TempoRunSummary {
  id?: number;
  timestamp: number;
  mode: 'wait' | 'tempo';
  sourceKind: TestModeKind;
  sourceTitle: string;
  keyName: string;
  pattern?: WordsPattern | 'quote';
  staff?: StaffMode;
  range?: WordsRange;
  keyPool?: KeyPoolMode;
  hintsUsed?: boolean;
  roadmapStepId?: string;
  trainingMode?: boolean;
  bpm: number;
  nativeBpm: number;
  wBeat: number;
  wTargetBefore: number;
  wTargetAfter: number;
  scoreRun: number; // S_run in [0, 1]
  pitchAccuracy: number; // matched / total
  rhythmAccuracy?: number; // timing + hold fidelity independent of accidental pitch misses
  meanDeltaMs: number; // signed mean dt
  jitterMs: number; // std dev of dt
  medianLatencyMs: number; // Wait Mode median elapsedMs
  npm: number; // notes per minute
  eps: number; // events per second
  totalNotes: number;
  matchedNotes: number;
  missedNotes: number;
  extraNotes: number;
  holdAccuracy?: number; // 0..1 note-duration sustain faithfulness in Tempo Mode
  shortReleasesCount?: number;
  dynamicContrastScore?: number; // 0..1 when score has marked dynamics and MIDI input has velocity
  adaptiveAction: 'up' | 'steady' | 'down' | 'manual' | 'wait';
  eventDetails: Array<{
    eventIndex: number;
    beatPos: number;
    pitches: number[];
    latencyMs?: number;
    misses?: number;
    meanDeltaMs?: number | null;
    score?: number;
    missedCount?: number;
  }>;
}

export interface RegressionResult {
  sampleCount: number;
  beta0: number; // baseline single-note latency in ms
  rawBetas: [number, number, number, number, number]; // [b0, b1, b2, b3, b4]
  normalizedWeights: WeightParams;
  rSquared: number;
  featureCounts: {
    polyphonyEvents: number;
    bothHandsEvents: number;
    accidentalEvents: number;
    leapEvents: number;
  };
  warnings: string[];
}

export type PianoVoiceId =
  | 'concert-grand'
  | 'bright-piano'
  | 'electric-piano'
  | 'fm-epiano'
  | 'harpsichord'
  | 'jazz-organ'
  | 'chiptune';

export interface AppSettings {
  wTarget: number; // legacy/analysis density target
  targetBpm: number; // 0 = Wait Mode; > 0 = exact Tempo Mode BPM (40..180)
  lockOriginalTempo?: boolean; // when true, Tempo Mode tracks each piece's native BPM
  manualOverdrive: boolean;
  autoScale: boolean;
  consecutiveHighRuns: number;
  useCalibratedWeights: boolean;
  calibratedWeights: WeightParams | null;
  chordGraceMs: number; // default 70
  missPenaltyLambdaMs: number; // default 300
  latencyCapTMaxMs: number; // default 5000
  powerMeanP: number; // default 2.5
  matchWindowMs: number; // default 150
  extraNoteGamma: number; // default 0.5
  calibrationOffsetMs: number; // audio/MIDI offset
  synthEnabled: boolean;
  pianoVoice?: PianoVoiceId;
  metronomeEnabled: boolean;
  autoStartTempo?: boolean;
  sheetTheme: 'dark' | 'paper';
  showVirtualKeyboard: boolean;
  qwertyEnabled: boolean;
  showKeyHints: boolean;
  showWeightOverlay: boolean;
  restartMidiNote: number | null; // e.g. lowest A0=21 or C2=36, or null
  restartMidiCC: number | null; // e.g. transport button CC
}

export interface PracticeTelemetryStats {
  totalPracticeMs: number;
  testsStarted: number;
  testsFinished: number;
}

export type CoreSkillId =
  | 'treble-clef'
  | 'bass-clef'
  | 'rhythm-pulse'
  | 'subdivisions'
  | 'key-signatures'
  | 'accidentals'
  | 'harmonic-shapes'
  | 'arpeggios-leaps'
  | 'two-hand-sync'
  | 'cold-repertoire';

export type CorpusFolderId =
  | 'method-etudes'
  | 'baroque-classical'
  | 'romantic-lyric'
  | 'video-games'
  | 'film-anime'
  | 'jazz-rag-blues'
  | 'custom';

export type CorpusDifficultyTier = 1 | 2 | 3 | 4 | 5;

export interface CorpusPiece {
  id: string;
  title: string;
  composer: string;
  difficultyLabel: string;
  folder?: CorpusFolderId;
  difficultyTier?: CorpusDifficultyTier;
  difficultyTierLabel?: string;
  difficultyScore?: number;
  wBeat?: number;
  skills?: CoreSkillId[];
  focusTags?: string[];
  practiceSummary?: string;
  rangeLabel?: string;
  pitchSpanSemitones?: number;
  fullScoreUrl?: string;
  isFullScore?: boolean;
  fullMeasuresCount?: number;
  scoreOrigin?: string;
  keyName: string;
  timeSignature: string;
  nativeBpm: number;
  measuresCount: number;
  musicXml: string;
  isBuiltIn: boolean;
}
