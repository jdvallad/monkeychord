import { beforeEach, describe, expect, it, vi } from 'vitest';

const triggerAttackReleasePoly = vi.fn();
const triggerAttackReleaseSampler = vi.fn();
const triggerReleaseMock = vi.fn();
const releaseAllMock = vi.fn();
let samplerOnLoad: (() => void) | null = null;
let mockSamplerLoaded = false;
let latestSamplerInstance: {
  _activeSources?: Map<number, unknown[]>;
  _buffers?: {
    has: (k: string | number) => boolean;
    get: (k: string | number) => { get: () => unknown } | undefined;
  };
  triggerAttack: ReturnType<typeof vi.fn>;
  triggerRelease: ReturnType<typeof vi.fn>;
  triggerAttackRelease: ReturnType<typeof vi.fn>;
  releaseAll: ReturnType<typeof vi.fn>;
} | null = null;
let createdPolySynthCount = 0;
let mockRawAudioContext: {
  currentTime: number;
  outputLatency?: number;
  createBufferSource: ReturnType<typeof vi.fn>;
  createGain: ReturnType<typeof vi.fn>;
} | null = null;
const synthTriggerMock = vi.fn();
const mockConnectFn = vi.fn();

vi.mock('tone', () => {
  const mkNode = () => ({
    connect: vi.fn().mockReturnThis(),
    disconnect: vi.fn().mockReturnThis(),
    toDestination: vi.fn().mockReturnThis(),
    dispose: vi.fn(),
  });
  return {
    getContext: () => ({
      state: 'running',
      rawContext: mockRawAudioContext ?? undefined,
    }),
    connect: (...args: unknown[]) => mockConnectFn(...args),
    start: vi.fn().mockResolvedValue(undefined),
    now: () => 10.0,
    Filter: vi.fn(() => mkNode()),
    Volume: vi.fn(() => mkNode()),
    Compressor: vi.fn(() => mkNode()),
    Limiter: vi.fn(() => mkNode()),
    Reverb: vi.fn(() => ({ ...mkNode(), wet: { value: 0.15 } })),
    PolySynth: vi.fn(() => {
      createdPolySynthCount++;
      return {
        ...mkNode(),
        maxPolyphony: 24,
        triggerAttack: vi.fn(),
        triggerRelease: triggerReleaseMock,
        triggerAttackRelease: triggerAttackReleasePoly,
        releaseAll: releaseAllMock,
      };
    }),
    Sampler: vi.fn((opts?: { onload?: () => void }) => {
      samplerOnLoad = opts?.onload ?? null;
      latestSamplerInstance = {
        ...mkNode(),
        get loaded() {
          return mockSamplerLoaded;
        },
        triggerAttack: vi.fn(),
        triggerRelease: triggerReleaseMock,
        triggerAttackRelease: triggerAttackReleaseSampler,
        releaseAll: releaseAllMock,
      };
      return latestSamplerInstance;
    }),
    Synth: vi.fn(() => ({
      ...mkNode(),
      triggerAttackRelease: synthTriggerMock,
    })),
  };
});

import { PIANO_VOICES, audioEngine } from '../../services/audioEngine';

