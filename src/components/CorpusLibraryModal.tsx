import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Music,
  Play,
  Search,
  Shuffle,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { parseMusicXml, unpackMusicXmlFile } from '../core/musicxmlParser';
import { analyzeScoreDifficulty, DEFAULT_WEIGHT_PARAMS } from '../core/difficultyEngine';
import { CORE_SKILLS } from '../core/roadmap';
import {
  CoreSkillId,
  CorpusDifficultyTier,
  CorpusFolderId,
  CorpusPiece,
  WeightParams,
} from '../core/types';
import {
  CORPUS_FOLDERS,
  DIFFICULTY_TIER_META,
  enrichCorpusPiece,
} from '../corpus/corpusFolders';

interface CorpusLibraryModalProps {
  open: boolean;
  onClose: () => void;
  pieces: CorpusPiece[];
  selectedPieceId: string;
  weightParams: WeightParams;
  powerMeanP: number;
  onSelectPiece: (pieceId: string) => void;
  onImportPiece: (piece: CorpusPiece) => Promise<void>;
  onDeletePiece: (id: string) => Promise<void>;
}

type SortMode = 'diff-asc' | 'diff-desc' | 'title-asc' | 'bpm-asc';

const SKILL_BY_ID = new Map(CORE_SKILLS.map((s) => [s.id, s]));

function isDefaultWeights(w: WeightParams, powerMeanP: number): boolean {
  return (
    Math.abs(powerMeanP - 2.5) < 1e-4 &&
    Math.abs(w.polyphony - DEFAULT_WEIGHT_PARAMS.polyphony) < 1e-4 &&
    Math.abs(w.bothHands - DEFAULT_WEIGHT_PARAMS.bothHands) < 1e-4 &&
    Math.abs(w.accidental - DEFAULT_WEIGHT_PARAMS.accidental) < 1e-4 &&
    Math.abs(w.leap - DEFAULT_WEIGHT_PARAMS.leap) < 1e-4
  );
}

