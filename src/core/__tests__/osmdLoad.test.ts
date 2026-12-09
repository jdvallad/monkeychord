import { beforeAll, describe, expect, it } from 'vitest';
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import { BUILT_IN_CORPUS } from '../../corpus/builtInPieces';
import { sliceMusicXmlMeasures } from '../musicxmlSlicer';
import { generateProceduralTest } from '../proceduralGenerator';
import { WordsConfig } from '../types';

beforeAll(() => {
  // Stub minimal 2D canvas context so OSMD VexFlowTextMeasurer doesn't warn in jsdom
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

describe('Real OpenSheetMusicDisplay.load() Validation', () => {
  it('loads all 12 major keys across all procedural patterns into real OSMD without error', async () => {
    const div = document.createElement('div');
    document.body.appendChild(div);
    const osmd = new OpenSheetMusicDisplay(div, {
      backend: 'svg',
      autoResize: false,
    });

    const fifthsList = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
    const patterns: WordsConfig['pattern'][] = [
      'notes',
      'intervals',
      'triads',
      'sevenths',
      'arpeggios',
      'progressions',
      'mixed',
    ];

    for (const fifths of fifthsList) {
      for (const pattern of patterns) {
        const gen = generateProceduralTest({
          pattern,
          staff: 'grand',
          keyPool: 'locked',
          lockedKeyFifths: fifths,
          lockedMode: 'major',
          accidentals: true,
          inversions: true,
          rhythms: true,
          measures: 4,
        });
        await expect(osmd.load(gen.score.musicXml)).resolves.toBeDefined();
      }
    }

    for (const mode of ['minor', 'harmonicMinor', 'dorian', 'mixolydian'] as const) {
      const gen = generateProceduralTest({
        pattern: 'sevenths',
        staff: 'grand',
        keyPool: 'locked',
        lockedKeyFifths: -1,
        lockedMode: mode,
        accidentals: false,
        inversions: true,
        rhythms: true,
        measures: 4,
      });
      await expect(osmd.load(gen.score.musicXml)).resolves.toBeDefined();
    }

    div.remove();
  }, 15000);

  it('loads all built-in corpus pieces and 4-bar slices into real OSMD without error', async () => {
    const div = document.createElement('div');
    document.body.appendChild(div);
    const osmd = new OpenSheetMusicDisplay(div, {
      backend: 'svg',
      autoResize: false,
    });

    for (const piece of BUILT_IN_CORPUS) {
      await expect(osmd.load(piece.musicXml)).resolves.toBeDefined();
      const sliced = sliceMusicXmlMeasures(piece.musicXml, 2, 4);
      expect(sliced.slicedXml.startsWith('<?xml')).toBe(true);
      await expect(osmd.load(sliced.slicedXml)).resolves.toBeDefined();
    }

    div.remove();
  }, 60000);
});