describe('AudioEngine quality, sampler & scheduling', () => {
  beforeEach(() => {
    triggerAttackReleasePoly.mockClear();
    triggerAttackReleaseSampler.mockClear();
    triggerReleaseMock.mockClear();
    releaseAllMock.mockClear();
    mockSamplerLoaded = false;
    audioEngine.setVoice('concert-grand');
  });

  it('defines 7 digital piano presets with acoustic sampler enabled for Concert Grand and Bright Piano', () => {
    expect(PIANO_VOICES).toHaveLength(7);
    const grand = PIANO_VOICES.find((v) => v.id === 'concert-grand');
    const bright = PIANO_VOICES.find((v) => v.id === 'bright-piano');
    const epiano = PIANO_VOICES.find((v) => v.id === 'electric-piano');
    expect(grand?.useAcousticSampler).toBe(true);
    expect(bright?.useAcousticSampler).toBe(true);
    expect(epiano?.useAcousticSampler).toBe(false);
  });

  it('deduplicates unison pitches, preserves crisp fast durations, and normalizes multi-note chord velocity', () => {
    // 6-note chord containing duplicate MIDI 60 from treble & bass hands
    audioEngine.scheduleNotesAtAudioSec([60, 64, 67, 60, 72, 76], 10.5, 0.06, 100);

    expect(triggerAttackReleasePoly).toHaveBeenCalledTimes(1);
    const [names, durSec, when, vel] = triggerAttackReleasePoly.mock.calls[0] as [
      string[],
      number,
      number,
      number,
    ];

    expect(names).toEqual(['C4', 'E4', 'G4', 'C5', 'E5']);
    expect(durSec).toBeCloseTo(0.06, 3);
    expect(when).toBeCloseTo(10.5, 3);
    // Normalized down from raw 100/127 (~0.787) to avoid chord clipping
    expect(vel).toBeLessThan(0.75);
  });

  it('routes acoustic grand voices to Salamander Sampler once loaded and other voices to PolySynth', async () => {
    await audioEngine.ensureStarted();
    mockSamplerLoaded = true;
    samplerOnLoad?.();

    audioEngine.scheduleNotesAtAudioSec([60, 67], 11.0, 0.25, 90);
    expect(triggerAttackReleaseSampler).toHaveBeenCalledTimes(1);
    expect(triggerAttackReleasePoly).not.toHaveBeenCalled();

    audioEngine.setVoice('electric-piano');
    audioEngine.scheduleNotesAtAudioSec([60, 67], 11.2, 0.25, 90);
    expect(triggerAttackReleasePoly).toHaveBeenCalledTimes(1);
  });

  it('drops stale expired audio events instead of bursting them on tab resume', () => {
    // Tone.now() mock returns 10.0; anything older than 9.955 should be dropped cleanly
    audioEngine.scheduleNotesAtAudioSec([60, 64, 67], 8.5, 0.2, 85);
    expect(triggerAttackReleasePoly).not.toHaveBeenCalled();
    expect(triggerAttackReleaseSampler).not.toHaveBeenCalled();
  });

  it('damps overlapping repeated sampler notes and immediately cancels future scheduled sources on stopScheduledPlayback', async () => {
    await audioEngine.ensureStarted();
    mockSamplerLoaded = true;
    samplerOnLoad?.();
    audioEngine.setVoice('concert-grand');

    expect(latestSamplerInstance).not.toBeNull();
    const sampler = latestSamplerInstance!;

    const mockSources: Array<{
      midi: number;
      cancelStop: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
    }> = [];

    const activeMap = new Map<number, unknown[]>();
    sampler._activeSources = activeMap;
    sampler.triggerAttack.mockImplementation((noteName: string) => {
      const midi = noteName === 'E5' ? 76 : 64;
      const src = {
        midi,
        cancelStop: vi.fn(),
        stop: vi.fn(),
        disconnect: vi.fn(),
      };
      mockSources.push(src);
      const list = activeMap.get(midi) ?? [];
      list.push(src);
      activeMap.set(midi, list);
    });
    sampler.triggerRelease.mockImplementation((noteName: string) => {
      const midi = noteName === 'E5' ? 76 : 64;
      activeMap.set(midi, []);
    });

    try {
      // Schedule rapid repeated E5 notes (Rush E pattern) + a future note far in lookahead
      audioEngine.scheduleNotesAtAudioSec([76], 10.05, 0.4, 90);
      // Second E5 overlaps first -> should damp first source prior to 10.12s
      audioEngine.scheduleNotesAtAudioSec(
        [76],
        10.12,
        0.4,
        90,
        new Map([[76, 0.045]])
      );
      // Future bass note queued ahead
      audioEngine.scheduleNotesAtAudioSec([64], 10.45, 0.5, 80);

      // Verify per-pitch duration map clamping used 0.045s release on second E5
      expect(sampler.triggerRelease).toHaveBeenNthCalledWith(2, 'E5', 10.12 + 0.045);

      // Verify overlapping first E5 source was damped cleanly at 10.108s without touching active fade-in
      expect(mockSources[0].stop).toHaveBeenCalledTimes(1);
      expect(mockSources[0].stop.mock.calls[0][0]).toBeCloseTo(10.108, 3);

      // An ultra-close repeat (<25ms gap) must NOT stop the source during its 5ms attack ramp
      audioEngine.scheduleNotesAtAudioSec([76], 10.135, 0.4, 90);
      expect(mockSources[1].stop).not.toHaveBeenCalled();

      // Immediate Stop Sample cancels all remaining queued sources at now (10.0s) and disconnects future ones
      const polyCountBeforeStop = createdPolySynthCount;
      audioEngine.setVoice('electric-piano');
      audioEngine.scheduleNotesAtAudioSec([60], 10.2, 0.3, 85);
      audioEngine.setVoice('concert-grand');
      audioEngine.stopScheduledPlayback();

      expect(mockSources[1].cancelStop).toHaveBeenCalled();
      expect(mockSources[1].stop).toHaveBeenCalledWith(10.0);
      expect(mockSources[1].disconnect).toHaveBeenCalled();
      expect(mockSources[2].stop).toHaveBeenCalledWith(10.0);
      expect(mockSources[2].disconnect).toHaveBeenCalled();
      expect(releaseAllMock).toHaveBeenCalled();
      expect(createdPolySynthCount).toBeGreaterThan(polyCountBeforeStop);
    } finally {
      delete sampler._activeSources;
      sampler.triggerAttack.mockReset();
      sampler.triggerRelease.mockReset().mockImplementation(triggerReleaseMock);
    }
  });

  it('schedules Salamander samples directly onto native WebAudio nodes with smooth damping and 0ms stop', async () => {
    const createdSources: Array<{
      buffer: unknown;
      playbackRate: { setValueAtTime: ReturnType<typeof vi.fn> };
      connect: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
      start: ReturnType<typeof vi.fn>;
      stop: ReturnType<typeof vi.fn>;
      onended: (() => void) | null;
    }> = [];
    const createdGains: Array<{
      gain: {
        setValueAtTime: ReturnType<typeof vi.fn>;
        linearRampToValueAtTime: ReturnType<typeof vi.fn>;
        cancelScheduledValues: ReturnType<typeof vi.fn>;
        setTargetAtTime: ReturnType<typeof vi.fn>;
      };
      connect: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
    }> = [];

    mockRawAudioContext = {
      currentTime: 9.97,
      createBufferSource: vi.fn(() => {
        const src = {
          buffer: null,
          playbackRate: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          onended: null,
        };
        createdSources.push(src);
        return src;
      }),
      createGain: vi.fn(() => {
        const g = {
          gain: {
            setValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
            cancelScheduledValues: vi.fn(),
            setTargetAtTime: vi.fn(),
          },
          connect: vi.fn(),
          disconnect: vi.fn(),
        };
        createdGains.push(g);
        return g;
      }),
    };

    try {
      // Switch voice so configureVoiceNodes connects nativeSamplerBus to Tone.Volume
      audioEngine.setVoice('bright-piano');
      await audioEngine.ensureStarted();
      mockSamplerLoaded = true;
      samplerOnLoad?.();
      expect(mockConnectFn).toHaveBeenCalled();

      const fakeAudioBuffer = { duration: 4.0 };
      latestSamplerInstance!._buffers = {
        has: (k) => Number(k) === 69, // A4 buffer present -> E5 (76) transposes +7 semitones
        get: (k) => (Number(k) === 69 ? { get: () => fakeAudioBuffer } : undefined),
      };

      // Note 1 at t=10.05 (held 0.4s), Note 2 overlapping E5 at t=10.15, Note 3 future E5 at t=10.45
      audioEngine.scheduleNotesAtAudioSec([76], 10.05, 0.4, 90);
      audioEngine.scheduleNotesAtAudioSec([76], 10.15, 0.15, 90, new Map([[76, 0.08]]));
      audioEngine.scheduleNotesAtAudioSec([76], 10.45, 0.25, 85);

      // Should have used native AudioBufferSourceNode without invoking Tone.Sampler wrapper
      expect(latestSamplerInstance!.triggerAttack).not.toHaveBeenCalled();
      expect(createdSources).toHaveLength(3);
      // Playback rate reflects +7 semitone pitch shift from A4 (69) to E5 (76)
      expect(createdSources[0].playbackRate.setValueAtTime).toHaveBeenCalledWith(
        expect.closeTo(Math.pow(2, 7 / 12), 4),
        10.05
      );
      // Note 1 was smoothly damped via setTargetAtTime when Note 2 overlapped
      expect(createdGains[1].gain.cancelScheduledValues).toHaveBeenCalled();
      expect(createdGains[1].gain.setTargetAtTime).toHaveBeenCalledWith(
        0,
        expect.closeTo(10.134, 3),
        0.006
      );

      // Immediate stop disconnects future sources at rawNow (9.97)
      audioEngine.stopScheduledPlayback();
      expect(createdSources[2].disconnect).toHaveBeenCalled();
      expect(createdSources[2].stop).toHaveBeenCalledWith(9.97);
    } finally {
      if (latestSamplerInstance) {
        delete latestSamplerInstance._buffers;
      }
      mockRawAudioContext = null;
      mockConnectFn.mockClear();
      audioEngine.setVoice('concert-grand');
    }
  });

  it('schedules metronome clicks strictly on rawContext.currentTime + deltaSec without Tone lookAhead shift', async () => {
    synthTriggerMock.mockClear();
    const perfSpy = vi.spyOn(performance, 'now').mockReturnValue(1000);
    try {
      // rawContext.currentTime (9.95) differs from mocked Tone.now() (10.0) by 50ms lookAhead;
      // metronome scheduling must use rawContext.currentTime + deltaSec so clicks stay aligned with live MIDI
      mockRawAudioContext = {
        currentTime: 9.95,
        outputLatency: 0.165,
        createBufferSource: vi.fn(),
        createGain: vi.fn(),
      };
      await audioEngine.ensureStarted();
      audioEngine.scheduleClickAtPerfMs(1500, true); // +0.500s -> 9.95 + 0.500 = 10.450s
      expect(synthTriggerMock).toHaveBeenLastCalledWith('C6', 0.04, 10.45, 0.85);

      audioEngine.scheduleClickAtPerfMs(1080, false); // count-in beat 0 (+0.080s) -> 9.95 + 0.080 = 10.030s
      const lastCall = synthTriggerMock.mock.calls.at(-1);
      expect(lastCall?.[0]).toBe('G5');
      expect(lastCall?.[2]).toBeCloseTo(10.03, 3);

      // Locked run converter keeps consecutive beat clicks strictly sample-locked (1.000s apart)
      // despite 25ms AudioContext.currentTime quantum stepping
      let nowMs = 1000;
      perfSpy.mockImplementation(() => nowMs);
      const conv = audioEngine.createPerfToAudioConverter();
      nowMs = 1980;
      mockRawAudioContext.currentTime = 10.905; // 25ms behind ideal 10.930 (< 50ms glitch threshold)
      audioEngine.scheduleClickAtPerfMs(2000, true, conv);
      expect(synthTriggerMock.mock.calls.at(-1)?.[2]).toBeCloseTo(10.95, 4);

      nowMs = 2980;
      mockRawAudioContext.currentTime = 11.945; // +15ms ahead -> still stays sample-locked!
      audioEngine.scheduleClickAtPerfMs(3000, false, conv);
      expect(synthTriggerMock.mock.calls.at(-1)?.[2]).toBeCloseTo(11.95, 4);

      // Even a 120ms audio-clock quantum lag (< 350ms suspend threshold) must NOT shift future beats
      nowMs = 3980;
      mockRawAudioContext.currentTime = 12.81; // 120ms behind expected 12.93s (< 350ms)
      audioEngine.scheduleClickAtPerfMs(4000, true, conv);
      expect(synthTriggerMock.mock.calls.at(-1)?.[2]).toBeCloseTo(12.95, 4);
    } finally {
      perfSpy.mockRestore();
      mockRawAudioContext = null;
    }
  });
});
