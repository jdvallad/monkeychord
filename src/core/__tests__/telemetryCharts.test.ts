import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { PostRunView } from '../../components/PostRunView';
import { TelemetryProgressCharts } from '../../components/TelemetryProgressCharts';
import {
  computeAllElos,
  computeRhythmTaskRating,
  computeTempoTaskRating,
  computeWaitTaskRating,
  expectedEloScore,
  getWaitPerformanceScore,
} from '../eloEngine';
import {
  buildBackupPayload,
  parseBackupPayload,
  shouldPreferRepoBackup,
} from '../../services/storage';
import { TempoRunSummary, WaitEventLog } from '../types';

(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function makeRun(
  idx: number,
  mode: 'wait' | 'tempo' | 'rhythm',
  npm: number,
  acc: number,
  wTarget: number,
  medianLatencyMs = 850,
  overrides: Partial<TempoRunSummary> = {}
): TempoRunSummary {
  const isRhythm = mode === 'rhythm';
  const storedMode = isRhythm ? 'tempo' : mode;
  return {
    id: idx,
    timestamp: 1700000000000 + idx * 60000,
    mode: storedMode,
    sourceKind: 'words',
    sourceTitle: `Drill #${idx}`,
    keyName: 'C Major',
    pattern: isRhythm ? 'cadence' : 'notes',
    bpm: mode === 'wait' ? 0 : 90,
    nativeBpm: 100,
    wBeat: 1.2,
    wTargetBefore: wTarget,
    wTargetAfter: wTarget,
    scoreRun: acc,
    pitchAccuracy: isRhythm ? 1 : acc,
    rhythmAccuracy: mode === 'wait' ? 0 : acc,
    holdAccuracy: mode === 'wait' ? undefined : 0.9,
    meanDeltaMs: 12,
    jitterMs: 25,
    medianLatencyMs,
    npm,
    eps: npm / 60,
    totalNotes: 16,
    matchedNotes: 15,
    missedNotes: 1,
    extraNotes: 0,
    adaptiveAction: mode === 'wait' ? 'wait' : 'up',
    eventDetails: [],
    ...overrides,
  };
}

describe('TelemetryProgressCharts & 3-Elo Engine', () => {
  it('renders 4 uncluttered Telemetry tabs (Flow, Rhythm, Note, All 3 Elos) with toggles', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    // 1) Empty state
    act(() => {
      root.render(
        React.createElement(TelemetryProgressCharts, { runs: [], waitLogs: [] })
      );
    });
    expect(container.textContent).toContain('Flow Mode Progress');
    expect(container.textContent).toContain('Complete a paced');

    // 2) Populated mixed Note, Rhythm, Flow runs
    const runs: TempoRunSummary[] = [
      makeRun(1, 'wait', 42, 0.92, 0, 1100),
      makeRun(2, 'wait', 56, 0.95, 0, 780),
      makeRun(3, 'rhythm', 60, 0.9, 1.0, 0),
      makeRun(4, 'tempo', 72, 0.91, 1.2, 0),
      makeRun(5, 'tempo', 84, 0.96, 1.35, 0),
    ];
    const waitLogs: WaitEventLog[] = [];

    act(() => {
      root.render(
        React.createElement(TelemetryProgressCharts, { runs, waitLogs })
      );
    });

    // Default tab is Flow
    expect(
      container.querySelector('svg[aria-label="Flow progress chart"]')
    ).toBeTruthy();
    expect(
      container.querySelector('svg[aria-label="Flow mode BPM progression chart"]')
    ).toBeTruthy();
    expect(container.textContent).toContain('90 BPM · 96% latest');
    expect(container.textContent).toContain('84 NPM');
    expect(container.textContent).toContain('(+12)');

    // Metric toggle pills on Flow tab
    const speedBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Speed (NPM)')
    ) as HTMLButtonElement;
    const tempoAccBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Flow Acc %')
    ) as HTMLButtonElement;
    const smoothBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Smooth Trend')
    ) as HTMLButtonElement;
    expect(speedBtn.getAttribute('aria-pressed')).toBe('false');
    expect(tempoAccBtn.getAttribute('aria-pressed')).toBe('true');

    act(() => {
      speedBtn.click();
      smoothBtn.click();
    });
    expect(speedBtn.getAttribute('aria-pressed')).toBe('true');
    expect(smoothBtn.getAttribute('aria-pressed')).toBe('true');

    // Switch to Rhythm tab
    const rhythmTab = Array.from(container.querySelectorAll('[role="tab"]')).find(
      (b) => b.textContent === 'Rhythm'
    ) as HTMLButtonElement;
    act(() => {
      rhythmTab.click();
    });
    expect(container.textContent).toContain('Rhythm Mode Progress');
    expect(
      container.querySelector('svg[aria-label="Rhythm progress chart"]')
    ).toBeTruthy();

    // Switch to Note tab
    const waitTab = Array.from(container.querySelectorAll('[role="tab"]')).find(
      (b) => b.textContent === 'Note'
    ) as HTMLButtonElement;
    act(() => {
      waitTab.click();
    });
    expect(container.textContent).toContain('Note Mode Progress');
    expect(
      container.querySelector('svg[aria-label="Note progress chart"]')
    ).toBeTruthy();
    expect(
      container.querySelector('svg[aria-label="Note mode reaction time trend chart"]')
    ).toBeTruthy();

    // Switch to All 3 Elos compare tab
    const compareTab = Array.from(container.querySelectorAll('[role="tab"]')).find(
      (b) => b.textContent === 'All 3 Elos'
    ) as HTMLButtonElement;
    act(() => {
      compareTab.click();
    });
    expect(container.textContent).toContain('All 3 Elos Over Time');
    expect(container.textContent).toContain('3-Elo Skill Balance');
    expect(container.textContent).toContain('Skill Bottleneck Diagnostic');
    expect(
      container.querySelector('svg[aria-label="All 3 Elos comparison chart"]')
    ).toBeTruthy();

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('implements Chess Elo equilibrium, cross-training weights, +260 farming ceiling, bad-day drops, and calm Wait protection', () => {
    expect(expectedEloScore(800, 800)).toBeCloseTo(0.8, 5);

    // 1) Cross-training: Wait updates only Wait; Rhythm updates only Rhythm; Tempo updates ALL 3
    const waitRun = makeRun(1, 'wait', 48, 0.94, 0, 900);
    const rhythmRun = makeRun(2, 'rhythm', 60, 0.92, 1.0, 0);
    const tempoRun = makeRun(3, 'tempo', 76, 0.95, 1.3, 0, {
      rhythmAccuracy: 0.94,
    });

    const bundle = computeAllElos([waitRun, rhythmRun, tempoRun]);
    expect(bundle.wait.ratedRunsCount).toBe(2); // Wait run + 0.5x Tempo cross
    expect(bundle.rhythm.ratedRunsCount).toBe(2); // Rhythm run + 0.6x Tempo cross
    expect(bundle.tempo.ratedRunsCount).toBe(1); // Tempo run only

    const tempoImpact = bundle.impactByRunRef.get(tempoRun);
    expect(tempoImpact?.tempo?.isCrossUpdate).toBe(false);
    expect(tempoImpact?.rhythm?.isCrossUpdate).toBe(true);
    expect(tempoImpact?.rhythm?.weightFactor).toBe(0.6);
    expect(tempoImpact?.wait?.isCrossUpdate).toBe(true);
    expect(tempoImpact?.wait?.weightFactor).toBe(0.5);

    // 2) Task rating hierarchy preserved
    const easyTask = computeTempoTaskRating({
      ...rhythmRun,
      pattern: 'cadence',
      bpm: 60,
      wBeat: 1.0,
    });
    const hardQuote = computeTempoTaskRating({
      ...tempoRun,
      pattern: 'quote',
      sourceKind: 'quotes',
      staff: 'grand',
      range: 'full',
      keyPool: 'all12',
      bpm: 95,
      wBeat: 2.5,
    });
    expect(hardQuote).toBeGreaterThan(easyTask + 500);

    // 3) FIDE +260 farming ceiling:
    // 3a) Even after 220 consecutive 100% repeats of a Level 1.1 drill, Elo flatlines <= taskRating + 260
    const repeatedEasy: TempoRunSummary[] = Array.from({ length: 220 }, (_, idx) =>
      makeRun(idx + 1, 'tempo', 45, 1.0, 1.0, 0, {
        bpm: 45,
        wBeat: 1.0,
        pattern: 'notes',
        staff: 'treble',
        range: '5key',
        totalNotes: 24,
        rhythmAccuracy: 1.0,
      })
    );
    const farmed = computeAllElos(repeatedEasy);
    const firstEasyR = computeTempoTaskRating(repeatedEasy[0]);
    expect(farmed.tempo.currentElo).toBeLessThanOrEqual(firstEasyR + 260);
    expect(
      farmed.tempo.points[farmed.tempo.points.length - 1].cappedByCeiling
    ).toBe(true);
    expect(farmed.tempo.points[farmed.tempo.points.length - 1].delta).toBe(0);

    // 3b) A stronger player who climbed on hard drills cannot farm easy drills either
    const hardDrills: TempoRunSummary[] = Array.from({ length: 12 }, (_, idx) =>
      makeRun(idx + 1, 'tempo', 140, 1.0, 2.0, 0, {
        bpm: 130,
        wBeat: 2.0,
        pattern: 'quote',
        sourceKind: 'quotes',
        staff: 'grand',
        range: 'full',
        keyPool: 'all12',
        totalNotes: 32,
        rhythmAccuracy: 1.0,
      })
    );
    const backToEasy = makeRun(99, 'tempo', 45, 1.0, 1.0, 0, {
      bpm: 45,
      wBeat: 1.0,
      pattern: 'notes',
      staff: 'treble',
      range: '5key',
      totalNotes: 24,
      rhythmAccuracy: 1.0,
    });
    const climbedThenEasy = computeAllElos([...hardDrills, backToEasy]);
    const easyImpact = climbedThenEasy.impactByRunRef.get(backToEasy)?.tempo;
    expect(easyImpact?.cappedByCeiling).toBe(true);
    expect(easyImpact?.delta).toBe(0);

    // 4) Bad-day loss temporarily lowers Elo (scoring 0.35 against a ~659 peer-level drill where expected is ~0.77)
    const goodThenBad = computeAllElos([
      makeRun(1, 'tempo', 60, 0.98, 1.0, 0, {
        bpm: 45,
        wBeat: 1.0,
        staff: 'treble',
        range: '5key',
        totalNotes: 24,
      }),
      makeRun(2, 'tempo', 60, 0.98, 1.0, 0, {
        bpm: 45,
        wBeat: 1.0,
        staff: 'treble',
        range: '5key',
        totalNotes: 24,
      }),
      makeRun(3, 'tempo', 60, 0.35, 1.0, 0, {
        bpm: 45,
        wBeat: 1.0,
        staff: 'treble',
        range: '5key',
        totalNotes: 24,
      }),
    ]);
    expect(goodThenBad.tempo.points[2].delta).toBeLessThan(0);

    // 5) Calm-learner Wait Mode edge case: 96% accuracy @ slow 4200ms reaction still gains / preserves Elo
    const slowWait = makeRun(10, 'wait', 18, 0.96, 0, 4200, {
      staff: 'treble',
      range: '1oct',
      pattern: 'triads',
    });
    const calmPerf = getWaitPerformanceScore(slowWait);
    expect(calmPerf.calmSlowLearner).toBe(true);
    expect(calmPerf.score).toBeGreaterThan(0.78);
    const calmBundle = computeAllElos([slowWait]);
    expect(calmBundle.wait.currentElo).toBeGreaterThan(600);
    expect(computeWaitTaskRating(slowWait)).toBeGreaterThan(500);

    // 6) Anti-spam gate in Wait Mode: fast mashing with low pitch (50%) cannot inflate Wait score
    const spamWait = makeRun(11, 'wait', 120, 0.5, 0, 220, {
      staff: 'treble',
      range: '1oct',
    });
    const spamPerf = getWaitPerformanceScore(spamWait);
    expect(spamPerf.calmSlowLearner).toBe(false);
    expect(spamPerf.score).toBeLessThan(0.45);

    // 7) Rhythm Elo & Wait cross-scoring fairness:
    // - Clipping holdAccuracy < 0.99 must not inflate straight-quarter Rhythm task rating
    // - Extra notes on a Flow run temper Flow -> Rhythm cross-update score
    // - BPM-capped Flow runs do not cliff Note score just below 88% pitch accuracy
    const cleanQuarterFlow = makeRun(12, 'tempo', 60, 0.9, 1.0, 0, {
      bpm: 60,
      pattern: 'notes',
      staff: 'treble',
      range: '5key',
      totalNotes: 32,
      pitchAccuracy: 0.87,
      rhythmAccuracy: 0.85,
      holdAccuracy: 1.0,
      extraNotes: 0,
    });
    const clippedMessyFlow = makeRun(13, 'tempo', 60, 0.7, 1.0, 0, {
      bpm: 60,
      pattern: 'notes',
      staff: 'treble',
      range: '5key',
      totalNotes: 32,
      pitchAccuracy: 0.87,
      rhythmAccuracy: 0.85,
      holdAccuracy: 0.92,
      extraNotes: 8,
    });
    expect(computeRhythmTaskRating(clippedMessyFlow)).toBe(
      computeRhythmTaskRating(cleanQuarterFlow)
    );
    const cleanCross = computeAllElos([cleanQuarterFlow]).impactByRunRef.get(cleanQuarterFlow);
    const messyCross = computeAllElos([clippedMessyFlow]).impactByRunRef.get(clippedMessyFlow);
    expect(messyCross!.rhythm!.actualScore).toBeLessThan(cleanCross!.rhythm!.actualScore);
    expect(getWaitPerformanceScore(cleanQuarterFlow).score).toBeGreaterThan(0.76);
  });

  it('renders PostRunView centered around Tempo, Rhythm, and Wait scores + Elos with tooltips', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const r1 = makeRun(1, 'wait', 50, 0.94, 0, 800);
    const r2 = makeRun(2, 'tempo', 76, 0.95, 1.25, 0, {
      rhythmAccuracy: 0.93,
      holdAccuracy: 0.91,
      eventDetails: [
        { eventIndex: 0, beatPos: 0, pitches: [60, 64, 67], meanDeltaMs: -12, score: 1, missedCount: 0 },
      ],
    });
    const bundle = computeAllElos([r1, r2]);

    act(() => {
      root.render(
        React.createElement(PostRunView, {
          run: r2,
          events: [],
          matchWindowMs: 150,
          eloBundle: bundle,
          onNextTest: () => {},
          onRetrySame: () => {},
          onOpenTelemetry: () => {},
        })
      );
    });

    expect(container.textContent).toContain('Flow Mode Complete');
    expect(container.querySelector('[data-testid="postrun-pillar-tempo"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="postrun-pillar-rhythm"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="postrun-pillar-wait"]')).toBeTruthy();
    expect(container.textContent).toContain('0.6× cross');
    expect(container.textContent).toContain('0.5× cross');
    expect(container.querySelectorAll('[role="tooltip"]').length).toBeGreaterThanOrEqual(3);
    expect(container.textContent).toContain('Timing Offset Δt (ms)');

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('builds and validates Monkeychord JSON progress backups cleanly', () => {
    const runs = [makeRun(1, 'wait', 52, 0.96, 0, 740)];
    const payload = buildBackupPayload({
      practiceStats: {
        totalPracticeMs: 92000,
        testsStarted: 4,
        testsFinished: 3,
      },
      runs,
      waitLogs: [],
      customPieces: [],
    });
    const roundTripped = parseBackupPayload(JSON.stringify(payload));
    expect(roundTripped.app).toBe('monkeychord');
    expect(roundTripped.version).toBe(1);
    expect(roundTripped.runs).toHaveLength(1);
    expect(roundTripped.practiceStats.totalPracticeMs).toBe(92000);
    expect(roundTripped.practiceStats.testsStarted).toBe(4);
    expect(roundTripped.practiceStats.testsFinished).toBe(3);

    expect(() => parseBackupPayload('{not-json')).toThrow(/not valid JSON/);
    expect(() => parseBackupPayload('{"app":"other","runs":[],"waitLogs":[]}')).toThrow(
      /Monkeychord progress backup/
    );

    expect(
      shouldPreferRepoBackup(
        0,
        { totalPracticeMs: 0, testsStarted: 0, testsFinished: 0 },
        roundTripped
      )
    ).toBe(true);
    expect(
      shouldPreferRepoBackup(
        1,
        { totalPracticeMs: 92000, testsStarted: 4, testsFinished: 3 },
        roundTripped
      )
    ).toBe(false);
    expect(
      shouldPreferRepoBackup(
        3,
        { totalPracticeMs: 250000, testsStarted: 5, testsFinished: 5 },
        roundTripped
      )
    ).toBe(false);
  });
});