export const CorpusLibraryModal: React.FC<CorpusLibraryModalProps> = ({
  open,
  onClose,
  pieces,
  selectedPieceId,
  weightParams,
  powerMeanP,
  onSelectPiece,
  onImportPiece,
  onDeletePiece,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [activeFolder, setActiveFolder] = useState<CorpusFolderId | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<CorpusDifficultyTier | 'all'>('all');
  const [skillFilter, setSkillFilter] = useState<CoreSkillId | 'all'>('all');
  const [fullOnly, setFullOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('diff-asc');
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});

  const enrichedPieces = useMemo(
    () => pieces.map((p) => enrichCorpusPiece(p)),
    [pieces]
  );

  // Compute live W_beat map (uses precomputed W_beat at default weights, or custom-calibrated weights)
  const wBeatMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!open) return map;
    const useCached = isDefaultWeights(weightParams, powerMeanP);
    for (const p of enrichedPieces) {
      if (useCached && typeof p.wBeat === 'number') {
        map.set(p.id, p.wBeat);
        continue;
      }
      try {
        const parsed = parseMusicXml(p.musicXml, p.title);
        const analysis = analyzeScoreDifficulty(
          parsed,
          weightParams ?? DEFAULT_WEIGHT_PARAMS,
          powerMeanP
        );
        map.set(p.id, analysis.wBeat);
      } catch {
        // leave unmapped
      }
    }
    return map;
  }, [open, enrichedPieces, weightParams, powerMeanP]);

  // Folder counts from all enriched pieces
  const folderCounts = useMemo(() => {
    const counts: Record<CorpusFolderId, number> = {
      'method-etudes': 0,
      'baroque-classical': 0,
      'romantic-lyric': 0,
      'video-games': 0,
      'film-anime': 0,
      'jazz-rag-blues': 0,
      custom: 0,
    };
    for (const p of enrichedPieces) {
      const f = p.folder ?? 'baroque-classical';
      counts[f] = (counts[f] ?? 0) + 1;
    }
    return counts;
  }, [enrichedPieces]);

  const filteredPieces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = enrichedPieces.filter((p) => {
      if (activeFolder !== 'all' && p.folder !== activeFolder) return false;
      if (tierFilter !== 'all' && p.difficultyTier !== tierFilter) return false;
      if (fullOnly && !p.isFullScore) return false;
      if (skillFilter !== 'all' && !(p.skills ?? []).includes(skillFilter)) {
        return false;
      }
      if (!q) return true;
      const skillText = (p.skills ?? [])
        .map((id) => SKILL_BY_ID.get(id)?.label ?? id)
        .join(' ');
      const haystack = [
        p.title,
        p.composer,
        p.keyName,
        p.difficultyLabel,
        p.difficultyTierLabel ?? '',
        p.practiceSummary ?? '',
        ...(p.focusTags ?? []),
        skillText,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    list.sort((a, b) => {
      if (sortMode === 'diff-asc') {
        const d = (a.difficultyScore ?? 50) - (b.difficultyScore ?? 50);
        return d !== 0 ? d : a.title.localeCompare(b.title);
      }
      if (sortMode === 'diff-desc') {
        const d = (b.difficultyScore ?? 50) - (a.difficultyScore ?? 50);
        return d !== 0 ? d : a.title.localeCompare(b.title);
      }
      if (sortMode === 'bpm-asc') {
        const d = a.nativeBpm - b.nativeBpm;
        return d !== 0 ? d : a.title.localeCompare(b.title);
      }
      return a.title.localeCompare(b.title);
    });

    return list;
  }, [enrichedPieces, activeFolder, tierFilter, fullOnly, skillFilter, searchQuery, sortMode]);

  const groupedFolders = useMemo(() => {
    const foldersToShow =
      activeFolder === 'all'
        ? CORPUS_FOLDERS.filter(
            (f) => f.id !== 'custom' || folderCounts.custom > 0
          )
        : CORPUS_FOLDERS.filter((f) => f.id === activeFolder);

    return foldersToShow
      .map((folder) => {
        const items = filteredPieces.filter((p) => p.folder === folder.id);
        const tiers = items
          .map((i) => i.difficultyTier ?? 2)
          .filter((t) => t >= 1);
        const minTier = tiers.length > 0 ? Math.min(...tiers) : null;
        const maxTier = tiers.length > 0 ? Math.max(...tiers) : null;
        return { folder, items, minTier, maxTier };
      })
      .filter((g) => g.items.length > 0 || activeFolder === g.folder.id);
  }, [activeFolder, filteredPieces, folderCounts.custom]);

  if (!open) return null;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImportError(null);
    for (const file of Array.from(files)) {
      try {
        const xml = await unpackMusicXmlFile(file);
        const parsed = parseMusicXml(
          xml,
          file.name.replace(/\.(musicxml|xml|mxl)$/i, '')
        );
        if (parsed.events.length === 0) {
          throw new Error(`"${file.name}" has no pitched note events.`);
        }
        const firstM = parsed.measures[0];
        const piece: CorpusPiece = enrichCorpusPiece({
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: parsed.title,
          composer: parsed.composer ?? 'Imported MusicXML',
          difficultyLabel: 'Custom Import',
          folder: 'custom',
          keyName: firstM?.keyName ?? 'C Major',
          timeSignature: firstM ? `${firstM.beats}/${firstM.beatType}` : '4/4',
          nativeBpm: parsed.nativeBpm,
          measuresCount: parsed.totalMeasures,
          musicXml: xml,
          isBuiltIn: false,
        });
        await onImportPiece(piece);
        setActiveFolder('custom');
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : `Failed to import ${file.name}`
        );
      }
    }
  };

  const toggleFolderCollapsed = (id: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[#323745] bg-[#1e2028] p-6 shadow-2xl">
        {/* Modal Header */}
        <div className="mb-4 flex items-center justify-between border-b border-[#2c313d] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#e2e4e9]">
                Quotes Library (MusicXML Corpus)
              </h2>
              <span className="rounded-md bg-[#242834] px-2 py-0.5 font-mono text-[11px] text-[#e2b714]">
                {enrichedPieces.length} pieces
              </span>
            </div>
            <p className="text-xs text-[#7b8090]">
              Organized by repertoire folder with calibrated difficulty levels (Lvl 1–5) and sight-reading skills used in each piece
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close library"
            className="rounded-lg p-1.5 text-[#7b8090] hover:bg-[#2a2e39] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Folder Navigation Tabs */}
        <div className="mb-4 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveFolder('all')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeFolder === 'all'
                ? 'border-[#e2b714] bg-[#e2b714]/15 text-[#e2b714]'
                : 'border-[#2c313d] bg-[#171920] text-[#9ba1b0] hover:border-[#3f4556] hover:text-white'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>All Folders</span>
            <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px]">
              {enrichedPieces.length}
            </span>
          </button>

          {CORPUS_FOLDERS.filter(
            (f) => f.id !== 'custom' || folderCounts.custom > 0
          ).map((f) => {
            const count = folderCounts[f.id] ?? 0;
            const active = activeFolder === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFolder(f.id)}
                title={f.description}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#e2b714] bg-[#e2b714]/15 text-[#e2b714]'
                    : 'border-[#2c313d] bg-[#171920] text-[#9ba1b0] hover:border-[#3f4556] hover:text-white'
                }`}
              >
                <Folder className="h-3.5 w-3.5" />
                <span>{f.shortLabel}</span>
                <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search, Difficulty Tier, Skill Filter & Sort Toolbar */}
        <div className="mb-4 flex flex-col gap-2.5 rounded-xl border border-[#2c313d] bg-[#171920] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex min-w-[200px] flex-1 items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#7b8090]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, composer, key, tag, or skill..."
                className="w-full rounded-lg border border-[#323745] bg-[#1e2028] py-1.5 pl-8 pr-3 text-xs text-[#e2e4e9] placeholder-[#646669] focus:border-[#e2b714] focus:outline-none"
              />
            </label>

            <select
              aria-label="Filter by skill"
              value={skillFilter}
              onChange={(e) =>
                setSkillFilter(e.target.value as CoreSkillId | 'all')
              }
              className="rounded-lg border border-[#323745] bg-[#1e2028] px-2.5 py-1.5 text-xs text-[#e2e4e9]"
            >
              <option value="all">Skill: All Core Skills</option>
              {CORE_SKILLS.filter((s) => s.id !== 'cold-repertoire').map((sk) => (
                <option key={sk.id} value={sk.id}>
                  Skill: {sk.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort corpus pieces"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="rounded-lg border border-[#323745] bg-[#1e2028] px-2.5 py-1.5 text-xs text-[#e2e4e9]"
            >
              <option value="diff-asc">Sort: Easiest → Hardest</option>
              <option value="diff-desc">Sort: Hardest → Easiest</option>
              <option value="title-asc">Sort: Title (A–Z)</option>
              <option value="bpm-asc">Sort: Tempo (Slow → Fast)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[11px] text-[#7b8090]">Difficulty:</span>
              <button
                type="button"
                onClick={() => setTierFilter('all')}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  tierFilter === 'all'
                    ? 'bg-[#e2b714]/20 text-[#e2b714]'
                    : 'bg-[#242834] text-[#9ba1b0] hover:text-white'
                }`}
              >
                All Levels
              </button>
              {([1, 2, 3, 4, 5] as CorpusDifficultyTier[]).map((tier) => {
                const meta = DIFFICULTY_TIER_META[tier];
                const active = tierFilter === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(active ? 'all' : tier)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      active
                        ? meta.badgeClass
                        : 'border-transparent bg-[#242834] text-[#9ba1b0] hover:text-white'
                    }`}
                  >
                    {meta.badgeText}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFullOnly((v) => !v)}
                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  fullOnly
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                    : 'border-[#323745] bg-[#242834] text-[#9ba1b0] hover:text-white'
                }`}
              >
                Full Scores Only ({enrichedPieces.filter((p) => p.isFullScore).length})
              </button>
              <span className="font-mono text-[11px] text-[#7b8090]">
                Showing {filteredPieces.length} of {enrichedPieces.length}
              </span>
            </div>
          </div>
        </div>

        {/* Dropzone (compact strip) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`mb-5 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 transition-colors ${
            dragging
              ? 'border-[#e2b714] bg-[#e2b714]/10'
              : 'border-[#343947] bg-[#171920] hover:border-[#e2b714]/60'
          }`}
        >
          <div className="flex items-center gap-3">
            <Upload className="h-5 w-5 shrink-0 text-[#e2b714]" />
            <div>
              <p className="text-xs font-medium text-[#e2e4e9]">
                Drop MusicXML (.musicxml, .xml, .mxl) files here or click to import
              </p>
              <p className="text-[11px] text-[#7b8090]">
                Imported scores are auto-analyzed for difficulty level & skills and saved into your Imported folder
              </p>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".musicxml,.xml,.mxl"
            className="hidden"
            onChange={(e) => void handleFiles(e.target.files)}
          />
        </div>

        {importError && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
            {importError}
          </div>
        )}

        {/* Folder Sections */}
        {groupedFolders.length === 0 ? (
          <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-8 text-center">
            <p className="text-sm font-medium text-[#e2e4e9]">
              No pieces match the current folder/difficulty/skill filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFolder('all');
                setTierFilter('all');
                setSkillFilter('all');
                setSearchQuery('');
              }}
              className="mt-3 rounded-lg bg-[#e2b714]/15 px-3 py-1.5 text-xs font-semibold text-[#e2b714] hover:bg-[#e2b714]/25"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedFolders.map(({ folder, items, minTier, maxTier }) => {
              const isCollapsed =
                activeFolder === 'all' && Boolean(collapsedFolders[folder.id]);
              const isFolderShuffling =
                selectedPieceId === `folder:${folder.id}`;
              const tierRangeLabel =
                minTier !== null && maxTier !== null
                  ? minTier === maxTier
                    ? `Lvl ${minTier}`
                    : `Lvl ${minTier}–${maxTier}`
                  : null;

              return (
                <section
                  key={folder.id}
                  className="rounded-xl border border-[#2c313d] bg-[#181a22] overflow-hidden"
                >
                  {/* Folder Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262a35] bg-[#14161c] px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        activeFolder === 'all' &&
                        toggleFolderCollapsed(folder.id)
                      }
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      {activeFolder === 'all' ? (
                        isCollapsed ? (
                          <ChevronRight className="h-4 w-4 shrink-0 text-[#7b8090]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-[#e2b714]" />
                        )
                      ) : (
                        <FolderOpen className="h-4 w-4 shrink-0 text-[#e2b714]" />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#e2e4e9]">
                            {folder.label}
                          </h3>
                          <span className="rounded bg-[#242834] px-2 py-0.5 font-mono text-[10px] text-[#9ba1b0]">
                            {items.length}{' '}
                            {items.length === 1 ? 'piece' : 'pieces'}
                          </span>
                          {tierRangeLabel && (
                            <span className="rounded bg-[#242834] px-2 py-0.5 font-mono text-[10px] text-[#e2b714]">
                              {tierRangeLabel}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#7b8090]">
                          {folder.description}
                        </p>
                      </div>
                    </button>

                    {items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPiece(`folder:${folder.id}`);
                          onClose();
                        }}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          isFolderShuffling
                            ? 'border-[#e2b714] bg-[#e2b714] text-[#181a20]'
                            : 'border-[#323745] bg-[#1e2028] text-[#e2e4e9] hover:border-[#e2b714] hover:text-[#e2b714]'
                        }`}
                      >
                        <Shuffle className="h-3 w-3" />
                        <span>Shuffle Folder</span>
                      </button>
                    )}
                  </div>

                  {/* Pieces inside folder */}
                  {!isCollapsed && (
                    <div className="grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-2">
                      {items.map((p) => {
                        const isSelected = selectedPieceId === p.id;
                        const tierMeta =
                          DIFFICULTY_TIER_META[p.difficultyTier ?? 2];
                        const wBeat = wBeatMap.get(p.id);
                        const wBeatText =
                          wBeat !== undefined ? wBeat.toFixed(2) : '—';
                        const pieceSkills = (p.skills ?? [])
                          .map((id) => SKILL_BY_ID.get(id))
                          .filter((s): s is NonNullable<typeof s> => Boolean(s));

                        return (
                          <div
                            key={p.id}
                            className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                              isSelected
                                ? 'border-[#e2b714] bg-[#e2b714]/10'
                                : 'border-[#2c313d] bg-[#171920] hover:border-[#3f4556]'
                            }`}
                          >
                            <div>
                              {/* Title + Difficulty Tier Badge */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0">
                                  <Music className="mt-0.5 h-4 w-4 shrink-0 text-[#e2b714]" />
                                  <div className="min-w-0">
                                    <h4 className="text-sm font-semibold text-[#e2e4e9] leading-snug">
                                      {p.title}
                                    </h4>
                                    <p className="mt-0.5 text-xs text-[#7b8090]">
                                      {p.composer}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                  <span
                                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${tierMeta.badgeClass}`}
                                    title={`Quantitative difficulty score: ${p.difficultyScore ?? '—'}/100 (W_beat ${wBeatText})`}
                                  >
                                    {tierMeta.badgeText}
                                  </span>
                                  {!p.isBuiltIn && (
                                    <button
                                      type="button"
                                      onClick={() => void onDeletePiece(p.id)}
                                      title="Remove imported score"
                                      className="rounded p-1 text-[#7b8090] hover:bg-red-500/15 hover:text-red-300"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Core Score Metrics */}
                              <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[10px]">
                                <span className="rounded bg-[#242834] px-2 py-0.5 text-[#d1d5db]">
                                  {p.keyName}
                                </span>
                                <span className="rounded bg-[#242834] px-2 py-0.5 text-[#d1d5db]">
                                  {p.timeSignature}
                                </span>
                                <span className="rounded bg-[#242834] px-2 py-0.5 text-[#d1d5db]">
                                  {p.fullMeasuresCount ?? p.measuresCount} bars
                                </span>
                                <span className="rounded bg-[#242834] px-2 py-0.5 text-[#d1d5db]">
                                  {p.nativeBpm} BPM
                                </span>
                                {p.rangeLabel && (
                                  <span
                                    className="rounded bg-[#242834] px-2 py-0.5 text-[#9ba1b0]"
                                    title={`Keyboard span: ${p.pitchSpanSemitones ?? 0} semitones`}
                                  >
                                    {p.rangeLabel}
                                  </span>
                                )}
                                <span
                                  className="rounded bg-[#242834] px-2 py-0.5 text-[#e2b714]"
                                  title="Composite Difficulty Score (0-100) & Beat Weight Density (W_beat)"
                                >
                                  Diff {p.difficultyScore ?? '—'} · W {wBeatText}
                                </span>
                              </div>

                              {/* Detailed Skills Used */}
                              {pieceSkills.length > 0 && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-1">
                                  <span className="mr-0.5 text-[10px] font-medium uppercase tracking-wider text-[#646669]">
                                    Skills:
                                  </span>
                                  {pieceSkills.map((sk) => (
                                    <button
                                      key={sk.id}
                                      type="button"
                                      onClick={() =>
                                        setSkillFilter((cur) =>
                                          cur === sk.id ? 'all' : sk.id
                                        )
                                      }
                                      title={`${sk.label} — ${sk.description} (click to filter)`}
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                                        skillFilter === sk.id
                                          ? 'border-[#e2b714] bg-[#e2b714]/20 text-[#e2b714]'
                                          : 'border-[#2e3444] bg-[#1e222d] text-[#c3c7d1] hover:border-[#e2b714]/50'
                                      }`}
                                    >
                                      {sk.shortLabel}
                                    </button>
                                  ))}
                                </div>
                              )}

                              {/* Technique Focus & Practice Summary */}
                              <div className="mt-2 space-y-1">
                                {p.focusTags && p.focusTags.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {p.focusTags.map((tag) => (
                                      <span
                                        key={tag}
                                        className="rounded bg-[#222632] px-1.5 py-0.5 text-[10px] text-[#9ba1b0]"
                                      >
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {p.practiceSummary && (
                                  <p className="text-[11px] leading-relaxed text-[#8d93a5]">
                                    {p.practiceSummary}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="mt-3 flex items-center justify-between border-t border-[#262a35] pt-2.5 gap-2">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                {p.isFullScore ? (
                                  <span
                                    title={
                                      p.scoreOrigin
                                        ? `Downloaded full score (${p.fullMeasuresCount ?? p.measuresCount} bars) from ${p.scoreOrigin}`
                                        : `Full score (${p.fullMeasuresCount ?? p.measuresCount} bars)`
                                    }
                                    className="rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300"
                                  >
                                    Full Score
                                  </span>
                                ) : (
                                  <span className="rounded border border-[#2c313d] bg-[#1e222d] px-1.5 py-0.5 font-mono text-[10px] text-[#7b8090]">
                                    Excerpt
                                  </span>
                                )}
                                <span className="truncate text-[11px] text-[#7b8090]">
                                  {p.difficultyLabel}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectPiece(p.id);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#e2b714] px-3 py-1 text-xs font-semibold text-[#181a20] hover:bg-[#f0c72c]"
                              >
                                <Play className="h-3 w-3" />{' '}
                                {isSelected ? 'Restart' : 'Practice'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
