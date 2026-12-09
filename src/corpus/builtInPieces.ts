import { keyNameFromFifths } from '../core/musicxmlParser';
import { CorpusPiece } from '../core/types';
import { enrichCorpusPiece } from './corpusFolders';
import {
  DOWNLOADED_NEW_PIECES,
  FULL_SCORE_OVERRIDES,
} from './downloadedManifest';
import { EXPANDED_TEMPLATES } from './builtInPiecesExpanded';
import { EXTRA_TEMPLATES } from './builtInPiecesExtra';
import { POP_AND_GAME_TEMPLATES } from './builtInPiecesPopAndGames';
import { buildGrandStaffMusicXml, MeasureSpec, NoteSpec, PieceTemplate } from './xmlBuilder';

const n = (
  pitches: string | string[],
  dur: number,
  type: NoteSpec['type'],
  opts?: Partial<NoteSpec>
): NoteSpec => ({
  pitches: typeof pitches === 'string' ? (pitches ? [pitches] : []) : pitches,
  dur,
  type,
  ...opts,
});

const rest = (dur: number, type: NoteSpec['type'], dot = false): NoteSpec => ({
  pitches: [],
  dur,
  type,
  dot,
});

function seqEighths(pitches: string[], dur = 1, type: NoteSpec['type'] = 'eighth'): NoteSpec[] {
  return pitches.map((p) => n(p, dur, type));
}

