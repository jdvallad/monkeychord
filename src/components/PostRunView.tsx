import React, { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  Star,
} from 'lucide-react';
import { Midi } from 'tonal';
import {
  computeAllElos,
  EloModeCategory,
  EloPoint,
  getRunCategory,
  getRunRhythmScore,
  TempoEloSummary,
  ThreeEloBundle,
} from '../core/eloEngine';
import {
  getRunStageMissReason,
  RoadmapStage,
  StageProgress,
} from '../core/roadmap';
import { OnsetEvent, TempoRunSummary } from '../core/types';
import { RunTimelineChart } from './RunCharts';

interface PostRunViewProps {
  run: TempoRunSummary;
  events: OnsetEvent[];
  matchWindowMs: number;
  xpEarned?: number;
  eloBundle?: ThreeEloBundle;
  stageProgress?: StageProgress | null;
  nextStage?: RoadmapStage | null;
  onStartStage?: (stage: RoadmapStage) => void;
  onNextTest: () => void;
  onRetrySame: () => void;
  onOpenTelemetry: () => void;
}

const HelpTooltip: React.FC<{ text: string }> = ({ text }) => (
  <span className="group relative inline-flex items-center">
    <button
      type="button"
      aria-label={text}
      title={text}
      className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#7b8090] hover:text-[#e2e4e9] focus:outline-none"
    >
      <HelpCircle className="h-3.5 w-3.5" />
    </button>
    <span
      role="tooltip"
      className="pointer-events-none absolute left-1/2 top-full z-30 mt-1.5 w-64 -translate-x-1/2 rounded-lg border border-[#323846] bg-[#14161c] p-2.5 text-[11px] font-normal leading-relaxed text-[#cfd3df] opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
    >
      {text}
    </span>
  </span>
);

function formatDeltaBadge(point?: EloPoint): {
  text: string;
  className: string;
  tag?: string;
} {
  if (!point) {
    return {
      text: 'unchanged',
      className: 'border-[#2c313d] bg-[#20242d] text-[#7b8090]',
    };
  }
  const deltaText =
    point.delta > 0
      ? `+${point.delta}`
      : point.delta < 0
        ? `${point.delta}`
        : '±0';
  const className =
    point.delta > 0
      ? 'border-emerald-500/35 bg-emerald-500/15 text-[#4ade80]'
      : point.delta < 0
        ? 'border-rose-500/35 bg-rose-500/15 text-[#f87171]'
        : 'border-[#383d4d] bg-[#2a2e39] text-[#9ba1b0]';

  let tag: string | undefined;
  if (point.cappedByCeiling) {
    tag = 'ceiling';
  } else if (point.isCrossUpdate) {
    tag = `${point.weightFactor.toFixed(1)}× cross`;
  }

  return { text: deltaText, className, tag };
}

function getScoreTone(pct: number, active: boolean, activeClass: string): string {
  if (!active) return 'text-[#6b7280]';
  if (pct >= 90) return 'text-[#4ade80]';
  if (pct >= 75) return activeClass;
  return 'text-[#f87171]';
}

interface PillarCardConfig {
  id: EloModeCategory;
  label: string;
  dotColor: string;
  borderClass: string;
  scoreLabel: string;
  scoreClass: string;
  scoreSub: string;
  eloSummary: TempoEloSummary;
  impactPoint?: EloPoint;
  tooltip: string;
}

