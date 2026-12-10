import * as Tone from 'tone';
import { Midi } from 'tonal';
import { PianoVoiceId } from '../core/types';

export type AudioContextStateKind = 'suspended' | 'running' | 'closed' | 'interrupted';

export interface PianoVoicePreset {
  id: PianoVoiceId;
  label: string;
  shortLabel: string;
  description: string;
  useAcousticSampler: boolean;
  filterHz: number;
  reverbWet: number;
  volumeDb: number;
  oscillator: Record<string, unknown>;
  envelope: {
    attack: number;
    decay: number;
    sustain: number;
    release: number;
  };
}

const SALAMANDER_SAMPLE_URLS: Record<string, string> = {
  A0: 'A0.mp3',
  C1: 'C1.mp3',
  'D#1': 'Ds1.mp3',
  'F#1': 'Fs1.mp3',
  A1: 'A1.mp3',
  C2: 'C2.mp3',
  'D#2': 'Ds2.mp3',
  'F#2': 'Fs2.mp3',
  A2: 'A2.mp3',
  C3: 'C3.mp3',
  'D#3': 'Ds3.mp3',
  'F#3': 'Fs3.mp3',
  A3: 'A3.mp3',
  C4: 'C4.mp3',
  'D#4': 'Ds4.mp3',
  'F#4': 'Fs4.mp3',
  A4: 'A4.mp3',
  C5: 'C5.mp3',
  'D#5': 'Ds5.mp3',
  'F#5': 'Fs5.mp3',
  A5: 'A5.mp3',
  C6: 'C6.mp3',
  'D#6': 'Ds6.mp3',
  'F#6': 'Fs6.mp3',
  A6: 'A6.mp3',
  C7: 'C7.mp3',
  'D#7': 'Ds7.mp3',
  'F#7': 'Fs7.mp3',
  A7: 'A7.mp3',
  C8: 'C8.mp3',
};

export const PIANO_VOICES: readonly PianoVoicePreset[] = [
  {
    id: 'concert-grand',
    label: '01 Concert Grand',
    shortLabel: 'Grand Piano',
    description: 'Real Salamander acoustic concert grand with natural room decay.',
    useAcousticSampler: true,
    filterHz: 11500,
    reverbWet: 0,
    volumeDb: -8,
    oscillator: {
      type: 'custom',
      partials: [1, 0.42, 0.16, 0.08, 0.03],
    },
    envelope: { attack: 0.004, decay: 0.72, sustain: 0.08, release: 0.45 },
  },
  {
    id: 'bright-piano',
    label: '02 Bright Upright / Pop',
    shortLabel: 'Bright Piano',
    description: 'Crisp studio Salamander piano tuned for pop, ragtime, and leads.',
    useAcousticSampler: true,
    filterHz: 16000,
    reverbWet: 0,
    volumeDb: -8,
    oscillator: {
      type: 'custom',
      partials: [1, 0.55, 0.28, 0.16, 0.09, 0.04],
    },
    envelope: { attack: 0.003, decay: 0.62, sustain: 0.07, release: 0.38 },
  },
  {
    id: 'electric-piano',
    label: '03 Stage E-Piano (Rhodes)',
    shortLabel: 'E-Piano',
    description: 'Warm bell-tine stage electric piano for jazz and chill motifs.',
    useAcousticSampler: false,
    filterHz: 3200,
    reverbWet: 0.12,
    volumeDb: -2,
    oscillator: {
      type: 'custom',
      partials: [1, 0.18, 0.09, 0.05, 0.015],
    },
    envelope: { attack: 0.004, decay: 0.85, sustain: 0.2, release: 0.65 },
  },
  {
    id: 'fm-epiano',
    label: '04 Digital FM Tines',
    shortLabel: 'FM Tines',
    description: 'Crystalline 80s digital FM electric piano chime.',
    useAcousticSampler: false,
    filterHz: 6800,
    reverbWet: 0.12,
    volumeDb: -4,
    oscillator: {
      type: 'fmsine',
      modulationType: 'sine',
      modulationIndex: 1.6,
      harmonicity: 3,
    },
    envelope: { attack: 0.002, decay: 0.52, sustain: 0.14, release: 0.55 },
  },
  {
    id: 'harpsichord',
    label: '05 Harpsichord',
    shortLabel: 'Harpsichord',
    description: 'Plucked Baroque harpsichord ideal for Bach, Scarlatti, and minuets.',
    useAcousticSampler: false,
    filterHz: 5200,
    reverbWet: 0.1,
    volumeDb: -5,
    oscillator: {
      type: 'custom',
      partials: [1, 0.65, 0.45, 0.32, 0.22, 0.14, 0.09, 0.05],
    },
    envelope: { attack: 0.002, decay: 0.36, sustain: 0.03, release: 0.12 },
  },
  {
    id: 'jazz-organ',
    label: '06 Tonewheel Organ',
    shortLabel: 'Organ',
    description: 'Classic Hammond drawbar registration that holds sustained chords.',
    useAcousticSampler: false,
    filterHz: 3800,
    reverbWet: 0.12,
    volumeDb: -5,
    oscillator: {
      type: 'custom',
      partials: [1, 0.85, 0.75, 0.45, 0.15, 0.25],
    },
    envelope: { attack: 0.01, decay: 0.1, sustain: 0.88, release: 0.14 },
  },
  {
    id: 'chiptune',
    label: '07 8-Bit Chiptune',
    shortLabel: 'Chiptune',
    description: 'Retro 25% pulse-wave console lead built for video game themes.',
    useAcousticSampler: false,
    filterHz: 4600,
    reverbWet: 0.04,
    volumeDb: -8,
    oscillator: {
      type: 'pulse',
      width: 0.25,
    },
    envelope: { attack: 0.003, decay: 0.22, sustain: 0.38, release: 0.1 },
  },
] as const;

