import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';

(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
import { BUILT_IN_CORPUS } from '../../corpus/builtInPieces';
import {
  computeKeyboardBounds,
  mapMidiNotesToVisibleRange,
  VirtualKeyboard,
} from '../../components/VirtualKeyboard';
import { generateProceduralTest } from '../proceduralGenerator';
import {
  filterMusicXmlStaff,
  getScorePitchSpan,
  maxSemitonesForRange,
  selectQuoteForConfig,
} from '../quotesSelector';

describe('Quotes Range/Hand Filtering & Shrinking Keyboard Bounds', () => {
  it('isolates treble or bass hand cleanly from grand-staff MusicXML', () => {
    const minuet = BUILT_IN_CORPUS.find((p) => p.id === 'petzold-minuet-g')!;
    const trebleOnly = filterMusicXmlStaff(minuet.musicXml, 'treble');
    expect(trebleOnly).not.toContain('<staves>2</staves>');
    expect(trebleOnly).not.toContain('<backup>');

    const res = selectQuoteForConfig(
      BUILT_IN_CORPUS,
      { pieceId: 'random', sliceMeasures: 4, randomSlice: true, randomKey: false },
      'treble',
      '1oct'
    );
    const { span } = getScorePitchSpan(res.score);
    expect(span).toBeLessThanOrEqual(12);
    expect(res.rangeNotice).toBeNull();
  });

  it('finds 5-key Quotes slices when treble hand is active', () => {
    const res = selectQuoteForConfig(
      BUILT_IN_CORPUS,
      { pieceId: 'random', sliceMeasures: 4, randomSlice: true, randomKey: false },
      'treble',
      '5key'
    );
    const { span } = getScorePitchSpan(res.score);
    expect(span).toBeLessThanOrEqual(7);
    expect(res.rangeNotice).toBeNull();
  });

  it('shrinks VirtualKeyboard bounds for 5-key and 1-oct modes', () => {
    const res5 = generateProceduralTest({
      pattern: 'notes',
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
    const b5 = computeKeyboardBounds('5key', 'treble', res5.score);
    expect(b5).toEqual({ startMidi: 60, endMidi: 72 });

    const resBass5 = generateProceduralTest({
      pattern: 'notes',
      staff: 'bass',
      keyPool: 'locked',
      lockedKeyFifths: 0,
      lockedMode: 'major',
      range: '5key',
      accidentals: false,
      inversions: false,
      rhythms: false,
      measures: 8,
    });
    const allBassPitches = resBass5.score.events.flatMap((e) => e.pitches);
    expect(Math.min(...allBassPitches)).toBeGreaterThanOrEqual(48);
    expect(Math.max(...allBassPitches)).toBeLessThanOrEqual(55);
    expect(computeKeyboardBounds('5key', 'bass', resBass5.score)).toEqual({
      startMidi: 48,
      endMidi: 60,
    });

    const b1oct = computeKeyboardBounds('1oct', 'treble', res5.score);
    expect(b1oct.endMidi - b1oct.startMidi).toBe(12);
    expect(b1oct.startMidi % 12).toBe(0);

    const b2octGrand = computeKeyboardBounds(
      '2oct',
      'grand',
      generateProceduralTest({
        pattern: 'mixed',
        staff: 'grand',
        keyPool: 'locked',
        lockedKeyFifths: 0,
        lockedMode: 'major',
        range: '2oct',
        accidentals: false,
        inversions: false,
        rhythms: false,
        measures: 4,
      }).score
    );
    expect(b2octGrand.startMidi).toBe(48);
    expect(b2octGrand.endMidi).toBe(72);

    const quote2Oct = selectQuoteForConfig(
      BUILT_IN_CORPUS,
      { pieceId: 'random', sliceMeasures: 4, randomSlice: true, randomKey: false },
      'grand',
      '2oct'
    );
    expect(getScorePitchSpan(quote2Oct.score).span).toBeLessThanOrEqual(24);

    // 2-oct mode maps all 25 keys C3..C5 1-to-1 without shifting octave
    const mapped2Oct = mapMidiNotesToVisibleRange(new Set([48, 60, 72]), 48, 72, '2oct', 60);
    expect(mapped2Oct.visibleMap.get(48)).toBe(48);
    expect(mapped2Oct.visibleMap.get(60)).toBe(60);
    expect(mapped2Oct.visibleMap.get(72)).toBe(72);

    const bFull = computeKeyboardBounds('full', 'treble', res5.score);
    expect(bFull.startMidi).toBe(36);
    expect(bFull.endMidi).toBe(84);
  });

  it('maps keys 1-to-1 without octave wrapping and renders temporary red ghost keys for out-of-range presses', () => {
    // 1-to-1 pitch mapping even in 1-oct and 5-key modes: out-of-range keys are NOT transposed onto C4..C5
    const mapped1Oct = mapMidiNotesToVisibleRange(new Set([48, 64, 78]), 60, 72, '1oct');
    expect(mapped1Oct.visibleMap.size).toBe(1);
    expect(mapped1Oct.visibleMap.get(64)).toBe(64);
    expect(mapped1Oct.unmappedNotes).toEqual([48, 78]);

    // Exact in-range C5 (72) must map only to C5 (72)
    const exact1Oct = mapMidiNotesToVisibleRange(new Set([72]), 60, 72, '1oct');
    expect(exact1Oct.visibleMap.get(72)).toBe(72);
    expect(exact1Oct.visibleMap.has(60)).toBe(false);

    // Full mode does not octave-wrap out-of-range keys onto C2–C6
    const mappedFull = mapMidiNotesToVisibleRange(new Set([24]), 36, 84, 'full');
    expect(mappedFull.visibleMap.size).toBe(0);
    expect(mappedFull.unmappedNotes).toEqual([24]);

    // Render VirtualKeyboard in 5-key mode (C4..G4 = 60..67) with out-of-range held keys:
    // - D3 (50, white) below range -> temporary far-left red white key labeled D3
    // - F#5 (78, black) above range -> temporary far-right red black key labeled F#5
    // - D4 (62) untouched (must NOT light up green for D3!)
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(VirtualKeyboard, {
          activeMidiNotes: new Set<number>([50, 78]),
          targetMidiNotes: new Set<number>(),
          errorMidiNote: null,
          startMidi: 60,
          endMidi: 67,
          rangeMode: '5key',
          qwertyEnabled: false,
          onNoteOn: () => {},
          onNoteOff: () => {},
        })
      );
    });

    const d4Key = container.querySelector('button[aria-label="Piano key D4"]') as HTMLButtonElement;
    const cs4Key = container.querySelector('button[aria-label="Piano key C#4"]') as HTMLButtonElement;
    expect(d4Key).toBeTruthy();
    expect(d4Key.className).not.toContain('bg-[#4ade80]');
    expect(d4Key.textContent).toBe('D4');
    expect(cs4Key.textContent).toBe('C#4');

    const ghostLeft = container.querySelector('[data-out-of-range-key="D3"]') as HTMLElement;
    const ghostRight = container.querySelector('[data-out-of-range-key="F#5"]') as HTMLElement;
    const mainBoard = container.querySelector('[data-live-keyboard-main="true"]') as HTMLElement;
    const leftTray = container.querySelector('[data-out-of-range-tray="left"]') as HTMLElement;
    const rightTray = container.querySelector('[data-out-of-range-tray="right"]') as HTMLElement;
    expect(ghostLeft).toBeTruthy();
    expect(ghostLeft.textContent).toBe('D3');
    expect(ghostRight).toBeTruthy();
    expect(ghostRight.textContent).toBe('F#5');
    expect(leftTray).toBeTruthy();
    expect(rightTray).toBeTruthy();
    // Out-of-range trays float independently outside the main live keyboard without altering its keys
    expect(mainBoard.contains(ghostLeft)).toBe(false);
    expect(mainBoard.contains(ghostRight)).toBe(false);
    expect(container.textContent).toContain('Out of range: D3, F#5');
    expect(container.textContent).not.toContain('QWERTY:');

    // Re-render after releasing keys -> temporary ghost keys vanish cleanly, QWERTY enabled shows labels
    act(() => {
      root.render(
        React.createElement(VirtualKeyboard, {
          activeMidiNotes: new Set<number>(),
          targetMidiNotes: new Set<number>(),
          errorMidiNote: null,
          startMidi: 60,
          endMidi: 67,
          rangeMode: '5key',
          qwertyEnabled: true,
          onNoteOn: () => {},
          onNoteOff: () => {},
        })
      );
    });
    expect(container.querySelector('[data-out-of-range-key="D3"]')).toBeNull();
    expect(container.querySelector('[data-out-of-range-key="F#5"]')).toBeNull();
    expect(container.textContent).toContain('QWERTY:');
    expect(container.querySelector('button[aria-label="Piano key E4"]')?.textContent).toContain('D');

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('supports Random (12 keys vs easy keys) and Fixed key transposition in Quotes', () => {
    for (let i = 0; i < 8; i += 1) {
      const easyQuote = selectQuoteForConfig(
        BUILT_IN_CORPUS,
        {
          pieceId: 'petzold-minuet-g',
          sliceMeasures: 4,
          randomSlice: false,
          randomKey: true,
          randomKeyPool: 'easy',
        },
        'grand',
        'full'
      );
      expect(Math.abs(easyQuote.score.measures[0].fifths)).toBeLessThanOrEqual(2);
    }

    const fixedQuote = selectQuoteForConfig(
      BUILT_IN_CORPUS,
      {
        pieceId: 'petzold-minuet-g',
        sliceMeasures: 4,
        randomSlice: false,
        randomKey: false,
        fixedKeyFifths: 2,
      },
      'grand',
      'full'
    );
    expect(fixedQuote.targetFifths).toBe(2);
    expect(fixedQuote.score.measures[0].fifths).toBe(2);

    // Full range allows any full piano piece cleanly without false 2-oct warnings
    expect(maxSemitonesForRange('full')).toBe(128);
    for (let i = 0; i < 6; i += 1) {
      const fullQuote = selectQuoteForConfig(
        BUILT_IN_CORPUS,
        {
          pieceId: 'random',
          sliceMeasures: 4,
          randomSlice: true,
          randomKey: true,
          randomKeyPool: 'all12',
        },
        'grand',
        'full'
      );
      expect(fullQuote.rangeNotice).toBeNull();
    }

    // Wide-span pieces show warning in 2oct and clear it completely when switching to 'full'
    const twoOctWide = selectQuoteForConfig(
      BUILT_IN_CORPUS,
      { pieceId: 'game-ff7-one-winged', sliceMeasures: 4, randomSlice: false },
      'grand',
      '2oct'
    );
    expect(twoOctWide.rangeNotice).toContain('2-oct');
    const fullWide = selectQuoteForConfig(
      BUILT_IN_CORPUS,
      { pieceId: 'game-ff7-one-winged', sliceMeasures: 4, randomSlice: false },
      'grand',
      'full'
    );
    expect(fullWide.rangeNotice).toBeNull();
  });

  it('lights up all simultaneous errorMidiNotes across in-range and out-of-range keys', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(VirtualKeyboard, {
          activeMidiNotes: new Set<number>(),
          targetMidiNotes: new Set<number>([60]),
          errorMidiNotes: new Set<number>([61, 64, 50]), // C#4 (black), E4 (white), D3 (out-of-range ghost)
          startMidi: 60,
          endMidi: 67,
          rangeMode: '5key',
          qwertyEnabled: false,
          onNoteOn: () => {},
          onNoteOff: () => {},
        })
      );
    });

    const cs4Key = container.querySelector('button[aria-label="Piano key C#4"]') as HTMLButtonElement;
    const e4Key = container.querySelector('button[aria-label="Piano key E4"]') as HTMLButtonElement;
    const ghostLeft = container.querySelector('[data-out-of-range-key="D3"]') as HTMLElement;
    expect(cs4Key.className).toContain('bg-[#ef4444]');
    expect(e4Key.className).toContain('bg-[#f87171]');
    expect(ghostLeft).toBeTruthy();
    expect(ghostLeft.className).toContain('bg-[#f87171]');

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
