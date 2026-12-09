import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act, createRef } from 'react';
import JSZip from 'jszip';
import { parseMusicXml, unpackMusicXmlFile } from '../musicxmlParser';
import { BUILT_IN_CORPUS } from '../../corpus/builtInPieces';
import { RunTimelineChart } from '../../components/RunCharts';
import { TempoRunSummary } from '../types';

import { ParsedScore } from '../types';
import { SheetDisplay, SheetDisplayHandle } from '../../components/SheetDisplay';

let mockOsmdLoadCount = 0;
let mockOsmdPageHook: ((xml: string) => {
  steps: Array<{
    measureIdx: number;
    relBeatQuarter: number;
    globalBeatQuarter: number;
    midi: number;
    sysIdx: number;
  }>;
  setColorSpy: ReturnType<typeof vi.fn>;
} | null) | null = null;

(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

// Mock OSMD SVG DOM rendering & Tone WebAudio in jsdom
vi.mock('opensheetmusicdisplay', () => {
  class MockCursor {
    private steps: Array<{
      measureIdx: number;
      relBeatQuarter: number;
      globalBeatQuarter: number;
      midi: number;
      sysIdx: number;
    }> = [];
    private stepPtr = 0;
    private setColorSpy: ReturnType<typeof vi.fn> | null = null;
    private systemsRef: unknown[] = [];

    Iterator = {
      EndReached: true,
      CurrentMeasureIndex: 0,
      CurrentRelativeInMeasureTimestamp: { RealValue: 0 },
      CurrentSourceTimestamp: { RealValue: 0 },
    };
    cursorElement = document.createElement('img');

    configureSteps(
      steps: Array<{
        measureIdx: number;
        relBeatQuarter: number;
        globalBeatQuarter: number;
        midi: number;
        sysIdx: number;
      }>,
      setColorSpy: ReturnType<typeof vi.fn>,
      systemsRef: unknown[]
    ) {
      this.steps = steps;
      this.setColorSpy = setColorSpy;
      this.systemsRef = systemsRef;
      this.reset();
    }

    private syncIterator() {
      if (this.stepPtr >= this.steps.length) {
        this.Iterator.EndReached = true;
        return;
      }
      const st = this.steps[this.stepPtr];
      this.Iterator.EndReached = false;
      this.Iterator.CurrentMeasureIndex = st.measureIdx;
      this.Iterator.CurrentRelativeInMeasureTimestamp = { RealValue: st.relBeatQuarter / 4 };
      this.Iterator.CurrentSourceTimestamp = { RealValue: st.globalBeatQuarter / 4 };
    }

    reset() {
      this.stepPtr = 0;
      this.syncIterator();
    }
    next() {
      this.stepPtr++;
      this.syncIterator();
    }
    show() {}
    hide() {}
    update() {}
    GNotesUnderCursor() {
      if (this.stepPtr >= this.steps.length) return [];
      const st = this.steps[this.stepPtr];
      const sysObj = this.systemsRef[st.sysIdx];
      const spy = this.setColorSpy;
      return [
        {
          sourceNote: {
            isRest: () => false,
            halfTone: st.midi - 12,
          },
          parentVoiceEntry: {
            parentStaffEntry: {
              parentMeasure: { ParentMusicSystem: sysObj },
            },
          },
          setColor: (color: string) => {
            spy?.(st.measureIdx, st.midi, color);
          },
        },
      ];
    }
  }

  class MockOSMD {
    cursor = new MockCursor();
    Zoom = 1;
    GraphicSheet?: { MusicPages: Array<{ MusicSystems: unknown[] }> };
    private pendingXml = '';

    async load(xml: string) {
      mockOsmdLoadCount++;
      this.pendingXml = xml;
      return {};
    }
    render() {
      const hooked = mockOsmdPageHook?.(this.pendingXml);
      if (hooked) {
        const sysCount = Math.max(1, ...hooked.steps.map((s) => s.sysIdx + 1));
        const systems = Array.from({ length: sysCount }, (_, idx) => ({
          PositionAndShape: {
            AbsolutePosition: { y: idx * 25 },
            BorderTop: 0,
            BorderBottom: 12,
          },
          GraphicalMeasures: [],
        }));
        this.GraphicSheet = { MusicPages: [{ MusicSystems: systems }] };
        this.cursor.configureSteps(hooked.steps, hooked.setColorSpy, systems);
      }
    }
    setOptions() {}
    IsReadyToRender() {
      return true;
    }
  }

  return {
    OpenSheetMusicDisplay: MockOSMD,
    VexFlowGraphicalNote: class {},
  };
});

vi.mock('tone', () => {
  class MockPolySynth {
    maxPolyphony = 24;
    connect() {
      return this;
    }
    triggerAttack() {}
    triggerRelease() {}
    releaseAll() {}
  }
  class MockSynth {
    toDestination() {
      return this;
    }
    triggerAttackRelease() {}
  }
  class MockFilter {
    toDestination() {
      return this;
    }
  }
  class MockVolume {
    connect() {
      return this;
    }
  }
  return {
    start: async () => {},
    now: () => 0,
    getContext: () => ({ state: 'running' }),
    PolySynth: MockPolySynth,
    Synth: MockSynth,
    Filter: MockFilter,
    Volume: MockVolume,
  };
});

describe('MXL Archive & React WebUI Smoke Tests', () => {
  beforeEach(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
  });

  it('unpacks compressed .mxl MusicXML archives via META-INF/container.xml', async () => {
    const piece = BUILT_IN_CORPUS[0];
    const zip = new JSZip();
    zip.file(
      'META-INF/container.xml',
      '<?xml version="1.0"?><container><rootfiles><rootfile full-path="score/minuet.musicxml"/></rootfiles></container>'
    );
    zip.file('score/minuet.musicxml', piece.musicXml);

    const uint8 = await zip.generateAsync({ type: 'uint8array' });
    const fakeFile = {
      name: 'minuet.mxl',
      async arrayBuffer() {
        return uint8.buffer.slice(
          uint8.byteOffset,
          uint8.byteOffset + uint8.byteLength
        );
      },
      async text() {
        return '';
      },
    } as unknown as File;

    const extracted = await unpackMusicXmlFile(fakeFile);
    const parsed = parseMusicXml(extracted);
    expect(parsed.title).toBe(piece.title);
    expect(parsed.totalMeasures).toBe(piece.measuresCount);
  });

  it('mounts App, switches words/quotes modes, adjusts slider, and opens modals cleanly', async () => {
    const { default: App } = await import('../../App');
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });

    // Verify branding, Note Mode detent, and Virtual Keyboard rendered
    expect(container.textContent).toContain('monkeychord');
    expect(container.textContent).toContain('NOTE MODE');
    expect(container.textContent).toContain('Live Keyboard');

    // Switch to Quotes mode
    const quotesBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'quotes'
    );
    expect(quotesBtn).toBeDefined();
    await act(async () => {
      quotesBtn!.click();
    });
    expect(container.textContent).toContain('Shuffle All Pieces');

    // Open Corpus modal and verify built-in pieces render
    const corpusBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Corpus')
    );
    expect(corpusBtn).toBeDefined();
    await act(async () => {
      corpusBtn!.click();
    });
    expect(container.textContent).toContain('Quotes Library (MusicXML Corpus)');
    expect(container.textContent).toContain('Method Books & Finger Studies');
    expect(container.textContent).toContain('Video Game Soundtracks');
    expect(container.textContent).toContain('Lvl 1 · Starter');
    expect(container.textContent).toContain('Skills:');
    expect(container.textContent).toContain('Minuet in G Major');
    expect(container.textContent).toContain('Gymnopédie No. 1');

    // Close Corpus modal, open Telemetry modal
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    const telemetryBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Telemetry')
    );
    await act(async () => {
      telemetryBtn!.click();
    });
    expect(container.textContent).toContain('Practice Telemetry & Analytics');
    expect(container.textContent).toContain('Time Spent');
    expect(container.textContent).toContain('Tests Finished');
    expect(container.textContent).toContain('Flow Elo');
    expect(container.textContent).toContain('Rhythm Elo');
    expect(container.textContent).toContain('Note Elo');
    expect(container.textContent).toContain('All 3 Elos');
    expect(container.textContent).not.toContain('Personal Difficulty Weight Regression');

    // Close Telemetry, open Settings
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    const settingsBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Settings')
    );
    await act(async () => {
      settingsBtn!.click();
    });
    expect(container.textContent).toContain('Web MIDI Keyboard');
    expect(container.textContent).toContain('MIDI Learn');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  }, 15000);

  it('displays ±55ms/±195ms window on Training Mode RunTimelineChart vs ±35ms/±150ms in Free Play', async () => {
    const baseRun: TempoRunSummary = {
      id: 1,
      timestamp: Date.now(),
      mode: 'tempo',
      sourceKind: 'words',
      sourceTitle: 'C Major',
      keyName: 'C Major',
      pattern: 'notes',
      staff: 'treble',
      range: '5key',
      bpm: 60,
      nativeBpm: 60,
      wBeat: 1,
      wTargetBefore: 0,
      wTargetAfter: 0,
      scoreRun: 0.95,
      pitchAccuracy: 1,
      meanDeltaMs: -3,
      jitterMs: 40,
      medianLatencyMs: 0,
      npm: 60,
      eps: 1,
      totalNotes: 2,
      matchedNotes: 2,
      missedNotes: 0,
      extraNotes: 0,
      adaptiveAction: 'manual',
      trainingMode: true,
      eventDetails: [
        { eventIndex: 0, beatPos: 0, pitches: [60], meanDeltaMs: -45, score: 1, missedCount: 0 },
        { eventIndex: 1, beatPos: 1, pitches: [62], meanDeltaMs: 10, score: 1, missedCount: 0 },
      ],
    };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<RunTimelineChart run={baseRun} matchWindowMs={150} />);
    });
    expect(container.textContent).toContain('±55ms deadzone · ±195ms window');

    await act(async () => {
      root.render(<RunTimelineChart run={{ ...baseRun, trainingMode: false }} matchWindowMs={150} />);
    });
    expect(container.textContent).toContain('±35ms deadzone · ±150ms window');

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('reuses LRU-cached OSMD page slots when flipping between sheet pages without re-loading', async () => {
    mockOsmdLoadCount = 0;
    const measuresXml = Array.from({ length: 40 }, (_, i) => {
      const m = i + 1;
      const attr =
        m === 1
          ? '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'
          : '';
      return `<measure number="${m}">${attr}<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure>`;
    }).join('');
    const bigXml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measuresXml}</part></score-partwise>`;
    const parsed: ParsedScore = parseMusicXml(bigXml, 'Long Cached Etude');
    expect(parsed.totalMeasures).toBe(40);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<SheetDisplay score={parsed} sheetTheme="dark" />);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain('mm. 1–12 / 40');
    const loadsAfterPage0 = mockOsmdLoadCount;
    expect(loadsAfterPage0).toBe(1);

    // Locked by default: Prev/Next manual scrub controls stay hidden until user clicks Locked -> Unlocked
    expect(
      Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Next')
      )
    ).toBeUndefined();
    const unlockBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Locked'
    );
    expect(unlockBtn).toBeDefined();
    await act(async () => {
      unlockBtn!.click();
    });

    const nextBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Next')
    );
    expect(nextBtn).toBeDefined();
    await act(async () => {
      nextBtn!.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain('mm. 13–24 / 40');
    const loadsAfterPage1 = mockOsmdLoadCount;
    expect(loadsAfterPage1).toBe(2);

    const prevBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Prev')
    );
    expect(prevBtn).toBeDefined();
    await act(async () => {
      prevBtn!.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain('mm. 1–12 / 40');
    // Cached slot reuse: returning to page 0 must NOT invoke osmd.load() again
    expect(mockOsmdLoadCount).toBe(loadsAfterPage1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('preserves note coloring and viewport auto-scroll across Page 1 -> Page 2 -> Page 3 even with boundary tie beat shifts', async () => {
    const measuresXml = Array.from({ length: 40 }, (_, i) => {
      const m = i + 1;
      const attr =
        m === 1
          ? '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'
          : '';
      return `<measure number="${m}">${attr}<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure>`;
    }).join('');
    const bigXml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measuresXml}</part></score-partwise>`;
    const parsed: ParsedScore = parseMusicXml(bigXml, 'Multi-Page Sync Etude');

    const colorSpy = vi.fn();
    // Simulate OSMD global CurrentSourceTimestamp drifting by +0.5 beats on Page 2 (measures 13-24)
    // due to an upstream boundary tie, while CurrentMeasureIndex & CurrentRelativeInMeasureTimestamp align cleanly.
    mockOsmdPageHook = (xml: string) => {
      if (xml.includes('number="13"')) {
        return {
          setColorSpy: colorSpy,
          steps: Array.from({ length: 12 }, (_, localM) => ({
            measureIdx: localM,
            relBeatQuarter: 0,
            globalBeatQuarter: localM * 4 + 0.5, // Drifted global timestamp!
            midi: 60,
            sysIdx: Math.floor(localM / 4),
          })),
        };
      }
      if (xml.includes('number="25"')) {
        return {
          setColorSpy: colorSpy,
          steps: Array.from({ length: 12 }, (_, localM) => ({
            measureIdx: localM,
            relBeatQuarter: 0,
            globalBeatQuarter: localM * 4,
            midi: 60,
            sysIdx: Math.floor(localM / 4),
          })),
        };
      }
      return {
        setColorSpy: colorSpy,
        steps: Array.from({ length: 12 }, (_, localM) => ({
          measureIdx: localM,
          relBeatQuarter: 0,
          globalBeatQuarter: localM * 4,
          midi: 60,
          sysIdx: Math.floor(localM / 4),
        })),
      };
    };

    const sheetRef = createRef<SheetDisplayHandle>();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(<SheetDisplay ref={sheetRef} score={parsed} sheetTheme="dark" />);
        await Promise.resolve();
        await Promise.resolve();
      });

      const scrollVp = container.querySelector(
        '[aria-label="Scrollable sheet music viewport"]'
      ) as HTMLElement;
      expect(scrollVp).toBeTruthy();
      Object.defineProperty(scrollVp, 'clientHeight', { value: 360, configurable: true });
      const scrollToSpy = vi.fn((opts: { top?: number } | number) => {
        if (typeof opts === 'object' && typeof opts.top === 'number') {
          scrollVp.scrollTop = opts.top;
        }
      });
      scrollVp.scrollTo = scrollToSpy as unknown as typeof scrollVp.scrollTo;

      // Cross from Page 1 (event 11) to Page 2 (event 12)
      await act(async () => {
        sheetRef.current?.moveCursorToEvent(12);
        sheetRef.current?.setEventColor(12, 'partial');
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(container.textContent).toContain('mm. 13–24 / 40');
      // Event 12's pending highlight applied immediately on Page 2 mount
      expect(colorSpy).toHaveBeenCalledWith(0, 60, '#e2b714');

      // Advance down Page 2 into lower system (measure 21 -> localM 8 -> sysIdx 2, y = 500px)
      scrollToSpy.mockClear();
      colorSpy.mockClear();
      await act(async () => {
        sheetRef.current?.moveCursorToEvent(20);
        sheetRef.current?.setEventColor(20, 'partial');
      });
      expect(colorSpy).toHaveBeenCalledWith(8, 60, '#e2b714');
      expect(scrollToSpy).toHaveBeenCalled();

      // Advance onto Page 3 (measures 25-36)
      colorSpy.mockClear();
      await act(async () => {
        sheetRef.current?.moveCursorToEvent(24);
        sheetRef.current?.setEventColor(24, 'partial');
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(container.textContent).toContain('mm. 25–36 / 40');
      expect(colorSpy).toHaveBeenCalledWith(0, 60, '#e2b714');
    } finally {
      mockOsmdPageHook = null;
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });

  it('stitches adjacent pages continuously on sequential advance and unloads prior page once scrolled past viewport', async () => {
    const measuresXml = Array.from({ length: 40 }, (_, i) => {
      const m = i + 1;
      const attr =
        m === 1
          ? '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'
          : '';
      return `<measure number="${m}">${attr}<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure>`;
    }).join('');
    const bigXml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measuresXml}</part></score-partwise>`;
    const parsed: ParsedScore = parseMusicXml(bigXml, 'Continuous Stitch Score');

    const sheetRef = createRef<SheetDisplayHandle>();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(<SheetDisplay ref={sheetRef} score={parsed} sheetTheme="dark" />);
        await Promise.resolve();
        await Promise.resolve();
      });

      const osmdContainer = container.querySelector('.osmd-container') as HTMLElement;
      const scrollVp = container.querySelector(
        '[aria-label="Scrollable sheet music viewport"]'
      ) as HTMLElement;
      expect(osmdContainer.children.length).toBe(1);
      Object.defineProperty(scrollVp, 'clientHeight', { value: 520, configurable: true });
      const page0Slot = osmdContainer.children[0] as HTMLElement;
      Object.defineProperty(page0Slot, 'offsetHeight', { value: 440, configurable: true });
      Object.defineProperty(page0Slot, 'offsetTop', { value: 0, configurable: true });

      // Advance sequentially from Page 1 (pageIdx 0) onto Page 2 (pageIdx 1): Page 1 stays stitched above Page 2
      await act(async () => {
        sheetRef.current?.moveCursorToEvent(12);
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(osmdContainer.children.length).toBe(2);
      expect(osmdContainer.children[0]).toBe(page0Slot);

      // Wait for smooth scroll settle unload (180ms), before idle next-page stitcher confuses slot count
      scrollVp.scrollTop = 460;
      await act(async () => {
        scrollVp.dispatchEvent(new Event('scroll'));
        await new Promise((r) => window.setTimeout(r, 240));
      });
      // Prior page (page0Slot) unloaded cleanly from DOM and scrollTop compensated by exact removed height (460 - 440 = 20)
      expect(page0Slot.isConnected).toBe(false);
      expect(osmdContainer.children[0]).not.toBe(page0Slot);
      expect(scrollVp.scrollTop).toBe(20);
      // Verify wheel scrubbing is prevented while Locked and allowed once Unlocked
      const lockedWheel = new WheelEvent('wheel', { deltaY: 120, cancelable: true });
      scrollVp.dispatchEvent(lockedWheel);
      expect(lockedWheel.defaultPrevented).toBe(true);

      const lockBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Locked'
      );
      expect(lockBtn).toBeDefined();
      await act(async () => {
        lockBtn!.click();
      });
      const unlockedWheel = new WheelEvent('wheel', { deltaY: 120, cancelable: true });
      scrollVp.dispatchEvent(unlockedWheel);
      expect(unlockedWheel.defaultPrevented).toBe(false);
    } finally {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });

  it('pre-renders and stitches Page 2 below Page 1 while Page 1 is active and re-stitches after ResizeObserver resize', async () => {
    const measuresXml = Array.from({ length: 40 }, (_, i) => {
      const m = i + 1;
      const attr =
        m === 1
          ? '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'
          : '';
      return `<measure number="${m}">${attr}<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure>`;
    }).join('');
    const bigXml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measuresXml}</part></score-partwise>`;
    const parsed: ParsedScore = parseMusicXml(bigXml, 'Resize Stitch Score');

    let resizeCallback: ResizeObserverCallback | null = null;
    const prevRO = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          <SheetDisplay score={parsed} sheetTheme="dark" isAudioPlaying={true} />
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      const osmdContainer = container.querySelector('.osmd-container') as HTMLElement;
      expect(osmdContainer.children.length).toBe(1);

      // Even while audio is playing, Page 2 builds and stitches visibly below Page 1 quickly
      await act(async () => {
        await new Promise((r) => window.setTimeout(r, 380));
      });
      expect(osmdContainer.children.length).toBe(2);
      const initialPage1 = osmdContainer.children[0] as HTMLElement;
      const initialPage2 = osmdContainer.children[1] as HTMLElement;
      expect(initialPage2.style.visibility).toBe('visible');
      expect(initialPage2.style.height).toBe('auto');

      // Simulate Zen / Fullscreen resize (>= 24px width change): Page 2 is rebuilt and re-stitched cleanly
      let mockWidth = 900;
      Object.defineProperty(osmdContainer, 'clientWidth', {
        get: () => mockWidth,
        configurable: true,
      });
      await act(async () => {
        resizeCallback?.(
          [{ contentRect: { width: 900 } } as ResizeObserverEntry],
          {} as ResizeObserver
        );
        mockWidth = 1080;
        resizeCallback?.(
          [{ contentRect: { width: 1080 } } as ResizeObserverEntry],
          {} as ResizeObserver
        );
        await new Promise((r) => window.setTimeout(r, 600));
      });

      expect(osmdContainer.children.length).toBe(2);
      expect(osmdContainer.children[0]).toBe(initialPage1);
      expect(osmdContainer.children[1]).not.toBe(initialPage2);
      expect((osmdContainer.children[1] as HTMLElement).style.visibility).toBe('visible');
      expect((osmdContainer.children[1] as HTMLElement).style.height).toBe('auto');
    } finally {
      globalThis.ResizeObserver = prevRO;
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });

  it('prevents mid-animation prior-page unload and native scroll-anchor double-subtraction snap-back', async () => {
    const measuresXml = Array.from({ length: 40 }, (_, i) => {
      const m = i + 1;
      const attr =
        m === 1
          ? '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'
          : '';
      return `<measure number="${m}">${attr}<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure>`;
    }).join('');
    const bigXml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measuresXml}</part></score-partwise>`;
    const parsed: ParsedScore = parseMusicXml(bigXml, 'Anti Snap-Back Score');

    const dummySpy = vi.fn();
    mockOsmdPageHook = () => ({
      setColorSpy: dummySpy,
      steps: Array.from({ length: 12 }, (_, localM) => ({
        measureIdx: localM,
        relBeatQuarter: 0,
        globalBeatQuarter: localM * 4,
        midi: 60,
        sysIdx: Math.floor(localM / 4),
      })),
    });

    const sheetRef = createRef<SheetDisplayHandle>();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(<SheetDisplay ref={sheetRef} score={parsed} sheetTheme="dark" />);
        await Promise.resolve();
        await Promise.resolve();
      });

      const scrollVp = container.querySelector(
        '[aria-label="Scrollable sheet music viewport"]'
      ) as HTMLElement;
      const osmdContainer = container.querySelector('.osmd-container') as HTMLElement;
      expect(scrollVp.style.overflowAnchor).toBe('none');
      expect(osmdContainer.style.overflowAnchor).toBe('none');

      Object.defineProperty(scrollVp, 'clientHeight', { value: 520, configurable: true });
      const page0Slot = osmdContainer.children[0] as HTMLElement;
      Object.defineProperty(page0Slot, 'offsetHeight', { value: 734, configurable: true });
      Object.defineProperty(page0Slot, 'offsetTop', { value: 0, configurable: true });

      // Simulate native browser scroll-anchoring subtracting offsetHeight on DOM removal
      let scrollTopVal = 0;
      let page1Slot: HTMLElement | null = null;
      Object.defineProperty(scrollVp, 'scrollTop', {
        get: () => scrollTopVal,
        set: (v: number) => {
          scrollTopVal = v;
        },
        configurable: true,
      });
      scrollVp.scrollTo = vi.fn(() => {
        // Leave scrollTop partway through a smooth scroll intentionally
      }) as unknown as typeof scrollVp.scrollTo;

      await act(async () => {
        sheetRef.current?.moveCursorToEvent(12);
        await Promise.resolve();
        await Promise.resolve();
      });
      page1Slot = osmdContainer.children[1] as HTMLElement;
      Object.defineProperty(page1Slot, 'offsetTop', {
        get: () => (page0Slot.isConnected ? 734 : 0),
        configurable: true,
      });

      // Trigger scroll to Page 2 sys 1 (targetTop = 734 + 250 - 8 = 976), stall halfway at 760:
      // prior page must NOT unload early and interrupt smooth scrolling
      await act(async () => {
        sheetRef.current?.moveCursorToEvent(16);
        scrollTopVal = 760;
        scrollVp.dispatchEvent(new Event('scroll'));
        await new Promise((r) => window.setTimeout(r, 220));
      });
      expect(page0Slot.isConnected).toBe(true);

      // Even if DOM removal fires after arrival with an underlying scroll-anchor shift (976 -> 242),
      // removePriorSlotPreservingScroll must not double-subtract 734 down to 0.
      const origRemove = page0Slot.remove.bind(page0Slot);
      page0Slot.remove = () => {
        origRemove();
        scrollTopVal = 242; // Browser natively shifted scrollTop (976 - 734)
      };

      scrollTopVal = 976;
      await act(async () => {
        scrollVp.dispatchEvent(new Event('scrollend'));
        await new Promise((r) => window.setTimeout(r, 220));
      });
      expect(page0Slot.isConnected).toBe(false);
      expect(scrollTopVal).toBe(242);
    } finally {
      mockOsmdPageHook = null;
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });

  it('compensates scrollTop accurately when removing prior page clamps scrollHeight near a short final page', async () => {
    const measuresXml = Array.from({ length: 40 }, (_, i) => {
      const m = i + 1;
      const attr =
        m === 1
          ? '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>'
          : '';
      return `<measure number="${m}">${attr}<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure>`;
    }).join('');
    const bigXml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measuresXml}</part></score-partwise>`;
    const parsed: ParsedScore = parseMusicXml(bigXml, 'Clamp Compensate Score');

    const dummySpy = vi.fn();
    mockOsmdPageHook = () => ({
      setColorSpy: dummySpy,
      steps: Array.from({ length: 12 }, (_, localM) => ({
        measureIdx: localM,
        relBeatQuarter: 0,
        globalBeatQuarter: localM * 4,
        midi: 60,
        sysIdx: Math.floor(localM / 4),
      })),
    });

    const sheetRef = createRef<SheetDisplayHandle>();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(<SheetDisplay ref={sheetRef} score={parsed} sheetTheme="dark" />);
        await Promise.resolve();
        await Promise.resolve();
      });

      const scrollVp = container.querySelector(
        '[aria-label="Scrollable sheet music viewport"]'
      ) as HTMLElement;
      const osmdContainer = container.querySelector('.osmd-container') as HTMLElement;
      Object.defineProperty(scrollVp, 'clientHeight', { value: 660, configurable: true });
      const page0Slot = osmdContainer.children[0] as HTMLElement;
      Object.defineProperty(page0Slot, 'offsetHeight', { value: 695, configurable: true });
      Object.defineProperty(page0Slot, 'offsetTop', { value: 0, configurable: true });

      let scrollTopVal = 0;
      let page1Slot: HTMLElement | null = null;
      Object.defineProperty(scrollVp, 'scrollTop', {
        get: () => scrollTopVal,
        set: (v: number) => {
          scrollTopVal = v;
        },
        configurable: true,
      });

      await act(async () => {
        sheetRef.current?.moveCursorToEvent(12);
        await Promise.resolve();
        await Promise.resolve();
      });
      page1Slot = osmdContainer.children[1] as HTMLElement;
      Object.defineProperty(page1Slot, 'offsetTop', {
        get: () => (page0Slot.isConnected ? 695 : 0),
        configurable: true,
      });

      // Simulate Chrome clamping scrollTop (839 -> 768) when removing priorPage drops maxScroll near short tail
      const origRemove = page0Slot.remove.bind(page0Slot);
      page0Slot.remove = () => {
        origRemove();
        scrollTopVal = 768;
      };

      scrollTopVal = 839;
      await act(async () => {
        scrollVp.dispatchEvent(new Event('scrollend'));
        await new Promise((r) => window.setTimeout(r, 220));
      });
      expect(page0Slot.isConnected).toBe(false);
      // Must land at exact 839 - 695 = 144, NOT stay stranded at clamped 768!
      expect(scrollTopVal).toBe(144);
    } finally {
      mockOsmdPageHook = null;
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });
});
