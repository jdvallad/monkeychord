import { describe, expect, it } from 'vitest';
import { fitSelfCalibratingWeights } from '../regression';
import { OnsetEvent, WaitEventLog } from '../types';
import { WaitModeEngine } from '../waitEngine';

function ev(index: number, pitches: number[], opts?: Partial<OnsetEvent>): OnsetEvent {
  return {
    index,
    measureIndex: 0,
    measureNumber: 1,
    beatPos: index,
    durationBeats: 1,
    notes: pitches.map((m) => ({
      midi: m,
      pitchName: String(m),
      step: 'C',
      alter: 0,
      octave: 4,
      staff: m < 60 ? 2 : 1,
      voice: '1',
      hasInlineAccidental: false,
    })),
    pitches,
    N: pitches.length,
    bothHands: pitches.some((p) => p < 60) && pitches.some((p) => p >= 60) ? 1 : 0,
    A: 0,
    leap: 0,
    ...opts,
  };
}

describe('Wait Mode Engine & Self-Calibrating Regression', () => {
  it('handles repeated notes, rolled chords, and miss penalties in Wait Mode', () => {
    const events = [
      ev(0, [60]),
      ev(1, [60]), // repeated single note must require fresh NoteOn
      ev(2, [60, 64, 67]), // C major triad
    ];

    const engine = new WaitModeEngine({
      events,
      keyName: 'C Major',
      fifths: 0,
      chordGraceMs: 70,
      missPenaltyLambdaMs: 300,
      latencyCapTMaxMs: 5000,
    });
    engine.start(1000);

    // Wrong note on event 0 -> miss without advancing
    const miss1 = engine.handleNoteOn(62, 1200);
    expect(miss1.isMiss).toBe(true);
    expect(miss1.advanced).toBe(false);

    // Hit event 0 at 1400ms (400ms elapsed + 1*300ms penalty = 700ms)
    const hit0 = engine.handleNoteOn(60, 1400);
    expect(hit0.advanced).toBe(true);
    expect(hit0.logEntry?.elapsedMs).toBe(400);
    expect(hit0.logEntry?.misses).toBe(1);
    expect(hit0.logEntry?.penalizedMs).toBe(700);
    expect(engine.getCurrentIndex()).toBe(1);

    // Release and re-strike 60 for repeated note event 1
    engine.handleNoteOff(60);
    const hit1 = engine.handleNoteOn(60, 1750);
    expect(hit1.advanced).toBe(true);
    expect(hit1.logEntry?.elapsedMs).toBe(350);

    // Rolled chord at event 2 within 70ms grace window
    engine.handleNoteOff(60);
    const c1 = engine.handleNoteOn(60, 2100);
    expect(c1.advanced).toBe(false);
    const c2 = engine.handleNoteOn(64, 2120);
    expect(c2.advanced).toBe(false);
    const c3 = engine.handleNoteOn(67, 2145);
    expect(c3.advanced).toBe(true);
    expect(c3.finishedRun).toBe(true);
    expect(engine.getLogs()).toHaveLength(3);
  });

  it('recovers personal normalized difficulty weights via Huber NNLS despite distraction outliers', () => {
    // True personal latency: b0=500ms, b1=200ms (0.40), b2=300ms (0.60), b3=150ms (0.30), b4=25ms (0.05)
    const syntheticLogs: WaitEventLog[] = [];
    for (let i = 0; i < 160; i++) {
      const N = (i % 3) + 1;
      const bothHands: 0 | 1 = i % 4 === 0 ? 1 : 0;
      const A = i % 5 === 0 ? 1 : 0;
      const leap = i % 6 === 0 ? 13 : 3; // excess = 6 when 13, 0 when 3

      const trueMs =
        500 +
        200 * (N - 1) +
        300 * bothHands +
        150 * A +
        25 * Math.max(0, leap - 7);

      // Inject 4 distraction spikes at cap 5000ms to test Huber robustness + uncorrelated jitter
      const jitter = (((i * 17) % 11) - 5) * 3;
      const y = i % 40 === 17 ? 5000 : trueMs + jitter;

      syntheticLogs.push({
        timestamp: 1000 + i * 1000,
        eventIndex: i,
        pitches: [60],
        pitchNames: ['C4'],
        keyName: 'C Major',
        fifths: 0,
        elapsedMs: y,
        misses: 0,
        penalizedMs: y,
        N,
        bothHands,
        A,
        leap,
      });
    }

    const fit = fitSelfCalibratingWeights(syntheticLogs, {
      ridgePriorStrength: 0.1,
    });
    expect(fit).not.toBeNull();
    expect(fit!.beta0).toBeGreaterThan(460);
    expect(fit!.beta0).toBeLessThan(540);
    expect(fit!.normalizedWeights.polyphony).toBeCloseTo(0.4, 1);
    expect(fit!.normalizedWeights.bothHands).toBeCloseTo(0.6, 1);
    expect(fit!.normalizedWeights.accidental).toBeCloseTo(0.3, 1);
    expect(fit!.normalizedWeights.leap).toBeCloseTo(0.05, 1);
  });

  it('does not count duplicate or bounced NoteOn while holding a completed note as a miss on the next event', () => {
    const engine = new WaitModeEngine({
      events: [ev(0, [60]), ev(1, [62])],
      keyName: 'C Major',
      fifths: 0,
    });
    engine.start(1000);

    const hit0 = engine.handleNoteOn(60, 1200);
    expect(hit0.advanced).toBe(true);
    expect(engine.getCurrentIndex()).toBe(1);

    // Duplicate NoteOn while 60 is still held -> ignored (not a miss on 62)
    const dupHeld = engine.handleNoteOn(60, 1300);
    expect(dupHeld.isMiss).toBe(false);

    // Rapid bounce (< 65ms) even with quick NoteOff -> ignored
    engine.handleNoteOff(60);
    const bounce = engine.handleNoteOn(60, 1240);
    expect(bounce.isMiss).toBe(false);

    // Genuine fresh wrong press after release & > 65ms -> properly counts as miss
    engine.handleNoteOff(60);
    const realMiss = engine.handleNoteOn(60, 1500);
    expect(realMiss.isMiss).toBe(true);
  });

  it('preserves already-struck chord pitches via getStruckForCurrent() after a wrong note miss', () => {
    const engine = new WaitModeEngine({
      events: [ev(0, [60, 64, 67]), ev(1, [65])],
      keyName: 'C Major',
      fifths: 0,
    });
    engine.start(1000);

    const partial = engine.handleNoteOn(60, 1100);
    expect(partial.advanced).toBe(false);
    expect(partial.isMiss).toBe(false);
    expect(Array.from(engine.getStruckForCurrent())).toEqual([60]);

    // Strike wrong pitch F#4 (66) before completing E4/G4
    const miss = engine.handleNoteOn(66, 1250);
    expect(miss.isMiss).toBe(true);
    expect(miss.advanced).toBe(false);
    // Struck pitch C4 (60) remains recorded so UI keeps C4 green instead of turning the chord red
    expect(engine.getStruckForCurrent().has(60)).toBe(true);
  });
});
