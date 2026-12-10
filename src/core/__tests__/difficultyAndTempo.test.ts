import { describe, expect, it } from 'vitest';
import {
  analyzeScoreDifficulty,
  computeAdaptiveWTargetUpdate,
  computeEventWeight,
  DEFAULT_WEIGHT_PARAMS,
  solveBpmFromTarget,
  W_MIN,
} from '../difficultyEngine';
import { scoreTimingDelta, TempoModeEngine } from '../tempoEngine';
import { OnsetEvent, ParsedScore } from '../types';

function makeEvent(overrides: Partial<OnsetEvent> & { index: number }): OnsetEvent {
  const pitches = overrides.pitches ?? [60];
  const notes =
    overrides.notes ??
    pitches.map((midi) => ({
      midi,
      pitchName: String(midi),
      step: 'C',
      alter: 0,
      octave: Math.floor(midi / 12) - 1,
      staff: (midi < 60 ? 2 : 1) as 1 | 2,
      voice: '1',
      hasInlineAccidental: false,
    }));
  return {
    measureIndex: 0,
    measureNumber: 1,
    beatPos: overrides.index,
    durationBeats: 1,
    notes,
    pitches,
    N: pitches.length,
    bothHands: 0,
    A: 0,
    leap: 0,
    ...overrides,
  };
}

