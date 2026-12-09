import React, { useMemo, useState } from 'react';
import {
  Compass,
  Drum,
  Eye,
  Gauge,
  HelpCircle,
  Layers,
  TrendingUp,
} from 'lucide-react';
import {
  computeAllElos,
  EloModeCategory,
  EloPoint,
  getRunCategory,
  getRunRhythmScore,
  TempoEloSummary,
  ThreeEloBundle,
} from '../core/eloEngine';
import { evaluateRoadmapProgress, SkillMetric } from '../core/roadmap';
import { TempoRunSummary, WaitEventLog } from '../core/types';

export type TelemetryTab = 'tempo' | 'rhythm' | 'wait' | 'compare';

interface TelemetryProgressChartsProps {
  runs: TempoRunSummary[];
  waitLogs: WaitEventLog[];
  eloBundle?: ThreeEloBundle;
  activeTab?: TelemetryTab;
  onTabChange?: (tab: TelemetryTab) => void;
  hideTabBar?: boolean;
}

type SpeedUnit = 'npm' | 'bpm';
type MetricKey = 'elo' | 'noteAcc' | 'tempoAcc' | 'rhythmAcc' | 'holdAcc' | 'speed';

interface ChartPoint {
  xIdx: number;
  val: number;
  tip: string;
}

interface ChartSeriesConfig {
  key: string;
  label: string;
  color: string;
  axis: 'left' | 'right';
  dash?: string;
  width?: number;
  points: ChartPoint[];
}

function smoothPoints(points: ChartPoint[], alpha = 0.35): ChartPoint[] {
  let ema = 0;
  return points.map((pt, idx) => {
    ema = idx === 0 ? pt.val : alpha * pt.val + (1 - alpha) * ema;
    return { ...pt, val: Math.round(ema * 10) / 10 };
  });
}

function computeDomain(vals: number[], minSpan = 120): [number, number] {
  if (vals.length === 0) return [500, 800];
  const floor = Math.floor((Math.min(...vals) - 25) / 50) * 50;
  const ceil = Math.max(
    floor + minSpan,
    Math.ceil((Math.max(...vals) + 25) / 50) * 50
  );
  return [floor, ceil];
}

interface MultiSeriesChartProps {
  ariaLabel: string;
  totalSlots: number;
  series: ChartSeriesConfig[];
  leftDomain: [number, number];
  leftSuffix?: string;
  leftColor?: string;
  showLeftAxis?: boolean;
  showRightPctAxis?: boolean;
  smoothTrend: boolean;
  footerCenter: string;
  leftFooter?: string;
  rightFooter?: string;
}

const MultiSeriesChart: React.FC<MultiSeriesChartProps> = ({
  ariaLabel,
  totalSlots,
  series,
  leftDomain,
  leftSuffix = '',
  leftColor = '#f59e0b',
  showLeftAxis = true,
  showRightPctAxis = false,
  smoothTrend,
  footerCenter,
  leftFooter = 'earlier',
  rightFooter = 'latest',
}) => {
  const wMain = 760;
  const hMain = 185;
  const padL = 46;
  const padR = showRightPctAxis ? 42 : 18;
  const padT = 18;
  const padB = 26;
  const innerW = wMain - padL - padR;
  const innerH = hMain - padT - padB;

  const [leftMin, leftMax] = leftDomain;
  const xFor = (i: number) =>
    totalSlots <= 1 ? padL + innerW / 2 : padL + (i / (totalSlots - 1)) * innerW;
  const yLeft = (v: number) =>
    padT +
    innerH -
    Math.min(1, Math.max(0, (v - leftMin) / Math.max(1, leftMax - leftMin))) *
      innerH;
  const yRight = (pct: number) =>
    padT + innerH - Math.min(1, Math.max(0, pct / 100)) * innerH;

  return (
    <svg
      viewBox={`0 0 ${wMain} ${hMain}`}
      aria-label={ariaLabel}
      className="w-full rounded-lg border border-[#262a36] bg-[#13151b]"
    >
      {[0.25, 0.5, 0.75, 1].map((frac) => {
        const y = padT + innerH * (1 - frac);
        const leftTick = Math.round(leftMin + frac * (leftMax - leftMin));
        return (
          <g key={frac}>
            <line
              x1={padL}
              y1={y}
              x2={wMain - padR}
              y2={y}
              stroke="#252934"
              strokeDasharray="3 3"
            />
            {showLeftAxis && (
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                style={{ fill: leftColor }}
                className="text-[10px] font-mono opacity-85"
              >
                {leftTick}
                {leftSuffix}
              </text>
            )}
            {showRightPctAxis && (
              <text
                x={wMain - padR + 6}
                y={y + 3}
                textAnchor="start"
                className="fill-[#4ade80] text-[10px] font-mono opacity-85"
              >
                {Math.round(100 * frac)}%
              </text>
            )}
          </g>
        );
      })}

      {series.map((s) => {
        if (s.points.length === 0) return null;
        const yFn = s.axis === 'right' ? yRight : yLeft;
        const emaPts = smoothTrend ? smoothPoints(s.points) : null;
        const toPoly = (list: ChartPoint[]) =>
          list
            .map((pt) => `${xFor(pt.xIdx).toFixed(1)},${yFn(pt.val).toFixed(1)}`)
            .join(' ');
        return (
          <g key={s.key}>
            {s.points.length > 1 && (
              <polyline
                fill="none"
                stroke={s.color}
                strokeOpacity={smoothTrend ? 0.25 : 0.88}
                strokeWidth={smoothTrend ? 1.15 : (s.width ?? 2)}
                strokeDasharray={s.dash}
                strokeLinejoin="round"
                points={toPoly(s.points)}
              />
            )}
            {emaPts && emaPts.length > 1 && (
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth={2.5}
                strokeLinejoin="round"
                points={toPoly(emaPts)}
              />
            )}
            {s.points.map((pt, idx) => (
              <circle
                key={`${s.key}-${pt.xIdx}-${idx}`}
                cx={xFor(pt.xIdx)}
                cy={yFn(pt.val)}
                r={smoothTrend ? 2.4 : 3.3}
                fill={s.color}
                fillOpacity={smoothTrend ? 0.45 : 1}
                stroke="#13151b"
                strokeWidth={1}
              >
                <title>{pt.tip}</title>
              </circle>
            ))}
          </g>
        );
      })}

      <text x={padL} y={hMain - 7} className="fill-[#7b8090] text-[10px] font-mono">
        {leftFooter}
      </text>
      <text
        x={wMain / 2}
        y={hMain - 7}
        textAnchor="middle"
        className="fill-[#7b8090] text-[10px] font-mono"
      >
        {footerCenter}
      </text>
      <text
        x={wMain - padR}
        y={hMain - 7}
        textAnchor="end"
        className="fill-[#7b8090] text-[10px] font-mono"
      >
        {rightFooter}
      </text>
    </svg>
  );
};

