import { Midi } from 'tonal';
import {
  OnsetEvent,
  TempoExtraNote,
  TempoNoteResult,
} from './types';

interface ScheduledTargetNote {
  id: number;
  eventIndex: number;
  midi: number;
  pitchName: string;
  staff: 1 | 2;
  targetTimeMs: number;
  effectiveWindowMs: number;
  expectedHoldMs: number;
  isStaccato: boolean;
  targetVelocity?: number;
  matched: boolean;
  missed: boolean;
  hitTimeMs: number | null;
  releaseTimeMs: number | null;
  heldMs: number | null;
  holdScore: number;
  playedVelocity: number;
  deltaMs: number | null;
  timingScore: number;
  score: number;
}

export interface TempoMatchFeedback {
  kind: 'hit' | 'extra';
  midi: number;
  targetMidi?: number;
  eventIndex?: number;
  deltaMs?: number;
  score?: number;
}

export interface TempoNoteOffFeedback {
  eventIndex: number;
  midi: number;
  heldMs: number;
  expectedHoldMs: number;
  holdScore: number;
  isShort: boolean;
}

/**
 * Per-note timing score s(dt) (Page 29):
 * - 1.0 if |dt| <= deadzoneMs (default 35ms; wider in Training Mode)
 * - 1.0 - 0.75 * (|dt| - deadzoneMs) / (W_match - deadzoneMs) if deadzoneMs < |dt| <= W_match
 * Decays to 0.25 at the edge of W_match.
 */
export function scoreTimingDelta(
  deltaMs: number,
  windowMs: number,
  deadzoneMs = 35
): number {
  const absDt = Math.abs(deltaMs);
  if (absDt > windowMs) return 0;
  const deadzone = Math.min(deadzoneMs, windowMs);
  if (absDt <= deadzone) return 1.0;
  const span = Math.max(1, windowMs - deadzone);
  return Math.max(0.25, 1.0 - 0.75 * ((absDt - deadzone) / span));
}

/**
 * Hold duration ratio check for sustained notes (>= 240ms written).
 * Releases holding >= 65% of expected duration score 1.0 to allow natural phrasing.
 * Short notes (< 240ms) and staccato notes always score 1.0 on hold.
 */
export function scoreHoldDuration(
  heldMs: number,
  expectedHoldMs: number,
  isStaccato = false
): number {
  if (isStaccato || expectedHoldMs < 240) return 1.0;
  const minFullHold = expectedHoldMs * 0.65;
  if (heldMs >= minFullHold) return 1.0;
  const ratio = Math.max(0, heldMs / Math.max(1, minFullHold));
  return Math.max(0.15, Math.min(1, ratio));
}

export class TempoModeEngine {
  private events: OnsetEvent[];
  private bpm: number;
  private t0Ms: number;
  private baseMatchWindowMs: number;
  private deadzoneMs: number;
  private extraNoteGamma: number;
  private calibrationOffsetMs: number;
  private cadenceMode: boolean;
  private targets: ScheduledTargetNote[] = [];
  private extraNotes: TempoExtraNote[] = [];
  private endTimeMs: number;
  private heldKeyTargets = new Map<number, ScheduledTargetNote>();
  private pedaledTargets = new Map<number, ScheduledTargetNote>();
  private sustainPedalDown = false;
  private hasReleaseTracking = false;

