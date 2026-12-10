import React, { useEffect, useState } from 'react';
import { X, Radio, Keyboard, Sliders } from 'lucide-react';
import { Midi } from 'tonal';
import { AppSettings, PianoVoiceId } from '../core/types';
import { PIANO_VOICES } from '../services/audioEngine';
import { MidiDeviceInfo, MidiDiagnosticStatus, midiService } from '../services/midiService';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  devices: MidiDeviceInfo[];
  midiDiagnostics: MidiDiagnosticStatus;
  selectedMidiInputId: string;
  onSelectMidiInput: (id: string) => void;
  onReconnectMidi: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  devices,
  midiDiagnostics,
  selectedMidiInputId,
  onSelectMidiInput,
  onReconnectMidi,
  onUpdateSettings,
}) => {
  const [learningRestart, setLearningRestart] = useState(false);

  useEffect(() => {
    if (!open || !learningRestart) return;
    const unsub = midiService.onMessage((ev) => {
      if (ev.type === 'noteon') {
        onUpdateSettings({ restartMidiNote: ev.note, restartMidiCC: null });
        setLearningRestart(false);
      } else if (ev.type === 'cc' && ev.velocity > 0) {
        onUpdateSettings({ restartMidiCC: ev.note, restartMidiNote: null });
        setLearningRestart(false);
      }
    });
    return unsub;
  }, [open, learningRestart, onUpdateSettings]);

  if (!open) return null;

  const boundLabel =
    settings.restartMidiNote !== null
      ? `Note ${Midi.midiToNoteName(settings.restartMidiNote, { sharps: true })} (#${settings.restartMidiNote})`
      : settings.restartMidiCC !== null
        ? `MIDI CC #${settings.restartMidiCC}`
        : 'None bound (use Esc or Tab)';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#323745] bg-[#1e2028] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-[#2c313d] pb-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-[#e2b714]" />
            <h2 className="text-lg font-bold text-[#e2e4e9]">Settings &amp; MIDI</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7b8090] hover:bg-[#2a2e39] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 text-sm">
          {/* MIDI Input section */}
          <section className="rounded-xl border border-[#2f3441] bg-[#171920] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-[#e2e4e9]">
                <Radio className="h-4 w-4 text-[#e2b714]" />
                Web MIDI Keyboard
              </div>
              <button
                type="button"
                onClick={onReconnectMidi}
                className="rounded-lg border border-[#343947] bg-[#242834] px-3 py-1 text-xs text-[#e2e4e9] hover:border-[#e2b714]/60"
              >
                Refresh / Request MIDI
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#7b8090]">
                Active MIDI Input Device
              </label>
              <select
                value={selectedMidiInputId}
                onChange={(e) => onSelectMidiInput(e.target.value)}
                className="w-full rounded-lg border border-[#323745] bg-[#1e2028] px-3 py-2 text-xs text-[#e2e4e9]"
              >
                <option value="all">
                  All Connected MIDI Inputs ({devices.length})
                </option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} {d.manufacturer ? `(${d.manufacturer})` : ''} [{d.state}/{d.connection}]
                  </option>
                ))}
              </select>
            </div>

            {/* Live MIDI Diagnostics */}
            <div className="rounded-lg border border-[#282c38] bg-[#1e2028] p-3 text-[11px] space-y-1.5">
              <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[#9ba1b0]">
                <span>
                  API:{' '}
                  <strong className={midiDiagnostics.supported ? 'text-[#4ade80]' : 'text-[#f87171]'}>
                    {midiDiagnostics.supported ? 'supported' : 'unsupported'}
                  </strong>
                </span>
                <span>
                  Permission:{' '}
                  <strong className="text-[#e2b714]">
                    {midiDiagnostics.permissionState}
                  </strong>
                </span>
                <span>
                  Secure Context:{' '}
                  <strong className={midiDiagnostics.isSecureContext ? 'text-[#4ade80]' : 'text-[#f87171]'}>
                    {midiDiagnostics.isSecureContext ? 'yes' : 'no'}
                  </strong>
                </span>
                {midiDiagnostics.lastRawHex && (
                  <span>
                    Last MIDI:{' '}
                    <strong className="text-[#4ade80]">
                      {midiDiagnostics.lastRawHex}
                    </strong>
                  </span>
                )}
              </div>

              {midiDiagnostics.error && (
                <div className="text-[#f87171] font-mono">
                  Error: {midiDiagnostics.error}
                </div>
              )}

              {devices.length === 0 && (
                <div className="pt-1 text-[#9ba1b0] leading-relaxed">
                  <strong className="text-[#e2e4e9]">Keyboard not showing up?</strong>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5">
                    <li>
                      Close any DAW, synth app, or other browser tab using the keyboard (Windows MIDI is often single-app exclusive).
                    </li>
                    <li>
                      Check browser site permission: click the tune/lock icon in the address bar → <strong>MIDI devices → Allow</strong>, then click <strong>Refresh / Request MIDI</strong>.
                    </li>
                    <li>
                      Unplug and replug the USB cable (or power cycle the keyboard), then refresh Chrome.
                    </li>
                    <li>
                      Verify the device appears under <em>Sound, video and game controllers</em> in Windows Device Manager.
                    </li>
                  </ul>
                </div>
              )}
            </div>

            {/* Hardware Restart Trigger */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#252934]">
              <div>
                <div className="text-xs font-medium text-[#e2e4e9]">
                  Hardware Restart Trigger
                </div>
                <div className="text-[11px] text-[#7b8090] font-mono">
                  {boundLabel}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(settings.restartMidiNote !== null ||
                  settings.restartMidiCC !== null) && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        restartMidiNote: null,
                        restartMidiCC: null,
                      })
                    }
                    className="rounded-lg border border-[#343947] px-2.5 py-1 text-xs text-[#7b8090] hover:text-white"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLearningRestart((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    learningRestart
                      ? 'bg-[#e2b714] text-[#181a20] animate-pulse'
                      : 'border border-[#343947] bg-[#242834] text-[#e2e4e9] hover:border-[#e2b714]'
                  }`}
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  {learningRestart ? 'Press any MIDI key or pad...' : 'MIDI Learn'}
                </button>
              </div>
            </div>
          </section>

          {/* Engine Parameters */}
          <section className="rounded-xl border border-[#2f3441] bg-[#171920] p-4 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
              Engine &amp; Scoring Parameters
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="text-[#9ba1b0]">
                  Power Mean Exponent (p):{' '}
                  <strong className="font-mono text-[#e2b714]">
                    {settings.powerMeanP.toFixed(1)}
                  </strong>
                </span>
                <input
                  type="range"
                  min={1.0}
                  max={4.0}
                  step={0.1}
                  value={settings.powerMeanP}
                  onChange={(e) =>
                    onUpdateSettings({ powerMeanP: Number(e.target.value) })
                  }
                  className="mc-slider mt-2 w-full"
                />
                <span className="mt-1 block text-[10px] text-[#6b7280]">
                  1.0 = plain mean, 2.5 = recommended outlier-sensitive density
                </span>
              </label>

              <label className="block text-xs">
                <span className="text-[#9ba1b0]">
                  Flow Match Window (±W_match):{' '}
                  <strong className="font-mono text-[#e2b714]">
                    {settings.matchWindowMs}ms
                  </strong>
                </span>
                <input
                  type="range"
                  min={80}
                  max={250}
                  step={5}
                  value={settings.matchWindowMs}
                  onChange={(e) =>
                    onUpdateSettings({ matchWindowMs: Number(e.target.value) })
                  }
                  className="mc-slider mt-2 w-full"
                />
                <span className="mt-1 block text-[10px] text-[#6b7280]">
                  ±50ms deadzone in Flow &amp; Rhythm (±75ms &amp; ≥235ms window in Training); decays to 0.25 at window edge
                </span>
              </label>

              <label className="block text-xs">
                <span className="text-[#9ba1b0]">
                  Note Chord Grace Window:{' '}
                  <strong className="font-mono text-[#e2b714]">
                    {settings.chordGraceMs}ms
                  </strong>
                </span>
                <input
                  type="range"
                  min={30}
                  max={500}
                  step={10}
                  value={settings.chordGraceMs}
                  onChange={(e) =>
                    onUpdateSettings({ chordGraceMs: Number(e.target.value) })
                  }
                  className="mc-slider mt-2 w-full"
                />
              </label>

              <label className="block text-xs">
                <span className="text-[#9ba1b0]">
                  Audio / MIDI Calibration Offset:{' '}
                  <strong className="font-mono text-[#e2b714]">
                    {settings.calibrationOffsetMs}ms
                  </strong>
                </span>
                <input
                  type="range"
                  min={-120}
                  max={120}
                  step={2}
                  value={settings.calibrationOffsetMs}
                  onChange={(e) =>
                    onUpdateSettings({
                      calibrationOffsetMs: Number(e.target.value),
                    })
                  }
                  className="mc-slider mt-2 w-full"
                />
              </label>

              <label className="block text-xs">
                <span className="text-[#9ba1b0]">
                  Note Miss Penalty λ:{' '}
                  <strong className="font-mono text-[#e2b714]">
                    {settings.missPenaltyLambdaMs}ms
                  </strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={600}
                  step={25}
                  value={settings.missPenaltyLambdaMs}
                  onChange={(e) =>
                    onUpdateSettings({
                      missPenaltyLambdaMs: Number(e.target.value),
                    })
                  }
                  className="mc-slider mt-2 w-full"
                />
              </label>

              <label className="block text-xs">
                <span className="text-[#9ba1b0]">
                  Extra Note Penalty γ:{' '}
                  <strong className="font-mono text-[#e2b714]">
                    {settings.extraNoteGamma.toFixed(2)}
                  </strong>
                </span>
                <input
                  type="range"
                  min={0.25}
                  max={1.0}
                  step={0.05}
                  value={settings.extraNoteGamma}
                  onChange={(e) =>
                    onUpdateSettings({
                      extraNoteGamma: Number(e.target.value),
                    })
                  }
                  className="mc-slider mt-2 w-full"
                />
              </label>
            </div>
          </section>

          {/* Appearance & Practice Assists */}
          <section className="rounded-xl border border-[#2f3441] bg-[#171920] p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7b8090]">
              Appearance &amp; Practice Options
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
              <label className="flex items-center justify-between rounded-lg bg-[#1e2028] px-3 py-2 cursor-pointer">
                <span>Digital Piano Voice</span>
                <select
                  aria-label="Digital Piano Voice"
                  value={settings.pianoVoice ?? 'concert-grand'}
                  onChange={(e) =>
                    onUpdateSettings({
                      pianoVoice: e.target.value as PianoVoiceId,
                    })
                  }
                  className="rounded border border-[#323745] bg-[#171920] px-2 py-1 text-xs"
                >
                  {PIANO_VOICES.map((voice) => (
                    <option key={voice.id} value={voice.id}>
                      {voice.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center justify-between rounded-lg bg-[#1e2028] px-3 py-2 cursor-pointer">
                <span>Sheet Theme</span>
                <select
                  value={settings.sheetTheme}
                  onChange={(e) =>
                    onUpdateSettings({
                      sheetTheme: e.target.value as 'dark' | 'paper',
                    })
                  }
                  className="rounded border border-[#323745] bg-[#171920] px-2 py-1 text-xs"
                >
                  <option value="dark">Dark Slate</option>
                  <option value="paper">Classic Paper</option>
                </select>
              </label>

              <label className="flex items-center justify-between rounded-lg bg-[#1e2028] px-3 py-2 cursor-pointer">
                <span>Show Virtual Keyboard</span>
                <input
                  type="checkbox"
                  checked={settings.showVirtualKeyboard}
                  onChange={(e) =>
                    onUpdateSettings({ showVirtualKeyboard: e.target.checked })
                  }
                  className="accent-[#e2b714]"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg bg-[#1e2028] px-3 py-2 cursor-pointer">
                <span>Enable QWERTY Keyboard Input</span>
                <input
                  type="checkbox"
                  checked={settings.qwertyEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ qwertyEnabled: e.target.checked })
                  }
                  className="accent-[#e2b714]"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg bg-[#1e2028] px-3 py-2 cursor-pointer">
                <span>Highlight Target Keys (Hints)</span>
                <input
                  type="checkbox"
                  checked={settings.showKeyHints}
                  onChange={(e) =>
                    onUpdateSettings({ showKeyHints: e.target.checked })
                  }
                  className="accent-[#e2b714]"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg bg-[#1e2028] px-3 py-2 cursor-pointer">
                <span>Show Per-Measure Weight Inspector</span>
                <input
                  type="checkbox"
                  checked={settings.showWeightOverlay}
                  onChange={(e) =>
                    onUpdateSettings({ showWeightOverlay: e.target.checked })
                  }
                  className="accent-[#e2b714]"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg bg-[#1e2028] px-3 py-2 cursor-pointer">
                <span>Allow Manual Overdrive (up to 2× BPM)</span>
                <input
                  type="checkbox"
                  checked={settings.manualOverdrive}
                  onChange={(e) =>
                    onUpdateSettings({ manualOverdrive: e.target.checked })
                  }
                  className="accent-[#e2b714]"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg bg-[#1e2028] px-3 py-2 cursor-pointer sm:col-span-2">
                <span>Auto-Start BPM Tests (3s delay before 4-beat count-in)</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings.autoStartTempo)}
                  onChange={(e) =>
                    onUpdateSettings({ autoStartTempo: e.target.checked })
                  }
                  className="accent-[#e2b714]"
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
