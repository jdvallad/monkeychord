import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Lock, Unlock } from 'lucide-react';
import { OpenSheetMusicDisplay, VexFlowGraphicalNote } from 'opensheetmusicdisplay';
import { sliceMusicXmlMeasures } from '../core/musicxmlSlicer';
import { spellMidiForScoreContext } from '../core/pitchSpelling';
import { ParsedScore } from '../core/types';

export interface PlayedOverlayNote {
  midi: number;
  status: 'hit' | 'miss';
  eventIndex?: number;
}

export type NoteColorStatus = 'hit' | 'miss' | 'partial' | 'default';

export interface SheetDisplayHandle {
  moveCursorToEvent: (eventIndex: number) => void;
  setNoteColor: (
    eventIndex: number,
    midi: number,
    status: NoteColorStatus
  ) => void;
  setEventColor: (
    eventIndex: number,
    status: NoteColorStatus
  ) => void;
  resetAllColors: () => void;
  hideCursor: () => void;
  showCursor: () => void;
}

interface SheetDisplayProps {
  score: ParsedScore;
  sheetTheme: 'dark' | 'paper';
  zoom?: number;
  playedNotes?: PlayedOverlayNote[];
  activeEventIndex?: number;
  showNoteHints?: boolean;
  isAudioPlaying?: boolean;
  onReady?: () => void;
}

const COLORS = {
  dark: {
    default: '#d4d7e0',
    hit: '#4ade80',
    miss: '#f87171',
    partial: '#e2b714',
  },
  paper: {
    default: '#1e2028',
    hit: '#16a34a',
    miss: '#dc2626',
    partial: '#d97706',
  },
} as const;

const SVG_NS = 'http://www.w3.org/2000/svg';
// Keep SVG DOM light and fast-rasterizing on dense/long scores (e.g. Rush E) via 12-bar pages
const SCORE_WINDOW_THRESHOLD = 28;
const SCORE_WINDOW_SIZE = 12;
const MAX_CACHED_SHEET_PAGES = 5;

interface VexStaveLike {
  getYForLine: (line: number) => number;
  getSpacingBetweenLines?: () => number;
}

interface VexNoteLike {
  getStave?: () => VexStaveLike | undefined;
  getAbsoluteX?: () => number;
}

interface PageMaps {
  stepMap: Map<number, number>;
  gNoteMap: Map<number, Map<number, VexFlowGraphicalNote[]>>;
  evSystemMap: Map<number, number>;
  sysBounds: Map<number, { top: number; bottom: number }>;
}

interface CachedSheetPage extends PageMaps {
  pageIdx: number;
  slotEl: HTMLDivElement;
  osmd: OpenSheetMusicDisplay;
  renderedWidth: number;
}

function setSlotVisibility(slotEl: HTMLDivElement, visible: boolean): void {
  if (visible) {
    slotEl.style.position = 'relative';
    slotEl.style.left = '';
    slotEl.style.right = '';
    slotEl.style.top = '';
    slotEl.style.height = 'auto';
    slotEl.style.overflow = 'visible';
    slotEl.style.visibility = 'visible';
    slotEl.style.pointerEvents = 'auto';
    slotEl.removeAttribute('aria-hidden');
  } else {
    slotEl.style.position = 'absolute';
    slotEl.style.left = '0';
    slotEl.style.right = '0';
    slotEl.style.top = '0';
    slotEl.style.height = '0';
    slotEl.style.overflow = 'hidden';
    slotEl.style.visibility = 'hidden';
    slotEl.style.pointerEvents = 'none';
    slotEl.setAttribute('aria-hidden', 'true');
  }
}

function destroyCachedPage(entry: CachedSheetPage): void {
  try {
    (entry.osmd as unknown as { clear?: () => void }).clear?.();
  } catch {
    // Ignore cleanup errors on mocked or partially initialized OSMD instances
  }
  entry.slotEl.remove?.();
}

function buildOsmdOptions(sheetTheme: 'dark' | 'paper', defaultMusicColor: string) {
  return {
    backend: 'svg' as const,
    autoResize: false,
    drawingParameters: 'compacttight' as const,
    drawTitle: false,
    drawSubtitle: false,
    drawComposer: false,
    drawLyricist: false,
    drawPartNames: false,
    drawPartAbbreviations: false,
    drawCredits: false,
    drawMeasureNumbers: true,
    measureNumberInterval: 2,
    followCursor: false,
    disableCursor: false,
    darkMode: false,
    defaultColorMusic: defaultMusicColor,
    defaultColorRest: sheetTheme === 'dark' ? '#7b8090' : '#646669',
    defaultColorLabel: sheetTheme === 'dark' ? '#9ba1b0' : '#4b5563',
    cursorsOptions: [
      {
        type: 0,
        color: '#e2b714',
        alpha: sheetTheme === 'dark' ? 0.25 : 0.3,
        follow: false,
      },
    ],
  };
}

function normalizeXmlHeader(xml: string): string {
  return xml.trimStart().startsWith('<?xml')
    ? xml
    : `<?xml version="1.0" encoding="UTF-8"?>\n${xml}`;
}

function applyCompactMargins(osmd: OpenSheetMusicDisplay, pageIdx: number): void {
  const rules = (
    osmd as unknown as {
      EngravingRules?: {
        PageTopMargin?: number;
        PageTopMarginNarrow?: number;
        PageBottomMargin?: number;
      };
    }
  ).EngravingRules;
  if (rules) {
    // Tighten vertical page seams so two full lines fit comfortably and stitched pages flow seamlessly
    rules.PageTopMargin = pageIdx === 0 ? 0.9 : 0.35;
    rules.PageTopMarginNarrow = pageIdx === 0 ? 0.9 : 0.35;
    rules.PageBottomMargin = 0.4;
  }
}

function styleCursorElement(osmd: OpenSheetMusicDisplay): void {
  if (osmd.cursor?.cursorElement) {
    osmd.cursor.cursorElement.style.zIndex = '5';
    osmd.cursor.cursorElement.style.borderRadius = '3px';
    osmd.cursor.cursorElement.style.willChange = 'top, left';
    osmd.cursor.cursorElement.style.boxShadow =
      '0 0 12px rgba(226, 183, 20, 0.35)';
  }
}

function restoreCursorPosition(
  osmd: OpenSheetMusicDisplay,
  stepMap: Map<number, number>,
  preferredEv: number,
  fallbackEv: number
): { targetEv: number; targetStep: number } {
  let targetEv = stepMap.has(preferredEv) ? preferredEv : fallbackEv;
  if (!stepMap.has(targetEv) && stepMap.size > 0) {
    targetEv = stepMap.keys().next().value ?? 0;
  }
  const targetStep = stepMap.get(targetEv) ?? 0;
  if (osmd.cursor) {
    try {
      osmd.cursor.reset();
      for (let s = 0; s < targetStep; s++) {
        osmd.cursor.next();
      }
      osmd.cursor.show();
      styleCursorElement(osmd);
    } catch {
      // Ignore OSMD cursor update bounds errors on edge measures
    }
  }
  return { targetEv, targetStep };
}

