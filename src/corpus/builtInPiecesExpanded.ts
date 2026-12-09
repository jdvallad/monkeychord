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

// 25. Beyer - Elementary Study Op. 101 No. 1 (5-key C Major, 4/4, div=2 -> 8/bar)
const beyerOp101No1: PieceTemplate = {
  id: 'beyer-op101-1',
  title: 'Elementary Method Op. 101 No. 1',
  composer: 'Ferdinand Beyer',
  difficultyLabel: 'Beginner / 5-Key C Major',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 92,
  measures: [
    { rh: seq(['C4', 'D4', 'E4', 'F4'], 2, 'quarter'), lh: [n('C3', 8, 'whole')] },
    { rh: [n('G4', 4, 'half'), n('E4', 4, 'half')], lh: [n('C3', 4, 'half'), n('G3', 4, 'half')] },
    { rh: seq(['F4', 'E4', 'D4', 'C4'], 2, 'quarter'), lh: [n('G3', 4, 'half'), n('C3', 4, 'half')] },
    { rh: [n('D4', 4, 'half'), n('C4', 4, 'half')], lh: [n('G2', 4, 'half'), n('C3', 4, 'half')] },
    { rh: seq(['E4', 'F4', 'G4', 'E4'], 2, 'quarter'), lh: [n('C3', 8, 'whole')] },
    { rh: seq(['F4', 'D4', 'E4', 'C4'], 2, 'quarter'), lh: [n('G3', 4, 'half'), n('C3', 4, 'half')] },
    { rh: seq(['D4', 'E4', 'F4', 'D4'], 2, 'quarter'), lh: [n('G3', 8, 'whole')] },
    { rh: [n('C4', 8, 'whole')], lh: [n('C3', 8, 'whole')] },
  ],
};

// 26. Beyer - Elementary Study Op. 101 No. 12 (G Major 3/4, div=2 -> 6/bar)
const beyerOp101No12: PieceTemplate = {
  id: 'beyer-op101-12',
  title: 'Elementary Waltz Study Op. 101 No. 12',
  composer: 'Ferdinand Beyer',
  difficultyLabel: 'Beginner / G Major',
  fifths: 1,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 100,
  measures: [
    { rh: seq(['G4', 'A4', 'B4'], 2, 'quarter'), lh: [n('G3', 4, 'half'), n('D3', 2, 'quarter')] },
    { rh: [n('D5', 4, 'half'), n('B4', 2, 'quarter')], lh: [n('G3', 4, 'half'), n('B3', 2, 'quarter')] },
    { rh: seq(['C5', 'B4', 'A4'], 2, 'quarter'), lh: [n('D3', 4, 'half'), n('F#3', 2, 'quarter')] },
    { rh: [n('G4', 6, 'half', { dot: true })], lh: [n('G3', 6, 'half', { dot: true })] },
    { rh: seq(['B4', 'C5', 'D5'], 2, 'quarter'), lh: [n('G3', 4, 'half'), n('D3', 2, 'quarter')] },
    { rh: seq(['C5', 'A4', 'B4'], 2, 'quarter'), lh: [n('A3', 4, 'half'), n('G3', 2, 'quarter')] },
    { rh: seq(['A4', 'B4', 'A4'], 2, 'quarter'), lh: [n('D3', 4, 'half'), n('F#3', 2, 'quarter')] },
    { rh: [n('G4', 6, 'half', { dot: true })], lh: [n('G3', 6, 'half', { dot: true })] },
  ],
};

// 27. Czerny - Practical Method Op. 599 No. 11 (C Major, 4/4, div=2 -> 8/bar)
const czernyOp599No11: PieceTemplate = {
  id: 'czerny-op599-11',
  title: 'Practical Method Op. 599 No. 11',
  composer: 'Carl Czerny',
  difficultyLabel: 'Beginner / C Major',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 96,
  measures: [
    { rh: seq(['C5', 'E5', 'G5', 'E5'], 2, 'quarter'), lh: [n(['C3', 'G3'], 8, 'whole')] },
    { rh: seq(['D5', 'F5', 'G5', 'F5'], 2, 'quarter'), lh: [n(['G2', 'G3'], 8, 'whole')] },
    { rh: seq(['E5', 'C5', 'D5', 'B4'], 2, 'quarter'), lh: [n(['C3', 'G3'], 4, 'half'), n(['G2', 'G3'], 4, 'half')] },
    { rh: [n('C5', 4, 'half'), rest(4, 'half')], lh: [n(['C3', 'E3'], 4, 'half'), rest(4, 'half')] },
    { rh: seq(['G4', 'C5', 'E5', 'G5'], 2, 'quarter'), lh: [n(['C3', 'G3'], 8, 'whole')] },
    { rh: seq(['F5', 'D5', 'B4', 'D5'], 2, 'quarter'), lh: [n(['G2', 'F3'], 8, 'whole')] },
    { rh: seq(['C5', 'E5', 'D5', 'G4'], 2, 'quarter'), lh: [n('C3', 4, 'half'), n('G2', 4, 'half')] },
    { rh: [n('C5', 8, 'whole')], lh: [n(['C3', 'E3'], 8, 'whole')] },
  ],
};

// 28. Czerny - Practical Method Op. 599 No. 19 (G Major 3/4, div=2 -> 6/bar)
const czernyOp599No19: PieceTemplate = {
  id: 'czerny-op599-19',
  title: 'Practical Method Op. 599 No. 19',
  composer: 'Carl Czerny',
  difficultyLabel: 'Beginner / 1 Sharp',
  fifths: 1,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 104,
  measures: [
    { rh: [n('G4', 2, 'quarter'), ...seq(['A4', 'B4', 'C5', 'D5'], 1, 'eighth')], lh: [n(['G3', 'B3'], 6, 'half', { dot: true })] },
    { rh: [n('B4', 4, 'half'), n('G4', 2, 'quarter')], lh: [n(['G3', 'D4'], 6, 'half', { dot: true })] },
    { rh: [n('A4', 2, 'quarter'), ...seq(['B4', 'C5', 'D5', 'C5'], 1, 'eighth')], lh: [n(['D3', 'F#3'], 6, 'half', { dot: true })] },
    { rh: [n('B4', 6, 'half', { dot: true })], lh: [n(['G3', 'D4'], 6, 'half', { dot: true })] },
    { rh: [n('D5', 2, 'quarter'), ...seq(['C5', 'B4', 'A4', 'G4'], 1, 'eighth')], lh: [n(['G3', 'B3'], 6, 'half', { dot: true })] },
    { rh: [n('F#4', 4, 'half'), n('A4', 2, 'quarter')], lh: [n(['D3', 'C4'], 6, 'half', { dot: true })] },
    { rh: seq(['G4', 'B4', 'D5'], 2, 'quarter'), lh: [n('G3', 4, 'half'), n('D3', 2, 'quarter')] },
    { rh: [n('G4', 6, 'half', { dot: true })], lh: [n(['G2', 'G3'], 6, 'half', { dot: true })] },
  ],
};