export const PostRunView: React.FC<PostRunViewProps> = ({
  run,
  events,
  matchWindowMs,
  xpEarned,
  eloBundle,
  stageProgress,
  nextStage,
  onStartStage,
  onNextTest,
  onRetrySame,
  onOpenTelemetry,
}) => {
  const category = getRunCategory(run);
  const isWait = category === 'wait';
  const isRhythm = category === 'rhythm';

  const resolvedElos = useMemo(
    () => eloBundle ?? computeAllElos([run]),
    [eloBundle, run]
  );
  const impact = resolvedElos.impactByRunRef.get(run);

  const tempoPct = Math.round(run.scoreRun * 100);
  const rhythmPct = Math.round(getRunRhythmScore(run) * 100);
  const waitPct = Math.round(run.pitchAccuracy * 100);

  const modeTitle =
    category === 'wait'
      ? 'Note Mode Complete'
      : category === 'rhythm'
        ? 'Rhythm Mode Complete'
        : 'Flow Mode Complete';

  const badgeModeLabel = run.trainingMode
    ? 'Training'
    : category === 'tempo'
      ? 'Flow'
      : category === 'rhythm'
        ? 'Rhythm'
        : 'Note';

  const pillars: PillarCardConfig[] = [
    {
      id: 'tempo',
      label: 'Flow',
      dotColor: '#e2b714',
      borderClass:
        category === 'tempo'
          ? 'border-[#e2b714]/55 ring-1 ring-[#e2b714]/20'
          : 'border-[#2a2e39]',
      scoreLabel: category === 'tempo' ? `${tempoPct}%` : '—',
      scoreClass: getScoreTone(tempoPct, category === 'tempo', 'text-[#e2b714]'),
      scoreSub:
        category === 'tempo'
          ? `${run.bpm} BPM · ${run.matchedNotes}/${run.totalNotes} notes`
          : isRhythm
            ? 'Unpitched rhythm drill'
            : 'Unpaced sight-reading',
      eloSummary: resolvedElos.tempo,
      impactPoint: impact?.tempo,
      tooltip:
        'Flow combines pitch accuracy, beat alignment, hold duration, and BPM speed. Flow runs update Flow Elo (1.0×) and cross-train Rhythm (0.6×) and Note (0.5×). Easy drills hit a FIDE ceiling (+260 above task).',
    },
    {
      id: 'rhythm',
      label: 'Rhythm',
      dotColor: '#38bdf8',
      borderClass:
        category === 'rhythm'
          ? 'border-sky-400/55 ring-1 ring-sky-400/20'
          : category === 'tempo'
            ? 'border-sky-400/25'
            : 'border-[#2a2e39]',
      scoreLabel: isWait ? '—' : `${rhythmPct}%`,
      scoreClass: getScoreTone(rhythmPct, !isWait, 'text-sky-400'),
      scoreSub: isWait
        ? 'Unpaced (no metronome)'
        : `${run.meanDeltaMs >= 0 ? '+' : ''}${Math.round(run.meanDeltaMs)}ms Δt · ±${Math.round(run.jitterMs)}ms jitter${
            run.holdAccuracy !== undefined
              ? ` · ${Math.round(run.holdAccuracy * 100)}% hold`
              : ''
          }`,
      eloSummary: resolvedElos.rhythm,
      impactPoint: impact?.rhythm,
      tooltip:
        'Rhythm isolates beat timing, onset stability (±jitter), and note hold duration — tested directly in Rhythm Mode (1.0× Elo) and cross-trained during Flow Mode (0.6× Elo).',
    },
    {
      id: 'wait',
      label: 'Note',
      dotColor: '#4ade80',
      borderClass:
        category === 'wait'
          ? 'border-emerald-400/55 ring-1 ring-emerald-400/20'
          : category === 'tempo'
            ? 'border-emerald-400/25'
            : 'border-[#2a2e39]',
      scoreLabel: isRhythm ? '—' : `${waitPct}%`,
      scoreClass: getScoreTone(waitPct, !isRhythm, 'text-[#e2b714]'),
      scoreSub: isRhythm
        ? 'Single-key pulse drill'
        : isWait
          ? `${Math.round(run.medianLatencyMs)}ms med · ${Math.round(run.npm)} NPM`
          : `${run.matchedNotes}/${run.totalNotes} pitches @ ${run.bpm} BPM`,
      eloSummary: resolvedElos.wait,
      impactPoint: impact?.wait,
      tooltip:
        'Note tracks clean note & chord recognition accuracy plus fluent decode speed (with a calm-learner floor at 90%+ pitch so careful deliberate reading is rewarded). Updated 1.0× in Note Mode and 0.5× in Flow Mode.',
    },
  ];

  // Slowest / troubled events
  const worstEvents = [...run.eventDetails]
    .sort((a, b) => {
      if (isWait) {
        const scoreA = (a.latencyMs ?? 0) + (a.misses ?? 0) * 300;
        const scoreB = (b.latencyMs ?? 0) + (b.misses ?? 0) * 300;
        return scoreB - scoreA;
      }
      const missDiff = (b.missedCount ?? 0) - (a.missedCount ?? 0);
      if (missDiff !== 0) return missDiff;
      return Math.abs(b.meanDeltaMs ?? 999) - Math.abs(a.meanDeltaMs ?? 999);
    })
    .slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-5xl rounded-2xl border border-[#2f3441] bg-[#20232b] p-5 sm:p-7 shadow-xl">
      {/* Header row */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#2d323e] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#7b8090]">
            <span>{modeTitle}</span>
            <span>•</span>
            <span className="text-[#e2b714]">{run.keyName}</span>
            {xpEarned !== undefined && xpEarned > 0 && (
              <>
                <span>•</span>
                <span className="rounded bg-[#e2b714]/15 px-1.5 py-0.5 font-mono font-bold text-[#e2b714]">
                  +{xpEarned} XP
                </span>
              </>
            )}
          </div>
          <h2 className="mt-0.5 text-lg font-semibold text-[#e2e4e9]">
            {run.sourceTitle}
          </h2>
        </div>

        {/* Mode & Track badge */}
        <div className="flex items-center gap-2 rounded-xl border border-[#2f3441] bg-[#181a20] px-3.5 py-2 text-xs">
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
              run.trainingMode
                ? 'bg-[#e2b714]/15 text-[#e2b714]'
                : 'bg-[#2a2e39] text-[#9ba1b0]'
            }`}
          >
            {badgeModeLabel}
          </span>
          <span className="font-mono font-semibold text-[#e2e4e9]">
            {isWait
              ? 'Note Mode (Unpaced)'
              : isRhythm
                ? `${run.bpm} BPM · Rhythm`
                : `${run.bpm} BPM`}
          </span>
        </div>
      </div>

      {/* Active Roadmap Mission Progress */}
      {stageProgress &&
        (() => {
          const missReason = getRunStageMissReason(run, stageProgress.stage);
          return (
            <div
              className={`mb-5 rounded-xl border p-3.5 ${
                stageProgress.completed
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-[#e2b714]/35 bg-[#e2b714]/5'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  {stageProgress.completed && (
                    <CheckCircle2 className="h-4 w-4 text-[#4ade80]" />
                  )}
                  <span className="font-semibold text-[#e2e4e9]">
                    Phase {stageProgress.stage.phaseIndex} · Level{' '}
                    {stageProgress.stage.code}: {stageProgress.stage.title}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((idx) => (
                      <Star
                        key={idx}
                        className={`h-3.5 w-3.5 ${
                          stageProgress.stars >= idx
                            ? 'fill-[#e2b714] text-[#e2b714]'
                            : 'text-[#3c4252]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 text-xs font-mono">
                  <span className="text-[#9ba1b0]">
                    {stageProgress.qualifyingRuns}/
                    {stageProgress.stage.goalRuns} passed
                    {stageProgress.stage.minDistinctKeys
                      ? ` · ${stageProgress.distinctKeys}/${stageProgress.stage.minDistinctKeys} keys`
                      : stageProgress.stage.minDistinctPieces
                        ? ` · ${stageProgress.distinctPieces}/${stageProgress.stage.minDistinctPieces} pieces`
                        : ''}
                  </span>
                  {stageProgress.completed &&
                    nextStage &&
                    nextStage.id !== stageProgress.stage.id &&
                    onStartStage && (
                      <button
                        type="button"
                        onClick={() => onStartStage(nextStage)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#4ade80] px-2.5 py-1 font-sans text-xs font-bold text-[#181a20] hover:bg-[#6ee79a]"
                      >
                        Next Level ({nextStage.code}){' '}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                </div>
              </div>

              {missReason && !stageProgress.completed && (
                <p className="mt-1.5 text-xs text-amber-300">
                  Run didn&apos;t qualify: {missReason}
                </p>
              )}

              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#181a20]">
                <div
                  className={`h-full rounded-full transition-all ${
                    stageProgress.completed ? 'bg-[#4ade80]' : 'bg-[#e2b714]'
                  }`}
                  style={{ width: `${stageProgress.progressPct}%` }}
                />
              </div>
            </div>
          );
        })()}

      {/* Three-Pillar Report: Tempo · Rhythm · Wait Scores + Elos */}
      <div className="mb-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
        {pillars.map((p) => {
          const eloBadge = formatDeltaBadge(p.impactPoint);
          const displayElo =
            p.impactPoint?.eloAfter ?? p.eloSummary.currentElo;
          return (
            <div
              key={p.id}
              data-testid={`postrun-pillar-${p.id}`}
              className={`rounded-xl border bg-[#181a20] p-4 ${p.borderClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: p.dotColor }}
                  />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#cfd3df]">
                    {p.label}
                  </span>
                  <HelpTooltip text={p.tooltip} />
                </div>
                <span className="font-mono text-[10px] text-[#7b8090]">
                  {p.eloSummary.rankTitle}
                </span>
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#7b8090]">
                    Run Score
                  </div>
                  <div className={`font-mono text-3xl font-bold ${p.scoreClass}`}>
                    {p.scoreLabel}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-[#7b8090]">
                    {p.label} Elo
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="font-mono text-2xl font-bold text-[#e2e4e9]">
                      {displayElo}
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-xs font-bold ${eloBadge.className}`}
                    >
                      {eloBadge.text}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#242833] pt-2 text-[11px] font-mono text-[#7b8090]">
                <span>{p.scoreSub}</span>
                {eloBadge.tag && (
                  <span className="rounded bg-[#222631] px-1.5 py-0.5 text-[10px] text-[#9ba1b0]">
                    {eloBadge.tag}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Secondary Telemetry Strip */}
      <div className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-[#2a2e39] bg-[#181a20] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-[#7b8090]">speed:</span>
          <span className="font-mono font-bold text-[#e2e4e9]">
            {Math.round(run.npm)} NPM
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[#7b8090]">
            {isWait ? 'median latency:' : 'mean Δt:'}
          </span>
          <span className="font-mono font-bold text-[#e2b714]">
            {isWait
              ? `${Math.round(run.medianLatencyMs)}ms`
              : `${run.meanDeltaMs >= 0 ? '+' : ''}${Math.round(run.meanDeltaMs)}ms (±${Math.round(run.jitterMs)}ms)`}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[#7b8090]">misses / extra:</span>
          <span
            className={`font-mono font-bold ${
              run.missedNotes + run.extraNotes === 0
                ? 'text-[#4ade80]'
                : 'text-[#f87171]'
            }`}
          >
            {run.missedNotes} / {run.extraNotes}
          </span>
        </div>

        {!isWait && run.holdAccuracy !== undefined && (
          <div className="flex items-center gap-1.5">
            <span className="text-[#7b8090]">hold duration:</span>
            <span
              className={`font-mono font-bold ${
                run.holdAccuracy >= 0.85
                  ? 'text-[#4ade80]'
                  : run.holdAccuracy >= 0.72
                    ? 'text-[#e2b714]'
                    : 'text-[#f87171]'
              }`}
            >
              {Math.round(run.holdAccuracy * 100)}%
            </span>
            {(run.shortReleasesCount ?? 0) > 0 && (
              <span className="font-mono text-[11px] text-amber-300">
                ({run.shortReleasesCount} clipped)
              </span>
            )}
          </div>
        )}

        {!isWait && !isRhythm && run.dynamicContrastScore !== undefined && (
          <div className="flex items-center gap-1.5">
            <span className="text-[#7b8090]">dynamics:</span>
            <span
              className={`font-mono font-bold ${
                run.dynamicContrastScore >= 0.72
                  ? 'text-[#4ade80]'
                  : 'text-[#e2b714]'
              }`}
            >
              {Math.round(run.dynamicContrastScore * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* Chart (kept intact with explanatory tooltip) */}
      <div className="mb-6">
        <RunTimelineChart run={run} matchWindowMs={matchWindowMs} />
      </div>

      {/* Slowest / Troubled events */}
      {worstEvents.length > 0 && (
        <div className="mb-6">
          <div className="mb-2 flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#7b8090]">
            <span>
              {isWait ? 'Slowest Decodes' : 'Biggest Timing Deviations / Misses'}
            </span>
            <HelpTooltip
              text={
                isWait
                  ? 'The 4 chord/note events with the highest reaction latency or wrong-key penalties in this run — focus sight-reading drills on these shapes.'
                  : 'The 4 events with missed notes or the largest timing offset from the beat — helpful for pinpointing rhythmic bottlenecks.'
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {worstEvents.map((item) => {
              const ev = events[item.eventIndex];
              const names = item.pitches
                .map((m) => Midi.midiToNoteName(m, { sharps: true }))
                .join(' + ');
              return (
                <div
                  key={item.eventIndex}
                  className="rounded-xl border border-[#2b2f3a] bg-[#181a20] px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#e2e4e9]">
                      {names}
                    </span>
                    <span className="font-mono text-[#e2b714]">
                      {isWait
                        ? `${item.latencyMs ?? 0}ms`
                        : (item.missedCount ?? 0) > 0
                          ? `miss ×${item.missedCount}`
                          : `${(item.meanDeltaMs ?? 0) > 0 ? '+' : ''}${Math.round(item.meanDeltaMs ?? 0)}ms`}
                    </span>
                  </div>
                  {ev && (
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-[#7b8090] font-mono">
                      <span>N={ev.N}</span>
                      {ev.bothHands === 1 && (
                        <span className="text-amber-300">2-hands</span>
                      )}
                      {ev.A > 0 && (
                        <span className="text-sky-300">acc×{ev.A}</span>
                      )}
                      {ev.leap > 7 && (
                        <span className="text-purple-300">leap {ev.leap}st</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenTelemetry}
          className="text-xs font-medium text-[#7b8090] underline decoration-[#3c4252] underline-offset-4 hover:text-[#e2b714]"
        >
          View Lifetime Telemetry &amp; 3-Elo Progress →
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRetrySame}
            className="inline-flex items-center gap-2 rounded-xl border border-[#323745] bg-[#262a34] px-4 py-2.5 text-sm font-medium text-[#e2e4e9] hover:border-[#e2b714]/60 hover:text-[#e2e4e9] transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            Retry Same <span className="font-mono text-xs text-[#7b8090]">(R)</span>
          </button>
          <button
            type="button"
            onClick={onNextTest}
            className="inline-flex items-center gap-2 rounded-xl bg-[#e2b714] px-5 py-2.5 text-sm font-semibold text-[#181a20] hover:bg-[#f0c72c] transition-colors"
          >
            Next Test <ArrowRight className="h-4 w-4" />
            <span className="font-mono text-xs opacity-70">(Enter)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
