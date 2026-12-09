import { TempoRunSummary } from './types';

export type EloModeCategory = 'tempo' | 'rhythm' | 'wait';

export interface EloPoint {
  index: number;
  run: TempoRunSummary;
  mode: EloModeCategory;
  isCrossUpdate: boolean;
  weightFactor: number;
  eloBefore: number;
  eloAfter: number;
  delta: number;
  taskRating: number;
  expectedScore: number;
  actualScore: number;
  cappedByCeiling: boolean;
}

export interface TempoEloSummary {
  mode: EloModeCategory;
  currentElo: number;
  peakElo: number;
  startElo: number;
  recentDelta: number; // change across last 5 updates (or all if < 5)
  rankTitle: string;
  ratedRunsCount: number;
  directRunsCount: number;
  points: EloPoint[];
  pointByRunRef: Map<TempoRunSummary, EloPoint>;
}

export interface RunEloImpact {
  tempo?: EloPoint;
  rhythm?: EloPoint;
  wait?: EloPoint;
}

export interface ThreeEloBundle {
  tempo: TempoEloSummary;
  rhythm: TempoEloSummary;
  wait: TempoEloSummary;
  impactByRunRef: Map<TempoRunSummary, RunEloImpact>;
}

const ELO_START = 600;
const ELO_MIN = 300;
const LOGISTIC_SCALE = 160;
// Anchor E(R_player = R_task) = 0.80 so passing (~92-94%) sits ~160 Elo above R_task
const ANCHOR_SHIFT = Math.log(4);
// FIDE-style ceiling: no positive Elo farming gain once player sits >= +260 above task difficulty
const FARM_TAPER_START = 120;
const FARM_CEILING_GAP = 260;

const RANGE_RATING_BONUS: Record<string, number> = {
  '5key': 0,
  '1oct': 60,
  '2oct': 130,
  full: 210,
};

const RANGE_LATENCY_MS: Record<string, number> = {
  '5key': 0,
  '1oct': 160,
  '2oct': 320,
  full: 500,
};

const ELO_RANKS: Array<{ min: number; title: string }> = [
  { min: 1900, title: 'Maestro' },
  { min: 1650, title: 'Virtuoso Reader' },
  { min: 1400, title: 'Repertoire Adept' },
  { min: 1200, title: 'Harmonic Reader' },
  { min: 1000, title: 'Fluent Player' },
  { min: 800, title: 'Steady Builder' },
  { min: 600, title: 'Beat Keeper' },
  { min: 0, title: 'Apprentice' },
];

export function getEloRankTitle(elo: number): string {
  for (const tier of ELO_RANKS) {
    if (elo >= tier.min) return tier.title;
  }
  return 'Apprentice';
}

export function getRunCategory(run: TempoRunSummary): EloModeCategory {
  if (run.mode === 'wait') return 'wait';
  if (run.pattern === 'cadence') return 'rhythm';
  return 'tempo';
}

/**
 * Reconstructs pure rhythm+hold fidelity on a Tempo run:
 * uses explicit `rhythmAccuracy` if logged, else reconstructs from matched `eventDetails` timing scores.
 */
export function getRunRhythmScore(run: TempoRunSummary): number {
  if (run.mode === 'wait') return 0;
  if (run.pattern === 'cadence') return clamp01(run.scoreRun);
  if (run.rhythmAccuracy !== undefined) return clamp01(run.rhythmAccuracy);

  const matchedScores = run.eventDetails
    .filter((d) => d.meanDeltaMs !== null && d.score !== undefined)
    .map((d) => d.score!);
  if (matchedScores.length > 0) {
    const meanMatched =
      matchedScores.reduce((a, b) => a + b, 0) / matchedScores.length;
    const coverage = clamp01(run.pitchAccuracy);
    return clamp01(meanMatched * (0.75 + 0.25 * coverage));
  }
  return clamp01(run.scoreRun);
}

/**
 * Computes Wait Mode performance score in [0, 1] blending pitch accuracy (62%) and
 * sight-reading decoding speed (38%).
 * Includes two safeguards:
 * - Calm-learner guard: if pitchAccuracy >= 90%, slow careful reading floors speed credit at 0.52
 * - Anti-spam gate: if pitchAccuracy < 85%, random fast mashing cannot inflate speed credit
 */