// 29. Czerny - 100 Progressive Studies Op. 139 No. 1 (C Major, 4/4, div=2 -> 8/bar)
const czernyOp139No1: PieceTemplate = {
  id: 'czerny-op139-1',
  title: '100 Progressive Studies Op. 139 No. 1',
  composer: 'Carl Czerny',
  difficultyLabel: 'Beginner / Five-Finger Flow',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 108,
  measures: [
    { rh: seq(['C5', 'D5', 'E5', 'F5', 'G5', 'F5', 'E5', 'D5'], 1, 'eighth'), lh: [n(['C3', 'E3'], 4, 'half'), n(['G3', 'E3'], 4, 'half')] },
    { rh: seq(['C5', 'E5', 'G5', 'E5', 'C5', 'E5', 'G5', 'E5'], 1, 'eighth'), lh: [n(['C3', 'G3'], 8, 'whole')] },
    { rh: seq(['D5', 'E5', 'F5', 'G5', 'F5', 'E5', 'D5', 'C5'], 1, 'eighth'), lh: [n(['G2', 'F3'], 4, 'half'), n(['G2', 'D3'], 4, 'half')] },
    { rh: [n('E5', 4, 'half'), n('C5', 4, 'half')], lh: [n(['C3', 'G3'], 8, 'whole')] },
    { rh: seq(['G5', 'F5', 'E5', 'D5', 'C5', 'D5', 'E5', 'F5'], 1, 'eighth'), lh: [n(['C3', 'E3'], 4, 'half'), n(['A2', 'E3'], 4, 'half')] },
    { rh: seq(['G5', 'E5', 'C5', 'G4', 'A4', 'B4', 'C5', 'D5'], 1, 'eighth'), lh: [n(['F3', 'A3'], 4, 'half'), n(['G3', 'B3'], 4, 'half')] },
    { rh: seq(['E5', 'C5', 'D5', 'B4'], 2, 'quarter'), lh: [n('C3', 4, 'half'), n('G2', 4, 'half')] },
    { rh: [n('C5', 8, 'whole')], lh: [n(['C3', 'G3'], 8, 'whole')] },
  ],
};

// 30. Diabelli - First Lessons Op. 125 No. 1 (4/4, div=2 -> 8/bar)
const diabelliOp125No1: PieceTemplate = {
  id: 'diabelli-op125-1',
  title: 'First Lessons Op. 125 No. 1',
  composer: 'Anton Diabelli',
  difficultyLabel: 'Beginner / Stationary 5-Key',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 94,
  measures: [
    { rh: [n('C4', 4, 'half'), n('E4', 4, 'half')], lh: seq(['C3', 'G3', 'E3', 'G3'], 2, 'quarter') },
    { rh: [n('G4', 4, 'half'), n('E4', 4, 'half')], lh: seq(['C3', 'G3', 'E3', 'G3'], 2, 'quarter') },
    { rh: seq(['F4', 'D4', 'E4', 'C4'], 2, 'quarter'), lh: seq(['G2', 'G3', 'C3', 'G3'], 2, 'quarter') },
    { rh: [n('D4', 8, 'whole')], lh: [n('G2', 4, 'half'), n('G3', 4, 'half')] },
    { rh: [n('E4', 4, 'half'), n('G4', 4, 'half')], lh: seq(['C3', 'G3', 'E3', 'G3'], 2, 'quarter') },
    { rh: seq(['F4', 'E4', 'D4', 'C4'], 2, 'quarter'), lh: seq(['F3', 'C3', 'G2', 'G3'], 2, 'quarter') },
    { rh: [n('D4', 4, 'half'), n('E4', 2, 'quarter'), n('D4', 2, 'quarter')], lh: [n('G2', 4, 'half'), n('G3', 4, 'half')] },
    { rh: [n('C4', 8, 'whole')], lh: [n('C3', 8, 'whole')] },
  ],
};

// 31. Gurlitt - Morning Song Op. 117 No. 1 (F Major, 4/4, div=2 -> 8/bar)
const gurlittOp117No1: PieceTemplate = {
  id: 'gurlitt-op117-1',
  title: 'Morning Song Op. 117 No. 1',
  composer: 'Cornelius Gurlitt',
  difficultyLabel: 'Beginner / 1 Flat',
  fifths: -1,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 96,
  measures: [
    { rh: seq(['F4', 'G4', 'A4', 'Bb4'], 2, 'quarter'), lh: [n('F3', 4, 'half'), n('C4', 4, 'half')] },
    { rh: [n('C5', 4, 'half'), n('A4', 4, 'half')], lh: [n('F3', 4, 'half'), n('C4', 4, 'half')] },
    { rh: seq(['Bb4', 'A4', 'G4', 'F4'], 2, 'quarter'), lh: [n('C3', 4, 'half'), n('G3', 4, 'half')] },
    { rh: [n('G4', 8, 'whole')], lh: [n('C3', 4, 'half'), n('C4', 4, 'half')] },
    { rh: seq(['A4', 'Bb4', 'C5', 'A4'], 2, 'quarter'), lh: [n('F3', 4, 'half'), n('C4', 4, 'half')] },
    { rh: seq(['Bb4', 'G4', 'A4', 'F4'], 2, 'quarter'), lh: [n('Bb2', 4, 'half'), n('F3', 4, 'half')] },
    { rh: seq(['G4', 'A4', 'G4', 'E4'], 2, 'quarter'), lh: [n('C3', 4, 'half'), n('C4', 4, 'half')] },
    { rh: [n('F4', 8, 'whole')], lh: [n('F3', 8, 'whole')] },
  ],
};