const VOICE_MAP = new Map<PianoVoiceId, PianoVoicePreset>(
  PIANO_VOICES.map((v) => [v.id, v])
);

function safeDispose(node: unknown): void {
  if (
    node &&
    typeof node === 'object' &&
    'dispose' in node &&
    typeof (node as { dispose?: unknown }).dispose === 'function'
  ) {
    try {
      (node as { dispose: () => void }).dispose();
    } catch {
      // ignore dispose errors in mocks or closed contexts
    }
  }
}

function getToneExport<T>(name: string): T | null {
  try {
    const rec = Tone as unknown as Record<string, unknown>;
    const val = rec[name];
    return val !== undefined ? (val as T) : null;
  } catch {
    // Vitest module-mock Proxies throw on property read when an export isn't defined
    return null;
  }
}

function getToneCtor<T>(name: string): (new (opts?: unknown) => T) | null {
  const val = getToneExport<unknown>(name);
  return typeof val === 'function' ? (val as new (opts?: unknown) => T) : null;
}

interface TrackedSamplerSource {
  midi: number;
  startSec: number;
  endSec: number;
  dampAt?: (timeSec: number) => void;
  stopImmediate?: (nowSec: number) => void;
  source: {
    stop?: (time?: number) => void;
    cancelStop?: () => void;
    disconnect?: () => void;
  };
}

interface CachedSalamanderSample {
  buffer: AudioBuffer;
  playbackRate: number;
}

class AudioEngine {
  private synth: Tone.PolySynth | null = null;
  private sampler: Tone.Sampler | null = null;
  private samplerLoaded = false;
  private filter: Tone.Filter | null = null;
  private volume: Tone.Volume | null = null;
  private masterReverb: Tone.Reverb | null = null;
  private masterCompressor: Tone.Compressor | null = null;
  private masterInput: Tone.ToneAudioNode | null = null;
  private metroHigh: Tone.Synth | null = null;
  private metroLow: Tone.Synth | null = null;
  private graphReady = false;
  private currentVoice: PianoVoiceId = 'concert-grand';
  private heldMidiNotes = new Set<number>();
  private stateListeners = new Set<(state: AudioContextStateKind) => void>();
  private trackedSamplerSources: TrackedSamplerSource[] = [];
  private trackedMetroStops: Array<(nowSec: number) => void> = [];
  private salamanderBufferCache = new Map<number, CachedSalamanderSample>();
  private nativeSamplerBus: GainNode | null = null;
  private hasScheduledSynth = false;
  private hasScheduledMetro = false;

