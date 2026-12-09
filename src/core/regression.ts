import { DEFAULT_WEIGHT_PARAMS } from './difficultyEngine';
import { RegressionResult, WaitEventLog, WeightParams } from './types';

/**
 * Self-Calibrating Non-Negative Linear Regression with Huber IRLS loss (Pages 26-27):
 * y_i = b0 + b1*(N_i - 1) + b2*I_both + b3*A_i + b4*max(0, Delta_i - 7)
 * Normalized by b0 so single-note weight remains 1.0.
 */
export function fitSelfCalibratingWeights(
  logs: WaitEventLog[],
  options?: {
    huberDeltaMs?: number;
    ridgePriorStrength?: number;
    maxIterations?: number;
  }
): RegressionResult | null {
  if (logs.length < 15) {
    return null;
  }

  const maxHuberDelta = options?.huberDeltaMs ?? 500;
  const ridgeStrength = options?.ridgePriorStrength ?? 2.0; // gentle prior toward defaults when sparse
  const maxIter = options?.maxIterations ?? 40;

  const n = logs.length;
  const X: number[][] = [];
  const y: number[] = [];

  let polyphonyEvents = 0;
  let bothHandsEvents = 0;
  let accidentalEvents = 0;
  let leapEvents = 0;

  for (const log of logs) {
    const f1 = Math.max(0, log.N - 1);
    const f2 = log.bothHands ? 1 : 0;
    const f3 = Math.max(0, log.A);
    const f4 = Math.max(0, log.leap - 7);

    if (f1 > 0) polyphonyEvents++;
    if (f2 > 0) bothHandsEvents++;
    if (f3 > 0) accidentalEvents++;
    if (f4 > 0) leapEvents++;

    X.push([1, f1, f2, f3, f4]);
    y.push(log.penalizedMs);
  }

  const singleNoteYs = logs
    .filter((l) => l.N === 1 && l.bothHands === 0 && l.A === 0 && l.leap <= 7)
    .map((l) => l.penalizedMs)
    .sort((a, b) => a - b);
  const sortedY = [...y].sort((a, b) => a - b);
  const medianY = sortedY[Math.floor(sortedY.length / 2)] ?? 450;
  const meanY = y.reduce((a, b) => a + b, 0) / n;
  const baselineInit = Math.max(
    120,
    Math.min(
      2500,
      singleNoteYs.length > 0
        ? singleNoteYs[Math.floor(singleNoteYs.length / 2)]
        : medianY * 0.8
    )
  );

  // Initial beta using defaults scaled by baselineInit
  let beta: [number, number, number, number, number] = [
    baselineInit,
    baselineInit * DEFAULT_WEIGHT_PARAMS.polyphony,
    baselineInit * DEFAULT_WEIGHT_PARAMS.bothHands,
    baselineInit * DEFAULT_WEIGHT_PARAMS.accidental,
    baselineInit * DEFAULT_WEIGHT_PARAMS.leap,
  ];

  // Prior target in ms (for gentle stabilization on features with very few samples)
  const priorTarget = [...beta];

  const sampleWeights = new Array<number>(n).fill(1);

  for (let iter = 0; iter < maxIter; iter++) {
    // 1. Compute adaptive MAD scale + Huber IRLS sample weights
    const absResiduals: number[] = [];
    for (let i = 0; i < n; i++) {
      const pred = dot5(X[i], beta);
      absResiduals.push(Math.abs(y[i] - pred));
    }
    const sortedAbs = [...absResiduals].sort((a, b) => a - b);
    const mad = sortedAbs[Math.floor(sortedAbs.length / 2)] ?? 100;
    const sigma = Math.max(60, 1.4826 * mad);
    const huberDelta = Math.min(maxHuberDelta, Math.max(120, 1.345 * sigma));

    if (iter < Math.floor(maxIter / 2)) {
      for (let i = 0; i < n; i++) {
        const resid = absResiduals[i];
        sampleWeights[i] = resid <= huberDelta ? 1 : huberDelta / resid;
      }
    } else {
      const c = Math.max(300, 4.685 * sigma);
      for (let i = 0; i < n; i++) {
        const u = absResiduals[i] / c;
        sampleWeights[i] = u >= 1 ? 0 : Math.pow(1 - u * u, 2);
      }
    }

    // 2. Solve weighted ridge-regularized NNLS via projected coordinate descent
    // Minimize sum_i w_i (x_i^T b - y_i)^2 + sum_{k=1..4} lambda_k (b_k - prior_k)^2 subject to b >= 0, b_0 >= 80
    for (let cd = 0; cd < 80; cd++) {
      for (let j = 0; j < 5; j++) {
        let num = 0;
        let den = 0;
        for (let i = 0; i < n; i++) {
          const xij = X[i][j];
          if (xij === 0) continue;
          const wi = sampleWeights[i];
          if (wi === 0) continue;
          let residualWithoutJ = y[i];
          for (let k = 0; k < 5; k++) {
            if (k !== j) residualWithoutJ -= X[i][k] * beta[k];
          }
          num += wi * xij * residualWithoutJ;
          den += wi * xij * xij;
        }

        if (j > 0) {
          num += ridgeStrength * priorTarget[j];
          den += ridgeStrength;
        }

        const updated = den > 1e-9 ? num / den : beta[j];
        if (j === 0) {
          beta[0] = Math.max(80, updated);
        } else {
          beta[j] = Math.max(0, updated);
        }
      }
    }

    // Update prior target gently toward current beta0-scaled defaults
    priorTarget[1] = beta[0] * DEFAULT_WEIGHT_PARAMS.polyphony;
    priorTarget[2] = beta[0] * DEFAULT_WEIGHT_PARAMS.bothHands;
    priorTarget[3] = beta[0] * DEFAULT_WEIGHT_PARAMS.accidental;
    priorTarget[4] = beta[0] * DEFAULT_WEIGHT_PARAMS.leap;
  }

  const b0 = Math.max(80, beta[0]);
  const normalizedWeights: WeightParams = {
    polyphony: round3(
      polyphonyEvents >= 3 ? beta[1] / b0 : DEFAULT_WEIGHT_PARAMS.polyphony
    ),
    bothHands: round3(
      bothHandsEvents >= 3 ? beta[2] / b0 : DEFAULT_WEIGHT_PARAMS.bothHands
    ),
    accidental: round3(
      accidentalEvents >= 3 ? beta[3] / b0 : DEFAULT_WEIGHT_PARAMS.accidental
    ),
    leap: round3(leapEvents >= 3 ? beta[4] / b0 : DEFAULT_WEIGHT_PARAMS.leap),
  };

  // Compute pseudo-R^2
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const pred = dot5(X[i], beta);
    ssRes += Math.pow(y[i] - pred, 2);
    ssTot += Math.pow(y[i] - meanY, 2);
  }
  const rSquared = ssTot > 1e-9 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;

  const warnings: string[] = [];
  if (n < 60) {
    warnings.push(`Only ${n} events logged (60+ recommended for stable calibration).`);
  }
  if (polyphonyEvents < 3) {
    warnings.push('Too few chord events — keeping default polyphony weight.');
  }
  if (bothHandsEvents < 3) {
    warnings.push('Too few two-hand events — keeping default bimanual weight.');
  }
  if (accidentalEvents < 3) {
    warnings.push('Too few accidental events — keeping default accidental weight.');
  }
  if (leapEvents < 3) {
    warnings.push('Too few leap (>7st) events — keeping default leap weight.');
  }

  return {
    sampleCount: n,
    beta0: Math.round(b0),
    rawBetas: [
      Math.round(beta[0]),
      Math.round(beta[1]),
      Math.round(beta[2]),
      Math.round(beta[3]),
      Math.round(beta[4]),
    ],
    normalizedWeights,
    rSquared: round3(rSquared),
    featureCounts: {
      polyphonyEvents,
      bothHandsEvents,
      accidentalEvents,
      leapEvents,
    },
    warnings,
  };
}

function dot5(a: number[], b: number[]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] + a[4] * b[4];
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}
