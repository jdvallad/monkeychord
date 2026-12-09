import { describe, expect, it } from 'vitest';
import { spellMidiForScoreContext } from '../pitchSpelling';
import { ParsedScore } from '../types';

function makeMockScore(
  fifths: number,
  eventsSpec: Array<{
    index: number;
    measureIndex: number;
    notes: Array<{
      midi: number;
      step: string;
      alter: number;
      octave: number;
      hasInlineAccidental?: boolean;
    }>;
  }>
): ParsedScore {
  return {
    title: 'Test Score',
    nativeBpm: 100,
    totalMeasures: 2,
    totalBeats: 8,
    musicXml: '',
    measures: [
      {
        index: 0,
        measureNumber: 1,
        startBeat: 0,
        durationBeats: 4,
        beats: 4,
        beatType: 4,
        fifths,
        mode: 'major',
        keyName: 'Test',
      },
      {
        index: 1,
        measureNumber: 2,
        startBeat: 4,
        durationBeats: 4,
        beats: 4,
        beatType: 4,
        fifths,
        mode: 'major',
        keyName: 'Test',
      },
    ],
    events: eventsSpec.map((e) => ({
      index: e.index,
      measureIndex: e.measureIndex,
      measureNumber: e.measureIndex + 1,
      beatPos: e.index,
      durationBeats: 1,
      pitches: e.notes.map((n) => n.midi),
      N: e.notes.length,
      bothHands: 0,
      A: e.notes.filter((n) => n.hasInlineAccidental).length,
      leap: 0,
      notes: e.notes.map((n) => ({
        midi: n.midi,
        pitchName: `${n.step}${n.octave}`,
        step: n.step,
        alter: n.alter,
        octave: n.octave,
        staff: 1,
        voice: '1',
        hasInlineAccidental: Boolean(n.hasInlineAccidental),
      })),
    })),
  };
}

describe('Key-Aware & Modifier-Intelligent Pitch Spelling', () => {
  it('respects G Major key signature (F# in-key vs F natural modifier)', () => {
    const gMajor = makeMockScore(1, [
      {
        index: 0,
        measureIndex: 0,
        notes: [{ midi: 67, step: 'G', alter: 0, octave: 4 }],
      },
    ]);

    // Playing F#4 (66) in G Major sits on F4 line/space without redundant sharp
    const fSharp = spellMidiForScoreContext(66, gMajor, 0);
    expect(fSharp.step).toBe('F');
    expect(fSharp.octave).toBe(4);
    expect(fSharp.alter).toBe(1);
    expect(fSharp.accidentalGlyph).toBe('');
    expect(fSharp.label).toBe('F♯4');

    // Playing white key F4 (65) in G Major displays a natural (♮) modifier
    const fNat = spellMidiForScoreContext(65, gMajor, 0);
    expect(fNat.step).toBe('F');
    expect(fNat.octave).toBe(4);
    expect(fNat.alter).toBe(0);
    expect(fNat.accidentalGlyph).toBe('♮');
    expect(fNat.label).toBe('F♮4');
  });

  it('respects F Major key signature (Bb in-key vs B natural modifier)', () => {
    const fMajor = makeMockScore(-1, [
      {
        index: 0,
        measureIndex: 0,
        notes: [{ midi: 69, step: 'A', alter: 0, octave: 4 }],
      },
    ]);

    const bFlat = spellMidiForScoreContext(70, fMajor, 0);
    expect(bFlat.step).toBe('B');
    expect(bFlat.alter).toBe(-1);
    expect(bFlat.accidentalGlyph).toBe('');
    expect(bFlat.label).toBe('B♭4');

    const bNat = spellMidiForScoreContext(71, fMajor, 0);
    expect(bNat.step).toBe('B');
    expect(bNat.alter).toBe(0);
    expect(bNat.accidentalGlyph).toBe('♮');
    expect(bNat.label).toBe('B♮4');
  });

  it('tracks measure-local inline accidentals and current-beat printed modifiers cleanly', () => {
    const score = makeMockScore(0, [
      {
        index: 0,
        measureIndex: 0,
        notes: [
          { midi: 61, step: 'C', alter: 1, octave: 4, hasInlineAccidental: true },
        ],
      },
      {
        index: 1,
        measureIndex: 0,
        notes: [{ midi: 62, step: 'D', alter: 0, octave: 4 }],
      },
      {
        index: 2,
        measureIndex: 1, // Next bar resets inline C#4 accidental
        notes: [{ midi: 62, step: 'D', alter: 0, octave: 4 }],
      },
    ]);

    // On event 0 (which asks for printed C#4), pressing white key C4 (60) displays ♮
    const natOnBeat0 = spellMidiForScoreContext(60, score, 0);
    expect(natOnBeat0.step).toBe('C');
    expect(natOnBeat0.accidentalGlyph).toBe('♮');
    expect(natOnBeat0.label).toBe('C♮4');

    // On event 1 in the same measure, C#4 (61) carries over -> no extra accidental needed; C4 (60) needs ♮
    expect(spellMidiForScoreContext(61, score, 1).accidentalGlyph).toBe('');
    expect(spellMidiForScoreContext(60, score, 1).accidentalGlyph).toBe('♮');

    // On event 2 (measure 2), barline resets C4 back to natural -> no ♮ on C4, and 61 needs an accidental modifier again (Db4 next to target D4)
    expect(spellMidiForScoreContext(60, score, 2).accidentalGlyph).toBe('');
    const barResetBlack = spellMidiForScoreContext(61, score, 2);
    expect(barResetBlack.accidentalGlyph).toBe('♭');
    expect(barResetBlack.label).toBe('D♭4');
  });
});
