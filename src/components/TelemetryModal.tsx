import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Drum,
  Eye,
  Flame,
  Gauge,
  Layers,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppSettings,
  CorpusPiece,
  PracticeTelemetryStats,
  QuotesConfig,
  TempoRunSummary,
  TestModeKind,
  WaitEventLog,
  WordsConfig,
} from '../core/types';
import {
  buildBackupPayload,
  MonkeychordBackupPayload,
  parseBackupPayload,
} from '../services/storage';
import {
  computeAllElos,
  EloPoint,
  getRunCategory,
  getRunRhythmScore,
} from '../core/eloEngine';
import {
  TelemetryProgressCharts,
  TelemetryTab,
} from './TelemetryProgressCharts';

interface TelemetryModalProps {
  open: boolean;
  onClose: () => void;
  runs: TempoRunSummary[];
  waitLogs: WaitEventLog[];
  practiceStats: PracticeTelemetryStats;
  customPieces?: CorpusPiece[];
  settings: AppSettings;
  modeKind?: TestModeKind;
  wordsConfig?: WordsConfig;
  quotesConfig?: QuotesConfig;
  repoSyncStatus?: 'synced' | 'local-only' | null;
  onApplyAudioOffset: (offsetMs: number) => void;
  onImportBackup: (payload: MonkeychordBackupPayload) => Promise<void> | void;
  onClearHistory: () => void;
}