function buildBottleneckDiagnosis(
  elos: ThreeEloBundle,
  runs: TempoRunSummary[]
): { headline: string; detail: string; toneClass: string } {
  if (runs.length === 0) {
    return {
      headline: 'Calibrating Your Baseline (600 Elo)',
      detail:
        'Complete a few runs across Flow, Rhythm, or Note modes to establish your skill triad and detect bottlenecks.',
      toneClass: 'border-[#2f3441] bg-[#181a20] text-[#9ba1b0]',
    };
  }

  const missing: string[] = [];
  if (elos.tempo.ratedRunsCount === 0) missing.push('Flow');
  if (elos.rhythm.ratedRunsCount === 0) missing.push('Rhythm');
  if (elos.wait.ratedRunsCount === 0) missing.push('Note');

  if (missing.length > 0) {
    return {
      headline: `Calibrate ${missing.join(' & ')} Mode`,
      detail: `You haven't rated ${missing.join(' or ')} yet. Running a few drills there completes your 3-Elo balance profile.`,
      toneClass: 'border-sky-500/30 bg-sky-500/5 text-sky-200',
    };
  }

  const entries: Array<{ id: EloModeCategory; label: string; val: number }> = [
    { id: 'tempo' as const, label: 'Flow', val: elos.tempo.currentElo },
    { id: 'rhythm' as const, label: 'Rhythm', val: elos.rhythm.currentElo },
    { id: 'wait' as const, label: 'Note', val: elos.wait.currentElo },
  ];
  entries.sort((a, b) => a.val - b.val);

  const weakest = entries[0];
  const strongest = entries[entries.length - 1];
  const spread = strongest.val - weakest.val;

  if (spread <= 45) {
    return {
      headline: `Well-Balanced Triad (±${spread} Elo spread)`,
      detail:
        'Note reading, beat control, and integrated flow execution are progressing together. Keep pushing BPM or Roadmap level difficulty in Flow Mode.',
      toneClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200',
    };
  }

  if (weakest.id === 'wait') {
    return {
      headline: `Primary Bottleneck: Note Reading (Note ${weakest.val} vs ${strongest.label} ${strongest.val})`,
      detail:
        'Your beat timing is ahead of pitch recognition. Slow sight-reading drills in Note Mode (without rushing) will expand chord vocabulary and unlock higher Flow Elo.',
      toneClass: 'border-[#e2b714]/40 bg-[#e2b714]/10 text-amber-100',
    };
  }

  if (weakest.id === 'rhythm') {
    return {
      headline: `Primary Bottleneck: Beat Timing & Holds (Rhythm ${weakest.val} vs ${strongest.label} ${strongest.val})`,
      detail:
        'You read pitches accurately, but beat placement or note holds are leaking Flow score. Spend 5–10 minutes in Rhythm Mode (+ Subdivisions & Rests) to lock in pulse.',
      toneClass: 'border-sky-500/35 bg-sky-500/10 text-sky-100',
    };
  }

  return {
    headline: `Integration Gap: Flow (${weakest.val}) trails Note (${elos.wait.currentElo}) & Rhythm (${elos.rhythm.currentElo})`,
    detail:
      'Both isolated reading and pure rhythm are ahead of combining them under clock pressure. Use moderate-BPM Flow runs (or Training Note→Flow handoffs) to bridge the gap.',
    toneClass: 'border-[#e2b714]/40 bg-[#e2b714]/10 text-amber-100',
  };
}

const DISPLAY_MODE_LABEL: Record<EloModeCategory, string> = {
  tempo: 'Flow',
  rhythm: 'Rhythm',
  wait: 'Note',
};

function EloSummaryPill({
  summary,
  color,
  tooltip,
}: {
  summary: TempoEloSummary;
  color: string;
  tooltip: string;
}) {
  return (
    <div
      className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2"
      title={tooltip}
    >
      <div className="flex items-center gap-1 text-[10px] text-[#7b8090]">
        <span>{DISPLAY_MODE_LABEL[summary.mode]} Elo</span>
        <HelpCircle className="h-3 w-3 text-[#5b6172]" />
      </div>
      <div className="font-mono text-sm font-bold" style={{ color }}>
        {summary.ratedRunsCount > 0 ? summary.currentElo : '—'}
        {summary.ratedRunsCount > 0 && (
          <span
            className={`ml-1.5 text-[11px] font-normal ${
              summary.recentDelta >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'
            }`}
          >
            ({summary.recentDelta >= 0 ? '+' : ''}
            {summary.recentDelta})
          </span>
        )}
      </div>
      <div className="text-[10px] font-mono text-[#7b8090] truncate">
        {summary.ratedRunsCount > 0
          ? `${summary.rankTitle} · pk ${summary.peakElo}`
          : 'unrated'}
      </div>
    </div>
  );
}

