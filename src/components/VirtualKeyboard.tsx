import React, { memo, useMemo } from 'react';
import { Midi } from 'tonal';
import { ParsedScore, StaffMode, WordsRange } from '../core/types';

interface VirtualKeyboardProps {
  activeMidiNotes: Set<number>;
  targetMidiNotes: Set<number>;
  scalePitchClasses?: Set<number>;
  errorMidiNote?: number | null;
  errorMidiNotes?: Set<number>;
  startMidi?: number; // default 36 (C2)
  endMidi?: number; // default 84 (C6)
  rangeMode?: WordsRange;
  qwertyEnabled?: boolean;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
}

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

function snapDownToWhite(midi: number): number {
  const pc = ((midi % 12) + 12) % 12;
  return BLACK_PCS.has(pc) ? midi - 1 : midi;
}

function snapUpToWhite(midi: number): number {
  const pc = ((midi % 12) + 12) % 12;
  return BLACK_PCS.has(pc) ? midi + 1 : midi;
}

export function computeKeyboardBounds(
  range: WordsRange,
  staff: StaffMode,
  score: ParsedScore
): { startMidi: number; endMidi: number } {
  let minMidi = Infinity;
  let maxMidi = -Infinity;
  for (const ev of score.events) {
    for (const p of ev.pitches) {
      if (p < minMidi) minMidi = p;
      if (p > maxMidi) maxMidi = p;
    }
  }
  const hasNotes = Number.isFinite(minMidi) && Number.isFinite(maxMidi);

  if (range === '5key' || range === '1oct') {
    if (!hasNotes) {
      return staff === 'bass'
        ? { startMidi: 48, endMidi: 60 }
        : { startMidi: 60, endMidi: 72 };
    }
    if (minMidi >= 60 && maxMidi <= 72) return { startMidi: 60, endMidi: 72 };
    if (minMidi >= 48 && maxMidi <= 60) return { startMidi: 48, endMidi: 60 };
    const octBase = Math.floor(minMidi / 12) * 12;
    if (maxMidi <= octBase + 12) {
      return { startMidi: octBase, endMidi: octBase + 12 };
    }
    if (range === '5key') {
      return {
        startMidi: octBase,
        endMidi: Math.max(octBase + 12, Math.ceil(maxMidi / 12) * 12),
      };
    }
    const mid = (minMidi + maxMidi) / 2;
    return staff === 'bass' || mid < 58
      ? { startMidi: 48, endMidi: 60 }
      : { startMidi: 60, endMidi: 72 };
  }

  if (range === '2oct') {
    if (!hasNotes) {
      return staff === 'bass'
        ? { startMidi: 36, endMidi: 60 }
        : { startMidi: 48, endMidi: 72 };
    }
    if (minMidi >= 48 && maxMidi <= 72) return { startMidi: 48, endMidi: 72 };
    if (minMidi >= 60 && maxMidi <= 84) return { startMidi: 60, endMidi: 84 };
    if (minMidi >= 36 && maxMidi <= 60) return { startMidi: 36, endMidi: 60 };
    const mid = (minMidi + maxMidi) / 2;
    return staff === 'bass' || mid < 54
      ? { startMidi: 36, endMidi: 60 }
      : { startMidi: 48, endMidi: 72 };
  }

  return {
    startMidi: hasNotes ? Math.min(36, snapDownToWhite(minMidi)) : 36,
    endMidi: hasNotes ? Math.max(84, snapUpToWhite(maxMidi)) : 84,
  };
}

// QWERTY home-row mapping centered at C4 (MIDI 60) -> B5 (MIDI 76)
export const QWERTY_TO_MIDI: Record<string, number> = {
  a: 60, // C4
  w: 61, // C#4
  s: 62, // D4
  e: 63, // D#4
  d: 64, // E4
  f: 65, // F4
  t: 66, // F#4
  g: 67, // G4
  y: 68, // G#4
  h: 69, // A4
  u: 70, // A#4
  j: 71, // B4
  k: 72, // C5
  o: 73, // C#5
  l: 74, // D5
  p: 75, // D#5
  ';': 76, // E5
};

const MIDI_TO_QWERTY = Object.fromEntries(
  Object.entries(QWERTY_TO_MIDI).map(([k, v]) => [v, k.toUpperCase()])
);