function preparePageMapExtraction(
  osmd: OpenSheetMusicDisplay,
  slotEl: HTMLElement,
  score: ParsedScore,
  winStartMeasureIdx: number,
  winEndMeasureIdx: number,
  zoom: number
): { maps: PageMaps; advanceCursorStep: () => boolean } {
  const stepMap = new Map<number, number>();
  const gNoteMap = new Map<number, Map<number, VexFlowGraphicalNote[]>>();
  const evSystemMap = new Map<number, number>();
  const sysBounds = new Map<number, { top: number; bottom: number }>();

  if (!osmd.cursor) {
    return {
      maps: { stepMap, gNoteMap, evSystemMap, sysBounds },
      advanceCursorStep: () => false,
    };
  }

  const sysObjToIdx = new Map<unknown, number>();
  const measureToSys = new Map<number, number>();

  const musicPages = (
    osmd as unknown as {
      GraphicSheet?: {
        MusicPages?: Array<{
          PositionAndShape?: { AbsolutePosition?: { y?: number } };
          MusicSystems?: Array<{
            PositionAndShape?: {
              AbsolutePosition?: { y?: number };
              BorderTop?: number;
              BorderBottom?: number;
            };
            GraphicalMeasures?: Array<Array<{ MeasureNumber?: number }>>;
          }>;
        }>;
      };
    }
  ).GraphicSheet?.MusicPages;

  // Build system coordinates in pure OSMD units (0 DOM layout reflows!)
  if (musicPages) {
    const pxPerUnit = 10 * zoom;
    // Skip OSMD's cursor <img> element when mapping MusicPages to SVG page containers
    const pageEls = Array.from(slotEl.children ?? []).filter(
      (el) => el.tagName !== 'IMG'
    ) as HTMLElement[];
    let sysCounter = 0;
    for (let pIdx = 0; pIdx < musicPages.length; pIdx++) {
      const page = musicPages[pIdx];
      const pageEl = pageEls[pIdx];
      const pageTopPx = pageEl ? pageEl.offsetTop : 0;

      for (const sys of page.MusicSystems ?? []) {
        const idx = sysCounter++;
        sysObjToIdx.set(sys, idx);

        for (const rowMeasures of sys.GraphicalMeasures ?? []) {
          for (const gm of rowMeasures) {
            if (typeof gm.MeasureNumber === 'number' && gm.MeasureNumber >= 0) {
              measureToSys.set(gm.MeasureNumber, idx);
            }
          }
        }

        const ps = sys.PositionAndShape;
        const absY = ps?.AbsolutePosition?.y;
        const bTop = ps?.BorderTop;
        const bBot = ps?.BorderBottom;
        if (
          typeof absY === 'number' &&
          typeof bTop === 'number' &&
          typeof bBot === 'number' &&
          bBot > bTop
        ) {
          sysBounds.set(idx, {
            top: Math.max(0, pageTopPx + (absY + bTop) * pxPerUnit - 18),
            bottom: pageTopPx + (absY + bBot) * pxPerUnit + 26,
          });
        }
      }
    }
  }

  const events = score.events;
  const winStartBeat = score.measures[winStartMeasureIdx]?.startBeat ?? 0;

  let evIdx = 0;
  while (evIdx < events.length && events[evIdx].measureIndex < winStartMeasureIdx) {
    evIdx++;
  }

  osmd.cursor.reset();
  let stepIdx = 0;

  const advanceCursorStep = () => {
    if (
      osmd.cursor.Iterator.EndReached ||
      evIdx >= events.length ||
      events[evIdx].measureIndex >= winEndMeasureIdx ||
      stepIdx > 15000
    ) {
      return false;
    }

    const it = osmd.cursor.Iterator as unknown as {
      CurrentMeasureIndex?: number;
      CurrentRelativeInMeasureTimestamp?: { RealValue?: number };
      CurrentSourceTimestamp: { RealValue: number };
    };
    const hasMeasureRel =
      typeof it.CurrentMeasureIndex === 'number' &&
      typeof it.CurrentRelativeInMeasureTimestamp?.RealValue === 'number';
    const targetMeasureIdx = hasMeasureRel
      ? winStartMeasureIdx + it.CurrentMeasureIndex!
      : -1;
    const targetBeat = hasMeasureRel
      ? it.CurrentRelativeInMeasureTimestamp!.RealValue! * 4
      : it.CurrentSourceTimestamp.RealValue * 4;
    const gNotes = osmd.cursor.GNotesUnderCursor() as VexFlowGraphicalNote[];

    while (evIdx < events.length && events[evIdx].measureIndex < winEndMeasureIdx) {
      const ev = events[evIdx];
      if (hasMeasureRel) {
        if (ev.measureIndex > targetMeasureIdx) break;
        if (ev.measureIndex === targetMeasureIdx) {
          const evBeatInM =
            ev.beatPos - (score.measures[targetMeasureIdx]?.startBeat ?? winStartBeat);
          if (evBeatInM >= targetBeat - 0.008) break;
        }
      } else if (ev.beatPos - winStartBeat >= targetBeat - 0.008) {
        break;
      }
      evIdx++;
    }

    const matchedEv = evIdx < events.length ? events[evIdx] : undefined;
    const isMatched =
      matchedEv !== undefined &&
      matchedEv.measureIndex < winEndMeasureIdx &&
      (hasMeasureRel
        ? matchedEv.measureIndex === targetMeasureIdx &&
          Math.abs(
            matchedEv.beatPos -
              (score.measures[targetMeasureIdx]?.startBeat ?? winStartBeat) -
              targetBeat
          ) <= 0.008
        : Math.abs(matchedEv.beatPos - winStartBeat - targetBeat) <= 0.008);

    if (isMatched) {
      const pitchMap = new Map<number, VexFlowGraphicalNote[]>();
      let matchedSys: number | undefined;

      for (const gn of gNotes) {
        const src = gn.sourceNote;
        if (!src || src.isRest()) continue;
        if (src.NoteTie && src.NoteTie.StartNote !== src) continue;

        if (matchedSys === undefined) {
          const gSys = (
            gn as unknown as {
              parentVoiceEntry?: {
                parentStaffEntry?: {
                  parentMeasure?: { ParentMusicSystem?: unknown };
                };
              };
            }
          ).parentVoiceEntry?.parentStaffEntry?.parentMeasure?.ParentMusicSystem;
          if (gSys !== undefined) {
            matchedSys = sysObjToIdx.get(gSys);
          }
        }

        const midi = Math.round(src.halfTone + 12);
        const list = pitchMap.get(midi) ?? [];
        list.push(gn);
        pitchMap.set(midi, list);
      }

      if (pitchMap.size > 0) {
        const globalIdx = events[evIdx].index;
        stepMap.set(globalIdx, stepIdx);
        gNoteMap.set(globalIdx, pitchMap);
        if (matchedSys === undefined) {
          matchedSys = measureToSys.get(events[evIdx].measureNumber);
        }
        if (matchedSys !== undefined) {
          evSystemMap.set(globalIdx, matchedSys);
        }
        evIdx++;
      }
    }

    osmd.cursor.next();
    stepIdx++;
    return true;
  };

  return {
    maps: { stepMap, gNoteMap, evSystemMap, sysBounds },
    advanceCursorStep,
  };
}

function extractPageMaps(
  osmd: OpenSheetMusicDisplay,
  slotEl: HTMLElement,
  score: ParsedScore,
  winStartMeasureIdx: number,
  winEndMeasureIdx: number,
  zoom: number
): PageMaps {
  const { maps, advanceCursorStep } = preparePageMapExtraction(
    osmd,
    slotEl,
    score,
    winStartMeasureIdx,
    winEndMeasureIdx,
    zoom
  );
  while (advanceCursorStep()) {
    // Synchronous pass for active page / unit tests
  }
  return maps;
}

async function extractPageMapsChunked(
  osmd: OpenSheetMusicDisplay,
  slotEl: HTMLElement,
  score: ParsedScore,
  winStartMeasureIdx: number,
  winEndMeasureIdx: number,
  zoom: number,
  shouldCancel: () => boolean
): Promise<PageMaps | null> {
  const { maps, advanceCursorStep } = preparePageMapExtraction(
    osmd,
    slotEl,
    score,
    winStartMeasureIdx,
    winEndMeasureIdx,
    zoom
  );
  let steps = 0;
  while (advanceCursorStep()) {
    steps++;
    // Yield periodically during background pre-render so audio/RAF timers never hitch
    if (steps % 48 === 0) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      if (shouldCancel()) return null;
    }
  }
  return maps;
}

