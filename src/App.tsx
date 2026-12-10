import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronDown,
  Flame,
  GraduationCap,
  Headphones,
  HelpCircle,
  Keyboard,
  Lock,
  Maximize2,
  Minimize2,
  Unlock,
  Play,
  Radio,
  RotateCcw,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Square,
  Trophy,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Chord, Midi } from 'tonal';
import { CorpusLibraryModal } from './components/CorpusLibraryModal';
import { GuideModal } from './components/GuideModal';
import { PostRunView } from './components/PostRunView';
import { RoadmapModal } from './components/RoadmapModal';
import { SettingsModal } from './components/SettingsModal';
import {
  PlayedOverlayNote,
  SheetDisplay,
  SheetDisplayHandle,
} from './components/SheetDisplay';

const EMPTY_PLAYED_NOTES: PlayedOverlayNote[] = [];

const MetronomeIcon: React.FC<{ className?: string }> = ({
  className = 'h-3.5 w-3.5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M5 20h14L15.5 4h-7L5 20z" />
    <path d="M12 16l4-10" />
    <circle cx="14.5" cy="9.5" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);
import { TelemetryModal } from './components/TelemetryModal';
import {
  computeKeyboardBounds,
  QWERTY_TO_MIDI,
  VirtualKeyboard,
} from './components/VirtualKeyboard';
import {
  analyzeScoreDifficulty,
  DEFAULT_WEIGHT_PARAMS,
} from './core/difficultyEngine';
import { computeAllElos } from './core/eloEngine';
import {
  fifthsForParallelMode,
  keyNameFromFifths,
} from './core/musicxmlParser';
import { selectQuoteForConfig } from './core/quotesSelector';
import { fitSelfCalibratingWeights } from './core/regression';
import {
  CORE_SKILLS,
  computeRunXp,
  evaluateRoadmapProgress,
  RoadmapStage,
} from './core/roadmap';
import {
  generateProceduralTest,
  getScalePitchClassSet,
} from './core/proceduralGenerator';
import { TempoModeEngine } from './core/tempoEngine';
import {
  AppSettings,
  CorpusPiece,
  ParsedScore,
  PianoVoiceId,
  PracticeMode,
  PracticeTelemetryStats,
  QuotesConfig,
  ScaleMode,
  SolvedTempo,
  TempoRunSummary,
  TestModeKind,
  WaitEventLog,
  WeightParams,
  WordsConfig,
  WordsPattern,
  WordsRange,
  StaffMode,
} from './core/types';
import { WaitModeEngine } from './core/waitEngine';
import { BUILT_IN_CORPUS } from './corpus/builtInPieces';
import {
  CORPUS_FOLDERS,
  DIFFICULTY_TIER_META,
  enrichCorpusPiece,
} from './corpus/corpusFolders';
import { ensurePieceFullScoreLoaded } from './corpus/fullScoreLoader';
import {
  AudioContextStateKind,
  PIANO_VOICES,
  audioEngine,
} from './services/audioEngine';
import { MidiDeviceInfo, MidiDiagnosticStatus, midiService } from './services/midiService';
import {
  appendRunSummary,
  appendWaitLogs,
  buildBackupPayload,
  clearTelemetryHistory,
  DEFAULT_APP_SETTINGS,
  DEFAULT_PRACTICE_STATS,
  DEFAULT_QUOTES_CONFIG,
  DEFAULT_WORDS_CONFIG,
  deleteCustomPiece,
  fetchRepoProgress,
  getAllRuns,
  getAllWaitLogs,
  getCustomPieces,
  importBackupData,
  loadPracticeStats,
  loadPreferences,
  pushRepoProgress,
  saveCustomPiece,
  savePracticeStats,
  saveSettings,
  saveTestConfig,
  shouldPreferRepoBackup,
} from './services/storage';

// 12 chromatic root pitches C..B represented by each root's Major key signature fifths
const CHROMATIC_BASE_MAJOR_FIFTHS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5] as const;

function formatBaseNoteLabel(majorFifths: number, mode: ScaleMode): string {
  const actualFifths = fifthsForParallelMode(majorFifths, 'major', mode);
  return keyNameFromFifths(actualFifths, mode).split(' ')[0];
}

/** Stable JSON digest of synced user state, omitting volatile `exportedAt` timestamps. */
function buildRepoSyncDigest(params: {
  practiceStats: PracticeTelemetryStats;
  runs: TempoRunSummary[];
  waitLogs: WaitEventLog[];
  customPieces: CorpusPiece[];
  settings: AppSettings;
  modeKind: TestModeKind;
  wordsConfig: WordsConfig;
  quotesConfig: QuotesConfig;
}): string {
  return JSON.stringify({
    practiceStats: params.practiceStats,
    runs: params.runs,
    waitLogs: params.waitLogs,
    customPieces: params.customPieces,
    preferences: {
      settings: params.settings,
      modeKind: params.modeKind,
      wordsConfig: params.wordsConfig,
      quotesConfig: params.quotesConfig,
    },
  });
}

