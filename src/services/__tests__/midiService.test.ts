import { afterEach, describe, expect, it, vi } from 'vitest';
import { MidiMessageCallback, MidiService } from '../midiService';

type RawHandler = (
  inputId: string,
  msg: { data: Uint8Array; timeStamp: number }
) => void;

describe('MidiService timestamp normalization', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects skewed WebMIDI timestamps (>= 35ms drift) and falls back to performance.now()', () => {
    const service = new MidiService();
    const received: Array<Parameters<MidiMessageCallback>[0]> = [];
    service.onMessage((ev) => received.push(ev));

    const invokeRaw = (service as unknown as { handleRawMidiMessage: RawHandler })
      .handleRawMidiMessage.bind(service);

    const nowSpy = vi.spyOn(performance, 'now');

    // 1. Accurate sub-35ms driver timestamp (5ms earlier than performance.now) is preserved
    nowSpy.mockReturnValue(10000);
    invokeRaw('dev-1', {
      data: new Uint8Array([0x90, 60, 90]),
      timeStamp: 9995,
    });
    expect(received[0]?.timestampMs).toBe(9995);

    // 2. Lagging ALSA/PipeWire clock skew (-700ms behind performance.now) must NOT shift note into previous beat
    nowSpy.mockReturnValue(11000);
    invokeRaw('dev-1', {
      data: new Uint8Array([0x90, 64, 90]),
      timeStamp: 10300,
    });
    expect(received[1]?.timestampMs).toBe(11000);

    // 3. Leading clock skew (+120ms ahead) and non-finite timestamps also fall back to performance.now()
    nowSpy.mockReturnValue(12000);
    invokeRaw('dev-1', {
      data: new Uint8Array([0x80, 64, 0]),
      timeStamp: 12120,
    });
    expect(received[2]?.timestampMs).toBe(12000);

    nowSpy.mockReturnValue(13000);
    invokeRaw('dev-1', {
      data: new Uint8Array([0x80, 60, 0]),
      timeStamp: Number.NaN,
    });
    expect(received[3]?.timestampMs).toBe(13000);
  });
});
