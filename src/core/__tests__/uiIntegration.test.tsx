import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Enable React 19 act environment for jsdom tests
(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

// Mock ResizeObserver & OSMD SVG internals for jsdom environment
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as Record<string, unknown>).ResizeObserver = MockResizeObserver;

vi.mock('opensheetmusicdisplay', () => {
  class MockOSMD {
    Zoom = 1;
    cursor = {
      reset: vi.fn(),
      next: vi.fn(),
      show: vi.fn(),
      hide: vi.fn(),
      update: vi.fn(),
      cursorElement: document.createElement('img'),
      Iterator: {
        EndReached: true,
        CurrentSourceTimestamp: { RealValue: 0 },
      },
      GNotesUnderCursor: () => [],
    };
    constructor(_container: HTMLElement, _opts?: unknown) {}
    async load(_xml: string) {
      return {};
    }
    render() {}
    setOptions(_opts: unknown) {}
    IsReadyToRender() {
      return true;
    }
  }
  return {
    OpenSheetMusicDisplay: MockOSMD,
    VexFlowGraphicalNote: class {},
  };
});

vi.mock('tone', () => ({
  getContext: () => ({ state: 'suspended' }),
  start: vi.fn(async () => {}),
  now: () => 0,
  Filter: class {
    toDestination() {
      return this;
    }
  },
  Volume: class {
    connect() {
      return this;
    }
  },
  PolySynth: class {
    maxPolyphony = 24;
    connect() {
      return this;
    }
    triggerAttack() {}
    triggerRelease() {}
    releaseAll() {}
  },
  Synth: class {
    toDestination() {
      return this;
    }
    triggerAttackRelease() {}
  },
}));

import App from '../../App';

