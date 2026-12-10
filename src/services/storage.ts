import { openDB, DBSchema, IDBPDatabase } from 'idb';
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

export const DEFAULT_PRACTICE_STATS: PracticeTelemetryStats = {
  totalPracticeMs: 0,
  testsStarted: 0,
  testsFinished: 0,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  wTarget: 0, // Legacy difficulty weight reference
  targetBpm: 0, // Starts at 0 -> Wait Mode detent
  lockOriginalTempo: false,
  manualOverdrive: false,
  autoScale: false,
  consecutiveHighRuns: 0,
  useCalibratedWeights: false,
  calibratedWeights: null,
  chordGraceMs: 300,
  missPenaltyLambdaMs: 300,
  latencyCapTMaxMs: 5000,
  powerMeanP: 2.5,
  matchWindowMs: 175,
  extraNoteGamma: 0.5,
  calibrationOffsetMs: 0,
  synthEnabled: true,
  pianoVoice: 'concert-grand',
  metronomeEnabled: true,
  autoStartTempo: false,
  sheetTheme: 'dark',
  showVirtualKeyboard: true,
  qwertyEnabled: false,
  showKeyHints: false,
  showWeightOverlay: false,
  restartMidiNote: null,
  restartMidiCC: null,
};

export const DEFAULT_WORDS_CONFIG: WordsConfig = {
  pattern: 'mixed',
  staff: 'grand',
  keyPool: 'all12',
  lockedKeyFifths: 0,
  lockedMode: 'major',
  range: 'full',
  accidentals: false,
  inversions: true,
  rhythms: false,
  measures: 4,
};

export const DEFAULT_QUOTES_CONFIG: QuotesConfig = {
  pieceId: 'random',
  sliceMeasures: 4,
  randomSlice: true,
  randomKey: false,
  randomKeyPool: 'all12',
  fixedKeyFifths: null,
};

interface MonkeychordDB extends DBSchema {
  kv: {
    key: string;
    value: unknown;
  };
  waitLogs: {
    key: number;
    value: WaitEventLog;
    indexes: { 'by-timestamp': number };
  };
  runs: {
    key: number;
    value: TempoRunSummary;
    indexes: { 'by-timestamp': number };
  };
  customPieces: {
    key: string;
    value: CorpusPiece;
  };
}

let dbPromise: Promise<IDBPDatabase<MonkeychordDB>> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function getDb(): Promise<IDBPDatabase<MonkeychordDB>> {
  if (!hasIndexedDb()) {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (!dbPromise) {
    dbPromise = openDB<MonkeychordDB>('monkeychord-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
        if (!db.objectStoreNames.contains('waitLogs')) {
          const store = db.createObjectStore('waitLogs', {
            keyPath: 'id',
            autoIncrement: true,
          });
          store.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('runs')) {
          const store = db.createObjectStore('runs', {
            keyPath: 'id',
            autoIncrement: true,
          });
          store.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('customPieces')) {
          db.createObjectStore('customPieces', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function loadPreferences(): Promise<{
  settings: AppSettings;
  modeKind: TestModeKind;
  wordsConfig: WordsConfig;
  quotesConfig: QuotesConfig;
}> {
  try {
    const db = await getDb();
    const [savedSettings, savedMode, savedWords, savedQuotes] = await Promise.all([
      db.get('kv', 'settings'),
      db.get('kv', 'modeKind'),
      db.get('kv', 'wordsConfig'),
      db.get('kv', 'quotesConfig'),
    ]);
    return {
      settings: {
        ...DEFAULT_APP_SETTINGS,
        ...((savedSettings as Partial<AppSettings> | undefined) ?? {}),
      },
      modeKind: (savedMode as TestModeKind | undefined) ?? 'words',
      wordsConfig: {
        ...DEFAULT_WORDS_CONFIG,
        ...((savedWords as Partial<WordsConfig> | undefined) ?? {}),
      },
      quotesConfig: {
        ...DEFAULT_QUOTES_CONFIG,
        ...((savedQuotes as Partial<QuotesConfig> | undefined) ?? {}),
      },
    };
  } catch {
    return {
      settings: DEFAULT_APP_SETTINGS,
      modeKind: 'words',
      wordsConfig: DEFAULT_WORDS_CONFIG,
      quotesConfig: DEFAULT_QUOTES_CONFIG,
    };
  }
}

export async function loadPracticeStats(): Promise<PracticeTelemetryStats> {
  if (!hasIndexedDb()) return { ...DEFAULT_PRACTICE_STATS };
  try {
    const db = await getDb();
    const saved = (await db.get('kv', 'practiceStats')) as
      | Partial<PracticeTelemetryStats>
      | undefined;
    return {
      ...DEFAULT_PRACTICE_STATS,
      ...(saved ?? {}),
    };
  } catch {
    return { ...DEFAULT_PRACTICE_STATS };
  }
}

export async function savePracticeStats(stats: PracticeTelemetryStats): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await getDb();
    await db.put('kv', stats, 'practiceStats');
  } catch {
    // Ignore storage quota/availability errors
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await getDb();
    await db.put('kv', settings, 'settings');
  } catch {
    // Ignore storage quota/availability errors
  }
}

export async function saveTestConfig(
  modeKind: TestModeKind,
  wordsConfig: WordsConfig,
  quotesConfig: QuotesConfig
): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await getDb();
    await Promise.all([
      db.put('kv', modeKind, 'modeKind'),
      db.put('kv', wordsConfig, 'wordsConfig'),
      db.put('kv', quotesConfig, 'quotesConfig'),
    ]);
  } catch {
    // Ignore storage quota/availability errors
  }
}

export async function appendWaitLogs(logs: Array<Omit<WaitEventLog, 'id'>>): Promise<void> {
  if (logs.length === 0 || !hasIndexedDb()) return;
  try {
    const db = await getDb();
    const tx = db.transaction('waitLogs', 'readwrite');
    for (const log of logs) {
      await tx.store.add(log as WaitEventLog);
    }
    await tx.done;
  } catch {
    // Ignore
  }
}

export async function getAllWaitLogs(): Promise<WaitEventLog[]> {
  if (!hasIndexedDb()) return [];
  try {
    const db = await getDb();
    return await db.getAll('waitLogs');
  } catch {
    return [];
  }
}

export async function appendRunSummary(run: Omit<TempoRunSummary, 'id'>): Promise<number> {
  if (!hasIndexedDb()) return Date.now();
  try {
    const db = await getDb();
    return await db.add('runs', run as TempoRunSummary);
  } catch {
    return Date.now();
  }
}

export async function getAllRuns(): Promise<TempoRunSummary[]> {
  if (!hasIndexedDb()) return [];
  try {
    const db = await getDb();
    const runs = await db.getAll('runs');
    return runs.sort((a, b) => a.timestamp - b.timestamp);
  } catch {
    return [];
  }
}

export async function saveCustomPiece(piece: CorpusPiece): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await getDb();
    await db.put('customPieces', piece);
  } catch {
    // Ignore
  }
}