  constructor(options: {
    events: OnsetEvent[];
    bpm: number;
    t0Ms: number;
    totalBeats: number;
    matchWindowMs?: number;
    deadzoneMs?: number;
    extraNoteGamma?: number;
    calibrationOffsetMs?: number;
    cadenceMode?: boolean;
  }) {
    this.events = options.events;
    this.bpm = Math.max(20, options.bpm);
    this.t0Ms = options.t0Ms;
    this.baseMatchWindowMs = options.matchWindowMs ?? 150;
    this.deadzoneMs = options.deadzoneMs ?? 35;
    this.extraNoteGamma = options.extraNoteGamma ?? 0.5;
    this.calibrationOffsetMs = options.calibrationOffsetMs ?? 0;
    this.cadenceMode = Boolean(options.cadenceMode);

    const msPerBeat = 60000 / this.bpm;
    let nextId = 0;

    // Build flat scheduled target notes
    const rawTargets: ScheduledTargetNote[] = [];
    for (const ev of this.events) {
      const targetTimeMs =
        this.t0Ms + ev.beatPos * msPerBeat + this.calibrationOffsetMs;
      const expectedHoldMs = Math.max(
        60,
        Math.round((ev.holdBeats ?? ev.durationBeats) * msPerBeat)
      );
      // Deduplicate pitches within the same event if both hands double a unison
      const seenPitches = new Set<number>();
      for (const note of ev.notes) {
        if (seenPitches.has(note.midi)) continue;
        seenPitches.add(note.midi);
        rawTargets.push({
          id: nextId++,
          eventIndex: ev.index,
          midi: note.midi,
          pitchName:
            note.pitchName ||
            Midi.midiToNoteName(note.midi, { sharps: true }) ||
            String(note.midi),
          staff: note.staff,
          targetTimeMs,
          effectiveWindowMs: this.baseMatchWindowMs,
          expectedHoldMs,
          isStaccato: Boolean(note.isStaccato || ev.isStaccato),
          targetVelocity: note.velocity ?? ev.velocity,
          matched: false,
          missed: false,
          hitTimeMs: null,
          releaseTimeMs: null,
          heldMs: null,
          holdScore: 1.0,
          playedVelocity: 0,
          deltaMs: null,
          timingScore: 0,
          score: 0,
        });
      }
    }

    // Clamp window to 0.4 * dt_adj if identical pitches appear back-to-back faster than 375ms
    const byPitch = new Map<number, ScheduledTargetNote[]>();
    for (const t of rawTargets) {
      const list = byPitch.get(t.midi) ?? [];
      list.push(t);
      byPitch.set(t.midi, list);
    }

    for (const list of byPitch.values()) {
      list.sort((a, b) => a.targetTimeMs - b.targetTimeMs);
      for (let i = 0; i < list.length; i++) {
        let minGap = Infinity;
        if (i > 0) {
          minGap = Math.min(minGap, list[i].targetTimeMs - list[i - 1].targetTimeMs);
        }
        if (i < list.length - 1) {
          minGap = Math.min(minGap, list[i + 1].targetTimeMs - list[i].targetTimeMs);
        }
        if (minGap < 375) {
          list[i].effectiveWindowMs = Math.min(
            this.baseMatchWindowMs,
            Math.max(35, 0.4 * minGap)
          );
        }
      }
    }

    this.targets = rawTargets;
    const lastTargetTime =
      rawTargets.length > 0
        ? rawTargets[rawTargets.length - 1].targetTimeMs + this.baseMatchWindowMs + 150
        : this.t0Ms + options.totalBeats * msPerBeat;
    const measureEndTime =
      this.t0Ms + options.totalBeats * msPerBeat + 120;
    this.endTimeMs = Math.max(lastTargetTime, measureEndTime);
  }

  public getT0Ms(): number {
    return this.t0Ms;
  }

  public getMatchWindowMs(): number {
    return this.baseMatchWindowMs;
  }

  public getEndTimeMs(): number {
    return this.endTimeMs;
  }

  public getTargetTimestampForEvent(eventIndex: number): number {
    const ev = this.events[eventIndex];
    if (!ev) return this.t0Ms;
    return this.t0Ms + ev.beatPos * (60000 / this.bpm) + this.calibrationOffsetMs;
  }

  /**
   * Current active event index along the continuous clock.
   */
  public getActiveEventIndex(nowMs: number): number {
    if (this.events.length === 0) return 0;
    const msPerBeat = 60000 / this.bpm;
    const elapsedBeats = (nowMs - this.t0Ms - this.calibrationOffsetMs) / msPerBeat;
    if (elapsedBeats < 0) return 0;

    let active = 0;
    for (let i = 0; i < this.events.length; i++) {
      if (this.events[i].beatPos <= elapsedBeats + 0.001) {
        active = i;
      } else {
        break;
      }
    }
    return active;
  }

  /**
   * Nearest written event index to nowMs (anchors early/late extra taps to the beat the player aimed for).
   */
  public getNearestEventIndex(nowMs: number): number {
    if (this.events.length === 0) return 0;
    const msPerBeat = 60000 / this.bpm;
    const elapsedBeats = (nowMs - this.t0Ms - this.calibrationOffsetMs) / msPerBeat;
    let bestIdx = 0;
    let bestDiff = Math.abs(this.events[0].beatPos - elapsedBeats);
    for (let i = 1; i < this.events.length; i++) {
      const diff = Math.abs(this.events[i].beatPos - elapsedBeats);
      if (diff <= bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      } else {
        break;
      }
    }
    return bestIdx;
  }