describe('Monkeychord WebUI Integration', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('mounts App, switches between words and quotes, adjusts slider to Tempo Mode, and opens modals', async () => {
    await act(async () => {
      root.render(<App />);
    });

    expect(container.textContent).toContain('monkeychord');
    expect(container.textContent).toContain('NOTE MODE');
    expect(container.textContent).toContain('Live Keyboard');
    expect(container.textContent).toContain('Sample (');
    expect(container.textContent).toContain('arpeggios');

    // Click 'quotes' button
    const buttons = Array.from(container.querySelectorAll('button'));
    const quotesBtn = buttons.find((b) => b.textContent?.trim() === 'quotes');
    expect(quotesBtn).toBeDefined();

    await act(async () => {
      quotesBtn!.click();
    });

    // Open More drawer to see Quotes slice/import controls
    const moreBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('More')
    );
    expect(moreBtn).toBeDefined();
    await act(async () => {
      moreBtn!.click();
    });
    expect(container.textContent).toContain('+ Import MusicXML');
    expect(container.textContent).toContain('Random');
    expect(container.textContent).toContain('Fixed');

    // Toggle Random -> easy keys in quotes, then switch back to Fixed
    const randomBtnQuotes = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Random'
    );
    expect(randomBtnQuotes).toBeDefined();
    await act(async () => {
      randomBtnQuotes!.click();
    });
    expect(container.textContent).toContain('12 keys');
    expect(container.textContent).toContain('easy keys');
    const easyKeysBtnQuotes = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'easy keys'
    );
    await act(async () => {
      easyKeysBtnQuotes!.click();
    });
    const fixedBtnQuotes = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Fixed'
    );
    await act(async () => {
      fixedBtnQuotes!.click();
    });
    expect(
      container.querySelector('select[aria-label="Quotes fixed key"]')
    ).toBeTruthy();

    // Open Corpus modal
    const corpusBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Corpus (')
    );
    expect(corpusBtn).toBeDefined();
    await act(async () => {
      corpusBtn!.click();
    });
    expect(container.textContent).toContain('Quotes Library (MusicXML Corpus)');
    expect(container.textContent).toContain('Minuet in G Major');
    expect(container.textContent).toContain('Gymnopédie No. 1');

    // Select a piece to close modal and load it
    const practiceBtns = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.textContent?.includes('Practice')
    );
    expect(practiceBtns.length).toBeGreaterThanOrEqual(8);
    await act(async () => {
      practiceBtns[0].click();
    });
    expect(container.textContent).not.toContain('Quotes Library (MusicXML Corpus)');

    // Open Telemetry modal
    const telemetryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Telemetry')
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
    expect(container.textContent).toContain('Export JSON');
    expect(container.textContent).toContain('Import JSON');

    // Close Telemetry modal via Escape
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(container.textContent).not.toContain(
      'Practice Telemetry & Analytics'
    );

    // Open Settings modal
    const settingsBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Settings')
    );
    await act(async () => {
      settingsBtn!.click();
    });
    expect(container.textContent).toContain('Web MIDI Keyboard');
    expect(container.textContent).toContain('MIDI Learn');

    // Close Settings and verify 4 equal top-level modes: Training | Flow | Rhythm | Note
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(container.textContent).not.toContain('auto on');
    expect(container.textContent).not.toContain('auto off');

    const findTopModeBtn = (label: string) =>
      Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === label
      );

    const trainingBtn = findTopModeBtn('Training');
    expect(trainingBtn).toBeDefined();
    await act(async () => {
      trainingBtn!.click();
    });
    expect(container.textContent).toContain('Level-Locked Curriculum');
    expect(container.textContent).toContain('Right Hand Home Row');
    expect(container.textContent).not.toContain('+ Import MusicXML');

    const rhythmBtn = findTopModeBtn('Rhythm');
    expect(rhythmBtn).toBeDefined();
    await act(async () => {
      rhythmBtn!.click();
    });
    expect(container.textContent).toContain('Pulse & Holds');
    expect(container.textContent).toContain('+ Subdivisions & Rests');

    const flowBtn = findTopModeBtn('Flow');
    expect(flowBtn).toBeDefined();
    await act(async () => {
      flowBtn!.click();
    });
    expect(container.textContent).toContain('arpeggios');
    expect(container.textContent).toContain('FLOW BPM');

    const noteModeBtn = findTopModeBtn('Note');
    expect(noteModeBtn).toBeDefined();
    await act(async () => {
      noteModeBtn!.click();
    });
    expect(container.textContent).toContain('NOTE MODE');

    // Open Fact Sheet modal
    const factSheetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Fact Sheet')
    );
    expect(factSheetBtn).toBeDefined();
    await act(async () => {
      factSheetBtn!.click();
    });
    expect(container.textContent).toContain('Music Reading Fact Sheet (Zero Jargon)');
    expect(container.textContent).toContain('Treble Clef (G Clef)');
    expect(container.textContent).toContain('Key Signatures Cheat Sheet');
    expect(container.textContent).toContain('Fermata');
    const dynFilterBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Dynamics'
    );
    expect(dynFilterBtn).toBeDefined();
    await act(async () => {
      dynFilterBtn!.click();
    });
    expect(container.textContent).toContain('sfz · fp · subito p');
    expect(container.textContent).not.toContain('Treble Clef (G Clef)');
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    // Switch into Free Play 'words' + 'notes' + toggle hints ON + play first hinted key in Wait Mode -> advances cleanly
    const wordsBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'words'
    );
    await act(async () => {
      wordsBtn!.click();
    });
    // Ensure More drawer labels every section consistently in words mode as well
    if (!container.textContent?.includes('Options')) {
      const moreToggle = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('More')
      );
      await act(async () => {
        moreToggle!.click();
      });
    }
    expect(container.textContent).toContain('Key');
    expect(container.textContent).toContain('Options');
    expect(container.textContent).toContain('Bars');
    expect(container.textContent).toContain('View');
    const patternSelect = container.querySelector(
      'select[aria-label="Words pattern"]'
    ) as HTMLSelectElement;
    await act(async () => {
      patternSelect.value = 'notes';
      patternSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const hintsBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'hints'
    );
    expect(hintsBtn).toBeDefined();
    await act(async () => {
      hintsBtn!.click();
    });
    const hintBannerMatch = container.textContent?.match(/hint:\s*([A-G][#b]?\d)/);
    expect(hintBannerMatch).toBeTruthy();
    const targetPitch = hintBannerMatch![1];
    expect(container.textContent).toContain('event 1/');
    const targetKeyBtn = container.querySelector(
      `button[aria-label="Piano key ${targetPitch}"]`
    ) as HTMLButtonElement;
    expect(targetKeyBtn).toBeTruthy();
    expect(targetKeyBtn.className).toContain('bg-[#fef08a]');
    await act(async () => {
      targetKeyBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(container.textContent).toContain('event 2/');

    // Pressing Tab triggers restart / new test immediately
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    });
    expect(container.textContent).toContain('event 1/');

    // Switch from Note into Flow Mode -> verify BPM controls appear
    const switchFlowBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Flow'
    );
    expect(switchFlowBtn).toBeDefined();
    await act(async () => {
      switchFlowBtn!.click();
    });
    expect(container.textContent).toContain('FLOW BPM');

    const changeSelect = async (el: HTMLSelectElement, val: string) => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        'value'
      )?.set;
      await act(async () => {
        setter?.call(el, val);
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };

    // Change digital piano voice
    const voiceSelect = container.querySelector(
      'select[aria-label="Digital piano voice"]'
    ) as HTMLSelectElement;
    expect(voiceSelect).toBeTruthy();
    await changeSelect(voiceSelect, 'harpsichord');
    expect(voiceSelect.value).toBe('harpsichord');

    // Lock tempo to piece's original tempo and verify dynamic BPM update on piece switch
    const quotesBtn2 = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'quotes'
    );
    await act(async () => {
      quotesBtn2!.click();
    });
    const pieceSelect = container.querySelector(
      'select[aria-label="Quotes piece"]'
    ) as HTMLSelectElement;
    await changeSelect(pieceSelect, 'chopin-em-prelude');
    const origLockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('100% (62 BPM)')
    );
    expect(origLockBtn).toBeDefined();
    await act(async () => {
      origLockBtn!.click();
    });
    expect(container.textContent).toContain('Original Lock (62)');
    expect(container.textContent).toContain('62 BPM');

    await changeSelect(pieceSelect, 'game-mario-overworld');
    expect(container.textContent).toContain('Original Lock (150)');
    expect(container.textContent).toContain('150 BPM');

    // Verify taller 2-line sheet viewport starts locked (prevents manual wheel scrubbing while preserving smooth auto-scroll)
    const scrollViewport = container.querySelector(
      '[aria-label="Scrollable sheet music viewport"]'
    );
    expect(scrollViewport).toBeTruthy();
    expect(scrollViewport!.getAttribute('data-scroll-locked')).toBe('true');
    expect(scrollViewport!.className).toContain('overflow-y-auto');
    expect(scrollViewport!.className).toContain('touch-none');
    expect(scrollViewport!.className).toContain('sm:h-[min(660px,70vh)]');

    const lockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Locked'
    );
    expect(lockBtn).toBeDefined();
    await act(async () => {
      lockBtn!.click();
    });
    expect(scrollViewport!.getAttribute('data-scroll-locked')).toBe('false');
    expect(scrollViewport!.className).not.toContain('touch-none');
    const unlockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Unlocked'
    );
    expect(unlockBtn).toBeDefined();
    await act(async () => {
      unlockBtn!.click();
    });
    expect(scrollViewport!.getAttribute('data-scroll-locked')).toBe('true');

    const fiveKeyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === '5-key'
    );
    expect(fiveKeyBtn).toBeDefined();
    await act(async () => {
      fiveKeyBtn!.click();
    });
    const useFullRangeBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Use Full Range'
    );
    expect(useFullRangeBtn).toBeDefined();
    await act(async () => {
      useFullRangeBtn!.click();
    });
    expect(container.textContent).not.toContain('Use Full Range');

    const autoStartBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'auto-start (3s)'
    );
    expect(autoStartBtn).toBeDefined();
    await act(async () => {
      autoStartBtn!.click();
    });
    expect(container.textContent).toContain('Starting in 3s → count-in');
    const cancelBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Cancel'
    );
    expect(cancelBtn).toBeDefined();
    await act(async () => {
      cancelBtn!.click();
    });
    expect(container.textContent).not.toContain('Starting in');

    // Metronome toggle sits directly in primary controls outside More menu
    const metronomeBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Metronome:')
    );
    expect(metronomeBtn).toBeDefined();
    const initialMetroText = metronomeBtn!.textContent;
    await act(async () => {
      metronomeBtn!.click();
    });
    expect(metronomeBtn!.textContent).not.toBe(initialMetroText);

    // Global Zen button requests browser fullscreen and hides header/menus; Exit Zen + fullscreenchange stay synced
    let mockFsElement: Element | null = null;
    const origFsDesc = Object.getOwnPropertyDescriptor(document, 'fullscreenElement');
    const origReqFs = document.documentElement.requestFullscreen;
    const origExitFs = document.exitFullscreen;

    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => mockFsElement,
    });
    const reqFullscreenSpy = vi.fn(async () => {
      mockFsElement = document.documentElement;
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    const exitFullscreenSpy = vi.fn(async () => {
      mockFsElement = null;
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    document.documentElement.requestFullscreen =
      reqFullscreenSpy as typeof document.documentElement.requestFullscreen;
    document.exitFullscreen = exitFullscreenSpy as typeof document.exitFullscreen;

    try {
      const zenBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Zen'
      );
      expect(zenBtn).toBeDefined();
      await act(async () => {
        zenBtn!.click();
      });
      expect(reqFullscreenSpy).toHaveBeenCalledTimes(1);
      expect(container.querySelector('header')).toBeNull();
      expect(container.querySelector('main')?.className).toContain('justify-center');
      expect(container.querySelector('[aria-label="Scrollable sheet music viewport"]')).toBeTruthy();
      expect(container.textContent).toContain('Live Keyboard');
      // Dedicated fixed-height (h-7) timing strip sits outside the HUD button row in Flow/Rhythm Zen view
      expect(container.textContent).toContain('Press Start or Space');
      const statusStrip = Array.from(container.querySelectorAll('div')).find(
        (el) => el.className.includes('h-7') && el.textContent?.includes('Press Start or Space')
      );
      expect(statusStrip).toBeTruthy();

      const exitZenBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Exit Zen'
      );
      expect(exitZenBtn).toBeDefined();
      await act(async () => {
        exitZenBtn!.click();
      });
      expect(exitFullscreenSpy).toHaveBeenCalledTimes(1);
      expect(container.querySelector('header')).toBeTruthy();

      // Browser-initiated fullscreen exit (e.g. Esc) should automatically exit Zen Mode
      const zenBtnAgain = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Zen'
      );
      expect(zenBtnAgain).toBeDefined();
      await act(async () => {
        zenBtnAgain!.click();
      });
      expect(container.querySelector('header')).toBeNull();
      await act(async () => {
        mockFsElement = null;
        document.dispatchEvent(new Event('fullscreenchange'));
      });
      expect(container.querySelector('header')).toBeTruthy();
    } finally {
      if (origFsDesc) {
        Object.defineProperty(document, 'fullscreenElement', origFsDesc);
      } else {
        delete (document as unknown as { fullscreenElement?: unknown }).fullscreenElement;
      }
      document.documentElement.requestFullscreen = origReqFs;
      document.exitFullscreen = origExitFs;
    }

    // Switch into Tempo 'no sheet' mode
    const noSheetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'no sheet'
    );
    expect(noSheetBtn).toBeDefined();
    await act(async () => {
      noSheetBtn!.click();
    });
    expect(container.textContent).toContain('Free Piano (No Sheet Music)');
  }, 15000);
});