export async function deleteCustomPiece(id: string): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await getDb();
    await db.delete('customPieces', id);
  } catch {
    // Ignore
  }
}

export async function getCustomPieces(): Promise<CorpusPiece[]> {
  if (!hasIndexedDb()) return [];
  try {
    const db = await getDb();
    return await db.getAll('customPieces');
  } catch {
    return [];
  }
}

export async function clearTelemetryHistory(): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await getDb();
    await Promise.all([
      db.clear('waitLogs'),
      db.clear('runs'),
      db.put('kv', DEFAULT_PRACTICE_STATS, 'practiceStats'),
    ]);
  } catch {
    // Ignore
  }
}

export interface MonkeychordBackupPayload {
  app: 'monkeychord';
  version: 1;
  exportedAt: string;
  practiceStats: PracticeTelemetryStats;
  runs: TempoRunSummary[];
  waitLogs: WaitEventLog[];
  customPieces: CorpusPiece[];
  preferences?: {
    settings?: Partial<AppSettings>;
    modeKind?: TestModeKind;
    wordsConfig?: Partial<WordsConfig>;
    quotesConfig?: Partial<QuotesConfig>;
  };
}

export function buildBackupPayload(input: {
  practiceStats: PracticeTelemetryStats;
  runs: TempoRunSummary[];
  waitLogs: WaitEventLog[];
  customPieces: CorpusPiece[];
  settings?: AppSettings;
  modeKind?: TestModeKind;
  wordsConfig?: WordsConfig;
  quotesConfig?: QuotesConfig;
}): MonkeychordBackupPayload {
  return {
    app: 'monkeychord',
    version: 1,
    exportedAt: new Date().toISOString(),
    practiceStats: { ...DEFAULT_PRACTICE_STATS, ...input.practiceStats },
    runs: [...input.runs].sort((a, b) => a.timestamp - b.timestamp),
    waitLogs: [...input.waitLogs].sort((a, b) => a.timestamp - b.timestamp),
    customPieces: [...input.customPieces],
    preferences: {
      settings: input.settings ? { ...input.settings } : undefined,
      modeKind: input.modeKind,
      wordsConfig: input.wordsConfig ? { ...input.wordsConfig } : undefined,
      quotesConfig: input.quotesConfig ? { ...input.quotesConfig } : undefined,
    },
  };
}