/**
 * Strict 1-to-1 mapping of held/error MIDI notes onto the visible keyboard range.
 * Notes outside `[startMidi, endMidi]` are returned in `unmappedNotes` instead of
 * being wrapped or transposed onto another octave.
 */
export function mapMidiNotesToVisibleRange(
  notes: Set<number>,
  startMidi: number,
  endMidi: number,
  _rangeMode?: WordsRange,
  _preferredOctaveBase?: number | null
): {
  visibleMap: Map<number, number>;
  unmappedNotes: number[];
} {
  const visibleMap = new Map<number, number>();
  const unmappedNotes: number[] = [];

  for (const midi of notes) {
    if (midi >= startMidi && midi <= endMidi) {
      visibleMap.set(midi, midi);
    } else {
      unmappedNotes.push(midi);
    }
  }
  unmappedNotes.sort((a, b) => a - b);

  return { visibleMap, unmappedNotes };
}

const VirtualKeyboardInner: React.FC<VirtualKeyboardProps> = ({
  activeMidiNotes,
  targetMidiNotes,
  scalePitchClasses,
  errorMidiNote = null,
  errorMidiNotes,
  startMidi = 36,
  endMidi = 84,
  rangeMode = 'full',
  qwertyEnabled = false,
  onNoteOn,
  onNoteOff,
}) => {
  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: Array<{ midi: number; label: string; index: number }> = [];
    const blacks: Array<{ midi: number; leftPercent: number; label: string }> = [];

    for (let m = startMidi; m <= endMidi; m++) {
      const pc = ((m % 12) + 12) % 12;
      const name = Midi.midiToNoteName(m, { sharps: true }) ?? String(m);
      if (!BLACK_PCS.has(pc)) {
        whites.push({ midi: m, label: name, index: whites.length });
      }
    }

    const totalWhites = whites.length;
    let whiteCounter = 0;
    for (let m = startMidi; m <= endMidi; m++) {
      const pc = ((m % 12) + 12) % 12;
      const name = Midi.midiToNoteName(m, { sharps: true }) ?? String(m);
      if (!BLACK_PCS.has(pc)) {
        whiteCounter++;
      } else {
        const leftPercent = ((whiteCounter - 0.34) / totalWhites) * 100;
        blacks.push({ midi: m, leftPercent, label: name });
      }
    }

    return { whiteKeys: whites, blackKeys: blacks };
  }, [startMidi, endMidi]);

  const blackWidthPercent = (0.64 / Math.max(1, whiteKeys.length)) * 100;

  const { visibleMap: visibleActiveMap, unmappedNotes } = useMemo(
    () => mapMidiNotesToVisibleRange(activeMidiNotes, startMidi, endMidi),
    [activeMidiNotes, startMidi, endMidi]
  );

  const visibleErrorSet = useMemo(() => {
    const out = new Set<number>();
    if (errorMidiNote !== null && errorMidiNote >= startMidi && errorMidiNote <= endMidi) {
      out.add(errorMidiNote);
    }
    if (errorMidiNotes) {
      for (const m of errorMidiNotes) {
        if (m >= startMidi && m <= endMidi) out.add(m);
      }
    }
    return out;
  }, [errorMidiNote, errorMidiNotes, startMidi, endMidi]);

  // Temporary ghost keys rendered on the far left/right for out-of-range held keys
  const { leftGhostMidis, rightGhostMidis } = useMemo(() => {
    const outsideSet = new Set<number>(unmappedNotes);
    if (
      errorMidiNote !== null &&
      (errorMidiNote < startMidi || errorMidiNote > endMidi)
    ) {
      outsideSet.add(errorMidiNote);
    }
    if (errorMidiNotes) {
      for (const m of errorMidiNotes) {
        if (m < startMidi || m > endMidi) {
          outsideSet.add(m);
        }
      }
    }
    const left: number[] = [];
    const right: number[] = [];
    for (const m of Array.from(outsideSet).sort((a, b) => a - b)) {
      if (m < startMidi) left.push(m);
      else if (m > endMidi) right.push(m);
    }
    return { leftGhostMidis: left, rightGhostMidis: right };
  }, [unmappedNotes, errorMidiNote, errorMidiNotes, startMidi, endMidi]);

  const widthClass =
    rangeMode === '5key' || rangeMode === '1oct'
      ? 'max-w-xl mx-auto'
      : rangeMode === '2oct'
        ? 'max-w-4xl mx-auto'
        : 'w-full';

  const renderOutOfRangeGhost = (midi: number) => {
    const pc = ((midi % 12) + 12) % 12;
    const isBlack = BLACK_PCS.has(pc);
    const label = Midi.midiToNoteName(midi, { sharps: true }) ?? String(midi);

    if (!isBlack) {
      return (
        <div
          key={`ghost-${midi}`}
          data-out-of-range-key={label}
          aria-label={`Out-of-range key ${label}`}
          className="relative h-full w-9 sm:w-10 rounded-b-[4px] border border-[#dc2626] bg-[#f87171] shadow-md flex flex-col justify-end items-center pb-1"
        >
          <span className="text-[8px] sm:text-[9px] font-mono font-bold leading-none text-[#450a0a]">
            {label}
          </span>
        </div>
      );
    }

    return (
      <div
        key={`ghost-${midi}`}
        data-out-of-range-key={label}
        aria-label={`Out-of-range key ${label}`}
        className="relative h-full w-9 sm:w-10 rounded-b-[4px] bg-[#1b1e26]/90 border border-[#2e323f] flex justify-center"
      >
        <div
          style={{ width: '64%' }}
          className="h-[60%] rounded-b-[4px] border border-[#b91c1c] bg-[#ef4444] shadow-md flex flex-col justify-end items-center pb-1"
        >
          <span className="text-[7px] sm:text-[8px] font-mono font-bold leading-none text-[#450a0a]">
            {label}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className={`${widthClass} select-none transition-all overflow-visible`}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7b8090]">
        <div className="flex items-center gap-2">
          <span>
            Live Keyboard ({Midi.midiToNoteName(startMidi)} –{' '}
            {Midi.midiToNoteName(endMidi)})
          </span>
          {unmappedNotes.length > 0 && (
            <span className="rounded bg-[#f87171]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#fca5a5]">
              Out of range:{' '}
              {unmappedNotes
                .map((m) => Midi.midiToNoteName(m, { sharps: true }) ?? m)
                .join(', ')}
            </span>
          )}
        </div>
        {qwertyEnabled && (
          <span className="hidden sm:inline font-mono">
            QWERTY: A S D F G H J K L (W E T Y U O P sharps)
          </span>
        )}
      </div>

      {/* Main keyboard sits at fixed width; out-of-range keys float outside cleanly without resizing it */}
      <div className="relative h-24 w-full">
        {leftGhostMidis.length > 0 && (
          <div
            data-out-of-range-tray="left"
            className="pointer-events-none absolute top-0 bottom-0 right-full mr-3 z-20 flex items-stretch gap-1 rounded-xl border border-dashed border-red-500/60 bg-[#181317]/95 p-1 shadow-xl"
          >
            <span className="absolute -top-4 left-1 whitespace-nowrap font-mono text-[9px] font-bold uppercase tracking-wider text-red-400">
              ◀ out of range
            </span>
            {leftGhostMidis.map(renderOutOfRangeGhost)}
          </div>
        )}

        <div
          data-live-keyboard-main="true"
          className="relative h-full w-full overflow-hidden rounded-xl border border-[#2e323f] bg-[#16181d] p-1"
        >
          <div className="relative flex h-full w-full gap-[1px]">
            {whiteKeys.map((k) => {
              const isActive = visibleActiveMap.has(k.midi);
              const isError = visibleErrorSet.has(k.midi);
              const isTarget = targetMidiNotes.has(k.midi);
              const isInScale = scalePitchClasses?.has(((k.midi % 12) + 12) % 12) ?? false;
              const isC = k.midi % 12 === 0;
              const qwerty = qwertyEnabled ? MIDI_TO_QWERTY[k.midi] : undefined;

              let bg = 'bg-[#d8dbe2] hover:bg-[#eceef2]';
              if (isError) bg = 'bg-[#f87171]';
              else if (isActive) bg = 'bg-[#4ade80]';
              else if (isTarget) bg = 'bg-[#fef08a] border-b-4 border-b-[#ca8a04] hover:bg-[#fde047]';
              else if (isInScale) bg = 'bg-[#e2b714]/20 border-b-2 border-b-[#e2b714]/70';

              return (
                <button
                  key={k.midi}
                  type="button"
                  aria-label={`Piano key ${k.label}`}
                  onMouseDown={() => onNoteOn(k.midi)}
                  onMouseUp={() => onNoteOff(k.midi)}
                  onMouseLeave={() => {
                    if (isActive) onNoteOff(k.midi);
                  }}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    onNoteOn(k.midi);
                  }}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    onNoteOff(k.midi);
                  }}
                  className={`relative flex-1 rounded-b-[4px] transition-colors flex flex-col justify-end items-center pb-1 ${bg}`}
                >
                  {qwerty && (
                    <span className="text-[9px] font-mono font-semibold text-[#5a6070]/85 leading-none mb-0.5">
                      {qwerty}
                    </span>
                  )}
                  <span
                    className={`text-[8px] sm:text-[9px] font-mono leading-none ${
                      isError
                        ? 'font-bold text-[#450a0a]'
                        : isTarget
                          ? 'font-bold text-[#422006]'
                          : isC
                            ? 'font-bold text-[#1f2430]'
                            : 'font-semibold text-[#3f4556]'
                    }`}
                  >
                    {k.label}
                  </span>
                </button>
              );
            })}

            {blackKeys.map((k) => {
              const isActive = visibleActiveMap.has(k.midi);
              const isError = visibleErrorSet.has(k.midi);
              const isTarget = targetMidiNotes.has(k.midi);
              const isInScale = scalePitchClasses?.has(((k.midi % 12) + 12) % 12) ?? false;
              const qwerty = qwertyEnabled ? MIDI_TO_QWERTY[k.midi] : undefined;
              const defaultBlackLabel =
                rangeMode === 'full' ? k.label.replace(/\d+$/, '') : k.label;

              let bg = 'bg-[#1c1f26] hover:bg-[#2a2f3a] border-[#0f1116]';
              if (isError) bg = 'bg-[#ef4444] border-[#b91c1c]';
              else if (isActive) bg = 'bg-[#22c55e] border-[#15803d]';
              else if (isTarget) bg = 'bg-[#eab308] border-[#fef08a] hover:bg-[#facc15]';
              else if (isInScale) bg = 'bg-[#4f4214] border-[#e2b714]/70';

              return (
                <button
                  key={k.midi}
                  type="button"
                  aria-label={`Piano key ${k.label}`}
                  style={{
                    left: `${k.leftPercent}%`,
                    width: `${blackWidthPercent}%`,
                  }}
                  onMouseDown={() => onNoteOn(k.midi)}
                  onMouseUp={() => onNoteOff(k.midi)}
                  onMouseLeave={() => {
                    if (isActive) onNoteOff(k.midi);
                  }}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    onNoteOn(k.midi);
                  }}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    onNoteOff(k.midi);
                  }}
                  className={`absolute top-0 z-10 h-[60%] rounded-b-[4px] border shadow-md transition-colors flex flex-col justify-end items-center pb-1 ${bg}`}
                >
                  {qwerty && (
                    <span className="text-[8px] font-mono text-[#e2b714]/90 leading-none mb-0.5">
                      {qwerty}
                    </span>
                  )}
                  <span
                    className={`text-[7px] sm:text-[8px] font-mono leading-none ${
                      isError
                        ? 'font-bold text-[#450a0a]'
                        : isTarget
                          ? 'font-bold text-[#422006]'
                          : isActive
                            ? 'font-bold text-[#052e16]'
                            : 'text-[#9ca3af]'
                    }`}
                  >
                    {defaultBlackLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {rightGhostMidis.length > 0 && (
          <div
            data-out-of-range-tray="right"
            className="pointer-events-none absolute top-0 bottom-0 left-full ml-3 z-20 flex items-stretch gap-1 rounded-xl border border-dashed border-red-500/60 bg-[#181317]/95 p-1 shadow-xl"
          >
            <span className="absolute -top-4 right-1 whitespace-nowrap font-mono text-[9px] font-bold uppercase tracking-wider text-red-400">
              out of range ▶
            </span>
            {rightGhostMidis.map(renderOutOfRangeGhost)}
          </div>
        )}
      </div>
    </div>
  );
};

VirtualKeyboardInner.displayName = 'VirtualKeyboard';

export const VirtualKeyboard = memo(VirtualKeyboardInner);