// 32. Bartok - Five-Finger Folk Study (C Major 4/4, div=2 -> 8/bar)
const bartokMikroStyle: PieceTemplate = {
  id: 'bartok-mikro-style',
  title: 'Five-Finger Parallel Folk Etude',
  composer: 'Béla Bartók (Study)',
  difficultyLabel: 'Beginner / Parallel Hands',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 90,
  measures: [
    { rh: [n('C4', 2, 'quarter'), n('D4', 2, 'quarter'), n('E4', 4, 'half')], lh: [n('C3', 2, 'quarter'), n('D3', 2, 'quarter'), n('E3', 4, 'half')] },
    { rh: [n('E4', 2, 'quarter'), n('D4', 2, 'quarter'), n('C4', 4, 'half')], lh: [n('E3', 2, 'quarter'), n('D3', 2, 'quarter'), n('C3', 4, 'half')] },
    { rh: seq(['D4', 'E4', 'F4', 'G4'], 2, 'quarter'), lh: seq(['D3', 'E3', 'F3', 'G3'], 2, 'quarter') },
    { rh: [n('F4', 4, 'half'), n('E4', 4, 'half')], lh: [n('F3', 4, 'half'), n('E3', 4, 'half')] },
    { rh: seq(['G4', 'F4', 'E4', 'D4'], 2, 'quarter'), lh: seq(['G3', 'F3', 'E3', 'D3'], 2, 'quarter') },
    { rh: seq(['E4', 'F4', 'D4', 'E4'], 2, 'quarter'), lh: seq(['E3', 'F3', 'D3', 'E3'], 2, 'quarter') },
    { rh: [n('D4', 4, 'half'), n('C4', 4, 'half')], lh: [n('D3', 4, 'half'), n('C3', 4, 'half')] },
    { rh: [n('C4', 8, 'whole')], lh: [n('C3', 8, 'whole')] },
  ],
};