export const TelemetryProgressCharts: React.FC<TelemetryProgressChartsProps> = ({
  runs,
  waitLogs,
  eloBundle,
  activeTab: controlledTab,
  onTabChange,
  hideTabBar = false,
}) => {
  const [internalTab, setInternalTab] = useState<TelemetryTab>('tempo');
  const activeTab = controlledTab ?? internalTab;
  const setTab = (tab: TelemetryTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  const [speedUnit, setSpeedUnit] = useState<SpeedUnit>('npm');
  const [smoothTrend, setSmoothTrend] = useState<boolean>(false);
  const [rhythmScope, setRhythmScope] = useState<'all' | 'direct'>('all');
  const [waitScope, setWaitScope] = useState<'direct' | 'all'>('direct');

  const [tempoVisible, setTempoVisible] = useState<Record<MetricKey, boolean>>({
    elo: true,
    noteAcc: true,
    tempoAcc: true,
    rhythmAcc: false,
    holdAcc: false,
    speed: false,
  });

  const [rhythmVisible, setRhythmVisible] = useState<
    Record<'elo' | 'rhythmAcc' | 'holdAcc' | 'speed', boolean>
  >({
    elo: true,
    rhythmAcc: true,
    holdAcc: true,
    speed: false,
  });

  const [waitVisible, setWaitVisible] = useState<
    Record<'elo' | 'noteAcc' | 'speed', boolean>
  >({
    elo: true,
    noteAcc: true,
    speed: false,
  });

  const [compareVisible, setCompareVisible] = useState<
    Record<EloModeCategory, boolean>
  >({
    tempo: true,
    rhythm: true,
    wait: true,
  });

  const resolvedElos = useMemo(
    () => eloBundle ?? computeAllElos(runs),
    [eloBundle, runs]
  );
  const roadmapEval = useMemo(() => evaluateRoadmapProgress(runs), [runs]);

  const tempoRuns = useMemo(
    () => runs.filter((r) => getRunCategory(r) === 'tempo').slice(-40),
    [runs]
  );
  const waitOnlyRuns = useMemo(
    () => runs.filter((r) => getRunCategory(r) === 'wait').slice(-40),
    [runs]
  );
  const rhythmChartRuns = useMemo(() => {
    const base = runs.filter((r) => {
      const cat = getRunCategory(r);
      return rhythmScope === 'direct'
        ? cat === 'rhythm'
        : cat === 'rhythm' || cat === 'tempo';
    });
    return base.slice(-40);
  }, [runs, rhythmScope]);

  const waitChartRuns = useMemo(() => {
    const base = runs.filter((r) => {
      const cat = getRunCategory(r);
      return waitScope === 'direct'
        ? cat === 'wait'
        : cat === 'wait' || cat === 'tempo';
    });
    return base.slice(-40);
  }, [runs, waitScope]);

  // Reaction time series for Wait tab
  const reactionSeries = useMemo(() => {
    if (waitOnlyRuns.length >= 2) {
      return waitOnlyRuns.map((r, i) => ({
        label: `#${i + 1} ${r.sourceTitle}`,
        ms: Math.round(r.medianLatencyMs),
      }));
    }
    if (waitLogs.length >= 4) {
      const bucketSize = Math.max(2, Math.ceil(waitLogs.length / 12));
      const out: Array<{ label: string; ms: number }> = [];
      for (let i = 0; i < waitLogs.length; i += bucketSize) {
        const slice = waitLogs.slice(i, i + bucketSize);
        const sorted = slice.map((l) => l.elapsedMs).sort((a, b) => a - b);
        out.push({
          label: `Events ${i + 1}–${i + slice.length}`,
          ms: Math.round(sorted[Math.floor(sorted.length / 2)] ?? 0),
        });
      }
      return out;
    }
    return waitOnlyRuns.map((r, i) => ({
      label: `#${i + 1} ${r.sourceTitle}`,
      ms: Math.round(r.medianLatencyMs),
    }));
  }, [waitOnlyRuns, waitLogs]);

  // Helper to toggle metrics while keeping at least 1 active
  const toggleRecord = <K extends string>(
    setter: React.Dispatch<React.SetStateAction<Record<K, boolean>>>,
    key: K
  ) => {
    setter((prev) => {
      const next = !prev[key];
      const count = Object.values(prev).filter(Boolean).length;
      if (!next && count <= 1) return prev;
      return { ...prev, [key]: next };
    });
  };

  // Sub-chart shared geometry
  const wSub = 760;
  const hSub = 150;
  const sPadL = 44;
  const sPadR = 40;
  const sPadT = 16;
  const sPadB = 24;
  const sInnerW = wSub - sPadL - sPadR;
  const sInnerH = hSub - sPadT - sPadB;
  const xSub = (i: number, len: number) =>
    len <= 1 ? sPadL + sInnerW / 2 : sPadL + (i / (len - 1)) * sInnerW;

  const formatEloTip = (_r: TempoRunSummary, ep?: EloPoint) => {
    if (!ep) return '';
    return ` | ${DISPLAY_MODE_LABEL[ep.mode]} Elo ${ep.eloAfter} (${
      ep.delta >= 0 ? '+' : ''
    }${ep.delta}${
      ep.isCrossUpdate ? ` · ${ep.weightFactor}× cross` : ''
    }${ep.cappedByCeiling ? ' · +260 ceiling' : ''} vs Task R=${ep.taskRating})`;
  };

  // ── TAB 1: FLOW ──
  const renderTempoTab = () => {
    const tempoMetrics: Array<{ key: MetricKey; label: string; color: string }> = [
      { key: 'elo', label: 'Flow Elo', color: '#f59e0b' },
      { key: 'noteAcc', label: 'Note Acc %', color: '#4ade80' },
      { key: 'tempoAcc', label: 'Flow Acc %', color: '#38bdf8' },
      { key: 'holdAcc', label: 'Hold %', color: '#c084fc' },
      { key: 'speed', label: `Speed (${speedUnit.toUpperCase()})`, color: '#e2b714' },
    ];

    const speeds = tempoRuns.map((r) => (speedUnit === 'bpm' ? r.bpm : r.npm));
    const maxSpeed = Math.max(40, ...speeds.map((v) => Math.ceil(v / 10) * 10));
    const eloPts: ChartPoint[] = [];
    const notePts: ChartPoint[] = [];
    const tempoPts: ChartPoint[] = [];
    const holdPts: ChartPoint[] = [];
    const speedPts: ChartPoint[] = [];

    tempoRuns.forEach((r, i) => {
      const ep = resolvedElos.tempo.pointByRunRef.get(r);
      const speedVal = speedUnit === 'bpm' ? r.bpm : r.npm;
      const notePct = Math.round(Math.max(0, Math.min(1, r.pitchAccuracy)) * 100);
      const scorePct = Math.round(Math.max(0, Math.min(1, r.scoreRun)) * 100);
      if (ep) {
        eloPts.push({
          xIdx: i,
          val: ep.eloAfter,
          tip: `Flow #${i + 1} · ${r.sourceTitle} · Elo ${ep.eloAfter} (${ep.delta >= 0 ? '+' : ''}${ep.delta}) · score ${Math.round(ep.actualScore * 100)}% vs ${Math.round(ep.expectedScore * 100)}% exp · Task R=${ep.taskRating}`,
        });
      }
      notePts.push({
        xIdx: i,
        val: notePct,
        tip: `Flow #${i + 1} · ${r.sourceTitle} · Note Acc ${notePct}%`,
      });
      tempoPts.push({
        xIdx: i,
        val: scorePct,
        tip: `Flow #${i + 1} · ${r.sourceTitle} · Flow Score ${scorePct}% (${r.bpm} BPM)`,
      });
      if (r.holdAccuracy !== undefined) {
        const holdPct = Math.round(Math.max(0, Math.min(1, r.holdAccuracy)) * 100);
        holdPts.push({
          xIdx: i,
          val: holdPct,
          tip: `Flow #${i + 1} · ${r.sourceTitle} · Hold ${holdPct}%`,
        });
      }
      speedPts.push({
        xIdx: i,
        val: speedVal,
        tip: `Flow #${i + 1} · ${r.sourceTitle} · ${Math.round(speedVal)} ${speedUnit.toUpperCase()}`,
      });
    });

    const useEloAxis = tempoVisible.elo && eloPts.length > 0;
    const leftDomain: [number, number] = useEloAxis
      ? computeDomain(eloPts.map((p) => p.val))
      : [0, maxSpeed];

    const normalizedSpeedPts =
      useEloAxis && tempoVisible.speed
        ? speedPts.map((p) => ({
            ...p,
            val:
              leftDomain[0] +
              (p.val / maxSpeed) * Math.max(1, leftDomain[1] - leftDomain[0]),
          }))
        : speedPts;

    const activeSeries: ChartSeriesConfig[] = [
      ...(tempoVisible.elo
        ? [{ key: 'elo', label: 'Flow Elo', color: '#f59e0b', axis: 'left' as const, width: 2.3, points: eloPts }]
        : []),
      ...(tempoVisible.noteAcc
        ? [{ key: 'noteAcc', label: 'Note Acc %', color: '#4ade80', axis: 'right' as const, width: 2, points: notePts }]
        : []),
      ...(tempoVisible.tempoAcc
        ? [{ key: 'tempoAcc', label: 'Flow Acc %', color: '#38bdf8', axis: 'right' as const, width: 2, points: tempoPts }]
        : []),
      ...(tempoVisible.holdAcc
        ? [{ key: 'holdAcc', label: 'Hold %', color: '#c084fc', axis: 'right' as const, dash: '3 3', width: 1.8, points: holdPts }]
        : []),
      ...(tempoVisible.speed
        ? [{ key: 'speed', label: speedUnit.toUpperCase(), color: '#e2b714', axis: 'left' as const, dash: '5 3', width: 1.9, points: normalizedSpeedPts }]
        : []),
    ];

    const avgNote =
      notePts.length > 0
        ? Math.round(notePts.reduce((a, b) => a + b.val, 0) / notePts.length)
        : 0;
    const avgTempo =
      tempoPts.length > 0
        ? Math.round(tempoPts.reduce((a, b) => a + b.val, 0) / tempoPts.length)
        : 0;
    const latestSpeed = speeds.length > 0 ? Math.round(speeds[speeds.length - 1]) : 0;
    const bestSpeed = speeds.length > 0 ? Math.round(Math.max(...speeds)) : 0;
    const deltaSpeed =
      speeds.length > 1 ? latestSpeed - Math.round(speeds[0]) : 0;
    const maxBpm = Math.max(80, ...tempoRuns.map((r) => Math.ceil((r.bpm + 10) / 10) * 10));

    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-[#f59e0b]" />
              <h3 className="text-sm font-semibold text-[#e2e4e9]">
                Flow Mode Progress
              </h3>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[#1e2028] p-0.5 text-[11px] font-mono">
              {(['npm', 'bpm'] as SpeedUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setSpeedUnit(u);
                    setTempoVisible((p) => (p.speed ? p : { ...p, speed: true }));
                  }}
                  className={`rounded-md px-2 py-0.5 uppercase ${
                    tempoVisible.speed && speedUnit === u
                      ? 'bg-[#323745] text-[#e2b714] font-semibold'
                      : 'text-[#7b8090] hover:text-[#e2e4e9]'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="mr-1 text-[#7b8090]">Metrics:</span>
            {tempoMetrics.map((m) => {
              const on = tempoVisible[m.key];
              return (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleRecord(setTempoVisible, m.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                    on
                      ? 'border-[#3a4052] bg-[#242834] text-[#e2e4e9]'
                      : 'border-[#252934] bg-[#13151b] text-[#6b7280] hover:text-[#9ba1b0]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: on ? m.color : '#4b5563' }}
                  />
                  {m.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={smoothTrend}
              onClick={() => setSmoothTrend((s) => !s)}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                smoothTrend
                  ? 'border-[#e2b714]/50 bg-[#e2b714]/15 text-[#e2b714]'
                  : 'border-[#252934] bg-[#13151b] text-[#6b7280] hover:text-[#9ba1b0]'
              }`}
            >
              Smooth Trend
            </button>
          </div>

          {tempoRuns.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#2b2f3a] bg-[#1e2028]/50 px-4 py-6 text-center text-xs text-[#7b8090]">
              Complete a paced <span className="font-mono text-[#e2b714]">Flow</span> run
              to chart Flow Elo, note/beat accuracy, and BPM growth.
            </div>
          ) : (
            <>
              <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-5 text-xs">
                <EloSummaryPill
                  summary={resolvedElos.tempo}
                  color="#f59e0b"
                  tooltip="Flow Elo tracks full musical execution across BPM, difficulty, holds, and pitch accuracy."
                />
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Latest Speed</div>
                  <div className="font-mono text-sm font-bold text-[#e2b714]">
                    {latestSpeed} {speedUnit.toUpperCase()}
                    {tempoRuns.length > 1 && (
                      <span
                        className={`ml-1.5 text-[11px] font-normal ${
                          deltaSpeed >= 0 ? 'text-[#4ade80]' : 'text-[#f87171]'
                        }`}
                      >
                        ({deltaSpeed >= 0 ? '+' : ''}
                        {deltaSpeed})
                      </span>
                    )}
                  </div>
                </div>
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Peak Speed</div>
                  <div className="font-mono text-sm font-bold text-[#e2e4e9]">
                    {bestSpeed} {speedUnit.toUpperCase()}
                  </div>
                </div>
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Avg Note Acc</div>
                  <div className="font-mono text-sm font-bold text-[#4ade80]">
                    {avgNote}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Avg Flow Score</div>
                  <div className="font-mono text-sm font-bold text-[#38bdf8]">
                    {avgTempo}%
                  </div>
                </div>
              </div>

              <MultiSeriesChart
                ariaLabel="Flow progress chart"
                totalSlots={tempoRuns.length}
                series={activeSeries}
                leftDomain={leftDomain}
                leftColor={useEloAxis ? '#f59e0b' : '#e2b714'}
                showLeftAxis={tempoVisible.elo || tempoVisible.speed}
                showRightPctAxis={
                  tempoVisible.noteAcc || tempoVisible.tempoAcc || tempoVisible.holdAcc
                }
                smoothTrend={smoothTrend}
                footerCenter={tempoMetrics
                  .filter((m) => tempoVisible[m.key])
                  .map((m) => m.label)
                  .join(' · ')}
                leftFooter="flow 1"
                rightFooter={`flow ${tempoRuns.length}`}
              />
            </>
          )}
        </div>

        {/* Dedicated Flow BPM & Score Chart */}
        {tempoRuns.length > 0 && (
          <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
                Flow Progression (BPM &amp; Score)
              </h4>
              <span className="font-mono text-[11px] text-[#e2b714]">
                {tempoRuns[tempoRuns.length - 1].bpm} BPM ·{' '}
                {Math.round(tempoRuns[tempoRuns.length - 1].scoreRun * 100)}% latest
              </span>
            </div>
            <svg
              viewBox={`0 0 ${wSub} ${hSub}`}
              aria-label="Flow mode BPM progression chart"
              className="w-full rounded-lg border border-[#262a36] bg-[#13151b]"
            >
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = sPadT + sInnerH * (1 - frac);
                return (
                  <g key={frac}>
                    <line
                      x1={sPadL}
                      y1={y}
                      x2={wSub - sPadR}
                      y2={y}
                      stroke="#252934"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={sPadL - 5}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-[#4ade80]/80 text-[9px] font-mono"
                    >
                      {Math.round(maxBpm * frac)}
                    </text>
                    <text
                      x={wSub - sPadR + 5}
                      y={y + 3}
                      textAnchor="start"
                      className="fill-[#e2b714]/80 text-[9px] font-mono"
                    >
                      {Math.round(100 * frac)}%
                    </text>
                  </g>
                );
              })}
              {tempoRuns.length > 1 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#4ade80"
                    strokeOpacity={0.75}
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                    points={tempoRuns
                      .map(
                        (r, i) =>
                          `${xSub(i, tempoRuns.length).toFixed(1)},${(
                            sPadT +
                            sInnerH * (1 - Math.min(1, r.bpm / maxBpm))
                          ).toFixed(1)}`
                      )
                      .join(' ')}
                  />
                  <polyline
                    fill="none"
                    stroke="#e2b714"
                    strokeWidth={2.2}
                    points={tempoRuns
                      .map(
                        (r, i) =>
                          `${xSub(i, tempoRuns.length).toFixed(1)},${(
                            sPadT +
                            sInnerH * (1 - Math.min(1, r.scoreRun))
                          ).toFixed(1)}`
                      )
                      .join(' ')}
                  />
                </>
              )}
              {tempoRuns.map((r, i) => {
                const x = xSub(i, tempoRuns.length);
                const yBpm = sPadT + sInnerH * (1 - Math.min(1, r.bpm / maxBpm));
                const ySc = sPadT + sInnerH * (1 - Math.min(1, r.scoreRun));
                const scorePct = Math.round(r.scoreRun * 100);
                return (
                  <g key={r.id ?? i}>
                    <circle cx={x} cy={yBpm} r={2.5} fill="#4ade80">
                      <title>{`Tempo #${i + 1} · ${r.bpm} BPM`}</title>
                    </circle>
                    <circle cx={x} cy={ySc} r={3.25} fill="#e2b714">
                      <title>{`Tempo #${i + 1} · ${scorePct}% score (±${Math.round(r.jitterMs)}ms)`}</title>
                    </circle>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
    );
  };

  // ── TAB 2: RHYTHM ──
  const renderRhythmTab = () => {
    const rhythmMetrics: Array<{
      key: 'elo' | 'rhythmAcc' | 'holdAcc' | 'speed';
      label: string;
      color: string;
    }> = [
      { key: 'elo', label: 'Rhythm Elo', color: '#38bdf8' },
      { key: 'rhythmAcc', label: 'Rhythm %', color: '#e2b714' },
      { key: 'holdAcc', label: 'Hold %', color: '#c084fc' },
      { key: 'speed', label: 'BPM', color: '#4ade80' },
    ];

    const eloPts: ChartPoint[] = [];
    const rhythmPts: ChartPoint[] = [];
    const holdPts: ChartPoint[] = [];
    const speedPts: ChartPoint[] = [];
    const maxBpm = Math.max(80, ...rhythmChartRuns.map((r) => Math.ceil((r.bpm + 10) / 10) * 10));

    rhythmChartRuns.forEach((r, i) => {
      const ep = resolvedElos.rhythm.pointByRunRef.get(r);
      const rPct = Math.round(getRunRhythmScore(r) * 100);
      if (ep) {
        eloPts.push({
          xIdx: i,
          val: ep.eloAfter,
          tip: `Run #${i + 1} (${getRunCategory(r)}) · ${r.sourceTitle}${formatEloTip(r, ep)}`,
        });
      }
      rhythmPts.push({
        xIdx: i,
        val: rPct,
        tip: `Run #${i + 1} · ${r.sourceTitle} · Rhythm ${rPct}% (${r.meanDeltaMs >= 0 ? '+' : ''}${Math.round(r.meanDeltaMs)}ms ±${Math.round(r.jitterMs)}ms)`,
      });
      if (r.holdAccuracy !== undefined) {
        const hPct = Math.round(Math.max(0, Math.min(1, r.holdAccuracy)) * 100);
        holdPts.push({
          xIdx: i,
          val: hPct,
          tip: `Run #${i + 1} · ${r.sourceTitle} · Hold ${hPct}%`,
        });
      }
      speedPts.push({
        xIdx: i,
        val: r.bpm,
        tip: `Run #${i + 1} · ${r.bpm} BPM`,
      });
    });

    const useEloAxis = rhythmVisible.elo && eloPts.length > 0;
    const leftDomain: [number, number] = useEloAxis
      ? computeDomain(eloPts.map((p) => p.val))
      : [0, maxBpm];
    const normSpeed =
      useEloAxis && rhythmVisible.speed
        ? speedPts.map((p) => ({
            ...p,
            val:
              leftDomain[0] +
              (p.val / maxBpm) * Math.max(1, leftDomain[1] - leftDomain[0]),
          }))
        : speedPts;

    const series: ChartSeriesConfig[] = [
      ...(rhythmVisible.elo
        ? [{ key: 'elo', label: 'Rhythm Elo', color: '#38bdf8', axis: 'left' as const, width: 2.3, points: eloPts }]
        : []),
      ...(rhythmVisible.rhythmAcc
        ? [{ key: 'rhythmAcc', label: 'Rhythm %', color: '#e2b714', axis: 'right' as const, width: 2, points: rhythmPts }]
        : []),
      ...(rhythmVisible.holdAcc
        ? [{ key: 'holdAcc', label: 'Hold %', color: '#c084fc', axis: 'right' as const, dash: '3 3', width: 1.8, points: holdPts }]
        : []),
      ...(rhythmVisible.speed
        ? [{ key: 'speed', label: 'BPM', color: '#4ade80', axis: 'left' as const, dash: '5 3', width: 1.8, points: normSpeed }]
        : []),
    ];

    const avgRhythm =
      rhythmPts.length > 0
        ? Math.round(rhythmPts.reduce((a, b) => a + b.val, 0) / rhythmPts.length)
        : 0;
    const avgJitter =
      rhythmChartRuns.length > 0
        ? Math.round(
            rhythmChartRuns.reduce((a, r) => a + r.jitterMs, 0) /
              rhythmChartRuns.length
          )
        : 0;
    const avgHold =
      holdPts.length > 0
        ? Math.round(holdPts.reduce((a, b) => a + b.val, 0) / holdPts.length)
        : null;

    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Drum className="h-4 w-4 text-[#38bdf8]" />
              <h3 className="text-sm font-semibold text-[#e2e4e9]">
                Rhythm Mode Progress
              </h3>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[#1e2028] p-0.5 text-[11px]">
              {(
                [
                  ['all', 'Direct + Flow Cross (0.6×)'],
                  ['direct', 'Pure Rhythm Only'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRhythmScope(val)}
                  className={`rounded-md px-2 py-0.5 font-medium ${
                    rhythmScope === val
                      ? 'bg-[#38bdf8] text-[#11151e] font-semibold'
                      : 'text-[#7b8090] hover:text-[#e2e4e9]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="mr-1 text-[#7b8090]">Metrics:</span>
            {rhythmMetrics.map((m) => {
              const on = rhythmVisible[m.key];
              return (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleRecord(setRhythmVisible, m.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                    on
                      ? 'border-[#3a4052] bg-[#242834] text-[#e2e4e9]'
                      : 'border-[#252934] bg-[#13151b] text-[#6b7280] hover:text-[#9ba1b0]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: on ? m.color : '#4b5563' }}
                  />
                  {m.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={smoothTrend}
              onClick={() => setSmoothTrend((s) => !s)}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                smoothTrend
                  ? 'border-[#38bdf8]/50 bg-[#38bdf8]/15 text-[#38bdf8]'
                  : 'border-[#252934] bg-[#13151b] text-[#6b7280] hover:text-[#9ba1b0]'
              }`}
            >
              Smooth Trend
            </button>
          </div>

          {rhythmChartRuns.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#2b2f3a] bg-[#1e2028]/50 px-4 py-6 text-center text-xs text-[#7b8090]">
              Complete a drill in <span className="font-mono text-[#38bdf8]">Rhythm</span>{' '}
              or <span className="font-mono text-[#e2b714]">Flow</span> mode to plot beat
              alignment, hold control, and Rhythm Elo.
            </div>
          ) : (
            <>
              <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                <EloSummaryPill
                  summary={resolvedElos.rhythm}
                  color="#38bdf8"
                  tooltip="Rhythm Elo reflects timing precision, low jitter, and clean hold duration from pure Rhythm drills (1.0×) and Flow runs (0.6×)."
                />
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Avg Rhythm Score</div>
                  <div className="font-mono text-sm font-bold text-[#e2b714]">
                    {avgRhythm}%
                  </div>
                  <div className="text-[10px] font-mono text-[#7b8090]">
                    {resolvedElos.rhythm.directRunsCount} direct ·{' '}
                    {resolvedElos.rhythm.ratedRunsCount -
                      resolvedElos.rhythm.directRunsCount}{' '}
                    cross
                  </div>
                </div>
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Timing Jitter</div>
                  <div className="font-mono text-sm font-bold text-[#e2e4e9]">
                    ±{avgJitter}ms
                  </div>
                </div>
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Avg Hold Duration</div>
                  <div className="font-mono text-sm font-bold text-[#c084fc]">
                    {avgHold !== null ? `${avgHold}%` : '—'}
                  </div>
                </div>
              </div>

              <MultiSeriesChart
                ariaLabel="Rhythm progress chart"
                totalSlots={rhythmChartRuns.length}
                series={series}
                leftDomain={leftDomain}
                leftColor={useEloAxis ? '#38bdf8' : '#4ade80'}
                showLeftAxis={rhythmVisible.elo || rhythmVisible.speed}
                showRightPctAxis={rhythmVisible.rhythmAcc || rhythmVisible.holdAcc}
                smoothTrend={smoothTrend}
                footerCenter={rhythmMetrics
                  .filter((m) => rhythmVisible[m.key])
                  .map((m) => m.label)
                  .join(' · ')}
                leftFooter="run 1"
                rightFooter={`run ${rhythmChartRuns.length}`}
              />
            </>
          )}
        </div>
      </div>
    );
  };

  // ── TAB 3: NOTE ──
  const renderWaitTab = () => {
    const waitMetrics: Array<{
      key: 'elo' | 'noteAcc' | 'speed';
      label: string;
      color: string;
    }> = [
      { key: 'elo', label: 'Note Elo', color: '#4ade80' },
      { key: 'noteAcc', label: 'Note Acc %', color: '#38bdf8' },
      { key: 'speed', label: 'Speed (NPM)', color: '#e2b714' },
    ];

    const maxNpm = Math.max(
      40,
      ...waitChartRuns.map((r) => Math.ceil(r.npm / 10) * 10)
    );
    const eloPts: ChartPoint[] = [];
    const notePts: ChartPoint[] = [];
    const speedPts: ChartPoint[] = [];

    waitChartRuns.forEach((r, i) => {
      const ep = resolvedElos.wait.pointByRunRef.get(r);
      const nPct = Math.round(Math.max(0, Math.min(1, r.pitchAccuracy)) * 100);
      if (ep) {
        eloPts.push({
          xIdx: i,
          val: ep.eloAfter,
          tip: `Run #${i + 1} (${getRunCategory(r)}) · ${r.sourceTitle}${formatEloTip(r, ep)}`,
        });
      }
      notePts.push({
        xIdx: i,
        val: nPct,
        tip: `Run #${i + 1} · ${r.sourceTitle} · Note Acc ${nPct}%`,
      });
      speedPts.push({
        xIdx: i,
        val: Math.round(r.npm),
        tip: `Run #${i + 1} · ${Math.round(r.npm)} NPM`,
      });
    });

    const useEloAxis = waitVisible.elo && eloPts.length > 0;
    const leftDomain: [number, number] = useEloAxis
      ? computeDomain(eloPts.map((p) => p.val))
      : [0, maxNpm];
    const normSpeed =
      useEloAxis && waitVisible.speed
        ? speedPts.map((p) => ({
            ...p,
            val:
              leftDomain[0] +
              (p.val / maxNpm) * Math.max(1, leftDomain[1] - leftDomain[0]),
          }))
        : speedPts;

    const series: ChartSeriesConfig[] = [
      ...(waitVisible.elo
        ? [{ key: 'elo', label: 'Note Elo', color: '#4ade80', axis: 'left' as const, width: 2.3, points: eloPts }]
        : []),
      ...(waitVisible.noteAcc
        ? [{ key: 'noteAcc', label: 'Note Acc %', color: '#38bdf8', axis: 'right' as const, width: 2, points: notePts }]
        : []),
      ...(waitVisible.speed
        ? [{ key: 'speed', label: 'NPM', color: '#e2b714', axis: 'left' as const, dash: '5 3', width: 1.8, points: normSpeed }]
        : []),
    ];

    const maxReactMs = Math.max(
      600,
      ...reactionSeries.map((pt) => Math.ceil((pt.ms * 1.15) / 100) * 100)
    );
    const yReact = (ms: number) =>
      sPadT + sInnerH - Math.min(1, Math.max(0, ms / maxReactMs)) * sInnerH;

    const avgWaitAcc =
      notePts.length > 0
        ? Math.round(notePts.reduce((a, b) => a + b.val, 0) / notePts.length)
        : 0;
    const medWaitMs =
      waitOnlyRuns.length > 0
        ? Math.round(
            waitOnlyRuns.reduce((a, r) => a + r.medianLatencyMs, 0) /
              waitOnlyRuns.length
          )
        : 0;

    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#4ade80]" />
              <h3 className="text-sm font-semibold text-[#e2e4e9]">
                Note Mode Progress
              </h3>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[#1e2028] p-0.5 text-[11px]">
              {(
                [
                  ['direct', 'Note Mode Only'],
                  ['all', 'Direct + Flow Cross (0.5×)'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setWaitScope(val)}
                  className={`rounded-md px-2 py-0.5 font-medium ${
                    waitScope === val
                      ? 'bg-[#4ade80] text-[#11151e] font-semibold'
                      : 'text-[#7b8090] hover:text-[#e2e4e9]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="mr-1 text-[#7b8090]">Metrics:</span>
            {waitMetrics.map((m) => {
              const on = waitVisible[m.key];
              return (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleRecord(setWaitVisible, m.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                    on
                      ? 'border-[#3a4052] bg-[#242834] text-[#e2e4e9]'
                      : 'border-[#252934] bg-[#13151b] text-[#6b7280] hover:text-[#9ba1b0]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: on ? m.color : '#4b5563' }}
                  />
                  {m.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={smoothTrend}
              onClick={() => setSmoothTrend((s) => !s)}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                smoothTrend
                  ? 'border-[#4ade80]/50 bg-[#4ade80]/15 text-[#4ade80]'
                  : 'border-[#252934] bg-[#13151b] text-[#6b7280] hover:text-[#9ba1b0]'
              }`}
            >
              Smooth Trend
            </button>
          </div>

          {waitChartRuns.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#2b2f3a] bg-[#1e2028]/50 px-4 py-6 text-center text-xs text-[#7b8090]">
              Complete a sight-reading drill in{' '}
              <span className="font-mono text-[#4ade80]">Note</span> mode to track
              recognition accuracy, latency, and Note Elo.
            </div>
          ) : (
            <>
              <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                <EloSummaryPill
                  summary={resolvedElos.wait}
                  color="#4ade80"
                  tooltip="Note Elo reflects pitch reading accuracy across polyphony, accidentals, and leaps, with a calm-learner floor above 90% pitch accuracy."
                />
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Avg Pitch Acc</div>
                  <div className="font-mono text-sm font-bold text-[#38bdf8]">
                    {avgWaitAcc}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Median Latency</div>
                  <div className="font-mono text-sm font-bold text-[#e2e4e9]">
                    {medWaitMs > 0 ? `${medWaitMs}ms` : '—'}
                  </div>
                </div>
                <div className="rounded-lg border border-[#282c38] bg-[#1e2028] px-3 py-2">
                  <div className="text-[10px] text-[#7b8090]">Note Events Logged</div>
                  <div className="font-mono text-sm font-bold text-[#e2b714]">
                    {waitLogs.length}
                  </div>
                </div>
              </div>

              <MultiSeriesChart
                ariaLabel="Note progress chart"
                totalSlots={waitChartRuns.length}
                series={series}
                leftDomain={leftDomain}
                leftColor={useEloAxis ? '#4ade80' : '#e2b714'}
                showLeftAxis={waitVisible.elo || waitVisible.speed}
                showRightPctAxis={waitVisible.noteAcc}
                smoothTrend={smoothTrend}
                footerCenter={waitMetrics
                  .filter((m) => waitVisible[m.key])
                  .map((m) => m.label)
                  .join(' · ')}
                leftFooter="note 1"
                rightFooter={`note ${waitChartRuns.length}`}
              />
            </>
          )}
        </div>

        {/* Sight-Reading Reaction Time */}
        <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
              Sight-Reading Reaction Time (ms)
            </h4>
            {reactionSeries.length > 0 && (
              <span className="font-mono text-xs text-[#38bdf8]">
                latest {reactionSeries[reactionSeries.length - 1].ms}ms
              </span>
            )}
          </div>
          {reactionSeries.length === 0 ? (
            <p className="py-5 text-center text-xs text-[#6b7280]">
              Play in Note Mode to chart recognition speed (lower is faster).
            </p>
          ) : (
            <svg
              viewBox={`0 0 ${wSub} ${hSub}`}
              aria-label="Note mode reaction time trend chart"
              className="w-full rounded-lg border border-[#262a36] bg-[#13151b]"
            >
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = sPadT + sInnerH * (1 - frac);
                return (
                  <g key={frac}>
                    <line
                      x1={sPadL}
                      y1={y}
                      x2={wSub - sPadR}
                      y2={y}
                      stroke="#252934"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={sPadL - 5}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-[#6b7280] text-[9px] font-mono"
                    >
                      {Math.round(maxReactMs * frac)}
                    </text>
                  </g>
                );
              })}
              {reactionSeries.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  points={reactionSeries
                    .map(
                      (pt, i) =>
                        `${xSub(i, reactionSeries.length).toFixed(1)},${yReact(
                          pt.ms
                        ).toFixed(1)}`
                    )
                    .join(' ')}
                />
              )}
              {reactionSeries.map((pt, i) => (
                <circle
                  key={i}
                  cx={xSub(i, reactionSeries.length)}
                  cy={yReact(pt.ms)}
                  r={3.25}
                  fill="#38bdf8"
                >
                  <title>{`${pt.label}: ${pt.ms}ms`}</title>
                </circle>
              ))}
            </svg>
          )}
        </div>
      </div>
    );
  };

  // ── TAB 4: ALL 3 ELOS (COMPARE) ──
  const renderCompareTab = () => {
    const windowRuns = runs.slice(-50);
    const compareSeriesMeta: Array<{
      key: EloModeCategory;
      label: string;
      color: string;
      summary: TempoEloSummary;
    }> = [
      { key: 'tempo', label: 'Flow Elo', color: '#f59e0b', summary: resolvedElos.tempo },
      { key: 'rhythm', label: 'Rhythm Elo', color: '#38bdf8', summary: resolvedElos.rhythm },
      { key: 'wait', label: 'Note Elo', color: '#4ade80', summary: resolvedElos.wait },
    ];

    const seriesPoints: Record<EloModeCategory, ChartPoint[]> = {
      tempo: [],
      rhythm: [],
      wait: [],
    };
    const allEloVals: number[] = [];

    windowRuns.forEach((r, i) => {
      const impact = resolvedElos.impactByRunRef.get(r);
      if (!impact) return;
      (['tempo', 'rhythm', 'wait'] as EloModeCategory[]).forEach((cat) => {
        const ep = impact[cat];
        if (!ep) return;
        allEloVals.push(ep.eloAfter);
        seriesPoints[cat].push({
          xIdx: i,
          val: ep.eloAfter,
          tip: `Run #${i + 1} (${getRunCategory(r).toUpperCase()}) · ${r.sourceTitle}${formatEloTip(r, ep)}`,
        });
      });
    });

    const visibleDomain = computeDomain(
      allEloVals.length > 0 ? allEloVals : [550, 700]
    );
    const activeSeries: ChartSeriesConfig[] = compareSeriesMeta
      .filter((m) => compareVisible[m.key])
      .map((m) => ({
        key: m.key,
        label: m.label,
        color: m.color,
        axis: 'left',
        width: m.key === 'tempo' ? 2.5 : 2,
        points: seriesPoints[m.key],
      }));

    const diagnosis = buildBottleneckDiagnosis(resolvedElos, runs);
    const barFloor = 450;
    const barCeil = Math.max(
      1000,
      resolvedElos.tempo.currentElo + 100,
      resolvedElos.rhythm.currentElo + 100,
      resolvedElos.wait.currentElo + 100
    );

    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#e2b714]" />
              <h3 className="text-sm font-semibold text-[#e2e4e9]">
                All 3 Elos Over Time
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {compareSeriesMeta.map((m) => {
                const on = compareVisible[m.key];
                return (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleRecord(setCompareVisible, m.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                      on
                        ? 'border-[#3a4052] bg-[#242834] text-[#e2e4e9]'
                        : 'border-[#252934] bg-[#13151b] text-[#6b7280]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: on ? m.color : '#4b5563' }}
                    />
                    {m.label}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={smoothTrend}
                onClick={() => setSmoothTrend((s) => !s)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                  smoothTrend
                    ? 'border-[#e2b714]/50 bg-[#e2b714]/15 text-[#e2b714]'
                    : 'border-[#252934] bg-[#13151b] text-[#6b7280]'
                }`}
              >
                Smooth Trend
              </button>
            </div>
          </div>

          {windowRuns.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#2b2f3a] bg-[#1e2028]/50 px-4 py-6 text-center text-xs text-[#7b8090]">
              Complete runs across Flow, Rhythm, or Note modes to compare your 3
              Elo trajectories on a shared chess-rating scale.
            </div>
          ) : (
            <MultiSeriesChart
              ariaLabel="All 3 Elos comparison chart"
              totalSlots={windowRuns.length}
              series={activeSeries}
              leftDomain={visibleDomain}
              leftColor="#e2b714"
              showLeftAxis
              showRightPctAxis={false}
              smoothTrend={smoothTrend}
              footerCenter={compareSeriesMeta
                .filter((m) => compareVisible[m.key])
                .map((m) => m.label)
                .join(' · ')}
              leftFooter="session 1"
              rightFooter={`run ${windowRuns.length}`}
            />
          )}
        </div>

        {/* Skill Balance & Bottleneck Diagnostic */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
              3-Elo Skill Balance
            </h4>
            {compareSeriesMeta.map((m) => {
              const pct = Math.max(
                4,
                Math.min(
                  100,
                  ((m.summary.currentElo - barFloor) /
                    Math.max(100, barCeil - barFloor)) *
                    100
                )
              );
              const crossCount =
                m.summary.ratedRunsCount - m.summary.directRunsCount;
              return (
                <div key={m.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#e2e4e9]">
                      {m.label}{' '}
                      <span className="font-mono text-[10px] text-[#7b8090]">
                        ({m.summary.rankTitle})
                      </span>
                    </span>
                    <span className="font-mono font-bold" style={{ color: m.color }}>
                      {m.summary.currentElo}{' '}
                      <span className="text-[10px] font-normal text-[#7b8090]">
                        · pk {m.summary.peakElo} ({m.summary.directRunsCount}d
                        {crossCount > 0 ? `+${crossCount}x` : ''})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#242834]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: m.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className={`rounded-xl border p-4 ${diagnosis.toneClass}`}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-85">
              <TrendingUp className="h-3.5 w-3.5" /> Skill Bottleneck Diagnostic
            </div>
            <div className="mt-2 text-sm font-semibold text-[#e2e4e9]">
              {diagnosis.headline}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed opacity-90">
              {diagnosis.detail}
            </p>
          </div>
        </div>

        {/* Mastery Bars by Pattern, Hands, and Range */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(
            [
              ['By Pattern', roadmapEval.skillBreakdown.patterns],
              ['By Hands', roadmapEval.skillBreakdown.hands],
              ['By Range', roadmapEval.skillBreakdown.ranges],
            ] as Array<[string, SkillMetric[]]>
          ).map(([heading, items]) => (
            <div
              key={heading}
              className="rounded-xl border border-[#2f3441] bg-[#171920] p-4 space-y-2"
            >
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
                {heading}
              </h4>
              <div className="space-y-2">
                {items.map((item) => (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#d1d5db]">{item.label}</span>
                      <span className="font-mono text-[#9ba1b0]">
                        {item.runs > 0
                          ? `${item.bestBpm > 0 ? `${item.bestBpm} BPM · ` : ''}${
                              item.bestNpm
                            } NPM · ${Math.round(item.avgAccuracy * 100)}%`
                          : '—'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242834]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#e2b714] to-[#4ade80]"
                        style={{ width: `${item.masteryPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="mb-6 space-y-4">
      {!hideTabBar && (
        <div
          role="tablist"
          aria-label="Telemetry mode tabs"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#2f3441] bg-[#171920] p-1 text-xs"
        >
          {(
            [
              ['tempo', 'Flow', '#f59e0b'],
              ['rhythm', 'Rhythm', '#38bdf8'],
              ['wait', 'Note', '#4ade80'],
              ['compare', 'All 3 Elos', '#e2b714'],
            ] as Array<[TelemetryTab, string, string]>
          ).map(([id, label, dotColor]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  active
                    ? 'bg-[#2a2f3d] text-[#e2e4e9] shadow-sm'
                    : 'text-[#7b8090] hover:text-[#d1d5db]'
                }`}
              >
                {id === 'compare' ? (
                  <Layers className="h-3.5 w-3.5 text-[#e2b714]" />
                ) : (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                )}
                {label}
              </button>
            );
          })}
        </div>
      )}

      {activeTab === 'tempo' && renderTempoTab()}
      {activeTab === 'rhythm' && renderRhythmTab()}
      {activeTab === 'wait' && renderWaitTab()}
      {activeTab === 'compare' && renderCompareTab()}
    </div>
  );
};
