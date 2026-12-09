import { NoteSpec, PieceTemplate } from './xmlBuilder';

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

const seq = (pitches: string[], dur: number, type: NoteSpec['type']): NoteSpec[] =>
  pitches.map((p) => n(p, dur, type));

// 9. Petzold / Bach - Minuet in G Minor (BWV Anh. 115), 2 flats, 3/4, divisions=2 (6/bar)
const minuetInGm: PieceTemplate = {
  id: 'petzold-minuet-gm',
  title: 'Minuet in G Minor (BWV Anh. 115)',
  composer: 'Christian Petzold / J.S. Bach',
  difficultyLabel: 'Beginner / 2 Flats',
  fifths: -2,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 108,
  measures: [
    { rh: [n('Bb4', 2, 'quarter'), n('A4', 1, 'eighth'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('Bb4', 1, 'eighth')], lh: [n('G3', 4, 'half'), n('D3', 2, 'quarter')] },
    { rh: [n('C5', 2, 'quarter'), n('A4', 2, 'quarter'), n('Bb4', 2, 'quarter')], lh: [n('Eb3', 4, 'half'), n('G3', 2, 'quarter')] },
    { rh: [n('G4', 2, 'quarter'), n('F#4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n('D3', 2, 'quarter'), n('A3', 2, 'quarter'), n('Bb3', 2, 'quarter')] },
    { rh: [n('A4', 4, 'half'), n('D4', 2, 'quarter')], lh: [n('F#3', 2, 'quarter'), n('D3', 4, 'half')] },
    { rh: [n('Bb4', 2, 'quarter'), n('A4', 1, 'eighth'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('Bb4', 1, 'eighth')], lh: [n('G3', 4, 'half'), n('F3', 2, 'quarter')] },
    { rh: [n('C5', 2, 'quarter'), n('A4', 2, 'quarter'), n('Bb4', 2, 'quarter')], lh: [n('Eb3', 4, 'half'), n('D3', 2, 'quarter')] },
    { rh: [n('C5', 1, 'eighth'), n('Bb4', 1, 'eighth'), n('A4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n('C3', 2, 'quarter'), n('D3', 4, 'half')] },
    { rh: [n('G4', 6, 'half', { dot: true })], lh: [n('G3', 4, 'half'), n('G2', 2, 'quarter')] },
    { rh: [n('D5', 2, 'quarter'), n('C5', 1, 'eighth'), n('Bb4', 1, 'eighth'), n('C5', 1, 'eighth'), n('D5', 1, 'eighth')], lh: [n('Bb3', 4, 'half'), n('A3', 2, 'quarter')] },
    { rh: [n('Eb5', 2, 'quarter'), n('C5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('G3', 4, 'half'), n('F3', 2, 'quarter')] },
    { rh: [n('Bb4', 1, 'eighth'), n('C5', 1, 'eighth'), n('D5', 2, 'quarter'), n('C5', 2, 'quarter')], lh: [n('G3', 2, 'quarter'), n('F3', 2, 'quarter'), n('Eb3', 2, 'quarter')] },
    { rh: [n('Bb4', 6, 'half', { dot: true })], lh: [n('Bb2', 4, 'half'), n('D3', 2, 'quarter')] },
  ],
};

// 10. J.S. Bach - Invention No. 1 in C Major (BWV 772, opening), 4/4, divisions=4 (16/bar)
const bachInvention1: PieceTemplate = {
  id: 'bach-invention-1',
  title: 'Invention No. 1 in C Major (BWV 772)',
  composer: 'J.S. Bach',
  difficultyLabel: 'Intermediate / Counterpoint',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 84,
  measures: [
    { rh: [rest(1, '16th'), ...seq(['C4', 'D4', 'E4', 'F4', 'D4', 'E4', 'C4'], 1, '16th'), n('G4', 2, 'eighth'), n('C5', 2, 'eighth'), n('B4', 2, 'eighth'), n('C5', 2, 'eighth')], lh: [rest(8, 'half'), rest(1, '16th'), ...seq(['C3', 'D3', 'E3', 'F3', 'D3', 'E3', 'C3'], 1, '16th')] },
    { rh: [n('D5', 2, 'eighth'), n('G4', 2, 'eighth'), n('F#4', 2, 'eighth'), n('G4', 2, 'eighth'), rest(1, '16th'), ...seq(['G4', 'A4', 'B4', 'C5', 'A4', 'B4', 'G4'], 1, '16th')], lh: [n('G3', 2, 'eighth'), n('B2', 2, 'eighth'), n('D3', 2, 'eighth'), n('G3', 2, 'eighth'), ...seq(['B3', 'G3', 'A3', 'B3'], 2, 'eighth')] },
    { rh: [n('D5', 2, 'eighth'), n('C5', 2, 'eighth'), n('B4', 2, 'eighth'), n('A4', 2, 'eighth'), n('G4', 2, 'eighth'), n('F#4', 2, 'eighth'), n('G4', 2, 'eighth'), n('D4', 2, 'eighth')], lh: [rest(1, '16th'), ...seq(['G3', 'A3', 'B3', 'C4', 'A3', 'B3', 'G3'], 1, '16th'), ...seq(['D3', 'C3', 'B2', 'A2'], 2, 'eighth')] },
    { rh: [n('B4', 4, 'quarter'), n('A4', 4, 'quarter'), n('G4', 8, 'half')], lh: [...seq(['G2', 'B2', 'D3', 'G3'], 2, 'eighth'), n('G3', 8, 'half')] },
    { rh: [rest(1, '16th'), ...seq(['G4', 'F4', 'E4', 'D4', 'F4', 'E4', 'G4'], 1, '16th'), ...seq(['C5', 'B4', 'A4', 'G4'], 2, 'eighth')], lh: [...seq(['E3', 'D3', 'C3', 'B2', 'C3', 'D3', 'E3', 'C3'], 2, 'eighth')] },
    { rh: [...seq(['F4', 'E4', 'D4', 'C4', 'B3', 'C4', 'D4', 'G4'], 2, 'eighth')], lh: [rest(1, '16th'), ...seq(['D3', 'C3', 'B2', 'A2', 'C3', 'B2', 'D3'], 1, '16th'), ...seq(['G3', 'F3', 'E3', 'D3'], 2, 'eighth')] },
    { rh: [...seq(['E4', 'G4', 'C5', 'G4', 'F4', 'D4', 'B4', 'G4'], 2, 'eighth')], lh: [...seq(['C3', 'E3', 'G3', 'E3', 'D3', 'B2', 'G2', 'B2'], 2, 'eighth')] },
    { rh: [n('C5', 8, 'half'), rest(8, 'half')], lh: [n(['C3', 'E3', 'G3'], 8, 'half'), rest(8, 'half')] },
  ],
};

// 11. J.S. Bach - Little Prelude in C Minor (BWV 999), 3 flats, 3/4, divisions=4 (12/bar)
const bachPreludeCm: PieceTemplate = {
  id: 'bach-prelude-cm',
  title: 'Little Prelude in C Minor (BWV 999)',
  composer: 'J.S. Bach',
  difficultyLabel: 'Intermediate / 3 Flats',
  fifths: -3,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 4,
  nativeBpm: 92,
  measures: [
    { rh: [rest(2, 'eighth'), ...seq(['G4', 'C5', 'Eb5', 'G4', 'C5', 'G4', 'C5', 'Eb5', 'G4', 'C5'], 1, '16th')], lh: [n('C3', 8, 'half'), n('C3', 4, 'quarter')] },
    { rh: [rest(2, 'eighth'), ...seq(['Ab4', 'C5', 'F5', 'Ab4', 'C5', 'Ab4', 'C5', 'F5', 'Ab4', 'C5'], 1, '16th')], lh: [n('C3', 8, 'half'), n('C3', 4, 'quarter')] },
    { rh: [rest(2, 'eighth'), ...seq(['B4', 'D5', 'F5', 'B4', 'D5', 'B4', 'D5', 'F5', 'B4', 'D5'], 1, '16th')], lh: [n('C3', 8, 'half'), n('C3', 4, 'quarter')] },
    { rh: [rest(2, 'eighth'), ...seq(['G4', 'C5', 'Eb5', 'G4', 'C5', 'G4', 'C5', 'Eb5', 'G4', 'C5'], 1, '16th')], lh: [n('C3', 8, 'half'), n('C3', 4, 'quarter')] },
    { rh: [rest(2, 'eighth'), ...seq(['Ab4', 'Eb5', 'Ab5', 'Ab4', 'Eb5', 'Ab4', 'Eb5', 'Ab5', 'Ab4', 'Eb5'], 1, '16th')], lh: [n('Ab2', 8, 'half'), n('Ab2', 4, 'quarter')] },
    { rh: [rest(2, 'eighth'), ...seq(['F#4', 'C5', 'Eb5', 'F#4', 'C5', 'F#4', 'C5', 'Eb5', 'F#4', 'C5'], 1, '16th')], lh: [n('A2', 8, 'half'), n('A2', 4, 'quarter')] },
    { rh: [rest(2, 'eighth'), ...seq(['G4', 'B4', 'D5', 'G4', 'B4', 'G4', 'B4', 'D5', 'G4', 'B4'], 1, '16th')], lh: [n('G2', 8, 'half'), n('G2', 4, 'quarter')] },
    { rh: [n(['G4', 'C5', 'Eb5'], 12, 'half', { dot: true })], lh: [n('C3', 12, 'half', { dot: true })] },
  ],
};

// 12. Handel - Sarabande in D Minor (HWV 437), 1 flat, 3/4, divisions=2 (6/bar)
const handelSarabande: PieceTemplate = {
  id: 'handel-sarabande-dm',
  title: 'Sarabande in D Minor (HWV 437)',
  composer: 'G.F. Handel',
  difficultyLabel: 'Beginner / Chords',
  fifths: -1,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 68,
  measures: [
    { rh: [n(['D4', 'F4', 'A4'], 2, 'quarter'), n(['D4', 'F4', 'A4'], 3, 'quarter', { dot: true }), n('G4', 1, 'eighth')], lh: [n(['D3', 'A3'], 2, 'quarter'), n(['D3', 'A3'], 4, 'half')] },
    { rh: [n(['E4', 'G4', 'Bb4'], 2, 'quarter'), n(['E4', 'G4', 'Bb4'], 3, 'quarter', { dot: true }), n('A4', 1, 'eighth')], lh: [n(['C#3', 'A3'], 2, 'quarter'), n(['C#3', 'A3'], 4, 'half')] },
    { rh: [n(['F4', 'A4', 'D5'], 2, 'quarter'), n(['E4', 'A4', 'C#5'], 3, 'quarter', { dot: true }), n('D5', 1, 'eighth')], lh: [n('D3', 2, 'quarter'), n('A2', 4, 'half')] },
    { rh: [n(['D4', 'A4', 'D5'], 6, 'half', { dot: true })], lh: [n(['D3', 'F3'], 4, 'half'), n('D3', 2, 'quarter')] },
    { rh: [n(['F4', 'Bb4', 'D5'], 2, 'quarter'), n(['F4', 'Bb4', 'D5'], 3, 'quarter', { dot: true }), n('C5', 1, 'eighth')], lh: [n('Bb2', 2, 'quarter'), n(['Bb2', 'F3'], 4, 'half')] },
    { rh: [n(['E4', 'G4', 'C5'], 2, 'quarter'), n(['E4', 'G4', 'C5'], 3, 'quarter', { dot: true }), n('Bb4', 1, 'eighth')], lh: [n('C3', 2, 'quarter'), n(['C3', 'G3'], 4, 'half')] },
    { rh: [n(['F4', 'A4'], 2, 'quarter'), n(['E4', 'G4'], 3, 'quarter', { dot: true }), n('F4', 1, 'eighth')], lh: [n('F3', 2, 'quarter'), n('C3', 4, 'half')] },
    { rh: [n(['F4', 'A4', 'C5'], 6, 'half', { dot: true })], lh: [n(['F2', 'F3'], 6, 'half', { dot: true })] },
    { rh: [n(['G4', 'Bb4', 'D5'], 2, 'quarter'), n(['G4', 'Bb4', 'D5'], 3, 'quarter', { dot: true }), n('C5', 1, 'eighth')], lh: [n('G3', 2, 'quarter'), n(['G3', 'D4'], 4, 'half')] },
    { rh: [n(['F4', 'A4', 'D5'], 2, 'quarter'), n(['E4', 'G#4', 'B4'], 4, 'half')], lh: [n('D3', 2, 'quarter'), n('E3', 4, 'half')] },
    { rh: [n(['E4', 'A4', 'C5'], 2, 'quarter'), n(['D4', 'G#4', 'B4'], 3, 'quarter', { dot: true }), n('A4', 1, 'eighth')], lh: [n('A2', 2, 'quarter'), n('E3', 4, 'half')] },
    { rh: [n(['D4', 'F4', 'A4'], 6, 'half', { dot: true })], lh: [n(['D3', 'A3'], 6, 'half', { dot: true })] },
  ],
};

// 13. Mozart - Rondo Alla Turca (K. 331, opening), A Minor, 2/4, divisions=4 (8/bar)
const mozartAllaTurca: PieceTemplate = {
  id: 'mozart-alla-turca',
  title: 'Rondo Alla Turca (K. 331, Opening)',
  composer: 'W.A. Mozart',
  difficultyLabel: 'Intermediate / Agility',
  fifths: 0,
  mode: 'minor',
  beats: 2,
  beatType: 4,
  divisions: 4,
  nativeBpm: 120,
  measures: [
    { rh: [rest(4, 'quarter'), ...seq(['B4', 'A4', 'G#4', 'A4'], 1, '16th')], lh: [rest(8, 'half')] },
    { rh: [n('C5', 4, 'quarter'), ...seq(['D5', 'C5', 'B4', 'C5'], 1, '16th')], lh: [n('A2', 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth')] },
    { rh: [n('E5', 4, 'quarter'), ...seq(['F5', 'E5', 'D#5', 'E5'], 1, '16th')], lh: [n('A2', 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth')] },
    { rh: [...seq(['B5', 'A5', 'G#5', 'A5', 'B5', 'A5', 'G#5', 'A5'], 1, '16th')], lh: [n('A2', 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth')] },
    { rh: [n('C6', 4, 'quarter'), n(['A4', 'C5'], 2, 'eighth'), n(['B4', 'D5'], 2, 'eighth')], lh: [n('A2', 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth'), n(['F3', 'A3'], 2, 'eighth'), n(['D3', 'F3'], 2, 'eighth')] },
    { rh: [n(['C5', 'E5'], 4, 'quarter'), n(['A4', 'C5'], 2, 'eighth'), n(['B4', 'D5'], 2, 'eighth')], lh: [n('E3', 2, 'eighth'), n(['A3', 'C4'], 2, 'eighth'), n(['E3', 'G#3'], 2, 'eighth'), n(['E3', 'G#3'], 2, 'eighth')] },
    { rh: [n(['C5', 'E5'], 2, 'eighth'), n(['A4', 'C5'], 2, 'eighth'), n(['G#4', 'B4'], 2, 'eighth'), n(['F#4', 'A4'], 2, 'eighth')], lh: [n('A3', 2, 'eighth'), n('E3', 2, 'eighth'), n('B2', 2, 'eighth'), n('B2', 2, 'eighth')] },
    { rh: [n(['G#4', 'B4', 'E5'], 4, 'quarter'), ...seq(['B4', 'A4', 'G#4', 'A4'], 1, '16th')], lh: [n(['E3', 'G#3', 'B3'], 4, 'quarter'), rest(4, 'quarter')] },
  ],
};

// 14. Mozart - Ah! vous dirai-je, maman (K. 265), C Major, 2/4, divisions=2 (4/bar)
const mozartTwinkle: PieceTemplate = {
  id: 'mozart-k265',
  title: 'Ah! vous dirai-je, maman (K. 265)',
  composer: 'W.A. Mozart',
  difficultyLabel: 'Beginner / Clean Sight-Reading',
  fifths: 0,
  mode: 'major',
  beats: 2,
  beatType: 4,
  divisions: 2,
  nativeBpm: 96,
  measures: [
    { rh: [n('C5', 2, 'quarter'), n('C5', 2, 'quarter')], lh: [n('C4', 2, 'quarter'), n('C3', 2, 'quarter')] },
    { rh: [n('G5', 2, 'quarter'), n('G5', 2, 'quarter')], lh: [n('E3', 2, 'quarter'), n('C3', 2, 'quarter')] },
    { rh: [n('A5', 2, 'quarter'), n('A5', 2, 'quarter')], lh: [n('F3', 2, 'quarter'), n('C3', 2, 'quarter')] },
    { rh: [n('G5', 4, 'half')], lh: [n('E3', 2, 'quarter'), n('C3', 2, 'quarter')] },
    { rh: [n('F5', 2, 'quarter'), n('F5', 2, 'quarter')], lh: [n('D3', 2, 'quarter'), n('B2', 2, 'quarter')] },
    { rh: [n('E5', 2, 'quarter'), n('E5', 2, 'quarter')], lh: [n('C3', 2, 'quarter'), n('A2', 2, 'quarter')] },
    { rh: [n('D5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('F3', 2, 'quarter'), n('G2', 2, 'quarter')] },
    { rh: [n('C5', 4, 'half')], lh: [n('C3', 2, 'quarter'), n('C2', 2, 'quarter')] },
    { rh: [n('G5', 2, 'quarter'), n('G5', 2, 'quarter')], lh: [n('E3', 2, 'quarter'), n('C3', 2, 'quarter')] },
    { rh: [n('F5', 2, 'quarter'), n('F5', 2, 'quarter')], lh: [n('D3', 2, 'quarter'), n('G2', 2, 'quarter')] },
    { rh: [n('E5', 2, 'quarter'), n('E5', 2, 'quarter')], lh: [n('C3', 2, 'quarter'), n('G2', 2, 'quarter')] },
    { rh: [n('D5', 4, 'half')], lh: [n('G3', 2, 'quarter'), n('G2', 2, 'quarter')] },
  ],
};

// 15. Beethoven - Moonlight Sonata (Op. 27 No. 2, mvt. 1 opening), C# Minor (4 sharps), 12/8, divisions=2 (12/bar)
const beethovenMoonlight: PieceTemplate = {
  id: 'beethoven-moonlight-1',
  title: 'Moonlight Sonata (Op. 27 No. 2, Mvt. 1)',
  composer: 'Ludwig van Beethoven',
  difficultyLabel: 'Intermediate / 4 Sharps',
  fifths: 4,
  mode: 'minor',
  beats: 12,
  beatType: 8,
  divisions: 2,
  nativeBpm: 58,
  measures: [
    { rh: seq(['G#3', 'C#4', 'E4', 'G#3', 'C#4', 'E4', 'G#3', 'C#4', 'E4', 'G#3', 'C#4', 'E4'], 1, 'eighth'), lh: [n(['C#2', 'C#3'], 12, 'whole', { dot: true })] },
    { rh: seq(['G#3', 'C#4', 'E4', 'G#3', 'C#4', 'E4', 'G#3', 'C#4', 'E4', 'G#3', 'C#4', 'E4'], 1, 'eighth'), lh: [n(['B1', 'B2'], 12, 'whole', { dot: true })] },
    { rh: seq(['A3', 'C#4', 'E4', 'A3', 'C#4', 'E4', 'A3', 'D4', 'F#4', 'A3', 'D4', 'F#4'], 1, 'eighth'), lh: [n(['A1', 'A2'], 6, 'half', { dot: true }), n(['F#1', 'F#2'], 6, 'half', { dot: true })] },
    { rh: seq(['G#3', 'C4', 'F#4', 'G#3', 'C#4', 'E4', 'G#3', 'C#4', 'D#4', 'F#3', 'C4', 'D#4'], 1, 'eighth'), lh: [n(['G#1', 'G#2'], 6, 'half', { dot: true }), n(['G#1', 'G#2'], 6, 'half', { dot: true })] },
    { rh: [...seq(['G#3', 'C#4', 'E4', 'G#3', 'C#4', 'E4', 'G#3', 'C#4', 'E4'], 1, 'eighth'), n(['G#3', 'C#4', 'E4', 'G#4'], 2, 'quarter'), n('G#4', 1, 'eighth')], lh: [n(['C#2', 'C#3'], 12, 'whole', { dot: true })] },
    { rh: [n('G#4', 3, 'quarter', { dot: true }), n('G#4', 3, 'quarter', { dot: true }), n('G#4', 6, 'half', { dot: true })], lh: [n(['G#1', 'G#2'], 12, 'whole', { dot: true })] },
    { rh: [n('A4', 6, 'half', { dot: true }), n('G#4', 3, 'quarter', { dot: true }), n('F#4', 3, 'quarter', { dot: true })], lh: [n(['A1', 'A2'], 6, 'half', { dot: true }), n(['B1', 'B2'], 6, 'half', { dot: true })] },
    { rh: [n(['E4', 'G#4'], 12, 'whole', { dot: true })], lh: [n(['E2', 'E3'], 12, 'whole', { dot: true })] },
  ],
};

// 16. Beethoven - Sonatina in G Major (Anh. 5 No. 1), 1 sharp, 4/4, divisions=4 (16/bar)
const beethovenSonatinaG: PieceTemplate = {
  id: 'beethoven-sonatina-g',
  title: 'Sonatina in G Major (Anh. 5 No. 1)',
  composer: 'Ludwig van Beethoven',
  difficultyLabel: 'Beginner / Scales & Alberti',
  fifths: 1,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 110,
  measures: [
    { rh: [n('B4', 4, 'quarter'), n('G4', 4, 'quarter'), n('D5', 4, 'quarter'), n('B4', 4, 'quarter')], lh: seq(['G3', 'D4', 'B3', 'D4', 'G3', 'D4', 'B3', 'D4'], 2, 'eighth') },
    { rh: [n('G5', 6, 'quarter', { dot: true }), n('F#5', 2, 'eighth'), n('E5', 2, 'eighth'), n('D5', 2, 'eighth'), n('C5', 2, 'eighth'), n('B4', 2, 'eighth')], lh: seq(['G3', 'D4', 'B3', 'D4', 'G3', 'D4', 'B3', 'D4'], 2, 'eighth') },
    { rh: [n('A4', 2, 'eighth'), n('B4', 2, 'eighth'), n('C5', 2, 'eighth'), n('D5', 2, 'eighth'), n('E5', 4, 'quarter'), n('C5', 4, 'quarter')], lh: seq(['F#3', 'D4', 'C4', 'D4', 'G3', 'D4', 'B3', 'D4'], 2, 'eighth') },
    { rh: [n('B4', 4, 'quarter'), n('A4', 4, 'quarter'), rest(8, 'half')], lh: [n(['D3', 'F#3', 'A3'], 8, 'half'), rest(8, 'half')] },
    { rh: [n('B4', 4, 'quarter'), n('G4', 4, 'quarter'), n('D5', 4, 'quarter'), n('B4', 4, 'quarter')], lh: seq(['G3', 'D4', 'B3', 'D4', 'G3', 'D4', 'B3', 'D4'], 2, 'eighth') },
    { rh: [n('E5', 4, 'quarter'), n('C5', 4, 'quarter'), n('A5', 4, 'quarter'), n('F#5', 4, 'quarter')], lh: seq(['C4', 'E4', 'G3', 'E4', 'C4', 'D4', 'A3', 'D4'], 2, 'eighth') },
    { rh: [n('G5', 2, 'eighth'), n('D5', 2, 'eighth'), n('B4', 2, 'eighth'), n('G4', 2, 'eighth'), n('A4', 4, 'quarter'), n('F#4', 4, 'quarter')], lh: [n(['B3', 'D4'], 8, 'half'), n(['C4', 'D4'], 4, 'quarter'), n(['D3', 'C4'], 4, 'quarter')] },
    { rh: [n('G4', 8, 'half'), rest(8, 'half')], lh: [n(['G2', 'B2', 'D3'], 8, 'half'), rest(8, 'half')] },
  ],
};

// 17. Clementi - Sonatina in C Major (Op. 36 No. 1, mvt. 1), 4/4, divisions=2 (8/bar)
const clementiOp36No1: PieceTemplate = {
  id: 'clementi-op36-1',
  title: 'Sonatina in C Major (Op. 36 No. 1)',
  composer: 'Muzio Clementi',
  difficultyLabel: 'Beginner / Classical',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: [n('C5', 4, 'half'), n('E5', 2, 'quarter'), n('C5', 2, 'quarter')], lh: [n(['C4', 'E4'], 4, 'half'), n(['C4', 'E4'], 4, 'half')] },
    { rh: [n('G4', 4, 'half'), n('G5', 4, 'half')], lh: [n(['B3', 'D4'], 4, 'half'), n(['G3', 'B3'], 4, 'half')] },
    { rh: [n('C5', 2, 'quarter'), n('D5', 1, 'eighth'), n('E5', 1, 'eighth'), n('F5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n(['C4', 'E4'], 4, 'half'), n(['F3', 'A3'], 4, 'half')] },
    { rh: [n('E5', 2, 'quarter'), n('C5', 2, 'quarter'), n('G4', 4, 'half')], lh: [n(['G3', 'C4'], 4, 'half'), n(['G3', 'B3'], 4, 'half')] },
    { rh: [n('A5', 4, 'half'), n('F5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n(['F3', 'A3'], 4, 'half'), n(['D3', 'F3'], 4, 'half')] },
    { rh: [n('G5', 4, 'half'), n('E5', 2, 'quarter'), n('C5', 2, 'quarter')], lh: [n(['E3', 'G3'], 4, 'half'), n(['C3', 'E3'], 4, 'half')] },
    { rh: [n('F5', 2, 'quarter'), n('D5', 2, 'quarter'), n('E5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: [n('D3', 2, 'quarter'), n('G3', 2, 'quarter'), n('C3', 2, 'quarter'), n('G2', 2, 'quarter')] },
    { rh: [n('C5', 4, 'half'), rest(4, 'half')], lh: [n(['C3', 'E3', 'G3'], 4, 'half'), rest(4, 'half')] },
  ],
};

// 18. Burgmuller - Arabesque (Op. 100 No. 2), A Minor, 2/4, divisions=4 (8/bar)
const burgmullerArabesque: PieceTemplate = {
  id: 'burgmuller-arabesque',
  title: 'Arabesque (Op. 100 No. 2)',
  composer: 'Friedrich Burgmüller',
  difficultyLabel: 'Intermediate / 16th Runs',
  fifths: 0,
  mode: 'minor',
  beats: 2,
  beatType: 4,
  divisions: 4,
  nativeBpm: 120,
  measures: [
    { rh: [rest(8, 'half')], lh: [n(['A3', 'C4', 'E4'], 2, 'eighth'), rest(2, 'eighth'), n(['A3', 'C4', 'E4'], 2, 'eighth'), rest(2, 'eighth')] },
    { rh: [rest(8, 'half')], lh: [n(['A3', 'C4', 'E4'], 2, 'eighth'), rest(2, 'eighth'), n(['A3', 'C4', 'E4'], 2, 'eighth'), rest(2, 'eighth')] },
    { rh: [...seq(['A4', 'B4', 'C5', 'D5'], 1, '16th'), n('E5', 2, 'eighth'), rest(2, 'eighth')], lh: [n(['A3', 'C4', 'E4'], 2, 'eighth'), rest(2, 'eighth'), n(['A3', 'C4', 'E4'], 2, 'eighth'), rest(2, 'eighth')] },
    { rh: [...seq(['A4', 'B4', 'C5', 'D5'], 1, '16th'), n('E5', 2, 'eighth'), rest(2, 'eighth')], lh: [n(['A3', 'C4', 'E4'], 2, 'eighth'), rest(2, 'eighth'), n(['A3', 'C4', 'E4'], 2, 'eighth'), rest(2, 'eighth')] },
    { rh: [...seq(['F5', 'E5', 'D5', 'C5'], 1, '16th'), n('B4', 2, 'eighth'), n('E5', 2, 'eighth')], lh: [n(['D3', 'A3', 'D4'], 2, 'eighth'), rest(2, 'eighth'), n(['E3', 'G#3', 'D4'], 2, 'eighth'), rest(2, 'eighth')] },
    { rh: [n('C5', 2, 'eighth'), n('A4', 2, 'eighth'), n('E4', 2, 'eighth'), rest(2, 'eighth')], lh: [n(['A3', 'C4', 'E4'], 2, 'eighth'), rest(2, 'eighth'), n('A2', 2, 'eighth'), rest(2, 'eighth')] },
    { rh: [...seq(['E5', 'D5', 'C5', 'B4'], 1, '16th'), n('A4', 2, 'eighth'), n('G#4', 2, 'eighth')], lh: [n(['E3', 'G#3', 'B3'], 2, 'eighth'), rest(2, 'eighth'), n(['E3', 'G#3', 'D4'], 2, 'eighth'), rest(2, 'eighth')] },
    { rh: [n('A4', 4, 'quarter'), rest(4, 'quarter')], lh: [n(['A2', 'A3'], 4, 'quarter'), rest(4, 'quarter')] },
  ],
};

// 19. Burgmuller - Ballade (Op. 100 No. 15), C Minor (3 flats), 6/8, divisions=2 (6/bar)
const burgmullerBallade: PieceTemplate = {
  id: 'burgmuller-ballade',
  title: 'Ballade (Op. 100 No. 15)',
  composer: 'Friedrich Burgmüller',
  difficultyLabel: 'Intermediate / 6/8 Chords',
  fifths: -3,
  mode: 'minor',
  beats: 6,
  beatType: 8,
  divisions: 2,
  nativeBpm: 92,
  measures: [
    { rh: [n(['C4', 'Eb4', 'G4'], 2, 'quarter'), n(['C4', 'Eb4', 'G4'], 1, 'eighth'), n(['C4', 'Eb4', 'G4'], 2, 'quarter'), n(['C4', 'Eb4', 'G4'], 1, 'eighth')], lh: [n(['C3', 'G3'], 3, 'quarter', { dot: true }), n(['C3', 'G3'], 3, 'quarter', { dot: true })] },
    { rh: [n(['D4', 'F4', 'Ab4'], 2, 'quarter'), n(['D4', 'F4', 'Ab4'], 1, 'eighth'), n(['B3', 'D4', 'G4'], 3, 'quarter', { dot: true })], lh: [n(['F2', 'F3'], 3, 'quarter', { dot: true }), n(['G2', 'G3'], 3, 'quarter', { dot: true })] },
    { rh: [n('G4', 2, 'quarter'), n('C5', 1, 'eighth'), n('Eb5', 2, 'quarter'), n('D5', 1, 'eighth')], lh: [n('C3', 1, 'eighth'), n('G3', 1, 'eighth'), n('C4', 1, 'eighth'), n('G3', 1, 'eighth'), n('C4', 1, 'eighth'), n('G3', 1, 'eighth')] },
    { rh: [n('C5', 3, 'quarter', { dot: true }), n('G4', 3, 'quarter', { dot: true })], lh: [n('Eb3', 1, 'eighth'), n('G3', 1, 'eighth'), n('C4', 1, 'eighth'), n('G3', 1, 'eighth'), n('C4', 1, 'eighth'), n('G3', 1, 'eighth')] },
    { rh: [n('Ab4', 2, 'quarter'), n('Bb4', 1, 'eighth'), n('C5', 2, 'quarter'), n('D5', 1, 'eighth')], lh: [n('F3', 1, 'eighth'), n('Ab3', 1, 'eighth'), n('C4', 1, 'eighth'), n('F3', 1, 'eighth'), n('Ab3', 1, 'eighth'), n('C4', 1, 'eighth')] },
    { rh: [n('Eb5', 3, 'quarter', { dot: true }), n('D5', 3, 'quarter', { dot: true })], lh: [n('G3', 1, 'eighth'), n('C4', 1, 'eighth'), n('Eb4', 1, 'eighth'), n('G3', 1, 'eighth'), n('B3', 1, 'eighth'), n('D4', 1, 'eighth')] },
    { rh: [n('C5', 2, 'quarter'), n('B4', 1, 'eighth'), n('D5', 2, 'quarter'), n('G4', 1, 'eighth')], lh: [n('Ab3', 3, 'quarter', { dot: true }), n('G3', 3, 'quarter', { dot: true })] },
    { rh: [n(['C4', 'Eb4', 'C5'], 6, 'half', { dot: true })], lh: [n(['C3', 'G3'], 6, 'half', { dot: true })] },
  ],
};

// 20. Schumann - The Happy Farmer (Op. 68 No. 10), F Major (1 flat), 4/4, divisions=2 (8/bar)
const schumannHappyFarmer: PieceTemplate = {
  id: 'schumann-happy-farmer',
  title: 'The Happy Farmer (Op. 68 No. 10)',
  composer: 'Robert Schumann',
  difficultyLabel: 'Beginner / LH Melody',
  fifths: -1,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 108,
  measures: [
    { rh: [rest(6, 'half', true), rest(2, 'quarter')], lh: [rest(6, 'half', true), n('C3', 2, 'quarter')] },
    { rh: [rest(2, 'quarter'), n(['F4', 'A4', 'C5'], 2, 'quarter'), rest(2, 'quarter'), n(['F4', 'A4', 'C5'], 2, 'quarter')], lh: [n('F3', 3, 'quarter', { dot: true }), n('A3', 1, 'eighth'), n('C4', 2, 'quarter'), n('A3', 2, 'quarter')] },
    { rh: [rest(2, 'quarter'), n(['F4', 'Bb4', 'D5'], 2, 'quarter'), rest(2, 'quarter'), n(['F4', 'A4', 'C5'], 2, 'quarter')], lh: [n('D4', 2, 'quarter'), n('Bb3', 2, 'quarter'), n('C4', 2, 'quarter'), n('A3', 2, 'quarter')] },
    { rh: [rest(2, 'quarter'), n(['G4', 'Bb4', 'C5'], 2, 'quarter'), rest(2, 'quarter'), n(['F4', 'A4', 'C5'], 2, 'quarter')], lh: [n('G3', 2, 'quarter'), n('C4', 2, 'quarter'), n('F3', 2, 'quarter'), n('C3', 2, 'quarter')] },
    { rh: [rest(2, 'quarter'), n(['F4', 'A4', 'C5'], 2, 'quarter'), rest(2, 'quarter'), n(['F4', 'A4', 'C5'], 2, 'quarter')], lh: [n('F3', 3, 'quarter', { dot: true }), n('A3', 1, 'eighth'), n('C4', 2, 'quarter'), n('A3', 2, 'quarter')] },
    { rh: [rest(2, 'quarter'), n(['G4', 'B4', 'D5'], 2, 'quarter'), rest(2, 'quarter'), n(['G4', 'C5', 'E5'], 2, 'quarter')], lh: [n('G3', 2, 'quarter'), n('G3', 2, 'quarter'), n('C4', 2, 'quarter'), n('E3', 2, 'quarter')] },
    { rh: [rest(2, 'quarter'), n(['F4', 'A4', 'C5'], 2, 'quarter'), n(['G4', 'Bb4', 'C5'], 2, 'quarter'), n(['E4', 'G4', 'C5'], 2, 'quarter')], lh: [n('F3', 2, 'quarter'), n('D3', 2, 'quarter'), n('C3', 2, 'quarter'), n('C3', 2, 'quarter')] },
    { rh: [n(['F4', 'A4', 'C5'], 4, 'half'), rest(4, 'half')], lh: [n('F3', 4, 'half'), rest(4, 'half')] },
  ],
};

// 21. Chopin - Prelude in A Major (Op. 28 No. 7), 3 sharps, 3/4, divisions=2 (6/bar)
const chopinPreludeA: PieceTemplate = {
  id: 'chopin-prelude-a',
  title: 'Prelude in A Major (Op. 28 No. 7)',
  composer: 'Frédéric Chopin',
  difficultyLabel: 'Intermediate / 3 Sharps',
  fifths: 3,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 72,
  measures: [
    { rh: [n('C#5', 2, 'quarter'), n(['G#4', 'B4', 'D5'], 3, 'quarter', { dot: true }), n(['G#4', 'B4'], 1, 'eighth')], lh: [n('E2', 2, 'quarter'), n(['E3', 'D4'], 2, 'quarter'), n(['E3', 'D4'], 2, 'quarter')] },
    { rh: [n(['G#4', 'B4'], 4, 'half'), n(['A4', 'C#5'], 2, 'quarter')], lh: [n('A2', 2, 'quarter'), n(['E3', 'C#4'], 2, 'quarter'), n(['E3', 'C#4'], 2, 'quarter')] },
    { rh: [n('E5', 2, 'quarter'), n(['G#4', 'D5'], 3, 'quarter', { dot: true }), n(['G#4', 'B4'], 1, 'eighth')], lh: [n('E2', 2, 'quarter'), n(['E3', 'B3', 'D4'], 2, 'quarter'), n(['E3', 'B3', 'D4'], 2, 'quarter')] },
    { rh: [n(['G#4', 'B4'], 4, 'half'), n('C#5', 2, 'quarter')], lh: [n('A2', 2, 'quarter'), n(['E3', 'A3', 'C#4'], 2, 'quarter'), n(['E3', 'A3', 'C#4'], 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), n(['F#4', 'C#5'], 3, 'quarter', { dot: true }), n(['F#4', 'B4'], 1, 'eighth')], lh: [n('F#2', 2, 'quarter'), n(['C#3', 'A3'], 2, 'quarter'), n(['D3', 'B3'], 2, 'quarter')] },
    { rh: [n(['F#4', 'B4'], 4, 'half'), n(['G#4', 'C#5'], 2, 'quarter')], lh: [n('B2', 2, 'quarter'), n(['D3', 'F#3', 'B3'], 2, 'quarter'), n(['E3', 'B3'], 2, 'quarter')] },
    { rh: [n(['E4', 'A4', 'C#5'], 2, 'quarter'), n(['D4', 'G#4', 'B4'], 4, 'half')], lh: [n('E2', 2, 'quarter'), n(['E3', 'B3'], 4, 'half')] },
    { rh: [n(['C#4', 'E4', 'A4'], 6, 'half', { dot: true })], lh: [n(['A2', 'E3', 'A3'], 6, 'half', { dot: true })] },
  ],
};

// 22. Chopin - Prelude in C Minor (Op. 28 No. 20), 3 flats, 4/4, divisions=4 (16/bar)
const chopinPreludeCm: PieceTemplate = {
  id: 'chopin-prelude-cm',
  title: 'Prelude in C Minor (Op. 28 No. 20)',
  composer: 'Frédéric Chopin',
  difficultyLabel: 'Intermediate / Block Chords',
  fifths: -3,
  mode: 'minor',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 56,
  measures: [
    { rh: [n(['G4', 'C5', 'Eb5', 'G5'], 4, 'quarter'), n(['Ab4', 'C5', 'Eb5', 'Ab5'], 4, 'quarter'), n(['G4', 'B4', 'D5', 'G5'], 3, 'eighth', { dot: true }), n(['F4', 'G4', 'B4', 'F5'], 1, '16th'), n(['Eb4', 'G4', 'C5', 'Eb5'], 4, 'quarter')], lh: [n(['C3', 'G3'], 4, 'quarter'), n(['Ab2', 'Eb3'], 4, 'quarter'), n(['G2', 'D3'], 4, 'quarter'), n(['C3', 'G3'], 4, 'quarter')] },
    { rh: [n(['Ab4', 'C5', 'F5', 'Ab5'], 4, 'quarter'), n(['F4', 'Bb4', 'D5', 'F5'], 4, 'quarter'), n(['G4', 'Bb4', 'Eb5', 'G5'], 3, 'eighth', { dot: true }), n(['F4', 'Ab4', 'D5', 'F5'], 1, '16th'), n(['Eb4', 'G4', 'Bb4', 'Eb5'], 4, 'quarter')], lh: [n(['F2', 'C3'], 4, 'quarter'), n(['Bb2', 'F3'], 4, 'quarter'), n(['Eb2', 'Bb2'], 4, 'quarter'), n(['Eb3', 'Bb3'], 4, 'quarter')] },
    { rh: [n(['G4', 'C5', 'E5', 'G5'], 4, 'quarter'), n(['Ab4', 'C5', 'F5', 'Ab5'], 4, 'quarter'), n(['G4', 'B4', 'D5', 'G5'], 3, 'eighth', { dot: true }), n(['F4', 'B4', 'D5', 'F5'], 1, '16th'), n(['E4', 'G4', 'C5', 'E5'], 4, 'quarter')], lh: [n(['C3', 'G3'], 4, 'quarter'), n(['F2', 'C3'], 4, 'quarter'), n(['G2', 'D3'], 4, 'quarter'), n(['C3', 'G3'], 4, 'quarter')] },
    { rh: [n(['Ab4', 'C5', 'Eb5'], 4, 'quarter'), n(['F#4', 'C5', 'D5'], 4, 'quarter'), n(['G4', 'B4', 'D5', 'G5'], 8, 'half')], lh: [n(['Ab2', 'Eb3'], 4, 'quarter'), n(['D3', 'A3'], 4, 'quarter'), n(['G2', 'D3', 'G3'], 8, 'half')] },
    { rh: [n(['G4', 'C5', 'Eb5'], 4, 'quarter'), n(['Ab4', 'C5', 'F5'], 4, 'quarter'), n(['G4', 'B4', 'D5'], 4, 'quarter'), n(['Eb4', 'G4', 'C5'], 4, 'quarter')], lh: [n(['C3', 'G3'], 4, 'quarter'), n(['F2', 'C3'], 4, 'quarter'), n(['G2', 'D3'], 4, 'quarter'), n(['Ab2', 'Eb3'], 4, 'quarter')] },
    { rh: [n(['F4', 'Ab4', 'D5'], 4, 'quarter'), n(['Eb4', 'G4', 'C5'], 4, 'quarter'), n(['D4', 'F4', 'B4'], 4, 'quarter'), n(['Eb4', 'G4', 'C5'], 4, 'quarter')], lh: [n(['F2', 'C3'], 4, 'quarter'), n(['G2', 'C3'], 4, 'quarter'), n(['G2', 'D3'], 4, 'quarter'), n(['C2', 'C3'], 4, 'quarter')] },
    { rh: [n(['Eb4', 'G4', 'C5'], 16, 'whole')], lh: [n(['C2', 'G2', 'C3'], 16, 'whole')] },
  ],
};

// 23. Tchaikovsky - Old French Song (Op. 39 No. 16), G Minor (2 flats), 2/4, divisions=2 (4/bar)
const tchaikovskyOldFrench: PieceTemplate = {
  id: 'tchaikovsky-old-french',
  title: 'Old French Song (Op. 39 No. 16)',
  composer: 'P.I. Tchaikovsky',
  difficultyLabel: 'Beginner / Melodic Minor',
  fifths: -2,
  mode: 'minor',
  beats: 2,
  beatType: 4,
  divisions: 2,
  nativeBpm: 90,
  measures: [
    { rh: [n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('Bb4', 2, 'quarter')], lh: [n(['G3', 'D4'], 4, 'half')] },
    { rh: [n('C5', 1, 'eighth'), n('Bb4', 1, 'eighth'), n('A4', 2, 'quarter')], lh: [n(['G3', 'Eb4'], 4, 'half')] },
    { rh: [n('Bb4', 2, 'quarter'), n('A4', 1, 'eighth'), n('G4', 1, 'eighth')], lh: [n(['G3', 'D4'], 4, 'half')] },
    { rh: [n('F#4', 4, 'half')], lh: [n(['D3', 'A3'], 4, 'half')] },
    { rh: [n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('Bb4', 2, 'quarter')], lh: [n(['G3', 'D4'], 4, 'half')] },
    { rh: [n('C5', 1, 'eighth'), n('Bb4', 1, 'eighth'), n('A4', 2, 'quarter')], lh: [n(['C3', 'G3'], 4, 'half')] },
    { rh: [n('Bb4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n(['D3', 'G3'], 2, 'quarter'), n(['D3', 'F#3'], 2, 'quarter')] },
    { rh: [n('G4', 4, 'half')], lh: [n(['G2', 'D3', 'G3'], 4, 'half')] },
    { rh: [n('D5', 2, 'quarter'), n('D5', 1, 'eighth'), n('Eb5', 1, 'eighth')], lh: [n(['Bb3', 'D4'], 4, 'half')] },
    { rh: [n('F5', 2, 'quarter'), n('Eb5', 1, 'eighth'), n('D5', 1, 'eighth')], lh: [n(['F3', 'C4'], 4, 'half')] },
    { rh: [n('C5', 2, 'quarter'), n('Bb4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n(['G3', 'Bb3'], 2, 'quarter'), n(['C3', 'G3'], 2, 'quarter')] },
    { rh: [n('D5', 4, 'half')], lh: [n(['D3', 'F#3', 'A3'], 4, 'half')] },
  ],
};

// 24. Scott Joplin - The Entertainer (Opening Strain), C Major, 2/4, divisions=4 (8/bar)
const joplinEntertainer: PieceTemplate = {
  id: 'joplin-entertainer',
  title: 'The Entertainer (Opening Strain)',
  composer: 'Scott Joplin',
  difficultyLabel: 'Intermediate / Syncopation',
  fifths: 0,
  mode: 'major',
  beats: 2,
  beatType: 4,
  divisions: 4,
  nativeBpm: 78,
  measures: [
    { rh: [rest(4, 'quarter'), ...seq(['D5', 'E5', 'C5', 'A4'], 1, '16th')], lh: [rest(8, 'half')] },
    { rh: [n('A4', 1, '16th'), n('B4', 1, '16th'), n('G4', 2, 'eighth'), ...seq(['D4', 'E4', 'C4', 'A3'], 1, '16th')], lh: [rest(8, 'half')] },
    { rh: [n('A3', 1, '16th'), n('B3', 1, '16th'), n('G3', 2, 'eighth'), ...seq(['D4', 'D#4', 'E4', 'C5'], 1, '16th')], lh: [n('G2', 4, 'quarter'), rest(4, 'quarter')] },
    { rh: [n('E4', 1, '16th'), n('C5', 2, 'eighth'), n('E4', 1, '16th'), n('C5', 4, 'quarter')], lh: [n('C3', 2, 'eighth'), n(['E3', 'G3', 'C4'], 2, 'eighth'), n('G2', 2, 'eighth'), n(['E3', 'G3', 'C4'], 2, 'eighth')] },
    { rh: [n(['C5', 'E5', 'C6'], 2, 'eighth'), n(['D5', 'F5', 'D6'], 1, '16th'), n(['D#5', 'F#5', 'D#6'], 1, '16th'), n(['E5', 'G5', 'E6'], 1, '16th'), n(['C5', 'E5', 'C6'], 1, '16th'), n(['D5', 'F5', 'D6'], 1, '16th'), n(['E5', 'G5', 'E6'], 1, '16th')], lh: [n('C3', 2, 'eighth'), n(['E3', 'G3', 'C4'], 2, 'eighth'), n('G2', 2, 'eighth'), n(['E3', 'G3', 'C4'], 2, 'eighth')] },
    { rh: [n('B4', 1, '16th'), n('D5', 2, 'eighth'), n('C5', 1, '16th', { tieStart: true }), n('C5', 4, 'quarter', { tieStop: true })], lh: [n('G2', 2, 'eighth'), n(['F3', 'G3', 'B3'], 2, 'eighth'), n('C3', 2, 'eighth'), n(['E3', 'G3', 'C4'], 2, 'eighth')] },
    { rh: [rest(2, 'eighth'), n('D4', 1, '16th'), n('D#4', 1, '16th'), n('E4', 1, '16th'), n('C5', 2, 'eighth'), n('E4', 1, '16th')], lh: [n('C3', 2, 'eighth'), n(['E3', 'G3', 'C4'], 2, 'eighth'), n('G2', 2, 'eighth'), n(['E3', 'G3', 'C4'], 2, 'eighth')] },
    { rh: [n('C5', 1, '16th'), n('E4', 1, '16th'), n('C5', 2, 'eighth'), n(['E4', 'G4', 'C5'], 4, 'quarter')], lh: [n('C3', 2, 'eighth'), n(['E3', 'G3', 'C4'], 2, 'eighth'), n(['C3', 'C4'], 4, 'quarter')] },
  ],
};

export const EXTRA_TEMPLATES: PieceTemplate[] = [
  minuetInGm,
  bachInvention1,
  bachPreludeCm,
  handelSarabande,
  mozartAllaTurca,
  mozartTwinkle,
  beethovenMoonlight,
  beethovenSonatinaG,
  clementiOp36No1,
  burgmullerArabesque,
  burgmullerBallade,
  schumannHappyFarmer,
  chopinPreludeA,
  chopinPreludeCm,
  tchaikovskyOldFrench,
  joplinEntertainer,
];