  /**
   * Resolve which beat event should host error feedback for an unmatched note.
   * Keeps the anchor on an unresolved active cursor event when hitting its written pitch
   * past the beat midpoint, and never lets an already-resolved previous beat steal
   * early/unmatched attempts aimed at an upcoming unresolved beat.
   */
  public getErrorAnchorEventIndex(
    midi: number,
    nowMs: number
  ): { eventIndex: number; isTargetPitch: boolean; deltaMs: number } {
    if (this.events.length === 0) {
      return { eventIndex: 0, isTargetPitch: false, deltaMs: 0 };
    }
    const isEventResolved = (evIdx: number): boolean => {
      const evTargets = this.targets.filter((t) => t.eventIndex === evIdx);
      return evTargets.length > 0 && evTargets.every((t) => t.matched || t.missed);
    };
    const getEventWindowMs = (evIdx: number): number => {
      let maxWin = 0;
      for (const t of this.targets) {
        if (t.eventIndex === evIdx && t.effectiveWindowMs > maxWin) {
          maxWin = t.effectiveWindowMs;
        }
      }
      return maxWin > 0 ? maxWin : this.baseMatchWindowMs;
    };

    const nearestIdx = this.getNearestEventIndex(nowMs);
    const activeIdx = this.getActiveEventIndex(nowMs);
    let chosenIdx = nearestIdx;

    if (nearestIdx !== activeIdx) {
      const activeUnresolvedWithMidi = this.targets.some(
        (t) =>
          t.eventIndex === activeIdx &&
          !t.matched &&
          !t.missed &&
          t.midi === midi
      );
      const nearestHasMidi =
        this.events[nearestIdx]?.pitches.includes(midi) ?? false;
      if (activeUnresolvedWithMidi && !nearestHasMidi) {
        chosenIdx = activeIdx;
      }
    }

    // If the candidate beat is already completed/expired and we are cleanly past its match window,
    // attribute forward to the next upcoming unresolved beat (e.g. during half/dotted-half holds or early taps).
    if (
      isEventResolved(chosenIdx) &&
      nowMs > this.getTargetTimestampForEvent(chosenIdx) + getEventWindowMs(chosenIdx)
    ) {
      for (let i = chosenIdx + 1; i < this.events.length; i++) {
        if (!isEventResolved(i) && nowMs <= this.getTargetTimestampForEvent(i)) {
          chosenIdx = i;
          break;
        }
      }
    }

    const ev = this.events[chosenIdx];
    const isTargetPitch = ev?.pitches.includes(midi) ?? false;
    const targetTimeMs = this.getTargetTimestampForEvent(chosenIdx);
    return {
      eventIndex: chosenIdx,
      isTargetPitch,
      deltaMs: Math.round(nowMs - targetTimeMs),
    };
  }

  /**
   * Finalize a matched note's sounding duration upon physical release or pedal lift.
   */
  private finalizeRelease(
    target: ScheduledTargetNote,
    releaseTimestampMs: number
  ): TempoNoteOffFeedback {
    const hitMs = target.hitTimeMs ?? releaseTimestampMs;
    const heldMs = Math.max(0, Math.round(releaseTimestampMs - hitMs));
    const holdScore = scoreHoldDuration(
      heldMs,
      target.expectedHoldMs,
      target.isStaccato
    );
    target.releaseTimeMs = releaseTimestampMs;
    target.heldMs = heldMs;
    target.holdScore = holdScore;
    // Penalize short releases up to 35% of the note's timing score
    target.score = target.timingScore * (1 - 0.35 * (1 - holdScore));

    return {
      eventIndex: target.eventIndex,
      midi: target.midi,
      heldMs,
      expectedHoldMs: target.expectedHoldMs,
      holdScore,
      isShort: !target.isStaccato && target.expectedHoldMs >= 420 && holdScore < 0.65,
    };
  }

