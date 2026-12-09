import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';

type FactCategory =
  | 'all'
  | 'staff'
  | 'notes'
  | 'rhythm'
  | 'pitch'
  | 'dynamics'
  | 'articulation'
  | 'navigation'
  | 'piano'
  | 'words';

interface FactEntry {
  id: string;
  category: Exclude<FactCategory, 'all'>;
  title: string;
  aka?: string;
  meaning: string;
  howToPlay: string;
  glyph: React.ReactNode;
  keywords: string;
}

const CATEGORIES: Array<{ id: FactCategory; label: string }> = [
  { id: 'all', label: 'All Symbols' },
  { id: 'staff', label: 'Staff & Clefs' },
  { id: 'notes', label: 'Notes & Rests' },
  { id: 'rhythm', label: 'Time & Rhythm' },
  { id: 'pitch', label: 'Accidentals & 8va' },
  { id: 'dynamics', label: 'Dynamics' },
  { id: 'articulation', label: 'Articulations & Slurs' },
  { id: 'navigation', label: 'Repeats & Barlines' },
  { id: 'piano', label: 'Pedals & Hands' },
  { id: 'words', label: 'Tempo & Italian Terms' },
];

const KEY_SIGNATURES: Array<{
  sig: string;
  major: string;
  minor: string;
  notes: string;
}> = [
  { sig: '0', major: 'C Maj', minor: 'A min', notes: 'All white keys' },
  { sig: '1♯', major: 'G Maj', minor: 'E min', notes: 'F♯' },
  { sig: '2♯', major: 'D Maj', minor: 'B min', notes: 'F♯ C♯' },
  { sig: '3♯', major: 'A Maj', minor: 'F♯ min', notes: 'F♯ C♯ G♯' },
  { sig: '4♯', major: 'E Maj', minor: 'C♯ min', notes: 'F♯ C♯ G♯ D♯' },
  { sig: '5♯', major: 'B Maj', minor: 'G♯ min', notes: 'F♯ C♯ G♯ D♯ A♯' },
  { sig: '6♯', major: 'F♯ Maj', minor: 'D♯ min', notes: 'F♯ C♯ G♯ D♯ A♯ E♯' },
  { sig: '1♭', major: 'F Maj', minor: 'D min', notes: 'B♭' },
  { sig: '2♭', major: 'B♭ Maj', minor: 'G min', notes: 'B♭ E♭' },
  { sig: '3♭', major: 'E♭ Maj', minor: 'C min', notes: 'B♭ E♭ A♭' },
  { sig: '4♭', major: 'A♭ Maj', minor: 'F min', notes: 'B♭ E♭ A♭ D♭' },
  { sig: '5♭', major: 'D♭ Maj', minor: 'B♭ min', notes: 'B♭ E♭ A♭ D♭ G♭' },
  { sig: '6♭', major: 'G♭ Maj', minor: 'E♭ min', notes: 'B♭ E♭ A♭ D♭ G♭ C♭' },
];

const TEMPO_WORDS: Array<{ word: string; bpm: string; feel: string }> = [
  { word: 'Grave / Largo', bpm: '40–60', feel: 'Very slow, solemn, broad' },
  { word: 'Adagio / Lento', bpm: '55–72', feel: 'Slow, lyrical, unhurried' },
  { word: 'Andante / Andantino', bpm: '72–96', feel: 'Easy walking pace' },
  { word: 'Moderato', bpm: '96–114', feel: 'Moderate, comfortable pulse' },
  { word: 'Allegretto', bpm: '108–124', feel: 'Lightly brisk, cheerful' },
  { word: 'Allegro', bpm: '120–152', feel: 'Fast, lively, bright' },
  { word: 'Vivace / Presto', bpm: '152–200+', feel: 'Very lively / super fast' },
];

const MiniStaff: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    viewBox="0 0 88 54"
    className="h-14 w-[88px] shrink-0 rounded-lg border border-[#2a2f3d] bg-[#111318]"
  >
    {[14, 21, 28, 35, 42].map((y) => (
      <line key={y} x1="6" y1={y} x2="82" y2={y} stroke="#3c4252" strokeWidth="1" />
    ))}
    {children}
  </svg>
);

const MiniBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex h-14 w-[88px] shrink-0 items-center justify-center rounded-lg border border-[#2a2f3d] bg-[#111318] font-serif text-[#e2b714]">
    {children}
  </div>
);