export function getWaitPerformanceScore(run: TempoRunSummary): {
  score: number;
  calmSlowLearner: boolean;
} {
  const pa = clamp01(run.pitchAccuracy);
  const wBeat = Math.max(0.55, run.wBeat || 1.0);
  const rangeBonusMs = RANGE_LATENCY_MS[run.range ?? 'full'] ?? 0;
  const staffBonusMs = run.staff === 'grand' ? 220 : 0;
  const expectedMs = 420 + 380 * wBeat + rangeBonusMs + staffBonusMs;

  if (run.mode === 'tempo') {
    // Under Tempo clock cap, evaluate pitch decoding fluency at NPM without cliffing on 60 BPM pacing.
    // Smoothly account for extra-note spam while keeping clean slow-paced runs fairly credited.
    const total = Math.max(1, run.totalNotes || 1);
    const extraRatio = Math.max(0, run.extraNotes || 0) / total;
    const cleanPitch = clamp01(pa / (1 + 0.35 * extraRatio));
    const effMs = Math.max(220, 60000 / Math.max(15, run.npm || 60));
    const rawSpd = 1 / (1 + Math.pow(effMs / expectedMs, 1.25));
    const cappedFloor = 0.68 * cleanPitch;
    const adjSpd = Math.max(cappedFloor, rawSpd * cleanPitch);
    return {
      score: clamp01(0.68 * cleanPitch + 0.32 * adjSpd),
      calmSlowLearner: false,
    };
  }

  const medMs = Math.max(200, run.medianLatencyMs || 900);
  const rawSpd = 1 / (1 + Math.pow(medMs / expectedMs, 1.35));
  const calmSlowLearner = pa >= 0.9 && medMs > 2500;
  const adjSpd = pa >= 0.9 ? Math.max(0.52, rawSpd) : rawSpd * pa * pa;
  return {
    score: clamp01(0.62 * pa + 0.38 * adjSpd),
    calmSlowLearner,
  };
}

export function computeTempoTaskRating(run: TempoRunSummary): number {
  const bpm = Math.max(30, run.bpm || 60);
  const wBeat = Math.max(0.55, run.wBeat || 1.0);
  const rangeBonus = RANGE_RATING_BONUS[run.range ?? 'full'] ?? 0;
  const staffBonus = run.staff === 'grand' ? 75 : 0;
  const keyBonus =
    run.keyPool === 'all12' ? 85 : run.keyPool === 'easy' ? 35 : 0;
  const quoteBonus = run.sourceKind === 'quotes' ? 45 : 0;
  const hintPenalty = run.hintsUsed ? -110 : 0;

  return Math.round(
    Math.max(
      450,
      800 +
        340 * Math.log2(bpm / 60) +
        380 * Math.log2(wBeat) +
        rangeBonus +
        staffBonus +
        keyBonus +
        quoteBonus +
        hintPenalty
    )
  );
}

export function computeRhythmTaskRating(run: TempoRunSummary): number {
  const bpm = Math.max(30, run.bpm || 60);
  const hasSubdivision =
    (run.eps ?? 1) > (bpm / 60) * 1.05 || (run.wBeat ?? 1) > 1.05;
  const isDedicatedCadence = run.pattern === 'cadence';
  const staffBonus = run.staff === 'grand' ? 45 : 0;
  const hintPenalty = run.hintsUsed ? -80 : 0;
  return Math.round(
    Math.max(
      450,
      740 +
        340 * Math.log2(bpm / 60) +
        (hasSubdivision ? 95 : isDedicatedCadence ? 25 : 0) +
        staffBonus +
        hintPenalty
    )
  );
}

export function computeWaitTaskRating(run: TempoRunSummary): number {
  const wBeat = Math.max(0.55, run.wBeat || 1.0);
  const rangeBonus = RANGE_RATING_BONUS[run.range ?? 'full'] ?? 0;
  const staffBonus = run.staff === 'grand' ? 85 : 0;
  const keyBonus =
    run.keyPool === 'all12' ? 85 : run.keyPool === 'easy' ? 35 : 0;
  const quoteBonus = run.sourceKind === 'quotes' ? 45 : 0;
  const hintPenalty = run.hintsUsed ? -110 : 0;

  return Math.round(
    Math.max(
      450,
      760 +
        360 * Math.log2(wBeat) +
        rangeBonus +
        staffBonus +
        keyBonus +
        quoteBonus +
        hintPenalty
    )
  );
}