  /**
   * Greedy per-pitch matching rule (Page 28-29):
   * 1. Earliest unmatched target note with pitch p satisfying |t - t*_i| <= W_match
   * 2. Mark matched, record signed dt = t - t*_i
   * 3. Otherwise increment extra/wrong notes (E_extra)
   */
  public handleNoteOn(
    midi: number,
    eventTimestampMs: number,
    velocity = 0
  ): TempoMatchFeedback {
    let bestTarget: ScheduledTargetNote | null = null;
    for (const target of this.targets) {
      if (target.matched || target.missed) continue;
      if (!this.cadenceMode && target.midi !== midi) continue;
      const absDt = Math.abs(eventTimestampMs - target.targetTimeMs);
      if (absDt <= target.effectiveWindowMs) {
        bestTarget = target; // targets are sorted by event/timestamp, so first is earliest!
        break;
      }
    }

    if (bestTarget) {
      // If real release events are active, re-striking the same key ends prior sounding instances cleanly
      if (this.hasReleaseTracking) {
        const priorHeld = this.heldKeyTargets.get(midi);
        if (priorHeld && priorHeld.releaseTimeMs === null) {
          this.finalizeRelease(priorHeld, eventTimestampMs);
        }
        const priorPedaled = this.pedaledTargets.get(midi);
        if (priorPedaled && priorPedaled.releaseTimeMs === null) {
          this.finalizeRelease(priorPedaled, eventTimestampMs);
          this.pedaledTargets.delete(midi);
        }
      }

      const dt = eventTimestampMs - bestTarget.targetTimeMs;
      const noteScore = scoreTimingDelta(
        dt,
        bestTarget.effectiveWindowMs,
        this.deadzoneMs
      );
      bestTarget.matched = true;
      bestTarget.hitTimeMs = eventTimestampMs;
      bestTarget.deltaMs = dt;
      bestTarget.timingScore = noteScore;
      bestTarget.score = noteScore;
      bestTarget.playedVelocity = velocity;
      this.heldKeyTargets.set(midi, bestTarget);
      return {
        kind: 'hit',
        midi,
        targetMidi: bestTarget.midi,
        eventIndex: bestTarget.eventIndex,
        deltaMs: Math.round(dt),
        score: noteScore,
      };
    }

    this.extraNotes.push({
      timeMs: eventTimestampMs,
      midi,
      pitchName: Midi.midiToNoteName(midi, { sharps: true }) ?? String(midi),
    });

    return {
      kind: 'extra',
      midi,
    };
  }

  /**
   * Track key-up to grade how long notes are held compared to written duration.
   * When the sustain pedal (CC64) is held down, note release waits until pedal lift.
   */
  public handleNoteOff(
    midi: number,
    releaseTimestampMs: number
  ): TempoNoteOffFeedback | null {
    this.hasReleaseTracking = true;
    const active = this.heldKeyTargets.get(midi);
    if (!active) return null;
    this.heldKeyTargets.delete(midi);

    if (this.sustainPedalDown) {
      this.pedaledTargets.set(midi, active);
      return null;
    }
    return this.finalizeRelease(active, releaseTimestampMs);
  }

  /**
   * Track sustain pedal (MIDI CC64): depressing keeps released notes ringing;
   * lifting finalizes hold duration for all pedaled notes.
   */
  public handleSustainPedal(down: boolean, timestampMs: number): void {
    this.hasReleaseTracking = true;
    this.sustainPedalDown = down;
    if (!down) {
      for (const [midi, target] of this.pedaledTargets.entries()) {
        if (!this.heldKeyTargets.has(midi) && target.releaseTimeMs === null) {
          this.finalizeRelease(target, timestampMs);
        }
      }
      this.pedaledTargets.clear();
    }
  }

  /**
   * Advance clock to expire missed target notes past t*_i + W_match.
   * Returns newly missed notes on this tick.
   */
  public tick(nowMs: number): TempoNoteResult[] {
    const newlyMissed: TempoNoteResult[] = [];
    for (const target of this.targets) {
      if (!target.matched && !target.missed) {
        if (nowMs > target.targetTimeMs + target.effectiveWindowMs) {
          target.missed = true;
          newlyMissed.push({
            eventIndex: target.eventIndex,
            midi: target.midi,
            pitchName: target.pitchName,
            staff: target.staff,
            targetTimeMs: target.targetTimeMs,
            hitTimeMs: null,
            deltaMs: null,
            score: 0,
            status: 'missed',
          });
        }
      }
    }
    return newlyMissed;
  }

  public isComplete(nowMs: number): boolean {
    if (nowMs >= this.endTimeMs) return true;
    return this.targets.length > 0 && this.targets.every((t) => t.matched || t.missed);
  }

