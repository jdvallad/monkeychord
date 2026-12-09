import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { RoadmapModal } from '../../components/RoadmapModal';
import {
  computeRunXp,
  CORE_SKILLS,
  evaluateRoadmapProgress,
  getRunStageMissReason,
  ROADMAP_STAGES,
} from '../roadmap';
import { TempoRunSummary } from '../types';

(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function makeStageRun(
  idx: number,
  overrides: Partial<TempoRunSummary> = {}
): TempoRunSummary {
  return {
    id: idx,
    timestamp: 1700000000000 + idx * 30000,
    mode: 'wait',
    trainingMode: true,
    sourceKind: 'words',
    sourceTitle: `Run #${idx}`,
    keyName: 'C Major',
    pattern: 'notes',
    staff: 'treble',
    range: '5key',
    keyPool: 'locked',
    hintsUsed: false,
    bpm: 0,
    nativeBpm: 100,
    wBeat: 1.0,
    wTargetBefore: 0,
    wTargetAfter: 0,
    scoreRun: 0.98,
    pitchAccuracy: 0.98,
    meanDeltaMs: 0,
    jitterMs: 0,
    medianLatencyMs: 650,
    npm: 74,
    eps: 74 / 60,
    totalNotes: 32,
    matchedNotes: 32,
    missedNotes: 0,
    extraNotes: 0,
    adaptiveAction: 'wait',
    eventDetails: [],
    ...overrides,
  };
}

describe('Strict 24-Phase 4-Octave Spiral Roadmap, Skill Mastery & Direct BPM', () => {
  it('enforces Training Mode, hints OFF, NPM/accuracy/BPM gates, and strict sequential locking across 24 phases (80 levels with Wait & Cadence milestones)', () => {
    const empty = evaluateRoadmapProgress([]);
    expect(empty.phases.length).toBe(24);
    expect(empty.stages.length).toBe(80);
    // Intentional Wait Mode bridges & dedicated Cadence/Rhythm levels exist across the curriculum
    const waitStages = ROADMAP_STAGES.filter((s) => s.targetBpm === 0);
    const cadenceStages = ROADMAP_STAGES.filter(
      (s) => s.wordsConfig.pattern === 'cadence'
    );
    expect(waitStages.length).toBe(13);
    expect(cadenceStages.length).toBe(4);
    expect(cadenceStages.map((s) => s.code)).toEqual(['2.2', '4.1', '13.2', '16.1']);
    expect(ROADMAP_STAGES.every((s) => s.recommendedHints === false)).toBe(true);
    expect(ROADMAP_STAGES.every((s) => s.requireNoHints === true)).toBe(true);
    expect(ROADMAP_STAGES.every((s) => s.skills.length > 0)).toBe(true);
    expect(
      ROADMAP_STAGES.every((s) =>
        ['5key', '1oct', '2oct', 'full'].includes(s.wordsConfig.range ?? 'full')
      )
    ).toBe(true);
    // Every one of the 10 Core Skills appears in the curriculum and stays practiced in Act III/IV
    for (const sk of CORE_SKILLS) {
      const stagesWithSkill = ROADMAP_STAGES.filter((s) =>
        s.skills.includes(sk.id)
      );
      expect(stagesWithSkill.length).toBeGreaterThanOrEqual(4);
      expect(stagesWithSkill.some((s) => s.phaseIndex >= 13)).toBe(true);
    }
    expect(empty.phases[0].unlocked).toBe(true);
    expect(empty.phases[1].unlocked).toBe(false);

    // Free Play runs, hints ON, too slow (< 38 NPM), too low acc (< 94%), or too short (< 24 notes) fail Level 1.1
    const flukes = [
      makeStageRun(1, { trainingMode: false }),
      makeStageRun(2, { hintsUsed: true }),
      makeStageRun(3, { eps: 28 / 60, npm: 28 }),
      makeStageRun(4, { pitchAccuracy: 0.89, scoreRun: 0.89 }),
      makeStageRun(5, { totalNotes: 16 }),
    ];
    expect(getRunStageMissReason(flukes[0], ROADMAP_STAGES[0])).toContain(
      'Training Mode'
    );
    const afterFlukes = evaluateRoadmapProgress(flukes);
    expect(afterFlukes.completedCount).toBe(0);
    expect(afterFlukes.stages[0].qualifyingRuns).toBe(0);
    expect(afterFlukes.stages[1].unlocked).toBe(false);

    // Clear Level 1.1 (10 runs) & Level 1.2 (10 bass runs) -> unlocks Level 1.3 (60 BPM)
    const l1AndL2 = [
      ...Array.from({ length: 10 }, (_, k) => makeStageRun(k + 1)),
      ...Array.from({ length: 10 }, (_, k) =>
        makeStageRun(100 + k, { staff: 'bass', range: '5key' })
      ),
    ];
    const beforeL3 = evaluateRoadmapProgress(l1AndL2);
    expect(beforeL3.stages[1].completed).toBe(true);
    expect(beforeL3.stages[2].unlocked).toBe(true);
    expect(beforeL3.stages[2].stage.requireTempo).toBe(true);
    expect(beforeL3.stages[2].stage.targetBpm).toBe(60);
    expect(beforeL3.stages[2].stage.minBpm).toBe(60);
    expect(beforeL3.stages[2].stage.wordsConfig.keyPool).toBe('locked');
    expect(beforeL3.stages[2].stage.wordsConfig.rhythms).toBe(false);
    expect(beforeL3.phases[1].unlocked).toBe(false);

    // Tempo run slower than 60 BPM must NOT qualify for Level 1.3
    const slowTempo = makeStageRun(200, {
      mode: 'tempo',
      bpm: 48,
      npm: 92,
      eps: 92 / 60,
    });
    expect(getRunStageMissReason(slowTempo, ROADMAP_STAGES[2])).toContain(
      '60 BPM'
    );

    // Tempo run with premature clipped holds (< 72% hold accuracy) must NOT qualify
    const shortHoldRun = makeStageRun(201, {
      mode: 'tempo',
      bpm: 60,
      npm: 92,
      eps: 92 / 60,
      holdAccuracy: 0.58,
    });
    expect(getRunStageMissReason(shortHoldRun, ROADMAP_STAGES[2])).toContain(
      'hold accuracy'
    );
    const goodHoldRun = makeStageRun(202, {
      mode: 'tempo',
      bpm: 60,
      npm: 92,
      eps: 92 / 60,
      holdAccuracy: 0.85,
    });
    expect(getRunStageMissReason(goodHoldRun, ROADMAP_STAGES[2])).toBeNull();

    // Clear Level 1.3 (12 runs at 60 BPM) -> unlocks Phase 2 (2.1 Left Hand 60 BPM), leaving 2.2 locked
    const clearP1 = [
      ...l1AndL2,
      ...Array.from({ length: 12 }, (_, k) =>
        makeStageRun(300 + k, {
          mode: 'tempo',
          bpm: 60,
          npm: 92,
          eps: 92 / 60,
        })
      ),
    ];
    const afterP1 = evaluateRoadmapProgress(clearP1);
    expect(afterP1.phases[0].completed).toBe(true);
    expect(afterP1.phases[1].unlocked).toBe(true);
    expect(afterP1.stages[3].stage.id).toBe('p2-l1-lh-homerow-tempo');
    expect(afterP1.stages[3].unlocked).toBe(true);
    expect(afterP1.stages[4].unlocked).toBe(false);
    // Strict step exclusivity: runs tagged for p1-l1-rh-homerow must not double-credit later treble stages
    const taggedL1Runs = Array.from({ length: 15 }, (_, k) =>
      makeStageRun(500 + k, { roadmapStepId: 'p1-l1-rh-homerow' })
    );
    const taggedEval = evaluateRoadmapProgress(taggedL1Runs);
    expect(taggedEval.stages[0].qualifyingRuns).toBe(15);
    expect(taggedEval.stages[6].qualifyingRuns).toBe(0);

    // Verify native Cadence stage gate (Level 2.2) enforces Cadence/Rhythm BPM & hold duration
    const cadenceStage = ROADMAP_STAGES.find(
      (s) => s.id === 'p2-l2-cadence-subdiv'
    )!;
    expect(cadenceStage).toBeDefined();
    expect(
      getRunStageMissReason(makeStageRun(600, { mode: 'wait' }), cadenceStage)
    ).toContain('Rhythm/Cadence mode');
    expect(
      getRunStageMissReason(
        makeStageRun(601, {
          mode: 'tempo',
          pattern: 'cadence',
          bpm: 60,
          npm: 48,
          eps: 48 / 60,
          totalNotes: 20,
          scoreRun: 0.93,
          holdAccuracy: 0.62,
          roadmapStepId: 'p2-l2-cadence-subdiv',
        }),
        cadenceStage
      )
    ).toContain('hold accuracy');
    expect(
      getRunStageMissReason(
        makeStageRun(602, {
          mode: 'tempo',
          pattern: 'cadence',
          bpm: 60,
          npm: 48,
          eps: 48 / 60,
          totalNotes: 20,
          scoreRun: 0.93,
          holdAccuracy: 0.88,
          roadmapStepId: 'p2-l2-cadence-subdiv',
        }),
        cadenceStage
      )
    ).toBeNull();

    // Core skill tracker aggregates cleared curriculum stages + run stats accurately
    const trebleSkill = afterP1.coreSkills.find((s) => s.id === 'treble-clef')!;
    const bassSkill = afterP1.coreSkills.find((s) => s.id === 'bass-clef')!;
    expect(trebleSkill.clearedStages).toBeGreaterThanOrEqual(2);
    expect(bassSkill.clearedStages).toBeGreaterThanOrEqual(1);
    expect(trebleSkill.masteryPct).toBeGreaterThan(0);
    expect(afterP1.totalXp).toBeGreaterThanOrEqual(
      clearP1.reduce((a, r) => a + computeRunXp(r), 0) + afterP1.totalStars * 60
    );
  });

  it('renders strict locked states inside RoadmapModal with BPM badges and no EPM', () => {
    const onStartStage = vi.fn();
    const onClose = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        React.createElement(RoadmapModal, {
          open: true,
          onClose,
          runs: [makeStageRun(1)],
          activeStageId: null,
          onStartStage,
          onClearActiveStage: () => {},
        })
      );
    });

    expect(container.textContent).toContain(
      'Phase 1 · Home Row Foundations (5-Key, C Major)'
    );
    expect(container.textContent).toContain('Locked — Finish Phase 1 to unlock');
    expect(container.textContent).toContain('1/10 passed');
    expect(container.textContent).toContain('60 BPM');
    expect(container.textContent).toContain('Cadence · 60 BPM');
    expect(container.textContent).not.toContain('EPM');
    expect(container.textContent).toContain('Complete previous level first');

    const playButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.textContent?.includes('Play Level')
    );
    expect(playButtons.length).toBe(1);

    act(() => {
      playButtons[0].click();
    });
    expect(onStartStage).toHaveBeenCalledTimes(1);
    expect(onStartStage).toHaveBeenCalledWith(ROADMAP_STAGES[0]);
    expect(onClose).toHaveBeenCalledTimes(1);

    // Switch to Skill Breakdown tab and confirm 10 Core Skills tracker renders
    const skillTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Skill Breakdown')
    );
    expect(skillTabBtn).toBeDefined();
    act(() => {
      skillTabBtn!.click();
    });
    expect(container.textContent).toContain('Core Sight-Reading Skills Mastery (10 Skills)');
    expect(container.textContent).toContain('Treble Clef Reading (C4–C6)');
    expect(container.textContent).toContain('Bass Clef Reading (C2–C4)');
    expect(container.textContent).toContain('Two-Hand Grand Staff Sync');

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