export function expectedEloScore(playerElo: number, taskRating: number): number {
  const z = ANCHOR_SHIFT + (playerElo - taskRating) / LOGISTIC_SCALE;
  return 1 / (1 + Math.exp(-z));
}

function stepTrackElo(params: {
  eloBefore: number;
  taskRating: number;
  actualScore: number;
  updateIdx: number;
  run: TempoRunSummary;
  mode: EloModeCategory;
  weightFactor: number;
  calmSlowLearner?: boolean;
}): { nextElo: number; point: EloPoint } {
  const {
    eloBefore,
    taskRating,
    actualScore,
    updateIdx,
    run,
    mode,
    weightFactor,
    calmSlowLearner = false,
  } = params;

  const exp = expectedEloScore(eloBefore, taskRating);
  const baseK = updateIdx < 8 ? 42 : updateIdx < 20 ? 30 : 24;
  const noteConfidence = Math.min(1, Math.max(0.25, (run.totalNotes || 24) / 24));
  const hintMult = run.hintsUsed ? 0.5 : 1.0;
  const slowCalmMult = calmSlowLearner ? 0.55 : 1.0;

  let delta =
    baseK *
    noteConfidence *
    hintMult *
    slowCalmMult *
    weightFactor *
    (actualScore - exp);

  // Hard FIDE-style farming ceiling: gains taper smoothly to 0 once +260 Elo above drill, while slips still hurt
  const gap = eloBefore - taskRating;
  let cappedByCeiling = false;
  if (delta > 0 && gap >= FARM_CEILING_GAP) {
    delta = 0;
    cappedByCeiling = true;
  } else if (delta > 0 && gap > FARM_TAPER_START) {
    const ceilingMult = Math.max(
      0,
      1 - (gap - FARM_TAPER_START) / (FARM_CEILING_GAP - FARM_TAPER_START)
    );
    delta *= ceilingMult;
    if (gap + delta >= FARM_CEILING_GAP) {
      delta = Math.max(0, taskRating + FARM_CEILING_GAP - eloBefore);
      cappedByCeiling = true;
    } else if (delta < 0.25) {
      // Flatline cleanly once tapered marginal gain falls below 0.25 Elo
      delta = 0;
      cappedByCeiling = true;
    }
  }

  const nextElo = Math.max(ELO_MIN, eloBefore + delta);
  const point: EloPoint = {
    index: updateIdx,
    run,
    mode,
    isCrossUpdate: weightFactor < 0.99,
    weightFactor,
    eloBefore,
    eloAfter: Math.round(nextElo),
    delta: Math.round(delta * 10) / 10,
    taskRating,
    expectedScore: exp,
    actualScore,
    cappedByCeiling,
  };
  return { nextElo, point };
}

function finalizeTrack(
  mode: EloModeCategory,
  elo: number,
  peak: number,
  directRunsCount: number,
  points: EloPoint[]
): TempoEloSummary {
  const currentElo = points.length > 0 ? Math.round(elo) : ELO_START;
  const peakElo = points.length > 0 ? Math.round(peak) : ELO_START;
  const lookbackStart =
    points.length > 5 ? points[points.length - 6].eloAfter : ELO_START;
  const recentDelta = points.length > 0 ? currentElo - lookbackStart : 0;
  const pointByRunRef = new Map<TempoRunSummary, EloPoint>();
  for (const pt of points) {
    pointByRunRef.set(pt.run, pt);
  }
  return {
    mode,
    currentElo,
    peakElo,
    startElo: ELO_START,
    recentDelta,
    rankTitle: getEloRankTitle(currentElo),
    ratedRunsCount: points.length,
    directRunsCount,
    points,
    pointByRunRef,
  };
}

/**
 * Computes all 3 independent Elos (`Tempo`, `Rhythm`, `Wait`) chronologically:
 * - Wait runs update Wait Elo (1.0x)
 * - Rhythm runs (cadence pattern) update Rhythm Elo (1.0x)
 * - Tempo runs update ALL 3 simultaneously: Tempo (1.0x), Rhythm (0.6x), Wait (0.5x)
 */