function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function dayKeyFromTimestamp(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function renderDeltaCell(point?: EloPoint) {
  if (!point) return <span className="text-[#5b6172]">—</span>;
  const label =
    point.delta > 0 ? `+${point.delta}` : point.delta < 0 ? `${point.delta}` : '±0';
  const cls =
    point.delta > 0
      ? 'text-[#4ade80]'
      : point.delta < 0
        ? 'text-[#f87171]'
        : 'text-[#9ba1b0]';
  return (
    <span className={cls}>
      {point.eloAfter}{' '}
      <span className="text-[10px]">
        ({label}
        {point.isCrossUpdate ? ` · ${point.weightFactor.toFixed(1)}×` : ''})
      </span>
    </span>
  );
}

export const TelemetryModal: React.FC<TelemetryModalProps> = ({
  open,
  onClose,
  runs,
  waitLogs,
  practiceStats,
  customPieces = [],
  settings,
  modeKind,
  wordsConfig,
  quotesConfig,
  repoSyncStatus = null,
  onApplyAudioOffset,
  onImportBackup,
  onClearHistory,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [activeTab, setActiveTab] = useState<TelemetryTab>('tempo');
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const eloBundle = useMemo(() => computeAllElos(runs), [runs]);

  const handleExportClick = () => {
    const payload = buildBackupPayload({
      practiceStats,
      runs,
      waitLogs,
      customPieces,
      settings,
      modeKind,
      wordsConfig,
      quotesConfig,
    });
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monkeychord-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusBanner({
      kind: 'success',
      message: `Exported backup (${payload.runs.length} runs, ${payload.waitLogs.length} wait events, ${payload.customPieces.length} custom pieces).`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const payload = parseBackupPayload(text);
      await onImportBackup(payload);
      setStatusBanner({
        kind: 'success',
        message: `Imported backup: ${payload.runs.length} runs, ${payload.waitLogs.length} wait events, ${payload.customPieces.length} custom pieces restored.`,
      });
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to import backup JSON.',
      });
    }
  };

  const overview = useMemo(() => {
    const testsFinished = Math.max(practiceStats.testsFinished, runs.length);
    const testsStarted = Math.max(practiceStats.testsStarted, testsFinished);
    const completionPct =
      testsStarted > 0 ? Math.round((testsFinished / testsStarted) * 100) : 0;

    const legacyEstimatedMs =
      waitLogs.reduce((a, l) => a + Math.min(l.elapsedMs, 10000), 0) +
      runs
        .filter((r) => getRunCategory(r) !== 'wait')
        .reduce((a, r) => a + (r.matchedNotes / Math.max(1, r.npm)) * 60000, 0);
    const totalPracticeMs =
      practiceStats.totalPracticeMs > 0
        ? practiceStats.totalPracticeMs
        : Math.round(legacyEstimatedMs);

    const totalNotesMatched = runs.reduce((a, r) => a + r.matchedNotes, 0);
    const waitRuns = runs.filter((r) => getRunCategory(r) === 'wait');
    const rhythmDirectRuns = runs.filter((r) => getRunCategory(r) === 'rhythm');
    const tempoRuns = runs.filter((r) => getRunCategory(r) === 'tempo');
    const rhythmAllRuns = runs.filter((r) => {
      const c = getRunCategory(r);
      return c === 'rhythm' || c === 'tempo';
    });

    const trainingRunCount = runs.filter((r) => r.trainingMode === true).length;
    const freeRunCount = runs.length - trainingRunCount;

    const recentTempoSlice = tempoRuns.slice(-5);
    const recentTempoAcc =
      recentTempoSlice.length > 0
        ? Math.round(
            (recentTempoSlice.reduce((a, r) => a + r.scoreRun, 0) /
              recentTempoSlice.length) *
              100
          )
        : 0;
    const avgTempoJitterMs =
      recentTempoSlice.length > 0
        ? Math.round(
            recentTempoSlice.reduce((a, r) => a + r.jitterMs, 0) /
              recentTempoSlice.length
          )
        : 0;
    const holdRuns = rhythmAllRuns.filter((r) => r.holdAccuracy !== undefined);
    const avgHoldPct =
      holdRuns.length > 0
        ? Math.round(
            (holdRuns.reduce((a, r) => a + (r.holdAccuracy ?? 0), 0) /
              holdRuns.length) *
              100
          )
        : null;

    const activeDaySet = new Set<string>();
    for (const r of runs) activeDaySet.add(dayKeyFromTimestamp(r.timestamp));
    for (const l of waitLogs) activeDaySet.add(dayKeyFromTimestamp(l.timestamp));
    const activeDays = activeDaySet.size;

    const sortedDays = Array.from(activeDaySet).sort();
    let longestStreak = 0;
    let streak = 0;
    let prevDayMs: number | null = null;
    for (const dk of sortedDays) {
      const [y, m, d] = dk.split('-').map(Number);
      const dayMs = Date.UTC(y, m - 1, d);
      if (prevDayMs !== null && Math.round((dayMs - prevDayMs) / 86400000) === 1) {
        streak += 1;
      } else {
        streak = 1;
      }
      if (streak > longestStreak) longestStreak = streak;
      prevDayMs = dayMs;
    }

    const avgMsPerFinished =
      testsFinished > 0 ? Math.round(totalPracticeMs / testsFinished) : 0;

    return {
      testsStarted,
      testsFinished,
      completionPct,
      totalPracticeMs,
      avgMsPerFinished,
      totalNotesMatched,
      waitRuns,
      rhythmDirectRuns,
      rhythmAllRuns,
      tempoRuns,
      trainingRunCount,
      freeRunCount,
      recentTempoAcc,
      avgTempoJitterMs,
      avgHoldPct,
      activeDays,
      longestStreak,
    };
  }, [practiceStats, runs, waitLogs]);

  // Key signature heatmap from waitLogs
  const keyStats = useMemo(() => {
    const map = new Map<string, { latencies: number[]; misses: number }>();
    for (const log of waitLogs) {
      const entry = map.get(log.keyName) ?? { latencies: [], misses: 0 };
      entry.latencies.push(log.penalizedMs);
      entry.misses += log.misses;
      map.set(log.keyName, entry);
    }
    return Array.from(map.entries())
      .map(([keyName, d]) => {
        const sorted = [...d.latencies].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
        return {
          keyName,
          count: d.latencies.length,
          medianMs: Math.round(median),
          missRate: d.latencies.length > 0 ? d.misses / d.latencies.length : 0,
        };
      })
      .sort((a, b) => b.medianMs - a.medianMs);
  }, [waitLogs]);

  // Pitch class heatmap (C..B)
  const pitchStats = useMemo(() => {
    const map = new Map<number, { latencies: number[]; misses: number }>();
    for (const log of waitLogs) {
      for (const midi of log.pitches) {
        const pc = ((midi % 12) + 12) % 12;
        const entry = map.get(pc) ?? { latencies: [], misses: 0 };
        entry.latencies.push(log.penalizedMs);
        entry.misses += log.misses;
        map.set(pc, entry);
      }
    }
    const labels = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    return labels.map((label, pc) => {
      const d = map.get(pc);
      if (!d || d.latencies.length === 0) {
        return { label, count: 0, medianMs: 0 };
      }
      const sorted = [...d.latencies].sort((a, b) => a - b);
      return {
        label,
        count: d.latencies.length,
        medianMs: Math.round(sorted[Math.floor(sorted.length / 2)]),
      };
    });
  }, [waitLogs]);

  const avgSignedDelta = useMemo(() => {
    const timed = [...overview.rhythmAllRuns].slice(-10);
    if (timed.length === 0) return null;
    return Math.round(
      timed.reduce((acc, r) => acc + r.meanDeltaMs, 0) / timed.length
    );
  }, [overview.rhythmAllRuns]);

  if (!open) return null;

  const maxPitchMedian = Math.max(
    800,
    ...pitchStats.map((p) => p.medianMs)
  );

  const visibleTableRuns = (() => {
    if (activeTab === 'tempo') return overview.tempoRuns;
    if (activeTab === 'rhythm') return overview.rhythmAllRuns;
    if (activeTab === 'wait') return overview.waitRuns;
    return runs;
  })();

  const tabs: Array<{
    id: TelemetryTab;
    label: string;
    countLabel: string;
    dotColor: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'tempo',
      label: 'Flow',
      countLabel: `${overview.tempoRuns.length}`,
      dotColor: '#f59e0b',
      icon: <Gauge className="h-3.5 w-3.5 text-[#f59e0b]" />,
    },
    {
      id: 'rhythm',
      label: 'Rhythm',
      countLabel: `${overview.rhythmDirectRuns.length}+${overview.tempoRuns.length}`,
      dotColor: '#38bdf8',
      icon: <Drum className="h-3.5 w-3.5 text-[#38bdf8]" />,
    },
    {
      id: 'wait',
      label: 'Note',
      countLabel: `${overview.waitRuns.length}`,
      dotColor: '#4ade80',
      icon: <Eye className="h-3.5 w-3.5 text-[#4ade80]" />,
    },
    {
      id: 'compare',
      label: 'All 3 Elos',
      countLabel: 'Compare',
      dotColor: '#e2b714',
      icon: <Layers className="h-3.5 w-3.5 text-[#e2b714]" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#323745] bg-[#1e2028] p-6 shadow-2xl">
        {/* Top Modal Header */}
        <div className="mb-5 flex items-center justify-between border-b border-[#2c313d] pb-4">
          <div>
            <h2 className="text-lg font-bold text-[#e2e4e9]">
              Practice Telemetry &amp; Analytics
            </h2>
            <p className="text-xs text-[#7b8090]">
              {overview.testsStarted} started · {overview.testsFinished} finished ·{' '}
              {formatDurationMs(overview.totalPracticeMs)} active · {waitLogs.length}{' '}
              Note events logged
              {repoSyncStatus === 'synced' && (
                <span className="ml-2 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  auto-saved to repo
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              aria-label="Import backup JSON file"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              type="button"
              onClick={handleExportClick}
              title="Download all runs, stats, custom pieces, and settings as JSON"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#323745] bg-[#171920] px-2.5 py-1.5 text-xs text-[#e2e4e9] hover:border-[#e2b714]/60 hover:text-[#e2b714]"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Restore progress from a previously exported Monkeychord JSON backup"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#323745] bg-[#171920] px-2.5 py-1.5 text-xs text-[#e2e4e9] hover:border-[#e2b714]/60 hover:text-[#e2b714]"
            >
              <Upload className="h-3.5 w-3.5" /> Import JSON
            </button>
            {(runs.length > 0 ||
              waitLogs.length > 0 ||
              overview.testsStarted > 0 ||
              overview.totalPracticeMs > 0) &&
              (confirmClear ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClear(false);
                      onClearHistory();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/60 bg-red-500/25 px-2.5 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/35"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Confirm Clear?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg border border-[#323745] bg-[#171920] px-2 py-1.5 text-xs text-[#9ba1b0] hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear Data
                </button>
              ))}
            <button
              type="button"
              aria-label="Close Telemetry"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#7b8090] hover:bg-[#2a2e39] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {statusBanner && (
          <div
            className={`mb-4 rounded-xl border px-3.5 py-2 text-xs ${
              statusBanner.kind === 'error'
                ? 'border-red-500/40 bg-red-500/10 text-red-300'
                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {statusBanner.message}
          </div>
        )}

        {/* Global Lifetime Ribbon (Time Spent · Completion · 3 Elos · Active Days) */}
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[#7b8090]">
              <Clock className="h-3.5 w-3.5 text-[#e2b714]" /> Time Spent
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[#e2b714]">
              {formatDurationMs(overview.totalPracticeMs)}
            </div>
            <div className="mt-0.5 text-[10px] font-mono text-[#7b8090]">
              {overview.avgMsPerFinished > 0
                ? `avg ${formatDurationMs(overview.avgMsPerFinished)}/run`
                : 'active playing'}
            </div>
          </div>

          <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[#7b8090]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#4ade80]" /> Tests Finished
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[#e2e4e9]">
              {overview.testsFinished}
              <span className="ml-1 text-xs font-normal text-[#7b8090]">
                /{overview.testsStarted}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] font-mono text-[#7b8090]">
              {overview.completionPct}% completion
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('tempo')}
            className={`rounded-xl border p-3 text-left transition-colors ${
              activeTab === 'tempo'
                ? 'border-[#f59e0b]/60 bg-[#f59e0b]/10'
                : 'border-[#2f3441] bg-[#171920] hover:border-[#f59e0b]/40'
            }`}
          >
            <div className="text-[11px] text-[#7b8090]">Flow Elo</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#f59e0b]">
              {eloBundle.tempo.currentElo}
            </div>
            <div className="mt-0.5 text-[10px] font-mono text-[#7b8090] truncate">
              {eloBundle.tempo.rankTitle} · pk {eloBundle.tempo.peakElo}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rhythm')}
            className={`rounded-xl border p-3 text-left transition-colors ${
              activeTab === 'rhythm'
                ? 'border-[#38bdf8]/60 bg-[#38bdf8]/10'
                : 'border-[#2f3441] bg-[#171920] hover:border-[#38bdf8]/40'
            }`}
          >
            <div className="text-[11px] text-[#7b8090]">Rhythm Elo</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#38bdf8]">
              {eloBundle.rhythm.currentElo}
            </div>
            <div className="mt-0.5 text-[10px] font-mono text-[#7b8090] truncate">
              {eloBundle.rhythm.rankTitle} · pk {eloBundle.rhythm.peakElo}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('wait')}
            className={`rounded-xl border p-3 text-left transition-colors ${
              activeTab === 'wait'
                ? 'border-[#4ade80]/60 bg-[#4ade80]/10'
                : 'border-[#2f3441] bg-[#171920] hover:border-[#4ade80]/40'
            }`}
          >
            <div className="text-[11px] text-[#7b8090]">Note Elo</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#4ade80]">
              {eloBundle.wait.currentElo}
            </div>
            <div className="mt-0.5 text-[10px] font-mono text-[#7b8090] truncate">
              {eloBundle.wait.rankTitle} · pk {eloBundle.wait.peakElo}
            </div>
          </button>

          <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[#7b8090]">
              <Flame className="h-3.5 w-3.5 text-orange-400" /> Active Days
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-orange-300">
              {overview.activeDays}
            </div>
            <div className="mt-0.5 text-[10px] font-mono text-[#7b8090]">
              best streak: {overview.longestStreak}d
            </div>
          </div>
        </div>

        {/* Clean 4-Tab Bar */}
        <div
          role="tablist"
          aria-label="Telemetry category tabs"
          className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4 rounded-xl border border-[#2f3441] bg-[#171920] p-1.5"
        >
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#2a2f3d] text-[#e2e4e9] ring-1 ring-[#3d4456]'
                    : 'text-[#7b8090] hover:bg-[#1e212b] hover:text-[#d1d5db]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {t.icon}
                  <span>{t.label}</span>
                </span>
                <span className="rounded bg-[#14171f] px-1.5 py-0.5 font-mono text-[10px] text-[#9ba1b0]">
                  {t.countLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mode-Scoped Graphs or Unified Compare View */}
        <TelemetryProgressCharts
          runs={runs}
          waitLogs={waitLogs}
          eloBundle={eloBundle}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          hideTabBar
        />

        {/* Audio / MIDI calibration hint (Tempo & Rhythm tabs) */}
        {(activeTab === 'tempo' || activeTab === 'rhythm') &&
          avgSignedDelta !== null && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2f3441] bg-[#171920] px-4 py-3 text-xs">
              <div>
                <span className="text-[#9ba1b0]">
                  Recent timed signed mean Δt:{' '}
                </span>
                <span className="font-mono font-semibold text-[#e2b714]">
                  {avgSignedDelta >= 0 ? '+' : ''}
                  {avgSignedDelta}ms
                </span>
                <span className="ml-2 text-[#7b8090]">
                  (current offset: {settings.calibrationOffsetMs}ms)
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onApplyAudioOffset(settings.calibrationOffsetMs + avgSignedDelta)
                }
                className="rounded-lg border border-[#323745] bg-[#242834] px-3 py-1.5 text-xs text-[#e2e4e9] hover:border-[#e2b714]/60"
              >
                Adjust MIDI Offset to{' '}
                {settings.calibrationOffsetMs + avgSignedDelta}ms
              </button>
            </div>
          )}

        {/* Wait Mode Spatial Heatmaps (shown cleanly inside Wait tab) */}
        {activeTab === 'wait' && (
          <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
                Pitch-Class Latency Heatmap (Note Mode)
              </h3>
              <div className="grid grid-cols-6 gap-2">
                {pitchStats.map((p) => {
                  const ratio = p.count > 0 ? p.medianMs / maxPitchMedian : 0;
                  const bg =
                    p.count === 0
                      ? 'bg-[#1e2028] text-[#555a66]'
                      : ratio < 0.45
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : ratio < 0.72
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                          : 'bg-red-500/20 text-red-300 border-red-500/30';
                  return (
                    <div
                      key={p.label}
                      className={`rounded-lg border border-[#2b2f3a] p-2 text-center ${bg}`}
                    >
                      <div className="font-mono text-xs font-bold">{p.label}</div>
                      <div className="font-mono text-[10px]">
                        {p.count > 0 ? `${p.medianMs}ms` : '—'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
                Key Signature Breakdown
              </h3>
              {keyStats.length === 0 ? (
                <p className="text-xs text-[#6b7280]">
                  Play a few Note Mode runs to populate key signature stats.
                </p>
              ) : (
                <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                  {keyStats.map((k) => (
                    <div
                      key={k.keyName}
                      className="flex items-center justify-between rounded-lg bg-[#1e2028] px-3 py-1.5 text-xs"
                    >
                      <span className="font-medium text-[#e2e4e9]">
                        {k.keyName}
                      </span>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-[#7b8090]">{k.count} ev</span>
                        <span className="text-[#e2b714]">{k.medianMs}ms</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab-Filtered Recent Runs Table */}
        <div className="rounded-xl border border-[#2f3441] bg-[#171920] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
              {activeTab === 'compare'
                ? `All Recent Runs (${runs.length})`
                : `Recent ${
                    activeTab === 'tempo'
                      ? 'Flow'
                      : activeTab === 'wait'
                        ? 'Note'
                        : 'Rhythm'
                  } Runs (${visibleTableRuns.length})`}
            </h3>
            {activeTab === 'compare' && runs.length > 0 && (
              <span className="font-mono text-[11px] text-[#7b8090]">
                {overview.totalNotesMatched} notes hit · Train/Free{' '}
                {overview.trainingRunCount}/{overview.freeRunCount}
              </span>
            )}
          </div>
          {visibleTableRuns.length === 0 ? (
            <p className="text-xs text-[#6b7280]">
              No completed runs in this view yet.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#2b2f3a] text-[#7b8090]">
                  <tr>
                    <th className="py-1.5 pr-3">Snippet</th>
                    <th className="py-1.5 pr-3">Mode</th>
                    <th className="py-1.5 pr-3">Score</th>
                    <th className="py-1.5 pr-3">Elo (Δ)</th>
                    <th className="py-1.5 pr-3">Latency / Δt</th>
                    <th className="py-1.5 pr-3">NPM</th>
                    <th className="py-1.5">Track</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#232732] font-mono">
                  {[...visibleTableRuns]
                    .reverse()
                    .slice(0, 25)
                    .map((r, i) => {
                      const cat = getRunCategory(r);
                      const impact = eloBundle.impactByRunRef.get(r);
                      const relevantElo =
                        activeTab === 'rhythm'
                          ? impact?.rhythm
                          : activeTab === 'wait'
                            ? impact?.wait
                            : activeTab === 'tempo'
                              ? impact?.tempo
                              : impact?.[cat];
                      const primaryPct =
                        cat === 'wait'
                          ? Math.round(r.pitchAccuracy * 100)
                          : activeTab === 'rhythm'
                            ? Math.round(getRunRhythmScore(r) * 100)
                            : Math.round(r.scoreRun * 100);
                      return (
                        <tr key={r.id ?? i} className="text-[#d1d5db]">
                          <td className="py-1.5 pr-3 font-sans truncate max-w-[180px]">
                            {r.sourceTitle}
                          </td>
                          <td className="py-1.5 pr-3 text-[11px]">
                            {cat === 'wait'
                              ? 'NOTE'
                              : cat === 'rhythm'
                                ? `RHYTHM · ${r.bpm}`
                                : `FLOW · ${r.bpm}`}
                          </td>
                          <td className="py-1.5 pr-3 text-[#4ade80]">
                            {primaryPct}%
                          </td>
                          <td className="py-1.5 pr-3">
                            {renderDeltaCell(relevantElo)}
                          </td>
                          <td className="py-1.5 pr-3 text-[#e2b714]">
                            {cat === 'wait'
                              ? `${Math.round(r.medianLatencyMs)}ms`
                              : `${r.meanDeltaMs >= 0 ? '+' : ''}${Math.round(
                                  r.meanDeltaMs
                                )}ms`}
                          </td>
                          <td className="py-1.5 pr-3">
                            {Math.round(r.npm)} NPM
                          </td>
                          <td className="py-1.5 text-[11px] text-[#9ba1b0]">
                            {r.trainingMode
                              ? 'Training'
                              : cat === 'tempo'
                                ? 'flow'
                                : cat === 'wait'
                                  ? 'note'
                                  : 'rhythm'}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