const SheetDisplayInner = forwardRef<SheetDisplayHandle, SheetDisplayProps>(
  (
    {
      score,
      sheetTheme,
      zoom = 1.0,
      playedNotes = [],
      activeEventIndex,
      showNoteHints = false,
      isAudioPlaying = false,
      onReady,
    },
    ref
  ) => {
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const osmdContainerRef = useRef<HTMLDivElement | null>(null);
    const osmdRef = useRef<OpenSheetMusicDisplay | null>(null);

    // Maps global eventIndex -> OSMD cursor step index, graphical notes, and system-level bounds
    const eventStepMapRef = useRef<Map<number, number>>(new Map());
    const eventGNotesRef = useRef<
      Map<number, Map<number, VexFlowGraphicalNote[]>>
    >(new Map());
    const eventSystemMapRef = useRef<Map<number, number>>(new Map());
    const systemBoundsRef = useRef<Map<number, { top: number; bottom: number }>>(new Map());
    const lastScrolledKeyRef = useRef<string | null>(null);
    const coloredEventsRef = useRef<Set<number>>(new Set());
    const pendingEventColorRef = useRef<{
      eventIndex: number;
      status: NoteColorStatus;
    } | null>(null);
    const overlayGroupsRef = useRef<SVGGElement[]>([]);
    const currentCursorStepRef = useRef<number>(0);
    const currentEventIndexRef = useRef<number>(0);
    const activeEventIndexPropRef = useRef<number | undefined>(activeEventIndex);
    activeEventIndexPropRef.current = activeEventIndex;
    const pageCacheRef = useRef<Map<number, CachedSheetPage>>(new Map());
    const cacheConfigKeyRef = useRef<string>('');
    const activeSlotRef = useRef<HTMLDivElement | null>(null);
    const renderedPageIdxRef = useRef<number>(-1);
    const keptPriorPageRef = useRef<number | null>(null);
    const schedulePrerenderRef = useRef<((immediate?: boolean) => void) | null>(null);
    const resizeEpochRef = useRef<number>(0);
    const smoothTargetRef = useRef<{
      from: number;
      to: number;
      startedAt: number;
    } | null>(null);
    const pageTransitionRef = useRef<{
      fromPage: number;
      toPage: number;
      sequential: boolean;
    } | null>(null);
    const prevScoreRef = useRef<ParsedScore>(score);
    const isAudioPlayingRef = useRef<boolean>(isAudioPlaying);
    isAudioPlayingRef.current = isAudioPlaying;
    const onReadyRef = useRef(onReady);
    onReadyRef.current = onReady;
    const [renderError, setRenderError] = useState<string | null>(null);
    const [renderVersion, setRenderVersion] = useState<number>(0);
    const [scrollUnlocked, setScrollUnlocked] = useState<boolean>(false);

    const isPagedScore = score.totalMeasures > SCORE_WINDOW_THRESHOLD;
    const totalWindowPages = isPagedScore
      ? Math.max(1, Math.ceil(score.totalMeasures / SCORE_WINDOW_SIZE))
      : 1;
    const [windowPageIdx, setWindowPageIdx] = useState<number>(0);

    // Reset page & cursor state immediately on score switch
    const isScoreSwitching = prevScoreRef.current !== score;
    if (isScoreSwitching) {
      prevScoreRef.current = score;
      currentEventIndexRef.current = 0;
      if (windowPageIdx !== 0) {
        setWindowPageIdx(0);
      }
    }

    const safeWindowPage = isScoreSwitching
      ? 0
      : Math.min(windowPageIdx, totalWindowPages - 1);
    const activeWindowPageRef = useRef<number>(safeWindowPage);
    activeWindowPageRef.current = safeWindowPage;

    const winStartMeasureIdx = isPagedScore ? safeWindowPage * SCORE_WINDOW_SIZE : 0;
    const winEndMeasureIdx = isPagedScore
      ? Math.min(score.totalMeasures, winStartMeasureIdx + SCORE_WINDOW_SIZE)
      : score.totalMeasures;

    const windowSliceCacheRef = useRef<Map<string, string>>(new Map());
    const getPageXml = useCallback(
      (pageIdx: number): string => {
        if (!isPagedScore) return score.musicXml;
        const startMeasure = pageIdx * SCORE_WINDOW_SIZE;
        const cacheKey = `${score.title}:${score.musicXml.length}:${startMeasure}`;
        const cached = windowSliceCacheRef.current.get(cacheKey);
        if (cached) return cached;
        try {
          const sliced = sliceMusicXmlMeasures(
            score.musicXml,
            startMeasure,
            SCORE_WINDOW_SIZE,
            true,
            true
          );
          if (windowSliceCacheRef.current.size > 24) {
            windowSliceCacheRef.current.clear();
          }
          windowSliceCacheRef.current.set(cacheKey, sliced.slicedXml);
          return sliced.slicedXml;
        } catch {
          return score.musicXml;
        }
      },
      [isPagedScore, score.musicXml, score.title]
    );

    const palette = COLORS[sheetTheme];

    const scrollCursorIntoView = useCallback(
      (eventIndex: number, smooth = true) => {
        const scroller = scrollContainerRef.current;
        const cursorEl = osmdRef.current?.cursor?.cursorElement;
        if (!scroller) return;

        const setScroll = (top: number, useSmooth = true) => {
          if (Math.abs(scroller.scrollTop - top) < 4) return;
          if (useSmooth) {
            smoothTargetRef.current = {
              from: scroller.scrollTop,
              to: top,
              startedAt: performance.now(),
            };
          } else {
            smoothTargetRef.current = null;
          }
          if (typeof scroller.scrollTo === 'function') {
            scroller.scrollTo({ top, behavior: useSmooth ? 'smooth' : 'auto' });
          } else {
            scroller.scrollTop = top;
          }
        };

        const viewHeight = scroller.clientHeight;
        if (viewHeight <= 0) return;
        const viewTop = scroller.scrollTop;
        const activePage = activeWindowPageRef.current;
        const slotTop = activeSlotRef.current?.offsetTop ?? 0;

        // Frame the active system near the top so the full next line remains visible below it
        const sysIdx = eventSystemMapRef.current.get(eventIndex);
        if (sysIdx !== undefined) {
          const totalSystems = systemBoundsRef.current.size;
          if (
            totalSystems > 0 &&
            sysIdx >= totalSystems - 2 &&
            activePage + 1 < totalWindowPages &&
            !pageCacheRef.current.has(activePage + 1)
          ) {
            schedulePrerenderRef.current?.(true);
          }

          const sysKey = `${activePage}:${sysIdx}`;
          if (sysKey === lastScrolledKeyRef.current) return;
          lastScrolledKeyRef.current = sysKey;

          const sysBand = systemBoundsRef.current.get(sysIdx);
          if (sysBand) {
            const globalTop = slotTop + sysBand.top;
            const globalBottom = slotTop + sysBand.bottom;
            if (activePage === 0 && sysIdx === 0 && globalBottom <= viewHeight - 6) {
              setScroll(0, smooth);
            } else {
              const targetTop = Math.max(0, globalTop - 8);
              if (Math.abs(targetTop - viewTop) > 12) {
                setScroll(targetTop, smooth);
              }
            }
            return;
          }
        }

        if (eventIndex <= 0 && activePage === 0) {
          lastScrolledKeyRef.current = '0:0';
          setScroll(0, false);
          return;
        }

        if (!cursorEl) return;

        const bandTop = slotTop + cursorEl.offsetTop;
        const targetTop = Math.max(0, bandTop - 18);
        if (Math.abs(targetTop - viewTop) > 16) {
          setScroll(targetTop, smooth);
        }
      },
      [totalWindowPages]
    );

    const removePriorSlotPreservingScroll = useCallback(
      (
        priorEntry: CachedSheetPage,
        priorIdx: number,
        scroller: HTMLDivElement | null,
        destroyEntry: boolean
      ) => {
        const anchorEl = activeSlotRef.current;
        const priorHeight = priorEntry.slotEl.offsetHeight;
        const beforeTop = anchorEl ? anchorEl.offsetTop : 0;
        const beforeScroll = scroller ? scroller.scrollTop : 0;

        priorEntry.slotEl.remove();
        if (destroyEntry) {
          destroyCachedPage(priorEntry);
          pageCacheRef.current.delete(priorIdx);
        }

        if (!scroller) return;
        const afterTop = anchorEl ? anchorEl.offsetTop : 0;
        const removedShift =
          anchorEl && beforeTop > afterTop ? beforeTop - afterTop : priorHeight;
        const targetScroll = Math.max(0, beforeScroll - removedShift);
        // Only adjust if the browser did not already land at targetScroll via native scroll-anchoring
        // (crucial near final short pages where DOM removal temporarily clamps scrollTop to maxScroll)
        if (removedShift > 0 && Math.abs(scroller.scrollTop - targetScroll) >= 2) {
          scroller.scrollTop = targetScroll;
        }
      },
      []
    );

    const isSmoothScrollInFlight = useCallback((scroller: HTMLDivElement): boolean => {
      const target = smoothTargetRef.current;
      if (!target) return false;
      const arrived =
        target.to >= target.from
          ? scroller.scrollTop >= target.to - 8
          : scroller.scrollTop <= target.to + 8;
      if (arrived || performance.now() - target.startedAt >= 850) {
        smoothTargetRef.current = null;
        return false;
      }
      return true;
    }, []);

    const unloadPriorIfOutOfViewport = useCallback((): boolean => {
      const scroller = scrollContainerRef.current;
      const container = osmdContainerRef.current;
      const priorIdx = keptPriorPageRef.current;
      if (!scroller || !container || priorIdx === null) return false;
      if (priorIdx >= activeWindowPageRef.current) {
        keptPriorPageRef.current = null;
        return false;
      }
      const priorEntry = pageCacheRef.current.get(priorIdx);
      if (!priorEntry || priorEntry.slotEl.parentElement !== container) {
        keptPriorPageRef.current = null;
        return false;
      }
      // Never cut a running smooth-scroll short; wait for scrollend/arrival
      if (isSmoothScrollInFlight(scroller)) {
        return true;
      }
      const priorHeight = priorEntry.slotEl.offsetHeight;
      const priorBottom = priorEntry.slotEl.offsetTop + priorHeight;
      // Unload only once the prior page has scrolled completely above the top of the viewport
      if (priorHeight > 0 && scroller.scrollTop >= priorBottom - 2) {
        keptPriorPageRef.current = null;
        removePriorSlotPreservingScroll(priorEntry, priorIdx, scroller, true);
      }
      return false;
    }, [isSmoothScrollInFlight, removePriorSlotPreservingScroll]);

    // Automatically unload prior out-of-viewport stitched page once scroll animation settles
    useEffect(() => {
      const scroller = scrollContainerRef.current;
      if (!scroller) return;
      let timer: number | null = null;
      const supportsScrollEnd = 'onscrollend' in scroller;
      const scheduleUnloadCheck = (delayMs: number) => {
        if (timer !== null) window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          timer = null;
          if (unloadPriorIfOutOfViewport()) {
            scheduleUnloadCheck(180);
          }
        }, delayMs);
      };
      const onScroll = () => {
        if (keptPriorPageRef.current === null) return;
        const waitForScrollEnd = supportsScrollEnd && smoothTargetRef.current !== null;
        scheduleUnloadCheck(waitForScrollEnd ? 700 : 180);
      };
      const onScrollEnd = () => {
        smoothTargetRef.current = null;
        if (keptPriorPageRef.current === null) return;
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
        if (unloadPriorIfOutOfViewport()) {
          scheduleUnloadCheck(180);
        }
      };
      scroller.addEventListener('scroll', onScroll, { passive: true });
      scroller.addEventListener('scrollend', onScrollEnd);
      return () => {
        scroller.removeEventListener('scroll', onScroll);
        scroller.removeEventListener('scrollend', onScrollEnd);
        if (timer !== null) window.clearTimeout(timer);
      };
    }, [unloadPriorIfOutOfViewport]);

    // Block manual wheel / touch scrubbing while locked while keeping overflow-y-auto
    // so Chromium programmatic smooth-scroll always brings the active line cleanly to the top
    useEffect(() => {
      const scroller = scrollContainerRef.current;
      if (!scroller || scrollUnlocked) return;
      const blockManualScroll = (e: Event) => {
        e.preventDefault();
      };
      scroller.addEventListener('wheel', blockManualScroll, { passive: false });
      scroller.addEventListener('touchmove', blockManualScroll, { passive: false });
      return () => {
        scroller.removeEventListener('wheel', blockManualScroll);
        scroller.removeEventListener('touchmove', blockManualScroll);
      };
    }, [scrollUnlocked]);

    const clearAllCachedPages = useCallback(() => {
      for (const entry of pageCacheRef.current.values()) {
        destroyCachedPage(entry);
      }
      pageCacheRef.current.clear();
      activeSlotRef.current = null;
      osmdRef.current = null;
      renderedPageIdxRef.current = -1;
      keptPriorPageRef.current = null;
      pageTransitionRef.current = null;
      lastScrolledKeyRef.current = null;
    }, []);

    const applyEntryRefs = useCallback((entry: CachedSheetPage) => {
      osmdRef.current = entry.osmd;
      eventStepMapRef.current = entry.stepMap;
      eventGNotesRef.current = entry.gNoteMap;
      eventSystemMapRef.current = entry.evSystemMap;
      systemBoundsRef.current = entry.sysBounds;
    }, []);

    const applyColorToNote = useCallback(
      (gn: VexFlowGraphicalNote, color: string, fastHighlight = false) => {
        try {
          gn.setColor(color, {
            applyToNoteheads: true,
            applyToStem: true,
            applyToModifiers: !fastHighlight,
            applyToFlag: !fastHighlight,
            applyToBeams: false,
            applyToLedgerLines: false,
          });
        } catch {
          // Ignore if note SVG not present
        }
      },
      [totalWindowPages]
    );

    useImperativeHandle(
      ref,
      () => ({
        moveCursorToEvent(eventIndex: number) {
          currentEventIndexRef.current = eventIndex;

          // Auto-turn page when advancing outside the rendered 24-measure window
          if (isPagedScore) {
            const ev = score.events[eventIndex];
            if (ev) {
              const targetPage = Math.min(
                totalWindowPages - 1,
                Math.floor(ev.measureIndex / SCORE_WINDOW_SIZE)
              );
              if (targetPage !== activeWindowPageRef.current) {
                pageTransitionRef.current = {
                  fromPage: activeWindowPageRef.current,
                  toPage: targetPage,
                  sequential: targetPage === activeWindowPageRef.current + 1,
                };
                setWindowPageIdx(targetPage);
                return;
              }
            }
          }

          const osmd = osmdRef.current;
          if (!osmd || !osmd.cursor) return;
          const targetStep = eventStepMapRef.current.get(eventIndex);
          if (targetStep === undefined) return;

          const curStep = currentCursorStepRef.current;

          try {
            if (targetStep === curStep) {
              scrollCursorIntoView(eventIndex);
              return;
            }

            if (targetStep > curStep && targetStep - curStep <= 16) {
              for (let s = curStep; s < targetStep; s++) {
                osmd.cursor.next();
              }
            } else {
              osmd.cursor.reset();
              for (let s = 0; s < targetStep; s++) {
                osmd.cursor.next();
              }
            }
            currentCursorStepRef.current = targetStep;
            osmd.cursor.show();
            scrollCursorIntoView(eventIndex);
          } catch {
            // Keep UI animation alive if OSMD cursor hits a sparse/orphan boundary measure
          }
        },
        setNoteColor(eventIndex, midi, status) {
          const pitchMap = eventGNotesRef.current.get(eventIndex);
          if (!pitchMap) return;
          const notes = pitchMap.get(midi);
          if (!notes) return;
          if (status === 'default') {
            // Leave in set if other pitches remain colored, or delete when single pitch cleared
          } else {
            coloredEventsRef.current.add(eventIndex);
          }
          const color = palette[status];
          for (const gn of notes) {
            applyColorToNote(gn, color);
          }
        },
        setEventColor(eventIndex, status) {
          const pitchMap = eventGNotesRef.current.get(eventIndex);
          if (!pitchMap) {
            if (status !== 'default') {
              pendingEventColorRef.current = { eventIndex, status };
            }
            return;
          }
          pendingEventColorRef.current = null;
          if (status === 'default') {
            coloredEventsRef.current.delete(eventIndex);
          } else {
            coloredEventsRef.current.add(eventIndex);
          }
          const color = palette[status];
          const fast = status === 'partial' || status === 'default';
          for (const notes of pitchMap.values()) {
            for (const gn of notes) {
              applyColorToNote(gn, color, fast);
            }
          }
        },
        resetAllColors() {
          pendingEventColorRef.current = null;
          if (coloredEventsRef.current.size === 0) return;
          const color = palette.default;
          for (const evIdx of coloredEventsRef.current) {
            let pitchMap = eventGNotesRef.current.get(evIdx);
            if (!pitchMap) {
              for (const cachedPage of pageCacheRef.current.values()) {
                pitchMap = cachedPage.gNoteMap.get(evIdx);
                if (pitchMap) break;
              }
            }
            if (!pitchMap) continue;
            for (const notes of pitchMap.values()) {
              for (const gn of notes) {
                applyColorToNote(gn, color);
              }
            }
          }
          coloredEventsRef.current.clear();
        },
        hideCursor() {
          osmdRef.current?.cursor?.hide();
        },
        showCursor() {
          osmdRef.current?.cursor?.show();
        },
      }),
      [
        applyColorToNote,
        isPagedScore,
        palette,
        score.events,
        scrollCursorIntoView,
        totalWindowPages,
      ]
    );

    // Dispose all cached OSMD SVG slots cleanly on unmount
    useEffect(() => clearAllCachedPages, [clearAllCachedPages]);

    // Render active page from LRU cache (<1ms swap) and idle-prerender the next page ahead of turns
    useEffect(() => {
      let cancelled = false;
      let idleHandle: number | null = null;
      let usedIdleCallback = false;
      let pendingPrerenderPage: number | null = null;
      let buildingPrerenderPage: number | null = null;
      const container = osmdContainerRef.current;
      if (!container) return;

      const clearScheduledPrerender = () => {
        if (idleHandle !== null) {
          const win = typeof window !== 'undefined' ? window : undefined;
          const cic = win && (win as unknown as {
            cancelIdleCallback?: (id: number) => void;
          }).cancelIdleCallback;
          if (usedIdleCallback && typeof cic === 'function') {
            cic(idleHandle);
          } else {
            window.clearTimeout(idleHandle);
          }
          idleHandle = null;
          usedIdleCallback = false;
        }
        pendingPrerenderPage = null;
      };

      const configKey = `${score.title}:${score.totalMeasures}:${score.musicXml.length}:${score.events.length}:${sheetTheme}:${zoom}`;
      if (cacheConfigKeyRef.current !== configKey) {
        clearAllCachedPages();
        cacheConfigKeyRef.current = configKey;
        coloredEventsRef.current.clear();
      }

      const evictOldestIfNeeded = (preservePageIdx: number) => {
        while (pageCacheRef.current.size > MAX_CACHED_SHEET_PAGES) {
          let evictKey: number | null = null;
          for (const key of pageCacheRef.current.keys()) {
            if (
              key !== preservePageIdx &&
              key !== preservePageIdx + 1 &&
              key !== keptPriorPageRef.current
            ) {
              evictKey = key;
              break;
            }
          }
          if (evictKey === null) break;
          const victim = pageCacheRef.current.get(evictKey);
          if (victim) destroyCachedPage(victim);
          pageCacheRef.current.delete(evictKey);
        }
      };

      const mountStitchedNextEntry = (nextEntry: CachedSheetPage) => {
        nextEntry.osmd.cursor?.hide?.();
        setSlotVisibility(nextEntry.slotEl, true);
        if (
          nextEntry.slotEl.parentElement !== container ||
          (activeSlotRef.current &&
            activeSlotRef.current.nextElementSibling !== nextEntry.slotEl)
        ) {
          container.appendChild(nextEntry.slotEl);
        }
      };

      const buildPageEntry = async (
        targetPageIdx: number,
        visible: boolean
      ): Promise<CachedSheetPage | null> => {
        const slotEl = document.createElement('div');
        slotEl.className = 'w-full';
        slotEl.style.contain = 'layout style';
        setSlotVisibility(slotEl, visible);
        container.appendChild(slotEl);

        const osmd = new OpenSheetMusicDisplay(
          slotEl,
          buildOsmdOptions(sheetTheme, palette.default)
        );
        const rawXml = getPageXml(targetPageIdx);
        await osmd.load(normalizeXmlHeader(rawXml));
        if (cancelled || cacheConfigKeyRef.current !== configKey) {
          (osmd as unknown as { clear?: () => void }).clear?.();
          slotEl.remove?.();
          return null;
        }

        if (!visible) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
          if (cancelled || cacheConfigKeyRef.current !== configKey) {
            (osmd as unknown as { clear?: () => void }).clear?.();
            slotEl.remove?.();
            return null;
          }
        }

        osmd.Zoom = zoom;
        applyCompactMargins(osmd, targetPageIdx);
        osmd.render();
        if (cancelled || cacheConfigKeyRef.current !== configKey) {
          (osmd as unknown as { clear?: () => void }).clear?.();
          slotEl.remove?.();
          return null;
        }

        if (!visible) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
          if (cancelled || cacheConfigKeyRef.current !== configKey) {
            (osmd as unknown as { clear?: () => void }).clear?.();
            slotEl.remove?.();
            return null;
          }
        }

        const pStart = isPagedScore ? targetPageIdx * SCORE_WINDOW_SIZE : 0;
        const pEnd = isPagedScore
          ? Math.min(score.totalMeasures, pStart + SCORE_WINDOW_SIZE)
          : score.totalMeasures;
        const maps = visible
          ? extractPageMaps(osmd, slotEl, score, pStart, pEnd, zoom)
          : await extractPageMapsChunked(
              osmd,
              slotEl,
              score,
              pStart,
              pEnd,
              zoom,
              () => cancelled || cacheConfigKeyRef.current !== configKey
            );

        if (!maps) {
          (osmd as unknown as { clear?: () => void }).clear?.();
          slotEl.remove?.();
          return null;
        }

        const entryWidth = container.clientWidth;
        if (!visible) {
          // Detach inactive pre-rendered SVG subtree from live DOM so style/layout recalcs only touch 1 active page
          slotEl.remove?.();
        }
        return {
          pageIdx: targetPageIdx,
          slotEl,
          osmd,
          renderedWidth: entryWidth,
          ...maps,
        };
      };

      const activateEntry = (entry: CachedSheetPage) => {
        const pageChanged = renderedPageIdxRef.current !== entry.pageIdx;
        const transition = pageTransitionRef.current;
        pageTransitionRef.current = null;

        const isSequentialAdvance = Boolean(
          transition &&
            transition.sequential &&
            transition.toPage === entry.pageIdx &&
            transition.fromPage === entry.pageIdx - 1 &&
            pageCacheRef.current.has(transition.fromPage)
        );

        const prevKeptIdx = keptPriorPageRef.current;
        if (
          prevKeptIdx !== null &&
          (!isSequentialAdvance || prevKeptIdx !== transition!.fromPage)
        ) {
          const oldKept = pageCacheRef.current.get(prevKeptIdx);
          if (oldKept && oldKept.slotEl.parentElement === container) {
            removePriorSlotPreservingScroll(
              oldKept,
              prevKeptIdx,
              isSequentialAdvance ? scrollContainerRef.current : null,
              isSequentialAdvance && prevKeptIdx < transition!.fromPage
            );
          } else if (oldKept && isSequentialAdvance && prevKeptIdx < transition!.fromPage) {
            destroyCachedPage(oldKept);
            pageCacheRef.current.delete(prevKeptIdx);
          }
          keptPriorPageRef.current = null;
        }

        const nextKeptPriorIdx = isSequentialAdvance ? transition!.fromPage : null;
        keptPriorPageRef.current = nextKeptPriorIdx;

        const priorEntry =
          nextKeptPriorIdx !== null
            ? pageCacheRef.current.get(nextKeptPriorIdx)
            : undefined;
        const nextEntry = pageCacheRef.current.get(entry.pageIdx + 1);

        const allowedSlots = new Set<HTMLElement>([entry.slotEl]);
        if (priorEntry) allowedSlots.add(priorEntry.slotEl);
        if (nextEntry) allowedSlots.add(nextEntry.slotEl);

        for (const ch of Array.from(container.children)) {
          if (!allowedSlots.has(ch as HTMLElement)) {
            ch.remove();
          }
        }

        if (entry.slotEl.parentElement !== container) {
          container.appendChild(entry.slotEl);
        }
        setSlotVisibility(entry.slotEl, true);

        if (priorEntry) {
          priorEntry.osmd.cursor?.hide?.();
          setSlotVisibility(priorEntry.slotEl, true);
          if (
            priorEntry.slotEl.parentElement !== container ||
            priorEntry.slotEl.nextElementSibling !== entry.slotEl
          ) {
            container.insertBefore(priorEntry.slotEl, entry.slotEl);
          }
        }

        if (nextEntry) {
          activeSlotRef.current = entry.slotEl;
          mountStitchedNextEntry(nextEntry);
        }

        activeSlotRef.current = entry.slotEl;
        applyEntryRefs(entry);
        lastScrolledKeyRef.current = null;

        // Refresh LRU order so the active page is never evicted
        pageCacheRef.current.delete(entry.pageIdx);
        pageCacheRef.current.set(entry.pageIdx, entry);

        const propEv = activeEventIndexPropRef.current;
        const rawTargetEv =
          propEv !== undefined && propEv >= currentEventIndexRef.current
            ? propEv
            : currentEventIndexRef.current;
        const fallbackEv = Math.max(
          0,
          Math.min(score.events.length - 1, rawTargetEv)
        );
        const { targetEv, targetStep } = restoreCursorPosition(
          entry.osmd,
          entry.stepMap,
          rawTargetEv,
          fallbackEv
        );
        currentCursorStepRef.current = targetStep;
        currentEventIndexRef.current = targetEv;
        renderedPageIdxRef.current = entry.pageIdx;
        const pendingColor = pendingEventColorRef.current;
        if (pendingColor && entry.gNoteMap.has(pendingColor.eventIndex)) {
          pendingEventColorRef.current = null;
          const pMap = entry.gNoteMap.get(pendingColor.eventIndex)!;
          coloredEventsRef.current.add(pendingColor.eventIndex);
          const color = palette[pendingColor.status];
          for (const notes of pMap.values()) {
            for (const gn of notes) {
              applyColorToNote(gn, color, true);
            }
          }
        }
        if (pageChanged && !isSequentialAdvance && scrollContainerRef.current) {
          smoothTargetRef.current = null;
          scrollContainerRef.current.scrollTop = 0;
        }
        scrollCursorIntoView(targetEv, isSequentialAdvance || !pageChanged);
        setRenderVersion((v) => v + 1);
        onReadyRef.current?.();
      };

      const scheduleNextPagePrerender = (
        startFromPage = safeWindowPage + 1,
        immediate = false
      ) => {
        if (!isPagedScore || cancelled) return;
        // During active audio playback, warm strictly the immediate next page (never 4 pages);
        // when idle, pre-warm up to MAX_CACHED_SHEET_PAGES - 1 pages sequentially.
        const maxLookaheadPage = isAudioPlayingRef.current
          ? Math.min(totalWindowPages - 1, safeWindowPage + 1)
          : Math.min(totalWindowPages - 1, safeWindowPage + MAX_CACHED_SHEET_PAGES - 2);
        const currentWidth = container.clientWidth;
        let targetPage: number | null = null;
        for (let p = startFromPage; p <= maxLookaheadPage; p++) {
          const existing = pageCacheRef.current.get(p);
          const valid =
            existing &&
            (currentWidth <= 0 ||
              existing.renderedWidth <= 0 ||
              Math.abs(existing.renderedWidth - currentWidth) < 24);
          if (!valid) {
            targetPage = p;
            break;
          }
        }
        if (targetPage === null) return;
        const nextPage = targetPage;
        if (buildingPrerenderPage === nextPage) return;
        if (pendingPrerenderPage === nextPage && !immediate) return;
        clearScheduledPrerender();
        pendingPrerenderPage = nextPage;

        const runPrerender = async () => {
          pendingPrerenderPage = null;
          idleHandle = null;
          usedIdleCallback = false;
          if (cancelled || cacheConfigKeyRef.current !== configKey) {
            return;
          }
          if (buildingPrerenderPage === nextPage) return;
          buildingPrerenderPage = nextPage;
          const stale = pageCacheRef.current.get(nextPage);
          if (stale) {
            destroyCachedPage(stale);
            pageCacheRef.current.delete(nextPage);
          }
          try {
            const startResizeEpoch = resizeEpochRef.current;
            const entry = await buildPageEntry(nextPage, false);
            if (!entry || cancelled) return;
            if (resizeEpochRef.current !== startResizeEpoch) {
              destroyCachedPage(entry);
              buildingPrerenderPage = null;
              scheduleNextPagePrerender(nextPage, true);
              return;
            }
            pageCacheRef.current.set(nextPage, entry);
            // Stitch the immediate next page directly below the active page for seamless lookahead
            if (nextPage === activeWindowPageRef.current + 1) {
              mountStitchedNextEntry(entry);
            }
            // Re-touch active page so it remains newest in LRU
            const activeEntry = pageCacheRef.current.get(safeWindowPage);
            if (activeEntry) {
              pageCacheRef.current.delete(safeWindowPage);
              pageCacheRef.current.set(safeWindowPage, activeEntry);
            }
            evictOldestIfNeeded(safeWindowPage);
            if (!cancelled && !isAudioPlayingRef.current) {
              scheduleNextPagePrerender(nextPage + 1);
            }
          } catch {
            // Best-effort speculative prerender; ignore non-fatal errors
          } finally {
            if (buildingPrerenderPage === nextPage) {
              buildingPrerenderPage = null;
            }
          }
        };

        const win = typeof window !== 'undefined' ? window : undefined;
        const ric = win && (win as unknown as {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        }).requestIdleCallback;
        const isImmediateNext = nextPage === safeWindowPage + 1;
        // Build the stitched next page reliably right after first paint via timer so audio/RAF
        // animations never starve requestIdleCallback; use idle callbacks for deeper lookahead pages.
        if (immediate) {
          idleHandle = window.setTimeout(() => {
            void runPrerender();
          }, 0);
        } else if (isImmediateNext || typeof ric !== 'function' || isAudioPlayingRef.current) {
          idleHandle = window.setTimeout(() => {
            void runPrerender();
          }, 260);
        } else {
          usedIdleCallback = true;
          idleHandle = ric(() => {
            void runPrerender();
          }, { timeout: 900 });
        }
      };
      schedulePrerenderRef.current = (immediate = false) =>
        scheduleNextPagePrerender(safeWindowPage + 1, immediate);

      const run = async () => {
        setRenderError(null);
        try {
          const currentWidth = container.clientWidth;
          let entry = pageCacheRef.current.get(safeWindowPage);
          const staleWidth =
            entry &&
            currentWidth > 0 &&
            entry.renderedWidth > 0 &&
            Math.abs(entry.renderedWidth - currentWidth) >= 24;

          if (entry && staleWidth) {
            destroyCachedPage(entry);
            pageCacheRef.current.delete(safeWindowPage);
            entry = undefined;
          }

          if (entry) {
            activateEntry(entry);
            scheduleNextPagePrerender();
            return;
          }

          const built = await buildPageEntry(safeWindowPage, true);
          if (!built || cancelled) return;
          pageCacheRef.current.set(safeWindowPage, built);
          evictOldestIfNeeded(safeWindowPage);
          activateEntry(built);
          scheduleNextPagePrerender();
        } catch (err) {
          if (!cancelled) {
            setRenderError(
              err instanceof Error ? err.message : 'Failed to render sheet music'
            );
          }
        }
      };

      void run();

      return () => {
        cancelled = true;
        schedulePrerenderRef.current = null;
        clearScheduledPrerender();
      };
    }, [
      score,
      isPagedScore,
      totalWindowPages,
      safeWindowPage,
      sheetTheme,
      zoom,
      palette.default,
      getPageXml,
      clearAllCachedPages,
      applyEntryRefs,
      scrollCursorIntoView,
    ]);

    // Debounced resize handler: re-render active page, evict stale cached pages, and re-schedule next-page stitching
    useEffect(() => {
      const wrapper = wrapperRef.current;
      const container = osmdContainerRef.current;
      if (!wrapper || !container) return;

      let timer: number | null = null;
      // Compare against container's own content width (not padded wrapper.clientWidth) to avoid spurious resize loops
      let lastWidth = container.clientWidth;

      const observer = new ResizeObserver((entries) => {
        const nextWidth = container.clientWidth || (entries[0]?.contentRect.width ?? 0);
        if (nextWidth <= 0 || lastWidth <= 0) {
          if (nextWidth > 0) lastWidth = nextWidth;
          return;
        }
        if (Math.abs(nextWidth - lastWidth) < 24) return;
        lastWidth = nextWidth;

        if (timer !== null) window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          resizeEpochRef.current++;
          const activePageIdx = activeWindowPageRef.current;
          keptPriorPageRef.current = null;
          lastScrolledKeyRef.current = null;
          for (const [key, entry] of Array.from(pageCacheRef.current.entries())) {
            if (key !== activePageIdx) {
              destroyCachedPage(entry);
              pageCacheRef.current.delete(key);
            }
          }

          const activeEntry = pageCacheRef.current.get(activePageIdx);
          const osmd = activeEntry?.osmd ?? osmdRef.current;
          if (!osmd || !osmd.IsReadyToRender() || !activeEntry) return;

          const prevEv = currentEventIndexRef.current;
          applyCompactMargins(osmd, activePageIdx);
          osmd.render();
          const pStart = isPagedScore ? activePageIdx * SCORE_WINDOW_SIZE : 0;
          const pEnd = isPagedScore
            ? Math.min(score.totalMeasures, pStart + SCORE_WINDOW_SIZE)
            : score.totalMeasures;
          const maps = extractPageMaps(
            osmd,
            activeEntry.slotEl,
            score,
            pStart,
            pEnd,
            zoom
          );
          activeEntry.renderedWidth = container.clientWidth;
          activeEntry.stepMap = maps.stepMap;
          activeEntry.gNoteMap = maps.gNoteMap;
          activeEntry.evSystemMap = maps.evSystemMap;
          activeEntry.sysBounds = maps.sysBounds;
          applyEntryRefs(activeEntry);

          const { targetEv, targetStep } = restoreCursorPosition(
            osmd,
            maps.stepMap,
            prevEv,
            prevEv
          );
          currentCursorStepRef.current = targetStep;
          scrollCursorIntoView(targetEv, false);
          setRenderVersion((v) => v + 1);
          // Immediately re-build & stitch the next page below the resized active page
          schedulePrerenderRef.current?.();
        }, 200);
      });

      observer.observe(container);
      return () => {
        observer.disconnect();
        if (timer !== null) window.clearTimeout(timer);
      };
    }, [applyEntryRefs, isPagedScore, score, scrollCursorIntoView, zoom]);

    // Render incorrect played ghost notehead(s) aligned horizontally with each missed note event
    const evIdxForOverlay = activeEventIndex ?? currentEventIndexRef.current;
    const spelledFeedback = useMemo(() => {
      return playedNotes
        .filter((item) => item.status === 'miss')
        .map((item) => {
          const targetEvIdx = item.eventIndex ?? evIdxForOverlay;
          const spelled = spellMidiForScoreContext(item.midi, score, targetEvIdx);
          const curEv = score.events[targetEvIdx];
          const targets = curEv?.pitches ?? [];
          let dir: 'up' | 'down' | 'match' = 'match';
          if (targets.length > 0) {
            const nearest = targets.reduce((best, p) =>
              Math.abs(p - item.midi) < Math.abs(best - item.midi) ? p : best
            );
            if (item.midi > nearest) dir = 'down';
            else if (item.midi < nearest) dir = 'up';
          }
          return { ...item, targetEvIdx, spelled, dir };
        });
    }, [evIdxForOverlay, playedNotes, score]);

    useEffect(() => {
      // Remove only tracked overlay groups in O(1) without querying entire SVG DOM
      for (const g of overlayGroupsRef.current) {
        g.remove();
      }
      overlayGroupsRef.current = [];

      const container = osmdContainerRef.current;
      if (!container || spelledFeedback.length === 0) return;

      const anchorsByEv = new Map<
        number,
        { treble?: VexFlowGraphicalNote; bass?: VexFlowGraphicalNote }
      >();
      const placedLinesByParentEv = new WeakMap<Element, Map<number, number[]>>();
      const groupByParent = new WeakMap<Element, SVGGElement>();

      for (const item of spelledFeedback) {
        let anchors = anchorsByEv.get(item.targetEvIdx);
        if (!anchors) {
          let pitchMap = eventGNotesRef.current.get(item.targetEvIdx);
          if (!pitchMap) {
            for (const cachedPage of pageCacheRef.current.values()) {
              pitchMap = cachedPage.gNoteMap.get(item.targetEvIdx);
              if (pitchMap) break;
            }
          }
          let trebleAnchor: VexFlowGraphicalNote | undefined;
          let bassAnchor: VexFlowGraphicalNote | undefined;
          if (pitchMap) {
            for (const notes of pitchMap.values()) {
              for (const gn of notes) {
                const clefType = gn.Clef?.()?.ClefType;
                if (clefType === 1) {
                  if (!bassAnchor) bassAnchor = gn;
                } else {
                  if (!trebleAnchor) trebleAnchor = gn;
                }
              }
            }
          }
          anchors = { treble: trebleAnchor, bass: bassAnchor };
          anchorsByEv.set(item.targetEvIdx, anchors);
        }

        const anchor =
          anchors.treble && anchors.bass
            ? item.midi >= 60
              ? anchors.treble
              : anchors.bass
            : anchors.treble ?? anchors.bass;
        if (!anchor) continue;

        const noteSvgEl = anchor.getSVGGElement?.();
        const svgParent =
          noteSvgEl?.parentElement ??
          activeSlotRef.current?.querySelector('svg') ??
          container.querySelector('svg');
        const vfNote = (anchor as unknown as { vfnote?: [VexNoteLike, number] })
          .vfnote?.[0];
        const stave = vfNote?.getStave?.();
        if (!svgParent || !stave) continue;

        const spacing = stave.getSpacingBetweenLines?.() ?? 10;
        const clef = anchor.Clef?.();
        const isBass = clef?.ClefType === 1;
        const octaveOffset = clef?.OctaveOffset ?? 0;
        const bottomStep = (isBass ? 18 : 30) + octaveOffset * 7;

        const line = 4 - (item.spelled.diatonicStep - bottomStep) * 0.5;
        const y = stave.getYForLine(line);

        let targetCenterX: number | undefined;
        try {
          const noteHeadEl = noteSvgEl?.querySelector(
            '.vf-notehead'
          ) as SVGGraphicsElement | null;
          const nhBox = noteHeadEl?.getBBox?.();
          if (nhBox && nhBox.width > 0) {
            targetCenterX = nhBox.x + nhBox.width / 2;
          }
        } catch {
          // Ignore getBBox errors in non-layout environments
        }
        if (targetCenterX === undefined || !Number.isFinite(targetCenterX)) {
          const absX = vfNote?.getAbsoluteX?.();
          if (absX !== undefined && Number.isFinite(absX)) {
            targetCenterX = absX + spacing * 0.55;
          } else {
            try {
              const box = noteSvgEl?.getBBox?.();
              targetCenterX = box ? box.x + spacing * 0.55 : 0;
            } catch {
              targetCenterX = 0;
            }
          }
        }

        let byEvMap = placedLinesByParentEv.get(svgParent);
        if (!byEvMap) {
          byEvMap = new Map<number, number[]>();
          placedLinesByParentEv.set(svgParent, byEvMap);
        }
        const prevLines = byEvMap.get(item.targetEvIdx) ?? [];
        const hasAdjacent = prevLines.some((l) => Math.abs(l - line) <= 0.51);
        prevLines.push(line);
        byEvMap.set(item.targetEvIdx, prevLines);

        const ghostX = targetCenterX + (hasAdjacent ? spacing * 1.1 : 0);
        const color = palette.miss;

        let overlayGroup = groupByParent.get(svgParent);
        if (!overlayGroup) {
          overlayGroup = document.createElementNS(SVG_NS, 'g');
          overlayGroup.setAttribute('data-mc-played-overlay', 'true');
          overlayGroup.setAttribute('pointer-events', 'none');
          svgParent.appendChild(overlayGroup);
          groupByParent.set(svgParent, overlayGroup);
          overlayGroupsRef.current.push(overlayGroup);
        }

        if (line <= -1) {
          for (let l = -1; l >= Math.ceil(line); l--) {
            const ly = stave.getYForLine(l);
            const ledg = document.createElementNS(SVG_NS, 'line');
            ledg.setAttribute('x1', String(ghostX - 8));
            ledg.setAttribute('x2', String(ghostX + 8));
            ledg.setAttribute('y1', String(ly));
            ledg.setAttribute('y2', String(ly));
            ledg.setAttribute('stroke', color);
            ledg.setAttribute('stroke-width', '1.3');
            ledg.setAttribute('stroke-opacity', '0.9');
            overlayGroup.appendChild(ledg);
          }
        } else if (line >= 5) {
          for (let l = 5; l <= Math.floor(line); l++) {
            const ly = stave.getYForLine(l);
            const ledg = document.createElementNS(SVG_NS, 'line');
            ledg.setAttribute('x1', String(ghostX - 8));
            ledg.setAttribute('x2', String(ghostX + 8));
            ledg.setAttribute('y1', String(ly));
            ledg.setAttribute('y2', String(ly));
            ledg.setAttribute('stroke', color);
            ledg.setAttribute('stroke-width', '1.3');
            ledg.setAttribute('stroke-opacity', '0.9');
            overlayGroup.appendChild(ledg);
          }
        }

        if (item.spelled.accidentalGlyph) {
          const accText = document.createElementNS(SVG_NS, 'text');
          accText.setAttribute('x', String(ghostX - 9.5));
          accText.setAttribute('y', String(y + 4.2));
          accText.setAttribute('text-anchor', 'middle');
          accText.setAttribute('fill', color);
          accText.setAttribute('font-size', '14');
          accText.setAttribute('font-weight', '700');
          accText.textContent = item.spelled.accidentalGlyph;
          overlayGroup.appendChild(accText);
        }

        const head = document.createElementNS(SVG_NS, 'ellipse');
        head.setAttribute('cx', String(ghostX));
        head.setAttribute('cy', String(y));
        head.setAttribute('rx', String(spacing * 0.56));
        head.setAttribute('ry', String(spacing * 0.4));
        head.setAttribute('transform', `rotate(-18 ${ghostX} ${y})`);
        head.setAttribute(
          'fill',
          item.status === 'hit' ? color : 'rgba(248, 113, 113, 0.25)'
        );
        head.setAttribute('stroke', color);
        head.setAttribute('stroke-width', '1.9');
        overlayGroup.appendChild(head);

        const lbl = document.createElementNS(SVG_NS, 'text');
        lbl.setAttribute('x', String(ghostX + 9));
        lbl.setAttribute('y', String(y + 3.5));
        lbl.setAttribute('fill', color);
        lbl.setAttribute('font-size', '10');
        lbl.setAttribute('font-family', 'ui-monospace, monospace');
        lbl.setAttribute('font-weight', '700');
        const arrow =
          item.dir === 'down' ? ' ↓' : item.dir === 'up' ? ' ↑' : '';
        lbl.textContent = `${item.spelled.label}${arrow}`;
        overlayGroup.appendChild(lbl);
      }
    }, [
      evIdxForOverlay,
      palette.miss,
      renderVersion,
      score,
      spelledFeedback,
    ]);

    return (
      <div
        ref={wrapperRef}
        className={`relative w-full rounded-2xl border transition-colors ${
          sheetTheme === 'dark'
            ? 'border-[#2f3441] bg-[#20232b] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]'
            : 'border-[#d6cfc0] bg-[#f6f2e9] shadow-sm'
        } px-3 py-2.5 sm:px-6 sm:py-3.5 overflow-x-auto`}
      >
        {!renderError && (
          <div className="mb-1 flex h-6 flex-nowrap items-center justify-between gap-2 overflow-hidden whitespace-nowrap text-[11px] font-mono">
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setScrollUnlocked((prev) => {
                    const next = !prev;
                    if (!next) {
                      lastScrolledKeyRef.current = null;
                      window.requestAnimationFrame(() => {
                        scrollCursorIntoView(currentEventIndexRef.current, true);
                      });
                    }
                    return next;
                  });
                }}
                aria-pressed={scrollUnlocked}
                title={
                  scrollUnlocked
                    ? 'Sheet scrolling unlocked for manual scrubbing — click to lock to playback'
                    : 'Sheet scrolling locked to playback cursor — click to unlock manual scrubbing'
                }
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] transition-colors ${
                  scrollUnlocked
                    ? 'border-[#e2b714]/50 bg-[#e2b714]/15 text-[#e2b714]'
                    : 'border-[#323745] bg-[#181a20] text-[#9ba1b0] hover:border-[#e2b714]/40 hover:text-[#e2e4e9]'
                }`}
              >
                {scrollUnlocked ? (
                  <>
                    <Unlock className="h-3 w-3" />
                    <span>Unlocked</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    <span>Locked</span>
                  </>
                )}
              </button>
              {isPagedScore && (
                <div className="inline-flex items-center gap-1 rounded-md border border-[#323745] bg-[#181a20] px-1.5 py-0.5 text-[10px] text-[#9ba1b0]">
                  {scrollUnlocked && (
                    <button
                      type="button"
                      disabled={safeWindowPage === 0}
                      onClick={() => {
                        pageTransitionRef.current = null;
                        setWindowPageIdx((p) => Math.max(0, p - 1));
                      }}
                      className="px-1 text-[#d1d5db] hover:text-[#e2b714] disabled:opacity-35"
                      title={`Previous ${SCORE_WINDOW_SIZE} bars`}
                    >
                      ‹ Prev
                    </button>
                  )}
                  <span className="px-1 text-[#e2b714]">
                    mm. {winStartMeasureIdx + 1}–{winEndMeasureIdx} / {score.totalMeasures}
                  </span>
                  {scrollUnlocked && (
                    <button
                      type="button"
                      disabled={safeWindowPage >= totalWindowPages - 1}
                      onClick={() => {
                        pageTransitionRef.current = null;
                        setWindowPageIdx((p) => Math.min(totalWindowPages - 1, p + 1));
                      }}
                      className="px-1 text-[#d1d5db] hover:text-[#e2b714] disabled:opacity-35"
                      title={`Next ${SCORE_WINDOW_SIZE} bars`}
                    >
                      Next ›
                    </button>
                  )}
                </div>
              )}
              {showNoteHints && score.events[evIdxForOverlay] && (
                <span className="rounded-md border border-[#e2b714]/40 bg-[#e2b714]/15 px-2 py-0.5 font-semibold text-[#e2b714]">
                  Play:{' '}
                  {score.events[evIdxForOverlay].notes
                    .map((n) => n.pitchName)
                    .join(' + ')}
                </span>
              )}
            </div>
            <div className="flex min-w-0 flex-nowrap items-center justify-end gap-1.5 overflow-hidden">
              {spelledFeedback.length > 0 && (
                <>
                  <span className="shrink-0 text-[#7b8090]">Played:</span>
                  {spelledFeedback.slice(-3).map((f, idx) => (
                    <span
                      key={`${f.midi}-${idx}`}
                      className={`shrink-0 rounded-md px-2 py-0.5 font-semibold border ${
                        f.status === 'hit'
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-red-500/40 bg-red-500/15 text-red-300'
                      }`}
                    >
                      {f.spelled.label}
                      {f.dir === 'down'
                        ? ' (too high ↓)'
                        : f.dir === 'up'
                          ? ' (too low ↑)'
                          : ''}
                    </span>
                  ))}
                </>
              )}
            </div>
          </div>
        )}
        {renderError && (
          <div className="mb-3 rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
            Sheet render error: {renderError}
          </div>
        )}
        <div
          ref={scrollContainerRef}
          aria-label="Scrollable sheet music viewport"
          data-scroll-locked={scrollUnlocked ? 'false' : 'true'}
          tabIndex={-1}
          style={{ overflowAnchor: 'none' }}
          className={`relative w-full overflow-y-auto pr-1 ${
            scrollUnlocked
              ? 'overflow-x-auto'
              : 'overflow-x-hidden touch-none select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
          } ${renderError ? 'hidden' : 'h-[min(640px,68vh)] sm:h-[min(660px,70vh)]'}`}
        >
          <div
            ref={osmdContainerRef}
            style={{ contain: 'layout style', overflowAnchor: 'none' }}
            className="osmd-container relative min-h-[180px] w-full flex flex-col"
          />
          {!renderError && (
            <div
              aria-hidden="true"
              className="h-[560px] w-full shrink-0 pointer-events-none"
            />
          )}
        </div>
      </div>
    );
  }
);

SheetDisplayInner.displayName = 'SheetDisplay';

export const SheetDisplay = memo(SheetDisplayInner);
