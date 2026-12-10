export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
  connection: string;
}

export interface MidiDiagnosticStatus {
  supported: boolean;
  isSecureContext: boolean;
  permissionState: 'granted' | 'prompt' | 'denied' | 'unknown';
  connected: boolean;
  error: string | null;
  lastRawHex: string | null;
}

export type MidiMessageCallback = (event: {
  type: 'noteon' | 'noteoff' | 'cc';
  note: number; // MIDI note or CC number
  velocity: number; // 0..127 or CC value
  channel: number;
  timestampMs: number; // High-res performance.now() time base
  inputId: string;
}) => void;

export class MidiService {
  private access: MIDIAccess | null = null;
  private selectedInputId: string = 'all';
  private listeners = new Set<MidiMessageCallback>();
  private deviceListeners = new Set<(devices: MidiDeviceInfo[]) => void>();
  private diagListeners = new Set<(diag: MidiDiagnosticStatus) => void>();
  private lastError: string | null = null;
  private lastRawHex: string | null = null;
  private permissionState: MidiDiagnosticStatus['permissionState'] = 'unknown';
  private lastNoteOnByPitch = new Map<number, { ts: number; inputId: string }>();

  private supported =
    typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';

  public isSupported(): boolean {
    return this.supported;
  }

  public isConnected(): boolean {
    return this.access !== null;
  }

  public getDiagnostics(): MidiDiagnosticStatus {
    return {
      supported: this.supported,
      isSecureContext:
        typeof window !== 'undefined' ? Boolean(window.isSecureContext) : true,
      permissionState: this.permissionState,
      connected: this.access !== null,
      error: this.lastError,
      lastRawHex: this.lastRawHex,
    };
  }

  public getDevices(): MidiDeviceInfo[] {
    if (!this.access) return [];
    const list: MidiDeviceInfo[] = [];
    this.access.inputs.forEach((input) => {
      list.push({
        id: input.id,
        name: input.name || 'MIDI Input',
        manufacturer: input.manufacturer || '',
        state: input.state,
        connection: input.connection,
      });
    });
    return list;
  }

  public getSelectedInputId(): string {
    return this.selectedInputId;
  }

  public setSelectedInputId(id: string): void {
    this.selectedInputId = id;
    void this.attachInputHandlers();
  }

  public onMessage(cb: MidiMessageCallback): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public onDevicesChange(cb: (devices: MidiDeviceInfo[]) => void): () => void {
    this.deviceListeners.add(cb);
    return () => this.deviceListeners.delete(cb);
  }

  public onDiagnosticsChange(cb: (diag: MidiDiagnosticStatus) => void): () => void {
    this.diagListeners.add(cb);
    return () => this.diagListeners.delete(cb);
  }

  private async refreshPermissionState(): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        const res = await navigator.permissions.query({
          name: 'midi' as PermissionName,
        });
        if (
          res.state === 'granted' ||
          res.state === 'prompt' ||
          res.state === 'denied'
        ) {
          this.permissionState = res.state;
        }
      }
    } catch {
      // Some browsers don't support querying 'midi' permission
    }
  }

  public async connect(): Promise<{ ok: boolean; error?: string; devices: MidiDeviceInfo[] }> {
    await this.refreshPermissionState();

    if (!this.supported) {
      const secureHint =
        typeof window !== 'undefined' && !window.isSecureContext
          ? ' This page is not in a secure context (use http://localhost or https://).'
          : '';
      const msg =
        'Web MIDI API is not available in this browser. Use Chrome, Edge, or Opera on localhost/HTTPS.' +
        secureHint;
      this.lastError = msg;
      this.notifyDiagnostics();
      return { ok: false, error: msg, devices: [] };
    }

    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.lastError = null;
      this.permissionState = 'granted';
      this.access.onstatechange = () => {
        void this.attachInputHandlers().then(() => {
          this.notifyDevices();
          this.notifyDiagnostics();
        });
      };
      await this.attachInputHandlers();
      const devices = this.getDevices();
      this.notifyDevices();
      this.notifyDiagnostics();
      return { ok: true, devices };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to access MIDI devices';
      this.lastError = msg;
      await this.refreshPermissionState();
      this.notifyDiagnostics();
      return { ok: false, error: msg, devices: [] };
    }
  }

  private notifyDevices(): void {
    const devs = this.getDevices();
    this.deviceListeners.forEach((cb) => cb(devs));
  }

  private notifyDiagnostics(): void {
    const diag = this.getDiagnostics();
    this.diagListeners.forEach((cb) => cb(diag));
  }

  private async attachInputHandlers(): Promise<void> {
    if (!this.access) return;
    const opens: Array<Promise<unknown>> = [];
    this.access.inputs.forEach((input) => {
      const shouldListen =
        this.selectedInputId === 'all' || input.id === this.selectedInputId;
      if (shouldListen) {
        input.onmidimessage = (msg) => this.handleRawMidiMessage(input.id, msg);
        if (input.state === 'connected' && input.connection !== 'open') {
          opens.push(
            input.open().catch((err) => {
              this.lastError = `Could not open "${input.name}": ${
                err instanceof Error ? err.message : String(err)
              }`;
            })
          );
        }
      } else {
        input.onmidimessage = null;
      }
    });
    if (opens.length > 0) {
      await Promise.all(opens);
    }
  }

  private handleRawMidiMessage(inputId: string, msg: MIDIMessageEvent): void {
    const data = msg.data;
    if (!data || data.length < 1) return;

    // Ignore clock (0xF8) and active sensing (0xFE) spam for raw hex display
    if (data[0] !== 0xf8 && data[0] !== 0xfe) {
      this.lastRawHex = Array.from(data)
        .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
        .join(' ');
      this.notifyDiagnostics();
    }

    if (data.length < 2) return;

    const status = data[0];
    const command = status & 0xf0;
    const channel = status & 0x0f;
    const d1 = data[1];
    const d2 = data.length > 2 ? data[2] : 0;

    // Normalize MIDIMessageEvent.timeStamp onto performance.now() monotonic scale.
    // Tight 35ms tolerance prevents skewed WebMIDI/ALSA clocks from shifting
    // a current-beat keypress backward onto the previous beat.
    const now = performance.now();
    const rawTs = msg.timeStamp;
    const timestampMs =
      Number.isFinite(rawTs) && Math.abs(now - rawTs) < 35 ? rawTs : now;

    if (command === 0x90 && d2 > 0) {
      // Guard against dual-port USB-MIDI duplicates and mechanical key-switch bounce (< 25ms)
      // using monotonic wall-clock `now` so clamped timestamp transitions remain strict.
      const prevOn = this.lastNoteOnByPitch.get(d1);
      if (prevOn && now - prevOn.ts < 25) {
        return;
      }
      this.lastNoteOnByPitch.set(d1, { ts: now, inputId });

      this.emit({
        type: 'noteon',
        note: d1,
        velocity: d2,
        channel,
        timestampMs,
        inputId,
      });
    } else if (command === 0x80 || (command === 0x90 && d2 === 0)) {
      this.emit({
        type: 'noteoff',
        note: d1,
        velocity: d2,
        channel,
        timestampMs,
        inputId,
      });
    } else if (command === 0xb0) {
      this.emit({
        type: 'cc',
        note: d1,
        velocity: d2,
        channel,
        timestampMs,
        inputId,
      });
    }
  }

  private emit(ev: Parameters<MidiMessageCallback>[0]): void {
    this.listeners.forEach((cb) => cb(ev));
  }
}

export const midiService = new MidiService();