export function parseBackupPayload(rawJson: string): MonkeychordBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file must contain a JSON object.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'monkeychord') {
    throw new Error('This file does not look like a Monkeychord progress backup.');
  }
  if (!Array.isArray(obj.runs) || !Array.isArray(obj.waitLogs)) {
    throw new Error('Backup file is missing runs or waitLogs arrays.');
  }
  const rawStats =
    obj.practiceStats && typeof obj.practiceStats === 'object'
      ? (obj.practiceStats as Partial<PracticeTelemetryStats>)
      : {};
  const customPieces = Array.isArray(obj.customPieces)
    ? (obj.customPieces as CorpusPiece[]).filter(
        (p) => p && typeof p.id === 'string' && typeof p.musicXml === 'string'
      )
    : [];

  const runs = [...(obj.runs as TempoRunSummary[])].sort(
    (a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0)
  );
  const waitLogs = [...(obj.waitLogs as WaitEventLog[])].sort(
    (a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0)
  );

  const prefsObj =
    obj.preferences && typeof obj.preferences === 'object'
      ? (obj.preferences as MonkeychordBackupPayload['preferences'])
      : undefined;

  return {
    app: 'monkeychord',
    version: 1,
    exportedAt:
      typeof obj.exportedAt === 'string'
        ? obj.exportedAt
        : new Date().toISOString(),
    practiceStats: {
      totalPracticeMs: Number(rawStats.totalPracticeMs) || 0,
      testsStarted: Number(rawStats.testsStarted) || 0,
      testsFinished: Number(rawStats.testsFinished) || 0,
    },
    runs,
    waitLogs,
    customPieces,
    preferences: prefsObj,
  };
}

export async function importBackupData(
  payload: MonkeychordBackupPayload
): Promise<void> {
  if (!hasIndexedDb()) return;
  const db = await getDb();

  await Promise.all([
    db.clear('runs'),
    db.clear('waitLogs'),
    db.clear('customPieces'),
  ]);

  if (payload.runs.length > 0) {
    const txRuns = db.transaction('runs', 'readwrite');
    for (const r of payload.runs) {
      const { id: _ignoreId, ...rest } = r;
      await txRuns.store.add(rest as TempoRunSummary);
    }
    await txRuns.done;
  }

  if (payload.waitLogs.length > 0) {
    const txLogs = db.transaction('waitLogs', 'readwrite');
    for (const l of payload.waitLogs) {
      const { id: _ignoreId, ...rest } = l;
      await txLogs.store.add(rest as WaitEventLog);
    }
    await txLogs.done;
  }

  if (payload.customPieces.length > 0) {
    const txPieces = db.transaction('customPieces', 'readwrite');
    for (const p of payload.customPieces) {
      await txPieces.store.put({ ...p, isBuiltIn: false });
    }
    await txPieces.done;
  }

  await db.put('kv', payload.practiceStats, 'practiceStats');

  if (payload.preferences?.settings) {
    await db.put(
      'kv',
      { ...DEFAULT_APP_SETTINGS, ...payload.preferences.settings },
      'settings'
    );
  }
  if (payload.preferences?.modeKind) {
    await db.put('kv', payload.preferences.modeKind, 'modeKind');
  }
  if (payload.preferences?.wordsConfig) {
    await db.put(
      'kv',
      { ...DEFAULT_WORDS_CONFIG, ...payload.preferences.wordsConfig },
      'wordsConfig'
    );
  }
  if (payload.preferences?.quotesConfig) {
    await db.put(
      'kv',
      { ...DEFAULT_QUOTES_CONFIG, ...payload.preferences.quotesConfig },
      'quotesConfig'
    );
  }
}

export function shouldPreferRepoBackup(
  localRunsCount: number,
  localStats: PracticeTelemetryStats,
  repoPayload: MonkeychordBackupPayload | null
): boolean {
  if (!repoPayload) return false;
  if (repoPayload.runs.length > localRunsCount) return true;
  if (repoPayload.runs.length < localRunsCount) return false;
  if (repoPayload.practiceStats.totalPracticeMs > localStats.totalPracticeMs) {
    return true;
  }
  if (repoPayload.practiceStats.testsFinished > localStats.testsFinished) {
    return true;
  }
  return false;
}

export async function fetchRepoProgress(): Promise<MonkeychordBackupPayload | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch('/api/progress', { cache: 'no-store' });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      ok?: boolean;
      payload?: unknown;
    };
    if (!json.ok || !json.payload) return null;
    return parseBackupPayload(JSON.stringify(json.payload));
  } catch {
    return null;
  }
}

export async function pushRepoProgress(
  payload: MonkeychordBackupPayload
): Promise<boolean> {
  if (typeof fetch !== 'function') return false;
  try {
    const res = await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}
