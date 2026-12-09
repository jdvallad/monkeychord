import React, { useEffect, useState } from 'react';
import { BookOpen, HelpCircle, Sparkles, X } from 'lucide-react';
import { FactSheetContent } from './FactSheetContent';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  onApplyBeginnerPreset: () => void;
  initialTab?: 'factsheet' | 'guide';
}

export const GuideModal: React.FC<GuideModalProps> = ({
  open,
  onClose,
  onApplyBeginnerPreset,
  initialTab = 'factsheet',
}) => {
  const [tab, setTab] = useState<'factsheet' | 'guide'>(initialTab);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#323745] bg-[#1e2028] p-6 shadow-2xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#2c313d] pb-4">
          <div className="flex items-center gap-2">
            {tab === 'factsheet' ? (
              <BookOpen className="h-5 w-5 text-[#e2b714]" />
            ) : (
              <HelpCircle className="h-5 w-5 text-[#e2b714]" />
            )}
            <h2 className="text-lg font-bold text-[#e2e4e9]">
              {tab === 'factsheet'
                ? 'Music Reading Fact Sheet (Zero Jargon)'
                : 'How Monkeychord Works (Quick Guide)'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Guide"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7b8090] hover:bg-[#2a2e39] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-5 flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('factsheet')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
              tab === 'factsheet'
                ? 'bg-[#e2b714] text-[#181a20]'
                : 'bg-[#171920] text-[#9ba1b0] hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Music Fact Sheet
          </button>
          <button
            type="button"
            onClick={() => setTab('guide')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors ${
              tab === 'guide'
                ? 'bg-[#e2b714] text-[#181a20]'
                : 'bg-[#171920] text-[#9ba1b0] hover:text-white'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            App Controls Guide
          </button>
        </div>

        {tab === 'factsheet' ? (
          <FactSheetContent />
        ) : (
          <div className="space-y-4 text-xs text-[#c5c8d2] leading-relaxed">
            {/* Beginner quick start */}
            <div className="rounded-xl border border-[#e2b714]/40 bg-[#e2b714]/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#e2b714]">
                    New to reading sheet music? Start here.
                  </h3>
                  <p className="mt-1 text-xs text-[#d1d5db]">
                    Sets <strong>5-key</strong> range (C4–G4), <strong>Treble</strong> hand,{' '}
                    <strong>C Major</strong>, <strong>8 bars</strong>,{' '}
                    <strong>Note Mode</strong>, and <strong>Hints OFF</strong> (matching
                    Level 1.1).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onApplyBeginnerPreset();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#e2b714] px-3.5 py-2 text-xs font-bold text-[#181a20] hover:bg-[#f0c72c]"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Load Day-1 Preset
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-3.5">
                <h4 className="font-semibold text-[#e2e4e9] mb-1">
                  1. Mode: words, quotes &amp; no sheet
                </h4>
                <p>
                  <strong>words</strong> generates fresh procedural drills (notes,
                  intervals, triads, 7th chords, arpeggios, progressions).{' '}
                  <strong>quotes</strong> slices short 4–8 bar excerpts from real
                  piano pieces. <strong>no sheet</strong> lets you play freely with
                  scale highlights and chord detection.
                </p>
              </div>

              <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-3.5">
                <h4 className="font-semibold text-[#e2e4e9] mb-1">
                  2. Hands &amp; Range
                </h4>
                <p>
                  <strong>Hands</strong> chooses Both (grand), Right (treble), or Left
                  (bass). <strong>Range</strong> filters notes and sizes the on-screen
                  piano to <strong>5-key</strong>, <strong>1-oct</strong>,{' '}
                  <strong>2-oct</strong>, or <strong>full</strong>. Out-of-range keys
                  float to the left or right in red without shifting the keyboard.
                </p>
              </div>

              <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-3.5">
                <h4 className="font-semibold text-[#e2e4e9] mb-1">
                  3. Four Practice Modes &amp; Three Balanced Elos
                </h4>
                <p>
                  <strong>Training</strong> locks patterns, hands, hints (OFF), and BPM to
                  your structured Roadmap (and includes a <strong>Rhythm Warmup</strong> toggle).{' '}
                  <strong>Flow</strong> trains full reading + beat alignment + holds (40–180 BPM)
                  and updates <strong>Flow Elo (1.0×)</strong>, <strong>Rhythm (0.6×)</strong>,
                  and <strong>Note (0.5×)</strong>. <strong>Rhythm</strong> isolates pulse,
                  holds, subdivisions &amp; rests for <strong>Rhythm Elo</strong>.{' '}
                  <strong>Note</strong> pauses indefinitely for calm note decoding and updates{' '}
                  <strong>Note Elo</strong>.
                </p>
              </div>

              <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-3.5">
                <h4 className="font-semibold text-[#e2e4e9] mb-1">
                  4. Hints, Sample, Metronome &amp; Zen Mode
                </h4>
                <p>
                  <strong>hints</strong> shows note names and highlights keys during Note
                  Mode. <strong>Sample</strong> previews the score at BPM. Use the{' '}
                  <strong>Metronome: ON/OFF</strong> button right in the control bar to toggle
                  beat clicks, or click <strong>Zen</strong> in the top bar to hide everything
                  above the piece title so sheet music and the virtual keyboard fit together
                  cleanly (<strong>Exit Zen</strong> restores controls).
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#2c313d] bg-[#171920] p-3.5">
              <h4 className="font-semibold text-[#e2e4e9] mb-1">
                5. More Options (Base Note, Scale &amp; Modifiers)
              </h4>
              <p>
                Click <strong>More</strong> in <strong>Flow</strong> or{' '}
                <strong>Note</strong> mode to choose{' '}
                <strong>12 keys / easy keys / lock key</strong> (selecting a{' '}
                <strong>Base note</strong> + <strong>Scale</strong> like{' '}
                <em>harmonic min</em>, <em>dorian</em>, or <em>mixolydian</em>), toggle{' '}
                <strong>#♭ acc</strong>, <strong>inv</strong>, <strong>rhythm</strong>,
                or bar count (<strong>4b / 8b / 12b</strong>).
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
