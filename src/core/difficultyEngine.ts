import {
  DifficultyAnalysis,
  OnsetEvent,
  ParsedScore,
  SolvedTempo,
  WeightParams,
} from './types';

export const DEFAULT_WEIGHT_PARAMS: WeightParams = {
  polyphony: 0.35,
  bothHands: 0.5,
  accidental: 0.3,
  leap: 0.05,
};

export const W_MIN = 0.35;
export const W_MAX_AUTO = 6.0;

/**
 * Compute cognitive + motor weight w(e_i) for a single onset event:
 * w(e_i) = 1 + w_poly*(N_i - 1) + w_both*I_both + w_acc*A_i + w_leap*max(0, Delta_i - 7)
 */
export function computeEventWeight(
  event: OnsetEvent,
  params: WeightParams = DEFAULT_WEIGHT_PARAMS
): number {
  const polyTerm = params.polyphony * Math.max(0, event.N - 1);
  const bothTerm = params.bothHands * event.bothHands;
  const accTerm = params.accidental * event.A;
  const leapTerm = params.leap * Math.max(0, event.leap - 7);
  return 1 + polyTerm + bothTerm + accTerm + leapTerm;
}

/**
 * Compute per-measure weight densities d_1..d_m and Power Mean W_beat (default p = 2.5)
 * across the score slice.
 */
export function analyzeScoreDifficulty(
  score: ParsedScore,
  params: WeightParams = DEFAULT_WEIGHT_PARAMS,
  powerMeanP = 2.5
): DifficultyAnalysis {
  const eventWeights = score.events.map((e) => computeEventWeight(e, params));

  // Bucket event weights per measure into local density d_j (weight per beat)
  const measureWeightSums = new Array<number>(score.measures.length).fill(0);
  score.events.forEach((ev, idx) => {
    if (ev.measureIndex >= 0 && ev.measureIndex < measureWeightSums.length) {
      measureWeightSums[ev.measureIndex] += eventWeights[idx];
    }
  });

  const measureDensities = score.measures.map((m, idx) => {
    const beats = Math.max(0.25, m.durationBeats);
    return measureWeightSums[idx] / beats;
  });

  // Only include non-zero measures if some measures are pure full rests?
  // Using all measures preserves rest breathing room while Power Mean emphasizes dense bars.
  const m = measureDensities.length;
  const totalWeight = eventWeights.reduce((acc, w) => acc + w, 0);
  const meanDensity =
    m > 0 ? measureDensities.reduce((acc, d) => acc + d, 0) / m : 0;
  const peakDensity = m > 0 ? Math.max(...measureDensities) : 0;

  let wBeat = 0;
  if (m > 0) {
    const p = Math.max(1, powerMeanP);
    const sumPow = measureDensities.reduce((acc, d) => acc + Math.pow(d, p), 0);
    wBeat = Math.pow(sumPow / m, 1 / p);
  }

  return {
    eventWeights,
    measureDensities,
    wBeat,
    meanDensity,
    peakDensity,
    totalWeight,
  };
}

/**
 * Solve steady playback BPM from Target Weight per Second (W_target) and W_beat:
 * BPM = min(BPM_native, (60 * W_target) / W_beat) unless manual overdrive is enabled.
 */
export function solveBpmFromTarget(
  wTarget: number,
  wBeat: number,
  nativeBpm: number,
  allowOverdrive = false
): SolvedTempo {
  const safeNative = Math.max(20, nativeBpm || 100);
  if (wTarget <= 0) {
    return {
      isWaitMode: true,
      bpm: safeNative,
      nativeBpm: safeNative,
      percentOfNative: 100,
      isOverdrive: false,
      wTarget: 0,
      wBeat,
    };
  }

  const effectiveWBeat = Math.max(0.15, wBeat);
  const rawBpm = (60 * wTarget) / effectiveWBeat;
  const maxBpm = allowOverdrive ? safeNative * 2 : safeNative;
  const clampedBpm = Math.max(20, Math.min(maxBpm, Math.round(rawBpm)));
  const percentOfNative = Math.round((clampedBpm / safeNative) * 100);

  return {
    isWaitMode: false,
    bpm: clampedBpm,
    nativeBpm: safeNative,
    percentOfNative,
    isOverdrive: clampedBpm > safeNative,
    wTarget,
    wBeat,
  };
}

/**
 * Compute the W_target value at which this specific score reaches 100% native tempo.
 */
export function nativeThresholdWTarget(
  wBeat: number,
  nativeBpm: number
): number {
  return (Math.max(20, nativeBpm) * Math.max(0.15, wBeat)) / 60;
}

export interface AdaptiveUpdateResult {
  nextWTarget: number;
  nextStreak: number;
  action: 'up' | 'steady' | 'down' | 'manual';
}

/**
 * Conservative asymmetric adaptive slider update rule (Page 29):
 * - S_run >= 0.90 for 2 consecutive runs -> W_target *= 1.03
 * - 0.75 <= S_run < 0.90 -> hold steady
 * - S_run < 0.75 -> W_target *= 0.96
 */
export function computeAdaptiveWTargetUpdate(
  currentWTarget: number,
  scoreRun: number,
  consecutiveHighRuns: number,
  autoScaleEnabled: boolean,
  wMin = W_MIN,
  wMax = W_MAX_AUTO
): AdaptiveUpdateResult {
  if (!autoScaleEnabled || currentWTarget <= 0) {
    return {
      nextWTarget: currentWTarget,
      nextStreak: consecutiveHighRuns,
      action: 'manual',
    };
  }

  if (scoreRun >= 0.9) {
    const newStreak = consecutiveHighRuns + 1;
    if (newStreak >= 2) {
      const bumped = Math.min(
        wMax,
        Math.round(currentWTarget * 1.03 * 1000) / 1000
      );
      return {
        nextWTarget: Math.max(wMin, bumped),
        nextStreak: 0,
        action: 'up',
      };
    }
    return {
      nextWTarget: currentWTarget,
      nextStreak: newStreak,
      action: 'steady',
    };
  }

  if (scoreRun < 0.75) {
    const eased = Math.max(
      wMin,
      Math.round(currentWTarget * 0.96 * 1000) / 1000
    );
    return {
      nextWTarget: eased,
      nextStreak: 0,
      action: 'down',
    };
  }

  return {
    nextWTarget: currentWTarget,
    nextStreak: 0,
    action: 'steady',
  };
}
