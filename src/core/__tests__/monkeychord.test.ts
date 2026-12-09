import { describe, expect, it } from 'vitest';
import {
  analyzeScoreDifficulty,
  computeAdaptiveWTargetUpdate,
  computeEventWeight,
  DEFAULT_WEIGHT_PARAMS,
  solveBpmFromTarget,
  W_MIN,
} from '../difficultyEngine';
import {
  fifthsForParallelMode,
  keyNameFromFifths,
  parseMusicXml,
} from '../musicxmlParser';
import { sliceMusicXmlMeasures } from '../musicxmlSlicer';
import { generateProceduralTest } from '../proceduralGenerator';
import { fitSelfCalibratingWeights } from '../regression';
import { scoreTimingDelta, TempoModeEngine } from '../tempoEngine';
import { WaitEventLog, WordsConfig } from '../types';
import { WaitModeEngine } from '../waitEngine';
import { BUILT_IN_CORPUS } from '../../corpus/builtInPieces';

const SAMPLE_GRAND_XML = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <work><work-title>Test Score</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <key><fifths>1</fifths><mode>major</mode></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef>
      </attributes>
      <direction><sound tempo="120"/></direction>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>
      <note><pitch><step>F</step><alter>1</alter><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>
      <note><pitch><step>C</step><alter>1</alter><octave>5</octave></pitch><duration>2</duration><voice>1</voice><type>quarter</type><accidental>sharp</accidental><staff>1</staff></note>
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>2</duration><tie type="start"/><voice>1</voice><type>quarter</type><staff>1</staff></note>
      <backup><duration>8</duration></backup>
      <note><pitch><step>G</step><octave>3</octave></pitch><duration>4</duration><voice>2</voice><type>half</type><staff>2</staff></note>
      <note><pitch><step>D</step><octave>3</octave></pitch><duration>4</duration><voice>2</voice><type>half</type><staff>2</staff></note>
    </measure>
    <measure number="2">
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>4</duration><tie type="stop"/><voice>1</voice><type>half</type><staff>1</staff></note>
      <note><pitch><step>G</step><octave>5</octave></pitch><duration>4</duration><voice>1</voice><type>half</type><staff>1</staff></note>
      <backup><duration>8</duration></backup>
      <note><pitch><step>G</step><octave>2</octave></pitch><duration>8</duration><voice>2</voice><type>whole</type><staff>2</staff></note>
    </measure>
  </part>