export function computeAllElos(runs: TempoRunSummary[]): ThreeEloBundle {
  const sorted = runs.slice().sort((a, b) => a.timestamp - b.timestamp);

  let tempoElo = ELO_START;
  let tempoPeak = ELO_START;
  const tempoPts: EloPoint[] = [];
  let tempoDirect = 0;

  let rhythmElo = ELO_START;
  let rhythmPeak = ELO_START;
  const rhythmPts: EloPoint[] = [];
  let rhythmDirect = 0;

  let waitElo = ELO_START;
  let waitPeak = ELO_START;
  const waitPts: EloPoint[] = [];
  let waitDirect = 0;

  const impactByRunRef = new Map<TempoRunSummary, RunEloImpact>();

  for (const run of sorted) {
    const cat = getRunCategory(run);
    const impact: RunEloImpact = {};

    if (cat === 'wait') {
      const waitPerf = getWaitPerformanceScore(run);
      const { nextElo, point } = stepTrackElo({
        eloBefore: waitElo,
        taskRating: computeWaitTaskRating(run),
        actualScore: waitPerf.score,
        updateIdx: waitPts.length,
        run,
        mode: 'wait',
        weightFactor: 1.0,
        calmSlowLearner: waitPerf.calmSlowLearner,
      });
      waitElo = nextElo;
      if (waitElo > waitPeak) waitPeak = waitElo;
      waitDirect += 1;
      waitPts.push(point);
      impact.wait = point;
    } else if (cat === 'rhythm') {
      const { nextElo, point } = stepTrackElo({
        eloBefore: rhythmElo,
        taskRating: computeRhythmTaskRating(run),
        actualScore: clamp01(run.scoreRun),
        updateIdx: rhythmPts.length,
        run,
        mode: 'rhythm',
        weightFactor: 1.0,
      });
      rhythmElo = nextElo;
      if (rhythmElo > rhythmPeak) rhythmPeak = rhythmElo;
      rhythmDirect += 1;
      rhythmPts.push(point);
      impact.rhythm = point;
    } else {
      // Tempo Mode run updates Tempo (1.0x), Rhythm (0.6x), and Wait (0.5x)
      const tStep = stepTrackElo({
        eloBefore: tempoElo,
        taskRating: computeTempoTaskRating(run),
        actualScore: clamp01(run.scoreRun),
        updateIdx: tempoPts.length,
        run,
        mode: 'tempo',
        weightFactor: 1.0,
      });
      tempoElo = tStep.nextElo;
      if (tempoElo > tempoPeak) tempoPeak = tempoElo;
      tempoDirect += 1;
      tempoPts.push(tStep.point);
      impact.tempo = tStep.point;

      const rawRhythmScore = getRunRhythmScore(run);
      const total = Math.max(1, run.totalNotes || 1);
      const extraRatio = Math.max(0, run.extraNotes || 0) / total;
      const rhythmCrossScore = clamp01(rawRhythmScore / (1 + 0.5 * extraRatio));
      const rStep = stepTrackElo({
        eloBefore: rhythmElo,
        taskRating: computeRhythmTaskRating(run),
        actualScore: rhythmCrossScore,
        updateIdx: rhythmPts.length,
        run,
        mode: 'rhythm',
        weightFactor: 0.6,
      });
      rhythmElo = rStep.nextElo;
      if (rhythmElo > rhythmPeak) rhythmPeak = rhythmElo;
      rhythmPts.push(rStep.point);
      impact.rhythm = rStep.point;

      const wPerf = getWaitPerformanceScore(run);
      const wStep = stepTrackElo({
        eloBefore: waitElo,
        taskRating: computeWaitTaskRating(run),
        actualScore: wPerf.score,
        updateIdx: waitPts.length,
        run,
        mode: 'wait',
        weightFactor: 0.5,
      });
      waitElo = wStep.nextElo;
      if (waitElo > waitPeak) waitPeak = waitElo;
      waitPts.push(wStep.point);
      impact.wait = wStep.point;
    }

    impactByRunRef.set(run, impact);
  }

  return {
    tempo: finalizeTrack('tempo', tempoElo, tempoPeak, tempoDirect, tempoPts),
    rhythm: finalizeTrack(
      'rhythm',
      rhythmElo,
      rhythmPeak,
      rhythmDirect,
      rhythmPts
    ),
    wait: finalizeTrack('wait', waitElo, waitPeak, waitDirect, waitPts),
    impactByRunRef,
  };
}

/**
 * Convenience accessor preserving single-track Tempo Elo callers.
 */
export function computeTempoEloHistory(runs: TempoRunSummary[]): TempoEloSummary {
  return computeAllElos(runs).tempo;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