  public getResults(): {
    noteResults: TempoNoteResult[];
    extraNotes: TempoExtraNote[];
    scoreRun: number;
    pitchAccuracy: number;
    rhythmAccuracy: number;
    holdAccuracy?: number;
    shortReleasesCount: number;
    dynamicContrastScore?: number;
    meanDeltaMs: number;
    jitterMs: number;
    matchedCount: number;
    missedCount: number;
    extraCount: number;
    totalNotes: number;
  } {
    // Mark any unresolved targets as missed at final tally
    for (const t of this.targets) {
      if (!t.matched) {
        t.missed = true;
      }
    }

    const noteResults: TempoNoteResult[] = this.targets.map((t) => ({
      eventIndex: t.eventIndex,
      midi: t.midi,
      pitchName: t.pitchName,
      staff: t.staff,
      targetTimeMs: t.targetTimeMs,
      hitTimeMs: t.hitTimeMs,
      releaseTimeMs: t.releaseTimeMs,
      heldMs: t.heldMs,
      expectedHoldMs: t.expectedHoldMs,
      holdScore: t.holdScore,
      playedVelocity: t.playedVelocity > 0 ? t.playedVelocity : undefined,
      deltaMs: t.deltaMs,
      score: t.score,
      status: t.matched ? 'matched' : 'missed',
    }));

    const totalNotes = this.targets.length;
    const matched = this.targets.filter((t) => t.matched);
    const matchedCount = matched.length;
    const missedCount = totalNotes - matchedCount;
    const extraCount = this.extraNotes.length;

    const sumScores = matched.reduce((acc, t) => acc + t.score, 0);
    const denom = totalNotes + this.extraNoteGamma * extraCount;
    const scoreRun = denom > 0 ? Math.min(1, Math.max(0, sumScores / denom)) : 1;
    const pitchAccuracy = totalNotes > 0 ? matchedCount / totalNotes : 1;

    // Rhythm fidelity: matched timing+hold quality scaled gently by coverage (unless Rhythm Mode where rests/extra taps count strictly)
    const matchedRhythmMean = matchedCount > 0 ? sumScores / matchedCount : 0;
    const rhythmAccuracy = this.cadenceMode
      ? scoreRun
      : totalNotes > 0
        ? Math.min(1, Math.max(0, matchedRhythmMean * (0.75 + 0.25 * pitchAccuracy)))
        : 1;

    // Hold accuracy over sustained matched notes whose release was observed
    const holdSamples = matched.filter(
      (t) => t.heldMs !== null && !t.isStaccato && t.expectedHoldMs >= 240
    );
    const holdAccuracy =
      holdSamples.length > 0
        ? holdSamples.reduce((acc, t) => acc + t.holdScore, 0) / holdSamples.length
        : undefined;
    const shortReleasesCount = holdSamples.filter((t) => t.holdScore < 0.75).length;

    // Dynamic contrast score (informational, only when score has dynamics & MIDI has real velocity)
    let dynamicContrastScore: number | undefined;
    const dynPairs = matched.filter(
      (t) => t.playedVelocity > 0 && t.targetVelocity !== undefined
    );
    if (dynPairs.length >= 4) {
      const targetVels = dynPairs.map((t) => t.targetVelocity!);
      const targetRange = Math.max(...targetVels) - Math.min(...targetVels);
      if (targetRange >= 16) {
        const playedVels = dynPairs.map((t) => t.playedVelocity);
        const meanT = targetVels.reduce((a, b) => a + b, 0) / dynPairs.length;
        const meanP = playedVels.reduce((a, b) => a + b, 0) / dynPairs.length;
        let num = 0;
        let denT = 0;
        let denP = 0;
        for (let i = 0; i < dynPairs.length; i++) {
          const dt = targetVels[i] - meanT;
          const dp = playedVels[i] - meanP;
          num += dt * dp;
          denT += dt * dt;
          denP += dp * dp;
        }
        const stdP = Math.sqrt(denP / dynPairs.length);
        if (stdP < 3) {
          dynamicContrastScore = 0.35;
        } else if (denT > 0 && denP > 0) {
          const r = num / Math.sqrt(denT * denP);
          dynamicContrastScore = Math.max(0.25, Math.min(1, 0.5 + 0.5 * r));
        }
      }
    }

    const deltas = matched
      .map((t) => t.deltaMs)
      .filter((d): d is number => d !== null);

    const meanDeltaMs =
      deltas.length > 0
        ? deltas.reduce((acc, d) => acc + d, 0) / deltas.length
        : 0;

    const variance =
      deltas.length > 1
        ? deltas.reduce((acc, d) => acc + Math.pow(d - meanDeltaMs, 2), 0) /
          deltas.length
        : 0;
    const jitterMs = Math.sqrt(variance);

    return {
      noteResults,
      extraNotes: [...this.extraNotes],
      scoreRun,
      pitchAccuracy,
      rhythmAccuracy,
      holdAccuracy,
      shortReleasesCount,
      dynamicContrastScore,
      meanDeltaMs,
      jitterMs,
      matchedCount,
      missedCount,
      extraCount,
      totalNotes,
    };
  }
}