</score-partwise>`;

describe('MusicXML Parser & Slicer', () => {
  it('extracts onsets, skips tied continuations, tracks bothHands, inline accidentals, and leaps', () => {
    const score = parseMusicXml(SAMPLE_GRAND_XML);
    expect(score.title).toBe('Test Score');
    expect(score.nativeBpm).toBe(120);
    expect(score.totalMeasures).toBe(2);
    expect(score.totalBeats).toBe(8);

    // Beat 0: G4 (RH) + G3 (LH) -> bothHands=1, N=2, A=0
    expect(score.events[0].beatPos).toBe(0);
    expect(score.events[0].N).toBe(2);
    expect(score.events[0].bothHands).toBe(1);
    expect(score.events[0].pitches).toEqual([55, 67]);

    // Beat 1: F#4 (in G major key sig -> A=0)
    expect(score.events[1].beatPos).toBe(1);
    expect(score.events[1].A).toBe(0);
    expect(score.events[1].bothHands).toBe(0);

    // Beat 2: C#5 (inline accidental outside G major -> A=1) + D3 (LH)
    expect(score.events[2].beatPos).toBe(2);
    expect(score.events[2].A).toBe(1);
    expect(score.events[2].bothHands).toBe(1);

    // Beat 4 (measure 2 beat 0): RH D5 has tie="stop" -> skipped! Only LH G2 (43) fires!
    expect(score.events[4].beatPos).toBe(4);
    expect(score.events[4].pitches).toEqual([43]);
    expect(score.events[4].bothHands).toBe(0);
    // LH jumped from D3 (50) to G2 (43) -> leap = 7
    expect(score.events[4].leap).toBe(7);

    // Beat 6: RH G5 (79) from D5 (74) -> leap 5
    expect(score.events[5].beatPos).toBe(6);
    expect(score.events[5].pitches).toEqual([79]);
  });

  it('slices measures while carrying forward attributes and stripping entry tie-stop', () => {
    const sliced = sliceMusicXmlMeasures(SAMPLE_GRAND_XML, 1, 1);
    expect(sliced.startMeasure).toBe(2);
    expect(sliced.endMeasure).toBe(2);
    expect(sliced.parsed.totalMeasures).toBe(1);
    expect(sliced.parsed.measures[0].fifths).toBe(1);
    expect(sliced.parsed.measures[0].keyName).toBe('G Major');
    // Since entry tie-stop on D5 was stripped, beat 0 of slice should include BOTH G2 and D5!
    expect(sliced.parsed.events[0].pitches).toEqual([43, 74]);
  });

  it('parses all built-in classical corpus pieces cleanly', () => {
    expect(BUILT_IN_CORPUS.length).toBeGreaterThanOrEqual(8);
    for (const piece of BUILT_IN_CORPUS) {
      const parsed = parseMusicXml(piece.musicXml, piece.title);
      expect(parsed.totalMeasures).toBe(piece.measuresCount);
      expect(parsed.events.length).toBeGreaterThan(10);
      const analysis = analyzeScoreDifficulty(parsed);
      expect(analysis.wBeat).toBeGreaterThan(0.5);
    }
  });
});

describe('Procedural Generator ("Words" Mode)', () => {
  it('generates valid MusicXML across all patterns and staff modes', () => {
    const patterns: WordsConfig['pattern'][] = [
      'notes',
      'intervals',
      'triads',
      'sevenths',
      'progressions',
      'mixed',
    ];
    for (const pattern of patterns) {
      const { score } = generateProceduralTest({
        pattern,
        staff: 'grand',
        keyPool: 'all12',
        lockedKeyFifths: 0,
        lockedMode: 'major',
        accidentals: true,
        inversions: true,
        rhythms: true,
        measures: 4,
      });
      expect(score.totalMeasures).toBe(4);
      expect(score.events.length).toBeGreaterThanOrEqual(4);
    }

    // Harmonic minor raises the 7th degree (#7 -> G#4 in A Harmonic Minor), and sevenths builds 4-note chords
    const harm = generateProceduralTest({
      pattern: 'sevenths',
      staff: 'treble',
      keyPool: 'locked',
      lockedKeyFifths: 0,
      lockedMode: 'harmonicMinor',
      range: 'full',
      accidentals: false,
      inversions: false,
      rhythms: false,
      measures: 4,
    });
    expect(harm.score.measures[0]?.keyName).toBe('A Harmonic Minor');
    expect(harm.score.events.some((ev) => ev.notes.length === 4)).toBe(true);

    const dorian = generateProceduralTest({
      pattern: 'notes',
      staff: 'treble',
      keyPool: 'locked',
      lockedKeyFifths: 0,
      lockedMode: 'dorian',
      range: 'full',
      accidentals: false,
      inversions: false,
      rhythms: false,
      measures: 4,
    });
    expect(dorian.score.measures[0]?.keyName).toBe('D Dorian');

    // Parallel scale mode conversion preserves the tonic pitch (C Major -> C Minor -> C Dorian -> C Mixolydian)
    const fMin = fifthsForParallelMode(0, 'major', 'minor');
    expect(fMin).toBe(-3);
    expect(keyNameFromFifths(fMin, 'minor')).toBe('C Minor');
    const fDor = fifthsForParallelMode(fMin, 'minor', 'dorian');
    expect(fDor).toBe(-2);
    expect(keyNameFromFifths(fDor, 'dorian')).toBe('C Dorian');
    const fMix = fifthsForParallelMode(fDor, 'dorian', 'mixolydian');
    expect(fMix).toBe(-1);
    expect(keyNameFromFifths(fMix, 'mixolydian')).toBe('C Mixolydian');
    expect(fifthsForParallelMode(fMix, 'mixolydian', 'major')).toBe(0);
  });
});

describe('Difficulty Engine, Power Mean & Adaptive BPM Solver', () => {
  it('matches exact heuristic weight formula w(e_i)', () => {
    const w = computeEventWeight(
      {
        index: 0,
        measureIndex: 0,
        measureNumber: 1,
        beatPos: 0,
        durationBeats: 1,
        notes: [],
        pitches: [48, 60, 64, 67], // N=4
        N: 4,
        bothHands: 1,
        A: 2,
        leap: 12,
      },
      DEFAULT_WEIGHT_PARAMS
    );
    // 1 + 0.35*3 + 0.5*1 + 0.3*2 + 0.05*(12-7) = 1 + 1.05 + 0.5 + 0.6 + 0.25 = 3.40
    expect(w).toBeCloseTo(3.4, 5);
  });

  it('computes Power Mean L^p and solves BPM with native cap and overdrive', () => {
    const score = parseMusicXml(SAMPLE_GRAND_XML);
    const p1 = analyzeScoreDifficulty(score, DEFAULT_WEIGHT_PARAMS, 1.0);
    const p25 = analyzeScoreDifficulty(score, DEFAULT_WEIGHT_PARAMS, 2.5);
    expect(p1.wBeat).toBeCloseTo(p1.meanDensity, 5);
    expect(p25.wBeat).toBeGreaterThanOrEqual(p25.meanDensity);
    expect(p25.wBeat).toBeLessThanOrEqual(p25.peakDensity);

    const wait = solveBpmFromTarget(0, p25.wBeat, 120);
    expect(wait.isWaitMode).toBe(true);

    const capped = solveBpmFromTarget(10.0, p25.wBeat, 120, false);
    expect(capped.bpm).toBe(120);
    expect(capped.isOverdrive).toBe(false);

    const overdrive = solveBpmFromTarget(10.0, 2.0, 120, true);
    expect(overdrive.bpm).toBe(240);
    expect(overdrive.isOverdrive).toBe(true);
  });

  it('applies conservative asymmetric adaptive W_target update rule', () => {
    // 1st >=0.90 holds steady with streak=1
    const r1 = computeAdaptiveWTargetUpdate(2.0, 0.92, 0, true);
    expect(r1.nextWTarget).toBe(2.0);
    expect(r1.nextStreak).toBe(1);
    expect(r1.action).toBe('steady');

    // 2nd consecutive >=0.90 bumps +3%
    const r2 = computeAdaptiveWTargetUpdate(2.0, 0.95, r1.nextStreak, true);
    expect(r2.nextWTarget).toBeCloseTo(2.06, 3);
    expect(r2.nextStreak).toBe(0);
    expect(r2.action).toBe('up');

    // < 0.75 eases -4%
    const r3 = computeAdaptiveWTargetUpdate(2.0, 0.65, 1, true);
    expect(r3.nextWTarget).toBeCloseTo(1.92, 3);
    expect(r3.nextStreak).toBe(0);
    expect(r3.action).toBe('down');

    // Floor at W_MIN
    const rFloor = computeAdaptiveWTargetUpdate(W_MIN, 0.4, 0, true);
    expect(rFloor.nextWTarget).toBe(W_MIN);
  });
});

describe('Wait Mode Engine', () => {
  it('requires fresh hits for repeated notes, penalizes misses, and caps latency', () => {
    const score = parseMusicXml(SAMPLE_GRAND_XML);
    const evs = [
      { ...score.events[0], index: 0, pitches: [60], N: 1 },
      { ...score.events[0], index: 1, pitches: [60], N: 1 },
      { ...score.events[0], index: 2, pitches: [60, 64, 67], N: 3 },
    ];
    const engine = new WaitModeEngine({
      events: evs,
      keyName: 'C Major',
      fifths: 0,
      chordGraceMs: 70,
      missPenaltyLambdaMs: 300,
      latencyCapTMaxMs: 5000,
    });
    engine.start(1000);

    // Wrong note on event 0
    const miss = engine.handleNoteOn(61, 1200);
    expect(miss.isMiss).toBe(true);
    expect(miss.advanced).toBe(false);

    // Right note on event 0
    const hit0 = engine.handleNoteOn(60, 1500);
    expect(hit0.advanced).toBe(true);
    expect(hit0.logEntry?.elapsedMs).toBe(500);
    expect(hit0.logEntry?.misses).toBe(1);
    expect(hit0.logEntry?.penalizedMs).toBe(800); // 500 + 300*1

    // Event 1 is ALSO 60: must receive a fresh NoteOn (previous held key does not auto-complete!)
    engine.handleNoteOff(60);
    const hit1 = engine.handleNoteOn(60, 8000); // 6500ms elapsed -> capped at 5000ms
    expect(hit1.advanced).toBe(true);
    expect(hit1.logEntry?.penalizedMs).toBe(5000);

    // Event 2 is 3-note triad rolled within 30ms
    const p1 = engine.handleNoteOn(60, 8100);
    expect(p1.advanced).toBe(false);
    const p2 = engine.handleNoteOn(64, 8115);
    expect(p2.advanced).toBe(false);
    const p3 = engine.handleNoteOn(67, 8130);
    expect(p3.advanced).toBe(true);
    expect(p3.finishedRun).toBe(true);
  });
});

describe('Tempo Mode Engine', () => {
  it('scores timing deadzone and edge decay accurately', () => {
    expect(scoreTimingDelta(0, 150)).toBe(1.0);
    expect(scoreTimingDelta(-35, 150)).toBe(1.0);
    expect(scoreTimingDelta(150, 150)).toBeCloseTo(0.25, 5);
    expect(scoreTimingDelta(151, 150)).toBe(0);
  });

  it('performs greedy per-pitch matching, clamps fast repeats, and tracks misses/extras', () => {
    const score = parseMusicXml(SAMPLE_GRAND_XML);
    const evs = [
      { ...score.events[0], index: 0, beatPos: 0, notes: [{ midi: 60, pitchName: 'C4', step: 'C', alter: 0, octave: 4, staff: 1 as const, voice: '1', hasInlineAccidental: false }, { midi: 64, pitchName: 'E4', step: 'E', alter: 0, octave: 4, staff: 1 as const, voice: '1', hasInlineAccidental: false }], pitches: [60, 64], N: 2 },
      // Fast identical pitch C4 half a beat later at 120 BPM = 250ms apart (< 375ms -> window clamped to 100ms!)
      { ...score.events[0], index: 1, beatPos: 0.5, notes: [{ midi: 60, pitchName: 'C4', step: 'C', alter: 0, octave: 4, staff: 1 as const, voice: '1', hasInlineAccidental: false }], pitches: [60], N: 1 },
    ];

    const engine = new TempoModeEngine({
      events: evs,
      bpm: 120, // 500ms per quarter beat, 250ms per 0.5 beat
      t0Ms: 1000,
      totalBeats: 2,
      matchWindowMs: 150,
      extraNoteGamma: 0.5,
    });

    // Rolled chord: C4 at -10ms, E4 at +20ms -> both in deadzone!
    const f1 = engine.handleNoteOn(60, 990);
    const f2 = engine.handleNoteOn(64, 1020);
    expect(f1.kind).toBe('hit');
    expect(f1.eventIndex).toBe(0);
    expect(f2.kind).toBe('hit');
    expect(f2.eventIndex).toBe(0);

    // Extra wrong note
    const fExtra = engine.handleNoteOn(61, 1100);
    expect(fExtra.kind).toBe('extra');

    // Second C4 at t0 + 250ms = 1250ms: hit at 1280 (+30ms)
    const f3 = engine.handleNoteOn(60, 1280);
    expect(f3.kind).toBe('hit');
    expect(f3.eventIndex).toBe(1);

    const res = engine.getResults();
    expect(res.matchedCount).toBe(3);
    expect(res.missedCount).toBe(0);
    expect(res.extraCount).toBe(1);
    // S_run = (1 + 1 + 1) / (3 + 0.5*1) = 3 / 3.5 = 0.8571
    expect(res.scoreRun).toBeCloseTo(3 / 3.5, 4);
  });
});

describe('Self-Calibrating Huber NNLS Regression', () => {
  it('recovers positive weights robustly despite distraction outliers', () => {
    const logs: WaitEventLog[] = [];
    for (let i = 0; i < 80; i++) {
      const N = (i % 3) + 1;
      const bothHands: 0 | 1 = i % 4 === 0 ? 1 : 0;
      const A = i % 5 === 0 ? 1 : 0;
      const leap = i % 6 === 0 ? 12 : 2;
      const trueLatency =
        400 +
        200 * (N - 1) +
        240 * bothHands +
        160 * A +
        30 * Math.max(0, leap - 7);
      // Inject extreme outliers on a few rows
      const noisy = i === 10 || i === 50 ? 5000 : trueLatency;
      logs.push({
        timestamp: i * 1000,
        eventIndex: i,
        pitches: [60],
        pitchNames: ['C4'],
        keyName: 'C Major',
        fifths: 0,
        elapsedMs: noisy,
        misses: 0,
        penalizedMs: noisy,
        N,
        bothHands,
        A,
        leap,
      });
    }

    const fit = fitSelfCalibratingWeights(logs);
    expect(fit).not.toBeNull();
    expect(fit!.beta0).toBeGreaterThan(330);
    expect(fit!.beta0).toBeLessThan(470);
    expect(fit!.normalizedWeights.polyphony).toBeGreaterThan(0.3);
    expect(fit!.normalizedWeights.bothHands).toBeGreaterThan(0.35);
    expect(fit!.normalizedWeights.accidental).toBeGreaterThan(0.2);
    expect(fit!.normalizedWeights.leap).toBeGreaterThan(0.03);
  });
});