describe('Difficulty Weight Engine & BPM Solver', () => {
  it('computes exact cognitive + motor weight w(e_i)', () => {
    const simple = makeEvent({ index: 0, N: 1, bothHands: 0, A: 0, leap: 4 });
    expect(computeEventWeight(simple, DEFAULT_WEIGHT_PARAMS)).toBeCloseTo(1.0, 6);

    // 3-note chord, both hands, 1 accidental, octave leap (12 st -> max(0, 12-7)=5)
    const complex = makeEvent({ index: 1, N: 3, bothHands: 1, A: 1, leap: 12 });
    // 1 + 0.35*(3-1) + 0.5*1 + 0.3*1 + 0.05*5 = 1 + 0.70 + 0.50 + 0.30 + 0.25 = 2.75
    expect(computeEventWeight(complex, DEFAULT_WEIGHT_PARAMS)).toBeCloseTo(2.75, 6);
  });

  it('aggregates measure densities with Power Mean p=2.5', () => {
    const score: ParsedScore = {
      title: 'Test',
      nativeBpm: 120,
      totalMeasures: 2,
      totalBeats: 8,
      measures: [
        {
          index: 0,
          measureNumber: 1,
          startBeat: 0,
          durationBeats: 4,
          beats: 4,
          beatType: 4,
          fifths: 0,
          mode: 'major',
          keyName: 'C Major',
        },
        {
          index: 1,
          measureNumber: 2,
          startBeat: 4,
          durationBeats: 4,
          beats: 4,
          beatType: 4,
          fifths: 0,
          mode: 'major',
          keyName: 'C Major',
        },
      ],
      events: [
        // Measure 1: 4 simple notes -> density 4/4 = 1.0
        makeEvent({ index: 0, measureIndex: 0, beatPos: 0 }),
        makeEvent({ index: 1, measureIndex: 0, beatPos: 1 }),
        makeEvent({ index: 2, measureIndex: 0, beatPos: 2 }),
        makeEvent({ index: 3, measureIndex: 0, beatPos: 3 }),
        // Measure 2: 4 dense 3-note both-hand events -> each 1 + 0.7 + 0.5 = 2.2 -> density 2.2
        makeEvent({ index: 4, measureIndex: 1, beatPos: 4, N: 3, bothHands: 1 }),
        makeEvent({ index: 5, measureIndex: 1, beatPos: 5, N: 3, bothHands: 1 }),
        makeEvent({ index: 6, measureIndex: 1, beatPos: 6, N: 3, bothHands: 1 }),
        makeEvent({ index: 7, measureIndex: 1, beatPos: 7, N: 3, bothHands: 1 }),
      ],
      musicXml: '',
    };

    const analysis = analyzeScoreDifficulty(score, DEFAULT_WEIGHT_PARAMS, 2.5);
    expect(analysis.measureDensities[0]).toBeCloseTo(1.0, 5);
    expect(analysis.measureDensities[1]).toBeCloseTo(2.2, 5);
    const expectedL25 = Math.pow((Math.pow(1.0, 2.5) + Math.pow(2.2, 2.5)) / 2, 1 / 2.5);
    expect(analysis.wBeat).toBeCloseTo(expectedL25, 5);
    expect(analysis.wBeat).toBeGreaterThan(analysis.meanDensity);
    expect(analysis.wBeat).toBeLessThan(analysis.peakDensity);
  });

  it('solves BPM capped at native speed unless manual overdrive is enabled', () => {
    const wait = solveBpmFromTarget(0, 1.5, 100, false);
    expect(wait.isWaitMode).toBe(true);

    // 60 * 1.5 / 1.5 = 60 BPM (60% of 100)
    const scaled = solveBpmFromTarget(1.5, 1.5, 100, false);
    expect(scaled.isWaitMode).toBe(false);
    expect(scaled.bpm).toBe(60);
    expect(scaled.percentOfNative).toBe(60);
    expect(scaled.isOverdrive).toBe(false);

    // 60 * 3.0 / 1.5 = 120 -> capped at native 100
    const capped = solveBpmFromTarget(3.0, 1.5, 100, false);
    expect(capped.bpm).toBe(100);
    expect(capped.isOverdrive).toBe(false);

    // With manual overdrive -> 120 BPM (120%)
    const overdrive = solveBpmFromTarget(3.0, 1.5, 100, true);
    expect(overdrive.bpm).toBe(120);
    expect(overdrive.isOverdrive).toBe(true);
  });

  it('applies conservative asymmetric adaptive W_target rules', () => {
    // 1st run >= 0.90 holds steady, increments streak
    const r1 = computeAdaptiveWTargetUpdate(1.0, 0.92, 0, true);
    expect(r1.nextWTarget).toBe(1.0);
    expect(r1.nextStreak).toBe(1);
    expect(r1.action).toBe('steady');

    // 2nd consecutive run >= 0.90 scales up +3% and resets streak
    const r2 = computeAdaptiveWTargetUpdate(1.0, 0.91, r1.nextStreak, true);
    expect(r2.nextWTarget).toBeCloseTo(1.03, 3);
    expect(r2.nextStreak).toBe(0);
    expect(r2.action).toBe('up');

    // Deadband [0.75, 0.90) holds steady
    const r3 = computeAdaptiveWTargetUpdate(1.03, 0.82, 1, true);
    expect(r3.nextWTarget).toBe(1.03);
    expect(r3.nextStreak).toBe(0);
    expect(r3.action).toBe('steady');

    // < 0.75 scales down -4%
    const r4 = computeAdaptiveWTargetUpdate(1.0, 0.70, 1, true);
    expect(r4.nextWTarget).toBeCloseTo(0.96, 3);
    expect(r4.action).toBe('down');

    // Clamps at W_MIN
    const rMin = computeAdaptiveWTargetUpdate(W_MIN, 0.4, 0, true);
    expect(rMin.nextWTarget).toBe(W_MIN);
  });
});

