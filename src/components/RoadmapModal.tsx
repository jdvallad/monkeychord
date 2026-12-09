import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Lock,
  Map,
  Play,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import {
  CORE_SKILLS,
  CoreSkillDefinition,
  evaluateRoadmapProgress,
  RoadmapStage,
  SkillMetric,
} from '../core/roadmap';
import { TempoRunSummary } from '../core/types';

const SKILL_META: Record<string, CoreSkillDefinition> = Object.fromEntries(
  CORE_SKILLS.map((s) => [s.id, s])
);

interface RoadmapModalProps {
  open: boolean;
  onClose: () => void;
  runs: TempoRunSummary[];
  activeStageId: string | null;
  onStartStage: (stage: RoadmapStage) => void;
  onClearActiveStage: () => void;
}

const SkillBarList: React.FC<{ title: string; items: SkillMetric[] }> = ({
  title,
  items,
}) => (
  <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-4 space-y-2.5">
    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
      {title}
    </h4>
    <div className="space-y-2.5">
      {items.map((item) => (
        <div key={item.key} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#e2e4e9]">{item.label}</span>
            <span className="font-mono text-[11px] text-[#9ba1b0]">
              {item.runs === 0 ? (
                <span className="text-[#5a6070]">No runs yet</span>
              ) : (
                <>
                  {item.bestBpm > 0 && (
                    <>
                      <strong className="text-[#e2b714]">{item.bestBpm} BPM</strong>
                      {' · '}
                    </>
                  )}
                  <strong className="text-[#d1d5db]">{item.bestNpm} NPM</strong>
                  {' · '}
                  <span className="text-[#4ade80]">
                    {Math.round(item.avgAccuracy * 100)}%
                  </span>
                  {' · '}
                  {item.runs} {item.runs === 1 ? 'run' : 'runs'}
                </>
              )}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#242834]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#e2b714] to-[#4ade80] transition-all duration-300"
              style={{ width: `${item.masteryPct}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const RoadmapModal: React.FC<RoadmapModalProps> = ({
  open,
  onClose,
  runs,
  activeStageId,
  onStartStage,
  onClearActiveStage,
}) => {
  const [tab, setTab] = useState<'path' | 'skills'>('path');
  const evaluation = useMemo(() => evaluateRoadmapProgress(runs), [runs]);

  if (!open) return null;

  const unlockedPhases = evaluation.phases.filter((p) => p.unlocked).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#323745] bg-[#1e2028] p-6 shadow-2xl">
        {/* Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#2c313d] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e2b714]/15 text-[#e2b714]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#e2e4e9]">
                  Strict Sight-Reading Roadmap
                </h2>
                <span className="rounded-full bg-[#e2b714]/15 px-2.5 py-0.5 font-mono text-xs font-bold text-[#e2b714]">
                  Rank {evaluation.level} · {evaluation.rankTitle}
                </span>
              </div>
              <p className="text-xs text-[#7b8090]">
                {evaluation.totalXp} XP · {unlockedPhases}/{evaluation.phases.length}{' '}
                phases unlocked · {evaluation.completedCount}/
                {evaluation.stages.length} levels cleared · {evaluation.totalStars}/
                {evaluation.maxStars} ★
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeStageId && (
              <button
                type="button"
                onClick={onClearActiveStage}
                className="rounded-lg border border-[#323745] bg-[#171920] px-2.5 py-1.5 text-xs text-[#9ba1b0] hover:text-white"
              >
                Leave Mission Mode
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Roadmap"
              className="rounded-lg p-1.5 text-[#7b8090] hover:bg-[#2a2e39] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Rank XP & Campaign Progress Bars */}
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#e2e4e9] flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-[#e2b714]" />
                Rank {evaluation.level} XP Progress
              </span>
              <span className="font-mono text-[#e2b714]">
                {evaluation.xpIntoLevel} / {evaluation.xpForNextLevel} XP
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#242834]">
              <div
                className="h-full rounded-full bg-[#e2b714] transition-all duration-300"
                style={{ width: `${evaluation.levelPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-3.5">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#e2e4e9] flex items-center gap-1.5">
                <Map className="h-3.5 w-3.5 text-[#4ade80]" />
                Campaign Completion ({evaluation.phases.length} Phases)
              </span>
              <span className="font-mono text-[#4ade80]">
                {evaluation.completedCount} / {evaluation.stages.length} levels (
                {evaluation.overallPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#242834]">
              <div
                className="h-full rounded-full bg-[#4ade80] transition-all duration-300"
                style={{ width: `${evaluation.overallPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-4 flex items-center gap-1.5 border-b border-[#2c313d] pb-3 text-xs">
          <button
            type="button"
            onClick={() => setTab('path')}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
              tab === 'path'
                ? 'bg-[#e2b714] text-[#181a20]'
                : 'bg-[#171920] text-[#9ba1b0] hover:text-white'
            }`}
          >
            Phases &amp; Levels ({evaluation.stages.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('skills')}
            className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
              tab === 'skills'
                ? 'bg-[#e2b714] text-[#181a20]'
                : 'bg-[#171920] text-[#9ba1b0] hover:text-white'
            }`}
          >
            Skill Breakdown (Pattern · Hands · Range)
          </button>
        </div>

        {tab === 'skills' ? (
          <div className="space-y-5">
            {/* Explicit 10 Core Sight-Reading Skills Tracker */}
            <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#e2b714]">
                    Core Sight-Reading Skills Mastery ({evaluation.coreSkills.length}{' '}
                    Skills)
                  </h4>
                  <p className="text-[11px] text-[#7b8090]">
                    Tracks both curriculum levels cleared per skill and your live speed
                    &amp; accuracy across all runs.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {evaluation.coreSkills.map((sk) => (
                  <div
                    key={sk.id}
                    className="rounded-lg border border-[#262a35] bg-[#1d2029] p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#e2e4e9]">
                          {sk.label}
                        </div>
                        <div className="text-[10px] text-[#7b8090]">
                          {sk.description}
                        </div>
                      </div>
                      <span className="shrink-0 rounded bg-[#15171e] px-2 py-0.5 font-mono text-[11px] font-bold text-[#e2b714]">
                        {sk.masteryPct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#242834]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#e2b714] to-[#4ade80] transition-all duration-300"
                        style={{ width: `${sk.masteryPct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#9ba1b0]">
                      <span>
                        Levels:{' '}
                        <strong className="text-[#e2e4e9]">
                          {sk.clearedStages}/{sk.totalStages}
                        </strong>
                      </span>
                      <span>
                        {sk.runs === 0 ? (
                          <span className="text-[#5a6070]">No runs yet</span>
                        ) : (
                          <>
                            {sk.bestBpm > 0 && (
                              <>
                                <strong className="text-[#e2b714]">
                                  {sk.bestBpm} BPM
                                </strong>
                                {' · '}
                              </>
                            )}
                            <strong>{sk.bestNpm} NPM</strong> ·{' '}
                            <span className="text-[#4ade80]">
                              {Math.round(sk.avgAccuracy * 100)}%
                            </span>{' '}
                            ({sk.runs} {sk.runs === 1 ? 'run' : 'runs'})
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Granular Pattern / Hand / Range Metrics */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <SkillBarList
                title="By Pattern"
                items={evaluation.skillBreakdown.patterns}
              />
              <SkillBarList
                title="By Hands"
                items={evaluation.skillBreakdown.hands}
              />
              <SkillBarList
                title="By Range"
                items={evaluation.skillBreakdown.ranges}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {evaluation.phases.map((phase) => (
              <div
                key={phase.phaseIndex}
                className={`rounded-2xl border p-4 space-y-3 ${
                  !phase.unlocked
                    ? 'border-[#272b36] bg-[#16181f]/70 opacity-75'
                    : phase.completed
                      ? 'border-emerald-500/35 bg-[#171920]'
                      : 'border-[#323745] bg-[#171920]'
                }`}
              >
                {/* Phase Header & Progress Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!phase.unlocked ? (
                      <Lock className="h-4 w-4 text-[#6b7280]" />
                    ) : phase.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-[#4ade80]" />
                    ) : (
                      <Flame className="h-4 w-4 text-[#e2b714]" />
                    )}
                    <h3 className="text-sm font-bold text-[#e2e4e9]">
                      {phase.phaseTitle}
                    </h3>
                    {!phase.unlocked && (
                      <span className="rounded bg-[#252934] px-2 py-0.5 text-[10px] font-medium text-[#9ca3af]">
                        Locked — Finish Phase {phase.phaseIndex - 1} to unlock
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 text-xs font-mono">
                    <span className="text-[#9ba1b0]">
                      {phase.completedLevels}/{phase.totalLevels} levels
                    </span>
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-[#242834]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          phase.completed ? 'bg-[#4ade80]' : 'bg-[#e2b714]'
                        }`}
                        style={{ width: `${phase.progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Levels within Phase (strict sequential progression) */}
                <div
                  className={`grid grid-cols-1 gap-3 ${
                    phase.levels.length >= 4
                      ? 'md:grid-cols-2 lg:grid-cols-4'
                      : 'md:grid-cols-3'
                  }`}
                >
                  {phase.levels.map((sp) => {
                    const { stage } = sp;
                    const isActive = activeStageId === stage.id;
                    const isNextUp =
                      sp.unlocked &&
                      !sp.completed &&
                      evaluation.nextStage.id === stage.id;

                    return (
                      <div
                        key={stage.id}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 transition-colors ${
                          !sp.unlocked
                            ? 'border-[#262a35] bg-[#13151b]/70 opacity-70'
                            : isActive
                              ? 'border-[#e2b714] bg-[#e2b714]/10'
                              : sp.completed
                                ? 'border-emerald-500/35 bg-[#1b1e26]'
                                : isNextUp
                                  ? 'border-[#e2b714]/45 bg-[#1b1e26]'
                                  : 'border-[#2c313d] bg-[#1b1e26]'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-[#252934] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#e2e4e9]">
                                Lv {stage.code}
                              </span>
                              {!sp.unlocked ? (
                                <span className="inline-flex items-center gap-1 rounded bg-[#252934] px-1.5 py-0.5 text-[10px] text-[#7b8090]">
                                  <Lock className="h-2.5 w-2.5" /> Locked
                                </span>
                              ) : sp.completed ? (
                                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                  <CheckCircle2 className="h-3 w-3" /> Cleared
                                </span>
                              ) : isNextUp ? (
                                <span className="rounded bg-[#e2b714]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#e2b714]">
                                  Current
                                </span>
                              ) : null}
                            </div>

                            <div
                              className="flex items-center gap-0.5 shrink-0"
                              title={`1★ Pass · 2★ ≥${stage.silverNpm} NPM or 94% · 3★ ≥${stage.goldNpm} NPM & 96%`}
                            >
                              {[1, 2, 3].map((idx) => (
                                <Star
                                  key={idx}
                                  className={`h-3.5 w-3.5 ${
                                    sp.stars >= idx
                                      ? 'fill-[#e2b714] text-[#e2b714]'
                                      : 'text-[#373d4c]'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold text-[#e2e4e9]">
                              {stage.title}
                            </h4>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                stage.targetBpm === 0
                                  ? 'bg-emerald-500/15 text-[#4ade80]'
                                  : stage.wordsConfig.pattern === 'cadence'
                                    ? 'bg-[#38bdf8]/15 text-[#38bdf8]'
                                    : 'bg-[#e2b714]/15 text-[#e2b714]'
                              }`}
                            >
                              {stage.targetBpm === 0
                                ? 'Note Mode'
                                : stage.wordsConfig.pattern === 'cadence'
                                  ? `Cadence · ${stage.targetBpm} BPM`
                                  : `${stage.targetBpm} BPM`}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-mono text-[#7b8090]">
                            {stage.subtitle}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {stage.skills.map((sid) => {
                              const meta = SKILL_META[sid];
                              return (
                                <span
                                  key={sid}
                                  title={meta?.label ?? sid}
                                  className="rounded border border-[#2c313d] bg-[#14161c] px-1.5 py-0.5 font-mono text-[9px] text-[#9ba1b0]"
                                >
                                  {meta?.shortLabel ?? sid}
                                </span>
                              );
                            })}
                          </div>
                          <p className="mt-2 text-[11px] text-[#c5c9d4]">
                            Gate: {stage.goalSummary}
                          </p>
                        </div>

                        <div className="mt-3 space-y-2.5">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-mono text-[#9ba1b0]">
                              <span>
                                {sp.qualifyingRuns}/{stage.goalRuns} passed
                                {stage.minDistinctKeys
                                  ? ` · ${sp.distinctKeys}/${stage.minDistinctKeys} keys`
                                  : stage.minDistinctPieces
                                    ? ` · ${sp.distinctPieces}/${stage.minDistinctPieces} pieces`
                                    : ''}
                              </span>
                              <span>
                                {sp.attempts > 0
                                  ? `${
                                      sp.bestBpm > 0
                                        ? `${sp.bestBpm} BPM`
                                        : `${sp.bestNpm} NPM`
                                    } · ${Math.round(sp.bestAccuracy * 100)}%`
                                  : stage.targetBpm === 0
                                    ? `≥${stage.minNpm} NPM`
                                    : `${stage.targetBpm} BPM`}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242834]">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  sp.completed ? 'bg-[#4ade80]' : 'bg-[#e2b714]'
                                }`}
                                style={{ width: `${sp.progressPct}%` }}
                              />
                            </div>
                          </div>

                          {sp.unlocked ? (
                            <button
                              type="button"
                              onClick={() => {
                                onStartStage(stage);
                                onClose();
                              }}
                              className={`w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isActive
                                  ? 'bg-[#4ade80] text-[#181a20]'
                                  : 'bg-[#e2b714] text-[#181a20] hover:bg-[#f0c72c]'
                              }`}
                            >
                              <Play className="h-3 w-3" />
                              {isActive
                                ? 'Active — Roll Next'
                                : sp.completed
                                  ? 'Replay Level'
                                  : 'Play Level'}
                            </button>
                          ) : (
                            <div className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2a2e39] bg-[#181a20] px-3 py-1.5 text-[11px] font-medium text-[#6b7280] cursor-not-allowed">
                              <Lock className="h-3 w-3" />
                              Complete previous level first
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
