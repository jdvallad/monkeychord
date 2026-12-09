import { Midi } from 'tonal';
import { OnsetEvent, WaitEventLog } from './types';

export interface WaitStepOutcome {
  completedEventIndex: number;
  advanced: boolean;
  finishedRun: boolean;
  isMiss: boolean;
  missMidi?: number;
  logEntry?: Omit<WaitEventLog, 'id'>;
}

export class WaitModeEngine {
  private events: OnsetEvent[];
  private keyName: string;
  private fifths: number;
  private chordGraceMs: number;
  private missPenaltyLambdaMs: number;
  private latencyCapTMaxMs: number;
  private cadenceMode: boolean;

  private currentIndex = 0;
  private heldPitches = new Set<number>();
  private eventStartTimeMs: number | null = null;
  private currentMisses = 0;
  // Tracks target pitches struck during this event with timestamp for rolled chords
  private struckForCurrent = new Map<number, number>();
  private lastCompletedPitches = new Set<number>();
  private lastCompletedAtMs = -Infinity;
  private completedLogs: Array<Omit<WaitEventLog, 'id'>> = [];
  private finished = false;

  constructor(options: {
    events: OnsetEvent[];
    keyName: string;
    fifths: number;
    chordGraceMs?: number;
    missPenaltyLambdaMs?: number;
    latencyCapTMaxMs?: number;
    cadenceMode?: boolean;
  }) {
    this.events = options.events;
    this.keyName = options.keyName;
    this.fifths = options.fifths;
    this.chordGraceMs = options.chordGraceMs ?? 70;
    this.missPenaltyLambdaMs = options.missPenaltyLambdaMs ?? 300;
    this.latencyCapTMaxMs = options.latencyCapTMaxMs ?? 5000;
    this.cadenceMode = Boolean(options.cadenceMode);
  }

  public start(nowMs: number): void {
    this.eventStartTimeMs = nowMs;
  }

  public getCurrentIndex(): number {
    return this.currentIndex;
  }

  public isFinished(): boolean {
    return this.finished;
  }

  public getHeldPitches(): Set<number> {
    return new Set(this.heldPitches);
  }

  public getStruckForCurrent(): Set<number> {
    return new Set(this.struckForCurrent.keys());
  }

  public getLogs(): Array<Omit<WaitEventLog, 'id'>> {
    return this.completedLogs;
  }

  public handleNoteOn(midi: number, timestampMs: number): WaitStepOutcome {
    const wasAlreadyHeld = this.heldPitches.has(midi);
    this.heldPitches.add(midi);

    if (this.finished || this.currentIndex >= this.events.length) {
      return {
        completedEventIndex: this.currentIndex,
        advanced: false,
        finishedRun: true,
        isMiss: false,
      };
    }

    if (this.eventStartTimeMs === null) {
      this.eventStartTimeMs = timestampMs;
    }

    const current = this.events[this.currentIndex];
    const matchedPitch = this.cadenceMode ? current.pitches[0] ?? midi : midi;
    const targetSet = new Set(current.pitches);

    // Ignore hardware switch bounce or duplicate NoteOn from holding/re-triggering the key that just completed the prior event
    if (
      !this.cadenceMode &&
      !targetSet.has(midi) &&
      this.lastCompletedPitches.has(midi) &&
      (wasAlreadyHeld || timestampMs - this.lastCompletedAtMs < 65)
    ) {
      return {
        completedEventIndex: this.currentIndex,
        advanced: false,
        finishedRun: false,
        isMiss: false,
      };
    }

    if (!this.cadenceMode && !targetSet.has(midi)) {
      this.currentMisses += 1;
      return {
        completedEventIndex: this.currentIndex,
        advanced: false,
        finishedRun: false,
        isMiss: true,
        missMidi: midi,
      };
    }

    // Target pitch struck! Record timestamp for chord grace window
    this.struckForCurrent.set(matchedPitch, timestampMs);

    // Prune any struck pitch that was released BEFORE all notes arrived AND outside grace window
    for (const [p, struckAt] of this.struckForCurrent.entries()) {
      if (!this.heldPitches.has(p) && timestampMs - struckAt > this.chordGraceMs) {
        this.struckForCurrent.delete(p);
      }
    }

    // Check completion:
    // Every target pitch must have been struck (or currently held if N > 1 and at least one fresh note struck,
    // wait: requiring all target pitches freshly struck during this event prevents held notes from e_{i-1}
    // prematurely completing repeated notes!).
    const allStruck = current.pitches.every((p) => this.struckForCurrent.has(p));

    // Also allow sustained chord tones when N > 1 if they are actively held AND at least one new target key
    // was pressed on this event (common legato chord voicing), provided the held note isn't an identical single-note repeat.
    const allHeldAndAtLeastOneStruck =
      current.N > 1 &&
      current.pitches.every((p) => this.heldPitches.has(p)) &&
      this.struckForCurrent.size > 0;

    if (!allStruck && !allHeldAndAtLeastOneStruck) {
      return {
        completedEventIndex: this.currentIndex,
        advanced: false,
        finishedRun: false,
        isMiss: false,
      };
    }

    // Completed current event!
    const rawElapsed = Math.max(
      0,
      timestampMs - (this.eventStartTimeMs ?? timestampMs)
    );
    const penalizedMs =
      Math.min(rawElapsed, this.latencyCapTMaxMs) +
      this.missPenaltyLambdaMs * this.currentMisses;

    const logEntry: Omit<WaitEventLog, 'id'> = {
      timestamp: Date.now(),
      eventIndex: current.index,
      pitches: [...current.pitches],
      pitchNames: current.pitches.map((m) => Midi.midiToNoteName(m, { sharps: true }) ?? String(m)),
      keyName: this.keyName,
      fifths: this.fifths,
      elapsedMs: Math.round(rawElapsed),
      misses: this.currentMisses,
      penalizedMs: Math.round(penalizedMs),
      N: current.N,
      bothHands: current.bothHands,
      A: current.A,
      leap: current.leap,
    };

    this.completedLogs.push(logEntry);

    const completedIdx = this.currentIndex;
    this.lastCompletedPitches = new Set(current.pitches);
    this.lastCompletedAtMs = timestampMs;
    this.currentIndex += 1;
    this.currentMisses = 0;
    this.struckForCurrent.clear();
    this.eventStartTimeMs = timestampMs;

    if (this.currentIndex >= this.events.length) {
      this.finished = true;
    }

    return {
      completedEventIndex: completedIdx,
      advanced: true,
      finishedRun: this.finished,
      isMiss: false,
      logEntry,
    };
  }

  public handleNoteOff(midi: number): void {
    this.heldPitches.delete(midi);
  }
}