describe('Tempo Mode Engine & Scoring', () => {
  it('scores timing delta with 35ms deadzone decaying to 0.25 at W_match', () => {
    expect(scoreTimingDelta(0, 150)).toBe(1.0);
    expect(scoreTimingDelta(-35, 150)).toBe(1.0);
    expect(scoreTimingDelta(150, 150)).toBeCloseTo(0.25, 5);
    expect(scoreTimingDelta(-150, 150)).toBeCloseTo(0.25, 5);
    expect(scoreTimingDelta(151, 150)).toBe(0);
    // Midpoint (35 + 150) / 2 = 92.5 -> 0.625
    expect(scoreTimingDelta(92.5, 150)).toBeCloseTo(0.625, 5);
  });

  it('matches rolled chords per pitch and clamps window for rapid repeated pitches', () => {
    const events: OnsetEvent[] = [
      // Beat 0: C4 + E4 chord
      makeEvent({
        index: 0,
        beatPos: 0,
        notes: [
          { midi: 60, pitchName: 'C4', step: 'C', alter: 0, octave: 4, staff: 1, voice: '1', hasInlineAccidental: false },
          { midi: 64, pitchName: 'E4', step: 'E', alter: 0, octave: 4, staff: 1, voice: '1', hasInlineAccidental: false },
        ],
        pitches: [60, 64],
        N: 2,
      }),
      // Beat 0.5 (at 120 BPM = 250ms later, < 375ms -> window clamped to 0.4 * 250 = 100ms): repeated C4
      makeEvent({
        index: 1,
        beatPos: 0.5,
        notes: [
          { midi: 60, pitchName: 'C4', step: 'C', alter: 0, octave: 4, staff: 1, voice: '1', hasInlineAccidental: false },
        ],
        pitches: [60],
        N: 1,
      }),
    ];

    const engine = new TempoModeEngine({
      events,
      bpm: 120, // 500ms/beat -> ev0 @ 1000ms, ev1 @ 1250ms (gap = 250ms -> clamped window = 100ms)
      t0Ms: 1000,
      totalBeats: 2,
      matchWindowMs: 150,
      extraNoteGamma: 0.5,
    });

    // Rolled chord hit: C4 at -10ms, E4 at +25ms -> both inside 35ms deadzone!
    const h1 = engine.handleNoteOn(60, 990);
    const h2 = engine.handleNoteOn(64, 1025);
    expect(h1.kind).toBe('hit');
    expect(h1.eventIndex).toBe(0);
    expect(h2.kind).toBe('hit');
    expect(h2.eventIndex).toBe(0);

    // Try hitting ev1 (1250ms) at 1120ms (-130ms -> outside clamped 100ms window!): should count as extra!
    const badRepeat = engine.handleNoteOn(60, 1120);
    expect(badRepeat.kind).toBe('extra');

    // Hit ev1 properly at 1265ms (+15ms)
    const goodRepeat = engine.handleNoteOn(60, 1265);
    expect(goodRepeat.kind).toBe('hit');
    expect(goodRepeat.eventIndex).toBe(1);

    const res = engine.getResults();
    expect(res.matchedCount).toBe(3);
    expect(res.missedCount).toBe(0);
    expect(res.extraCount).toBe(1);
    // S_run = (1 + 1 + 1) / (3 + 0.5 * 1) = 3 / 3.5
    expect(res.scoreRun).toBeCloseTo(3 / 3.5, 5);
  });

  it('expires missed notes after t*_i + W_match', () => {
    const events: OnsetEvent[] = [
      makeEvent({ index: 0, beatPos: 0, pitches: [60] }),
    ];
    const engine = new TempoModeEngine({
      events,
      bpm: 120,
      t0Ms: 1000,
      totalBeats: 4,
      matchWindowMs: 150,
    });

    expect(engine.tick(1100)).toHaveLength(0);
    const missed = engine.tick(1155);
    expect(missed).toHaveLength(1);
    expect(missed[0].midi).toBe(60);

    // Late hit after miss expiration should count as extra
    const late = engine.handleNoteOn(60, 1160);
    expect(late.kind).toBe('extra');
  });

  it('supports warmer Training deadzone, grades held vs clipped notes, respects CC64 sustain pedal, and measures MIDI dynamics contrast', () => {
    expect(scoreTimingDelta(50, 195, 55)).toBe(1.0);
    expect(scoreTimingDelta(50, 195)).toBeLessThan(1.0);

    const noteWithPitch = (midi: number, name: string) => [
      {
        midi,
        pitchName: name,
        step: name[0],
        alter: 0,
        octave: 4,
        staff: 1 as const,
        voice: '1',
        hasInlineAccidental: false,
      },
    ];
    const events: OnsetEvent[] = [
      makeEvent({ index: 0, beatPos: 0, durationBeats: 2, notes: noteWithPitch(60, 'C4'), pitches: [60], velocity: 46 }),
      makeEvent({ index: 1, beatPos: 2, durationBeats: 2, notes: noteWithPitch(62, 'D4'), pitches: [62], velocity: 46 }),
      makeEvent({ index: 2, beatPos: 4, durationBeats: 2, notes: noteWithPitch(64, 'E4'), pitches: [64], velocity: 104 }),
      makeEvent({ index: 3, beatPos: 6, durationBeats: 2, notes: noteWithPitch(67, 'G4'), pitches: [67], velocity: 108 }),
    ];

    // Clipping long notes early lowers holdAccuracy & scoreRun
    const clippedEngine = new TempoModeEngine({
      events,
      bpm: 120, // 500ms/beat -> each event expected hold = 1000ms
      t0Ms: 1000,
      totalBeats: 8,
      matchWindowMs: 195,
      deadzoneMs: 55,
    });
    clippedEngine.handleNoteOn(60, 1045, 42); // within 55ms deadzone
    const shortRel = clippedEngine.handleNoteOff(60, 1125); // 80ms poke on 1000ms note
    expect(shortRel?.isShort).toBe(true);
    clippedEngine.handleNoteOn(62, 2000, 48);
    clippedEngine.handleNoteOff(62, 2800); // 800ms >= 65%
    clippedEngine.handleNoteOn(64, 3000, 102);
    clippedEngine.handleNoteOff(64, 3850);
    clippedEngine.handleNoteOn(67, 4000, 110);
    clippedEngine.handleNoteOff(67, 4900);

    const clippedRes = clippedEngine.getResults();
    expect(clippedRes.shortReleasesCount).toBe(1);
    expect(clippedRes.holdAccuracy!).toBeLessThan(0.85);
    expect(clippedRes.scoreRun).toBeLessThan(0.95);
    expect(clippedRes.dynamicContrastScore!).toBeGreaterThan(0.9);

    // Sustain pedal holds note duration past early finger release
    const pedaledEngine = new TempoModeEngine({
      events: [events[0]],
      bpm: 120,
      t0Ms: 1000,
      totalBeats: 2,
      matchWindowMs: 195,
      deadzoneMs: 55,
    });
    pedaledEngine.handleSustainPedal(true, 950);
    pedaledEngine.handleNoteOn(60, 1045, 50); // +45ms inside 55ms deadzone
    expect(pedaledEngine.handleNoteOff(60, 1120)).toBeNull(); // still sustaining under pedal
    pedaledEngine.handleSustainPedal(false, 1750); // held 705ms >= 650ms

    const pedaledRes = pedaledEngine.getResults();
    expect(pedaledRes.holdAccuracy).toBe(1.0);
    expect(pedaledRes.shortReleasesCount).toBe(0);
    expect(pedaledRes.scoreRun).toBe(1.0);
  });

  it('supports Cadence Mode: accepts any piano key for timing+hold grading and respects rests as holdBeats boundaries', () => {
    const cadenceEvents: OnsetEvent[] = [
      // Beat 0: Quarter note followed by quarter rest -> durationBeats=2, holdBeats=1!
      makeEvent({
        index: 0,
        beatPos: 0,
        durationBeats: 2,
        holdBeats: 1,
        pitches: [60],
      }),
      // Beat 2: Half note -> holdBeats=2
      makeEvent({
        index: 1,
        beatPos: 2,
        durationBeats: 2,
        holdBeats: 2,
        pitches: [60],
      }),
    ];

    const engine = new TempoModeEngine({
      events: cadenceEvents,
      bpm: 120, // 500ms/beat
      t0Ms: 1000,
      totalBeats: 4,
      matchWindowMs: 195,
      deadzoneMs: 55,
      cadenceMode: true,
    });

    // Strike G4 (67) instead of C4 (60) at beat 0 and release cleanly after 400ms (80% of 500ms quarter note, NOT penalized against 1000ms rest gap!)
    const hit1 = engine.handleNoteOn(67, 1010);
    expect(hit1.kind).toBe('hit');
    expect(hit1.targetMidi).toBe(60);
    const rel1 = engine.handleNoteOff(67, 1410);
    expect(rel1?.isShort).toBe(false);
    expect(rel1?.holdScore).toBe(1.0);

    // Extra tap during the quarter rest (beat 1 = 1500ms) -> outside windows -> counted as EXTRA!
    const restTap = engine.handleNoteOn(67, 1500);
    expect(restTap.kind).toBe('extra');

    // Strike E4 (64) at beat 2 (2000ms) and clip after 100ms (10% of 1000ms half note) -> SHORT!
    const hit2 = engine.handleNoteOn(64, 2000);
    expect(hit2.kind).toBe('hit');
    const rel2 = engine.handleNoteOff(64, 2100);
    expect(rel2?.isShort).toBe(true);
    expect(rel2?.holdScore).toBeLessThan(0.5);
  });

  it('anchors early/late wrong taps to the nearest beat event via getNearestEventIndex', () => {
    const events: OnsetEvent[] = [
      makeEvent({ index: 0, beatPos: 0, durationBeats: 1, pitches: [60] }),
      makeEvent({ index: 1, beatPos: 1, durationBeats: 1, pitches: [62] }),
      makeEvent({ index: 2, beatPos: 2, durationBeats: 1, pitches: [64] }),
    ];
    // 60 BPM = 1000ms/beat; beats at t=1000, 2000, 3000
    const engine = new TempoModeEngine({
      events,
      bpm: 60,
      t0Ms: 1000,
      totalBeats: 3,
      matchWindowMs: 195,
      deadzoneMs: 55,
    });

    // Before beat 0 -> event 0
    expect(engine.getNearestEventIndex(850)).toBe(0);
    // 20ms early before beat 1 (t=1980ms) -> nearest is beat 1 (20ms away vs 980ms from beat 0)
    expect(engine.getNearestEventIndex(1980)).toBe(1);
    // 100ms late after beat 1 (t=2100ms) -> nearest is beat 1
    expect(engine.getNearestEventIndex(2100)).toBe(1);
    // Past final beat -> clamped to last event
    expect(engine.getNearestEventIndex(5000)).toBe(2);
  });

  it('keeps error anchor on active cursor event when player hits its exact pitch past the beat midpoint', () => {
    const events: OnsetEvent[] = [
      makeEvent({ index: 0, beatPos: 0, durationBeats: 1, pitches: [67] }), // G4 at t=1000
      makeEvent({ index: 1, beatPos: 1, durationBeats: 1, pitches: [60] }), // C4 at t=2000
    ];
    const engine = new TempoModeEngine({
      events,
      bpm: 60,
      t0Ms: 1000,
      totalBeats: 2,
      matchWindowMs: 195,
      deadzoneMs: 55,
    });

    // At t=1550ms (+550ms into beat 0), the cursor is still on beat 0 (G4), not beat 1 (C4).
    // Playing G4 (67) must anchor to event 0 as a timing miss rather than comparing against C4 (60) ("too high ↓").
    const lateExact = engine.getErrorAnchorEventIndex(67, 1550);
    expect(lateExact.eventIndex).toBe(0);
    expect(lateExact.isTargetPitch).toBe(true);
    expect(lateExact.deltaMs).toBe(550);

    // Playing a wrong note E4 (64) at t=1950ms (50ms before beat 1) anchors to nearest beat 1 (C4).
    const earlyWrong = engine.getErrorAnchorEventIndex(64, 1950);
    expect(earlyWrong.eventIndex).toBe(1);
    expect(earlyWrong.isTargetPitch).toBe(false);
    expect(earlyWrong.deltaMs).toBe(-50);
  });

  it('does not pull early mistakes onto an already-resolved previous beat', () => {
    const events: OnsetEvent[] = [
      makeEvent({ index: 0, beatPos: 0, durationBeats: 1, pitches: [60] }), // C4 at t=1000
      makeEvent({ index: 1, beatPos: 1, durationBeats: 1, pitches: [64] }), // E4 at t=2000
      makeEvent({ index: 2, beatPos: 2, durationBeats: 1, pitches: [67] }), // G4 at t=3000
    ];
    const engine = new TempoModeEngine({
      events,
      bpm: 60,
      t0Ms: 1000,
      totalBeats: 3,
      matchWindowMs: 195,
      deadzoneMs: 55,
    });

    // Player hits beat 0 (C4) cleanly on the beat -> beat 0 is now matched.
    const hit0 = engine.handleNoteOn(60, 1002);
    expect(hit0.kind).toBe('hit');
    expect(hit0.eventIndex).toBe(0);

    // Next, player mistaps C4 early while aiming for beat 1 (t=1550ms, nearestIdx=1, activeIdx=0).
    // Because beat 0 is already resolved, error anchor must stay on beat 1 (eventIndex=1), not pull back to beat 0.
    const earlyMistakeTowardBeat1 = engine.getErrorAnchorEventIndex(60, 1550);
    expect(earlyMistakeTowardBeat1.eventIndex).toBe(1);
    expect(earlyMistakeTowardBeat1.isTargetPitch).toBe(false);
    expect(earlyMistakeTowardBeat1.deltaMs).toBe(-450);

    // Same if beat 1 expires (missed) via tick(2500) and player strikes E4 (64) at t=2550ms aiming toward beat 2:
    // already-missed beat 1 must not steal attribution from nearest beat 2.
    engine.tick(2500);
    const earlyMistakeTowardBeat2 = engine.getErrorAnchorEventIndex(64, 2550);
    expect(earlyMistakeTowardBeat2.eventIndex).toBe(2);
    expect(earlyMistakeTowardBeat2.isTargetPitch).toBe(false);
    expect(earlyMistakeTowardBeat2.deltaMs).toBe(-450);
  });

  it('attributes taps past an already-matched beat window forward to the next upcoming beat (even inside half-note gaps)', () => {
    const events: OnsetEvent[] = [
      makeEvent({ index: 0, beatPos: 0, durationBeats: 2, pitches: [60] }), // Half note C4 at t=1000
      makeEvent({ index: 1, beatPos: 2, durationBeats: 1, pitches: [64] }), // Quarter note E4 at t=3000
    ];
    const engine = new TempoModeEngine({
      events,
      bpm: 60,
      t0Ms: 1000,
      totalBeats: 3,
      matchWindowMs: 195,
      deadzoneMs: 55,
    });

    // Beat 0 matched cleanly
    expect(engine.handleNoteOn(60, 1002).kind).toBe('hit');

    // Immediate double-tap inside beat 0's own window (t=1100ms) stays anchored on beat 0
    const bounceTap = engine.getErrorAnchorEventIndex(60, 1100);
    expect(bounceTap.eventIndex).toBe(0);

    // Tap at beat 1 pulse (t=1800ms, closer in time to beat 0 than beat 1 at 3000ms,
    // but past beat 0's match window [805..1195]) -> must anchor forward to beat 1, not beat 0.
    const earlyTowardNext = engine.getErrorAnchorEventIndex(60, 1800);
    expect(earlyTowardNext.eventIndex).toBe(1);
    expect(earlyTowardNext.deltaMs).toBe(-1200);
  });
});