const FACT_ENTRIES: FactEntry[] = [
  // --- STAFF & CLEFS ---
  {
    id: 'treble-clef',
    category: 'staff',
    title: 'Treble Clef (G Clef)',
    aka: 'Right Hand Staff',
    meaning: 'Curly loop wraps around line 2 (G4). Covers notes from Middle C upward.',
    howToPlay: 'Usually played by your Right Hand. Lines bottom→top: E4-G4-B4-D5-F5; spaces: F-A-C-E.',
    keywords: 'treble clef g4 right hand lines spaces face egbd',
    glyph: (
      <MiniBox>
        <span className="text-3xl leading-none">𝄞</span>
      </MiniBox>
    ),
  },
  {
    id: 'bass-clef',
    category: 'staff',
    title: 'Bass Clef (F Clef)',
    aka: 'Left Hand Staff',
    meaning: 'Two dots straddle line 4 (F3). Covers lower piano keys below Middle C.',
    howToPlay: 'Usually played by your Left Hand. Lines bottom→top: G2-B2-D3-F3-A3; spaces: A-C-E-G.',
    keywords: 'bass clef f3 left hand lines spaces aceg gbd',
    glyph: (
      <MiniBox>
        <span className="text-3xl leading-none text-[#38bdf8]">𝄢</span>
      </MiniBox>
    ),
  },
  {
    id: 'grand-brace',
    category: 'staff',
    title: 'System & Grand Staff Brace',
    aka: 'Simultaneous Staves',
    meaning: 'Curly brace joining treble and bass staves vertically.',
    howToPlay: 'Both staves sound together in lockstep from left to right. Notes lined up vertically are played at the same instant.',
    keywords: 'brace grand staff system vertical alignment two hands',
    glyph: (
      <MiniBox>
        <span className="font-sans text-3xl font-extralight text-[#d1d5db]">{`{`}</span>
      </MiniBox>
    ),
  },
  {
    id: 'ledger-lines',
    category: 'staff',
    title: 'Ledger Lines',
    aka: 'Temporary Extra Staff Lines',
    meaning: 'Short horizontal dashes extending notes higher above or lower below the 5 lines.',
    howToPlay: 'Count step-by-step from the top/bottom staff line (or memorize landmarks: Middle C4, A5 above treble, E2 below bass).',
    keywords: 'ledger line middle c4 high low extension',
    glyph: (
      <MiniStaff>
        <line x1="34" y1="7" x2="54" y2="7" stroke="#e2b714" strokeWidth="1.4" />
        <ellipse cx="44" cy="7" rx="5.5" ry="3.8" fill="#4ade80" transform="rotate(-15 44 7)" />
        <line x1="34" y1="49" x2="54" y2="49" stroke="#e2b714" strokeWidth="1.4" />
        <ellipse cx="44" cy="49" rx="5.5" ry="3.8" fill="#38bdf8" transform="rotate(-15 44 49)" />
      </MiniStaff>
    ),
  },
  {
    id: 'key-signature',
    category: 'staff',
    title: 'Key Signature',
    aka: 'Global Sharps / Flats',
    meaning: 'Group of ♯ or ♭ right after the clef telling you which notes stay black keys for the piece.',
    howToPlay: 'Applies to EVERY octave of those note letters throughout the score unless cancelled by a natural (♮).',
    keywords: 'key signature sharps flats scale tonic circle of fifths',
    glyph: (
      <MiniStaff>
        <text x="14" y="21" fontSize="14" fill="#e2b714">♯</text>
        <text x="24" y="31" fontSize="14" fill="#e2b714">♯</text>
        <text x="48" y="29" fontSize="10" fill="#9ba1b0" fontFamily="monospace">D Maj</text>
      </MiniStaff>
    ),
  },
  {
    id: 'voices-stems',
    category: 'staff',
    title: 'Split Voices (Up vs. Down Stems)',
    aka: 'Polyphony on One Staff',
    meaning: 'Same hand playing two rhythms at once (e.g. held melody on top, moving notes underneath).',
    howToPlay: 'Voice 1 points stems UP; Voice 2 points stems DOWN in the same bar. Hold the longer note while playing the moving voice.',
    keywords: 'voices polyphony stem up down bass melody bach',
    glyph: (
      <MiniStaff>
        <ellipse cx="32" cy="18" rx="5" ry="3.6" fill="none" stroke="#e2b714" strokeWidth="1.8" />
        <line x1="37" y1="18" x2="37" y2="6" stroke="#e2b714" strokeWidth="1.6" />
        <ellipse cx="32" cy="35" rx="5" ry="3.6" fill="#38bdf8" />
        <line x1="27" y1="35" x2="27" y2="49" stroke="#38bdf8" strokeWidth="1.6" />
        <ellipse cx="52" cy="32" rx="5" ry="3.6" fill="#38bdf8" />
        <line x1="47" y1="32" x2="47" y2="49" stroke="#38bdf8" strokeWidth="1.6" />
      </MiniStaff>
    ),
  },

  // --- NOTES & RESTS ---
  {
    id: 'whole-note-rest',
    category: 'notes',
    title: 'Whole Note & Whole Rest',
    aka: 'Semibreve · 4 Beats (in 4/4)',
    meaning: 'Hollow oval with no stem; whole rest hangs DOWN from line 4 like an upside-down hat.',
    howToPlay: 'Hold the key for 4 full quarter beats (or stay completely silent for the entire bar on a whole rest).',
    keywords: 'whole note rest 4 beats semibreve full bar silence hat',
    glyph: (
      <MiniStaff>
        <ellipse cx="26" cy="28" rx="6.5" ry="4.2" fill="none" stroke="#e2b714" strokeWidth="2" />
        <rect x="52" y="21" width="13" height="4.8" fill="#38bdf8" />
        <text x="58.5" y="51" fontSize="8" fill="#7b8090" textAnchor="middle" fontFamily="monospace">rest</text>
      </MiniStaff>
    ),
  },
  {
    id: 'half-note-rest',
    category: 'notes',
    title: 'Half Note & Half Rest',
    aka: 'Minim · 2 Beats',
    meaning: 'Hollow oval WITH a stem; half rest sits ON TOP of line 3 like a top hat.',
    howToPlay: 'Hold for 2 steady quarter beats before releasing. Remember: "Half sits above, Whole hangs below."',
    keywords: 'half note rest 2 beats minim hat line 3',
    glyph: (
      <MiniStaff>
        <ellipse cx="25" cy="31" rx="5.5" ry="3.8" fill="none" stroke="#e2b714" strokeWidth="1.8" transform="rotate(-15 25 31)" />
        <line x1="30" y1="30" x2="30" y2="11" stroke="#e2b714" strokeWidth="1.6" />
        <rect x="52" y="23.2" width="13" height="4.8" fill="#38bdf8" />
        <text x="58.5" y="51" fontSize="8" fill="#7b8090" textAnchor="middle" fontFamily="monospace">rest</text>
      </MiniStaff>
    ),
  },
  {
    id: 'quarter-note-rest',
    category: 'notes',
    title: 'Quarter Note & Quarter Rest',
    aka: 'Crotchet · 1 Beat',
    meaning: 'Solid filled oval with stem; quarter rest looks like a vertical lightning zig-zag.',
    howToPlay: '1 full steady click of the metronome.',
    keywords: 'quarter note rest 1 beat crotchet zig zag',
    glyph: (
      <MiniStaff>
        <ellipse cx="26" cy="31" rx="5.5" ry="3.8" fill="#e2b714" transform="rotate(-15 26 31)" />
        <line x1="31" y1="30" x2="31" y2="11" stroke="#e2b714" strokeWidth="1.6" />
        <path d="M56,16 L61,22 L55,27 L61,33 C57,34 55,37 59,40" fill="none" stroke="#38bdf8" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </MiniStaff>
    ),
  },
  {
    id: 'eighth-note-rest',
    category: 'notes',
    title: 'Eighth Notes & Eighth Rest',
    aka: 'Quaver · ½ Beat (2 per click)',
    meaning: 'Solid notehead with 1 tail flag or 1 horizontal beam connecting pairs; rest has 1 curved hook.',
    howToPlay: 'Count "1-and 2-and" — two even eighth notes fit inside 1 quarter beat.',
    keywords: 'eighth note rest 1/2 half beat quaver beam flag',
    glyph: (
      <MiniStaff>
        <ellipse cx="20" cy="35" rx="4.8" ry="3.3" fill="#e2b714" transform="rotate(-15 20 35)" />
        <ellipse cx="38" cy="31" rx="4.8" ry="3.3" fill="#e2b714" transform="rotate(-15 38 31)" />
        <line x1="24.5" y1="34" x2="24.5" y2="14" stroke="#e2b714" strokeWidth="1.5" />
        <line x1="42.5" y1="30" x2="42.5" y2="12" stroke="#e2b714" strokeWidth="1.5" />
        <line x1="24.5" y1="14" x2="42.5" y2="12" stroke="#e2b714" strokeWidth="3.2" />
        <circle cx="60" cy="22" r="2.2" fill="#38bdf8" />
        <path d="M60,22 Q65,23 67,18 L61,37" fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
      </MiniStaff>
    ),
  },
  {
    id: 'sixteenth-32nd-notes',
    category: 'notes',
    title: '16th & 32nd Notes / Rests',
    aka: 'Double / Triple Beams (¼ & ⅛ Beat)',
    meaning: '2 beams/flags = 16th note (4 per beat). 3 beams/flags = 32nd note (8 per beat).',
    howToPlay: 'Count 16ths as "1-e-and-a". Fast classical runs (Mozart, Bach, Rush E) use 16ths/32nds—keep wrists loose.',
    keywords: '16th sixteenth 32nd thirty second double triple beam rest semiquaver',
    glyph: (
      <MiniStaff>
        <ellipse cx="18" cy="36" rx="4.3" ry="3" fill="#e2b714" transform="rotate(-15 18 36)" />
        <ellipse cx="38" cy="32" rx="4.3" ry="3" fill="#e2b714" transform="rotate(-15 38 32)" />
        <line x1="22" y1="35" x2="22" y2="12" stroke="#e2b714" strokeWidth="1.4" />
        <line x1="42" y1="31" x2="42" y2="10" stroke="#e2b714" strokeWidth="1.4" />
        <line x1="22" y1="12" x2="42" y2="10" stroke="#e2b714" strokeWidth="2.4" />
        <line x1="22" y1="17" x2="42" y2="15" stroke="#e2b714" strokeWidth="2.4" />
        <circle cx="62" cy="19" r="2" fill="#38bdf8" />
        <circle cx="59" cy="27" r="2" fill="#38bdf8" />
        <path d="M62,19 Q66,20 68,16 L60,39" fill="none" stroke="#38bdf8" strokeWidth="1.7" />
      </MiniStaff>
    ),
  },
  {
    id: 'dotted-notes',
    category: 'notes',
    title: 'Dotted & Double-Dotted Notes',
    aka: 'Adds +50% (or +75%) Length',
    meaning: 'A small dot to the right of a notehead (NOT above/below!) extends its duration by half its value.',
    howToPlay: 'Dotted half (𝅗𝅥.) = 3 beats. Dotted quarter (♩.) = 1.5 beats. Double dot (♩..) = 1.75 beats.',
    keywords: 'dot dotted note rhythm 1.5 3 beats length double dot',
    glyph: (
      <MiniStaff>
        <ellipse cx="26" cy="31" rx="5.5" ry="3.8" fill="#e2b714" transform="rotate(-15 26 31)" />
        <line x1="31" y1="30" x2="31" y2="11" stroke="#e2b714" strokeWidth="1.6" />
        <circle cx="38" cy="31" r="2.2" fill="#4ade80" />
        <text x="59" y="32" fontSize="10" fill="#d1d5db" textAnchor="middle" fontFamily="monospace">= 1.5</text>
      </MiniStaff>
    ),
  },

  // --- TIME & RHYTHM ---
  {
    id: 'time-signatures',
    category: 'rhythm',
    title: 'Time Signatures (4/4, 3/4, 6/8, C, ₵)',
    aka: 'Meter & Feel',
    meaning: 'Top number = count per bar; bottom = beat unit (4 = quarter, 8 = eighth). C = 4/4 Common Time; ₵ = 2/2 Cut Time.',
    howToPlay: 'In 3/4 feel ONE-two-three (waltz). In 6/8 feel TWO big dotted-quarter swings: ONE-two-three FOUR-five-six.',
    keywords: 'time signature 4/4 3/4 6/8 2/4 common cut alla breve meter',
    glyph: (
      <MiniBox>
        <div className="flex items-center gap-2 font-mono font-bold text-base">
          <div className="flex flex-col leading-none text-[#e2b714]">
            <span>6</span>
            <span>8</span>
          </div>
          <span className="text-xl text-[#9ba1b0]">C</span>
          <span className="text-xl text-[#38bdf8]">₵</span>
        </div>
      </MiniBox>
    ),
  },
  {
    id: 'tuplets',
    category: 'rhythm',
    title: 'Triplets & Tuplets (3, 5, 6)',
    aka: 'Irregular Beat Subdivisions',
    meaning: 'A bracket/slur with a small "3" (or 5, 6) squeezes 3 notes evenly into the time normally taken by 2.',
    howToPlay: 'Eighth-note triplet = 3 equal notes in 1 beat (say "tri-pl-et"). Sextuplet (6) = 6 rapid even notes per beat.',
    keywords: 'triplet tuplets quintuplet sextuplet 3 bracket uneven subdivision',
    glyph: (
      <MiniStaff>
        <text x="44" y="10" fontSize="9.5" fill="#4ade80" textAnchor="middle" fontFamily="monospace" fontWeight="700">3</text>
        <path d="M22,13 L22,10 L38,10 M50,10 L66,10 L66,13" fill="none" stroke="#4ade80" strokeWidth="1" />
        {[24, 44, 64].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="34" rx="4.2" ry="2.9" fill="#e2b714" />
            <line x1={x + 4} y1="33" x2={x + 4} y2="16" stroke="#e2b714" strokeWidth="1.4" />
          </g>
        ))}
        <line x1="28" y1="16" x2="68" y2="16" stroke="#e2b714" strokeWidth="2.8" />
      </MiniStaff>
    ),
  },
  {
    id: 'syncopation-pickup',
    category: 'rhythm',
    title: 'Pickup Bar (Anacrusis) & Syncopation',
    aka: 'Incomplete First Bar / Off-Beat Accent',
    meaning: 'An incomplete opening bar before measure 1 leads into beat 1; syncopation ties/accents weak off-beats.',
    howToPlay: 'Count the missing beats silently (or wait for count-in clicks) so your pickup lands cleanly on the next downbeat.',
    keywords: 'pickup anacrusis incomplete measure syncopation off beat downbeat',
    glyph: (
      <MiniBox>
        <span className="font-mono text-xs text-[#38bdf8]">bar 0 → 1</span>
      </MiniBox>
    ),
  },

  // --- PITCH & 8VA ---
  {
    id: 'accidentals-basic',
    category: 'pitch',
    title: 'Sharp (♯), Flat (♭) & Natural (♮)',
    aka: 'Inline Pitch Modifiers',
    meaning: '♯ raises 1 key right (up 1 semitone); ♭ lowers 1 key left; ♮ cancels any sharp/flat from the key or earlier in the bar.',
    howToPlay: 'Inline accidentals last ONLY until the end of that measure (barline resets everything back to the key signature!).',
    keywords: 'sharp flat natural accidental semitone half step measure barline',
    glyph: (
      <MiniBox>
        <span className="text-2xl tracking-wider">♯ ♭ ♮</span>
      </MiniBox>
    ),
  },
  {
    id: 'double-accidental',
    category: 'pitch',
    title: 'Double Sharp (𝄪) & Double Flat (𝄫)',
    aka: 'Whole-Step Shift (2 Semitones)',
    meaning: '× raises a note by TWO half-steps (often landing on an adjacent white key like F𝄪 = G); ♭♭ lowers TWO half-steps.',
    howToPlay: 'Move 2 keys right for 𝄪 (e.g. C𝄪 = D) or 2 keys left for 𝄫 (e.g. B𝄫 = A). Frequent in classical minor keys.',
    keywords: 'double sharp x flat bb 2 semitones whole step enharmonic',
    glyph: (
      <MiniBox>
        <span className="text-2xl tracking-wider text-[#38bdf8]">𝄪 𝄫</span>
      </MiniBox>
    ),
  },
  {
    id: 'cautionary-accidental',
    category: 'pitch',
    title: 'Courtesy Accidental  (♮)  (♯)',
    aka: 'Parenthesized Reminder',
    meaning: 'An accidental inside parentheses reminding you the note has returned to the key signature.',
    howToPlay: 'Doesn’t change anything mathematically beyond the key signature—it’s just a helpful safety reminder after an unusual previous bar.',
    keywords: 'courtesy cautionary parenthesis accidental reminder',
    glyph: (
      <MiniBox>
        <span className="font-mono text-lg text-[#d1d5db]">(♮)</span>
      </MiniBox>
    ),
  },
  {
    id: 'ottava-brackets',
    category: 'pitch',
    title: '8va / 8vb / 15ma Brackets & loco',
    aka: 'Octave Displacement Line',
    meaning: 'Dashed bracket ABOVE labeled 8va = play 1 octave higher; BELOW labeled 8vb/8va basso = 1 octave lower. 15ma = 2 octaves!',
    howToPlay: 'Keep playing shifted by an octave for every note under the dashed line until the end hook or the word "loco" (back to normal).',
    keywords: '8va 8vb 15ma ottava loco octave higher lower bracket dashed',
    glyph: (
      <MiniStaff>
        <text x="16" y="10" fontSize="9.5" fill="#e2b714" fontFamily="monospace" fontWeight="700">8va</text>
        <path d="M36,7 L74,7 L74,12" fill="none" stroke="#e2b714" strokeWidth="1.3" strokeDasharray="3,2" />
        <ellipse cx="48" cy="21" rx="4.8" ry="3.2" fill="#e2b714" />
      </MiniStaff>
    ),
  },

  // --- DYNAMICS ---
  {
    id: 'dynamics-scale',
    category: 'dynamics',
    title: 'Dynamic Levels (ppp → fff)',
    aka: 'Volume / Touch Weight',
    meaning: 'pp = very soft · p = soft (piano) · mp = medium soft · mf = medium loud · f = loud (forte) · ff = very loud.',
    howToPlay: 'Control key speed (MIDI velocity) rather than hitting stiffly: faster keystroke = louder; gentle slow sink = softer.',
    keywords: 'ppp pp p mp mf f ff fff piano forte soft loud volume velocity',
    glyph: (
      <MiniBox>
        <span className="italic font-bold text-base tracking-tight">pp mf ff</span>
      </MiniBox>
    ),
  },
  {
    id: 'sforzando-fp',
    category: 'dynamics',
    title: 'sfz · fp · subito p',
    aka: 'Sudden Dynamic Accents',
    meaning: 'sf/sfz (sforzando) = sudden sharp punch; fp = hit loud then immediately drop soft; subito p = suddenly quiet.',
    howToPlay: 'Give a crisp drop of arm weight on the attack, then instantly relax pressure into the following soft notes.',
    keywords: 'sf sfz fp rfz subito sudden punch fortepiano sforzando',
    glyph: (
      <MiniBox>
        <span className="italic font-bold text-base text-[#f87171]">sfz · fp</span>
      </MiniBox>
    ),
  },
  {
    id: 'cresc-dim',
    category: 'dynamics',
    title: 'Crescendo (<) & Diminuendo (>)',
    aka: 'Hairpins / Gradual Volume Swell',
    meaning: 'Opening wedge (< / cresc.) = gradually get louder; closing wedge (> / dim. / decresc.) = gradually get softer.',
    howToPlay: 'Shape phrases smoothly over multiple beats instead of jumping volume abruptly.',
    keywords: 'crescendo diminuendo decrescendo hairpin wedge < > louder softer',
    glyph: (
      <MiniBox>
        <svg viewBox="0 0 76 34" className="h-8 w-16">
          <path d="M6,17 L34,11 M6,17 L34,23" stroke="#4ade80" strokeWidth="2" fill="none" />
          <path d="M42,11 L70,17 M42,23 L70,17" stroke="#38bdf8" strokeWidth="2" fill="none" />
        </svg>
      </MiniBox>
    ),
  },

  // --- ARTICULATIONS & SLURS ---
  {
    id: 'tie-vs-slur',
    category: 'articulation',
    title: 'Tie vs. Slur (Crucial Difference!)',
    aka: 'Hold Once vs. Connect Smoothly',
    meaning: 'TIE joins TWO IDENTICAL pitches (play ONCE and hold combined length). SLUR arches over DIFFERENT pitches (play smoothly connected / legato).',
    howToPlay: 'Never re-strike the second note of a tie! For a slur, keep fingers overlapping cleanly and gently lift at the end of the curve.',
    keywords: 'tie slur curved line legato hold re-strike same pitch phrasing',
    glyph: (
      <MiniStaff>
        <ellipse cx="22" cy="31" rx="4.5" ry="3.1" fill="#e2b714" />
        <ellipse cx="38" cy="31" rx="4.5" ry="3.1" fill="#e2b714" />
        <path d="M22,25 Q30,17 38,25" fill="none" stroke="#4ade80" strokeWidth="1.8" />
        <ellipse cx="55" cy="35" rx="4.2" ry="2.9" fill="#38bdf8" />
        <ellipse cx="70" cy="24" rx="4.2" ry="2.9" fill="#38bdf8" />
        <path d="M55,28 Q62,15 70,19" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="2,1.5" />
      </MiniStaff>
    ),
  },
  {
    id: 'staccato-tenuto-accent',
    category: 'articulation',
    title: 'Staccato (·), Accent (>) & Tenuto (—)',
    aka: 'Note Touch & Hold Articulations',
    meaning: 'Dot above/below = staccato (crisp, ~half value). > = accent (lean/punch attack). — = tenuto (hold full value warmly). ^ = marcato (heavy punch).',
    howToPlay: 'In Monkeychord, staccato notes can be released crisp and early without hold-duration penalty, while normal/tenuto notes should be held ≥65% of their beat!',
    keywords: 'staccato staccatissimo accent tenuto marcato dot dash > ^ release duration',
    glyph: (
      <MiniStaff>
        <ellipse cx="22" cy="31" rx="4.5" ry="3.1" fill="#e2b714" />
        <circle cx="22" cy="22" r="2.2" fill="#4ade80" />
        <ellipse cx="44" cy="31" rx="4.5" ry="3.1" fill="#e2b714" />
        <path d="M39,20 L49,22 L39,24" fill="none" stroke="#f87171" strokeWidth="1.6" />
        <ellipse cx="66" cy="31" rx="4.5" ry="3.1" fill="#e2b714" />
        <line x1="60" y1="22" x2="72" y2="22" stroke="#38bdf8" strokeWidth="2.2" />
      </MiniStaff>
    ),
  },
  {
    id: 'fermata',
    category: 'articulation',
    title: 'Fermata (𝄐)',
    aka: 'Pause / Bird’s Eye Hold',
    meaning: 'Curved arc with dot over a note or rest: pause the strict beat and hold longer for musical drama.',
    howToPlay: 'Hold roughly 1.5×–2× written duration (or linger expressively in Note Mode before continuing).',
    keywords: 'fermata birds eye pause hold longer breath drama',
    glyph: (
      <MiniBox>
        <span className="text-3xl leading-none">𝄐</span>
      </MiniBox>
    ),
  },
  {
    id: 'arpeggio-roll',
    category: 'articulation',
    title: 'Arpeggio / Rolled Chord (〰)',
    aka: 'Broken Chord Ripple',
    meaning: 'Vertical wavy line beside a chord: roll the notes rapidly from bottom to top like strumming a harp.',
    howToPlay: 'Keep the pedal or lower fingers down so the notes blend together into one shimmering chord.',
    keywords: 'arpeggio wavy line roll chord harp spread',
    glyph: (
      <MiniStaff>
        <path d="M30,15 Q34,18 30,21 Q26,24 30,27 Q34,30 30,33 Q26,36 30,39" fill="none" stroke="#4ade80" strokeWidth="1.8" />
        {[18, 28, 38].map((y) => (
          <ellipse key={y} cx="46" cy={y} rx="4.5" ry="3.1" fill="#e2b714" />
        ))}
      </MiniStaff>
    ),
  },
  {
    id: 'ornaments-grace',
    category: 'articulation',
    title: 'Grace Notes, Trill (tr~~~) & Mordent',
    aka: 'Melodic Ornaments',
    meaning: 'Tiny note with a slash (acciaccatura) flicks right into the main note; tr alternates rapidly with the note one step above.',
    howToPlay: 'Keep ornaments light so the main beat stays steady. Unprinted ornament/grace notes don’t penalize your Monkeychord onset timing.',
    keywords: 'trill grace note acciaccatura appoggiatura mordent turn ornament',
    glyph: (
      <MiniStaff>
        <text x="20" y="13" fontSize="10" fontStyle="italic" fontWeight="700" fill="#e2b714">tr</text>
        <path d="M34,10 Q38,7 42,10 Q46,13 50,10 Q54,7 58,10" fill="none" stroke="#e2b714" strokeWidth="1.4" />
        <ellipse cx="64" cy="28" rx="4.5" ry="3.1" fill="#e2b714" />
      </MiniStaff>
    ),
  },
  {
    id: 'tremolo',
    category: 'articulation',
    title: 'Tremolo ( /// )',
    aka: 'Rapid Repetition / Alternation',
    meaning: 'Thick diagonal slashes across a note stem (or between two chords): alternate/re-strike rapidly.',
    howToPlay: '1 slash = eighth-note speed, 2 = 16ths, 3 = unmeasured rapid flutter/buzz (common in dramatic piano tremolos).',
    keywords: 'tremolo slash slashes buzz rapid repeat octave shimmer',
    glyph: (
      <MiniStaff>
        <ellipse cx="40" cy="36" rx="5.5" ry="3.8" fill="none" stroke="#e2b714" strokeWidth="1.8" />
        <line x1="45" y1="35" x2="45" y2="11" stroke="#e2b714" strokeWidth="1.6" />
        <line x1="39" y1="22" x2="51" y2="17" stroke="#38bdf8" strokeWidth="2.2" />
        <line x1="39" y1="27" x2="51" y2="22" stroke="#38bdf8" strokeWidth="2.2" />
      </MiniStaff>
    ),
  },

  // --- REPEATS & BARLINES ---
  {
    id: 'repeat-signs',
    category: 'navigation',
    title: 'Repeat Signs ( |:  :| ) & 1st/2nd Endings',
    aka: 'Volta Brackets',
    meaning: 'Double bar with 2 dots jumps back to opening |: dots (or bar 1). On pass 1 play [1.], skip directly to [2.] on repeat.',
    howToPlay: 'Follow repeat brackets only when reading full printed arrangements; Monkeychord’s snippet parser plays measures linearly.',
    keywords: 'repeat dots volta 1st 2nd ending double barline jump',
    glyph: (
      <MiniStaff>
        <line x1="20" y1="14" x2="20" y2="42" stroke="#e2b714" strokeWidth="3.2" />
        <line x1="25" y1="14" x2="25" y2="42" stroke="#e2b714" strokeWidth="1.2" />
        <circle cx="31" cy="24.5" r="2.1" fill="#e2b714" />
        <circle cx="31" cy="31.5" r="2.1" fill="#e2b714" />
        <line x1="65" y1="14" x2="65" y2="42" stroke="#e2b714" strokeWidth="1.2" />
        <line x1="70" y1="14" x2="70" y2="42" stroke="#e2b714" strokeWidth="3.2" />
        <circle cx="59" cy="24.5" r="2.1" fill="#e2b714" />
        <circle cx="59" cy="31.5" r="2.1" fill="#e2b714" />
      </MiniStaff>
    ),
  },
  {
    id: 'dc-ds-coda',
    category: 'navigation',
    title: 'D.C., D.S. (𝄋), Coda (⌖) & Fine',
    aka: 'Road Signs / Section Jumps',
    meaning: 'D.C. (Da Capo) = go back to bar 1. D.S. (Dal Segno) = jump back to 𝄋 sign. "Fine" = stop here on repeat. "al Coda" = jump to ⌖ ending.',
    howToPlay: 'Look ahead for these roadmap tags at the bottom right of repeats so a sudden page jump never catches you off guard.',
    keywords: 'dc ds da capo dal segno coda fine road map jump',
    glyph: (
      <MiniBox>
        <span className="text-2xl tracking-wider">𝄋 ⌖</span>
      </MiniBox>
    ),
  },
  {
    id: 'barlines-caesura',
    category: 'navigation',
    title: 'Double Bar, Breath (’) & Caesura (//)',
    aka: 'Section Breaks & Complete Stops',
    meaning: 'Thin double bar = new section/key ahead. Thick+thin bar = end of piece. ’ = quick breath lift. // ("railroad tracks") = full brief silence.',
    howToPlay: 'Pause momentarily on // before launching the next phrase cleanly together with both hands.',
    keywords: 'double barline end piece caesura railroad tracks breath pause',
    glyph: (
      <MiniBox>
        <span className="font-mono text-lg text-[#d1d5db]">||  //  ’</span>
      </MiniBox>
    ),
  },
  {
    id: 'rehearsal-measure-nums',
    category: 'navigation',
    title: 'Measure Numbers, Rehearsal Marks [A] & Simile (%)',
    aka: 'Score Coordinates & Bar Repeats',
    meaning: 'Tiny numbers above bars = measure counts. Boxed letters [A], [B] = section landmarks. % (slash with 2 dots) = repeat previous measure.',
    howToPlay: 'Use measure numbers to sync with others; when you see "%", repeat the exact pattern from the bar right before it.',
    keywords: 'measure number rehearsal mark box A B simile % repeat previous bar',
    glyph: (
      <MiniBox>
        <div className="flex items-center gap-2 font-mono text-sm">
          <span className="border border-[#e2b714] px-1.5 py-0.5 text-[#e2e4e9]">A</span>
          <span className="text-[#9ba1b0]">12</span>
          <span className="text-[#38bdf8]">𝄎</span>
        </div>
      </MiniBox>
    ),
  },

  // --- PIANO PEDALS & HANDS ---
  {
    id: 'damper-pedal',
    category: 'piano',
    title: 'Sustain Pedal (Ped. ... *)',
    aka: 'Damper Pedal / CC64 Bracket',
    meaning: '"Ped." (or down-notch in a bottom bracket) = press right pedal so notes ring. "*" (or up-notch) = lift cleanly to clear harmony.',
    howToPlay: 'Plug in your sustain pedal! Monkeychord detects MIDI CC64 so holding notes with your sustain pedal counts toward hold-duration mastery.',
    keywords: 'ped sustain damper pedal asterisk star cc64 bracket',
    glyph: (
      <MiniBox>
        <div className="flex flex-col items-center leading-tight">
          <span className="font-serif italic text-lg">Ped.  ✱</span>
          <svg viewBox="0 0 66 12" className="mt-1 h-3 w-16">
            <path d="M4,2 L4,10 L32,10 L35,3 L38,10 L62,10 L62,2" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
          </svg>
        </div>
      </MiniBox>
    ),
  },
  {
    id: 'soft-pedal',
    category: 'piano',
    title: 'una corda · tre corde',
    aka: 'Left Soft Pedal',
    meaning: '"una corda" = press the left soft pedal (warmer, veiled timbre); "tre corde" = release the left pedal back to full tone.',
    howToPlay: 'Optional on digital keyboards—focus primarily on touching keys lightly for quiet dynamics.',
    keywords: 'una corda tre corde soft pedal left pedal subtle color',
    glyph: (
      <MiniBox>
        <span className="italic text-xs text-[#9ba1b0]">una corda</span>
      </MiniBox>
    ),
  },
  {
    id: 'fingering-hands',
    category: 'piano',
    title: 'Fingering (1–5), m.d. / m.s. & Cross-Staff',
    aka: 'Thumb=1 to Pinky=5 · R.H. / L.H.',
    meaning: '1=thumb, 2=index, 3=middle, 4=ring, 5=pinky. m.d./R.H. = right hand; m.s./L.H. = left hand. Cross-staff beams move 1 hand between treble & bass.',
    howToPlay: 'Printed fingerings are ergonomic hints for smooth stretches and thumb crossings—not pitches!',
    keywords: 'fingering 1 2 3 4 5 thumb pinky md ms rh lh mano destra sinistra cross staff',
    glyph: (
      <MiniBox>
        <span className="font-mono text-sm text-[#4ade80]">1 2 3 · R.H.</span>
      </MiniBox>
    ),
  },

  // --- TEMPO & ITALIAN EXPRESSION WORDS ---
  {
    id: 'rit-accel',
    category: 'words',
    title: 'rit., rall., accel. & a tempo',
    aka: 'Elastic Speed Markings',
    meaning: 'rit./ritard. & rall. = gradually slow down; accel. = speed up; "a tempo" = snap straight back to the main beat speed.',
    howToPlay: 'Remember: Monkeychord’s metronome stays steady unless specified, so Flow Mode grades against the fixed grid.',
    keywords: 'ritardando rit rallentando rall accelerando accel a tempo rubato',
    glyph: (
      <MiniBox>
        <span className="italic text-xs text-[#e2b714]">rit. → a tempo</span>
      </MiniBox>
    ),
  },
  {
    id: 'character-words',
    category: 'words',
    title: 'espressivo, dolce, legato, leggiero, marcato',
    aka: 'Touch & Expression Character',
    meaning: 'espressivo = with feeling; dolce = sweet/gentle; legato = smooth connected; leggiero = light airy touch; marcato = bold/emphasized.',
    howToPlay: 'Use tenuto/overlapping finger transfer for legato and lighter fingertip lift for leggiero passages.',
    keywords: 'espressivo dolce legato leggiero marcato cantabile maestoso con brio simile sempre',
    glyph: (
      <MiniBox>
        <span className="italic text-xs text-[#38bdf8]">espress. · dolce</span>
      </MiniBox>
    ),
  },
  {
    id: 'chord-symbols-intervals',
    category: 'words',
    title: 'Chord Symbols (Cmaj7, G/B), Intervals & Inversions',
    aka: 'Pop / Jazz Harmony Labels',
    meaning: 'Cmaj7 = C major 7th chord; Dm = D minor; G7 = dominant 7th. A slash chord like G/B means play a G chord with B as your lowest bass note.',
    howToPlay: 'Left hand plays the bass/slash note; right hand fills the chord tones above it in any comfortable inversion.',
    keywords: 'chord symbol slash bass cmaj7 dm g/b interval triad 7th inversion arpeggio',
    glyph: (
      <MiniBox>
        <span className="font-mono text-sm font-bold text-[#4ade80]">Cmaj7 · G/B</span>
      </MiniBox>
    ),
  },
];