// 1. Petzold / Bach - Minuet in G Major (BWV Anh. 114, bars 1-16), 3/4, divisions=2 (quarter=2, eighth=1, half=4, half.=6)
const minuetInG: PieceTemplate = {
  id: 'petzold-minuet-g',
  title: 'Minuet in G Major (BWV Anh. 114)',
  composer: 'Christian Petzold / J.S. Bach',
  difficultyLabel: 'Beginner',
  fifths: 1,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: [n('D5', 2, 'quarter'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 1, 'eighth'), n('C5', 1, 'eighth')], lh: [n(['G3', 'B3'], 4, 'half'), n('A3', 2, 'quarter')] },
    { rh: [n('D5', 2, 'quarter'), n('G4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n('B3', 6, 'half', { dot: true })] },
    { rh: [n('E5', 2, 'quarter'), n('C5', 1, 'eighth'), n('D5', 1, 'eighth'), n('E5', 1, 'eighth'), n('F#5', 1, 'eighth')], lh: [n('C4', 6, 'half', { dot: true })] },
    { rh: [n('G5', 2, 'quarter'), n('G4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n('B3', 6, 'half', { dot: true })] },
    { rh: [n('C5', 2, 'quarter'), n('D5', 1, 'eighth'), n('C5', 1, 'eighth'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('A3', 6, 'half', { dot: true })] },
    { rh: [n('B4', 2, 'quarter'), n('C5', 1, 'eighth'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth'), n('G4', 1, 'eighth')], lh: [n('G3', 6, 'half', { dot: true })] },
    { rh: [n('F#4', 2, 'quarter'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 1, 'eighth'), n('G4', 1, 'eighth')], lh: [n('D4', 2, 'quarter'), n('B3', 2, 'quarter'), n('G3', 2, 'quarter')] },
    { rh: [n('A4', 6, 'half', { dot: true })], lh: [n('D4', 2, 'quarter'), n('D3', 4, 'half')] },
    { rh: [n('D5', 2, 'quarter'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 1, 'eighth'), n('C5', 1, 'eighth')], lh: [n(['G3', 'B3'], 4, 'half'), n('A3', 2, 'quarter')] },
    { rh: [n('D5', 2, 'quarter'), n('G4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n('B3', 6, 'half', { dot: true })] },
    { rh: [n('E5', 2, 'quarter'), n('C5', 1, 'eighth'), n('D5', 1, 'eighth'), n('E5', 1, 'eighth'), n('F#5', 1, 'eighth')], lh: [n('C4', 6, 'half', { dot: true })] },
    { rh: [n('G5', 2, 'quarter'), n('G4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n('B3', 6, 'half', { dot: true })] },
    { rh: [n('C5', 2, 'quarter'), n('D5', 1, 'eighth'), n('C5', 1, 'eighth'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('A3', 6, 'half', { dot: true })] },
    { rh: [n('B4', 2, 'quarter'), n('C5', 1, 'eighth'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth'), n('G4', 1, 'eighth')], lh: [n('G3', 4, 'half'), n('B3', 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth'), n('G4', 1, 'eighth'), n('F#4', 1, 'eighth')], lh: [n('C4', 2, 'quarter'), n('D4', 2, 'quarter'), n('D3', 2, 'quarter')] },
    { rh: [n('G4', 6, 'half', { dot: true })], lh: [n('G3', 4, 'half'), n('G2', 2, 'quarter')] },
  ],
};

// 2. J.S. Bach - Prelude in C Major (BWV 846, bars 1-12), 4/4, divisions=4 (16th=1, 8th=2, quarter=4, half=8)
function bwv846Bar(lh1: string, lh2: string, rhPattern: [string, string, string]): MeasureSpec {
  const [a, b, c] = rhPattern;
  return {
    rh: [
      rest(2, 'eighth'),
      n(a, 1, '16th'), n(b, 1, '16th'), n(c, 1, '16th'), n(b, 1, '16th'), n(c, 1, '16th'), n(a, 1, '16th'),
      rest(2, 'eighth'),
      n(a, 1, '16th'), n(b, 1, '16th'), n(c, 1, '16th'), n(b, 1, '16th'), n(c, 1, '16th'), n(a, 1, '16th'),
    ],
    lh: [
      n(lh1, 2, 'eighth'), n(lh2, 6, 'quarter', { dot: true }),
      n(lh1, 2, 'eighth'), n(lh2, 6, 'quarter', { dot: true }),
    ],
  };
}

const preludeInC: PieceTemplate = {
  id: 'bach-prelude-c',
  title: 'Prelude in C Major (BWV 846)',
  composer: 'J.S. Bach',
  difficultyLabel: 'Beginner / Broken Chords',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 76,
  measures: [
    bwv846Bar('C4', 'E4', ['G4', 'C5', 'E5']),
    bwv846Bar('C4', 'D4', ['A4', 'D5', 'F5']),
    bwv846Bar('B3', 'D4', ['G4', 'D5', 'F5']),
    bwv846Bar('C4', 'E4', ['G4', 'C5', 'E5']),
    bwv846Bar('C4', 'E4', ['A4', 'E5', 'A5']),
    bwv846Bar('C4', 'D4', ['F#4', 'A4', 'D5']),
    bwv846Bar('B3', 'D4', ['G4', 'D5', 'G5']),
    bwv846Bar('B3', 'C4', ['E4', 'G4', 'C5']),
    bwv846Bar('A3', 'C4', ['E4', 'G4', 'C5']),
    bwv846Bar('D3', 'A3', ['D4', 'F#4', 'C5']),
    bwv846Bar('G3', 'B3', ['D4', 'G4', 'B4']),
    bwv846Bar('G3', 'Bb3', ['E4', 'G4', 'C#5']),
  ],
};

// 3. W.A. Mozart - Piano Sonata K. 545 mvt. 1 (bars 1-12), 4/4, divisions=4
function alberti(p1: string, p2: string, p3: string): NoteSpec[] {
  return [
    n(p1, 2, 'eighth'), n(p3, 2, 'eighth'), n(p2, 2, 'eighth'), n(p3, 2, 'eighth'),
    n(p1, 2, 'eighth'), n(p3, 2, 'eighth'), n(p2, 2, 'eighth'), n(p3, 2, 'eighth'),
  ];
}

const mozartK545: PieceTemplate = {
  id: 'mozart-k545',
  title: 'Sonata in C Major (K. 545, Opening)',
  composer: 'W.A. Mozart',
  difficultyLabel: 'Intermediate',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 116,
  measures: [
    { rh: [n('C5', 8, 'half'), n('E5', 4, 'quarter'), n('G5', 4, 'quarter')], lh: alberti('C4', 'E4', 'G4') },
    { rh: [n('B4', 6, 'quarter', { dot: true }), n('C5', 1, '16th'), n('D5', 1, '16th'), n('C5', 4, 'quarter'), rest(4, 'quarter')], lh: alberti('D4', 'F4', 'G4') },
    { rh: [n('A5', 8, 'half'), n('G5', 4, 'quarter'), n('C6', 4, 'quarter')], lh: alberti('C4', 'E4', 'G4') },
    { rh: [n('G5', 4, 'quarter'), n('F5', 2, 'eighth'), n('E5', 2, 'eighth'), n('E5', 4, 'quarter'), rest(4, 'quarter')], lh: alberti('C4', 'F4', 'A4') },
    { rh: [n('A4', 2, 'eighth'), n('B4', 1, '16th'), n('C5', 1, '16th'), n('D5', 1, '16th'), n('E5', 1, '16th'), n('F5', 1, '16th'), n('G5', 1, '16th'), n('A5', 2, 'eighth'), n('G5', 2, 'eighth'), n('F5', 2, 'eighth'), n('E5', 2, 'eighth')], lh: [n(['F3', 'A3'], 8, 'half'), n(['C4', 'E4'], 8, 'half')] },
    { rh: [n('D5', 2, 'eighth'), n('E5', 1, '16th'), n('F5', 1, '16th'), n('G5', 1, '16th'), n('A5', 1, '16th'), n('B5', 1, '16th'), n('C6', 1, '16th'), n('D6', 2, 'eighth'), n('C6', 2, 'eighth'), n('B5', 2, 'eighth'), n('A5', 2, 'eighth')], lh: [n(['G3', 'B3'], 8, 'half'), n(['C4', 'E4'], 8, 'half')] },
    { rh: [n('G5', 2, 'eighth'), n('A5', 1, '16th'), n('G5', 1, '16th'), n('F5', 2, 'eighth'), n('E5', 2, 'eighth'), n('D5', 4, 'quarter'), rest(4, 'quarter')], lh: alberti('B3', 'D4', 'G4') },
    { rh: [n('C5', 8, 'half'), rest(8, 'half')], lh: [n(['C3', 'E3', 'G3'], 8, 'half'), rest(8, 'half')] },
  ],
};

// 4. Erik Satie - Gymnopédie No. 1 (bars 1-16), D Major (2 sharps), 3/4, divisions=2
const saticGymnopedie: PieceTemplate = {
  id: 'satie-gymnopedie-1',
  title: 'Gymnopédie No. 1 (Opening)',
  composer: 'Erik Satie',
  difficultyLabel: 'Beginner / Leaps & Chords',
  fifths: 2,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 76,
  measures: [
    { rh: [rest(6, 'half', true)], lh: [n('G2', 2, 'quarter'), n(['B3', 'D4', 'F#4'], 4, 'half')] },
    { rh: [rest(6, 'half', true)], lh: [n('D2', 2, 'quarter'), n(['A3', 'C#4', 'F#4'], 4, 'half')] },
    { rh: [rest(6, 'half', true)], lh: [n('G2', 2, 'quarter'), n(['B3', 'D4', 'F#4'], 4, 'half')] },
    { rh: [rest(6, 'half', true)], lh: [n('D2', 2, 'quarter'), n(['A3', 'C#4', 'F#4'], 4, 'half')] },
    { rh: [rest(2, 'quarter'), n('F#5', 2, 'quarter'), n('A5', 2, 'quarter')], lh: [n('G2', 2, 'quarter'), n(['B3', 'D4', 'F#4'], 4, 'half')] },
    { rh: [n('G5', 2, 'quarter'), n('F#5', 2, 'quarter'), n('C#5', 2, 'quarter')], lh: [n('D2', 2, 'quarter'), n(['A3', 'C#4', 'F#4'], 4, 'half')] },
    { rh: [n('B4', 2, 'quarter'), n('C#5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('G2', 2, 'quarter'), n(['B3', 'D4', 'F#4'], 4, 'half')] },
    { rh: [n('A4', 6, 'half', { dot: true })], lh: [n('D2', 2, 'quarter'), n(['A3', 'C#4', 'F#4'], 4, 'half')] },
    { rh: [n('F#4', 6, 'half', { dot: true, tieStart: true })], lh: [n('G2', 2, 'quarter'), n(['B3', 'D4', 'F#4'], 4, 'half')] },
    { rh: [n('F#4', 6, 'half', { dot: true, tieStop: true, tieStart: true })], lh: [n('D2', 2, 'quarter'), n(['A3', 'C#4', 'F#4'], 4, 'half')] },
    { rh: [n('F#4', 6, 'half', { dot: true, tieStop: true, tieStart: true })], lh: [n('G2', 2, 'quarter'), n(['B3', 'D4', 'F#4'], 4, 'half')] },
    { rh: [n('F#4', 6, 'half', { dot: true, tieStop: true })], lh: [n('D2', 2, 'quarter'), n(['A3', 'C#4', 'F#4'], 4, 'half')] },
    { rh: [rest(2, 'quarter'), n('F#5', 2, 'quarter'), n('A5', 2, 'quarter')], lh: [n('G2', 2, 'quarter'), n(['B3', 'D4', 'F#4'], 4, 'half')] },
    { rh: [n('G5', 2, 'quarter'), n('F#5', 2, 'quarter'), n('C#5', 2, 'quarter')], lh: [n('D2', 2, 'quarter'), n(['A3', 'C#4', 'F#4'], 4, 'half')] },
    { rh: [n('B4', 2, 'quarter'), n('C#5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('G2', 2, 'quarter'), n(['B3', 'D4', 'F#4'], 4, 'half')] },
    { rh: [n('A4', 6, 'half', { dot: true })], lh: [n('D2', 2, 'quarter'), n(['A3', 'C#4', 'F#4'], 4, 'half')] },
  ],
};

// 5. Beethoven - Für Elise (bars 1-12), A minor, 3/8, divisions=4 (16th=1, 8th=2, quarter=4, dotted quarter=6)
const furElise: PieceTemplate = {
  id: 'beethoven-fur-elise',
  title: 'Für Elise (WoO 59, Opening)',
  composer: 'Ludwig van Beethoven',
  difficultyLabel: 'Beginner / Accidentals',
  fifths: 0,
  mode: 'minor',
  beats: 3,
  beatType: 8,
  divisions: 4,
  nativeBpm: 72,
  measures: [
    { rh: [rest(2, 'eighth'), n('E5', 1, '16th'), n('D#5', 1, '16th'), n('E5', 1, '16th'), n('D#5', 1, '16th')], lh: [rest(6, 'quarter', true)] },
    { rh: [n('E5', 1, '16th'), n('B4', 1, '16th'), n('D5', 1, '16th'), n('C5', 1, '16th'), n('A4', 2, 'eighth')], lh: [rest(6, 'quarter', true)] },
    { rh: [rest(2, 'eighth'), n('C4', 1, '16th'), n('E4', 1, '16th'), n('A4', 1, '16th'), n('B4', 1, '16th')], lh: [n('A2', 1, '16th'), n('E3', 1, '16th'), n('A3', 1, '16th'), rest(3, 'eighth', true)] },
    { rh: [rest(2, 'eighth'), n('E4', 1, '16th'), n('G#4', 1, '16th'), n('B4', 1, '16th'), n('C5', 1, '16th')], lh: [n('E2', 1, '16th'), n('E3', 1, '16th'), n('G#3', 1, '16th'), rest(3, 'eighth', true)] },
    { rh: [rest(2, 'eighth'), n('E5', 1, '16th'), n('D#5', 1, '16th'), n('E5', 1, '16th'), n('D#5', 1, '16th')], lh: [n('A2', 1, '16th'), n('E3', 1, '16th'), n('A3', 1, '16th'), rest(3, 'eighth', true)] },
    { rh: [n('E5', 1, '16th'), n('B4', 1, '16th'), n('D5', 1, '16th'), n('C5', 1, '16th'), n('A4', 2, 'eighth')], lh: [rest(6, 'quarter', true)] },
    { rh: [rest(2, 'eighth'), n('C4', 1, '16th'), n('E4', 1, '16th'), n('A4', 1, '16th'), n('B4', 1, '16th')], lh: [n('A2', 1, '16th'), n('E3', 1, '16th'), n('A3', 1, '16th'), rest(3, 'eighth', true)] },
    { rh: [rest(2, 'eighth'), n('E4', 1, '16th'), n('C5', 1, '16th'), n('B4', 1, '16th'), n('A4', 1, '16th')], lh: [n('E2', 1, '16th'), n('E3', 1, '16th'), n('G#3', 1, '16th'), rest(3, 'eighth', true)] },
    { rh: [n('A4', 4, 'quarter'), n('B4', 1, '16th'), n('C5', 1, '16th')], lh: [n('A2', 1, '16th'), n('E3', 1, '16th'), n('A3', 1, '16th'), rest(3, 'eighth', true)] },
    { rh: [n('D5', 3, 'eighth', { dot: true }), n('G4', 1, '16th'), n('F5', 1, '16th'), n('E5', 1, '16th')], lh: [n('C3', 1, '16th'), n('G3', 1, '16th'), n('C4', 1, '16th'), rest(3, 'eighth', true)] },
    { rh: [n('D5', 3, 'eighth', { dot: true }), n('F4', 1, '16th'), n('E5', 1, '16th'), n('D5', 1, '16th')], lh: [n('G2', 1, '16th'), n('G3', 1, '16th'), n('B3', 1, '16th'), rest(3, 'eighth', true)] },
    { rh: [n('C5', 3, 'eighth', { dot: true }), n('E4', 1, '16th'), n('D5', 1, '16th'), n('C5', 1, '16th')], lh: [n('A2', 1, '16th'), n('E3', 1, '16th'), n('A3', 1, '16th'), rest(3, 'eighth', true)] },
  ],
};

// 6. Robert Schumann - Melodie (Op. 68 No. 1, bars 1-12), C Major, 4/4, divisions=2
const schumannMelodie: PieceTemplate = {
  id: 'schumann-melodie',
  title: 'Melodie (Op. 68 No. 1)',
  composer: 'Robert Schumann',
  difficultyLabel: 'Beginner / Two-Hand Flow',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 96,
  measures: [
    { rh: [n('E5', 2, 'quarter'), n('D5', 2, 'quarter'), n('C5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: seqEighths(['C3', 'G3', 'E4', 'G3', 'C3', 'G3', 'E4', 'G3']) },
    { rh: [n('A4', 2, 'quarter'), n('G4', 2, 'quarter'), n('F4', 2, 'quarter'), n('E4', 2, 'quarter')], lh: seqEighths(['F3', 'A3', 'C4', 'A3', 'C3', 'G3', 'C4', 'G3']) },
    { rh: [n('D4', 2, 'quarter'), n('G4', 2, 'quarter'), n('F4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: seqEighths(['G3', 'B3', 'D4', 'B3', 'G3', 'B3', 'D4', 'B3']) },
    { rh: [n('G4', 4, 'half'), n('E4', 4, 'half')], lh: seqEighths(['C3', 'G3', 'E4', 'G3', 'C3', 'G3', 'E4', 'G3']) },
    { rh: [n('E5', 2, 'quarter'), n('D5', 2, 'quarter'), n('C5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: seqEighths(['C3', 'G3', 'E4', 'G3', 'C3', 'G3', 'E4', 'G3']) },
    { rh: [n('A4', 2, 'quarter'), n('G4', 2, 'quarter'), n('F#4', 2, 'quarter'), n('D5', 2, 'quarter')], lh: seqEighths(['D3', 'A3', 'C4', 'A3', 'D3', 'A3', 'C4', 'A3']) },
    { rh: [n('B4', 2, 'quarter'), n('A4', 2, 'quarter'), n('G4', 2, 'quarter'), n('F#4', 2, 'quarter')], lh: seqEighths(['G3', 'B3', 'D4', 'B3', 'D3', 'A3', 'C4', 'A3']) },
    { rh: [n('G4', 6, 'half', { dot: true }), rest(2, 'quarter')], lh: [n(['G2', 'G3'], 4, 'half'), n('B2', 2, 'quarter'), n('D3', 2, 'quarter')] },
  ],
};

// 7. Chopin - Prelude in E Minor (Op. 28 No. 4, bars 1-8), E Minor (1 sharp), 4/4, divisions=2
function pulseChord(pitches: string[]): NoteSpec[] {
  return Array.from({ length: 8 }, () => n(pitches, 1, 'eighth'));
}

const chopinEmPrelude: PieceTemplate = {
  id: 'chopin-em-prelude',
  title: 'Prelude in E Minor (Op. 28 No. 4, Opening)',
  composer: 'Frédéric Chopin',
  difficultyLabel: 'Intermediate / Block Chords',
  fifths: 1,
  mode: 'minor',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 62,
  measures: [
    { rh: [n('B4', 6, 'half', { dot: true }), n('C5', 2, 'quarter')], lh: pulseChord(['G3', 'B3', 'E4']) },
    { rh: [n('B4', 8, 'whole')], lh: [n(['F#3', 'A3', 'E4'], 1, 'eighth'), n(['F#3', 'A3', 'E4'], 1, 'eighth'), n(['F#3', 'A3', 'E4'], 1, 'eighth'), n(['F#3', 'A3', 'E4'], 1, 'eighth'), n(['F#3', 'A3', 'D#4'], 1, 'eighth'), n(['F#3', 'A3', 'D#4'], 1, 'eighth'), n(['F#3', 'A3', 'D#4'], 1, 'eighth'), n(['F#3', 'A3', 'D#4'], 1, 'eighth')] },
    { rh: [n('B4', 6, 'half', { dot: true }), n('C5', 2, 'quarter')], lh: pulseChord(['F3', 'A3', 'D4']) },
    { rh: [n('B4', 8, 'whole')], lh: pulseChord(['E3', 'G#3', 'D4']) },
    { rh: [n('B4', 6, 'half', { dot: true }), n('C5', 2, 'quarter')], lh: pulseChord(['E3', 'G3', 'C4']) },
    { rh: [n('B4', 6, 'half', { dot: true }), n('A4', 2, 'quarter')], lh: pulseChord(['D#3', 'F#3', 'C4']) },
    { rh: [n('A4', 8, 'whole')], lh: pulseChord(['D3', 'F#3', 'C4']) },
    { rh: [n('A4', 6, 'half', { dot: true }), n('G4', 2, 'quarter')], lh: pulseChord(['D3', 'F3', 'B3']) },
  ],
};

// 8. J.S. Bach - Musette in D Major (BWV Anh. 126, bars 1-12), D Major (2 sharps), 2/4, divisions=4
const bachMusette: PieceTemplate = {
  id: 'bach-musette-d',
  title: 'Musette in D Major (BWV Anh. 126)',
  composer: 'J.S. Bach',
  difficultyLabel: 'Beginner / D Major',
  fifths: 2,
  mode: 'major',
  beats: 2,
  beatType: 4,
  divisions: 4,
  nativeBpm: 98,
  measures: [
    { rh: [n('A4', 2, 'eighth'), n('D5', 2, 'eighth'), n('A4', 2, 'eighth'), n('F#4', 2, 'eighth')], lh: [n('D4', 2, 'eighth'), n('D3', 2, 'eighth'), n('D4', 2, 'eighth'), n('D3', 2, 'eighth')] },
    { rh: [n('E4', 2, 'eighth'), n('G4', 2, 'eighth'), n('F#4', 2, 'eighth'), n('D4', 2, 'eighth')], lh: [n('D4', 2, 'eighth'), n('D3', 2, 'eighth'), n('D4', 2, 'eighth'), n('D3', 2, 'eighth')] },
    { rh: [n('A4', 2, 'eighth'), n('D5', 2, 'eighth'), n('F#5', 2, 'eighth'), n('D5', 2, 'eighth')], lh: [n('D4', 2, 'eighth'), n('D3', 2, 'eighth'), n('D4', 2, 'eighth'), n('D3', 2, 'eighth')] },
    { rh: [n('E5', 4, 'quarter'), n('A4', 4, 'quarter')], lh: [n('C#4', 2, 'eighth'), n('A3', 2, 'eighth'), n('C#4', 2, 'eighth'), n('A3', 2, 'eighth')] },
    { rh: [n('A4', 2, 'eighth'), n('D5', 2, 'eighth'), n('A4', 2, 'eighth'), n('F#4', 2, 'eighth')], lh: [n('D4', 2, 'eighth'), n('D3', 2, 'eighth'), n('D4', 2, 'eighth'), n('D3', 2, 'eighth')] },
    { rh: [n('E4', 2, 'eighth'), n('G4', 2, 'eighth'), n('F#4', 2, 'eighth'), n('D4', 2, 'eighth')], lh: [n('D4', 2, 'eighth'), n('D3', 2, 'eighth'), n('D4', 2, 'eighth'), n('D3', 2, 'eighth')] },
    { rh: [n('G4', 2, 'eighth'), n('B4', 2, 'eighth'), n('A4', 2, 'eighth'), n('G4', 2, 'eighth')], lh: [n('G3', 2, 'eighth'), n('B3', 2, 'eighth'), n('A3', 2, 'eighth'), n('G3', 2, 'eighth')] },
    { rh: [n('F#4', 4, 'quarter'), n('D4', 4, 'quarter')], lh: [n('D4', 2, 'eighth'), n('A3', 2, 'eighth'), n('D3', 4, 'quarter')] },
  ],
};

const TEMPLATES: PieceTemplate[] = [
  minuetInG,
  preludeInC,
  mozartK545,
  saticGymnopedie,
  furElise,
  schumannMelodie,
  chopinEmPrelude,
  bachMusette,
  ...EXTRA_TEMPLATES,
  ...EXPANDED_TEMPLATES,
  ...POP_AND_GAME_TEMPLATES,
];

export const BUILT_IN_CORPUS: CorpusPiece[] = [
  ...TEMPLATES.map((tpl) => {
    const base = enrichCorpusPiece({
      id: tpl.id,
      title: tpl.title,
      composer: tpl.composer,
      difficultyLabel: tpl.difficultyLabel,
      keyName: keyNameFromFifths(tpl.fifths, tpl.mode),
      timeSignature: `${tpl.beats}/${tpl.beatType}`,
      nativeBpm: tpl.nativeBpm,
      measuresCount: tpl.measures.length,
      musicXml: buildGrandStaffMusicXml(tpl),
      isBuiltIn: true,
    });
    const upgrade = FULL_SCORE_OVERRIDES[tpl.id];
    return upgrade ? { ...base, ...upgrade } : base;
  }),
  ...DOWNLOADED_NEW_PIECES,
];