export function App() {
  // Persisted state
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [modeKind, setModeKind] = useState<TestModeKind>('words');
  const [wordsConfig, setWordsConfig] = useState<WordsConfig>(DEFAULT_WORDS_CONFIG);
  const [quotesConfig, setQuotesConfig] = useState<QuotesConfig>(DEFAULT_QUOTES_CONFIG);
  const [customPieces, setCustomPieces] = useState<CorpusPiece[]>([]);
  const [runs, setRuns] = useState<TempoRunSummary[]>([]);
  const [waitLogs, setWaitLogs] = useState<WaitEventLog[]>([]);
  const [practiceStats, setPracticeStats] = useState<PracticeTelemetryStats>(
    DEFAULT_PRACTICE_STATS
  );

  // Active score & slice state
  const [activeScore, setActiveScore] = useState<ParsedScore>(() =>
    generateProceduralTest(DEFAULT_WORDS_CONFIG).score
  );
  const [sliceMetaLabel, setSliceMetaLabel] = useState<string>('');
  const [quoteRangeNotice, setQuoteRangeNotice] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(0.95);
  const [moreOptionsOpen, setMoreOptionsOpen] = useState<boolean>(false);

  // MIDI state
  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>([]);
  const [midiDiagnostics, setMidiDiagnostics] = useState<MidiDiagnosticStatus>(() =>
    midiService.getDiagnostics()
  );
  const [selectedMidiInputId, setSelectedMidiInputId] = useState<string>('all');
  const [midiError, setMidiError] = useState<string | null>(null);
  const [midiActivityPulse, setMidiActivityPulse] = useState<boolean>(false);
  const [heldMidiNotes, setHeldMidiNotes] = useState<Set<number>>(new Set());

  // Live run state
  const [currentEventIdx, setCurrentEventIdx] = useState<number>(0);
  const [waitMisses, setWaitMisses] = useState<number>(0);
  const [lastWaitLatencyMs, setLastWaitLatencyMs] = useState<number | null>(null);
  const [flashErrorMidis, setFlashErrorMidis] = useState<Set<number>>(new Set());
  const errorFlashTimersRef = useRef<Map<number, number>>(new Map());
  const [recentMissOverlays, setRecentMissOverlays] = useState<
    Array<{
      id: number;
      eventIndex: number;
      midi: number;
      allowTargetPitch?: boolean;
    }>
  >([]);
  const missOverlayTimersRef = useRef<Map<number, number>>(new Map());
  const nextMissOverlayIdRef = useRef<number>(1);
  const [liveTempoFeedback, setLiveTempoFeedback] = useState<{
    text: string;
    tone: 'hit' | 'warn' | 'miss';
  } | null>(null);

  // Tempo Mode runner state
  const [tempoPhase, setTempoPhase] = useState<'idle' | 'countin' | 'playing'>('idle');
  const [countInBeatDisplay, setCountInBeatDisplay] = useState<number | null>(null);
  const [autoStartTrigger, setAutoStartTrigger] = useState<number>(0);
  const [autoStartCountdownSec, setAutoStartCountdownSec] = useState<number | null>(
    null
  );
  const [repoSyncStatus, setRepoSyncStatus] = useState<'synced' | 'local-only' | null>(
    null
  );
  const [tempoStatsLive, setTempoStatsLive] = useState<{
    hits: number;
    misses: number;
    extras: number;
    lastDeltaMs: number | null;
  }>({ hits: 0, misses: 0, extras: 0, lastDeltaMs: null });

  const [completedRun, setCompletedRun] = useState<TempoRunSummary | null>(null);

  // Sample / Preview playback state
  const [isPreviewing, setIsPreviewing] = useState<boolean>(false);
  const [previewMidiNotes, setPreviewMidiNotes] = useState<Set<number>>(new Set());
  const previewVisCleanupRef = useRef<(() => void) | null>(null);
  const [audioState, setAudioState] = useState<AudioContextStateKind>(() =>
    audioEngine.getAudioState()
  );
  const [midiAudioHint, setMidiAudioHint] = useState<boolean>(false);

  // Modals & Practice Mode ('training' | 'tempo' | 'rhythm' | 'wait')
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('wait');
  const [trainingCadenceWarmup, setTrainingCadenceWarmup] = useState<boolean>(false);
  const [freeNoSheet, setFreeNoSheet] = useState<boolean>(false);
  const [lastTempoBpm, setLastTempoBpm] = useState<number>(100);
  const [freeMetronomeOn, setFreeMetronomeOn] = useState<boolean>(false);
  const freeMetronomeTimerRef = useRef<number | null>(null);
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<'factsheet' | 'guide'>('factsheet');
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const zenFullscreenActiveRef = useRef<boolean>(false);
  const [activeRoadmapStageId, setActiveRoadmapStageId] = useState<string | null>(
    null
  );

  // Refs for real-time MIDI / RAF callbacks
  const sheetRef = useRef<SheetDisplayHandle | null>(null);
  const waitEngineRef = useRef<WaitModeEngine | null>(null);
  const tempoEngineRef = useRef<TempoModeEngine | null>(null);
  const tempoRafRef = useRef<number | null>(null);
  const metroIntervalRef = useRef<number | null>(null);
  const tempoRunSeqRef = useRef<number>(0);
  const previewRafRef = useRef<number | null>(null);
  const previewIntervalRef = useRef<number | null>(null);
  const lastFifthsRef = useRef<number | undefined>(undefined);
  const testStartedFlagRef = useRef<boolean>(false);
  const lastActiveTickRef = useRef<number | null>(null);
  const lastRepoDigestRef = useRef<string | null>(null);
  const quoteUpgradeSeqRef = useRef<number>(0);

  const allPieces = useMemo(
    () => [...BUILT_IN_CORPUS, ...customPieces.map(enrichCorpusPiece)],
    [customPieces]
  );

  const piecesByFolder = useMemo(
    () =>
      CORPUS_FOLDERS.map((folder) => ({
        folder,
        pieces: allPieces
          .filter((p) => p.folder === folder.id)
          .sort(
            (a, b) =>
              (a.difficultyScore ?? 50) - (b.difficultyScore ?? 50) ||
              a.title.localeCompare(b.title)
          ),
      })).filter((group) => group.pieces.length > 0),
    [allPieces]
  );

  const activeQuotePiece = useMemo(
    () =>
      modeKind === 'quotes'
        ? allPieces.find((p) => p.title === activeScore.title) ?? null
        : null,
    [modeKind, allPieces, activeScore.title]
  );

  const skillById = useMemo(
    () => new Map(CORE_SKILLS.map((s) => [s.id, s])),
    []
  );

  const activeWeightParams: WeightParams = useMemo(() => {
    if (settings.useCalibratedWeights && settings.calibratedWeights) {
      return settings.calibratedWeights;
    }
    return DEFAULT_WEIGHT_PARAMS;
  }, [settings.useCalibratedWeights, settings.calibratedWeights]);

  const difficultyAnalysis = useMemo(
    () =>
      analyzeScoreDifficulty(
        activeScore,
        activeWeightParams,
        settings.powerMeanP
      ),
    [activeScore, activeWeightParams, settings.powerMeanP]
  );

  // Derived Roadmap state & 3-Elo Progress
  const roadmapEval = useMemo(() => evaluateRoadmapProgress(runs), [runs]);
  const eloBundle = useMemo(() => computeAllElos(runs), [runs]);
  const activeStageProgress = useMemo(() => {
    const id = activeRoadmapStageId ?? roadmapEval.nextStage.id;
    return (
      roadmapEval.stages.find((s) => s.stage.id === id) ?? roadmapEval.stages[0]
    );
  }, [activeRoadmapStageId, roadmapEval]);

  const effectiveTargetBpm = useMemo(() => {
    if (practiceMode === 'training') {
      return activeStageProgress.stage.targetBpm;
    }
    if ((settings.targetBpm ?? 0) <= 0) return 0;
    if (settings.lockOriginalTempo && activeScore.nativeBpm > 0) {
      return settings.manualOverdrive
        ? Math.min(220, Math.max(40, Math.round(activeScore.nativeBpm)))
        : Math.min(180, Math.max(40, Math.round(activeScore.nativeBpm)));
    }
    return settings.targetBpm ?? 0;
  }, [
    practiceMode,
    activeStageProgress.stage.targetBpm,
    settings.targetBpm,
    settings.lockOriginalTempo,
    settings.manualOverdrive,
    activeScore.nativeBpm,
  ]);

  const freeSliderMaxBpm = settings.manualOverdrive ? 220 : 180;

  const solvedTempo = useMemo<SolvedTempo>(() => {
    if (effectiveTargetBpm <= 0) {
      return {
        isWaitMode: true,
        bpm: 0,
        nativeBpm: activeScore.nativeBpm,
        percentOfNative: 0,
        isOverdrive: false,
        wTarget: 0,
        wBeat: difficultyAnalysis.wBeat,
      };
    }
    const clamped = Math.min(
      freeSliderMaxBpm,
      Math.max(40, Math.round(effectiveTargetBpm))
    );
    return {
      isWaitMode: false,
      bpm: clamped,
      nativeBpm: activeScore.nativeBpm,
      percentOfNative: Math.round(
        (clamped / Math.max(1, activeScore.nativeBpm)) * 100
      ),
      isOverdrive: clamped > activeScore.nativeBpm,
      wTarget: 0,
      wBeat: difficultyAnalysis.wBeat,
    };
  }, [
    effectiveTargetBpm,
    freeSliderMaxBpm,
    activeScore.nativeBpm,
    difficultyAnalysis.wBeat,
  ]);

  // Refs mirroring latest state for high-frequency MIDI callbacks
  const practiceModeRef = useRef(practiceMode);
  practiceModeRef.current = practiceMode;
  const trainingCadenceWarmupRef = useRef(trainingCadenceWarmup);
  trainingCadenceWarmupRef.current = trainingCadenceWarmup;
  const freeNoSheetRef = useRef(freeNoSheet);
  freeNoSheetRef.current = freeNoSheet;
  const freeMetronomeOnRef = useRef(freeMetronomeOn);
  freeMetronomeOnRef.current = freeMetronomeOn;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const activeScoreRef = useRef(activeScore);
  activeScoreRef.current = activeScore;
  const difficultyRef = useRef(difficultyAnalysis);
  difficultyRef.current = difficultyAnalysis;
  const solvedTempoRef = useRef(solvedTempo);
  solvedTempoRef.current = solvedTempo;
  const wordsConfigRef = useRef(wordsConfig);
  wordsConfigRef.current = wordsConfig;
  const activeRoadmapStageIdRef = useRef(activeRoadmapStageId);
  activeRoadmapStageIdRef.current = activeRoadmapStageId;
  const modeKindRef = useRef(modeKind);
  modeKindRef.current = modeKind;
  const tempoPhaseRef = useRef(tempoPhase);
  tempoPhaseRef.current = tempoPhase;
  const completedRunRef = useRef(completedRun);
  completedRunRef.current = completedRun;
  const isPreviewingRef = useRef(isPreviewing);
  isPreviewingRef.current = isPreviewing;

  const commitPracticeDelta = useCallback(
    (deltaMs: number, opts?: { incStarted?: boolean; incFinished?: boolean }) => {
      const addMs = Math.max(0, Math.round(deltaMs));
      const incStart = opts?.incStarted ? 1 : 0;
      const incFinish = opts?.incFinished ? 1 : 0;
      if (addMs === 0 && incStart === 0 && incFinish === 0) return;
      setPracticeStats((prev) => {
        const next: PracticeTelemetryStats = {
          totalPracticeMs: prev.totalPracticeMs + addMs,
          testsStarted: prev.testsStarted + incStart,
          testsFinished: prev.testsFinished + incFinish,
        };
        void savePracticeStats(next);
        return next;
      });
    },
    []
  );

  const recordNoteActivity = useCallback(
    (countStart: boolean) => {
      const now = performance.now();
      let deltaMs = 0;
      if (lastActiveTickRef.current !== null) {
        deltaMs = Math.min(10_000, Math.max(0, now - lastActiveTickRef.current));
      }
      lastActiveTickRef.current = now;

      let incStarted = false;
      if (countStart && !testStartedFlagRef.current) {
        testStartedFlagRef.current = true;
        incStarted = true;
      }
      commitPracticeDelta(deltaMs, { incStarted });
    },
    [commitPracticeDelta]
  );

  const clearAllErrorIndicators = useCallback(() => {
    for (const t of errorFlashTimersRef.current.values()) {
      window.clearTimeout(t);
    }
    errorFlashTimersRef.current.clear();
    for (const t of missOverlayTimersRef.current.values()) {
      window.clearTimeout(t);
    }
    missOverlayTimersRef.current.clear();
    setFlashErrorMidis((prev) => (prev.size > 0 ? new Set() : prev));
    setRecentMissOverlays((prev) => (prev.length > 0 ? [] : prev));
  }, []);

  const pushErrorFeedback = useCallback(
    (
      eventIndex: number,
      midi: number,
      overlayDurationMs: number,
      allowTargetPitch = false
    ) => {
      setFlashErrorMidis((prev) => {
        if (prev.has(midi)) return prev;
        const next = new Set(prev);
        next.add(midi);
        return next;
      });
      const prevFlashTimer = errorFlashTimersRef.current.get(midi);
      if (prevFlashTimer !== undefined) {
        window.clearTimeout(prevFlashTimer);
      }
      const flashTimer = window.setTimeout(() => {
        errorFlashTimersRef.current.delete(midi);
        setFlashErrorMidis((prev) => {
          if (!prev.has(midi)) return prev;
          const next = new Set(prev);
          next.delete(midi);
          return next;
        });
      }, 260);
      errorFlashTimersRef.current.set(midi, flashTimer);

      const id = nextMissOverlayIdRef.current++;
      setRecentMissOverlays((prev) => [
        ...prev.slice(-7),
        { id, eventIndex, midi, allowTargetPitch },
      ]);
      const overlayTimer = window.setTimeout(() => {
        missOverlayTimersRef.current.delete(id);
        setRecentMissOverlays((prev) => prev.filter((item) => item.id !== id));
      }, overlayDurationMs);
      missOverlayTimersRef.current.set(id, overlayTimer);
    },
    []
  );

  // Prepare WaitModeEngine for current score
  const initWaitEngineForScore = useCallback(
    (score: ParsedScore, cfg: AppSettings) => {
      const firstMeasure = score.measures[0];
      waitEngineRef.current = new WaitModeEngine({
        events: score.events,
        keyName: firstMeasure?.keyName ?? 'C Major',
        fifths: firstMeasure?.fifths ?? 0,
        chordGraceMs: cfg.chordGraceMs,
        missPenaltyLambdaMs: cfg.missPenaltyLambdaMs,
        latencyCapTMaxMs: cfg.latencyCapTMaxMs,
        cadenceMode: Boolean(score.isCadence),
      });
      waitEngineRef.current.start(performance.now());
    },
    []
  );

  // Stop any running Preview playback cleanly (keeping WaitModeEngine synced at event 0)
  const stopPreview = useCallback(
    (resetVisuals = true) => {
      if (previewRafRef.current !== null) {
        cancelAnimationFrame(previewRafRef.current);
        previewRafRef.current = null;
      }
      if (previewIntervalRef.current !== null) {
        window.clearInterval(previewIntervalRef.current);
        previewIntervalRef.current = null;
      }
      if (previewVisCleanupRef.current) {
        previewVisCleanupRef.current();
        previewVisCleanupRef.current = null;
      }
      audioEngine.stopScheduledPlayback();
      setIsPreviewing(false);
      isPreviewingRef.current = false;
      setPreviewMidiNotes(new Set());
      if (resetVisuals) {
        testStartedFlagRef.current = false;
        lastActiveTickRef.current = null;
        setWaitMisses(0);
        setLastWaitLatencyMs(null);
        clearAllErrorIndicators();
        sheetRef.current?.resetAllColors();
        sheetRef.current?.moveCursorToEvent(0);
        setCurrentEventIdx(0);
        initWaitEngineForScore(activeScoreRef.current, settingsRef.current);
      }
    },
    [clearAllErrorIndicators, initWaitEngineForScore]
  );

  const stopFreeMetronome = useCallback(() => {
    if (freeMetronomeTimerRef.current !== null) {
      window.clearInterval(freeMetronomeTimerRef.current);
      freeMetronomeTimerRef.current = null;
    }
    setFreeMetronomeOn(false);
  }, []);

  const startFreeMetronome = useCallback(
    async (bpmOverride?: number) => {
      stopFreeMetronome();
      await audioEngine.ensureStarted();
      const bpm = Math.max(40, bpmOverride ?? (solvedTempoRef.current.bpm || 100));
      const msPerBeat = 60000 / bpm;
      let beat = 0;
      const fireClick = () => {
        audioEngine.scheduleClickAtPerfMs(performance.now() + 15, beat % 4 === 0);
        beat++;
      };
      fireClick();
      freeMetronomeTimerRef.current = window.setInterval(fireClick, msPerBeat);
      setFreeMetronomeOn(true);
    },
    [stopFreeMetronome]
  );

  // Stop any running Tempo timers cleanly
  const stopTempoLoop = useCallback(() => {
    tempoRunSeqRef.current += 1;
    if (tempoRafRef.current !== null) {
      cancelAnimationFrame(tempoRafRef.current);
      tempoRafRef.current = null;
    }
    if (metroIntervalRef.current !== null) {
      window.clearInterval(metroIntervalRef.current);
      metroIntervalRef.current = null;
    }
    stopFreeMetronome();
    audioEngine.stopScheduledPlayback();
    tempoEngineRef.current = null;
    setTempoPhase('idle');
    setCountInBeatDisplay(null);
  }, [stopFreeMetronome]);

  // Eagerly ensure WaitModeEngine is initialized before async prefs resolve
  useEffect(() => {
    if (!waitEngineRef.current) {
      initWaitEngineForScore(activeScore, settings);
    }
  }, [activeScore, initWaitEngineForScore, settings]);

  // Load initial preferences, corpus, and telemetry from IndexedDB + sync with repo JSON + connect MIDI
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      const [
        prefs,
        custom,
        savedRuns,
        savedWaitLogs,
        savedPracticeStats,
        repoPayload,
      ] = await Promise.all([
        loadPreferences(),
        getCustomPieces(),
        getAllRuns(),
        getAllWaitLogs(),
        loadPracticeStats(),
        fetchRepoProgress(),
      ]);
      if (!mounted) return;

      let activePrefs = prefs;
      let activeCustom = custom;
      let activeRuns = savedRuns;
      let activeWaitLogs = savedWaitLogs;
      let activePracticeStats = savedPracticeStats;

      if (shouldPreferRepoBackup(savedRuns.length, savedPracticeStats, repoPayload)) {
        const repoData = repoPayload!;
        await importBackupData(repoData);
        if (!mounted) return;
        activeRuns = repoData.runs;
        activeWaitLogs = repoData.waitLogs;
        activeCustom = repoData.customPieces;
        activePracticeStats = repoData.practiceStats;
        activePrefs = {
          settings: {
            ...DEFAULT_APP_SETTINGS,
            ...(repoData.preferences?.settings ?? {}),
          },
          modeKind: repoData.preferences?.modeKind ?? prefs.modeKind,
          wordsConfig: {
            ...DEFAULT_WORDS_CONFIG,
            ...(repoData.preferences?.wordsConfig ?? {}),
          },
          quotesConfig: {
            ...DEFAULT_QUOTES_CONFIG,
            ...(repoData.preferences?.quotesConfig ?? {}),
          },
        };
        setRepoSyncStatus('synced');
        lastRepoDigestRef.current = buildRepoSyncDigest({
          practiceStats: activePracticeStats,
          runs: activeRuns,
          waitLogs: activeWaitLogs,
          customPieces: activeCustom,
          settings: activePrefs.settings,
          modeKind: activePrefs.modeKind,
          wordsConfig: activePrefs.wordsConfig,
          quotesConfig: activePrefs.quotesConfig,
        });
      } else if (
        savedRuns.length > (repoPayload?.runs.length ?? -1) ||
        savedPracticeStats.totalPracticeMs >
          (repoPayload?.practiceStats.totalPracticeMs ?? -1)
      ) {
        const initialSettings = { ...DEFAULT_APP_SETTINGS, ...prefs.settings };
        const ok = await pushRepoProgress(
          buildBackupPayload({
            practiceStats: savedPracticeStats,
            runs: savedRuns,
            waitLogs: savedWaitLogs,
            customPieces: custom,
            settings: initialSettings,
            modeKind: prefs.modeKind,
            wordsConfig: prefs.wordsConfig,
            quotesConfig: prefs.quotesConfig,
          })
        );
        if (ok) {
          lastRepoDigestRef.current = buildRepoSyncDigest({
            practiceStats: savedPracticeStats,
            runs: savedRuns,
            waitLogs: savedWaitLogs,
            customPieces: custom,
            settings: initialSettings,
            modeKind: prefs.modeKind,
            wordsConfig: prefs.wordsConfig,
            quotesConfig: prefs.quotesConfig,
          });
        }
        if (mounted) setRepoSyncStatus(ok ? 'synced' : 'local-only');
      } else if (repoPayload) {
        setRepoSyncStatus('synced');
        lastRepoDigestRef.current = buildRepoSyncDigest({
          practiceStats: repoPayload.practiceStats,
          runs: repoPayload.runs,
          waitLogs: repoPayload.waitLogs,
          customPieces: repoPayload.customPieces,
          settings: {
            ...DEFAULT_APP_SETTINGS,
            ...(repoPayload.preferences?.settings ?? {}),
          },
          modeKind: repoPayload.preferences?.modeKind ?? prefs.modeKind,
          wordsConfig: {
            ...DEFAULT_WORDS_CONFIG,
            ...(repoPayload.preferences?.wordsConfig ?? {}),
          },
          quotesConfig: {
            ...DEFAULT_QUOTES_CONFIG,
            ...(repoPayload.preferences?.quotesConfig ?? {}),
          },
        });
      }

      let mergedSettings = { ...DEFAULT_APP_SETTINGS, ...activePrefs.settings };
      setModeKind(activePrefs.modeKind);
      setWordsConfig(activePrefs.wordsConfig);
      setQuotesConfig(activePrefs.quotesConfig);
      setCustomPieces(activeCustom);
      setRuns(activeRuns);
      setWaitLogs(activeWaitLogs);
      setPracticeStats(activePracticeStats);

      // Generate initial test matching saved preferences
      let initialScore: ParsedScore;
      if (activePrefs.modeKind === 'words') {
        const gen = generateProceduralTest(activePrefs.wordsConfig);
        lastFifthsRef.current = gen.fifths;
        initialScore = gen.score;
        setSliceMetaLabel('');
        setQuoteRangeNotice(null);
      } else {
        const pool = [...BUILT_IN_CORPUS, ...activeCustom.map(enrichCorpusPiece)];
        let res = selectQuoteForConfig(
          pool,
          activePrefs.quotesConfig,
          activePrefs.wordsConfig.staff,
          activePrefs.wordsConfig.range ?? 'full',
          lastFifthsRef.current
        );
        if (res.piece.fullScoreUrl) {
          const loaded = await ensurePieceFullScoreLoaded(res.piece);
          if (!mounted) return;
          if (loaded.musicXml !== res.piece.musicXml) {
            res = selectQuoteForConfig(
              [loaded],
              { ...activePrefs.quotesConfig, pieceId: loaded.id },
              activePrefs.wordsConfig.staff,
              activePrefs.wordsConfig.range ?? 'full',
              lastFifthsRef.current
            );
          }
        }
        if (res.targetFifths !== undefined) {
          lastFifthsRef.current = res.targetFifths;
        }
        initialScore = res.score;
        setQuoteRangeNotice(res.rangeNotice);
        setSliceMetaLabel(
          activePrefs.quotesConfig.sliceMeasures > 0 &&
            activePrefs.quotesConfig.sliceMeasures < res.piece.measuresCount
            ? `mm. ${res.startMeasure}–${res.endMeasure}`
            : 'full score'
        );
      }

      if (mergedSettings.lockOriginalTempo && mergedSettings.targetBpm > 0) {
        const maxSlider = mergedSettings.manualOverdrive ? 220 : 180;
        mergedSettings = {
          ...mergedSettings,
          targetBpm: Math.min(maxSlider, Math.max(40, initialScore.nativeBpm)),
        };
      }
      setSettings(mergedSettings);
      if (mergedSettings.targetBpm >= 40) {
        setLastTempoBpm(mergedSettings.targetBpm);
      }
      setPracticeMode(
        activePrefs.wordsConfig.pattern === 'cadence' && mergedSettings.targetBpm > 0
          ? 'rhythm'
          : mergedSettings.targetBpm === 0
            ? 'wait'
            : 'tempo'
      );
      setActiveScore(initialScore);
      initWaitEngineForScore(initialScore, mergedSettings);

      setPrefsLoaded(true);

      // Connect Web MIDI silently on mount
      const res = await midiService.connect();
      if (!mounted) return;
      if (res.ok) {
        setMidiDevices(res.devices);
        setMidiError(null);
      } else if (res.error) {
        setMidiError(res.error);
      }
    };

    void init();

    const unsubDevices = midiService.onDevicesChange((devs) => {
      setMidiDevices(devs);
    });
    const unsubDiag = midiService.onDiagnosticsChange((diag) => {
      setMidiDiagnostics(diag);
    });

    return () => {
      mounted = false;
      unsubDevices();
      unsubDiag();
      stopTempoLoop();
      stopPreview(false);
      for (const t of errorFlashTimersRef.current.values()) {
        window.clearTimeout(t);
      }
      errorFlashTimersRef.current.clear();
      for (const t of missOverlayTimersRef.current.values()) {
        window.clearTimeout(t);
      }
      missOverlayTimersRef.current.clear();
    };
  }, [initWaitEngineForScore, stopPreview, stopTempoLoop]);

  // Silently fit personal difficulty weights on the backend once sufficient Wait logs exist
  useEffect(() => {
    if (!prefsLoaded || waitLogs.length < 25) return;
    const fit = fitSelfCalibratingWeights(waitLogs);
    if (fit) {
      setSettings((prev) => ({
        ...prev,
        calibratedWeights: fit.normalizedWeights,
      }));
    }
  }, [waitLogs, prefsLoaded]);

  // Sync digital piano sound voice with audioEngine
  useEffect(() => {
    audioEngine.setVoice(settings.pianoVoice ?? 'concert-grand');
  }, [settings.pianoVoice]);

  // Persist preferences when changed
  useEffect(() => {
    if (!prefsLoaded) return;
    void saveSettings(settings);
  }, [settings, prefsLoaded]);

  useEffect(() => {
    if (!prefsLoaded) return;
    void saveTestConfig(modeKind, wordsConfig, quotesConfig);
  }, [modeKind, wordsConfig, quotesConfig, prefsLoaded]);

  // Automatically sync progress + settings into progress/monkeychord-progress.json via Vite dev middleware
  useEffect(() => {
    if (!prefsLoaded) return;
    const digest = buildRepoSyncDigest({
      practiceStats,
      runs,
      waitLogs,
      customPieces,
      settings,
      modeKind,
      wordsConfig,
      quotesConfig,
    });
    if (digest === lastRepoDigestRef.current) return;
    const timer = window.setTimeout(async () => {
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
      const ok = await pushRepoProgress(payload);
      if (ok) {
        lastRepoDigestRef.current = digest;
      }
      setRepoSyncStatus(ok ? 'synced' : 'local-only');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    prefsLoaded,
    practiceStats,
    runs,
    waitLogs,
    customPieces,
    settings,
    modeKind,
    wordsConfig,
    quotesConfig,
  ]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    settingsRef.current = { ...settingsRef.current, ...patch };
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Roll a fresh test (Words or Quotes)
  const rollNewTest = useCallback(
    (
      overrideMode?: TestModeKind,
      overrideWords?: WordsConfig,
      overrideQuotes?: QuotesConfig
    ) => {
      stopPreview(false);
      stopTempoLoop();
      audioEngine.stopScheduledPlayback();
      testStartedFlagRef.current = false;
      lastActiveTickRef.current = null;
      setCompletedRun(null);
      setCurrentEventIdx(0);
      setWaitMisses(0);
      setLastWaitLatencyMs(null);
      clearAllErrorIndicators();
      setLiveTempoFeedback(null);
      setTempoStatsLive({ hits: 0, misses: 0, extras: 0, lastDeltaMs: null });

      const targetMode = overrideMode ?? modeKind;
      const wCfg = overrideWords ?? wordsConfig;
      const qCfg = overrideQuotes ?? quotesConfig;

      const seq = ++quoteUpgradeSeqRef.current;
      let nextScore: ParsedScore;
      let pickedQuotePiece: CorpusPiece | null = null;
      let pickedFixedFifths: number | undefined;
      if (targetMode === 'words') {
        const gen = generateProceduralTest(wCfg, {
          avoidFifths: lastFifthsRef.current,
        });
        lastFifthsRef.current = gen.fifths;
        nextScore = gen.score;
        setSliceMetaLabel('');
        setQuoteRangeNotice(null);
      } else {
        const res = selectQuoteForConfig(
          allPieces,
          qCfg,
          wCfg.staff,
          wCfg.range ?? 'full',
          lastFifthsRef.current
        );
        if (res.targetFifths !== undefined) {
          lastFifthsRef.current = res.targetFifths;
        }
        pickedQuotePiece = res.piece;
        pickedFixedFifths = res.targetFifths;
        nextScore = res.score;
        setQuoteRangeNotice(res.rangeNotice);
        setSliceMetaLabel(
          qCfg.sliceMeasures > 0 && qCfg.sliceMeasures < res.piece.measuresCount
            ? `mm. ${res.startMeasure}–${res.endMeasure}`
            : 'full score'
        );
      }

      let nextSettingsForEngine = settingsRef.current;
      if (
        practiceModeRef.current !== 'training' &&
        settingsRef.current.lockOriginalTempo &&
        settingsRef.current.targetBpm > 0 &&
        nextScore.nativeBpm > 0
      ) {
        const maxSlider = settingsRef.current.manualOverdrive ? 220 : 180;
        const lockedBpm = Math.min(maxSlider, Math.max(40, Math.round(nextScore.nativeBpm)));
        if (lockedBpm !== settingsRef.current.targetBpm) {
          nextSettingsForEngine = {
            ...settingsRef.current,
            targetBpm: lockedBpm,
          };
          settingsRef.current = nextSettingsForEngine;
          setLastTempoBpm(lockedBpm);
          setSettings((prev) => ({ ...prev, targetBpm: lockedBpm }));
        }
      }

      setActiveScore(nextScore);
      initWaitEngineForScore(nextScore, nextSettingsForEngine);
      window.setTimeout(() => {
        sheetRef.current?.resetAllColors();
        sheetRef.current?.moveCursorToEvent(0);
      }, 20);

      if (pickedQuotePiece?.fullScoreUrl) {
        const targetPiece = pickedQuotePiece;
        void ensurePieceFullScoreLoaded(targetPiece).then((loadedPiece) => {
          if (quoteUpgradeSeqRef.current !== seq) return;
          if (loadedPiece.musicXml !== targetPiece.musicXml) {
            const fullRes = selectQuoteForConfig(
              [loadedPiece],
              {
                ...qCfg,
                pieceId: loadedPiece.id,
                ...(pickedFixedFifths !== undefined && !qCfg.fixedKeyFifths
                  ? { randomKey: false, fixedKeyFifths: pickedFixedFifths }
                  : {}),
              },
              wCfg.staff,
              wCfg.range ?? 'full'
            );
            let syncedSettings = settingsRef.current;
            if (
              practiceModeRef.current !== 'training' &&
              syncedSettings.lockOriginalTempo &&
              syncedSettings.targetBpm > 0 &&
              fullRes.score.nativeBpm > 0
            ) {
              const maxSlider = syncedSettings.manualOverdrive ? 220 : 180;
              const lockedBpm = Math.min(
                maxSlider,
                Math.max(40, Math.round(fullRes.score.nativeBpm))
              );
              if (lockedBpm !== syncedSettings.targetBpm) {
                syncedSettings = { ...syncedSettings, targetBpm: lockedBpm };
                settingsRef.current = syncedSettings;
                setLastTempoBpm(lockedBpm);
                setSettings((prev) => ({ ...prev, targetBpm: lockedBpm }));
              }
            }
            setActiveScore(fullRes.score);
            setQuoteRangeNotice(fullRes.rangeNotice);
            setSliceMetaLabel(
              qCfg.sliceMeasures > 0 &&
                qCfg.sliceMeasures < loadedPiece.measuresCount
                ? `mm. ${fullRes.startMeasure}–${fullRes.endMeasure}`
                : 'full score'
            );
            initWaitEngineForScore(fullRes.score, syncedSettings);
            window.setTimeout(() => {
              sheetRef.current?.resetAllColors();
              sheetRef.current?.moveCursorToEvent(0);
            }, 20);
          }
          setAutoStartTrigger((n) => n + 1);
        });
      } else {
        setAutoStartTrigger((n) => n + 1);
      }
    },
    [
      allPieces,
      initWaitEngineForScore,
      modeKind,
      quotesConfig,
      stopPreview,
      stopTempoLoop,
      wordsConfig,
    ]
  );

  // Retry exact same snippet
  const retrySameSnippet = useCallback(() => {
    stopPreview(false);
    stopTempoLoop();
    audioEngine.stopScheduledPlayback();
    testStartedFlagRef.current = false;
    lastActiveTickRef.current = null;
    setCompletedRun(null);
    setCurrentEventIdx(0);
    setWaitMisses(0);
    setLastWaitLatencyMs(null);
    clearAllErrorIndicators();
    setLiveTempoFeedback(null);
    setTempoStatsLive({ hits: 0, misses: 0, extras: 0, lastDeltaMs: null });

    initWaitEngineForScore(activeScoreRef.current, settingsRef.current);
    setAutoStartTrigger((n) => n + 1);
    sheetRef.current?.resetAllColors();
    sheetRef.current?.moveCursorToEvent(0);
  }, [clearAllErrorIndicators, initWaitEngineForScore, stopPreview, stopTempoLoop]);

  // Finalize Wait Mode run
  const finishWaitRun = useCallback(async () => {
    const engine = waitEngineRef.current;
    if (!engine) return;
    const logs = engine.getLogs();
    const score = activeScoreRef.current;
    const diff = difficultyRef.current;
    const cfg = settingsRef.current;

    const totalNotes = score.events.reduce((a, e) => a + e.N, 0);
    const totalMisses = logs.reduce((a, l) => a + l.misses, 0);
    const sortedLat = logs.map((l) => l.elapsedMs).sort((a, b) => a - b);
    const medianLatencyMs =
      sortedLat.length > 0 ? sortedLat[Math.floor(sortedLat.length / 2)] : 0;
    const totalTimeSec = Math.max(
      0.5,
      logs.reduce((a, l) => a + l.elapsedMs, 0) / 1000
    );
    const npm = (totalNotes / totalTimeSec) * 60;
    const eps = logs.length / totalTimeSec;
    const pitchAccuracy =
      totalNotes + totalMisses > 0
        ? totalNotes / (totalNotes + totalMisses)
        : 1;

    const summary: Omit<TempoRunSummary, 'id'> = {
      timestamp: Date.now(),
      mode: 'wait',
      sourceKind: modeKindRef.current,
      sourceTitle: score.title,
      keyName: score.measures[0]?.keyName ?? 'C Major',
      pattern: score.isCadence
        ? 'cadence'
        : modeKindRef.current === 'quotes'
          ? 'quote'
          : wordsConfigRef.current.pattern,
      staff: wordsConfigRef.current.staff,
      range: wordsConfigRef.current.range ?? 'full',
      keyPool: wordsConfigRef.current.keyPool,
      hintsUsed:
        practiceModeRef.current === 'training' ? false : cfg.showKeyHints,
      trainingMode: practiceModeRef.current === 'training',
      roadmapStepId:
        practiceModeRef.current === 'training' &&
        !trainingCadenceWarmupRef.current
          ? (activeRoadmapStageIdRef.current ?? undefined)
          : undefined,
      bpm: 0,
      nativeBpm: score.nativeBpm,
      wBeat: diff.wBeat,
      wTargetBefore: 0,
      wTargetAfter: 0,
      scoreRun: pitchAccuracy,
      pitchAccuracy,
      meanDeltaMs: 0,
      jitterMs: 0,
      medianLatencyMs,
      npm,
      eps,
      totalNotes,
      matchedNotes: totalNotes,
      missedNotes: 0,
      extraNotes: totalMisses,
      adaptiveAction: 'wait',
      eventDetails: logs.map((l) => ({
        eventIndex: l.eventIndex,
        beatPos: score.events[l.eventIndex]?.beatPos ?? 0,
        pitches: l.pitches,
        latencyMs: l.elapsedMs,
        misses: l.misses,
      })),
    };

    await appendWaitLogs(logs);
    const runId = await appendRunSummary(summary);
    const fullRun: TempoRunSummary = { ...summary, id: runId };

    testStartedFlagRef.current = false;
    lastActiveTickRef.current = null;
    commitPracticeDelta(0, { incFinished: true });
    setWaitLogs((prev) => [...prev, ...logs]);
    setRuns((prev) => [...prev, fullRun]);
    setCompletedRun(fullRun);
  }, [commitPracticeDelta]);

  // Finalize Tempo Mode run
  const finishTempoRun = useCallback(async () => {
    const engine = tempoEngineRef.current;
    if (!engine) return;

    const res = engine.getResults();
    stopTempoLoop();

    const score = activeScoreRef.current;
    const diff = difficultyRef.current;
    const solved = solvedTempoRef.current;
    const cfg = settingsRef.current;

    // Color any remaining unresolved notes red
    for (const nr of res.noteResults) {
      if (nr.status === 'missed') {
        sheetRef.current?.setNoteColor(nr.eventIndex, nr.midi, 'miss');
      }
    }

    const durationSec = Math.max(
      0.5,
      score.totalBeats * (60 / Math.max(20, solved.bpm))
    );
    const npm = (res.matchedCount / durationSec) * 60;
    const eps = score.events.length / durationSec;

    const byEvent = new Map<
      number,
      { deltas: number[]; scores: number[]; missed: number }
    >();
    for (const nr of res.noteResults) {
      const item = byEvent.get(nr.eventIndex) ?? {
        deltas: [],
        scores: [],
        missed: 0,
      };
      if (nr.status === 'matched' && nr.deltaMs !== null) {
        item.deltas.push(nr.deltaMs);
        item.scores.push(nr.score);
      } else {
        item.missed += 1;
      }
      byEvent.set(nr.eventIndex, item);
    }

    const summary: Omit<TempoRunSummary, 'id'> = {
      timestamp: Date.now(),
      mode: 'tempo',
      sourceKind: modeKindRef.current,
      sourceTitle: score.title,
      keyName: score.measures[0]?.keyName ?? 'C Major',
      pattern: score.isCadence
        ? 'cadence'
        : modeKindRef.current === 'quotes'
          ? 'quote'
          : wordsConfigRef.current.pattern,
      staff: wordsConfigRef.current.staff,
      range: wordsConfigRef.current.range ?? 'full',
      keyPool: wordsConfigRef.current.keyPool,
      hintsUsed:
        practiceModeRef.current === 'training' ? false : cfg.showKeyHints,
      trainingMode: practiceModeRef.current === 'training',
      roadmapStepId:
        practiceModeRef.current === 'training' &&
        !trainingCadenceWarmupRef.current
          ? (activeRoadmapStageIdRef.current ?? undefined)
          : undefined,
      bpm: solved.bpm,
      nativeBpm: score.nativeBpm,
      wBeat: diff.wBeat,
      wTargetBefore: 0,
      wTargetAfter: 0,
      scoreRun: res.scoreRun,
      pitchAccuracy: res.pitchAccuracy,
      rhythmAccuracy: res.rhythmAccuracy,
      holdAccuracy: res.holdAccuracy,
      shortReleasesCount: res.shortReleasesCount,
      dynamicContrastScore: res.dynamicContrastScore,
      meanDeltaMs: res.meanDeltaMs,
      jitterMs: res.jitterMs,
      medianLatencyMs: 0,
      npm,
      eps,
      totalNotes: res.totalNotes,
      matchedNotes: res.matchedCount,
      missedNotes: res.missedCount,
      extraNotes: res.extraCount,
      adaptiveAction: 'manual',
      eventDetails: score.events.map((ev) => {
        const d = byEvent.get(ev.index);
        const meanDeltaMs =
          d && d.deltas.length > 0
            ? d.deltas.reduce((a, b) => a + b, 0) / d.deltas.length
            : null;
        const avgScore =
          d && d.scores.length > 0
            ? d.scores.reduce((a, b) => a + b, 0) / d.scores.length
            : 0;
        return {
          eventIndex: ev.index,
          beatPos: ev.beatPos,
          pitches: ev.pitches,
          meanDeltaMs,
          score: avgScore,
          missedCount: d?.missed ?? 0,
        };
      }),
    };

    const runId = await appendRunSummary(summary);
    const fullRun: TempoRunSummary = { ...summary, id: runId };

    testStartedFlagRef.current = false;
    lastActiveTickRef.current = null;
    commitPracticeDelta(durationSec * 1000, { incFinished: true });
    setRuns((prev) => [...prev, fullRun]);
    setCompletedRun(fullRun);
  }, [commitPracticeDelta, stopTempoLoop]);

  // Start Sample / Preview Playback (plays audio + animates sheet cursor & digital keyboard at current target BPM)
  const startPreview = useCallback(async () => {
    const score = activeScoreRef.current;
    if (score.events.length === 0) return;

    stopTempoLoop();
    stopPreview(false);
    setCompletedRun(null);
    clearAllErrorIndicators();
    sheetRef.current?.resetAllColors();
    sheetRef.current?.moveCursorToEvent(0);
    setCurrentEventIdx(0);

    await audioEngine.ensureStarted();

    const previewBpm = solvedTempoRef.current.isWaitMode
      ? Math.max(40, score.nativeBpm || 100)
      : solvedTempoRef.current.bpm;
    const secPerBeat = 60 / Math.max(20, previewBpm);
    const leadSec = 0.06;
    const baseAudioSec = audioEngine.getAudioTime() + leadSec;
    const endAudioSec = baseAudioSec + score.totalBeats * secPerBeat + 0.35;

    // Precompute next same-pitch onset beat per event in O(total notes) so repeated
    // fast notes (e.g. Rush E) clamp cleanly without overlapping phase/comb artifacts.
    const nextSamePitchBeat: Array<Map<number, number>> = new Array(score.events.length);
    const nextSeenBeat = new Map<number, number>();
    for (let i = score.events.length - 1; i >= 0; i--) {
      const ev = score.events[i];
      const map = new Map<number, number>();
      for (const p of ev.pitches) {
        const nb = nextSeenBeat.get(p);
        if (nb !== undefined) {
          map.set(p, nb);
        }
        nextSeenBeat.set(p, ev.beatPos);
      }
      nextSamePitchBeat[i] = map;
    }

    setIsPreviewing(true);
    isPreviewingRef.current = true;

    const beatClicks: Array<{ beatPos: number; isDownbeat: boolean }> = [];
    for (const m of score.measures) {
      const stepQ = 4 / m.beatType;
      for (let b = 0; b < m.beats; b++) {
        beatClicks.push({ beatPos: m.startBeat + b * stepQ, isDownbeat: b === 0 });
      }
    }

    let nextEvIdx = 0;
    let nextClickIdx = 0;

    const scheduleAhead = () => {
      if (!isPreviewingRef.current) return;
      const audioNow = audioEngine.getAudioTime();
      // Keep ~2.2s lookahead so page transitions / SVG rasterization never starve WebAudio
      // (stopScheduledPlayback cancels & disconnects future sources in 0ms on Stop Sample)
      const isHidden =
        typeof document !== 'undefined' && document.visibilityState === 'hidden';
      const audioHorizonSec = audioNow + (isHidden ? 2.4 : 2.2);

      while (nextEvIdx < score.events.length) {
        const ev = score.events[nextEvIdx];
        const evAudioSec = baseAudioSec + ev.beatPos * secPerBeat;
        if (evAudioSec < audioNow - 0.045) {
          nextEvIdx++;
          continue;
        }
        if (evAudioSec > audioHorizonSec) break;
        const holdFactor = ev.isStaccato ? 0.45 : 0.85;
        const baseDurSec = Math.max(
          0.055,
          (ev.holdBeats ?? ev.durationBeats) * secPerBeat * holdFactor
        );
        const pitchNextMap = nextSamePitchBeat[nextEvIdx];
        let durationByMidi: Map<number, number> | undefined;
        if (pitchNextMap && pitchNextMap.size > 0) {
          durationByMidi = new Map<number, number>();
          for (const p of ev.pitches) {
            const nb = pitchNextMap.get(p);
            if (nb !== undefined) {
              const gapSec = (nb - ev.beatPos) * secPerBeat;
              durationByMidi.set(
                p,
                Math.max(0.032, Math.min(baseDurSec, gapSec - 0.02))
              );
            }
          }
        }
        audioEngine.scheduleNotesAtAudioSec(
          ev.pitches,
          evAudioSec,
          baseDurSec,
          ev.velocity ?? 84,
          durationByMidi
        );
        nextEvIdx++;
      }

      if (settingsRef.current.metronomeEnabled) {
        while (nextClickIdx < beatClicks.length) {
          const click = beatClicks[nextClickIdx];
          const clickAudioSec = baseAudioSec + click.beatPos * secPerBeat;
          if (clickAudioSec < audioNow - 0.03) {
            nextClickIdx++;
            continue;
          }
          if (clickAudioSec > audioHorizonSec) break;
          audioEngine.scheduleClickAtAudioSec(clickAudioSec, click.isDownbeat);
          nextClickIdx++;
        }
      }
    };

    const onVisibilityChange = () => {
      if (!isPreviewingRef.current) return;
      if (document.visibilityState === 'hidden') {
        scheduleAhead();
      } else if (document.visibilityState === 'visible') {
        void audioEngine.ensureStarted().then(() => {
          if (isPreviewingRef.current) scheduleAhead();
        });
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
      previewVisCleanupRef.current = () => {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      };
    }

    scheduleAhead();
    previewIntervalRef.current = window.setInterval(scheduleAhead, 35);

    let lastHighlightedEv = -1;
    let activeEvPtr = 0;
    let lastReactUiSyncPerf = 0;
    let lastKeyVisualPerf = 0;
    const animatePreview = () => {
      if (!isPreviewingRef.current) return;
      try {
        const audioNow = audioEngine.getAudioTime();

        if (audioNow >= endAudioSec) {
          stopPreview(true);
          initWaitEngineForScore(score, settingsRef.current);
          return;
        }

        const elapsedBeats = (audioNow - baseAudioSec) / secPerBeat;
        if (elapsedBeats >= 0) {
          while (
            activeEvPtr + 1 < score.events.length &&
            score.events[activeEvPtr + 1].beatPos <= elapsedBeats + 0.01
          ) {
            activeEvPtr++;
          }

          if (activeEvPtr !== lastHighlightedEv) {
            if (lastHighlightedEv >= 0) {
              sheetRef.current?.setEventColor(lastHighlightedEv, 'default');
            }
            lastHighlightedEv = activeEvPtr;
            sheetRef.current?.moveCursorToEvent(activeEvPtr);
            sheetRef.current?.setEventColor(activeEvPtr, 'partial');
            const perfNow = performance.now();
            if (
              settingsRef.current.showVirtualKeyboard &&
              (perfNow - lastKeyVisualPerf >= 55 ||
                activeEvPtr === score.events.length - 1)
            ) {
              lastKeyVisualPerf = perfNow;
              const nextPitches = score.events[activeEvPtr].pitches;
              setPreviewMidiNotes((prev) => {
                if (prev.size === nextPitches.length) {
                  let identical = true;
                  for (let k = 0; k < nextPitches.length; k++) {
                    if (!prev.has(nextPitches[k])) {
                      identical = false;
                      break;
                    }
                  }
                  if (identical) return prev;
                }
                return new Set(nextPitches);
              });
            }
            if (perfNow - lastReactUiSyncPerf >= 240 || activeEvPtr === score.events.length - 1) {
              lastReactUiSyncPerf = perfNow;
              setCurrentEventIdx(activeEvPtr);
            }
          } else if (settingsRef.current.showVirtualKeyboard) {
            // Release visual key highlight slightly before next onset for crisp articulation
            const curEv = score.events[activeEvPtr];
            if (curEv) {
              const releaseAt =
                curEv.beatPos + Math.min(curEv.durationBeats * 0.85, 1.5);
              if (elapsedBeats > releaseAt) {
                setPreviewMidiNotes((prev) => (prev.size > 0 ? new Set() : prev));
              }
            }
          }
        }
      } catch {
        // Never allow a transient visual/OSMD error to terminate preview RAF while WebAudio plays
      }

      if (isPreviewingRef.current) {
        previewRafRef.current = requestAnimationFrame(animatePreview);
      }
    };

    previewRafRef.current = requestAnimationFrame(animatePreview);
  }, [initWaitEngineForScore, stopPreview, stopTempoLoop]);

  // Start Tempo Mode (1-measure count-in + monotonic performance.now clock + lookahead metronome)
  const startTempoRun = useCallback(async () => {
    const score = activeScoreRef.current;
    if (score.events.length === 0) return;

    setAutoStartTrigger(0);
    setAutoStartCountdownSec(null);
    stopPreview(false);
    stopTempoLoop();
    const runSeq = ++tempoRunSeqRef.current;
    setCompletedRun(null);
    clearAllErrorIndicators();
    sheetRef.current?.resetAllColors();
    sheetRef.current?.moveCursorToEvent(0);
    setCurrentEventIdx(0);
    setLiveTempoFeedback(null);
    setTempoStatsLive({ hits: 0, misses: 0, extras: 0, lastDeltaMs: null });
    if (!testStartedFlagRef.current) {
      testStartedFlagRef.current = true;
      commitPracticeDelta(0, { incStarted: true });
    }

    await audioEngine.ensureStarted();
    if (tempoRunSeqRef.current !== runSeq) return;
    const perfToAudio = audioEngine.createPerfToAudioConverter();

    const bpm = solvedTempoRef.current.bpm;
    const msPerBeat = 60000 / bpm;
    const firstM = score.measures[0];
    // 1-measure count-in matching the time signature (quarter beats per measure, or musical beats)
    const countInBeatLen = firstM ? firstM.beats : 4;
    const beatStepQuarter = firstM ? 4 / firstM.beatType : 1;
    const countInMs = countInBeatLen * beatStepQuarter * msPerBeat;

    const startPerf = performance.now() + 120;
    const t0 = startPerf + countInMs;

    const isTraining = practiceModeRef.current === 'training';
    const engine = new TempoModeEngine({
      events: score.events,
      bpm,
      t0Ms: t0,
      totalBeats: score.totalBeats,
      matchWindowMs: isTraining
        ? Math.max(settingsRef.current.matchWindowMs, 235)
        : settingsRef.current.matchWindowMs,
      deadzoneMs: isTraining ? 75 : 50,
      extraNoteGamma: settingsRef.current.extraNoteGamma,
      calibrationOffsetMs: settingsRef.current.calibrationOffsetMs,
      cadenceMode: Boolean(score.isCadence),
    });
    tempoEngineRef.current = engine;
    setTempoPhase('countin');

    // Lookahead scheduler anchored to a single sample-locked AudioContext clock converter
    const scheduledBeatKeys = new Set<number>();
    const scheduleClicks = () => {
      const now = performance.now();
      const lookaheadEnd = now + 220;

      // Count-in clicks (beats -countInBeatLen .. -1)
      for (let b = 0; b < countInBeatLen; b++) {
        const clickTime = startPerf + b * beatStepQuarter * msPerBeat;
        const key = -1000 + b;
        if (
          clickTime >= now - 15 &&
          clickTime <= lookaheadEnd &&
          !scheduledBeatKeys.has(key)
        ) {
          scheduledBeatKeys.add(key);
          audioEngine.scheduleClickAtPerfMs(clickTime, b === 0, perfToAudio);
        }
      }

      // Main score metronome beats (if enabled)
      if (settingsRef.current.metronomeEnabled) {
        for (const m of score.measures) {
          const stepQ = 4 / m.beatType;
          for (let b = 0; b < m.beats; b++) {
            const beatPos = m.startBeat + b * stepQ;
            const clickTime = t0 + beatPos * msPerBeat;
            const key = Math.round(beatPos * 100);
            if (
              clickTime >= now - 15 &&
              clickTime <= lookaheadEnd &&
              !scheduledBeatKeys.has(key)
            ) {
              scheduledBeatKeys.add(key);
              audioEngine.scheduleClickAtPerfMs(clickTime, b === 0, perfToAudio);
            }
          }
        }
      }
    };

    scheduleClicks();
    metroIntervalRef.current = window.setInterval(scheduleClicks, 20);

    let lastTickCountInBeat: number | null = null;
    let lastTickCursorEv = -1;
    let enteredPlayingPhase = false;

    const tickLoop = () => {
      const eng = tempoEngineRef.current;
      if (!eng) return;
      const now = performance.now();

      try {
        if (now < t0) {
          const elapsedCount = now - startPerf;
          const beatIdx = Math.max(
            1,
            Math.min(
              countInBeatLen,
              Math.floor(elapsedCount / (beatStepQuarter * msPerBeat)) + 1
            )
          );
          if (beatIdx !== lastTickCountInBeat) {
            lastTickCountInBeat = beatIdx;
            setTempoPhase('countin');
            setCountInBeatDisplay(beatIdx);
          }
        } else {
          if (!enteredPlayingPhase) {
            enteredPlayingPhase = true;
            setTempoPhase('playing');
            setCountInBeatDisplay(null);
          }
          const activeEv = eng.getActiveEventIndex(now);
          if (activeEv !== lastTickCursorEv) {
            lastTickCursorEv = activeEv;
            setCurrentEventIdx(activeEv);
            sheetRef.current?.moveCursorToEvent(activeEv);
          }
        }

        const newlyMissed = eng.tick(now);
        if (newlyMissed.length > 0) {
          for (const missed of newlyMissed) {
            sheetRef.current?.setNoteColor(missed.eventIndex, missed.midi, 'miss');
          }
          setTempoStatsLive((prev) => ({
            ...prev,
            misses: prev.misses + newlyMissed.length,
          }));
          setLiveTempoFeedback({ text: 'MISS', tone: 'miss' });
        }
      } catch {
        // Keep scoring & completion loop alive if cursor/paint throws on a boundary bar
      }

      if (eng.isComplete(now)) {
        void finishTempoRun();
        return;
      }

      tempoRafRef.current = requestAnimationFrame(tickLoop);
    };

    tempoRafRef.current = requestAnimationFrame(tickLoop);
  }, [finishTempoRun, stopPreview, stopTempoLoop]);

  // 3-second delayed auto-start before the 4-beat count-in when enabled in BPM mode
  useEffect(() => {
    const anyModalOpen =
      telemetryOpen || libraryOpen || settingsOpen || guideOpen || roadmapOpen;
    const sheetlessActive = practiceMode !== 'training' && freeNoSheet;
    const canAutoStart =
      autoStartTrigger > 0 &&
      Boolean(settings.autoStartTempo) &&
      !solvedTempo.isWaitMode &&
      !sheetlessActive &&
      completedRun === null &&
      tempoPhase === 'idle' &&
      !isPreviewing &&
      !anyModalOpen &&
      activeScore.events.length > 0;

    if (!canAutoStart) {
      setAutoStartCountdownSec(null);
      return;
    }

    let remaining = 3;
    setAutoStartCountdownSec(remaining);
    const interval = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(interval);
        setAutoStartCountdownSec(null);
        setAutoStartTrigger(0);
        void startTempoRun();
      } else {
        setAutoStartCountdownSec(remaining);
      }
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [
    autoStartTrigger,
    settings.autoStartTempo,
    solvedTempo.isWaitMode,
    practiceMode,
    freeNoSheet,
    completedRun,
    tempoPhase,
    isPreviewing,
    telemetryOpen,
    libraryOpen,
    settingsOpen,
    guideOpen,
    roadmapOpen,
    activeScore.events.length,
    startTempoRun,
  ]);

  // Unified Note On / Note Off handler (shared by physical Web MIDI, virtual keyboard, QWERTY)
  const handleNoteInput = useCallback(
    (
      type: 'noteon' | 'noteoff',
      midi: number,
      velocity: number,
      timestampMs: number,
      source: 'midi' | 'virtual' | 'qwerty' = 'midi'
    ) => {
      if (type === 'noteoff') {
        audioEngine.noteOff(midi);
        setHeldMidiNotes((prev) => {
          if (!prev.has(midi)) return prev;
          const next = new Set(prev);
          next.delete(midi);
          return next;
        });
        waitEngineRef.current?.handleNoteOff(midi);
        const rel = tempoEngineRef.current?.handleNoteOff(midi, timestampMs);
        if (rel?.isShort) {
          setLiveTempoFeedback({
            text: `SHORT (${Math.round((rel.heldMs / Math.max(1, rel.expectedHoldMs)) * 100)}%)`,
            tone: 'warn',
          });
        }
        return;
      }

      // Note On
      setMidiActivityPulse(true);
      window.setTimeout(() => setMidiActivityPulse(false), 90);

      setHeldMidiNotes((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });

      const cfg = settingsRef.current;

      // Hardware restart MIDI note shortcut
      if (cfg.restartMidiNote !== null && midi === cfg.restartMidiNote) {
        rollNewTest();
        return;
      }

      if (source === 'midi' && audioEngine.getAudioState() !== 'running') {
        setMidiAudioHint(true);
      }
      audioEngine.noteOn(midi, velocity, cfg.synthEnabled);

      // In sheetless Free Piano mode, track active play time & return before sheet scoring
      if (freeNoSheetRef.current && practiceModeRef.current !== 'training') {
        recordNoteActivity(false);
        return;
      }

      // Ignore scoring while post-run summary or modals are open
      if (completedRunRef.current) return;

      // Pressing a key during preview stops the preview cleanly
      if (isPreviewingRef.current) {
        stopPreview(true);
        return;
      }

      if (solvedTempoRef.current.isWaitMode) {
        let waitEngine = waitEngineRef.current;
        if (!waitEngine) {
          initWaitEngineForScore(activeScoreRef.current, cfg);
          waitEngine = waitEngineRef.current;
        }
        if (!waitEngine || waitEngine.isFinished()) return;

        recordNoteActivity(true);
        const out = waitEngine.handleNoteOn(midi, timestampMs);
        if (out.isMiss) {
          setWaitMisses((m) => m + 1);
          pushErrorFeedback(out.completedEventIndex, midi, 2200, false);
          // Flash only un-struck target pitches red so already-struck chord notes stay green
          const struckOnMiss = waitEngine.getStruckForCurrent();
          const missTargetEv = activeScoreRef.current.events[out.completedEventIndex];
          if (missTargetEv) {
            for (const p of missTargetEv.pitches) {
              sheetRef.current?.setNoteColor(
                out.completedEventIndex,
                p,
                struckOnMiss.has(p) ? 'hit' : 'miss'
              );
            }
          } else {
            sheetRef.current?.setEventColor(out.completedEventIndex, 'miss');
          }
          window.setTimeout(() => {
            const curWait = waitEngineRef.current;
            if (curWait && curWait.getCurrentIndex() === out.completedEventIndex) {
              const struck = curWait.getStruckForCurrent();
              const ev = activeScoreRef.current.events[out.completedEventIndex];
              if (ev) {
                for (const p of ev.pitches) {
                  sheetRef.current?.setNoteColor(
                    out.completedEventIndex,
                    p,
                    struck.has(p) ? 'hit' : 'default'
                  );
                }
              }
            }
          }, 220);
        } else if (out.advanced) {
          setRecentMissOverlays([]);
          sheetRef.current?.setEventColor(out.completedEventIndex, 'hit');
          if (out.logEntry) {
            setLastWaitLatencyMs(out.logEntry.elapsedMs);
          }
          if (out.finishedRun) {
            void finishWaitRun();
          } else {
            const nextIdx = waitEngine.getCurrentIndex();
            setCurrentEventIdx(nextIdx);
            sheetRef.current?.moveCursorToEvent(nextIdx);
          }
        } else {
          // Partial chord hit: re-sync all pitches in current event cleanly
          const struck = waitEngine.getStruckForCurrent();
          const ev = activeScoreRef.current.events[out.completedEventIndex];
          if (ev) {
            for (const p of ev.pitches) {
              sheetRef.current?.setNoteColor(
                out.completedEventIndex,
                p,
                struck.has(p) ? 'hit' : 'default'
              );
            }
          } else {
            sheetRef.current?.setNoteColor(out.completedEventIndex, midi, 'hit');
          }
        }
        return;
      }

      // Tempo Mode active scoring (ignore stray taps early in count-in before event 0 window)
      const tempoEngine = tempoEngineRef.current;
      if (!tempoEngine || tempoPhaseRef.current === 'idle') return;
      if (
        tempoPhaseRef.current === 'countin' &&
        timestampMs < tempoEngine.getT0Ms() - tempoEngine.getMatchWindowMs() - 25
      ) {
        return;
      }

      const fb = tempoEngine.handleNoteOn(
        midi,
        timestampMs,
        source === 'midi' ? velocity : 0
      );
      if (fb.kind === 'hit' && fb.eventIndex !== undefined) {
        const hitEvIdx = fb.eventIndex;
        setRecentMissOverlays((prev) =>
          prev.some((item) => item.eventIndex === hitEvIdx)
            ? prev.filter((item) => item.eventIndex !== hitEvIdx)
            : prev
        );
        sheetRef.current?.setNoteColor(hitEvIdx, fb.targetMidi ?? midi, 'hit');
        const dt = fb.deltaMs ?? 0;
        const absDt = Math.abs(dt);
        const hitDeadzone = practiceModeRef.current === 'training' ? 55 : 35;
        setTempoStatsLive((prev) => ({
          ...prev,
          hits: prev.hits + 1,
          lastDeltaMs: dt,
        }));
        setLiveTempoFeedback({
          text: `${dt >= 0 ? '+' : ''}${dt}ms`,
          tone: absDt <= hitDeadzone ? 'hit' : 'warn',
        });
      } else {
        const anchor = tempoEngine.getErrorAnchorEventIndex(midi, timestampMs);
        pushErrorFeedback(anchor.eventIndex, midi, 950, true);
        setTempoStatsLive((prev) => ({
          ...prev,
          extras: prev.extras + 1,
        }));
        const noteLabel = Midi.midiToNoteName(midi, { sharps: true }) || String(midi);
        const signedDelta = `${anchor.deltaMs >= 0 ? '+' : ''}${anchor.deltaMs}ms`;
        setLiveTempoFeedback(
          anchor.isTargetPitch
            ? {
                text: `TIMING ${noteLabel} (#${anchor.eventIndex + 1} ${signedDelta})`,
                tone: 'warn',
              }
            : {
                text: `EXTRA ${noteLabel} (#${anchor.eventIndex + 1} ${signedDelta})`,
                tone: 'miss',
              }
        );
      }
    },
    [
      finishTempoRun,
      finishWaitRun,
      initWaitEngineForScore,
      pushErrorFeedback,
      rollNewTest,
      stopPreview,
    ]
  );

  const handleNoteInputRef = useRef(handleNoteInput);
  handleNoteInputRef.current = handleNoteInput;

  // Track Web Audio unlock state so MIDI presses before first page click show a 1-click unlock prompt
  useEffect(() => {
    return audioEngine.onStateChange((st) => {
      setAudioState(st);
      if (st === 'running') {
        setMidiAudioHint(false);
      }
    });
  }, []);

  // Subscribe to physical Web MIDI input messages
  useEffect(() => {
    const unsub = midiService.onMessage((ev) => {
      if (settingsOpen) return; // Settings modal handles MIDI Learn exclusively while open
      if (ev.type === 'cc') {
        if (ev.note === 64) {
          tempoEngineRef.current?.handleSustainPedal(
            ev.velocity >= 64,
            ev.timestampMs
          );
        }
        if (
          settingsRef.current.restartMidiCC !== null &&
          ev.note === settingsRef.current.restartMidiCC &&
          ev.velocity > 0
        ) {
          rollNewTest();
        }
        return;
      }
      handleNoteInputRef.current(ev.type, ev.note, ev.velocity, ev.timestampMs);
    });
    return unsub;
  }, [rollNewTest, settingsOpen]);

  // Global keyboard shortcuts + QWERTY fallback piano
  useEffect(() => {
    const pressedQwerty = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen || telemetryOpen || libraryOpen || guideOpen || roadmapOpen) {
        if (e.key === 'Escape') {
          setSettingsOpen(false);
          setTelemetryOpen(false);
          setLibraryOpen(false);
          setGuideOpen(false);
          setRoadmapOpen(false);
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === 'Tab') {
        e.preventDefault();
        if (!e.repeat) {
          rollNewTest();
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (!e.repeat) {
          rollNewTest();
        }
        return;
      }

      if (e.key === 'Enter') {
        if (completedRunRef.current) {
          e.preventDefault();
          rollNewTest();
        }
        return;
      }

      if (
        (e.key === 'r' || e.key === 'R') &&
        completedRunRef.current &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault();
        retrySameSnippet();
        return;
      }

      if (e.key === ' ' && !solvedTempoRef.current.isWaitMode) {
        e.preventDefault();
        if (freeNoSheetRef.current && practiceModeRef.current !== 'training') {
          if (freeMetronomeOnRef.current) stopFreeMetronome();
          else void startFreeMetronome();
          return;
        }
        if (tempoPhaseRef.current === 'idle' && !completedRunRef.current) {
          void startTempoRun();
        } else if (tempoPhaseRef.current !== 'idle') {
          setAutoStartTrigger(0);
          setAutoStartCountdownSec(null);
          stopTempoLoop();
          sheetRef.current?.resetAllColors();
          sheetRef.current?.moveCursorToEvent(0);
          setCurrentEventIdx(0);
        }
        return;
      }

      // QWERTY piano fallback (disabled unless enabled in Settings)
      if (
        settingsRef.current.qwertyEnabled &&
        !e.repeat &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const midi = QWERTY_TO_MIDI[e.key.toLowerCase()];
        if (midi !== undefined && !pressedQwerty.has(e.key.toLowerCase())) {
          pressedQwerty.add(e.key.toLowerCase());
          handleNoteInputRef.current('noteon', midi, 95, performance.now(), 'qwerty');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const midi = QWERTY_TO_MIDI[key];
      if (midi !== undefined && pressedQwerty.has(key)) {
        pressedQwerty.delete(key);
        handleNoteInputRef.current('noteoff', midi, 0, performance.now(), 'qwerty');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    guideOpen,
    libraryOpen,
    retrySameSnippet,
    roadmapOpen,
    rollNewTest,
    settingsOpen,
    startTempoRun,
    stopTempoLoop,
    telemetryOpen,
  ]);

  // Derived HUD info & keyboard range
  const currentMeasureMeta = activeScore.measures[0];
  const currentTargetEvent = activeScore.events[currentEventIdx];
  const targetMidiSet = useMemo(
    () => new Set(currentTargetEvent?.pitches ?? []),
    [currentTargetEvent]
  );
  const playedSheetNotes = useMemo<PlayedOverlayNote[]>(() => {
    if (recentMissOverlays.length === 0) return EMPTY_PLAYED_NOTES;
    if (solvedTempo.isWaitMode) {
      const items = recentMissOverlays
        .filter(
          (item) =>
            item.eventIndex === currentEventIdx &&
            (item.allowTargetPitch || !targetMidiSet.has(item.midi))
        )
        .map((item) => ({
          midi: item.midi,
          status: 'miss' as const,
          eventIndex: item.eventIndex,
        }));
      return items.length > 0 ? items : EMPTY_PLAYED_NOTES;
    }
    return recentMissOverlays.map((item) => ({
      midi: item.midi,
      status: 'miss' as const,
      eventIndex: item.eventIndex,
    }));
  }, [currentEventIdx, recentMissOverlays, solvedTempo.isWaitMode, targetMidiSet]);
  const activeRange: WordsRange = wordsConfig.range ?? 'full';
  const noSheetActive = practiceMode !== 'training' && freeNoSheet;
  const keyboardBounds = useMemo(
    () =>
      computeKeyboardBounds(
        activeRange,
        wordsConfig.staff,
        noSheetActive ? { ...activeScore, events: [] } : activeScore
      ),
    [activeRange, wordsConfig.staff, noSheetActive, activeScore]
  );

  const freeScalePitchClasses = useMemo(() => {
    if (!noSheetActive || !settings.showKeyHints) return undefined;
    return getScalePitchClassSet(wordsConfig.lockedKeyFifths, wordsConfig.lockedMode);
  }, [
    noSheetActive,
    settings.showKeyHints,
    wordsConfig.lockedKeyFifths,
    wordsConfig.lockedMode,
  ]);

  const heldNoteNames = useMemo(
    () =>
      Array.from(heldMidiNotes)
        .sort((a, b) => a - b)
        .map((m) => Midi.midiToNoteName(m, { sharps: true }) ?? String(m)),
    [heldMidiNotes]
  );

  const detectedChord = useMemo(() => {
    if (heldNoteNames.length < 2) return null;
    const pcs = heldNoteNames.map((n) => n.replace(/\d+$/, ''));
    return Chord.detect(pcs)[0] ?? null;
  }, [heldNoteNames]);

  // Direct BPM slider: switches smoothly into Tempo (or Rhythm) when adjusting pace
  const handleSliderChange = (rawVal: number) => {
    if (practiceMode === 'training') return;
    stopPreview(true);
    const wasFreeMetro = freeMetronomeOnRef.current;
    stopTempoLoop();
    const native = activeScore.nativeBpm;
    let snapped = Math.min(freeSliderMaxBpm, Math.max(40, Math.round(rawVal)));
    if (native >= 40 && native <= freeSliderMaxBpm && Math.abs(snapped - native) <= 2) {
      snapped = native;
    }
    setLastTempoBpm(snapped);
    if (practiceMode === 'wait') {
      setPracticeMode(wordsConfig.pattern === 'cadence' ? 'rhythm' : 'tempo');
    }
    updateSettings({ targetBpm: snapped, lockOriginalTempo: false });
    if (wasFreeMetro && freeNoSheetRef.current) {
      void startFreeMetronome(snapped);
    }
  };

  const toggleOriginalTempoLock = () => {
    if (practiceMode === 'training' || practiceMode === 'rhythm') return;
    const isCurrentlyLocked =
      !solvedTempo.isWaitMode && Boolean(settings.lockOriginalTempo);
    if (isCurrentlyLocked) {
      updateSettings({ lockOriginalTempo: false });
      return;
    }
    stopPreview(true);
    const wasFreeMetro = freeMetronomeOnRef.current;
    stopTempoLoop();
    const nextBpm = Math.min(
      freeSliderMaxBpm,
      Math.max(40, activeScore.nativeBpm)
    );
    setLastTempoBpm(nextBpm);
    if (practiceMode === 'wait') {
      setPracticeMode('tempo');
    }
    updateSettings({ targetBpm: nextBpm, lockOriginalTempo: true });
    if (wasFreeMetro && freeNoSheetRef.current) {
      void startFreeMetronome(nextBpm);
    }
  };

  const renderMetronomeToggle = () => (
    <button
      type="button"
      onClick={() =>
        updateSettings({
          metronomeEnabled: !settings.metronomeEnabled,
        })
      }
      aria-pressed={settings.metronomeEnabled}
      title="Toggle audible metronome click ON/OFF during count-in and playing"
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
        settings.metronomeEnabled
          ? 'border-[#e2b714]/50 bg-[#e2b714]/15 text-[#e2b714] font-semibold'
          : 'border-[#2c313d] bg-[#181a20] text-[#7b8090] hover:text-[#d1d5db]'
      }`}
    >
      <MetronomeIcon className="h-3.5 w-3.5" />
      <span>Metronome: {settings.metronomeEnabled ? 'ON' : 'OFF'}</span>
    </button>
  );

  const getFullscreenElement = (): Element | null => {
    if (typeof document === 'undefined') return null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
    };
    return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
  };

  const enterZenMode = useCallback(() => {
    setZenMode(true);
    if (typeof document === 'undefined') return;
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (getFullscreenElement()) {
      zenFullscreenActiveRef.current = true;
      return;
    }
    try {
      const req =
        typeof root.requestFullscreen === 'function'
          ? root.requestFullscreen()
          : typeof root.webkitRequestFullscreen === 'function'
            ? root.webkitRequestFullscreen()
            : undefined;
      if (req && typeof (req as Promise<void>).then === 'function') {
        void (req as Promise<void>)
          .then(() => {
            if (getFullscreenElement()) {
              zenFullscreenActiveRef.current = true;
            }
          })
          .catch(() => {
            // Stay in Zen Mode gracefully when fullscreen is blocked/unavailable
          });
      } else if (getFullscreenElement()) {
        zenFullscreenActiveRef.current = true;
      }
    } catch {
      // Ignore fullscreen request errors
    }
  }, []);

  const exitZenMode = useCallback(() => {
    zenFullscreenActiveRef.current = false;
    setZenMode(false);
    if (typeof document === 'undefined') return;
    if (!getFullscreenElement()) return;
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    try {
      const exit =
        typeof doc.exitFullscreen === 'function'
          ? doc.exitFullscreen()
          : typeof doc.webkitExitFullscreen === 'function'
            ? doc.webkitExitFullscreen()
            : undefined;
      if (exit && typeof (exit as Promise<void>).catch === 'function') {
        void (exit as Promise<void>).catch(() => {});
      }
    } catch {
      // Ignore fullscreen exit errors
    }
  }, []);

  // Sync exiting browser fullscreen (e.g. Esc key / browser chrome) with Zen Mode state
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFullscreenChange = () => {
      if (getFullscreenElement()) {
        zenFullscreenActiveRef.current = true;
        return;
      }
      if (zenFullscreenActiveRef.current) {
        zenFullscreenActiveRef.current = false;
        setZenMode(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, []);

  const renderExitZenButton = () =>
    zenMode ? (
      <button
        type="button"
        onClick={exitZenMode}
        title="Exit Zen Mode & fullscreen"
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2b714]/50 bg-[#e2b714]/15 px-3 py-1.5 font-sans text-xs font-semibold text-[#e2e4e9] hover:bg-[#e2b714]/25 hover:text-[#e2b714] transition-colors"
      >
        <Minimize2 className="h-3.5 w-3.5 text-[#e2b714]" />
        <span>Exit Zen</span>
      </button>
    ) : null;

  const renderVoiceSelect = () => (
    <select
      aria-label="Digital piano voice"
      value={settings.pianoVoice ?? 'concert-grand'}
      onChange={(e) =>
        updateSettings({ pianoVoice: e.target.value as PianoVoiceId })
      }
      title="Select digital piano sound / tone"
      className="rounded-lg border border-[#323745] bg-[#181a20] px-2 py-1 text-[11px] text-[#d1d5db] hover:border-[#e2b714]/50"
    >
      {PIANO_VOICES.map((v) => (
        <option key={v.id} value={v.id}>
          {v.shortLabel}
        </option>
      ))}
    </select>
  );

  const applyWordsChange = (patch: Partial<WordsConfig>) => {
    const next = { ...wordsConfig, ...patch };
    const nextPractice: PracticeMode =
      next.pattern === 'cadence'
        ? 'rhythm'
        : practiceModeRef.current === 'wait'
          ? 'wait'
          : 'tempo';
    practiceModeRef.current = nextPractice;
    setPracticeMode(nextPractice);
    setTrainingCadenceWarmup(false);
    trainingCadenceWarmupRef.current = false;
    wordsConfigRef.current = next;
    setWordsConfig(next);
    if (!freeNoSheet) {
      modeKindRef.current = 'words';
      setModeKind('words');
    }
    activeRoadmapStageIdRef.current = null;
    setActiveRoadmapStageId(null);
    if (nextPractice !== 'wait' && settingsRef.current.targetBpm === 0) {
      const nextBpm = Math.min(freeSliderMaxBpm, Math.max(40, lastTempoBpm || 60));
      updateSettings({ targetBpm: nextBpm });
    }
    if (!freeNoSheet) {
      rollNewTest('words', next, quotesConfig);
    }
  };

  const applySharedStaffOrRange = (patch: Partial<WordsConfig>) => {
    const next = { ...wordsConfig, ...patch };
    if (practiceModeRef.current === 'training') {
      const nextMode: PracticeMode =
        settingsRef.current.targetBpm === 0 ? 'wait' : 'tempo';
      practiceModeRef.current = nextMode;
      setPracticeMode(nextMode);
    }
    setTrainingCadenceWarmup(false);
    trainingCadenceWarmupRef.current = false;
    wordsConfigRef.current = next;
    setWordsConfig(next);
    activeRoadmapStageIdRef.current = null;
    setActiveRoadmapStageId(null);
    if (!freeNoSheet) {
      rollNewTest(modeKind, next, quotesConfig);
    }
  };

  const applyRoadmapStage = (stage: RoadmapStage) => {
    const progress = roadmapEval.stages.find((s) => s.stage.id === stage.id);
    if (progress && !progress.unlocked) return;
    stopPreview(true);
    stopTempoLoop();
    setFreeNoSheet(false);
    practiceModeRef.current = 'training';
    setPracticeMode('training');
    setTrainingCadenceWarmup(false);
    trainingCadenceWarmupRef.current = false;
    activeRoadmapStageIdRef.current = stage.id;
    setActiveRoadmapStageId(stage.id);
    wordsConfigRef.current = stage.wordsConfig;
    setWordsConfig(stage.wordsConfig);
    setQuotesConfig(stage.quotesConfig);
    modeKindRef.current = stage.modeKind;
    setModeKind(stage.modeKind);
    updateSettings({
      targetBpm: stage.targetBpm,
      showKeyHints: false,
      synthEnabled: true,
      showVirtualKeyboard: true,
    });
    rollNewTest(stage.modeKind, stage.wordsConfig, stage.quotesConfig);
  };

  const toggleTrainingCadenceWarmup = (enable: boolean) => {
    const stage = activeStageProgress.stage;
    if (stage.targetBpm <= 0) return;
    stopPreview(true);
    stopTempoLoop();
    setTrainingCadenceWarmup(enable);
    trainingCadenceWarmupRef.current = enable;
    if (enable) {
      const cadenceCfg: WordsConfig = {
        ...stage.wordsConfig,
        pattern: 'cadence',
        measures: 8,
      };
      wordsConfigRef.current = cadenceCfg;
      setWordsConfig(cadenceCfg);
      modeKindRef.current = 'words';
      setModeKind('words');
      rollNewTest('words', cadenceCfg, stage.quotesConfig);
    } else {
      wordsConfigRef.current = stage.wordsConfig;
      setWordsConfig(stage.wordsConfig);
      setQuotesConfig(stage.quotesConfig);
      modeKindRef.current = stage.modeKind;
      setModeKind(stage.modeKind);
      rollNewTest(stage.modeKind, stage.wordsConfig, stage.quotesConfig);
    }
  };

  const enterTrainingMode = () => {
    applyRoadmapStage(activeStageProgress.stage);
  };

  const enterTempoMode = () => {
    stopPreview(false);
    stopTempoLoop();
    clearAllErrorIndicators();
    setCompletedRun(null);
    testStartedFlagRef.current = false;
    lastActiveTickRef.current = null;
    practiceModeRef.current = 'tempo';
    setPracticeMode('tempo');
    setTrainingCadenceWarmup(false);
    trainingCadenceWarmupRef.current = false;
    activeRoadmapStageIdRef.current = null;
    setActiveRoadmapStageId(null);

    const nextBpm =
      settingsRef.current.targetBpm >= 40
        ? settingsRef.current.targetBpm
        : Math.min(
            freeSliderMaxBpm,
            Math.max(
              40,
              settingsRef.current.lockOriginalTempo && activeScoreRef.current.nativeBpm > 0
                ? Math.round(activeScoreRef.current.nativeBpm)
                : lastTempoBpm || 60
            )
          );
    setLastTempoBpm(nextBpm);
    updateSettings({ targetBpm: nextBpm });

    if (wordsConfigRef.current.pattern === 'cadence') {
      const nextWords: WordsConfig = { ...wordsConfigRef.current, pattern: 'notes' };
      wordsConfigRef.current = nextWords;
      setWordsConfig(nextWords);
      if (!freeNoSheetRef.current) {
        modeKindRef.current = 'words';
        setModeKind('words');
        rollNewTest('words', nextWords, quotesConfig);
      }
    }
  };

  const enterRhythmMode = () => {
    stopPreview(false);
    stopTempoLoop();
    clearAllErrorIndicators();
    setCompletedRun(null);
    setFreeNoSheet(false);
    testStartedFlagRef.current = false;
    lastActiveTickRef.current = null;
    practiceModeRef.current = 'rhythm';
    setPracticeMode('rhythm');
    setTrainingCadenceWarmup(false);
    trainingCadenceWarmupRef.current = false;
    activeRoadmapStageIdRef.current = null;
    setActiveRoadmapStageId(null);

    const nextBpm =
      settingsRef.current.targetBpm >= 40
        ? settingsRef.current.targetBpm
        : Math.min(freeSliderMaxBpm, Math.max(40, lastTempoBpm || 60));
    setLastTempoBpm(nextBpm);
    updateSettings({ targetBpm: nextBpm, lockOriginalTempo: false });

    const rhythmWords: WordsConfig = {
      ...wordsConfigRef.current,
      pattern: 'cadence',
    };
    wordsConfigRef.current = rhythmWords;
    setWordsConfig(rhythmWords);
    modeKindRef.current = 'words';
    setModeKind('words');
    rollNewTest('words', rhythmWords, quotesConfig);
  };

  const enterWaitMode = () => {
    stopPreview(false);
    stopTempoLoop();
    setCompletedRun(null);
    setFreeNoSheet(false);
    testStartedFlagRef.current = false;
    lastActiveTickRef.current = null;
    if (settingsRef.current.targetBpm >= 40) {
      setLastTempoBpm(settingsRef.current.targetBpm);
    }
    practiceModeRef.current = 'wait';
    setPracticeMode('wait');
    setTrainingCadenceWarmup(false);
    trainingCadenceWarmupRef.current = false;
    activeRoadmapStageIdRef.current = null;
    setActiveRoadmapStageId(null);
    const nextSettings = { ...settingsRef.current, targetBpm: 0 };
    updateSettings({ targetBpm: 0 });
    setWaitMisses(0);
    setLastWaitLatencyMs(null);
    clearAllErrorIndicators();

    if (wordsConfigRef.current.pattern === 'cadence') {
      const nextWords: WordsConfig = { ...wordsConfigRef.current, pattern: 'notes' };
      wordsConfigRef.current = nextWords;
      setWordsConfig(nextWords);
      modeKindRef.current = 'words';
      setModeKind('words');
      rollNewTest('words', nextWords, quotesConfig);
    } else {
      setCurrentEventIdx(0);
      sheetRef.current?.resetAllColors();
      sheetRef.current?.moveCursorToEvent(0);
      initWaitEngineForScore(activeScoreRef.current, nextSettings);
    }
  };

  const applyBeginnerPreset = () => {
    applyRoadmapStage(roadmapEval.stages[0].stage);
  };

  const applyQuotesChange = (patch: Partial<QuotesConfig>) => {
    const next = { ...quotesConfig, ...patch };
    setFreeNoSheet(false);
    if (practiceModeRef.current === 'training' || practiceModeRef.current === 'rhythm') {
      const nextMode: PracticeMode =
        settingsRef.current.targetBpm === 0 ? 'wait' : 'tempo';
      practiceModeRef.current = nextMode;
      setPracticeMode(nextMode);
    }
    setQuotesConfig(next);
    modeKindRef.current = 'quotes';
    setModeKind('quotes');
    activeRoadmapStageIdRef.current = null;
    setActiveRoadmapStageId(null);
    rollNewTest('quotes', wordsConfig, next);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#1b1d23] text-[#d1d0c5]">
      {!zenMode && (
        <>
          {/* Minimalist Header */}
          <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-5 pb-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e2b714]/15 border border-[#e2b714]/35 text-[#e2b714] font-mono font-bold text-lg">
            ♪
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#e2e4e9] leading-none">
              monkey<span className="text-[#e2b714]">chord</span>
            </h1>
            <p className="text-[11px] text-[#7b8090] mt-0.5">
              adaptive midi sight-reading grind
            </p>
          </div>
        </div>

        {/* Right Controls: MIDI status + Navigation */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const res = await midiService.connect();
              if (res.ok) {
                setMidiDevices(res.devices);
                setMidiError(null);
                if (res.devices.length === 0) {
                  setSettingsOpen(true);
                }
              } else if (res.error) {
                setMidiError(res.error);
                setSettingsOpen(true);
              }
            }}
            title={midiError ?? 'Click to connect / inspect Web MIDI devices'}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
              midiDevices.length > 0
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                : midiError || midiDiagnostics.permissionState === 'denied'
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:border-amber-400'
                  : 'border-[#323745] bg-[#23262e] text-[#9ba1b0] hover:border-[#e2b714]/50'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full transition-transform ${
                midiActivityPulse
                  ? 'scale-150 bg-[#e2b714]'
                  : midiDevices.length > 0
                    ? 'bg-emerald-400'
                    : midiError || midiDiagnostics.permissionState === 'denied'
                      ? 'bg-amber-400'
                      : 'bg-[#646669]'
              }`}
            />
            <Radio className="h-3.5 w-3.5" />
            <span>
              {midiDevices.length > 0
                ? midiDevices.length === 1
                  ? midiDevices[0].name
                  : `${midiDevices.length} MIDI Devices`
                : midiError || midiDiagnostics.permissionState === 'denied'
                  ? 'MIDI Blocked — Click to Fix'
                  : midiService.isSupported()
                    ? 'No MIDI Found (Click to Scan)'
                    : settings.qwertyEnabled
                      ? 'Virtual / QWERTY Mode'
                      : 'Virtual Keyboard Mode'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setRoadmapOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2b714]/40 bg-[#e2b714]/10 px-3 py-1.5 text-xs font-semibold text-[#e2b714] hover:bg-[#e2b714]/20 transition-colors"
          >
            <Trophy className="h-3.5 w-3.5" />
            Roadmap
            <span className="rounded bg-[#181a20]/80 px-1.5 py-0.2 font-mono text-[10px]">
              Lv {roadmapEval.level}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setGuideTab('factsheet');
              setGuideOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f3441] bg-[#23262e] px-3 py-1.5 text-xs font-medium text-[#d1d5db] hover:border-[#e2b714]/50 hover:text-[#e2b714] transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#e2b714]" />
            Fact Sheet
          </button>

          <button
            type="button"
            onClick={() => {
              setGuideTab('guide');
              setGuideOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f3441] bg-[#23262e] px-3 py-1.5 text-xs font-medium text-[#d1d5db] hover:border-[#e2b714]/50 hover:text-[#e2b714] transition-colors"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#e2b714]" />
            Guide
          </button>

          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f3441] bg-[#23262e] px-3 py-1.5 text-xs font-medium text-[#d1d5db] hover:border-[#e2b714]/50 hover:text-[#e2b714] transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Corpus ({allPieces.length})
          </button>

          <button
            type="button"
            onClick={() => setTelemetryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f3441] bg-[#23262e] px-3 py-1.5 text-xs font-medium text-[#d1d5db] hover:border-[#e2b714]/50 hover:text-[#e2b714] transition-colors"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Telemetry
            {waitLogs.length > 0 && (
              <span className="rounded bg-[#e2b714]/20 px-1.5 py-0.2 font-mono text-[10px] text-[#e2b714]">
                {waitLogs.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={enterZenMode}
            title="Zen Mode — enter fullscreen and hide everything above the piece name so sheet music and virtual keyboard fill your view"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f3441] bg-[#23262e] px-3 py-1.5 text-xs font-medium text-[#d1d5db] hover:border-[#e2b714]/50 hover:text-[#e2b714] transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#e2b714]" />
            <span>Zen</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f3441] bg-[#23262e] px-3 py-1.5 text-xs font-medium text-[#d1d5db] hover:border-[#e2b714]/50 hover:text-[#e2b714] transition-colors"
          >
            <Settings className="h-3.5 w-3.5" />
            Settings
          </button>
        </div>
      </header>

      {/* Equal Mode Bar: Training | Flow | Rhythm | Note */}
      <section className="mx-auto w-full max-w-6xl px-4 sm:px-6 mb-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#2b2f3a] bg-[#1e212a] px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#16181f] p-1 border border-[#2c313d]">
            <button
              type="button"
              onClick={enterTrainingMode}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                practiceMode === 'training'
                  ? 'bg-[#e2b714] text-[#181a20]'
                  : 'text-[#9ba1b0] hover:text-white'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Training
            </button>
            <button
              type="button"
              onClick={enterTempoMode}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                practiceMode === 'tempo'
                  ? 'bg-[#e2b714] text-[#181a20]'
                  : 'text-[#9ba1b0] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Flow
            </button>
            <button
              type="button"
              onClick={enterRhythmMode}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                practiceMode === 'rhythm'
                  ? 'bg-[#38bdf8] text-[#181a20]'
                  : 'text-[#9ba1b0] hover:text-white'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Rhythm
            </button>
            <button
              type="button"
              onClick={enterWaitMode}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                practiceMode === 'wait'
                  ? 'bg-[#4ade80] text-[#181a20]'
                  : 'text-[#9ba1b0] hover:text-white'
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              Note
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9ba1b0]">
            {practiceMode === 'training' ? (
              <>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#e2b714]/15 px-2 py-0.5 font-mono font-semibold text-[#e2b714]">
                  <Lock className="h-3 w-3" /> Level-Locked Curriculum
                </span>
                <span>Hints OFF · Blends Note bridges, Rhythm drills &amp; Flow gates</span>
              </>
            ) : practiceMode === 'rhythm' ? (
              <span>
                Pure Rhythm &amp; Hold mode — tap any key in time, respect rests &amp; hold note durations (updates Rhythm Elo)
              </span>
            ) : practiceMode === 'wait' ? (
              <span>
                Unpaced Spatial Sight-Reading — pauses on every chord until solved (updates Note Elo)
              </span>
            ) : (
              <span>
                Live Flow Sight-Reading — real-time clock lock (updates Flow, Rhythm &amp; Note Elos)
              </span>
            )}
          </div>
        </div>

        {practiceMode === 'training' ? (
          /* Training Mode Panel: Strict Curriculum + Fixed Level Tempo + Progress */
          <div className="rounded-2xl border border-[#e2b714]/35 bg-[#22252d] px-4 py-3 text-xs space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#e2b714]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#e2b714]">
                    Lv {roadmapEval.level} · {roadmapEval.rankTitle}
                  </span>
                  <span className="font-mono text-[11px] text-[#9ba1b0]">
                    Phase {activeStageProgress.stage.phaseIndex} · Level{' '}
                    {activeStageProgress.stage.code}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                      activeStageProgress.stage.targetBpm === 0
                        ? 'bg-emerald-500/15 text-[#4ade80]'
                        : activeStageProgress.stage.wordsConfig.pattern === 'cadence'
                          ? 'bg-[#38bdf8]/15 text-[#38bdf8]'
                          : 'bg-[#e2b714]/15 text-[#e2b714]'
                    }`}
                  >
                    {activeStageProgress.stage.targetBpm === 0
                      ? 'NOTE MODE'
                      : activeStageProgress.stage.wordsConfig.pattern === 'cadence'
                        ? `CADENCE · ${activeStageProgress.stage.targetBpm} BPM`
                        : `${activeStageProgress.stage.targetBpm} BPM`}
                  </span>
                  {activeStageProgress.stage.targetBpm > 0 &&
                    activeStageProgress.stage.wordsConfig.pattern !== 'cadence' && (
                    <div className="inline-flex items-center rounded-lg bg-[#16181f] p-0.5 border border-[#2c313d] text-[10px]">
                      <button
                        type="button"
                        onClick={() => toggleTrainingCadenceWarmup(false)}
                        className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                          !trainingCadenceWarmup
                            ? 'bg-[#e2b714] text-[#181a20]'
                            : 'text-[#9ba1b0] hover:text-white'
                        }`}
                      >
                        Full Score
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleTrainingCadenceWarmup(true)}
                        title="Isolate pure rhythm & note hold durations (tap any key in time + hold full beats)"
                        className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                          trainingCadenceWarmup
                            ? 'bg-[#38bdf8] text-[#181a20]'
                            : 'text-[#9ba1b0] hover:text-white'
                        }`}
                      >
                        Rhythm Warmup
                      </button>
                    </div>
                  )}
                </div>
                <h2 className="text-sm font-bold text-[#e2e4e9]">
                  {trainingCadenceWarmup
                    ? `${activeStageProgress.stage.title} · Rhythm Warmup`
                    : activeStageProgress.stage.title}
                </h2>
                <p className="font-mono text-[11px] text-[#7b8090]">
                  {trainingCadenceWarmup
                    ? `rhythm & hold isolation · tap any key on the beat & hold full note values · ${activeStageProgress.stage.targetBpm} BPM`
                    : activeStageProgress.stage.subtitle}
                </p>
                <p className="text-[11px] text-[#c5c9d4]">
                  {trainingCadenceWarmup
                    ? 'Warmup mode: isolate attack timing & note holds (switch back to Full Score to earn stage credit)'
                    : `Gate: ${activeStageProgress.stage.goalSummary}`}
                </p>
              </div>

              {/* Training Quick Controls (Sound, Click, Keyboard, Zoom, Next, Roadmap) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRoadmapOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2b714]/40 bg-[#e2b714]/10 px-2.5 py-1 font-semibold text-[#e2b714] hover:bg-[#e2b714]/20 transition-colors"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Select Level</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateSettings({ synthEnabled: !settings.synthEnabled })
                  }
                  title={
                    settings.synthEnabled
                      ? 'Sound ON (click to mute)'
                      : 'Muted (click to turn on piano sound)'
                  }
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors ${
                    settings.synthEnabled
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-[#181a20] text-[#7b8090] border border-[#2c313d]'
                  }`}
                >
                  {settings.synthEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{settings.synthEnabled ? 'sound on' : 'muted'}</span>
                </button>
                {settings.synthEnabled && renderVoiceSelect()}

                {renderMetronomeToggle()}

                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      showVirtualKeyboard: !settings.showVirtualKeyboard,
                    })
                  }
                  title="Toggle bottom virtual keyboard"
                  className={`rounded-lg p-1.5 transition-colors ${
                    settings.showVirtualKeyboard
                      ? 'bg-[#2a2f3a] text-[#e2b714]'
                      : 'bg-[#181a20] text-[#646669]'
                  }`}
                >
                  <Keyboard className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.max(0.65, +(z - 0.1).toFixed(2)))
                  }
                  title="Zoom out score"
                  className="rounded-lg bg-[#181a20] p-1.5 text-[#9ba1b0] hover:text-white"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(1.45, +(z + 0.1).toFixed(2)))
                  }
                  title="Zoom in score"
                  className="rounded-lg bg-[#181a20] p-1.5 text-[#9ba1b0] hover:text-white"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => rollNewTest()}
                  title="Roll fresh level test (Esc)"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#e2b714]/15 border border-[#e2b714]/35 px-2.5 py-1 font-medium text-[#e2b714] hover:bg-[#e2b714]/25 transition-colors"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>next</span>
                </button>
              </div>
            </div>

            {/* Level Mastery Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2b2f3a] pt-2.5">
              <div className="flex flex-1 items-center gap-3 min-w-[200px]">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#181a20]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      activeStageProgress.completed
                        ? 'bg-[#4ade80]'
                        : 'bg-[#e2b714]'
                    }`}
                    style={{ width: `${activeStageProgress.progressPct}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#e2e4e9]">
                  {activeStageProgress.qualifyingRuns}/
                  {activeStageProgress.stage.goalRuns} passed
                  {activeStageProgress.stage.minDistinctKeys
                    ? ` · ${activeStageProgress.distinctKeys}/${activeStageProgress.stage.minDistinctKeys} keys`
                    : activeStageProgress.stage.minDistinctPieces
                      ? ` · ${activeStageProgress.distinctPieces}/${activeStageProgress.stage.minDistinctPieces} pieces`
                      : ''}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#7b8090]">
                {roadmapEval.totalXp} XP · {roadmapEval.completedCount}/
                {roadmapEval.stages.length} levels cleared
              </span>
            </div>
          </div>
        ) : (
          <>
            {/* Free Play Control Bar + Collapsible More Drawer */}
            <div className="rounded-2xl border border-[#2b2f3a] bg-[#22252d] px-3.5 py-2.5 text-xs space-y-2">
          {/* Primary Row: Mode, Pattern/Piece, Hands, Range, Sound, Hints, More, Next */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Mode */}
              <div className="flex items-center rounded-lg bg-[#181a20] p-0.5 border border-[#2c313d]">
                {(['words', 'quotes'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setFreeNoSheet(false);
                      const exitingRhythm = practiceMode === 'rhythm';
                      if (exitingRhythm) {
                        setPracticeMode('tempo');
                      }
                      const nextWords =
                        exitingRhythm || wordsConfig.pattern === 'cadence'
                          ? { ...wordsConfig, pattern: 'notes' as WordsPattern }
                          : wordsConfig;
                      if (nextWords !== wordsConfig) setWordsConfig(nextWords);
                      setModeKind(m);
                      rollNewTest(m, nextWords);
                    }}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      !noSheetActive && practiceMode !== 'rhythm' && modeKind === m
                        ? 'bg-[#e2b714] text-[#181a20] font-semibold'
                        : 'text-[#7b8090] hover:text-[#e2e4e9]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    stopPreview(false);
                    stopTempoLoop();
                    setCompletedRun(null);
                    if (practiceMode === 'rhythm') setPracticeMode('tempo');
                    setFreeNoSheet(true);
                  }}
                  title="Play freely with no sheet music while keeping your scale, range, sound, and metronome settings"
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                    noSheetActive
                      ? 'bg-[#e2b714] text-[#181a20] font-semibold'
                      : 'text-[#7b8090] hover:text-[#e2e4e9]'
                  }`}
                >
                  no sheet
                </button>
              </div>

              {/* Pattern (Words), Piece (Quotes), Rhythm complexity, or Fixed Badge (No Sheet) — fixed width keeps controls aligned */}
              <div className="w-[185px] sm:w-[205px] shrink-0">
                {noSheetActive ? (
                  <div
                    title="No sheet music active — play freely using your Scale, Range, and Sound settings"
                    className="w-full truncate rounded-lg border border-[#2c313d] bg-[#181a20]/60 px-2.5 py-1 text-center font-mono text-[11px] text-[#7b8090]"
                  >
                    Free Piano · no sheet
                  </div>
                ) : practiceMode === 'rhythm' ? (
                  <label className="flex w-full items-center gap-1.5 text-[#7b8090]">
                    <span className="hidden sm:inline shrink-0 text-[11px]">
                      Drill
                    </span>
                    <select
                      aria-label="Rhythm difficulty"
                      value={wordsConfig.rhythms ? 'subdivisions' : 'pulse'}
                      onChange={(e) =>
                        applyWordsChange({
                          pattern: 'cadence',
                          rhythms: e.target.value === 'subdivisions',
                        })
                      }
                      className="min-w-0 flex-1 rounded-lg border border-[#323745] bg-[#181a20] px-2.5 py-1 text-xs font-medium text-[#38bdf8]"
                    >
                      <option value="pulse">Pulse &amp; Holds</option>
                      <option value="subdivisions">+ Subdivisions &amp; Rests</option>
                    </select>
                  </label>
                ) : modeKind === 'words' ? (
                  <label className="flex w-full items-center gap-1.5 text-[#7b8090]">
                    <span className="hidden sm:inline shrink-0 text-[11px]">
                      Pattern
                    </span>
                    <select
                      aria-label="Words pattern"
                      value={wordsConfig.pattern}
                      onChange={(e) =>
                        applyWordsChange({ pattern: e.target.value as WordsPattern })
                      }
                      className="min-w-0 flex-1 rounded-lg border border-[#323745] bg-[#181a20] px-2.5 py-1 text-xs font-medium text-[#e2b714]"
                    >
                      <option value="notes">notes</option>
                      <option value="intervals">intervals</option>
                      <option value="triads">triads</option>
                      <option value="sevenths">7th chords</option>
                      <option value="arpeggios">arpeggios</option>
                      <option value="progressions">chords+markov</option>
                      <option value="mixed">mixed</option>
                    </select>
                  </label>
                ) : (
                  <label className="flex w-full items-center gap-1.5 text-[#7b8090]">
                    <span className="hidden sm:inline shrink-0 text-[11px]">
                      Piece
                    </span>
                    <select
                      aria-label="Quotes piece"
                      value={quotesConfig.pieceId}
                      onChange={(e) =>
                        applyQuotesChange({ pieceId: e.target.value })
                      }
                      className="min-w-0 flex-1 rounded-lg border border-[#323745] bg-[#181a20] px-2.5 py-1 text-xs text-[#e2e4e9]"
                    >
                      <option value="random">Shuffle All Pieces ({allPieces.length})</option>
                      <optgroup label="Shuffle by Folder">
                        {piecesByFolder.map(({ folder, pieces: folderPieces }) => (
                          <option
                            key={`folder:${folder.id}`}
                            value={`folder:${folder.id}`}
                          >
                            Shuffle: {folder.shortLabel} ({folderPieces.length})
                          </option>
                        ))}
                      </optgroup>
                      {piecesByFolder.map(({ folder, pieces: folderPieces }) => (
                        <optgroup key={folder.id} label={folder.label}>
                          {folderPieces.map((p) => (
                            <option key={p.id} value={p.id}>
                              [Lvl {p.difficultyTier ?? 2}] {p.title} ({p.keyName})
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <span className="h-4 w-px bg-[#323745]" />

              {/* Shared Hands (applies to both Words & Quotes) */}
              <div className="flex items-center gap-1">
                <span className="hidden md:inline text-[11px] text-[#7b8090] mr-0.5">
                  Hands
                </span>
                {(['grand', 'treble', 'bass'] as StaffMode[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => applySharedStaffOrRange({ staff: st })}
                    title={
                      st === 'grand'
                        ? 'Both hands (Treble + Bass)'
                        : st === 'treble'
                          ? 'Right hand only (Treble clef)'
                          : 'Left hand only (Bass clef)'
                    }
                    className={`rounded-md px-2 py-1 transition-colors ${
                      wordsConfig.staff === st
                        ? 'text-[#e2b714] bg-[#e2b714]/15 font-semibold'
                        : 'text-[#7b8090] hover:text-[#e2e4e9]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <span className="h-4 w-px bg-[#323745]" />

              {/* Shared Range (applies to both Words & Quotes) */}
              <div className="flex items-center gap-1">
                <span className="hidden md:inline text-[11px] text-[#7b8090] mr-0.5">
                  Range
                </span>
                {(
                  [
                    ['5key', '5-key'],
                    ['1oct', '1-oct'],
                    ['2oct', '2-oct'],
                    ['full', 'full'],
                  ] as Array<[WordsRange, string]>
                ).map(([rng, label]) => (
                  <button
                    key={rng}
                    type="button"
                    onClick={() => applySharedStaffOrRange({ range: rng })}
                    title="Filter notes & Quotes slices to fit 5-key, 1-octave, 2-octave (25-key), or 4-octave (C2–C6, 49-key) keyboard"
                    className={`rounded-md px-2 py-1 font-mono transition-colors ${
                      activeRange === rng
                        ? 'text-[#e2b714] bg-[#e2b714]/15 font-semibold'
                        : 'text-[#7b8090] hover:text-[#e2e4e9]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right quick actions */}
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  updateSettings({ synthEnabled: !settings.synthEnabled })
                }
                title={
                  settings.synthEnabled
                    ? 'Sound ON (click to mute)'
                    : 'Muted (click to turn on piano sound)'
                }
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors ${
                  settings.synthEnabled
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-[#181a20] text-[#7b8090] border border-[#2c313d]'
                }`}
              >
                {settings.synthEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span>{settings.synthEnabled ? 'sound on' : 'muted'}</span>
              </button>
              {settings.synthEnabled && renderVoiceSelect()}

              {renderMetronomeToggle()}

              <button
                type="button"
                onClick={() =>
                  updateSettings({ showKeyHints: !settings.showKeyHints })
                }
                title="Show note names & highlight target keys while learning"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors ${
                  settings.showKeyHints
                    ? 'bg-[#e2b714]/20 text-[#e2b714] font-semibold'
                    : 'bg-[#181a20] text-[#7b8090] hover:text-[#e2e4e9]'
                }`}
              >
                <span>hints</span>
              </button>

              <button
                type="button"
                onClick={() => setMoreOptionsOpen((v) => !v)}
                title="Keys, accidentals, inversions, rhythm, bar length, zoom"
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 transition-colors ${
                  moreOptionsOpen
                    ? 'border-[#e2b714]/50 bg-[#e2b714]/10 text-[#e2b714]'
                    : 'border-[#2f3441] bg-[#181a20] text-[#9ba1b0] hover:text-white'
                }`}
              >
                <span>More</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    moreOptionsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => rollNewTest()}
                title="Roll fresh test (Esc)"
                className="inline-flex items-center gap-1 rounded-lg bg-[#e2b714]/15 border border-[#e2b714]/35 px-2.5 py-1 font-medium text-[#e2b714] hover:bg-[#e2b714]/25 transition-colors"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>next</span>
              </button>
            </div>
          </div>

          {/* Secondary Drawer (Unified Key Selection, Modifiers, Slice, View) */}
          {moreOptionsOpen && (() => {
            const isRandomKey = noSheetActive
              ? false
              : modeKind === 'words'
                ? wordsConfig.keyPool !== 'locked'
                : Boolean(quotesConfig.randomKey);
            const randomPool: 'all12' | 'easy' =
              modeKind === 'words'
                ? wordsConfig.keyPool === 'easy'
                  ? 'easy'
                  : 'all12'
                : quotesConfig.randomKeyPool === 'easy'
                  ? 'easy'
                  : 'all12';

            return (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2b2f3a] pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Unified Key Control across Words, Quotes & No Sheet */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#7b8090]">Key</span>
                    <div className="flex items-center rounded-md bg-[#181a20] p-0.5 border border-[#2c313d]">
                      <button
                        type="button"
                        disabled={noSheetActive}
                        title={
                          noSheetActive
                            ? 'Switch to words or quotes to randomize sheet key'
                            : 'Pick a random key on every new drill or quote'
                        }
                        onClick={() => {
                          if (modeKind === 'words') {
                            applyWordsChange({
                              keyPool:
                                wordsConfig.keyPool === 'locked'
                                  ? 'all12'
                                  : wordsConfig.keyPool,
                            });
                          } else {
                            applyQuotesChange({
                              randomKey: true,
                              randomKeyPool:
                                quotesConfig.randomKeyPool ?? 'all12',
                            });
                          }
                        }}
                        className={`rounded px-2 py-0.5 transition-colors ${
                          noSheetActive
                            ? 'text-[#4e5260] cursor-not-allowed'
                            : isRandomKey
                              ? 'bg-[#e2b714]/15 text-[#e2b714] font-semibold'
                              : 'text-[#7b8090] hover:text-[#e2e4e9]'
                        }`}
                      >
                        Random
                      </button>
                      <button
                        type="button"
                        title="Lock to a fixed key / scale"
                        onClick={() => {
                          if (noSheetActive || modeKind === 'words') {
                            applyWordsChange({ keyPool: 'locked' });
                          } else {
                            applyQuotesChange({ randomKey: false });
                          }
                        }}
                        className={`rounded px-2 py-0.5 transition-colors ${
                          !isRandomKey
                            ? 'bg-[#e2b714]/15 text-[#e2b714] font-semibold'
                            : 'text-[#7b8090] hover:text-[#e2e4e9]'
                        }`}
                      >
                        Fixed
                      </button>
                    </div>

                    {isRandomKey ? (
                      <div className="flex items-center rounded-md bg-[#181a20] p-0.5 border border-[#2c313d]">
                        {(
                          [
                            ['all12', '12 keys'],
                            ['easy', 'easy keys'],
                          ] as const
                        ).map(([pool, label]) => (
                          <button
                            key={pool}
                            type="button"
                            onClick={() => {
                              if (modeKind === 'words') {
                                applyWordsChange({ keyPool: pool });
                              } else {
                                applyQuotesChange({
                                  randomKey: true,
                                  randomKeyPool: pool,
                                });
                              }
                            }}
                            className={`rounded px-2 py-0.5 transition-colors ${
                              randomPool === pool
                                ? 'text-[#e2b714] bg-[#e2b714]/10 font-semibold'
                                : 'text-[#7b8090] hover:text-[#e2e4e9]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    ) : noSheetActive || modeKind === 'words' ? (
                      <div className="flex items-center gap-1">
                        <select
                          aria-label="Base note"
                          title="Root / base note of the scale"
                          value={fifthsForParallelMode(
                            wordsConfig.lockedKeyFifths,
                            wordsConfig.lockedMode,
                            'major'
                          )}
                          onChange={(e) => {
                            const baseMajorFifths = Number(e.target.value);
                            applyWordsChange({
                              lockedKeyFifths: fifthsForParallelMode(
                                baseMajorFifths,
                                'major',
                                wordsConfig.lockedMode
                              ),
                            });
                          }}
                          className="rounded-md border border-[#323745] bg-[#181a20] px-2 py-0.5 font-mono text-xs font-semibold text-[#e2b714]"
                        >
                          {CHROMATIC_BASE_MAJOR_FIFTHS.map((majFifths) => (
                            <option key={majFifths} value={majFifths}>
                              {formatBaseNoteLabel(
                                majFifths,
                                wordsConfig.lockedMode
                              )}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Scale mode"
                          title="Scale or mode attached to the selected base note"
                          value={wordsConfig.lockedMode}
                          onChange={(e) => {
                            const nextMode = e.target.value as ScaleMode;
                            applyWordsChange({
                              lockedMode: nextMode,
                              lockedKeyFifths: fifthsForParallelMode(
                                wordsConfig.lockedKeyFifths,
                                wordsConfig.lockedMode,
                                nextMode
                              ),
                            });
                          }}
                          className="rounded-md border border-[#323745] bg-[#181a20] px-1.5 py-0.5 font-mono text-[11px] text-[#e2b714] hover:border-[#e2b714]"
                        >
                          <option value="major">major</option>
                          <option value="minor">minor (nat)</option>
                          <option value="harmonicMinor">harmonic min</option>
                          <option value="dorian">dorian</option>
                          <option value="mixolydian">mixolydian</option>
                        </select>
                      </div>
                    ) : (
                      <select
                        aria-label="Quotes fixed key"
                        title="Keep piece's original written key or transpose every quote to a fixed key"
                        value={
                          quotesConfig.fixedKeyFifths === null ||
                          quotesConfig.fixedKeyFifths === undefined
                            ? 'original'
                            : String(quotesConfig.fixedKeyFifths)
                        }
                        onChange={(e) => {
                          const raw = e.target.value;
                          applyQuotesChange({
                            randomKey: false,
                            fixedKeyFifths:
                              raw === 'original' ? null : Number(raw),
                          });
                        }}
                        className="rounded-md border border-[#323745] bg-[#181a20] px-2 py-0.5 font-mono text-xs font-semibold text-[#e2b714]"
                      >
                        <option value="original">Original key</option>
                        {CHROMATIC_BASE_MAJOR_FIFTHS.map((majFifths) => (
                          <option key={majFifths} value={String(majFifths)}>
                            {formatBaseNoteLabel(majFifths, 'major')}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <span className="h-4 w-px bg-[#323745]" />

                  {noSheetActive ? (
                    <span className="font-mono text-[11px] text-[#7b8090]">
                      Free keyboard · fixed scale highlights &amp; audio active
                    </span>
                  ) : modeKind === 'words' ? (
                    <>
                      <span className="text-[11px] text-[#7b8090]">Options</span>
                      <button
                        type="button"
                        onClick={() =>
                          applyWordsChange({
                            accidentals: !wordsConfig.accidentals,
                          })
                        }
                        className={`rounded-md px-2 py-1 font-mono transition-colors ${
                          wordsConfig.accidentals
                            ? 'text-[#e2b714] bg-[#e2b714]/10 font-semibold'
                            : 'text-[#7b8090] hover:text-[#e2e4e9]'
                        }`}
                      >
                        #♭ acc
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyWordsChange({
                            inversions: !wordsConfig.inversions,
                          })
                        }
                        className={`rounded-md px-2 py-1 font-mono transition-colors ${
                          wordsConfig.inversions
                            ? 'text-[#e2b714] bg-[#e2b714]/10 font-semibold'
                            : 'text-[#7b8090] hover:text-[#e2e4e9]'
                        }`}
                      >
                        inv
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          applyWordsChange({ rhythms: !wordsConfig.rhythms })
                        }
                        className={`rounded-md px-2 py-1 font-mono transition-colors ${
                          wordsConfig.rhythms
                            ? 'text-[#e2b714] bg-[#e2b714]/10 font-semibold'
                            : 'text-[#7b8090] hover:text-[#e2e4e9]'
                        }`}
                      >
                        rhythm
                      </button>

                      <span className="h-4 w-px bg-[#323745]" />

                      <span className="text-[11px] text-[#7b8090]">Bars</span>
                      {([4, 8, 12] as const).map((bars) => (
                        <button
                          key={bars}
                          type="button"
                          onClick={() => applyWordsChange({ measures: bars })}
                          className={`rounded-md px-1.5 py-1 font-mono transition-colors ${
                            wordsConfig.measures === bars
                              ? 'text-[#e2b714] bg-[#e2b714]/10 font-semibold'
                              : 'text-[#7b8090] hover:text-[#e2e4e9]'
                          }`}
                        >
                          {bars}b
                        </button>
                      ))}
                    </>
                  ) : (
                    <>
                      <span className="text-[11px] text-[#7b8090]">Slice</span>
                      {([4, 6, 8, 0] as const).map((len) => (
                        <button
                          key={len}
                          type="button"
                          onClick={() =>
                            applyQuotesChange({ sliceMeasures: len })
                          }
                          className={`rounded-md px-2 py-1 font-mono transition-colors ${
                            quotesConfig.sliceMeasures === len
                              ? 'text-[#e2b714] bg-[#e2b714]/10 font-semibold'
                              : 'text-[#7b8090] hover:text-[#e2e4e9]'
                          }`}
                        >
                          {len === 0 ? 'full' : `${len}b`}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() =>
                          applyQuotesChange({
                            randomSlice: !quotesConfig.randomSlice,
                          })
                        }
                        className={`rounded-md px-2 py-1 transition-colors ${
                          quotesConfig.randomSlice
                            ? 'text-[#e2b714] bg-[#e2b714]/10 font-semibold'
                            : 'text-[#7b8090] hover:text-[#e2e4e9]'
                        }`}
                      >
                        random slice
                      </button>

                      <button
                        type="button"
                        onClick={() => setLibraryOpen(true)}
                        className="rounded-md border border-[#323745] bg-[#181a20] px-2 py-1 text-[#9ba1b0] hover:text-[#e2b714]"
                      >
                        + Import MusicXML
                      </button>
                    </>
                  )}
                </div>

                {/* View controls pinned consistently on the right */}
                <div className="ml-auto flex items-center gap-1.5">
                <span className="text-[11px] text-[#7b8090] mr-0.5">View</span>

                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      showVirtualKeyboard: !settings.showVirtualKeyboard,
                    })
                  }
                  title="Toggle bottom virtual keyboard"
                  className={`rounded-lg p-1.5 transition-colors ${
                    settings.showVirtualKeyboard
                      ? 'bg-[#2a2f3a] text-[#e2b714]'
                      : 'bg-[#181a20] text-[#646669]'
                  }`}
                >
                  <Keyboard className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.max(0.65, +(z - 0.1).toFixed(2)))
                  }
                  title="Zoom out score"
                  className="rounded-lg bg-[#181a20] p-1.5 text-[#9ba1b0] hover:text-white"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(1.45, +(z + 0.1).toFixed(2)))
                  }
                  title="Zoom in score"
                  className="rounded-lg bg-[#181a20] p-1.5 text-[#9ba1b0] hover:text-white"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                </div>
              </div>
            );
          })()}
        </div>

            {/* Pace Control Bar: Pure BPM Slider in Flow/Rhythm vs Explicit Unpaced Banner in Note */}
            {practiceMode === 'wait' ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4ade80]/30 bg-[#20232b] px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-lg bg-[#4ade80]/20 px-2.5 py-1 font-mono font-bold text-[#4ade80]">
                    NOTE MODE
                  </span>
                  <span className="text-[#9ba1b0]">
                    No timer — each note waits until you play the right key(s)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={enterTempoMode}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#323745] bg-[#181a20] px-3 py-1 font-mono text-[11px] font-semibold text-[#e2b714] hover:border-[#e2b714]/60"
                >
                  Switch to Flow ({lastTempoBpm} BPM) →
                </button>
              </div>
            ) : (
            <div className="rounded-2xl border border-[#2b2f3a] bg-[#20232b] px-4 py-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-lg px-2.5 py-1 text-xs font-mono font-bold ${
                      practiceMode === 'rhythm'
                        ? 'bg-[#38bdf8]/20 text-[#38bdf8]'
                        : 'bg-[#e2b714]/15 text-[#e2b714]'
                    }`}
                  >
                    {practiceMode === 'rhythm' ? 'RHYTHM BPM' : 'FLOW BPM'}
                  </span>

                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#7b8090]" />
                    <span className="text-xs text-[#9ba1b0]">
                      Pace:{' '}
                      <strong className="font-mono text-[#e2e4e9]">
                        {solvedTempo.bpm} BPM
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Active Tempo Display + Dynamic Original Tempo Lock */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {practiceMode !== 'rhythm' && activeScore.nativeBpm > 0 && (() => {
                    const lockedDisplayBpm = Math.min(
                      freeSliderMaxBpm,
                      Math.max(40, Math.round(activeScore.nativeBpm))
                    );
                    const isLocked = !solvedTempo.isWaitMode && Boolean(settings.lockOriginalTempo);
                    return (
                      <button
                        type="button"
                        onClick={toggleOriginalTempoLock}
                        title={
                          isLocked
                            ? `Locked to each piece's original tempo (${lockedDisplayBpm} BPM) — click to unlock`
                            : `Lock tempo dynamically to each piece's original tempo (${lockedDisplayBpm} BPM)`
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                          isLocked
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-semibold'
                            : 'border-[#323745] bg-[#181a20] text-[#9ba1b0] hover:border-emerald-500/40 hover:text-emerald-300'
                        }`}
                      >
                        {isLocked ? (
                          <Lock className="h-3 w-3" />
                        ) : (
                          <Unlock className="h-3 w-3 opacity-75" />
                        )}
                        <span>
                          {isLocked
                            ? `Original Lock (${lockedDisplayBpm})`
                            : `100% (${lockedDisplayBpm} BPM)`}
                        </span>
                      </button>
                    );
                  })()}

                  <div className="rounded-lg border border-[#2f3441] bg-[#181a20] px-2.5 py-1 font-mono">
                    <span>
                      <strong className="text-[#4ade80]">
                        {solvedTempo.bpm} BPM
                      </strong>
                      <span className="text-[#7b8090]">
                        {' '}
                        · {solvedTempo.percentOfNative}% of{' '}
                        {solvedTempo.nativeBpm}
                      </span>
                    </span>
                  </div>

                  {solvedTempo.isOverdrive && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-orange-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-orange-300">
                      <Flame className="h-3 w-3" /> OVERDRIVE
                    </span>
                  )}
                </div>
              </div>

              {/* Dedicated Full-Width Slider Row (width never shifts when BPM badges change!) */}
              <div className="flex items-center gap-3">
                <span className="w-12 shrink-0 font-mono text-[10px] text-[#7b8090]">
                  40 BPM
                </span>
                <div className="relative flex-1 flex items-center">
                  <input
                    type="range"
                    aria-label="Manual Flow BPM slider"
                    min={40}
                    max={freeSliderMaxBpm}
                    step={1}
                    value={solvedTempo.bpm}
                    onChange={(e) => handleSliderChange(Number(e.target.value))}
                    className="mc-slider w-full"
                  />
                  {activeScore.nativeBpm >= 40 &&
                    activeScore.nativeBpm <= freeSliderMaxBpm && (() => {
                      const frac =
                        (activeScore.nativeBpm - 40) /
                        Math.max(1, freeSliderMaxBpm - 40);
                      return (
                        <div
                          title={`100% default tempo (${activeScore.nativeBpm} BPM)`}
                          style={{
                            left: `calc(${frac * 100}% + ${8 - frac * 16}px)`,
                          }}
                          className="pointer-events-none absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-emerald-400/90"
                        />
                      );
                    })()}
                </div>
                <span className="w-14 shrink-0 text-right font-mono text-[10px] text-[#7b8090]">
                  {freeSliderMaxBpm} BPM
                </span>
              </div>

              {/* Optional Weight Inspector Bar */}
              {settings.showWeightOverlay && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#2b2f3a] pt-2 text-[11px] font-mono text-[#9ba1b0]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[#7b8090]">
                      Measures d_j (W/beat):
                    </span>
                    {difficultyAnalysis.measureDensities.map((d, idx) => (
                      <span
                        key={idx}
                        className="rounded bg-[#181a20] px-1.5 py-0.5 border border-[#2c313d]"
                      >
                        m{idx + 1}: {d.toFixed(2)}
                      </span>
                    ))}
                  </div>
                  <div>
                    W_beat (p={settings.powerMeanP}):{' '}
                    <strong className="text-[#e2b714]">
                      {difficultyAnalysis.wBeat.toFixed(2)}
                    </strong>{' '}
                    · mean {difficultyAnalysis.meanDensity.toFixed(2)} · peak{' '}
                    {difficultyAnalysis.peakDensity.toFixed(2)}
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Compact Roadmap Prompt Bar in Free Play */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2a2e39] bg-[#1e212a]/90 px-3.5 py-2 text-xs">
              <button
                type="button"
                onClick={() => setRoadmapOpen(true)}
                className="flex flex-wrap items-center gap-2.5 text-left hover:opacity-90 transition-opacity"
              >
                <span className="rounded-md bg-[#e2b714]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#e2b714]">
                  Lv {roadmapEval.level} · {roadmapEval.rankTitle}
                </span>
                <div className="hidden sm:flex items-center gap-1.5">
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#2a2e39]">
                    <div
                      className="h-full rounded-full bg-[#e2b714] transition-all"
                      style={{ width: `${roadmapEval.levelPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-[#7b8090]">
                    {roadmapEval.totalXp} XP
                  </span>
                </div>
                <span className="hidden md:inline text-[#3c4252]">|</span>
                <span className="text-[#d1d5db]">
                  Next:{' '}
                  <strong className="text-[#e2e4e9]">
                    Phase {activeStageProgress.stage.phaseIndex} · Lv{' '}
                    {activeStageProgress.stage.code}:{' '}
                    {activeStageProgress.stage.title}
                  </strong>
                  <span className="ml-2 font-mono text-[11px] text-[#9ba1b0]">
                    (
                    {activeStageProgress.stage.targetBpm === 0
                      ? 'Note Mode'
                      : `${activeStageProgress.stage.targetBpm} BPM`}
                    )
                  </span>
                </span>
              </button>

              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#2a2e39]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        activeStageProgress.completed
                          ? 'bg-[#4ade80]'
                          : 'bg-[#e2b714]'
                      }`}
                      style={{ width: `${activeStageProgress.progressPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-[#9ba1b0]">
                    {activeStageProgress.qualifyingRuns}/
                    {activeStageProgress.stage.goalRuns}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => applyRoadmapStage(activeStageProgress.stage)}
                  className="rounded-lg bg-[#e2b714] px-2.5 py-1 text-[11px] font-bold text-[#181a20] hover:bg-[#f0c72c]"
                >
                  Play Level
                </button>
              </div>
            </div>
          </>
        )}
      </section>
        </>
      )}

      {/* Main Content Area */}
      <main
        className={`mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 sm:px-6 ${
          zenMode ? 'py-6' : 'pb-6'
        }`}
      >
        {completedRun ? (
          <div className="space-y-3">
            {zenMode && (
              <div className="flex justify-end">{renderExitZenButton()}</div>
            )}
            <PostRunView
              run={completedRun}
              events={activeScore.events}
              matchWindowMs={settings.matchWindowMs}
              xpEarned={computeRunXp(completedRun)}
              eloBundle={eloBundle}
              stageProgress={
                completedRun.roadmapStepId
                  ? roadmapEval.stages.find(
                      (s) => s.stage.id === completedRun.roadmapStepId
                    ) ?? null
                  : null
              }
              nextStage={roadmapEval.nextStage}
              onStartStage={applyRoadmapStage}
              onNextTest={() => rollNewTest()}
              onRetrySame={retrySameSnippet}
              onOpenTelemetry={() => setTelemetryOpen(true)}
            />
          </div>
        ) : noSheetActive ? (
          <div className="space-y-4">
            {/* Free Piano / Sheetless Stage */}
            <div className="rounded-2xl border border-[#2f3441] bg-[#20232b] px-5 py-7 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2c313d] pb-4 mb-5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-[#e2b714]/15 px-2.5 py-1 font-mono font-semibold text-[#e2b714]">
                    {keyNameFromFifths(
                      wordsConfig.lockedKeyFifths,
                      wordsConfig.lockedMode
                    )}
                  </span>
                  <span className="rounded bg-[#252934] px-2 py-1 font-mono text-[#9ba1b0]">
                    {activeRange} · {wordsConfig.staff}
                  </span>
                  {settings.showKeyHints && (
                    <span className="rounded bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 font-mono text-[11px] text-[#e2b714]">
                      Scale hints highlighted on keys
                    </span>
                  )}
                </div>

                {!solvedTempo.isWaitMode && (
                  <button
                    type="button"
                    onClick={() => {
                      if (freeMetronomeOn) stopFreeMetronome();
                      else void startFreeMetronome();
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      freeMetronomeOn
                        ? 'border border-red-500/40 bg-red-500/15 text-red-300 hover:bg-red-500/25'
                        : 'bg-[#e2b714] text-[#181a20] hover:bg-[#f0c72c]'
                    }`}
                  >
                    {freeMetronomeOn ? (
                      <>
                        <Square className="h-3 w-3" /> Stop Click ({solvedTempo.bpm} BPM)
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" /> Start Click ({solvedTempo.bpm} BPM)
                      </>
                    )}
                  </button>
                )}
                {renderExitZenButton()}
              </div>

              <div className="flex flex-col items-center justify-center py-6 text-center">
                <div className="text-[11px] uppercase tracking-wider text-[#7b8090] mb-2">
                  Free Piano (No Sheet Music)
                </div>
                {heldNoteNames.length === 0 ? (
                  <p className="font-mono text-sm text-[#7b8090]">
                    Play any keys on your MIDI keyboard or click the keys below…
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    <div className="font-mono text-2xl sm:text-3xl font-bold text-[#4ade80]">
                      {heldNoteNames.join(' · ')}
                    </div>
                    {detectedChord && (
                      <div className="font-mono text-sm font-semibold text-[#e2b714]">
                        Chord: {detectedChord}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {(settings.showVirtualKeyboard || noSheetActive) && (
              <div className="pt-1">
                <VirtualKeyboard
                  activeMidiNotes={heldMidiNotes}
                  targetMidiNotes={new Set()}
                  scalePitchClasses={freeScalePitchClasses}
                  errorMidiNote={null}
                  startMidi={keyboardBounds.startMidi}
                  endMidi={keyboardBounds.endMidi}
                  rangeMode={activeRange}
                  qwertyEnabled={settings.qwertyEnabled}
                  onNoteOn={(midi) =>
                    handleNoteInput('noteon', midi, 95, performance.now(), 'virtual')
                  }
                  onNoteOff={(midi) =>
                    handleNoteInput('noteoff', midi, 0, performance.now(), 'virtual')
                  }
                />
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* Live Score HUD */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#e2e4e9]">
                  {activeScore.title}
                </span>
                {activeQuotePiece?.difficultyTier && (
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${DIFFICULTY_TIER_META[activeQuotePiece.difficultyTier].badgeClass}`}
                    title={activeQuotePiece.practiceSummary ?? activeQuotePiece.difficultyLabel}
                  >
                    {DIFFICULTY_TIER_META[activeQuotePiece.difficultyTier].badgeText}
                  </span>
                )}
                {sliceMetaLabel && (
                  <span className="rounded bg-[#252934] px-2 py-0.5 font-mono text-[11px] text-[#9ba1b0]">
                    {sliceMetaLabel}
                  </span>
                )}
                {activeQuotePiece?.skills &&
                  (() => {
                    const distinctive = activeQuotePiece.skills.filter(
                      (s) => s !== 'treble-clef' && s !== 'bass-clef'
                    );
                    const shown = (
                      distinctive.length > 0 ? distinctive : activeQuotePiece.skills
                    ).slice(0, 4);
                    return shown.map((sid) => {
                      const sk = skillById.get(sid);
                      if (!sk) return null;
                      return (
                        <span
                          key={sid}
                          title={sk.label}
                          className="hidden sm:inline-block rounded bg-[#232734] px-1.5 py-0.5 text-[10px] text-[#9ba1b0]"
                        >
                          {sk.shortLabel}
                        </span>
                      );
                    });
                  })()}
                <span className="rounded bg-[#e2b714]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#e2b714]">
                  {currentMeasureMeta?.keyName ?? keyNameFromFifths(0)}
                </span>
                <span className="rounded bg-[#252934] px-2 py-0.5 font-mono text-[11px] text-[#9ba1b0]">
                  {currentMeasureMeta
                    ? `${currentMeasureMeta.beats}/${currentMeasureMeta.beatType}`
                    : '4/4'}
                </span>
                {settings.showWeightOverlay && (
                  <span className="font-mono text-[#7b8090]">
                    W_beat {difficultyAnalysis.wBeat.toFixed(2)}
                  </span>
                )}
                {solvedTempo.isWaitMode &&
                  practiceMode !== 'training' &&
                  settings.showKeyHints &&
                  currentTargetEvent && (
                    <span className="rounded bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#e2b714]">
                      hint:{' '}
                      {currentTargetEvent.notes.map((n) => n.pitchName).join(' + ')}
                    </span>
                  )}
              </div>

              {/* Right Live Counters + Sample Preview + Tempo Start Button */}
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => {
                    if (isPreviewing) {
                      stopPreview(true);
                      initWaitEngineForScore(activeScore, settings);
                    } else {
                      void startPreview();
                    }
                  }}
                  title="Listen and watch the score & keyboard play at the target pace"
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-sans text-xs font-semibold transition-colors ${
                    isPreviewing
                      ? 'border border-[#e2b714]/50 bg-[#e2b714]/20 text-[#e2b714]'
                      : 'border border-[#323745] bg-[#23262e] text-[#d1d5db] hover:border-[#e2b714]/60 hover:text-[#e2b714]'
                  }`}
                >
                  {isPreviewing ? (
                    <>
                      <Square className="h-3 w-3" /> Stop Sample
                    </>
                  ) : (
                    <>
                      <Headphones className="h-3.5 w-3.5 text-[#e2b714]" /> Sample (
                      {solvedTempo.isWaitMode
                        ? activeScore.nativeBpm
                        : solvedTempo.bpm}{' '}
                      BPM)
                    </>
                  )}
                </button>

                <span className="tabular-nums shrink-0 text-[#9ba1b0]">
                  event{' '}
                  <strong className="text-[#e2e4e9]">
                    {Math.min(currentEventIdx + 1, activeScore.events.length)}
                  </strong>
                  /{activeScore.events.length}
                </span>

                {solvedTempo.isWaitMode ? (
                  <>
                    <span className="text-[#7b8090]">
                      misses:{' '}
                      <strong
                        className={
                          waitMisses > 0 ? 'text-[#f87171]' : 'text-[#4ade80]'
                        }
                      >
                        {waitMisses}
                      </strong>
                    </span>
                    {lastWaitLatencyMs !== null && (
                      <span className="text-[#e2b714]">
                        {lastWaitLatencyMs}ms
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={retrySameSnippet}
                      title="Reset current run"
                      className="rounded-lg border border-[#323745] bg-[#23262e] p-1.5 text-[#9ba1b0] hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="tabular-nums shrink-0 text-[#7b8090]">
                      hits <strong className="text-[#4ade80]">{tempoStatsLive.hits}</strong> ·
                      extra <strong className="text-[#f87171]">{tempoStatsLive.extras}</strong>
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        const nextVal = !settings.autoStartTempo;
                        updateSettings({ autoStartTempo: nextVal });
                        if (nextVal && tempoPhase === 'idle') {
                          setAutoStartTrigger((n) => n + 1);
                        } else {
                          setAutoStartTrigger(0);
                          setAutoStartCountdownSec(null);
                        }
                      }}
                      title="Automatically wait 3s and launch the 4-beat count-in whenever a new BPM test loads"
                      className={`rounded-lg border px-2 py-1 text-[11px] font-mono transition-colors ${
                        settings.autoStartTempo
                          ? 'border-[#e2b714]/50 bg-[#e2b714]/15 text-[#e2b714] font-semibold'
                          : 'border-[#323745] bg-[#181a20] text-[#7b8090] hover:text-[#e2e4e9]'
                      }`}
                    >
                      auto-start (3s)
                    </button>

                    {tempoPhase === 'idle' ? (
                      autoStartCountdownSec !== null ? (
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-lg bg-[#e2b714]/20 border border-[#e2b714]/50 px-2.5 py-1 font-mono text-[11px] font-bold text-[#e2b714]">
                            Starting in {autoStartCountdownSec}s → count-in
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAutoStartTrigger(0);
                              setAutoStartCountdownSec(null);
                            }}
                            className="rounded-lg border border-[#323745] bg-[#181a20] px-2 py-1 text-[11px] text-[#9ba1b0] hover:text-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void startTempoRun()}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#e2b714] px-2.5 py-1 font-sans text-xs font-bold text-[#181a20] hover:bg-[#f0c72c]"
                          >
                            <Play className="h-3 w-3" /> Now
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void startTempoRun()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#e2b714] px-3.5 py-1.5 font-sans text-xs font-bold text-[#181a20] hover:bg-[#f0c72c] transition-colors"
                        >
                          <Play className="h-3.5 w-3.5" /> Start Flow Run (Space)
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAutoStartTrigger(0);
                          setAutoStartCountdownSec(null);
                          stopTempoLoop();
                          sheetRef.current?.resetAllColors();
                          sheetRef.current?.moveCursorToEvent(0);
                          setCurrentEventIdx(0);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-1.5 font-sans text-xs font-semibold text-red-300 hover:bg-red-500/25"
                      >
                        <Square className="h-3 w-3" /> Stop (Space)
                      </button>
                    )}
                  </>
                )}
                {renderExitZenButton()}
              </div>
            </div>

            {/* Dedicated fixed-height live timing strip so feedback badges never wrap or bounce the Zen HUD */}
            {!solvedTempo.isWaitMode && (
              <div className="flex h-7 items-center justify-between gap-2 overflow-hidden rounded-lg border border-[#282c37] bg-[#1a1d24] px-3 text-xs font-mono whitespace-nowrap">
                <span className="text-[11px] text-[#7b8090] truncate">
                  {tempoPhase === 'countin'
                    ? 'Count-in — prepare Beat 1'
                    : tempoPhase === 'playing'
                      ? `Flow lock · ${solvedTempo.bpm} BPM`
                      : `Ready · ${solvedTempo.bpm} BPM`}
                </span>
                <div className="flex shrink-0 items-center justify-end">
                  {tempoPhase === 'countin' && countInBeatDisplay !== null ? (
                    <span className="rounded bg-[#e2b714] px-2.5 py-0.5 font-bold text-[#181a20] animate-pulse">
                      COUNT-IN: {countInBeatDisplay}
                    </span>
                  ) : tempoPhase === 'playing' && liveTempoFeedback ? (
                    <span
                      className={`rounded px-2 py-0.5 font-bold tabular-nums ${
                        liveTempoFeedback.tone === 'hit'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : liveTempoFeedback.tone === 'warn'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {liveTempoFeedback.text}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#555a66]">
                      {tempoPhase === 'playing' ? 'On beat…' : 'Press Start or Space'}
                    </span>
                  )}
                </div>
              </div>
            )}

            {midiAudioHint && audioState !== 'running' && settings.synthEnabled && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e2b714]/40 bg-[#e2b714]/10 px-3.5 py-2 text-xs text-[#f6dc76]">
                <span>
                  Browser sound is locked until your first click (Chrome blocks audio on MIDI-only input).
                </span>
                <button
                  type="button"
                  onClick={() => void audioEngine.ensureStarted()}
                  className="rounded-md bg-[#e2b714] px-2.5 py-1 font-semibold text-[#181a20] hover:bg-[#f0c72c]"
                >
                  Enable Sound
                </button>
              </div>
            )}

            {quoteRangeNotice && modeKind === 'quotes' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
                <span>{quoteRangeNotice}</span>
                <div className="flex items-center gap-1.5">
                  {wordsConfig.staff === 'grand' && (
                    <button
                      type="button"
                      onClick={() => applySharedStaffOrRange({ staff: 'treble' })}
                      className="rounded-md bg-[#e2b714] px-2 py-0.5 font-semibold text-[#181a20]"
                    >
                      Switch to Treble
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => applySharedStaffOrRange({ range: 'full' })}
                    className="rounded-md border border-amber-400/40 px-2 py-0.5 text-amber-100 hover:bg-amber-500/20"
                  >
                    Use Full Range
                  </button>
                </div>
              </div>
            )}

            {/* Sheet Music Canvas */}
            <SheetDisplay
              ref={sheetRef}
              score={activeScore}
              sheetTheme={settings.sheetTheme}
              zoom={zoom}
              playedNotes={isPreviewing ? EMPTY_PLAYED_NOTES : playedSheetNotes}
              activeEventIndex={
                !isPreviewing &&
                ((solvedTempo.isWaitMode &&
                  practiceMode !== 'training' &&
                  settings.showKeyHints) ||
                  playedSheetNotes.length > 0)
                  ? currentEventIdx
                  : undefined
              }
              showNoteHints={
                solvedTempo.isWaitMode &&
                practiceMode !== 'training' &&
                settings.showKeyHints
              }
              isAudioPlaying={isPreviewing || tempoPhase !== 'idle'}
            />

            {/* Optional Virtual Keyboard Monitor */}
            {settings.showVirtualKeyboard && (
              <div className="pt-1">
                <VirtualKeyboard
                  activeMidiNotes={isPreviewing ? previewMidiNotes : heldMidiNotes}
                  targetMidiNotes={
                    solvedTempo.isWaitMode &&
                    practiceMode !== 'training' &&
                    settings.showKeyHints
                      ? targetMidiSet
                      : new Set()
                  }
                  errorMidiNote={null}
                  errorMidiNotes={flashErrorMidis}
                  startMidi={keyboardBounds.startMidi}
                  endMidi={keyboardBounds.endMidi}
                  rangeMode={activeRange}
                  qwertyEnabled={settings.qwertyEnabled}
                  onNoteOn={(midi) =>
                    handleNoteInput('noteon', midi, 95, performance.now(), 'virtual')
                  }
                  onNoteOff={(midi) =>
                    handleNoteInput('noteoff', midi, 0, performance.now(), 'virtual')
                  }
                />
              </div>
            )}

            {/* Minimal footer shortcuts */}
            <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-[11px] font-mono text-[#646669]">
              <span>
                <kbd className="rounded bg-[#262a34] px-1.5 py-0.5 text-[#9ba1b0]">
                  Esc
                </kbd>{' '}
                or{' '}
                <kbd className="rounded bg-[#262a34] px-1.5 py-0.5 text-[#9ba1b0]">
                  Tab
                </kbd>{' '}
                new test
              </span>
              {!solvedTempo.isWaitMode && (
                <span>
                  <kbd className="rounded bg-[#262a34] px-1.5 py-0.5 text-[#9ba1b0]">
                    Space
                  </kbd>{' '}
                  start/stop flow clock
                </span>
              )}
              {settings.restartMidiNote !== null && (
                <span>
                  MIDI restart:{' '}
                  <strong className="text-[#e2b714]">
                    {Midi.midiToNoteName(settings.restartMidiNote, { sharps: true })}
                  </strong>
                </span>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      <TelemetryModal
        open={telemetryOpen}
        onClose={() => setTelemetryOpen(false)}
        runs={runs}
        waitLogs={waitLogs}
        practiceStats={practiceStats}
        customPieces={customPieces}
        settings={settings}
        modeKind={modeKind}
        wordsConfig={wordsConfig}
        quotesConfig={quotesConfig}
        repoSyncStatus={repoSyncStatus}
        onApplyAudioOffset={(offsetMs) => {
          updateSettings({ calibrationOffsetMs: offsetMs });
        }}
        onImportBackup={async (payload) => {
          await importBackupData(payload);
          const [restoredRuns, restoredLogs, restoredPieces, restoredStats] =
            await Promise.all([
              getAllRuns(),
              getAllWaitLogs(),
              getCustomPieces(),
              loadPracticeStats(),
            ]);
          setRuns(restoredRuns.length > 0 || payload.runs.length === 0 ? restoredRuns : payload.runs);
          setWaitLogs(
            restoredLogs.length > 0 || payload.waitLogs.length === 0
              ? restoredLogs
              : payload.waitLogs
          );
          setCustomPieces(
            restoredPieces.length > 0 || payload.customPieces.length === 0
              ? restoredPieces
              : payload.customPieces
          );
          setPracticeStats(
            restoredStats.testsStarted > 0 ||
              restoredStats.testsFinished > 0 ||
              restoredStats.totalPracticeMs > 0
              ? restoredStats
              : payload.practiceStats
          );
          if (payload.preferences?.settings) {
            setSettings({ ...DEFAULT_APP_SETTINGS, ...payload.preferences.settings });
          }
          if (payload.preferences?.wordsConfig) {
            setWordsConfig({ ...DEFAULT_WORDS_CONFIG, ...payload.preferences.wordsConfig });
          }
          if (payload.preferences?.quotesConfig) {
            setQuotesConfig({ ...DEFAULT_QUOTES_CONFIG, ...payload.preferences.quotesConfig });
          }
          if (payload.preferences?.modeKind) {
            setModeKind(payload.preferences.modeKind);
          }
        }}
        onClearHistory={async () => {
          await clearTelemetryHistory();
          setRuns([]);
          setWaitLogs([]);
          setPracticeStats(DEFAULT_PRACTICE_STATS);
          testStartedFlagRef.current = false;
          lastActiveTickRef.current = null;
        }}
      />

      <CorpusLibraryModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        pieces={allPieces}
        selectedPieceId={quotesConfig.pieceId}
        weightParams={activeWeightParams}
        powerMeanP={settings.powerMeanP}
        onSelectPiece={(pieceId) => {
          applyQuotesChange({ pieceId });
        }}
        onImportPiece={async (piece) => {
          await saveCustomPiece(piece);
          setCustomPieces((prev) => [...prev, piece]);
        }}
        onDeletePiece={async (id) => {
          await deleteCustomPiece(id);
          setCustomPieces((prev) => prev.filter((p) => p.id !== id));
          if (quotesConfig.pieceId === id) {
            setQuotesConfig((prev) => ({ ...prev, pieceId: 'random' }));
          }
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        devices={midiDevices}
        midiDiagnostics={midiDiagnostics}
        selectedMidiInputId={selectedMidiInputId}
        onSelectMidiInput={(id) => {
          setSelectedMidiInputId(id);
          midiService.setSelectedInputId(id);
        }}
        onReconnectMidi={async () => {
          const res = await midiService.connect();
          if (res.ok) {
            setMidiDevices(res.devices);
            setMidiError(null);
          } else if (res.error) {
            setMidiError(res.error);
          }
        }}
        onUpdateSettings={updateSettings}
      />

      <GuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onApplyBeginnerPreset={applyBeginnerPreset}
        initialTab={guideTab}
      />

      <RoadmapModal
        open={roadmapOpen}
        onClose={() => setRoadmapOpen(false)}
        runs={runs}
        activeStageId={activeRoadmapStageId}
        onStartStage={applyRoadmapStage}
        onClearActiveStage={enterTempoMode}
      />
    </div>
  );
}

export default App;
