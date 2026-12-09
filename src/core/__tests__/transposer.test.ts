import { beforeAll, describe, expect, it } from 'vitest';
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import { BUILT_IN_CORPUS } from '../../corpus/builtInPieces';
import { sliceMusicXmlMeasures } from '../musicxmlSlicer';
import { transposeMusicXml } from '../musicxmlTransposer';
import { generateProceduralTest } from '../proceduralGenerator';
import { WordsConfig } from '../types';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => ({
    font: '',
    measureText: (txt: string) => ({
      width: txt.length * 7,
      actualBoundingBoxAscent: 8,
      actualBoundingBoxDescent: 2,
    }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    fillRect: () => {},
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

describe('MusicXML Transposer & Beginner Range Modes', () => {
  it('transposes real MusicXML slices across all 12 keys and loads cleanly in OSMD', async () => {
    const div = document.createElement('div');
    document.body.appendChild(div);
    const osmd = new OpenSheetMusicDisplay(div, {
      backend: 'svg',
      autoResize: false,
    });

    const minuet = BUILT_IN_CORPUS.find((p) => p.id === 'petzold-minuet-g')!;
    const sliced = sliceMusicXmlMeasures(minuet.musicXml, 0, 4);
    const origCount = sliced.parsed.events.length;

    const allFifths = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
    for (const f of allFifths) {
      const res = transposeMusicXml(sliced.slicedXml, f);
      expect(res.targetFifths).toBe(f);
      expect(res.parsed.measures[0].fifths).toBe(f);
      expect(res.parsed.events.length).toBe(origCount);
      await expect(osmd.load(res.transposedXml)).resolves.toBeDefined();
    }

    // Check minor-key chromatic accidental preservation: Fur Elise (A minor -> C minor, +3m)
    const furElise = BUILT_IN_CORPUS.find((p) => p.id === 'beethoven-fur-elise')!;
    const eliseCm = transposeMusicXml(furElise.musicXml, -3);
    expect(eliseCm.targetKeyName).toBe('C Minor');
    // Opening E5-D#5-E5 in A minor becomes G5-F#5-G5 in C minor (MIDI 79, 78, 79)
    expect(eliseCm.parsed.events[0].pitches).toEqual([79]);
    expect(eliseCm.parsed.events[1].pitches).toEqual([78]);
    expect(eliseCm.parsed.events[1].A).toBe(1);

    div.remove();
  });

  it('constrains 5-key and 1-octave procedural drills cleanly across all patterns', () => {
    const patterns: WordsConfig['pattern'][] = [
      'notes',
      'intervals',
      'triads',
      'arpeggios',
      'progressions',
      'mixed',
    ];

    for (const pattern of patterns) {
      const res5 = generateProceduralTest({
        pattern,
        staff: 'treble',
        keyPool: 'locked',
        lockedKeyFifths: 0,
        lockedMode: 'major',
        range: '5key',
        accidentals: false,
        inversions: false,
        rhythms: false,
        measures: 4,
      });
      // In C major 5-key treble: all pitches must lie within C4 (60) .. G4 (67)
      for (const ev of res5.score.events) {
        for (const p of ev.pitches) {
          expect(p).toBeGreaterThanOrEqual(60);
          expect(p).toBeLessThanOrEqual(67);
        }
      }

      const resOct = generateProceduralTest({
        pattern,
        staff: 'treble',
        keyPool: 'locked',
        lockedKeyFifths: 0,
        lockedMode: 'major',
        range: '1oct',
        accidentals: false,
        inversions: false,
        rhythms: false,
        measures: 4,
      });
      for (const ev of resOct.score.events) {
        for (const p of ev.pitches) {
          expect(p).toBeGreaterThanOrEqual(60);
          expect(p).toBeLessThanOrEqual(72);
        }
      }
    }
  });
});