export const FactSheetContent: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FactCategory>('all');

  const normalizedQuery = query.trim().toLowerCase();

  const filteredEntries = useMemo(() => {
    return FACT_ENTRIES.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!normalizedQuery) return true;
      const haystack = `${entry.title} ${entry.aka ?? ''} ${entry.meaning} ${entry.howToPlay} ${entry.keywords}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [category, normalizedQuery]);

  const showRefTables =
    !normalizedQuery &&
    (category === 'all' || category === 'staff' || category === 'words');

  return (
    <div className="space-y-4 text-xs text-[#c5c8d2] leading-relaxed">
      {/* Search + Category Filter Toolbar */}
      <div className="space-y-2.5 rounded-xl border border-[#2c313d] bg-[#16181f] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7b8090]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Look up anything on sheet music (e.g. fermata, tie, 8va, sfz, triplet, ped, 3/4, dolce)…"
            className="w-full rounded-lg border border-[#2f3441] bg-[#111318] py-2 pl-8 pr-8 text-xs text-[#e2e4e9] placeholder-[#6b7280] focus:border-[#e2b714] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear fact sheet search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7b8090] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                category === cat.id
                  ? 'bg-[#e2b714] text-[#181a20] font-bold'
                  : 'bg-[#1d2029] text-[#9ba1b0] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Annotated Grand Staff Anatomy Diagram (shown on All or Staff & Clefs when unfiltered) */}
      {(category === 'all' || category === 'staff') && !normalizedQuery && (
        <div className="rounded-xl border border-[#2c313d] bg-[#16181f] p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#e2b714]">
              Grand Staff Landmarks &amp; Score Anatomy
            </h3>
            <span className="font-mono text-[10px] text-[#7b8090]">
              Treble lines E-G-B-D-F · Spaces F-A-C-E | Bass lines G-B-D-F-A · Spaces A-C-E-G
            </span>
          </div>
          <svg
            viewBox="0 0 640 176"
            aria-label="Treble and Bass clef landmark diagram"
            className="w-full rounded-lg border border-[#262a36] bg-[#12141a]"
          >
            {/* Treble 5 lines */}
            {[28, 38, 48, 58, 68].map((y, i) => (
              <line key={`t-${i}`} x1="54" y1={y} x2="610" y2={y} stroke="#4b5563" strokeWidth="1" />
            ))}
            {/* Bass 5 lines */}
            {[102, 112, 122, 132, 142].map((y, i) => (
              <line key={`b-${i}`} x1="54" y1={y} x2="610" y2={y} stroke="#4b5563" strokeWidth="1" />
            ))}
            {/* Brace + Left Barline */}
            <text x="27" y="103" fontSize="92" fill="#9ca3af" fontWeight="200">{`{`}</text>
            <line x1="54" y1="28" x2="54" y2="142" stroke="#9ca3af" strokeWidth="2" />
            <text x="61" y="60" fontSize="34" fill="#e2b714" fontFamily="serif">𝄞</text>
            <text x="61" y="134" fontSize="28" fill="#38bdf8" fontFamily="serif">𝄢</text>

            {/* Sample Key & Time Signatures */}
            <text x="96" y="42" fontSize="14" fill="#e2b714">♯</text>
            <text x="96" y="116" fontSize="14" fill="#38bdf8">♯</text>
            <text x="114" y="45" fontSize="16" fill="#d1d5db" fontFamily="serif" fontWeight="700">4</text>
            <text x="114" y="61" fontSize="16" fill="#d1d5db" fontFamily="serif" fontWeight="700">4</text>
            <text x="114" y="119" fontSize="16" fill="#d1d5db" fontFamily="serif" fontWeight="700">4</text>
            <text x="114" y="135" fontSize="16" fill="#d1d5db" fontFamily="serif" fontWeight="700">4</text>

            <text x="142" y="42" fontSize="9.5" fill="#e2b714" fontFamily="monospace" fontWeight="700">Treble (Right Hand)</text>
            <text x="142" y="55" fontSize="8.8" fill="#9ba1b0" fontFamily="monospace">Lines: E4 · G4 · B4 · D5 · F5</text>
            <text x="142" y="65.5" fontSize="8.8" fill="#9ba1b0" fontFamily="monospace">Spaces: F4 · A4 · C5 · E5</text>

            <text x="142" y="115" fontSize="9.5" fill="#38bdf8" fontFamily="monospace" fontWeight="700">Bass (Left Hand)</text>
            <text x="142" y="128" fontSize="8.8" fill="#9ba1b0" fontFamily="monospace">Lines: G2 · B2 · D3 · F3 · A3</text>
            <text x="142" y="138.5" fontSize="8.8" fill="#9ba1b0" fontFamily="monospace">Spaces: A2 · C3 · E3 · G3</text>

            {/* Landmark Pitches: F3 (bass line 4), C4 (middle C), G4 (treble line 2), C5 (treble space 3) */}
            <ellipse cx="388" cy="112" rx="5.5" ry="3.8" fill="#38bdf8" />
            <text x="398" y="115" fontSize="9" fill="#38bdf8" fontFamily="monospace">F3</text>

            <line x1="436" y1="85" x2="460" y2="85" stroke="#4ade80" strokeWidth="1.5" />
            <ellipse cx="448" cy="85" rx="6" ry="4" fill="#4ade80" transform="rotate(-15 448 85)" />
            <text x="464" y="88" fontSize="9.5" fill="#4ade80" fontFamily="monospace" fontWeight="700">Middle C (C4)</text>

            <ellipse cx="520" cy="58" rx="5.5" ry="3.8" fill="#e2b714" />
            <text x="530" y="61" fontSize="9" fill="#e2b714" fontFamily="monospace">G4</text>

            {/* High A5 ledger + Barline */}
            <line x1="564" y1="18" x2="584" y2="18" stroke="#e2b714" strokeWidth="1.3" />
            <ellipse cx="574" cy="18" rx="5" ry="3.4" fill="#e2b714" />
            <text x="587" y="21" fontSize="8.5" fill="#e2b714" fontFamily="monospace">A5</text>

            {/* Measure barline + Double Barline */}
            <line x1="422" y1="28" x2="422" y2="142" stroke="#6b7280" strokeWidth="1.3" />
            <line x1="604" y1="28" x2="604" y2="142" stroke="#9ca3af" strokeWidth="1.2" />
            <line x1="609" y1="28" x2="609" y2="142" stroke="#9ca3af" strokeWidth="3.2" />
            <text x="422" y="160" fontSize="8.5" fill="#7b8090" textAnchor="middle" fontFamily="monospace">Barline</text>
            <text x="604" y="160" fontSize="8.5" fill="#7b8090" textAnchor="middle" fontFamily="monospace">End Bar</text>
            <text x="103" y="160" fontSize="8.5" fill="#7b8090" textAnchor="middle" fontFamily="monospace">Key · Time</text>
          </svg>
        </div>
      )}

      {/* Symbol Cards Grid */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-xl border border-[#2c313d] bg-[#16181f] px-4 py-8 text-center text-[#7b8090]">
          No sheet-music symbols matched &ldquo;{query}&rdquo;. Try searching another term (e.g. sharp, rest, pedal, fermata).
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {filteredEntries.map((entry) => (
            <div
              key={entry.id}
              className="flex gap-3 rounded-xl border border-[#2c313d] bg-[#171920] p-3"
            >
              {entry.glyph}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-1">
                  <h4 className="font-semibold text-[#e2b714]">{entry.title}</h4>
                  {entry.aka && (
                    <span className="font-mono text-[10px] text-[#7b8090]">
                      {entry.aka}
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] text-[#d1d5db]">{entry.meaning}</p>
                <p className="text-[11px] text-[#9ba1b0]">{entry.howToPlay}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reference Tables: Key Signatures & Italian Tempo Words */}
      {showRefTables && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {(category === 'all' || category === 'staff') && (
            <div className="rounded-xl border border-[#2c313d] bg-[#16181f] p-3.5">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#e2b714]">
                Key Signatures Cheat Sheet
              </h3>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10.5px]">
                {KEY_SIGNATURES.map((k) => (
                  <div
                    key={k.sig}
                    className="flex items-center justify-between border-b border-[#232734] py-0.5"
                  >
                    <span className="text-[#e2b714] w-7">{k.sig}</span>
                    <span className="text-[#e2e4e9] flex-1">
                      {k.major} / {k.minor}
                    </span>
                    <span className="text-[#7b8090] text-[9.5px]">{k.notes}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(category === 'all' || category === 'words') && (
            <div className="rounded-xl border border-[#2c313d] bg-[#16181f] p-3.5">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#e2b714]">
                Tempo Words at Top-Left of Score
              </h3>
              <div className="space-y-1.5 text-[11px]">
                {TEMPO_WORDS.map((t) => (
                  <div
                    key={t.word}
                    className="flex items-center justify-between gap-2 border-b border-[#232734] pb-1"
                  >
                    <span className="font-semibold italic text-[#e2e4e9] w-36 shrink-0">
                      {t.word}
                    </span>
                    <span className="font-mono text-[#4ade80] w-16 shrink-0">
                      {t.bpm}
                    </span>
                    <span className="text-[#9ba1b0] flex-1 text-right">
                      {t.feel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
