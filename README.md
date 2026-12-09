# monkeychord

Monkeytype-inspired MIDI piano sight-reading trainer running directly in the browser via **Web MIDI API**, **OpenSheetMusicDisplay (VexFlow)**, **Tonal**, and **Tone.js**.

## Key Features

- **Plug-and-Play Web MIDI + Virtual/QWERTY Fallback**: Connects directly to any class-compliant USB-MIDI keyboard in Chromium browsers (`Chrome`, `Edge`, `Opera`), with MIDI-learn hardware restart bindings and a collapsible on-screen / QWERTY (`A–L`, `W E T Y U O P`) monitor for testing anywhere.
- **Two Modes, One Unified Pipeline**:
  - **`words` (Procedural)**: Generates valid MusicXML drills across single notes, intervals, triads, arpeggios/Alberti patterns, Markov harmonic progressions (`I–V–vi–IV`, etc.), or mixed sight-reading on Grand, Treble, or Bass staff—across major & minor tonalities, varied time signatures (`4/4`, `3/4`, `2/4`), optional inversions, inline accidentals, and rhythmic variety.
  - **`quotes` (Real MusicXML Corpus)**: Includes 24 built-in public-domain piano pieces (Bach, Petzold, Handel, Mozart, Beethoven, Clementi, Burgmüller, Schumann, Chopin, Satie, Tchaikovsky, Joplin) sliced dynamically into 4–8 bar windows, plus drag-and-drop import for `.musicxml`, `.xml`, and compressed `.mxl` scores stored locally in IndexedDB.
- **Live Sample Preview**: Click **Sample** on any Words drill or Quotes snippet to hear the piece and watch both the sheet cursor and the on-screen digital keyboard play at your exact target BPM before you play.
- **Cognitive + Motor Difficulty Engine & Power-Mean Aggregation**:
  - Scores each onset event $e_i$ by polyphony, bimanual simultaneous hits, inline accidentals outside the key signature, and same-hand leaps $> 7$ semitones:
    $$w(e_i) = 1 + 0.35(N_i - 1) + 0.5\,\mathbb{I}_{\text{both}} + 0.3\,A_i + 0.05\max(0, \Delta_i - 7)$$
  - Aggregates per-measure weight densities via Power Mean ($L^p$, default $p = 2.5$) into $W_{\text{beat}}$, then maps your single **Target Load ($W_{\text{target}}$)** slider to each snippet's steady playback tempo:
    $$\text{BPM} = \min\left(\text{BPM}_{\text{native}}, \frac{60 \times W_{\text{target}}}{W_{\text{beat}}}\right)$$
- **Wait Mode (`0`) & Tempo Mode (`> 0`)**:
  - **Wait Mode**: Zero clock/metronome pressure, chord grace window, non-blocking red miss flash, and penalized latency logging $y_i = \min(t_i, t_{\max}) + \lambda \cdot m_i$.
  - **Tempo Mode**: 1-measure count-in matching the piece's time signature, lookahead Web Audio metronome, `performance.now()` monotonic clock synced with `MIDIMessageEvent.timeStamp`, greedy per-pitch hit windows ($\pm 150\text{ ms}$ clamped to $0.4 \Delta t_{\text{adj}}$ on rapid repeats), $\pm 35\text{ ms}$ deadzone scoring, and conservative auto-scaling ($+3\%$ after 2 runs $\ge 90\%$, $-4\%$ below $75\%$).
- **Self-Calibrating Regression & Telemetry**:
  - Post-run reaction-time / timing-offset $\Delta t$ charts, pitch-class & key-signature heatmaps, and an in-browser **Huber IRLS Non-Negative Least Squares** regression that calibrates the difficulty weights to your personal decoding latencies.
- **Zero-Friction Practice Controls**: One-click `synth` / `muted` toggle (for silent reps), `Dark Slate` vs `Classic Paper` engraving themes, and `Esc` / `Tab+Enter` / MIDI hardware restart.

## Running Locally

> **Browser requirement**: Use a Web MIDI-capable browser such as Chrome, Edge, or Opera over `http://localhost` (or `https://`).

### Option 1 — Vite Dev Server (requires Node.js 20+)
```bash
npm install
npm run dev
```

### Option 2 — Serve Pre-Built Static App (zero Node runtime required)
```bash
python3 -m http.server -d dist 5173
```
Then open `http://localhost:5173` in Chrome/Edge and plug in your USB-MIDI keyboard.

## Development & Tests

```bash
npm run build   # TypeScript check + production Vite bundle
npm test        # Vitest unit & UI smoke suite
```