  constructor() {
    // Configure WebAudio for glitch-free sustained polyphonic playback before any Tone nodes initialize
    if (typeof window !== 'undefined') {
      const ContextCtor = getToneCtor<Tone.Context>('Context');
      const setCtx = getToneExport<(ctx: Tone.Context, disposeOld?: boolean) => void>('setContext');
      if (ContextCtor && typeof setCtx === 'function') {
        try {
          setCtx(
            new ContextCtor({
              latencyHint: 'interactive',
              lookAhead: 0.05,
            }),
            false
          );
        } catch {
          // Keep Tone default context in restricted/mock environments
        }
      }

      const unlock = () => {
        void this.ensureStarted();
      };
      window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
      window.addEventListener('mousedown', unlock, { capture: true, passive: true });
      window.addEventListener('touchstart', unlock, { capture: true, passive: true });
      window.addEventListener('keydown', unlock, { capture: true, passive: true });
      window.addEventListener('blur', () => this.releaseHeldNotes());
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            void this.ensureStarted();
          }
        });
      }
    }
  }

  public getVoice(): PianoVoiceId {
    return this.currentVoice;
  }

  public isSamplerLoaded(): boolean {
    return this.samplerLoaded;
  }

  public setVoice(voiceId: PianoVoiceId): void {
    const resolved = VOICE_MAP.has(voiceId) ? voiceId : 'concert-grand';
    if (resolved === this.currentVoice) return;
    this.currentVoice = resolved;
    if (this.graphReady) {
      this.releaseAll();
      this.configureVoiceNodes();
    }
  }

  public getAudioState(): AudioContextStateKind {
    try {
      return Tone.getContext().state as AudioContextStateKind;
    } catch {
      return 'suspended';
    }
  }

  private getImmediateAudioTime(): number | undefined {
    const raw = this.getRawAudioContext();
    if (raw && typeof raw.currentTime === 'number') {
      return raw.currentTime;
    }
    try {
      const immediateFn = (Tone as unknown as { immediate?: () => number }).immediate;
      if (typeof immediateFn === 'function') {
        return immediateFn();
      }
    } catch {
      // Ignore in mocked test environments
    }
    return undefined;
  }

  public getAudioTime(): number {
    try {
      return Tone.now();
    } catch {
      return performance.now() / 1000;
    }
  }

  public onStateChange(cb: (state: AudioContextStateKind) => void): () => void {
    this.stateListeners.add(cb);
    cb(this.getAudioState());
    return () => this.stateListeners.delete(cb);
  }

  private notifyState(): void {
    const st = this.getAudioState();
    this.stateListeners.forEach((cb) => cb(st));
  }

  private buildMasterBus(): void {
    if (this.masterInput) return;

    const CompressorCtor = getToneCtor<Tone.Compressor>('Compressor');

    // Use a transparent slow-release mastering compressor directly to destination.
    // Avoid fast-release brickwall Limiter (10ms release modulates low piano notes into static)
    // and avoid keeping an always-on ConvolverNode on acoustic Salamander playback.
    let tail: Tone.ToneAudioNode | null = null;

    if (CompressorCtor) {
      try {
        // Gentle transparent safety compressor (only catches rare 10-finger extreme peaks without pumping)
        this.masterCompressor = new CompressorCtor({
          threshold: -4,
          ratio: 2.5,
          attack: 0.02,
          release: 0.3,
          knee: 12,
        }).toDestination();
        tail = this.masterCompressor;
      } catch {
        this.masterCompressor = null;
      }
    }

    this.masterInput = tail;
  }

  private ensureSampler(): void {
    if (this.sampler || !this.volume) return;
    const SamplerCtor = getToneCtor<Tone.Sampler>('Sampler');
    if (!SamplerCtor) return;

    try {
      // Linear 0.09s release + 5ms attack avoids multi-tail comb ringing on rapid repeats
      const sampler = new SamplerCtor({
        urls: SALAMANDER_SAMPLE_URLS,
        baseUrl: '/samples/salamander/',
        release: 0.09,
        attack: 0.005,
        curve: 'linear',
        onload: () => {
          this.samplerLoaded = true;
          this.salamanderBufferCache.clear();
        },
        onerror: () => {
          this.samplerLoaded = false;
          this.salamanderBufferCache.clear();
        },
      }).connect(this.volume);
      this.sampler = sampler;
    } catch {
      this.sampler = null;
      this.samplerLoaded = false;
    }
  }

  private configureVoiceNodes(): void {
    safeDispose(this.synth);
    safeDispose(this.volume);
    safeDispose(this.filter);

    const preset = VOICE_MAP.get(this.currentVoice) ?? PIANO_VOICES[0];

    let outputTarget: Tone.ToneAudioNode | null = this.masterInput;
    if (!preset.useAcousticSampler && preset.reverbWet > 0) {
      if (!this.masterReverb) {
        const ReverbCtor = getToneCtor<Tone.Reverb>('Reverb');
        if (ReverbCtor) {
          try {
            const rev = new ReverbCtor({ decay: 1.1, preDelay: 0.01, wet: preset.reverbWet });
            this.masterReverb = this.masterInput ? rev.connect(this.masterInput) : rev.toDestination();
          } catch {
            this.masterReverb = null;
          }
        }
      }
      if (this.masterReverb) {
        if (this.masterReverb.wet) {
          try {
            this.masterReverb.wet.value = preset.reverbWet;
          } catch {
            // ignore read-only wet mocks
          }
        }
        outputTarget = this.masterReverb;
      }
    }

    const rawFilter = new Tone.Filter({
      frequency: preset.filterHz,
      type: 'lowpass',
      rolloff: -12,
    });
    const filter = outputTarget ? rawFilter.connect(outputTarget) : rawFilter.toDestination();

    const volume = new Tone.Volume(preset.volumeDb).connect(filter);

    const synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: preset.oscillator as never,
      envelope: preset.envelope,
    }).connect(volume);
    synth.maxPolyphony = 48;

    this.filter = filter;
    this.volume = volume;
    this.synth = synth;

    if (this.sampler) {
      try {
        this.sampler.disconnect();
        this.sampler.connect(volume);
      } catch {
        // ignore reconnect errors in test mocks
      }
    } else {
      this.ensureSampler();
    }

    this.reconnectNativeSamplerBus(volume);
  }

  private reconnectNativeSamplerBus(volume: Tone.Volume): void {
    const rawCtx = this.getRawAudioContext();
    const connectFn = getToneExport<(src: unknown, dst: unknown) => void>('connect');
    if (!rawCtx || typeof rawCtx.createGain !== 'function' || typeof connectFn !== 'function') {
      return;
    }
    try {
      if (this.nativeSamplerBus) {
        this.nativeSamplerBus.disconnect();
      } else {
        this.nativeSamplerBus = rawCtx.createGain();
      }
      connectFn(this.nativeSamplerBus, volume);
    } catch {
      this.nativeSamplerBus = null;
    }
  }

  private getRawAudioContext(): AudioContext | null {
    try {
      const ctxObj = Tone.getContext() as unknown as { rawContext?: AudioContext };
      const raw = ctxObj?.rawContext;
      if (raw && typeof raw.createBufferSource === 'function' && typeof raw.createGain === 'function') {
        return raw;
      }
    } catch {
      // Mock context in tests has no rawContext
    }
    return null;
  }

  private findSalamanderBuffer(midi: number): CachedSalamanderSample | null {
    const cached = this.salamanderBufferCache.get(midi);
    if (cached) return cached;

    const buffersObj = (
      this.sampler as unknown as {
        _buffers?: {
          has?: (key: string | number) => boolean;
          get?: (key: string | number) => { get?: () => AudioBuffer | undefined } | undefined;
        };
      } | null
    )?._buffers;

    if (!buffersObj || typeof buffersObj.has !== 'function' || typeof buffersObj.get !== 'function') {
      return null;
    }

    for (let interval = 0; interval < 96; interval++) {
      let diff: number | null = null;
      let closestMidi = midi;
      if (buffersObj.has(midi + interval)) {
        diff = -interval;
        closestMidi = midi + interval;
      } else if (buffersObj.has(midi - interval)) {
        diff = interval;
        closestMidi = midi - interval;
      }
      if (diff !== null) {
        const audioBuf = buffersObj.get(closestMidi)?.get?.();
        if (audioBuf) {
          const entry: CachedSalamanderSample = {
            buffer: audioBuf,
            playbackRate: Math.pow(2, diff / 12),
          };
          this.salamanderBufferCache.set(midi, entry);
          return entry;
        }
      }
    }
    return null;
  }

  private getActiveInstrument(): Tone.Sampler | Tone.PolySynth | null {
    const preset = VOICE_MAP.get(this.currentVoice) ?? PIANO_VOICES[0];
    if (
      preset.useAcousticSampler &&
      this.sampler &&
      (this.samplerLoaded || Boolean(this.sampler.loaded))
    ) {
      this.samplerLoaded = true;
      return this.sampler;
    }
    return this.synth;
  }

  private rebuildMetronomeSynths(): void {
    safeDispose(this.metroHigh);
    safeDispose(this.metroLow);

    this.metroHigh = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.055, sustain: 0, release: 0.025 },
      volume: -6,
    }).toDestination();

    this.metroLow = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.045, sustain: 0, release: 0.025 },
      volume: -10,
    }).toDestination();

    this.hasScheduledMetro = false;
  }

  private ensureGraph(): void {
    if (this.graphReady) return;

    this.buildMasterBus();
    this.configureVoiceNodes();
    this.rebuildMetronomeSynths();

    this.graphReady = true;
  }

  public async ensureStarted(): Promise<boolean> {
    this.ensureGraph();
    if (Tone.getContext().state === 'running') {
      this.notifyState();
      return true;
    }

    try {
      // Never cache a rejected or suspended Tone.start() promise across non-gesture calls:
      // calling Tone.start() fresh inside any user gesture always passes activation to resume().
      await Promise.race([
        Tone.start(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 250)),
      ]);
    } catch {
      // Ignore autoplay blocks on non-gesture calls (e.g. Web MIDI input)
    }

    // On a cold WebAudio resume, currentTime can briefly sit at 0 until the OS
    // audio callback primes its first buffer. Wait up to 60ms so callers anchoring
    // performance.now() to currentTime lock onto an advancing audio stream.
    const raw = this.getRawAudioContext();
    if (Tone.getContext().state === 'running' && raw && raw.currentTime === 0) {
      for (let i = 0; i < 4 && raw.currentTime === 0; i++) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 15));
      }
    }

    this.notifyState();
    return Tone.getContext().state === 'running';
  }

  public noteOn(midi: number, velocity = 90, enabled = true): void {
    this.heldMidiNotes.add(midi);
    if (!enabled) return;

    const noteName = Midi.midiToNoteName(midi, { sharps: true });
    if (!noteName) return;
    const vel = Math.max(0.12, Math.min(1, velocity / 127));

    this.ensureGraph();

    const triggerNow = () => {
      const inst = this.getActiveInstrument();
      if (!inst) return;
      const immediateSec = this.getImmediateAudioTime();
      inst.triggerRelease(noteName, immediateSec);
      inst.triggerAttack(noteName, immediateSec, vel);
    };

    if (Tone.getContext().state === 'running') {
      triggerNow();
      return;
    }

    void this.ensureStarted().then((running) => {
      if (!running || !this.heldMidiNotes.has(midi)) return;
      triggerNow();
    });
  }

  public noteOff(midi: number): void {
    this.heldMidiNotes.delete(midi);
    const noteName = Midi.midiToNoteName(midi, { sharps: true });
    if (!noteName) return;
    const immediateSec = this.getImmediateAudioTime();
    this.synth?.triggerRelease(noteName, immediateSec);
    this.sampler?.triggerRelease(noteName, immediateSec);
  }

  public releaseHeldNotes(): void {
    for (const midi of Array.from(this.heldMidiNotes)) {
      this.noteOff(midi);
    }
  }

  private pruneTrackedSources(nowSec: number): void {
    if (this.trackedSamplerSources.length === 0) return;
    this.trackedSamplerSources = this.trackedSamplerSources.filter(
      (s) => s.endSec + 0.35 >= nowSec
    );
  }

  public releaseAll(): void {
    this.heldMidiNotes.clear();
    this.synth?.releaseAll();
    this.sampler?.releaseAll();
  }

  /**
   * Immediately cancels all future scheduled sample notes, synth voices, and metronome clicks
   * so clicking Stop Sample or pressing Tab/Esc produces instant 0ms silence without dropping buffers.
   */
  public stopScheduledPlayback(): void {
    const nowSec = this.getAudioTime();
    const rawNow = this.getRawAudioContext()?.currentTime ?? nowSec;
    for (const entry of this.trackedSamplerSources) {
      try {
        if (entry.stopImmediate) {
          entry.stopImmediate(rawNow);
        } else {
          if (entry.startSec > nowSec + 0.002) {
            // Disconnect future queued WebAudio source before canceling/stopping so zero pop or audio emits
            entry.source.disconnect?.();
            entry.source.cancelStop?.();
          }
          entry.source.stop?.(nowSec);
        }
      } catch {
        // ignore stopped source errors
      }
    }
    this.trackedSamplerSources = [];

    for (const stopClick of this.trackedMetroStops) {
      try {
        stopClick(rawNow);
      } catch {
        // ignore already-stopped oscillator errors
      }
    }
    this.trackedMetroStops = [];

    this.releaseAll();

    if (this.hasScheduledSynth && this.graphReady) {
      // Recreating only the lightweight PolySynth cancels future scheduled oscillators while keeping Sampler buffers intact
      this.configureVoiceNodes();
      this.hasScheduledSynth = false;
    }

    if (this.hasScheduledMetro && this.graphReady) {
      this.rebuildMetronomeSynths();
    }
  }

  public scheduleNotesAtAudioSec(
    pitches: number[],
    audioTimeSec: number,
    durationSec: number,
    velocity = 84,
    durationByMidi?: Map<number, number>
  ): void {
    this.ensureGraph();
    const inst = this.getActiveInstrument();
    if (!inst || pitches.length === 0) return;

    const nowSec = this.getAudioTime();
    this.pruneTrackedSources(nowSec);
    // Skip events that expired while a tab was throttled rather than bursting them at now+5ms
    if (audioTimeSec < nowSec - 0.045) return;

    const uniqueEntries: Array<{ midi: number; name: string }> = [];
    const seen = new Set<string>();
    for (const m of pitches) {
      const name = Midi.midiToNoteName(m, { sharps: true });
      if (name && !seen.has(name)) {
        seen.add(name);
        uniqueEntries.push({ midi: m, name });
      }
    }
    if (uniqueEntries.length === 0) return;

    const safeWhen = Math.max(nowSec + 0.005, audioTimeSec);
    const baseDurSec = Math.max(0.055, Math.min(2.4, durationSec));
    const chordScale =
      uniqueEntries.length > 1 ? 1 / Math.pow(uniqueEntries.length, 0.6) : 1;
    const vel = Math.max(0.12, Math.min(0.72, (velocity / 127) * chordScale));

    const rawCtx = this.getRawAudioContext();
    if (inst === this.sampler && rawCtx && this.nativeSamplerBus) {
      const bus = this.nativeSamplerBus;
      const rawNow = rawCtx.currentTime;
      const resolvedSamples = uniqueEntries.map(({ midi }) => ({
        midi,
        sample: this.findSalamanderBuffer(midi),
      }));

      if (resolvedSamples.every((item) => item.sample !== null)) {
        let activeCount = 0;
        for (const s of this.trackedSamplerSources) {
          if (s.endSec >= safeWhen) activeCount++;
        }
        if (activeCount >= 28) {
          let excess = activeCount - 26;
          for (const old of this.trackedSamplerSources) {
            if (excess <= 0) break;
            if (old.endSec > safeWhen + 0.02 && safeWhen - old.startSec >= 0.045) {
              const trimAt = Math.max(rawNow, safeWhen - 0.015);
              try {
                if (old.dampAt) old.dampAt(trimAt);
                else old.source.stop?.(trimAt);
                old.endSec = trimAt + 0.03;
                excess--;
              } catch {
                // ignore stopped source errors
              }
            }
          }
        }

        for (const item of resolvedSamples) {
          const midi = item.midi;
          const sample = item.sample!;
          const hasClampedDur = durationByMidi?.has(midi) ?? false;
          const noteDur = Math.max(
            0.032,
            Math.min(2.4, durationByMidi?.get(midi) ?? baseDurSec)
          );

          // Trim an earlier same-pitch buffer smoothly via exponential setTargetAtTime (zero step click)
          for (const prev of this.trackedSamplerSources) {
            if (
              prev.midi === midi &&
              prev.startSec < safeWhen &&
              safeWhen - prev.startSec >= 0.022 &&
              prev.endSec > safeWhen + 0.008
            ) {
              const dampAt = Math.max(rawNow, prev.startSec + 0.014, safeWhen - 0.016);
              try {
                if (prev.dampAt) prev.dampAt(dampAt);
                else prev.source.stop?.(dampAt);
                prev.endSec = dampAt + 0.025;
              } catch {
                // ignore already-stopped sources
              }
            }
          }

          const releaseStart = hasClampedDur
            ? safeWhen + Math.max(0.01, noteDur - 0.012)
            : safeWhen + noteDur;
          const releaseTail = hasClampedDur ? 0.026 : 0.095;
          const tailEnd = releaseStart + releaseTail;

          const src = rawCtx.createBufferSource();
          src.buffer = sample.buffer;
          if (Math.abs(sample.playbackRate - 1) > 1e-4) {
            src.playbackRate.setValueAtTime(sample.playbackRate, safeWhen);
          }

          const env = rawCtx.createGain();
          env.gain.setValueAtTime(0, safeWhen);
          env.gain.linearRampToValueAtTime(vel, safeWhen + 0.004);
          env.gain.setValueAtTime(vel, releaseStart);
          env.gain.linearRampToValueAtTime(0, tailEnd);

          src.connect(env);
          env.connect(bus);
          src.start(safeWhen);
          src.stop(tailEnd + 0.015);
          src.onended = () => {
            try {
              src.disconnect();
              env.disconnect();
            } catch {
              // ignore disconnect errors
            }
          };

          this.trackedSamplerSources.push({
            midi,
            startSec: safeWhen,
            endSec: tailEnd,
            source: src,
            dampAt: (tSec: number) => {
              env.gain.cancelScheduledValues(tSec);
              env.gain.setTargetAtTime(0, tSec, 0.006);
              try {
                src.stop(tSec + 0.032);
              } catch {
                // ignore stop race
              }
            },
            stopImmediate: (nowRaw: number) => {
              if (safeWhen > nowRaw + 0.002) {
                try {
                  src.disconnect();
                  env.disconnect();
                } catch {
                  // ignore disconnect error
                }
                try {
                  src.stop(nowRaw);
                } catch {
                  // ignore stop-before-start errors
                }
              } else {
                env.gain.cancelScheduledValues(nowRaw);
                env.gain.setTargetAtTime(0, nowRaw, 0.007);
                try {
                  src.stop(nowRaw + 0.035);
                } catch {
                  // ignore already-stopped errors
                }
              }
            },
          });
        }
        return;
      }
    }

    const samplerMap = (
      inst as unknown as { _activeSources?: Map<number, unknown[]> }
    )._activeSources;

    if (inst === this.sampler && samplerMap instanceof Map) {
      // Cap concurrent active voices cleanly to prevent WebAudio thread xruns/static on dense cascades
      let activeCount = 0;
      for (const s of this.trackedSamplerSources) {
        if (s.endSec >= safeWhen) activeCount++;
      }
      if (activeCount >= 28) {
        let excess = activeCount - 26;
        for (const old of this.trackedSamplerSources) {
          if (excess <= 0) break;
          if (old.endSec > safeWhen + 0.02 && safeWhen - old.startSec >= 0.045) {
            const trimAt = Math.max(nowSec, safeWhen - 0.015);
            try {
              old.source.stop?.(trimAt);
              old.endSec = trimAt;
              excess--;
            } catch {
              // ignore stopped source errors
            }
          }
        }
      }

      for (const { midi, name } of uniqueEntries) {
        const noteDur = Math.max(
          0.035,
          Math.min(2.4, durationByMidi?.get(midi) ?? baseDurSec)
        );
        // Only trim an earlier same-pitch buffer if it actually overruns safeWhen and cleared its attack fade
        for (const prev of this.trackedSamplerSources) {
          if (
            prev.midi === midi &&
            prev.startSec < safeWhen &&
            safeWhen - prev.startSec >= 0.025 &&
            prev.endSec > safeWhen + 0.015
          ) {
            const dampAt = Math.max(nowSec, prev.startSec + 0.015, safeWhen - 0.012);
            try {
              prev.source.stop?.(dampAt);
              prev.endSec = dampAt;
            } catch {
              // ignore already-stopped sources
            }
          }
        }

        const beforeCount = samplerMap.get(midi)?.length ?? 0;
        inst.triggerAttack(name, safeWhen, vel);
        const list = samplerMap.get(midi);
        if (list && list.length > beforeCount) {
          for (let k = beforeCount; k < list.length; k++) {
            const src = list[k] as TrackedSamplerSource['source'];
            if (src) {
              this.trackedSamplerSources.push({
                midi,
                startSec: safeWhen,
                endSec: safeWhen + noteDur,
                source: src,
              });
            }
          }
        }
        inst.triggerRelease(name, safeWhen + noteDur);
      }
      return;
    }

    if (inst === this.synth) {
      this.hasScheduledSynth = true;
    }
    const synthDuration: number | number[] =
      durationByMidi && durationByMidi.size > 0
        ? uniqueEntries.map((e) =>
            Math.max(0.035, Math.min(2.4, durationByMidi.get(e.midi) ?? baseDurSec))
          )
        : baseDurSec;
    inst.triggerAttackRelease(
      uniqueEntries.map((e) => e.name),
      synthDuration as never,
      safeWhen,
      vel
    );
  }

  public scheduleNotesAtPerfMs(
    pitches: number[],
    targetPerfMs: number,
    durationMs: number,
    velocity = 84
  ): void {
    const deltaSec = Math.max(0.005, (targetPerfMs - performance.now()) / 1000);
    this.scheduleNotesAtAudioSec(
      pitches,
      this.getAudioTime() + deltaSec,
      durationMs / 1000,
      velocity
    );
  }

  public createPerfToAudioConverter(): (targetPerfMs: number) => number {
    this.ensureGraph();
    let anchorAudioSec = this.getRawAudioContext()?.currentTime ?? this.getAudioTime();
    let anchorPerfMs = performance.now();

    return (targetPerfMs: number): number => {
      const rawNow = this.getRawAudioContext()?.currentTime ?? this.getAudioTime();
      const perfNow = performance.now();
      const actualAudioElapsed = rawNow - anchorAudioSec;
      const expectedPerfElapsed = (perfNow - anchorPerfMs) / 1000;
      // Only re-anchor on major suspend/resume gaps (> 350ms) so transient JS/quantum
      // hitches never shift subsequent metronome beats away from TempoModeEngine.t0Ms.
      if (Math.abs(actualAudioElapsed - expectedPerfElapsed) > 0.35) {
        anchorAudioSec = rawNow;
        anchorPerfMs = perfNow;
      }
      return anchorAudioSec + (targetPerfMs - anchorPerfMs) / 1000;
    };
  }

  public scheduleClickAtAudioSec(audioTimeSec: number, isDownbeat: boolean): void {
    this.ensureGraph();
    const rawCtx = this.getRawAudioContext() as
      | (AudioContext & {
          createOscillator?: () => OscillatorNode;
        })
      | null;
    const rawNow = rawCtx?.currentTime;
    const nowSec = typeof rawNow === 'number' ? rawNow : this.getAudioTime();
    if (audioTimeSec < nowSec - 0.03) return;
    const safeWhen = Math.max(nowSec + 0.002, audioTimeSec);

    if (
      rawCtx &&
      typeof rawCtx.createOscillator === 'function' &&
      typeof rawCtx.createGain === 'function' &&
      rawCtx.destination
    ) {
      try {
        const osc = rawCtx.createOscillator();
        const gain = rawCtx.createGain();
        const durSec = isDownbeat ? 0.048 : 0.04;
        const peakGain = isDownbeat ? 0.36 : 0.22;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isDownbeat ? 1046.5 : 783.99, safeWhen);
        gain.gain.setValueAtTime(0, safeWhen);
        gain.gain.linearRampToValueAtTime(peakGain, safeWhen + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, safeWhen + durSec);
        osc.connect(gain);
        gain.connect(rawCtx.destination);
        osc.start(safeWhen);
        osc.stop(safeWhen + durSec + 0.005);
        const stopEntry = (stopNowSec: number) => {
          if (safeWhen > stopNowSec + 0.002) {
            try {
              osc.disconnect();
              gain.disconnect();
            } catch {
              // ignore disconnect errors
            }
          }
          try {
            osc.stop(Math.max(0, stopNowSec));
          } catch {
            // ignore stopped osc errors
          }
        };
        this.trackedMetroStops.push(stopEntry);
        if (this.trackedMetroStops.length > 64) {
          this.trackedMetroStops = this.trackedMetroStops.slice(-32);
        }
        osc.onended = () => {
          const idx = this.trackedMetroStops.indexOf(stopEntry);
          if (idx >= 0) this.trackedMetroStops.splice(idx, 1);
          try {
            osc.disconnect();
            gain.disconnect();
          } catch {
            // ignore
          }
        };
        return;
      } catch {
        // Fallback to Tone.Synth below if native OscillatorNode fails
      }
    }

    if (!this.metroHigh || !this.metroLow) return;
    this.hasScheduledMetro = true;
    if (isDownbeat) {
      this.metroHigh.triggerAttackRelease('C6', 0.04, safeWhen, 0.85);
    } else {
      this.metroLow.triggerAttackRelease('G5', 0.035, safeWhen, 0.55);
    }
  }

  public scheduleClickAtPerfMs(
    targetPerfMs: number,
    isDownbeat: boolean,
    perfToAudio?: (perfMs: number) => number
  ): void {
    if (perfToAudio) {
      this.scheduleClickAtAudioSec(perfToAudio(targetPerfMs), isDownbeat);
      return;
    }
    const rawNow = this.getRawAudioContext()?.currentTime;
    const baseNow = typeof rawNow === 'number' ? rawNow : this.getAudioTime();
    const deltaSec = Math.max(0.002, (targetPerfMs - performance.now()) / 1000);
    this.scheduleClickAtAudioSec(baseNow + deltaSec, isDownbeat);
  }
}

export const audioEngine = new AudioEngine();