// 33. Kabalevsky - Little Melody (A Minor 2/4, div=2 -> 4/bar)
const kabalevskyOp39No1: PieceTemplate = {
  id: 'kabalevsky-op39-1',
  title: 'Little Melody (Op. 39 Style)',
  composer: 'Dmitri Kabalevsky',
  difficultyLabel: 'Beginner / A Minor',
  fifths: 0,
  mode: 'minor',
  beats: 2,
  beatType: 4,
  divisions: 2,
  nativeBpm: 98,
  measures: [
    { rh: [n('E4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n(['A3', 'C4'], 4, 'half')] },
    { rh: [n('B4', 1, 'eighth'), n('C5', 1, 'eighth'), n('A4', 2, 'quarter')], lh: [n(['A3', 'C4'], 4, 'half')] },
    { rh: [n('B4', 2, 'quarter'), n('G#4', 2, 'quarter')], lh: [n(['E3', 'B3'], 4, 'half')] },
    { rh: [n('A4', 4, 'half')], lh: [n(['A3', 'C4'], 4, 'half')] },
    { rh: [n('C5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n(['F3', 'A3'], 4, 'half')] },
    { rh: [n('E5', 1, 'eighth'), n('D5', 1, 'eighth'), n('C5', 2, 'quarter')], lh: [n(['A3', 'C4'], 4, 'half')] },
    { rh: [n('B4', 2, 'quarter'), n('G#4', 2, 'quarter')], lh: [n(['E3', 'D4'], 4, 'half')] },
    { rh: [n('A4', 4, 'half')], lh: [n('A3', 4, 'half')] },
  ],
};

// 34. C.P.E. Bach - March in D Major (BWV Anh. 122), 4/4, div=2 -> 8/bar
const bachMarchD: PieceTemplate = {
  id: 'bach-march-d',
  title: 'March in D Major (BWV Anh. 122)',
  composer: 'C.P.E. Bach / J.S. Bach',
  difficultyLabel: 'Easy-Int / 2 Sharps',
  fifths: 2,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: [n('D4', 2, 'quarter'), n('F#4', 1, 'eighth'), n('G4', 1, 'eighth'), n('A4', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('D3', 4, 'half'), n('F#3', 2, 'quarter'), n('D3', 2, 'quarter')] },
    { rh: [n('F#5', 4, 'half'), n('D5', 4, 'half')], lh: [n('D3', 4, 'half'), n('D4', 4, 'half')] },
    { rh: [n('E5', 2, 'quarter'), n('C#5', 1, 'eighth'), n('D5', 1, 'eighth'), n('E5', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n('A3', 4, 'half'), n('C#3', 2, 'quarter'), n('A2', 2, 'quarter')] },
    { rh: [n('D5', 4, 'half'), rest(4, 'half')], lh: [n('D3', 4, 'half'), n('D2', 4, 'half')] },
    { rh: [n('B4', 2, 'quarter'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 2, 'quarter'), n('G5', 2, 'quarter')], lh: [n('G3', 4, 'half'), n('B3', 4, 'half')] },
    { rh: [n('F#5', 2, 'quarter'), n('D5', 2, 'quarter'), n('E5', 2, 'quarter'), n('C#5', 2, 'quarter')], lh: [n('A3', 4, 'half'), n('A2', 4, 'half')] },
    { rh: seq(['D5', 'A4', 'F#4', 'A4'], 2, 'quarter'), lh: [n('D3', 4, 'half'), n('A2', 4, 'half')] },
    { rh: [n('D4', 4, 'half'), rest(4, 'half')], lh: [n('D3', 4, 'half'), rest(4, 'half')] },
  ],
};

// 35. Polonaise in G Minor (BWV Anh. 119), 3/4, div=2 -> 6/bar
const bachPolonaiseGm: PieceTemplate = {
  id: 'bach-polonaise-gm',
  title: 'Polonaise in G Minor (BWV Anh. 119)',
  composer: 'J.S. Bach Notebook',
  difficultyLabel: 'Intermediate / 2 Flats',
  fifths: -2,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 94,
  measures: [
    { rh: [n('Bb4', 2, 'quarter'), n('D5', 1, 'eighth'), n('C5', 1, 'eighth'), n('Bb4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('G3', 2, 'quarter'), n('Bb3', 2, 'quarter'), n('G3', 2, 'quarter')] },
    { rh: [n('G4', 2, 'quarter'), n('D5', 2, 'quarter'), n('G5', 2, 'quarter')], lh: [n('Bb3', 2, 'quarter'), n('G3', 2, 'quarter'), n('D3', 2, 'quarter')] },
    { rh: [n('F#5', 2, 'quarter'), n('G5', 1, 'eighth'), n('F#5', 1, 'eighth'), n('E5', 1, 'eighth'), n('D5', 1, 'eighth')], lh: [n('A3', 2, 'quarter'), n('D3', 4, 'half')] },
    { rh: [n('D5', 4, 'half'), rest(2, 'quarter')], lh: [n('G3', 2, 'quarter'), n('D3', 2, 'quarter'), n('G2', 2, 'quarter')] },
    { rh: [n('C5', 2, 'quarter'), n('Eb5', 1, 'eighth'), n('D5', 1, 'eighth'), n('C5', 1, 'eighth'), n('Bb4', 1, 'eighth')], lh: [n('C3', 2, 'quarter'), n('Eb3', 2, 'quarter'), n('C3', 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), n('C5', 1, 'eighth'), n('Bb4', 1, 'eighth'), n('A4', 1, 'eighth'), n('G4', 1, 'eighth')], lh: [n('F3', 2, 'quarter'), n('D3', 4, 'half')] },
    { rh: [n('F#4', 2, 'quarter'), n('G4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n('D3', 4, 'half'), n('C3', 2, 'quarter')] },
    { rh: [n('G4', 6, 'half', { dot: true })], lh: [n('G2', 6, 'half', { dot: true })] },
  ],
};

// 36. Little Prelude in D Minor (BWV 926), 3/4, div=2 -> 6/bar
const bachPreludeDm: PieceTemplate = {
  id: 'bach-prelude-dm',
  title: 'Little Prelude in D Minor (BWV 926)',
  composer: 'J.S. Bach',
  difficultyLabel: 'Intermediate / Broken Triad Arpeggios',
  fifths: -1,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: seq(['D4', 'F4', 'A4', 'F4', 'D5', 'A4'], 1, 'eighth'), lh: [n('D3', 4, 'half'), n('D3', 2, 'quarter')] },
    { rh: seq(['D4', 'G4', 'Bb4', 'G4', 'D5', 'Bb4'], 1, 'eighth'), lh: [n('D3', 4, 'half'), n('D3', 2, 'quarter')] },
    { rh: seq(['C#4', 'E4', 'A4', 'E4', 'C#5', 'A4'], 1, 'eighth'), lh: [n('D3', 4, 'half'), n('C#3', 2, 'quarter')] },
    { rh: seq(['D4', 'F4', 'A4', 'F4', 'D5', 'A4'], 1, 'eighth'), lh: [n('D3', 4, 'half'), n('F3', 2, 'quarter')] },
    { rh: seq(['F4', 'A4', 'C5', 'A4', 'F5', 'C5'], 1, 'eighth'), lh: [n('A3', 4, 'half'), n('F3', 2, 'quarter')] },
    { rh: seq(['E4', 'G4', 'Bb4', 'G4', 'E5', 'Bb4'], 1, 'eighth'), lh: [n('G3', 4, 'half'), n('C3', 2, 'quarter')] },
    { rh: seq(['E4', 'A4', 'C#5', 'A4', 'E5', 'C#5'], 1, 'eighth'), lh: [n('A2', 4, 'half'), n('A3', 2, 'quarter')] },
    { rh: [n(['D4', 'F4', 'A4'], 6, 'half', { dot: true })], lh: [n('D3', 6, 'half', { dot: true })] },
  ],
};

// 37. Air on the G String (Theme Arr. G Major, 4/4, div=4 -> 16/bar)
const bachAirG: PieceTemplate = {
  id: 'bach-air-g',
  title: 'Air in G Major (Theme Arr.)',
  composer: 'J.S. Bach',
  difficultyLabel: 'Intermediate / Cantabile',
  fifths: 1,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 66,
  measures: [
    { rh: [n('B4', 16, 'whole')], lh: [n('G3', 4, 'quarter'), n('G2', 4, 'quarter'), n('F#3', 4, 'quarter'), n('D3', 4, 'quarter')] },
    { rh: [n('B4', 4, 'quarter'), ...seq(['E5', 'C5', 'A4', 'G4', 'F#4'], 2, 'eighth'), n('G4', 2, 'eighth')], lh: [n('E3', 4, 'quarter'), n('E2', 4, 'quarter'), n('D3', 4, 'quarter'), n('C3', 4, 'quarter')] },
    { rh: [n('A4', 8, 'half'), n('D5', 4, 'quarter'), n('B4', 4, 'quarter')], lh: [n('B2', 4, 'quarter'), n('G2', 4, 'quarter'), n('C3', 4, 'quarter'), n('D3', 4, 'quarter')] },
    { rh: [n('G4', 16, 'whole')], lh: [n('G2', 8, 'half'), n('D3', 8, 'half')] },
    { rh: [n('D5', 16, 'whole')], lh: [n('B2', 4, 'quarter'), n('B3', 4, 'quarter'), n('A3', 4, 'quarter'), n('F#3', 4, 'quarter')] },
    { rh: [n('D5', 4, 'quarter'), n('E5', 4, 'quarter'), n('C5', 4, 'quarter'), n('A4', 4, 'quarter')], lh: [n('G3', 4, 'quarter'), n('E3', 4, 'quarter'), n('A3', 4, 'quarter'), n('D3', 4, 'quarter')] },
    { rh: [n('B4', 4, 'quarter'), n('G4', 4, 'quarter'), n('A4', 4, 'quarter'), n('F#4', 4, 'quarter')], lh: [n('G3', 4, 'quarter'), n('B2', 4, 'quarter'), n('D3', 8, 'half')] },
    { rh: [n('G4', 16, 'whole')], lh: [n('G2', 16, 'whole')] },
  ],
};

// 38. Pachelbel - Canon in D Major (Piano Theme), 4/4, div=2 -> 8/bar
const pachelbelCanonD: PieceTemplate = {
  id: 'pachelbel-canon-d',
  title: 'Canon in D Major (Theme)',
  composer: 'Johann Pachelbel',
  difficultyLabel: 'Easy-Int / Ground Bass',
  fifths: 2,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 72,
  measures: [
    { rh: [n('F#5', 4, 'half'), n('E5', 4, 'half')], lh: [n('D3', 4, 'half'), n('A2', 4, 'half')] },
    { rh: [n('D5', 4, 'half'), n('C#5', 4, 'half')], lh: [n('B2', 4, 'half'), n('F#2', 4, 'half')] },
    { rh: [n('B4', 4, 'half'), n('A4', 4, 'half')], lh: [n('G2', 4, 'half'), n('D3', 4, 'half')] },
    { rh: [n('B4', 4, 'half'), n('C#5', 4, 'half')], lh: [n('G2', 4, 'half'), n('A2', 4, 'half')] },
    { rh: seq(['D5', 'C#5', 'B4', 'A4'], 2, 'quarter'), lh: [n('D3', 4, 'half'), n('A2', 4, 'half')] },
    { rh: seq(['G4', 'F#4', 'G4', 'E4'], 2, 'quarter'), lh: [n('B2', 4, 'half'), n('F#2', 4, 'half')] },
    { rh: seq(['D4', 'F#4', 'A4', 'G4'], 2, 'quarter'), lh: [n('G2', 4, 'half'), n('D3', 4, 'half')] },
    { rh: [n('F#4', 4, 'half'), n('E4', 4, 'half')], lh: [n('G2', 4, 'half'), n('A2', 4, 'half')] },
  ],
};

// 39. Jeremiah Clarke - Prince of Denmark's March (D Major, 4/4, div=2 -> 8/bar)
const clarkePrinceDenmark: PieceTemplate = {
  id: 'clarke-prince-denmark',
  title: "Prince of Denmark's March",
  composer: 'Jeremiah Clarke',
  difficultyLabel: 'Easy-Int / Baroque March',
  fifths: 2,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 100,
  measures: [
    { rh: [n('A4', 4, 'half'), n('D5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('D3', 4, 'half'), n('F#3', 4, 'half')] },
    { rh: [n('E5', 2, 'quarter'), n('C#5', 2, 'quarter'), n('D5', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n('G3', 4, 'half'), n('A3', 4, 'half')] },
    { rh: [n('B4', 2, 'quarter'), n('G4', 2, 'quarter'), n('A4', 4, 'half')], lh: [n('G3', 4, 'half'), n('F#3', 4, 'half')] },
    { rh: [n('E4', 8, 'whole')], lh: [n('A2', 8, 'whole')] },
    { rh: [n('A4', 4, 'half'), n('D5', 2, 'quarter'), n('F#5', 2, 'quarter')], lh: [n('D3', 4, 'half'), n('F#3', 4, 'half')] },
    { rh: [n('E5', 2, 'quarter'), n('D5', 2, 'quarter'), n('C#5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('G3', 4, 'half'), n('A3', 4, 'half')] },
    { rh: [n('E5', 2, 'quarter'), n('A4', 2, 'quarter'), n('C#5', 2, 'quarter'), n('E5', 2, 'quarter')], lh: [n('A2', 4, 'half'), n('A3', 4, 'half')] },
    { rh: [n('D5', 8, 'whole')], lh: [n('D3', 8, 'whole')] },
  ],
};

// 40. Vivaldi - Spring Theme (E Major, 4/4, div=2 -> 8/bar)
const vivaldiSpring: PieceTemplate = {
  id: 'vivaldi-spring',
  title: 'The Four Seasons: Spring (Theme)',
  composer: 'Antonio Vivaldi',
  difficultyLabel: 'Intermediate / 4 Sharps',
  fifths: 4,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: [n('E4', 2, 'quarter'), n('G#4', 2, 'quarter'), n('G#4', 2, 'quarter'), n('G#4', 2, 'quarter')], lh: [n('E3', 4, 'half'), n('B3', 4, 'half')] },
    { rh: [n('F#4', 1, 'eighth'), n('E4', 1, 'eighth'), n('B4', 4, 'half'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('E3', 4, 'half'), n('G#3', 4, 'half')] },
    { rh: [n('G#4', 2, 'quarter'), n('G#4', 2, 'quarter'), n('G#4', 2, 'quarter'), n('F#4', 1, 'eighth'), n('E4', 1, 'eighth')], lh: [n('E3', 4, 'half'), n('B3', 4, 'half')] },
    { rh: [n('B4', 4, 'half'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth'), n('G#4', 2, 'quarter')], lh: [n('E3', 4, 'half'), n('E2', 4, 'half')] },
    { rh: [n('A4', 1, 'eighth'), n('B4', 1, 'eighth'), n('C#5', 2, 'quarter'), n('B4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n('A3', 4, 'half'), n('E3', 4, 'half')] },
    { rh: [n('G#4', 4, 'half'), n('F#4', 4, 'half')], lh: [n('B2', 4, 'half'), n('B3', 4, 'half')] },
    { rh: [n('E4', 2, 'quarter'), n('G#4', 2, 'quarter'), n('F#4', 2, 'quarter'), n('D#4', 2, 'quarter')], lh: [n('E3', 4, 'half'), n('B2', 4, 'half')] },
    { rh: [n('E4', 8, 'whole')], lh: [n('E3', 8, 'whole')] },
  ],
};

// 41. Scarlatti - Aria in D Minor (K. 32), 3/4, div=2 -> 6/bar
const scarlattiK32: PieceTemplate = {
  id: 'scarlatti-k32',
  title: 'Aria / Sonata in D Minor (K. 32)',
  composer: 'Domenico Scarlatti',
  difficultyLabel: 'Intermediate / D Minor',
  fifths: -1,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 92,
  measures: [
    { rh: [n('A4', 2, 'quarter'), n('D5', 2, 'quarter'), n('F5', 2, 'quarter')], lh: [n('D3', 4, 'half'), n('F3', 2, 'quarter')] },
    { rh: [n('E5', 4, 'half'), n('A4', 2, 'quarter')], lh: [n('A3', 4, 'half'), n('C#3', 2, 'quarter')] },
    { rh: [n('Bb4', 2, 'quarter'), n('G4', 2, 'quarter'), n('E4', 2, 'quarter')], lh: [n('G3', 4, 'half'), n('Bb2', 2, 'quarter')] },
    { rh: [n('F4', 4, 'half'), n('D4', 2, 'quarter')], lh: [n('D3', 6, 'half', { dot: true })] },
    { rh: [n('A4', 2, 'quarter'), n('C5', 2, 'quarter'), n('F5', 2, 'quarter')], lh: [n('F3', 4, 'half'), n('A2', 2, 'quarter')] },
    { rh: [n('D5', 2, 'quarter'), n('Bb4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n('Bb2', 4, 'half'), n('G2', 2, 'quarter')] },
    { rh: [n('E4', 2, 'quarter'), n('A4', 2, 'quarter'), n('C#5', 2, 'quarter')], lh: [n('A2', 4, 'half'), n('A3', 2, 'quarter')] },
    { rh: [n('D5', 6, 'half', { dot: true })], lh: [n('D3', 6, 'half', { dot: true })] },
  ],
};

// 42. Mozart - Eine kleine Nachtmusik (K. 525 Opening), G Major, 4/4, div=2 -> 8/bar
const mozartEineKleine: PieceTemplate = {
  id: 'mozart-eine-kleine',
  title: 'Eine kleine Nachtmusik (K. 525)',
  composer: 'W.A. Mozart',
  difficultyLabel: 'Intermediate / G Major',
  fifths: 1,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 120,
  measures: [
    { rh: [n('G4', 2, 'quarter'), rest(1, 'eighth'), n('D4', 1, 'eighth'), n('G4', 2, 'quarter'), rest(1, 'eighth'), n('D4', 1, 'eighth')], lh: [n('G3', 2, 'quarter'), rest(1, 'eighth'), n('D3', 1, 'eighth'), n('G3', 2, 'quarter'), rest(1, 'eighth'), n('D3', 1, 'eighth')] },
    { rh: seq(['G4', 'D4', 'G4', 'B4'], 1, 'eighth').concat([n('D5', 2, 'quarter'), rest(2, 'quarter')]), lh: seq(['G3', 'D3', 'G3', 'B3'], 1, 'eighth').concat([n('D4', 2, 'quarter'), rest(2, 'quarter')]) },
    { rh: [n('C5', 2, 'quarter'), rest(1, 'eighth'), n('A4', 1, 'eighth'), n('C5', 2, 'quarter'), rest(1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('C4', 2, 'quarter'), rest(1, 'eighth'), n('A3', 1, 'eighth'), n('C4', 2, 'quarter'), rest(1, 'eighth'), n('A3', 1, 'eighth')] },
    { rh: seq(['C5', 'A4', 'F#4', 'A4'], 1, 'eighth').concat([n('D4', 2, 'quarter'), rest(2, 'quarter')]), lh: seq(['C4', 'A3', 'F#3', 'A3'], 1, 'eighth').concat([n('D3', 2, 'quarter'), rest(2, 'quarter')]) },
    { rh: seq(['G4', 'B4', 'D5', 'B4'], 2, 'quarter'), lh: [n(['G3', 'B3'], 4, 'half'), n(['G3', 'D4'], 4, 'half')] },
    { rh: seq(['E5', 'C5', 'A4', 'C5'], 2, 'quarter'), lh: [n(['C3', 'G3'], 4, 'half'), n(['A2', 'A3'], 4, 'half')] },
    { rh: seq(['D5', 'B4', 'A4', 'F#4'], 2, 'quarter'), lh: [n(['D3', 'G3'], 4, 'half'), n(['D3', 'C4'], 4, 'half')] },
    { rh: [n('G4', 4, 'half'), rest(4, 'half')], lh: [n(['G2', 'G3'], 4, 'half'), rest(4, 'half')] },
  ],
};

// 43. Haydn - Symphony No. 94 "Surprise" Theme (C Major, 2/4, div=2 -> 4/bar)
const haydnSurprise: PieceTemplate = {
  id: 'haydn-surprise',
  title: 'Symphony No. 94 "Surprise" Theme',
  composer: 'Joseph Haydn',
  difficultyLabel: 'Beginner / Classical 2/4',
  fifths: 0,
  mode: 'major',
  beats: 2,
  beatType: 4,
  divisions: 2,
  nativeBpm: 92,
  measures: [
    { rh: seq(['C4', 'C4', 'E4', 'E4'], 1, 'eighth'), lh: [n('C3', 2, 'quarter'), n('G3', 2, 'quarter')] },
    { rh: [n('G4', 1, 'eighth'), n('G4', 1, 'eighth'), n('E4', 2, 'quarter')], lh: [n('C3', 2, 'quarter'), n('G3', 2, 'quarter')] },
    { rh: seq(['F4', 'F4', 'D4', 'D4'], 1, 'eighth'), lh: [n('D3', 2, 'quarter'), n('G3', 2, 'quarter')] },
    { rh: [n('B4', 1, 'eighth'), n('B4', 1, 'eighth'), n('G4', 2, 'quarter')], lh: [n('G2', 4, 'half')] },
    { rh: seq(['C5', 'C5', 'G4', 'G4'], 1, 'eighth'), lh: [n('C3', 2, 'quarter'), n('E3', 2, 'quarter')] },
    { rh: [n('A4', 1, 'eighth'), n('A4', 1, 'eighth'), n('F4', 2, 'quarter')], lh: [n('F3', 2, 'quarter'), n('D3', 2, 'quarter')] },
    { rh: seq(['E4', 'E4', 'D4', 'D4'], 1, 'eighth'), lh: [n('G3', 2, 'quarter'), n('G2', 2, 'quarter')] },
    { rh: [n('C4', 2, 'quarter'), rest(2, 'quarter')], lh: [n('C3', 2, 'quarter'), rest(2, 'quarter')] },
  ],
};

// 44. Beethoven - Ode to Joy (C Major 4/4, div=2 -> 8/bar)
const beethovenOdeJoy: PieceTemplate = {
  id: 'beethoven-ode-joy',
  title: 'Ode to Joy (9th Symphony Theme)',
  composer: 'L. van Beethoven',
  difficultyLabel: 'Beginner / 5-Key Classic',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 108,
  measures: [
    { rh: seq(['E4', 'E4', 'F4', 'G4'], 2, 'quarter'), lh: [n(['C3', 'G3'], 8, 'whole')] },
    { rh: seq(['G4', 'F4', 'E4', 'D4'], 2, 'quarter'), lh: [n(['G2', 'G3'], 8, 'whole')] },
    { rh: seq(['C4', 'C4', 'D4', 'E4'], 2, 'quarter'), lh: [n(['C3', 'G3'], 8, 'whole')] },
    { rh: [n('E4', 3, 'quarter', { dot: true }), n('D4', 1, 'eighth'), n('D4', 4, 'half')], lh: [n(['G2', 'G3'], 8, 'whole')] },
    { rh: seq(['E4', 'E4', 'F4', 'G4'], 2, 'quarter'), lh: [n(['C3', 'G3'], 8, 'whole')] },
    { rh: seq(['G4', 'F4', 'E4', 'D4'], 2, 'quarter'), lh: [n(['G2', 'B3'], 8, 'whole')] },
    { rh: seq(['C4', 'C4', 'D4', 'E4'], 2, 'quarter'), lh: [n(['C3', 'G3'], 4, 'half'), n(['G2', 'G3'], 4, 'half')] },
    { rh: [n('D4', 3, 'quarter', { dot: true }), n('C4', 1, 'eighth'), n('C4', 4, 'half')], lh: [n(['C3', 'G3'], 8, 'whole')] },
  ],
};

// 45. Beethoven - Ecossaise in G Major (WoO 23), 2/4, div=2 -> 4/bar
const beethovenEcossaiseG: PieceTemplate = {
  id: 'beethoven-ecossaise-g',
  title: 'Écossaise in G Major (WoO 23)',
  composer: 'L. van Beethoven',
  difficultyLabel: 'Easy-Int / Lively Dance',
  fifths: 1,
  mode: 'major',
  beats: 2,
  beatType: 4,
  divisions: 2,
  nativeBpm: 118,
  measures: [
    { rh: seq(['G4', 'B4', 'D5', 'B4'], 1, 'eighth'), lh: [n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter')] },
    { rh: seq(['C5', 'A4', 'B4', 'G4'], 1, 'eighth'), lh: [n('D3', 2, 'quarter'), n(['F#3', 'C4'], 2, 'quarter')] },
    { rh: seq(['D5', 'B4', 'G4', 'B4'], 1, 'eighth'), lh: [n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), rest(2, 'quarter')], lh: [n('D3', 2, 'quarter'), rest(2, 'quarter')] },
    { rh: seq(['G4', 'B4', 'D5', 'G5'], 1, 'eighth'), lh: [n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter')] },
    { rh: seq(['F#5', 'E5', 'D5', 'C5'], 1, 'eighth'), lh: [n('C3', 2, 'quarter'), n('A2', 2, 'quarter')] },
    { rh: seq(['B4', 'G4', 'A4', 'F#4'], 1, 'eighth'), lh: [n('D3', 2, 'quarter'), n('D2', 2, 'quarter')] },
    { rh: [n('G4', 2, 'quarter'), rest(2, 'quarter')], lh: [n('G2', 2, 'quarter'), rest(2, 'quarter')] },
  ],
};

// 46. Kuhlau - Sonatina in C Major (Op. 20 No. 1), 4/4, div=2 -> 8/bar
const kuhlauSonatinaC: PieceTemplate = {
  id: 'kuhlau-sonatina-c',
  title: 'Sonatina in C Major (Op. 20 No. 1)',
  composer: 'Friedrich Kuhlau',
  difficultyLabel: 'Intermediate / Classical Sonatina',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: [n('E5', 4, 'half'), n('C5', 4, 'half')], lh: seq(['C4', 'G4', 'E4', 'G4', 'C4', 'G4', 'E4', 'G4'], 1, 'eighth') },
    { rh: [n('G4', 4, 'half'), rest(2, 'quarter'), n('C5', 2, 'quarter')], lh: seq(['C4', 'G4', 'E4', 'G4', 'C4', 'G4', 'E4', 'G4'], 1, 'eighth') },
    { rh: seq(['B4', 'C5', 'D5', 'B4'], 2, 'quarter'), lh: seq(['D4', 'G4', 'F4', 'G4', 'D4', 'G4', 'F4', 'G4'], 1, 'eighth') },
    { rh: [n('C5', 4, 'half'), rest(4, 'half')], lh: [n('E4', 4, 'half'), rest(4, 'half')] },
    { rh: seq(['G5', 'E5', 'C5', 'E5'], 2, 'quarter'), lh: [n(['C3', 'E3', 'G3'], 8, 'whole')] },
    { rh: seq(['F5', 'D5', 'B4', 'D5'], 2, 'quarter'), lh: [n(['G2', 'D3', 'G3'], 8, 'whole')] },
    { rh: seq(['E5', 'C5', 'D5', 'B4'], 2, 'quarter'), lh: [n('C3', 4, 'half'), n('G2', 4, 'half')] },
    { rh: [n('C5', 8, 'whole')], lh: [n('C3', 8, 'whole')] },
  ],
};

// 47. Brahms - Lullaby (Wiegenlied Op. 49 No. 4, F Major, 3/4, div=2 -> 6/bar)
const brahmsLullaby: PieceTemplate = {
  id: 'brahms-lullaby',
  title: 'Wiegenlied / Lullaby (Op. 49 No. 4)',
  composer: 'Johannes Brahms',
  difficultyLabel: 'Easy-Int / 1 Flat',
  fifths: -1,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 76,
  measures: [
    { rh: [rest(4, 'half'), n('A4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('F3', 6, 'half', { dot: true })] },
    { rh: [n('C5', 4, 'half'), n('A4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('F3', 2, 'quarter'), n(['A3', 'C4'], 4, 'half')] },
    { rh: [n('C5', 4, 'half'), n('A4', 1, 'eighth'), n('C5', 1, 'eighth')], lh: [n('F3', 2, 'quarter'), n(['A3', 'C4'], 4, 'half')] },
    { rh: [n('F5', 2, 'quarter'), n('E5', 2, 'quarter'), n('D5', 1, 'eighth'), n('D5', 1, 'eighth')], lh: [n('Bb2', 2, 'quarter'), n(['F3', 'Bb3'], 4, 'half')] },
    { rh: [n('C5', 4, 'half'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('C3', 2, 'quarter'), n(['G3', 'Bb3'], 4, 'half')] },
    { rh: [n('Bb4', 2, 'quarter'), n('G4', 2, 'quarter'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('C3', 2, 'quarter'), n(['E3', 'Bb3'], 4, 'half')] },
    { rh: [n('Bb4', 4, 'half'), n('G4', 1, 'eighth'), n('Bb4', 1, 'eighth')], lh: [n('C3', 2, 'quarter'), n(['G3', 'Bb3'], 4, 'half')] },
    { rh: [n('A4', 6, 'half', { dot: true })], lh: [n('F3', 6, 'half', { dot: true })] },
  ],
};

// 48. Schubert - Waltz in B Minor (Op. 18 No. 6), 3/4, div=2 -> 6/bar
const schubertWaltzBm: PieceTemplate = {
  id: 'schubert-waltz-bm',
  title: 'Waltz in B Minor (Op. 18 No. 6)',
  composer: 'Franz Schubert',
  difficultyLabel: 'Intermediate / B Minor',
  fifths: 2,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: [n('F#4', 2, 'quarter'), n('B4', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('B2', 2, 'quarter'), n(['D3', 'F#3'], 2, 'quarter'), n(['D3', 'F#3'], 2, 'quarter')] },
    { rh: [n('C#5', 4, 'half'), n('B4', 2, 'quarter')], lh: [n('F#2', 2, 'quarter'), n(['E3', 'A#3'], 2, 'quarter'), n(['E3', 'A#3'], 2, 'quarter')] },
    { rh: [n('D5', 2, 'quarter'), n('E5', 2, 'quarter'), n('F#5', 2, 'quarter')], lh: [n('B2', 2, 'quarter'), n(['D3', 'F#3'], 2, 'quarter'), n(['D3', 'F#3'], 2, 'quarter')] },
    { rh: [n('D5', 6, 'half', { dot: true })], lh: [n('G2', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter')] },
    { rh: [n('E5', 2, 'quarter'), n('C#5', 2, 'quarter'), n('A#4', 2, 'quarter')], lh: [n('F#2', 2, 'quarter'), n(['C#3', 'F#3'], 2, 'quarter'), n(['C#3', 'F#3'], 2, 'quarter')] },
    { rh: [n('B4', 2, 'quarter'), n('D5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: [n('B2', 2, 'quarter'), n(['D3', 'F#3'], 2, 'quarter'), n(['D3', 'F#3'], 2, 'quarter')] },
    { rh: [n('C#5', 2, 'quarter'), n('A#4', 2, 'quarter'), n('F#4', 2, 'quarter')], lh: [n('F#2', 2, 'quarter'), n(['E3', 'F#3'], 4, 'half')] },
    { rh: [n('B4', 6, 'half', { dot: true })], lh: [n('B2', 6, 'half', { dot: true })] },
  ],
};

// 49. Edvard Grieg - Morning Mood (Peer Gynt Op. 46, E Major, 3/4, div=2 -> 6/bar)
const griegMorning: PieceTemplate = {
  id: 'grieg-morning',
  title: 'Morning Mood (Peer Gynt Op. 46)',
  composer: 'Edvard Grieg',
  difficultyLabel: 'Beginner-Int / Pentatonic E Major',
  fifths: 4,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 92,
  measures: [
    { rh: seq(['B4', 'G#4', 'F#4', 'E4', 'F#4', 'G#4'], 1, 'eighth'), lh: [n(['E3', 'B3'], 6, 'half', { dot: true })] },
    { rh: seq(['B4', 'G#4', 'F#4', 'E4', 'F#4', 'G#4'], 1, 'eighth'), lh: [n(['E3', 'B3'], 6, 'half', { dot: true })] },
    { rh: [n('B4', 1, 'eighth'), n('G#4', 1, 'eighth'), n('B4', 1, 'eighth'), n('C#5', 1, 'eighth'), n('G#4', 1, 'eighth'), n('C#5', 1, 'eighth')], lh: [n(['E3', 'C#4'], 6, 'half', { dot: true })] },
    { rh: [n('B4', 4, 'half'), n('G#4', 2, 'quarter')], lh: [n(['E3', 'B3'], 6, 'half', { dot: true })] },
    { rh: seq(['B4', 'G#4', 'F#4', 'E4', 'F#4', 'G#4'], 1, 'eighth'), lh: [n(['E3', 'B3'], 6, 'half', { dot: true })] },
    { rh: [n('C#5', 2, 'quarter'), n('E5', 2, 'quarter'), n('G#5', 2, 'quarter')], lh: [n(['A2', 'E3'], 6, 'half', { dot: true })] },
    { rh: [n('F#5', 2, 'quarter'), n('D#5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: [n(['B2', 'F#3'], 6, 'half', { dot: true })] },
    { rh: [n('E5', 6, 'half', { dot: true })], lh: [n(['E3', 'G#3'], 6, 'half', { dot: true })] },
  ],
};

// 50. Claude Debussy - Arabesque No. 1 (Opening Theme, E Major, 4/4, div=4 -> 16/bar)
const debussyArabesque1: PieceTemplate = {
  id: 'debussy-arabesque-1',
  title: 'Arabesque No. 1 (Opening Theme)',
  composer: 'Claude Debussy',
  difficultyLabel: 'Intermediate+ / Flowing Arpeggios',
  fifths: 4,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 84,
  measures: [
    { rh: [rest(8, 'half'), n('E5', 4, 'quarter'), n('D#5', 4, 'quarter')], lh: seq(['A3', 'C#4', 'E4', 'A4', 'C#5', 'A4', 'E4', 'C#4'], 2, 'eighth') },
    { rh: [n('E5', 8, 'half'), n('C#5', 8, 'half')], lh: seq(['G#3', 'B3', 'E4', 'G#4', 'B4', 'G#4', 'E4', 'B3'], 2, 'eighth') },
    { rh: [n('B4', 4, 'quarter'), n('C#5', 4, 'quarter'), n('A4', 4, 'quarter'), n('G#4', 4, 'quarter')], lh: seq(['F#3', 'A3', 'C#4', 'F#4', 'A4', 'F#4', 'C#4', 'A3'], 2, 'eighth') },
    { rh: [n('F#4', 16, 'whole')], lh: seq(['B2', 'F#3', 'A3', 'D#4', 'F#4', 'D#4', 'A3', 'F#3'], 2, 'eighth') },
    { rh: [n('G#4', 8, 'half'), n('A4', 4, 'quarter'), n('B4', 4, 'quarter')], lh: seq(['E3', 'G#3', 'B3', 'E4', 'G#4', 'E4', 'B3', 'G#3'], 2, 'eighth') },
    { rh: [n('C#5', 8, 'half'), n('E5', 4, 'quarter'), n('D#5', 4, 'quarter')], lh: seq(['A3', 'C#4', 'E4', 'A4', 'C#5', 'A4', 'E4', 'C#4'], 2, 'eighth') },
    { rh: [n('B4', 8, 'half'), n('G#4', 8, 'half')], lh: seq(['B2', 'E3', 'G#3', 'B3', 'F#3', 'A3', 'D#4', 'B3'], 2, 'eighth') },
    { rh: [n('E4', 16, 'whole')], lh: [n(['E3', 'B3'], 16, 'whole')] },
  ],
};

export const EXPANDED_TEMPLATES: PieceTemplate[] = [
  beyerOp101No1,
  beyerOp101No12,
  czernyOp599No11,
  czernyOp599No19,
  czernyOp139No1,
  diabelliOp125No1,
  gurlittOp117No1,
  bartokMikroStyle,
  kabalevskyOp39No1,
  bachMarchD,
  bachPolonaiseGm,
  bachPreludeDm,
  bachAirG,
  pachelbelCanonD,
  clarkePrinceDenmark,
  vivaldiSpring,
  scarlattiK32,
  mozartEineKleine,
  haydnSurprise,
  beethovenOdeJoy,
  beethovenEcossaiseG,
  kuhlauSonatinaC,
  brahmsLullaby,
  schubertWaltzBm,
  griegMorning,
  debussyArabesque1,
];
