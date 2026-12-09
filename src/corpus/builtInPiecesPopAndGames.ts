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

// 51. Super Mario Bros. - Overworld Theme (C Major, 4/4, div=2 -> 8/bar)
const marioOverworld: PieceTemplate = {
  id: 'game-mario-overworld',
  title: 'Super Mario Bros. — Ground Theme',
  composer: 'Koji Kondo',
  difficultyLabel: 'Game / Syncopated C Major',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 150,
  measures: [
    {
      rh: [n('E5', 1, 'eighth'), n('E5', 1, 'eighth'), rest(1, 'eighth'), n('E5', 1, 'eighth'), rest(1, 'eighth'), n('C5', 1, 'eighth'), n('E5', 2, 'quarter')],
      lh: [n('D3', 1, 'eighth'), n('D3', 1, 'eighth'), rest(1, 'eighth'), n('D3', 1, 'eighth'), rest(1, 'eighth'), n('D3', 1, 'eighth'), n('D3', 2, 'quarter')],
    },
    {
      rh: [n('G5', 2, 'quarter'), rest(2, 'quarter'), n('G4', 2, 'quarter'), rest(2, 'quarter')],
      lh: [n(['G3', 'B3'], 2, 'quarter'), rest(2, 'quarter'), n('G2', 2, 'quarter'), rest(2, 'quarter')],
    },
    {
      rh: [n('C5', 3, 'quarter', { dot: true }), n('G4', 3, 'quarter', { dot: true }), n('E4', 2, 'quarter')],
      lh: [n('G3', 3, 'quarter', { dot: true }), n('E3', 3, 'quarter', { dot: true }), n('C3', 2, 'quarter')],
    },
    {
      rh: [rest(1, 'eighth'), n('A4', 2, 'quarter'), n('B4', 2, 'quarter'), n('Bb4', 1, 'eighth'), n('A4', 2, 'quarter')],
      lh: [rest(1, 'eighth'), n('F3', 2, 'quarter'), n('G3', 2, 'quarter'), n('Gb3', 1, 'eighth'), n('F3', 2, 'quarter')],
    },
    {
      rh: [n('G4', 1, 'eighth'), n('E5', 1, 'eighth'), n('G5', 1, 'eighth'), n('A5', 2, 'quarter'), n('F5', 1, 'eighth'), n('G5', 2, 'quarter')],
      lh: [n('E3', 1, 'eighth'), n('C4', 1, 'eighth'), n('E4', 1, 'eighth'), n('F4', 2, 'quarter'), n('D4', 1, 'eighth'), n('E4', 2, 'quarter')],
    },
    {
      rh: [rest(1, 'eighth'), n('E5', 2, 'quarter'), n('C5', 1, 'eighth'), n('D5', 1, 'eighth'), n('B4', 3, 'quarter', { dot: true })],
      lh: [rest(1, 'eighth'), n('C4', 2, 'quarter'), n('A3', 1, 'eighth'), n('B3', 1, 'eighth'), n('G3', 3, 'quarter', { dot: true })],
    },
    {
      rh: [n('C5', 3, 'quarter', { dot: true }), n('G4', 3, 'quarter', { dot: true }), n('E4', 2, 'quarter')],
      lh: [n('G3', 3, 'quarter', { dot: true }), n('E3', 3, 'quarter', { dot: true }), n('C3', 2, 'quarter')],
    },
    {
      rh: [n('A4', 2, 'quarter'), n('B4', 2, 'quarter'), n('C5', 4, 'half')],
      lh: [n('F3', 2, 'quarter'), n('G3', 2, 'quarter'), n(['C3', 'G3'], 4, 'half')],
    },
  ],
};

// 52. Super Mario Bros. - Underground Theme (C Major, 4/4, div=2 -> 8/bar)
const marioUnderground: PieceTemplate = {
  id: 'game-mario-underground',
  title: 'Super Mario Bros. — Underground Theme',
  composer: 'Koji Kondo',
  difficultyLabel: 'Game / Unison Riff',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 140,
  measures: [
    { rh: [n('C4', 1, 'eighth'), n('C5', 1, 'eighth'), n('A3', 1, 'eighth'), n('A4', 1, 'eighth'), n('Bb3', 1, 'eighth'), n('Bb4', 1, 'eighth'), rest(2, 'quarter')], lh: [n('C3', 1, 'eighth'), n('C4', 1, 'eighth'), n('A2', 1, 'eighth'), n('A3', 1, 'eighth'), n('Bb2', 1, 'eighth'), n('Bb3', 1, 'eighth'), rest(2, 'quarter')] },
    { rh: [rest(8, 'whole')], lh: [rest(8, 'whole')] },
    { rh: [n('C4', 1, 'eighth'), n('C5', 1, 'eighth'), n('A3', 1, 'eighth'), n('A4', 1, 'eighth'), n('Bb3', 1, 'eighth'), n('Bb4', 1, 'eighth'), rest(2, 'quarter')], lh: [n('C3', 1, 'eighth'), n('C4', 1, 'eighth'), n('A2', 1, 'eighth'), n('A3', 1, 'eighth'), n('Bb2', 1, 'eighth'), n('Bb3', 1, 'eighth'), rest(2, 'quarter')] },
    { rh: [rest(8, 'whole')], lh: [rest(8, 'whole')] },
    { rh: [n('F4', 1, 'eighth'), n('F5', 1, 'eighth'), n('D4', 1, 'eighth'), n('D5', 1, 'eighth'), n('Eb4', 1, 'eighth'), n('Eb5', 1, 'eighth'), rest(2, 'quarter')], lh: [n('F2', 1, 'eighth'), n('F3', 1, 'eighth'), n('D2', 1, 'eighth'), n('D3', 1, 'eighth'), n('Eb2', 1, 'eighth'), n('Eb3', 1, 'eighth'), rest(2, 'quarter')] },
    { rh: [n('F4', 1, 'eighth'), n('F5', 1, 'eighth'), n('D4', 1, 'eighth'), n('D5', 1, 'eighth'), n('Eb4', 1, 'eighth'), n('Eb5', 1, 'eighth'), rest(2, 'quarter')], lh: [n('F2', 1, 'eighth'), n('F3', 1, 'eighth'), n('D2', 1, 'eighth'), n('D3', 1, 'eighth'), n('Eb2', 1, 'eighth'), n('Eb3', 1, 'eighth'), rest(2, 'quarter')] },
    { rh: [n('Ab4', 1, 'eighth'), n('G4', 1, 'eighth'), n('Gb4', 1, 'eighth'), n('F4', 1, 'eighth'), n('Eb4', 2, 'quarter'), n('D4', 2, 'quarter')], lh: [n('Ab2', 1, 'eighth'), n('G2', 1, 'eighth'), n('Gb2', 1, 'eighth'), n('F2', 1, 'eighth'), n('Eb2', 2, 'quarter'), n('D2', 2, 'quarter')] },
    { rh: [n('Db4', 2, 'quarter'), n('C4', 2, 'quarter'), n('C4', 4, 'half')], lh: [n('Db2', 2, 'quarter'), n('C2', 2, 'quarter'), n('C3', 4, 'half')] },
  ],
};

// 53. Legend of Zelda - Main Theme (Bb Major, 4/4, div=4 -> 16/bar)
const zeldaMain: PieceTemplate = {
  id: 'game-zelda-main',
  title: 'The Legend of Zelda — Overworld Theme',
  composer: 'Koji Kondo',
  difficultyLabel: 'Game / Heroic Bb Major',
  fifths: -2,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 120,
  measures: [
    { rh: [n('Bb4', 4, 'quarter'), n('F4', 6, 'quarter', { dot: true }), n('Bb4', 2, 'eighth'), n('Bb4', 1, '16th'), n('C5', 1, '16th'), n('D5', 1, '16th'), n('Eb5', 1, '16th')], lh: [n('Bb2', 4, 'quarter'), n(['F3', 'D4'], 4, 'quarter'), n('Bb2', 4, 'quarter'), n(['F3', 'D4'], 4, 'quarter')] },
    { rh: [n('F5', 8, 'half'), rest(2, 'eighth'), n('F5', 2, 'eighth'), n('F5', 2, 'eighth'), n('Gb5', 2, 'eighth')], lh: [n('Bb2', 4, 'quarter'), n(['D3', 'F3'], 4, 'quarter'), n('Ab2', 4, 'quarter'), n(['Eb3', 'Gb3'], 4, 'quarter')] },
    { rh: [n('Ab5', 8, 'half'), rest(2, 'eighth'), n('Ab5', 2, 'eighth'), n('Ab5', 2, 'eighth'), n('Gb5', 2, 'eighth')], lh: [n('Ab2', 4, 'quarter'), n(['Eb3', 'Ab3'], 4, 'quarter'), n('Gb2', 4, 'quarter'), n(['Db3', 'Gb3'], 4, 'quarter')] },
    { rh: [n('F5', 6, 'quarter', { dot: true }), n('Eb5', 2, 'eighth'), n('F5', 8, 'half')], lh: [n('Db3', 4, 'quarter'), n(['Ab3', 'Db4'], 4, 'quarter'), n('F3', 8, 'half')] },
    { rh: [n('Eb5', 2, 'eighth'), n('Eb5', 1, '16th'), n('F5', 1, '16th'), n('Gb5', 8, 'half'), n('F5', 2, 'eighth'), n('Eb5', 2, 'eighth')], lh: [n('Eb3', 4, 'quarter'), n(['Gb3', 'Bb3'], 4, 'quarter'), n('Eb3', 4, 'quarter'), n(['Gb3', 'Bb3'], 4, 'quarter')] },
    { rh: [n('Db5', 2, 'eighth'), n('Db5', 1, '16th'), n('Eb5', 1, '16th'), n('F5', 8, 'half'), n('Eb5', 2, 'eighth'), n('Db5', 2, 'eighth')], lh: [n('Db3', 4, 'quarter'), n(['F3', 'Ab3'], 4, 'quarter'), n('Db3', 4, 'quarter'), n(['F3', 'Ab3'], 4, 'quarter')] },
    { rh: [n('C5', 2, 'eighth'), n('C5', 1, '16th'), n('D5', 1, '16th'), n('E5', 8, 'half'), n('G5', 4, 'quarter')], lh: [n('C3', 4, 'quarter'), n(['E3', 'G3'], 4, 'quarter'), n('C3', 4, 'quarter'), n(['E3', 'G3'], 4, 'quarter')] },
    { rh: [n('F5', 4, 'quarter'), n('F4', 2, 'eighth'), n('F4', 2, 'eighth'), n('Bb4', 8, 'half')], lh: [n('F3', 4, 'quarter'), n('F2', 4, 'quarter'), n(['Bb2', 'F3', 'Bb3'], 8, 'half')] },
  ],
};

// 54. Legend of Zelda - Song of Storms (D Minor, 3/4, div=2 -> 6/bar)
const songOfStorms: PieceTemplate = {
  id: 'game-zelda-storms',
  title: 'Zelda: Ocarina — Song of Storms',
  composer: 'Koji Kondo',
  difficultyLabel: 'Game / Driving D Minor Waltz',
  fifths: -1,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 152,
  measures: [
    { rh: [n('D4', 1, 'eighth'), n('F4', 1, 'eighth'), n('D5', 4, 'half')], lh: [n('D3', 2, 'quarter'), n(['A3', 'D4'], 2, 'quarter'), n(['A3', 'D4'], 2, 'quarter')] },
    { rh: [n('D4', 1, 'eighth'), n('F4', 1, 'eighth'), n('D5', 4, 'half')], lh: [n('C3', 2, 'quarter'), n(['G3', 'C4'], 2, 'quarter'), n(['G3', 'C4'], 2, 'quarter')] },
    { rh: [n('E5', 3, 'quarter', { dot: true }), n('F5', 1, 'eighth'), n('E5', 1, 'eighth'), n('F5', 1, 'eighth')], lh: [n('Bb2', 2, 'quarter'), n(['F3', 'Bb3'], 2, 'quarter'), n(['F3', 'Bb3'], 2, 'quarter')] },
    { rh: [n('E5', 1, 'eighth'), n('C5', 1, 'eighth'), n('A4', 4, 'half')], lh: [n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), n('D4', 2, 'quarter'), n('F4', 1, 'eighth'), n('G4', 1, 'eighth')], lh: [n('D3', 2, 'quarter'), n(['F3', 'A3'], 2, 'quarter'), n(['F3', 'A3'], 2, 'quarter')] },
    { rh: [n('A4', 6, 'half', { dot: true })], lh: [n('C3', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), n('D4', 2, 'quarter'), n('F4', 1, 'eighth'), n('G4', 1, 'eighth')], lh: [n('Bb2', 2, 'quarter'), n(['F3', 'A3'], 2, 'quarter'), n(['G3', 'Bb3'], 2, 'quarter')] },
    { rh: [n('E4', 4, 'half'), n('D4', 2, 'quarter')], lh: [n('A2', 2, 'quarter'), n(['E3', 'G3'], 2, 'quarter'), n(['D3', 'F3'], 2, 'quarter')] },
  ],
};

// 55. Legend of Zelda - Zelda's Lullaby (G Major, 3/4, div=2 -> 6/bar)
const zeldasLullaby: PieceTemplate = {
  id: 'game-zeldas-lullaby',
  title: "Zelda — Zelda's Lullaby",
  composer: 'Koji Kondo',
  difficultyLabel: 'Beginner Game / G Major Waltz',
  fifths: 1,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 96,
  measures: [
    { rh: [n('B4', 4, 'half'), n('D5', 2, 'quarter')], lh: [n('G3', 2, 'quarter'), n('B3', 2, 'quarter'), n('D4', 2, 'quarter')] },
    { rh: [n('A4', 4, 'half'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('D3', 2, 'quarter'), n('A3', 2, 'quarter'), n('C4', 2, 'quarter')] },
    { rh: [n('B4', 4, 'half'), n('D5', 2, 'quarter')], lh: [n('G3', 2, 'quarter'), n('B3', 2, 'quarter'), n('D4', 2, 'quarter')] },
    { rh: [n('A4', 6, 'half', { dot: true })], lh: [n('D3', 2, 'quarter'), n('F#3', 2, 'quarter'), n('C4', 2, 'quarter')] },
    { rh: [n('B4', 4, 'half'), n('D5', 2, 'quarter')], lh: [n('G3', 2, 'quarter'), n('B3', 2, 'quarter'), n('D4', 2, 'quarter')] },
    { rh: [n('A5', 4, 'half'), n('G5', 2, 'quarter')], lh: [n('C3', 2, 'quarter'), n('G3', 2, 'quarter'), n('E4', 2, 'quarter')] },
    { rh: [n('D5', 4, 'half'), n('C5', 1, 'eighth'), n('B4', 1, 'eighth')], lh: [n('D3', 2, 'quarter'), n('G3', 2, 'quarter'), n('F#3', 2, 'quarter')] },
    { rh: [n('A4', 6, 'half', { dot: true })], lh: [n('D3', 2, 'quarter'), n('A3', 2, 'quarter'), n('D4', 2, 'quarter')] },
  ],
};

// 56. Legend of Zelda - Lost Woods / Saria's Song (C Major, 4/4, div=2 -> 8/bar)
const lostWoods: PieceTemplate = {
  id: 'game-lost-woods',
  title: 'Zelda — Lost Woods (Saria’s Song)',
  composer: 'Koji Kondo',
  difficultyLabel: 'Game / Bouncy C Major',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 140,
  measures: [
    { rh: [n('F4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 2, 'quarter'), n('F4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 2, 'quarter')], lh: [n('F3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter'), n('F3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter')] },
    { rh: [n('F4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 1, 'eighth'), n('E5', 1, 'eighth'), n('D5', 2, 'quarter'), n('B4', 1, 'eighth'), n('C5', 1, 'eighth')], lh: [n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter'), n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter')] },
    { rh: [n('B4', 1, 'eighth'), n('G4', 1, 'eighth'), n('E4', 4, 'half'), n('D4', 2, 'quarter')], lh: [n('E3', 2, 'quarter'), n(['G3', 'B3'], 2, 'quarter'), n('E3', 2, 'quarter'), n(['G3', 'B3'], 2, 'quarter')] },
    { rh: [n('E4', 1, 'eighth'), n('G4', 1, 'eighth'), n('E4', 6, 'half', { dot: true })], lh: [n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter'), n('E3', 4, 'half')] },
    { rh: [n('F4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 2, 'quarter'), n('F4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 2, 'quarter')], lh: [n('F3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter'), n('F3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter')] },
    { rh: [n('F4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 1, 'eighth'), n('E5', 1, 'eighth'), n('D5', 2, 'quarter'), n('B4', 1, 'eighth'), n('C5', 1, 'eighth')], lh: [n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter'), n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter')] },
    { rh: [n('E5', 1, 'eighth'), n('B4', 1, 'eighth'), n('G4', 4, 'half'), n('B4', 1, 'eighth'), n('G4', 1, 'eighth')], lh: [n('C3', 2, 'quarter'), n(['G3', 'C4'], 2, 'quarter'), n('G2', 2, 'quarter'), n(['D3', 'B3'], 2, 'quarter')] },
    { rh: [n('D4', 2, 'quarter'), n('E4', 6, 'half', { dot: true })], lh: [n('A2', 2, 'quarter'), n(['E3', 'A3'], 6, 'half', { dot: true })] },
  ],
};

// 57. Tetris - Korobeiniki / Type A (A Minor, 4/4, div=2 -> 8/bar)
const tetrisTheme: PieceTemplate = {
  id: 'game-tetris-korobeiniki',
  title: 'Tetris — Korobeiniki (Type A)',
  composer: 'Hirokazu Tanaka / Russian Folk',
  difficultyLabel: 'Game / Crisp A Minor',
  fifths: 0,
  mode: 'minor',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 140,
  measures: [
    { rh: [n('E5', 2, 'quarter'), n('B4', 1, 'eighth'), n('C5', 1, 'eighth'), n('D5', 2, 'quarter'), n('C5', 1, 'eighth'), n('B4', 1, 'eighth')], lh: [n('E3', 2, 'quarter'), n(['G#3', 'B3'], 2, 'quarter'), n('E2', 2, 'quarter'), n(['G#3', 'B3'], 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), n('A4', 1, 'eighth'), n('C5', 1, 'eighth'), n('E5', 2, 'quarter'), n('D5', 1, 'eighth'), n('C5', 1, 'eighth')], lh: [n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter'), n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter')] },
    { rh: [n('B4', 3, 'quarter', { dot: true }), n('C5', 1, 'eighth'), n('D5', 2, 'quarter'), n('E5', 2, 'quarter')], lh: [n('E3', 2, 'quarter'), n(['G#3', 'B3'], 2, 'quarter'), n('E3', 2, 'quarter'), n(['G#3', 'B3'], 2, 'quarter')] },
    { rh: [n('C5', 2, 'quarter'), n('A4', 2, 'quarter'), n('A4', 4, 'half')], lh: [n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter'), n(['A2', 'E3'], 4, 'half')] },
    { rh: [rest(1, 'eighth'), n('D5', 3, 'quarter', { dot: true }), n('F5', 1, 'eighth'), n('A5', 2, 'quarter'), n('G5', 1, 'eighth')], lh: [n('D3', 2, 'quarter'), n(['F3', 'A3'], 2, 'quarter'), n('D3', 2, 'quarter'), n(['F3', 'A3'], 2, 'quarter')] },
    { rh: [n('F5', 1, 'eighth'), n('E5', 3, 'quarter', { dot: true }), n('C5', 1, 'eighth'), n('E5', 2, 'quarter'), n('D5', 1, 'eighth')], lh: [n('C3', 2, 'quarter'), n(['E3', 'G3'], 2, 'quarter'), n('C3', 2, 'quarter'), n(['E3', 'G3'], 2, 'quarter')] },
    { rh: [n('C5', 1, 'eighth'), n('B4', 3, 'quarter', { dot: true }), n('C5', 1, 'eighth'), n('D5', 2, 'quarter'), n('E5', 1, 'eighth')], lh: [n('E3', 2, 'quarter'), n(['G#3', 'B3'], 2, 'quarter'), n('E3', 2, 'quarter'), n(['G#3', 'B3'], 2, 'quarter')] },
    { rh: [n('C5', 2, 'quarter'), n('A4', 2, 'quarter'), n('A4', 4, 'half')], lh: [n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter'), n('A2', 4, 'half')] },
  ],
};

// 58. Minecraft - Sweden (A Major, 4/4, div=2 -> 8/bar)
const minecraftSweden: PieceTemplate = {
  id: 'game-minecraft-sweden',
  title: 'Minecraft — Sweden',
  composer: 'C418',
  difficultyLabel: 'Chill Game / A Major',
  fifths: 3,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 72,
  measures: [
    { rh: [n('C#5', 4, 'half'), n('B4', 4, 'half')], lh: [n('A2', 4, 'half'), n(['E3', 'A3'], 4, 'half')] },
    { rh: [n('A4', 4, 'half'), n('F#4', 4, 'half')], lh: [n('D3', 4, 'half'), n(['A3', 'D4'], 4, 'half')] },
    { rh: [n('E4', 4, 'half'), n('A4', 4, 'half')], lh: [n('A2', 4, 'half'), n(['E3', 'C#4'], 4, 'half')] },
    { rh: [n('G#4', 8, 'whole')], lh: [n('E3', 4, 'half'), n(['B3', 'E4'], 4, 'half')] },
    { rh: [n('C#5', 4, 'half'), n('E5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: [n('A2', 4, 'half'), n(['E3', 'A3'], 4, 'half')] },
    { rh: [n('A4', 4, 'half'), n('D5', 4, 'half')], lh: [n('D3', 4, 'half'), n(['A3', 'F#4'], 4, 'half')] },
    { rh: [n('C#5', 4, 'half'), n('B4', 4, 'half')], lh: [n('E3', 4, 'half'), n(['G#3', 'E4'], 4, 'half')] },
    { rh: [n('A4', 8, 'whole')], lh: [n(['A2', 'E3', 'A3'], 8, 'whole')] },
  ],
};

// 59. Minecraft - Wet Hands (A Major, 4/4, div=2 -> 8/bar)
const minecraftWetHands: PieceTemplate = {
  id: 'game-minecraft-wet-hands',
  title: 'Minecraft — Wet Hands',
  composer: 'C418',
  difficultyLabel: 'Chill Game / Arpeggios in A',
  fifths: 3,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 78,
  measures: [
    { rh: [n('A4', 2, 'quarter'), n('C#5', 2, 'quarter'), n('E5', 4, 'half')], lh: seq(['A2', 'E3', 'A3', 'B3', 'C#4', 'B3', 'A3', 'E3'], 1, 'eighth') },
    { rh: [n('D5', 2, 'quarter'), n('B4', 2, 'quarter'), n('A4', 4, 'half')], lh: seq(['D3', 'A3', 'D4', 'E4', 'F#4', 'E4', 'D4', 'A3'], 1, 'eighth') },
    { rh: [n('A4', 2, 'quarter'), n('C#5', 2, 'quarter'), n('F#5', 2, 'quarter'), n('E5', 2, 'quarter')], lh: seq(['A2', 'E3', 'A3', 'B3', 'C#4', 'B3', 'A3', 'E3'], 1, 'eighth') },
    { rh: [n('D5', 4, 'half'), n('B4', 4, 'half')], lh: seq(['D3', 'A3', 'D4', 'A3', 'E3', 'B3', 'E4', 'B3'], 1, 'eighth') },
    { rh: [n('C#5', 2, 'quarter'), n('E5', 2, 'quarter'), n('A5', 4, 'half')], lh: seq(['A2', 'E3', 'A3', 'E3', 'C#4', 'A3', 'E3', 'A3'], 1, 'eighth') },
    { rh: [n('F#5', 2, 'quarter'), n('D5', 2, 'quarter'), n('B4', 4, 'half')], lh: seq(['D3', 'A3', 'D4', 'A3', 'E3', 'B3', 'E4', 'B3'], 1, 'eighth') },
    { rh: [n('C#5', 2, 'quarter'), n('B4', 2, 'quarter'), n('A4', 4, 'half')], lh: seq(['F#2', 'C#3', 'A3', 'C#3', 'D3', 'A3', 'F#3', 'A3'], 1, 'eighth') },
    { rh: [n(['E4', 'A4'], 8, 'whole')], lh: [n(['A2', 'E3', 'A3'], 8, 'whole')] },
  ],
};

// 60. Undertale - Megalovania (D Minor, 4/4, div=4 -> 16/bar)
const megalovania: PieceTemplate = {
  id: 'game-undertale-megalovania',
  title: 'Undertale — Megalovania',
  composer: 'Toby Fox',
  difficultyLabel: 'Game / High-Energy Riff',
  fifths: -1,
  mode: 'minor',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 120,
  measures: [
    { rh: [n('D4', 1, '16th'), n('D4', 1, '16th'), n('D5', 2, 'eighth'), n('A4', 3, 'eighth', { dot: true }), n('Ab4', 2, 'eighth'), n('G4', 2, 'eighth'), n('F4', 2, 'eighth'), n('D4', 1, '16th'), n('F4', 1, '16th'), n('G4', 1, '16th')], lh: [n('D3', 8, 'half'), n('D3', 8, 'half')] },
    { rh: [n('C4', 1, '16th'), n('C4', 1, '16th'), n('D5', 2, 'eighth'), n('A4', 3, 'eighth', { dot: true }), n('Ab4', 2, 'eighth'), n('G4', 2, 'eighth'), n('F4', 2, 'eighth'), n('D4', 1, '16th'), n('F4', 1, '16th'), n('G4', 1, '16th')], lh: [n('C3', 8, 'half'), n('C3', 8, 'half')] },
    { rh: [n('B3', 1, '16th'), n('B3', 1, '16th'), n('D5', 2, 'eighth'), n('A4', 3, 'eighth', { dot: true }), n('Ab4', 2, 'eighth'), n('G4', 2, 'eighth'), n('F4', 2, 'eighth'), n('D4', 1, '16th'), n('F4', 1, '16th'), n('G4', 1, '16th')], lh: [n('B2', 8, 'half'), n('B2', 8, 'half')] },
    { rh: [n('Bb3', 1, '16th'), n('Bb3', 1, '16th'), n('D5', 2, 'eighth'), n('A4', 3, 'eighth', { dot: true }), n('Ab4', 2, 'eighth'), n('G4', 2, 'eighth'), n('F4', 2, 'eighth'), n('D4', 1, '16th'), n('F4', 1, '16th'), n('G4', 1, '16th')], lh: [n('Bb2', 8, 'half'), n('Bb2', 8, 'half')] },
    { rh: [n('D5', 4, 'quarter'), n('A4', 4, 'quarter'), n('G4', 4, 'quarter'), n('F4', 4, 'quarter')], lh: seq(['D3', 'D3', 'A3', 'D3', 'F3', 'D3', 'G3', 'D3'], 2, 'eighth') },
    { rh: [n('F4', 4, 'quarter'), n('G4', 4, 'quarter'), n('A4', 4, 'quarter'), n('C5', 4, 'quarter')], lh: seq(['C3', 'C3', 'G3', 'C3', 'E3', 'C3', 'G3', 'C3'], 2, 'eighth') },
    { rh: [n('D5', 4, 'quarter'), n('F5', 4, 'quarter'), n('E5', 4, 'quarter'), n('C5', 4, 'quarter')], lh: seq(['Bb2', 'Bb2', 'F3', 'Bb2', 'G3', 'Bb2', 'F3', 'Bb2'], 2, 'eighth') },
    { rh: [n('A4', 8, 'half'), n('D5', 8, 'half')], lh: [n(['A2', 'E3', 'A3'], 8, 'half'), n(['D3', 'A3', 'D4'], 8, 'half')] },
  ],
};

// 61. Undertale - Fallen Down (A Major, 3/4, div=2 -> 6/bar)
const fallenDown: PieceTemplate = {
  id: 'game-undertale-fallen-down',
  title: 'Undertale — Fallen Down',
  composer: 'Toby Fox',
  difficultyLabel: 'Beginner Game / Soft 3/4 Waltz',
  fifths: 3,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: [n('F#4', 2, 'quarter'), n('C#5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: seq(['F#3', 'C#4', 'A3', 'C#4', 'A3', 'C#4'], 1, 'eighth') },
    { rh: [n('F#4', 2, 'quarter'), n('C#5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: seq(['F#3', 'C#4', 'A3', 'C#4', 'A3', 'C#4'], 1, 'eighth') },
    { rh: [n('F#4', 2, 'quarter'), n('C#5', 2, 'quarter'), n('E5', 2, 'quarter')], lh: seq(['D3', 'A3', 'F#4', 'A3', 'F#4', 'A3'], 1, 'eighth') },
    { rh: [n('B4', 2, 'quarter'), n('A4', 4, 'half')], lh: seq(['D3', 'A3', 'F#4', 'A3', 'E4', 'A3'], 1, 'eighth') },
    { rh: [n('F#4', 2, 'quarter'), n('C#5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: seq(['B2', 'F#3', 'D4', 'F#3', 'D4', 'F#3'], 1, 'eighth') },
    { rh: [n('G#4', 2, 'quarter'), n('A4', 2, 'quarter'), n('B4', 2, 'quarter')], lh: seq(['E3', 'B3', 'G#4', 'B3', 'G#4', 'B3'], 1, 'eighth') },
    { rh: [n('C#5', 4, 'half'), n('B4', 2, 'quarter')], lh: seq(['A2', 'E3', 'C#4', 'E3', 'E3', 'B3'], 1, 'eighth') },
    { rh: [n('A4', 6, 'half', { dot: true })], lh: [n(['A2', 'E3', 'A3'], 6, 'half', { dot: true })] },
  ],
};

// 62. Sonic - Green Hill Zone (C Major, 4/4, div=2 -> 8/bar)
const greenHillZone: PieceTemplate = {
  id: 'game-sonic-green-hill',
  title: 'Sonic — Green Hill Zone',
  composer: 'Masato Nakamura',
  difficultyLabel: 'Game / Upbeat C Major',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 138,
  measures: [
    { rh: [n('C5', 2, 'quarter'), n('A4', 2, 'quarter'), n('C5', 1, 'eighth'), n('B4', 3, 'quarter', { dot: true })], lh: [n('F3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter'), n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter')] },
    { rh: [n('C5', 1, 'eighth'), n('B4', 1, 'eighth'), n('G4', 6, 'half', { dot: true })], lh: [n('E3', 2, 'quarter'), n(['G3', 'B3'], 2, 'quarter'), n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), n('E5', 2, 'quarter'), n('D5', 1, 'eighth'), n('C5', 3, 'quarter', { dot: true })], lh: [n('D3', 2, 'quarter'), n(['F3', 'A3'], 2, 'quarter'), n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter')] },
    { rh: [n('B4', 2, 'quarter'), n('G4', 2, 'quarter'), n('A4', 4, 'half')], lh: [n('C3', 2, 'quarter'), n(['G3', 'C4'], 2, 'quarter'), n('A2', 4, 'half')] },
    { rh: [n('C5', 2, 'quarter'), n('A4', 2, 'quarter'), n('C5', 1, 'eighth'), n('B4', 3, 'quarter', { dot: true })], lh: [n('F3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter'), n('G3', 2, 'quarter'), n(['B3', 'D4'], 2, 'quarter')] },
    { rh: [n('C5', 1, 'eighth'), n('B4', 1, 'eighth'), n('G4', 6, 'half', { dot: true })], lh: [n('E3', 2, 'quarter'), n(['G3', 'B3'], 2, 'quarter'), n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), n('B4', 2, 'quarter'), n('C5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('F3', 4, 'half'), n('G3', 4, 'half')] },
    { rh: [n('E5', 4, 'half'), n('C5', 4, 'half')], lh: [n(['C3', 'G3', 'C4'], 8, 'whole')] },
  ],
};

// 63. Pokemon - Pallet Town (G Major, 4/4, div=2 -> 8/bar)
const palletTown: PieceTemplate = {
  id: 'game-pokemon-pallet',
  title: 'Pokémon — Pallet Town Theme',
  composer: 'Junichi Masuda',
  difficultyLabel: 'Beginner Game / Nostalgic G Major',
  fifths: 1,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 94,
  measures: [
    { rh: seq(['D5', 'C5', 'B4', 'A4', 'G5', 'E5', 'F#5', 'E5'], 1, 'eighth'), lh: [n('G3', 4, 'half'), n('B3', 4, 'half')] },
    { rh: [n('D5', 3, 'quarter', { dot: true }), n('B4', 1, 'eighth'), n('G4', 2, 'quarter'), n('G4', 1, 'eighth'), n('A4', 1, 'eighth')], lh: [n('C4', 4, 'half'), n('G3', 4, 'half')] },
    { rh: [n('B4', 2, 'quarter'), n('C5', 2, 'quarter'), n('D5', 3, 'quarter', { dot: true }), n('C5', 1, 'eighth')], lh: [n('D3', 4, 'half'), n('F#3', 4, 'half')] },
    { rh: [n('B4', 4, 'half'), n('A4', 4, 'half')], lh: [n('G3', 4, 'half'), n('D3', 4, 'half')] },
    { rh: [n('D5', 1, 'eighth'), n('C5', 1, 'eighth'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth'), n('G5', 1, 'eighth'), n('E5', 1, 'eighth'), n('F#5', 1, 'eighth'), n('E5', 1, 'eighth')], lh: [n('G3', 4, 'half'), n('E3', 4, 'half')] },
    { rh: [n('D5', 2, 'quarter'), n('B4', 2, 'quarter'), n('C5', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n('C3', 4, 'half'), n('A2', 4, 'half')] },
    { rh: [n('G4', 2, 'quarter'), n('A4', 2, 'quarter'), n('B4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n('D3', 4, 'half'), n(['D3', 'F#3'], 4, 'half')] },
    { rh: [n('G4', 8, 'whole')], lh: [n(['G2', 'D3', 'G3'], 8, 'whole')] },
  ],
};

// 64. Final Fantasy - Prelude (C Major, 4/4, div=2 -> 8/bar)
const ffPrelude: PieceTemplate = {
  id: 'game-ff-prelude',
  title: 'Final Fantasy — Crystal Prelude',
  composer: 'Nobuo Uematsu',
  difficultyLabel: 'Game / 4-Octave Arpeggios',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 96,
  measures: [
    { rh: seq(['C4', 'D4', 'E4', 'G4', 'C5', 'D5', 'E5', 'G5'], 1, 'eighth'), lh: [n('C3', 8, 'whole')] },
    { rh: seq(['C6', 'G5', 'E5', 'D5', 'C5', 'G4', 'E4', 'D4'], 1, 'eighth'), lh: [n('C3', 8, 'whole')] },
    { rh: seq(['A3', 'B3', 'C4', 'E4', 'A4', 'B4', 'C5', 'E5'], 1, 'eighth'), lh: [n('A2', 8, 'whole')] },
    { rh: seq(['A5', 'E5', 'C5', 'B4', 'A4', 'E4', 'C4', 'B3'], 1, 'eighth'), lh: [n('A2', 8, 'whole')] },
    { rh: seq(['F3', 'G3', 'A3', 'C4', 'F4', 'G4', 'A4', 'C5'], 1, 'eighth'), lh: [n('F2', 8, 'whole')] },
    { rh: seq(['G3', 'A3', 'B3', 'D4', 'G4', 'A4', 'B4', 'D5'], 1, 'eighth'), lh: [n('G2', 8, 'whole')] },
    { rh: seq(['C4', 'D4', 'E4', 'G4', 'C5', 'D5', 'E5', 'G5'], 1, 'eighth'), lh: [n('C3', 8, 'whole')] },
    { rh: [n(['C4', 'E4', 'G4', 'C5'], 8, 'whole')], lh: [n(['C2', 'G2', 'C3'], 8, 'whole')] },
  ],
};

// 65. Harry Potter - Hedwig's Theme (E Minor, 3/4, div=2 -> 6/bar)
const hedwigsTheme: PieceTemplate = {
  id: 'film-hedwigs-theme',
  title: "Harry Potter — Hedwig's Theme",
  composer: 'John Williams',
  difficultyLabel: 'Film / Mysterious E Minor',
  fifths: 1,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: [rest(4, 'half'), n('B4', 2, 'quarter')], lh: [n('E3', 6, 'half', { dot: true })] },
    { rh: [n('E5', 3, 'quarter', { dot: true }), n('G5', 1, 'eighth'), n('F#5', 2, 'quarter')], lh: [n('E3', 2, 'quarter'), n(['G3', 'B3'], 4, 'half')] },
    { rh: [n('E5', 4, 'half'), n('B5', 2, 'quarter')], lh: [n('E3', 2, 'quarter'), n(['G3', 'B3'], 4, 'half')] },
    { rh: [n('A5', 6, 'half', { dot: true })], lh: [n('D3', 2, 'quarter'), n(['F#3', 'A3'], 4, 'half')] },
    { rh: [n('F#5', 6, 'half', { dot: true })], lh: [n('B2', 2, 'quarter'), n(['F#3', 'A3'], 4, 'half')] },
    { rh: [n('E5', 3, 'quarter', { dot: true }), n('G5', 1, 'eighth'), n('F#5', 2, 'quarter')], lh: [n('E3', 2, 'quarter'), n(['G3', 'B3'], 4, 'half')] },
    { rh: [n('D#5', 4, 'half'), n('F5', 2, 'quarter')], lh: [n('B2', 2, 'quarter'), n(['F#3', 'B3'], 4, 'half')] },
    { rh: [n('B4', 6, 'half', { dot: true })], lh: [n(['E2', 'B2', 'E3'], 6, 'half', { dot: true })] },
  ],
};

// 66. Star Wars - Imperial March (G Minor, 4/4, div=4 -> 16/bar)
const imperialMarch: PieceTemplate = {
  id: 'film-imperial-march',
  title: 'Star Wars — The Imperial March',
  composer: 'John Williams',
  difficultyLabel: 'Film / Heavy G Minor March',
  fifths: -2,
  mode: 'minor',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 104,
  measures: [
    { rh: [n('G4', 4, 'quarter'), n('G4', 4, 'quarter'), n('G4', 4, 'quarter'), n('Eb4', 3, 'eighth', { dot: true }), n('Bb4', 1, '16th')], lh: [n(['G2', 'D3', 'G3'], 4, 'quarter'), n(['G2', 'D3', 'G3'], 4, 'quarter'), n(['G2', 'D3', 'G3'], 4, 'quarter'), n(['Eb2', 'Bb2'], 4, 'quarter')] },
    { rh: [n('G4', 4, 'quarter'), n('Eb4', 3, 'eighth', { dot: true }), n('Bb4', 1, '16th'), n('G4', 8, 'half')], lh: [n(['G2', 'D3'], 4, 'quarter'), n(['Eb2', 'Bb2'], 4, 'quarter'), n(['G2', 'D3', 'G3'], 8, 'half')] },
    { rh: [n('D5', 4, 'quarter'), n('D5', 4, 'quarter'), n('D5', 4, 'quarter'), n('Eb5', 3, 'eighth', { dot: true }), n('Bb4', 1, '16th')], lh: [n(['G2', 'D3', 'G3'], 4, 'quarter'), n(['G2', 'D3', 'G3'], 4, 'quarter'), n(['G2', 'D3', 'G3'], 4, 'quarter'), n(['Eb2', 'Bb2'], 4, 'quarter')] },
    { rh: [n('Gb4', 4, 'quarter'), n('Eb4', 3, 'eighth', { dot: true }), n('Bb4', 1, '16th'), n('G4', 8, 'half')], lh: [n(['Gb2', 'Db3'], 4, 'quarter'), n(['Eb2', 'Bb2'], 4, 'quarter'), n(['G2', 'D3', 'G3'], 8, 'half')] },
    { rh: [n('G5', 4, 'quarter'), n('G4', 3, 'eighth', { dot: true }), n('G4', 1, '16th'), n('G5', 4, 'quarter'), n('Gb5', 3, 'eighth', { dot: true }), n('F5', 1, '16th')], lh: [n('G3', 4, 'quarter'), n('G2', 4, 'quarter'), n('G3', 4, 'quarter'), n('Gb3', 4, 'quarter')] },
    { rh: [n('E5', 1, '16th'), n('Eb5', 1, '16th'), n('E5', 2, 'eighth'), rest(2, 'eighth'), n('Ab4', 2, 'eighth'), n('Db5', 4, 'quarter'), n('C5', 3, 'eighth', { dot: true }), n('B4', 1, '16th')], lh: [n('E3', 4, 'quarter'), n('Ab2', 4, 'quarter'), n('Db3', 4, 'quarter'), n('C3', 4, 'quarter')] },
    { rh: [n('Bb4', 1, '16th'), n('A4', 1, '16th'), n('Bb4', 2, 'eighth'), rest(2, 'eighth'), n('Eb4', 2, 'eighth'), n('Gb4', 4, 'quarter'), n('Eb4', 3, 'eighth', { dot: true }), n('G4', 1, '16th')], lh: [n('Bb2', 4, 'quarter'), n('Eb2', 4, 'quarter'), n('Gb2', 4, 'quarter'), n('Eb2', 4, 'quarter')] },
    { rh: [n('Bb4', 4, 'quarter'), n('G4', 3, 'eighth', { dot: true }), n('Bb4', 1, '16th'), n('D5', 8, 'half')], lh: [n(['G2', 'D3'], 4, 'quarter'), n('Eb2', 4, 'quarter'), n(['G2', 'D3', 'G3'], 8, 'half')] },
  ],
};

// 67. Jurassic Park - Main Theme (Bb Major, 4/4, div=4 -> 16/bar)
const jurassicPark: PieceTemplate = {
  id: 'film-jurassic-park',
  title: 'Jurassic Park — Main Theme',
  composer: 'John Williams',
  difficultyLabel: 'Film / Lyrical Bb Major',
  fifths: -2,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 76,
  measures: [
    { rh: [n('Bb4', 2, 'eighth'), n('A4', 2, 'eighth'), n('Bb4', 8, 'half'), n('F4', 4, 'quarter')], lh: [n(['Bb2', 'F3', 'D4'], 8, 'half'), n(['F2', 'C3', 'A3'], 8, 'half')] },
    { rh: [n('Eb4', 4, 'quarter'), n('Bb4', 2, 'eighth'), n('A4', 2, 'eighth'), n('Bb4', 8, 'half')], lh: [n(['Eb2', 'Bb2', 'G3'], 8, 'half'), n(['Bb2', 'F3', 'D4'], 8, 'half')] },
    { rh: [n('F4', 4, 'quarter'), n('Eb4', 4, 'quarter'), n('Bb4', 2, 'eighth'), n('A4', 2, 'eighth'), n('Bb4', 4, 'quarter')], lh: [n(['F2', 'C3', 'A3'], 4, 'quarter'), n(['Eb2', 'Bb2', 'G3'], 4, 'quarter'), n(['Bb2', 'F3', 'D4'], 8, 'half')] },
    { rh: [n('C5', 6, 'quarter', { dot: true }), n('C5', 2, 'eighth'), n('Eb5', 8, 'half')], lh: [n(['C3', 'G3', 'Eb4'], 8, 'half'), n(['F2', 'C3', 'A3'], 8, 'half')] },
    { rh: [n('Bb4', 2, 'eighth'), n('A4', 2, 'eighth'), n('Bb4', 8, 'half'), n('F4', 4, 'quarter')], lh: [n(['Bb2', 'F3', 'D4'], 8, 'half'), n(['D3', 'A3', 'F4'], 8, 'half')] },
    { rh: [n('Eb4', 4, 'quarter'), n('Bb4', 2, 'eighth'), n('A4', 2, 'eighth'), n('Bb4', 4, 'quarter'), n('D5', 4, 'quarter')], lh: [n(['Eb3', 'Bb3', 'G4'], 8, 'half'), n(['Bb2', 'F3', 'D4'], 8, 'half')] },
    { rh: [n('C5', 4, 'quarter'), n('A4', 4, 'quarter'), n('Bb4', 4, 'quarter'), n('F4', 4, 'quarter')], lh: [n(['F2', 'C3', 'A3'], 8, 'half'), n(['G2', 'D3', 'Bb3'], 8, 'half')] },
    { rh: [n('Eb4', 8, 'half'), n('Bb4', 8, 'half')], lh: [n(['Eb2', 'Bb2', 'G3'], 8, 'half'), n(['Bb2', 'F3', 'Bb3'], 8, 'half')] },
  ],
};

// 68. Pirates of the Caribbean - He's a Pirate (D Minor, 3/4, div=2 -> 6/bar)
const hesAPirate: PieceTemplate = {
  id: 'film-pirates-theme',
  title: "Pirates — He's a Pirate",
  composer: 'Klaus Badelt & Hans Zimmer',
  difficultyLabel: 'Film / Propulsive 3/4 D Minor',
  fifths: -1,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 150,
  measures: [
    { rh: [n('D4', 1, 'eighth'), n('F4', 1, 'eighth'), n('G4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n(['D3', 'A3'], 2, 'quarter'), n('D3', 2, 'quarter'), n(['D3', 'A3'], 2, 'quarter')] },
    { rh: [n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('Bb4', 2, 'quarter'), n('Bb4', 2, 'quarter')], lh: [n(['Bb2', 'F3'], 2, 'quarter'), n('Bb2', 2, 'quarter'), n(['Bb2', 'F3'], 2, 'quarter')] },
    { rh: [n('Bb4', 1, 'eighth'), n('C5', 1, 'eighth'), n('A4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n(['F2', 'C3'], 2, 'quarter'), n('F2', 2, 'quarter'), n(['F2', 'C3'], 2, 'quarter')] },
    { rh: [n('G4', 1, 'eighth'), n('F4', 1, 'eighth'), n('G4', 4, 'half')], lh: [n(['C3', 'G3'], 2, 'quarter'), n(['A2', 'E3'], 4, 'half')] },
    { rh: [n('D4', 1, 'eighth'), n('F4', 1, 'eighth'), n('G4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n(['D3', 'A3'], 2, 'quarter'), n('D3', 2, 'quarter'), n(['D3', 'A3'], 2, 'quarter')] },
    { rh: [n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('Bb4', 2, 'quarter'), n('Bb4', 2, 'quarter')], lh: [n(['G2', 'D3'], 2, 'quarter'), n('G2', 2, 'quarter'), n(['G2', 'D3'], 2, 'quarter')] },
    { rh: [n('Bb4', 1, 'eighth'), n('C5', 1, 'eighth'), n('A4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n(['A2', 'E3'], 2, 'quarter'), n('A2', 2, 'quarter'), n(['A2', 'E3'], 2, 'quarter')] },
    { rh: [n('G4', 1, 'eighth'), n('F4', 1, 'eighth'), n('D4', 4, 'half')], lh: [n(['D3', 'A3', 'D4'], 6, 'half', { dot: true })] },
  ],
};

// 69. Spirited Away - One Summer's Day (C Major, 4/4, div=2 -> 8/bar)
const oneSummersDay: PieceTemplate = {
  id: 'anime-spirited-away-summer',
  title: "Spirited Away — One Summer's Day",
  composer: 'Joe Hisaishi',
  difficultyLabel: 'Anime / Lush C Major',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 84,
  measures: [
    { rh: [n('E5', 2, 'quarter'), n('E5', 2, 'quarter'), n('E5', 2, 'quarter'), n('D5', 1, 'eighth'), n('E5', 1, 'eighth')], lh: seq(['F3', 'C4', 'A4', 'C4', 'E3', 'B3', 'G4', 'B3'], 1, 'eighth') },
    { rh: [n('A5', 2, 'quarter'), n('E5', 6, 'half', { dot: true })], lh: seq(['D3', 'A3', 'F4', 'A3', 'C3', 'G3', 'E4', 'G3'], 1, 'eighth') },
    { rh: [n('D5', 2, 'quarter'), n('D5', 2, 'quarter'), n('D5', 2, 'quarter'), n('C5', 1, 'eighth'), n('D5', 1, 'eighth')], lh: seq(['Bb2', 'F3', 'D4', 'F3', 'A2', 'E3', 'C4', 'E3'], 1, 'eighth') },
    { rh: [n('G5', 2, 'quarter'), n('E5', 6, 'half', { dot: true })], lh: seq(['G2', 'D3', 'B3', 'D3', 'C3', 'G3', 'E4', 'G3'], 1, 'eighth') },
    { rh: [n('C5', 2, 'quarter'), n('D5', 2, 'quarter'), n('E5', 2, 'quarter'), n('G5', 2, 'quarter')], lh: seq(['F3', 'C4', 'A4', 'C4', 'G3', 'D4', 'B4', 'D4'], 1, 'eighth') },
    { rh: [n('A5', 3, 'quarter', { dot: true }), n('G5', 1, 'eighth'), n('E5', 4, 'half')], lh: seq(['A2', 'E3', 'C4', 'E3', 'E3', 'B3', 'G4', 'B3'], 1, 'eighth') },
    { rh: [n('F5', 2, 'quarter'), n('E5', 2, 'quarter'), n('D5', 2, 'quarter'), n('C5', 2, 'quarter')], lh: seq(['D3', 'A3', 'F4', 'A3', 'G2', 'D3', 'B3', 'D3'], 1, 'eighth') },
    { rh: [n('C5', 8, 'whole')], lh: [n(['C3', 'G3', 'E4'], 8, 'whole')] },
  ],
};

// 70. Howl's Moving Castle - Merry-Go-Round of Life (G Minor, 3/4, div=2 -> 6/bar)
const merryGoRoundOfLife: PieceTemplate = {
  id: 'anime-howls-merry-go-round',
  title: "Howl's Moving Castle — Merry-Go-Round",
  composer: 'Joe Hisaishi',
  difficultyLabel: 'Anime / Romantic G Minor Waltz',
  fifths: -2,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 144,
  measures: [
    { rh: [n('D5', 2, 'quarter'), n('G5', 2, 'quarter'), n('Bb5', 2, 'quarter')], lh: [n('G3', 2, 'quarter'), n(['D4', 'G4'], 2, 'quarter'), n(['D4', 'G4'], 2, 'quarter')] },
    { rh: [n('D6', 4, 'half'), n('C6', 2, 'quarter')], lh: [n('C3', 2, 'quarter'), n(['G3', 'Eb4'], 2, 'quarter'), n(['G3', 'Eb4'], 2, 'quarter')] },
    { rh: [n('Bb5', 2, 'quarter'), n('A5', 2, 'quarter'), n('G5', 2, 'quarter')], lh: [n('D3', 2, 'quarter'), n(['A3', 'F#4'], 2, 'quarter'), n(['A3', 'F#4'], 2, 'quarter')] },
    { rh: [n('A5', 6, 'half', { dot: true })], lh: [n('D3', 2, 'quarter'), n(['A3', 'D4'], 2, 'quarter'), n(['A3', 'D4'], 2, 'quarter')] },
    { rh: [n('D5', 2, 'quarter'), n('G5', 2, 'quarter'), n('A5', 2, 'quarter')], lh: [n('G3', 2, 'quarter'), n(['Bb3', 'D4'], 2, 'quarter'), n(['Bb3', 'D4'], 2, 'quarter')] },
    { rh: [n('Bb5', 4, 'half'), n('A5', 2, 'quarter')], lh: [n('Eb3', 2, 'quarter'), n(['G3', 'Bb3'], 2, 'quarter'), n(['G3', 'Bb3'], 2, 'quarter')] },
    { rh: [n('G5', 2, 'quarter'), n('F#5', 2, 'quarter'), n('A5', 2, 'quarter')], lh: [n('D3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter'), n(['A3', 'F#4'], 2, 'quarter')] },
    { rh: [n('G5', 6, 'half', { dot: true })], lh: [n(['G2', 'D3', 'G3'], 6, 'half', { dot: true })] },
  ],
};

// 71. Interstellar - Cornfield Chase (A Minor, 3/4, div=2 -> 6/bar)
const interstellarTheme: PieceTemplate = {
  id: 'film-interstellar-theme',
  title: 'Interstellar — Main Theme Motif',
  composer: 'Hans Zimmer',
  difficultyLabel: 'Film / Patterned 3/4 Ostinato',
  fifths: 0,
  mode: 'minor',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 92,
  measures: [
    { rh: seq(['A4', 'E5', 'A4', 'E5', 'A4', 'E5'], 1, 'eighth'), lh: [n(['F2', 'F3'], 6, 'half', { dot: true })] },
    { rh: seq(['B4', 'E5', 'B4', 'E5', 'B4', 'E5'], 1, 'eighth'), lh: [n(['G2', 'G3'], 6, 'half', { dot: true })] },
    { rh: seq(['C5', 'E5', 'C5', 'E5', 'C5', 'E5'], 1, 'eighth'), lh: [n(['A2', 'A3'], 6, 'half', { dot: true })] },
    { rh: seq(['D5', 'E5', 'D5', 'E5', 'D5', 'B4'], 1, 'eighth'), lh: [n(['E2', 'E3'], 6, 'half', { dot: true })] },
    { rh: seq(['A4', 'E5', 'C5', 'E5', 'A4', 'E5'], 1, 'eighth'), lh: seq(['F2', 'C3', 'F3', 'C3', 'F2', 'C3'], 1, 'eighth') },
    { rh: seq(['B4', 'E5', 'D5', 'E5', 'B4', 'E5'], 1, 'eighth'), lh: seq(['G2', 'D3', 'G3', 'D3', 'G2', 'D3'], 1, 'eighth') },
    { rh: seq(['C5', 'G5', 'E5', 'G5', 'D5', 'G5'], 1, 'eighth'), lh: seq(['A2', 'E3', 'A3', 'E3', 'G2', 'D3'], 1, 'eighth') },
    { rh: [n(['E4', 'A4', 'E5'], 6, 'half', { dot: true })], lh: [n(['A2', 'E3', 'A3'], 6, 'half', { dot: true })] },
  ],
};

// 72. Up - Married Life (F Major, 3/4, div=2 -> 6/bar)
const marriedLife: PieceTemplate = {
  id: 'film-up-married-life',
  title: 'Up — Married Life Waltz',
  composer: 'Michael Giacchino',
  difficultyLabel: 'Film / Playful F Major Waltz',
  fifths: -1,
  mode: 'major',
  beats: 3,
  beatType: 4,
  divisions: 2,
  nativeBpm: 138,
  measures: [
    { rh: [n('F4', 2, 'quarter'), n('A4', 2, 'quarter'), n('C5', 2, 'quarter')], lh: [n('F3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter')] },
    { rh: [n('A4', 6, 'half', { dot: true })], lh: [n('C3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter')] },
    { rh: [n('F4', 2, 'quarter'), n('A4', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('Bb2', 2, 'quarter'), n(['F3', 'Bb3'], 2, 'quarter'), n(['F3', 'Bb3'], 2, 'quarter')] },
    { rh: [n('C5', 6, 'half', { dot: true })], lh: [n('F3', 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter'), n(['A3', 'C4'], 2, 'quarter')] },
    { rh: [n('D5', 2, 'quarter'), n('C5', 2, 'quarter'), n('Bb4', 2, 'quarter')], lh: [n('G2', 2, 'quarter'), n(['D3', 'Bb3'], 2, 'quarter'), n(['D3', 'Bb3'], 2, 'quarter')] },
    { rh: [n('A4', 2, 'quarter'), n('G4', 2, 'quarter'), n('F4', 2, 'quarter')], lh: [n('C3', 2, 'quarter'), n(['E3', 'Bb3'], 2, 'quarter'), n(['E3', 'Bb3'], 2, 'quarter')] },
    { rh: [n('G4', 2, 'quarter'), n('A4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n('C3', 2, 'quarter'), n(['G3', 'Bb3'], 2, 'quarter'), n(['G3', 'E3'], 2, 'quarter')] },
    { rh: [n('F4', 6, 'half', { dot: true })], lh: [n(['F2', 'C3', 'F3'], 6, 'half', { dot: true })] },
  ],
};

// 73. River Flows in You (A Major, 4/4, div=4 -> 16/bar)
const riverFlows: PieceTemplate = {
  id: 'pop-river-flows-in-you',
  title: 'River Flows in You (Theme)',
  composer: 'Yiruma',
  difficultyLabel: 'Modern Piano / A Major Arpeggios',
  fifths: 3,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 72,
  measures: [
    { rh: [n('A5', 2, 'eighth'), n('G#5', 2, 'eighth'), n('A5', 2, 'eighth'), n('G#5', 2, 'eighth'), n('A5', 2, 'eighth'), n('E5', 2, 'eighth'), n('A5', 2, 'eighth'), n('D5', 2, 'eighth')], lh: seq(['F#2', 'C#3', 'A3', 'C#3', 'D2', 'A2', 'F#3', 'A2'], 2, 'eighth') },
    { rh: [n('A5', 2, 'eighth'), n('G#5', 2, 'eighth'), n('A5', 2, 'eighth'), n('E5', 2, 'eighth'), n('C#5', 4, 'quarter'), n('B4', 4, 'quarter')], lh: seq(['A2', 'E3', 'C#4', 'E3', 'E2', 'B2', 'G#3', 'B2'], 2, 'eighth') },
    { rh: [n('A4', 2, 'eighth'), n('B4', 2, 'eighth'), n('C#5', 4, 'quarter'), n('D5', 4, 'quarter'), n('E5', 4, 'quarter')], lh: seq(['F#2', 'C#3', 'A3', 'C#3', 'D2', 'A2', 'F#3', 'A2'], 2, 'eighth') },
    { rh: [n('C#5', 4, 'quarter'), n('B4', 12, 'half', { dot: true })], lh: seq(['A2', 'E3', 'C#4', 'E3', 'E2', 'B2', 'G#3', 'B2'], 2, 'eighth') },
    { rh: [n('A5', 2, 'eighth'), n('G#5', 2, 'eighth'), n('A5', 2, 'eighth'), n('E5', 2, 'eighth'), n('A5', 2, 'eighth'), n('D5', 2, 'eighth'), n('A5', 2, 'eighth'), n('C#5', 2, 'eighth')], lh: seq(['F#2', 'C#3', 'A3', 'C#3', 'D2', 'A2', 'F#3', 'A2'], 2, 'eighth') },
    { rh: [n('B4', 2, 'eighth'), n('C#5', 2, 'eighth'), n('D5', 2, 'eighth'), n('E5', 2, 'eighth'), n('C#5', 4, 'quarter'), n('B4', 4, 'quarter')], lh: seq(['A2', 'E3', 'C#4', 'E3', 'E2', 'B2', 'G#3', 'B2'], 2, 'eighth') },
    { rh: [n('A4', 2, 'eighth'), n('E5', 2, 'eighth'), n('D5', 2, 'eighth'), n('C#5', 2, 'eighth'), n('B4', 4, 'quarter'), n('G#4', 4, 'quarter')], lh: seq(['D2', 'A2', 'F#3', 'A2', 'E2', 'B2', 'G#3', 'B2'], 2, 'eighth') },
    { rh: [n(['C#5', 'A5'], 16, 'whole')], lh: [n(['A2', 'E3', 'A3'], 16, 'whole')] },
  ],
};

// 74. Comptine d'un autre été (Amélie) (E Minor, 4/4, div=2 -> 8/bar)
const comptineAmelie: PieceTemplate = {
  id: 'film-amelie-comptine',
  title: "Amélie — Comptine d'un autre été",
  composer: 'Yann Tiersen',
  difficultyLabel: 'Modern Film / Steady E Minor',
  fifths: 1,
  mode: 'minor',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 100,
  measures: [
    { rh: [n('B4', 4, 'half'), n('C5', 2, 'quarter'), n('B4', 2, 'quarter')], lh: seq(['E3', 'G3', 'B3', 'G3', 'E3', 'G3', 'B3', 'G3'], 1, 'eighth') },
    { rh: [n('A4', 4, 'half'), n('B4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: seq(['G2', 'B2', 'D3', 'B2', 'G2', 'B2', 'D3', 'B2'], 1, 'eighth') },
    { rh: [n('G4', 4, 'half'), n('A4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: seq(['B2', 'D3', 'F#3', 'D3', 'B2', 'D3', 'F#3', 'D3'], 1, 'eighth') },
    { rh: [n('F#4', 6, 'half', { dot: true }), n('G4', 2, 'quarter')], lh: seq(['D3', 'F#3', 'A3', 'F#3', 'D3', 'F#3', 'A3', 'F#3'], 1, 'eighth') },
    { rh: seq(['B4', 'G4', 'E4', 'G4', 'B4', 'C5', 'B4', 'A4'], 1, 'eighth'), lh: seq(['E3', 'G3', 'B3', 'G3', 'E3', 'G3', 'B3', 'G3'], 1, 'eighth') },
    { rh: seq(['D5', 'B4', 'G4', 'B4', 'D5', 'C5', 'B4', 'A4'], 1, 'eighth'), lh: seq(['G2', 'B2', 'D3', 'B2', 'G2', 'B2', 'D3', 'B2'], 1, 'eighth') },
    { rh: seq(['B4', 'F#4', 'D4', 'F#4', 'B4', 'A4', 'G4', 'F#4'], 1, 'eighth'), lh: seq(['B2', 'D3', 'F#3', 'D3', 'B2', 'D3', 'F#3', 'D3'], 1, 'eighth') },
    { rh: [n(['E4', 'B4'], 8, 'whole')], lh: [n(['E2', 'B2', 'E3'], 8, 'whole')] },
  ],
};

// 75. Scott Joplin - The Entertainer (C Major, 4/4, div=4 -> 16/bar)
const theEntertainer: PieceTemplate = {
  id: 'rag-joplin-entertainer',
  title: 'The Entertainer (Ragtime Opening)',
  composer: 'Scott Joplin',
  difficultyLabel: 'Ragtime / Syncopated Stride C Major',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 88,
  measures: [
    { rh: seq(['D5', 'E5', 'C5', 'A4', 'B4', 'G4', 'D4', 'E4'], 2, 'eighth'), lh: [n('C3', 4, 'quarter'), n(['E3', 'G3', 'C4'], 4, 'quarter'), n('G2', 4, 'quarter'), n(['D3', 'G3', 'B3'], 4, 'quarter')] },
    { rh: seq(['C4', 'A3', 'B3', 'G3', 'D5', 'D#5', 'E5', 'C5'], 2, 'eighth'), lh: [n('A2', 4, 'quarter'), n(['E3', 'A3', 'C4'], 4, 'quarter'), n('G2', 4, 'quarter'), n(['D3', 'G3', 'B3'], 4, 'quarter')] },
    { rh: [n('D4', 2, 'eighth'), n('D#4', 2, 'eighth'), n('E4', 2, 'eighth'), n('C5', 4, 'quarter'), n('E4', 2, 'eighth'), n('C5', 4, 'quarter')], lh: [n('C3', 4, 'quarter'), n(['G3', 'C4', 'E4'], 4, 'quarter'), n('G2', 4, 'quarter'), n(['G3', 'C4', 'E4'], 4, 'quarter')] },
    { rh: [n('E4', 2, 'eighth'), n('C5', 10, 'half', { dot: true }), n('C5', 2, 'eighth'), n('D5', 2, 'eighth')], lh: [n('C3', 4, 'quarter'), n(['G3', 'C4', 'E4'], 4, 'quarter'), n('G2', 4, 'quarter'), n(['G3', 'B3'], 4, 'quarter')] },
    { rh: [n('D#5', 2, 'eighth'), n('E5', 2, 'eighth'), n('C5', 2, 'eighth'), n('D5', 2, 'eighth'), n('E5', 2, 'eighth'), n('B4', 2, 'eighth'), n('D5', 4, 'quarter')], lh: [n('C3', 4, 'quarter'), n(['G3', 'C4'], 4, 'quarter'), n('G2', 4, 'quarter'), n(['G3', 'B3', 'F4'], 4, 'quarter')] },
    { rh: [n('C5', 8, 'half'), n('D4', 2, 'eighth'), n('D#4', 2, 'eighth'), n('E4', 2, 'eighth'), n('C5', 2, 'eighth')], lh: [n('C3', 4, 'quarter'), n(['G3', 'C4', 'E4'], 4, 'quarter'), n('G2', 4, 'quarter'), n(['G3', 'C4'], 4, 'quarter')] },
    { rh: [n('E4', 2, 'eighth'), n('C5', 4, 'quarter'), n('E4', 2, 'eighth'), n('C5', 8, 'half')], lh: [n('A2', 4, 'quarter'), n(['E3', 'A3', 'C4'], 4, 'quarter'), n('F2', 4, 'quarter'), n(['C3', 'F3', 'A3'], 4, 'quarter')] },
    { rh: [n('A4', 2, 'eighth'), n('G4', 2, 'eighth'), n('F#4', 2, 'eighth'), n('A4', 2, 'eighth'), n('C5', 4, 'quarter'), n('G4', 4, 'quarter')], lh: [n('G2', 4, 'quarter'), n(['D3', 'G3', 'B3'], 4, 'quarter'), n(['C3', 'G3', 'C4'], 8, 'half')] },
  ],
};

// 76. Scott Joplin - Maple Leaf Rag (Ab Major, 4/4, div=4 -> 16/bar)
const mapleLeafRag: PieceTemplate = {
  id: 'rag-joplin-maple-leaf',
  title: 'Maple Leaf Rag (Opening Motif)',
  composer: 'Scott Joplin',
  difficultyLabel: 'Ragtime / Ab Major Stride',
  fifths: -4,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 4,
  nativeBpm: 96,
  measures: [
    { rh: [rest(2, 'eighth'), n('Ab4', 2, 'eighth'), n(['C5', 'Eb5'], 2, 'eighth'), n('Ab5', 4, 'quarter'), n('G4', 2, 'eighth'), n(['Bb4', 'Eb5'], 2, 'eighth'), n('G5', 2, 'eighth')], lh: [n('Ab2', 4, 'quarter'), n(['Eb3', 'Ab3', 'C4'], 4, 'quarter'), n('Eb2', 4, 'quarter'), n(['Eb3', 'G3', 'Bb3'], 4, 'quarter')] },
    { rh: [rest(2, 'eighth'), n('Ab4', 2, 'eighth'), n(['C5', 'Eb5'], 2, 'eighth'), n('Ab5', 4, 'quarter'), n('G4', 2, 'eighth'), n(['Bb4', 'Eb5'], 2, 'eighth'), n('G5', 2, 'eighth')], lh: [n('Ab2', 4, 'quarter'), n(['Eb3', 'Ab3', 'C4'], 4, 'quarter'), n('Eb2', 4, 'quarter'), n(['Eb3', 'G3', 'Bb3'], 4, 'quarter')] },
    { rh: [rest(2, 'eighth'), n('F4', 2, 'eighth'), n(['Ab4', 'Db5'], 2, 'eighth'), n('F5', 4, 'quarter'), n('F4', 2, 'eighth'), n(['Ab4', 'C5'], 2, 'eighth'), n('Eb5', 2, 'eighth')], lh: [n('Db3', 4, 'quarter'), n(['F3', 'Ab3'], 4, 'quarter'), n('C3', 4, 'quarter'), n(['Eb3', 'Ab3'], 4, 'quarter')] },
    { rh: [n('C5', 4, 'quarter'), n('Bb4', 4, 'quarter'), n('Ab4', 8, 'half')], lh: [n('Eb3', 4, 'quarter'), n(['G3', 'Db4'], 4, 'quarter'), n(['Ab2', 'Eb3', 'Ab3'], 8, 'half')] },
    { rh: seq(['Ab4', 'C5', 'Eb5', 'Ab5', 'G5', 'Eb5', 'Db5', 'Bb4'], 2, 'eighth'), lh: [n('Ab2', 4, 'quarter'), n(['Eb3', 'C4'], 4, 'quarter'), n('Eb2', 4, 'quarter'), n(['G3', 'Bb3'], 4, 'quarter')] },
    { rh: seq(['C5', 'Eb5', 'Ab5', 'Eb5', 'Db5', 'Bb4', 'G4', 'Eb4'], 2, 'eighth'), lh: [n('Ab2', 4, 'quarter'), n(['Eb3', 'C4'], 4, 'quarter'), n('Eb3', 4, 'quarter'), n(['G3', 'Db4'], 4, 'quarter')] },
    { rh: [n('F4', 4, 'quarter'), n('Ab4', 4, 'quarter'), n('Eb5', 4, 'quarter'), n('Db5', 4, 'quarter')], lh: [n('Db3', 4, 'quarter'), n(['F3', 'Ab3'], 4, 'quarter'), n('Eb3', 4, 'quarter'), n(['G3', 'Db4'], 4, 'quarter')] },
    { rh: [n(['Ab4', 'C5', 'Eb5'], 16, 'whole')], lh: [n(['Ab2', 'Eb3', 'Ab3'], 16, 'whole')] },
  ],
};

// 77. Heart and Soul - Classic Duet Pattern (C Major, 4/4, div=2 -> 8/bar)
const heartAndSoul: PieceTemplate = {
  id: 'pop-heart-and-soul',
  title: 'Heart and Soul (Classic Swing)',
  composer: 'Hoagy Carmichael',
  difficultyLabel: 'Beginner Pop / I-vi-IV-V Swing',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 110,
  measures: [
    { rh: [n('C5', 2, 'quarter'), n('C5', 2, 'quarter'), n('C5', 4, 'half')], lh: [n('C3', 2, 'quarter'), n(['E3', 'G3'], 2, 'quarter'), n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter')] },
    { rh: [n('C5', 2, 'quarter'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth'), n('B4', 2, 'quarter'), n('C5', 1, 'eighth'), n('D5', 1, 'eighth')], lh: [n('F2', 2, 'quarter'), n(['C3', 'F3'], 2, 'quarter'), n('G2', 2, 'quarter'), n(['D3', 'G3'], 2, 'quarter')] },
    { rh: [n('E5', 2, 'quarter'), n('E5', 2, 'quarter'), n('E5', 4, 'half')], lh: [n('C3', 2, 'quarter'), n(['E3', 'G3'], 2, 'quarter'), n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter')] },
    { rh: [n('E5', 2, 'quarter'), n('D5', 1, 'eighth'), n('C5', 1, 'eighth'), n('D5', 2, 'quarter'), n('E5', 1, 'eighth'), n('F5', 1, 'eighth')], lh: [n('F2', 2, 'quarter'), n(['C3', 'F3'], 2, 'quarter'), n('G2', 2, 'quarter'), n(['D3', 'G3'], 2, 'quarter')] },
    { rh: [n('G5', 4, 'half'), n('C5', 4, 'half')], lh: [n('C3', 2, 'quarter'), n(['E3', 'G3'], 2, 'quarter'), n('A2', 2, 'quarter'), n(['E3', 'A3'], 2, 'quarter')] },
    { rh: [n('A5', 3, 'quarter', { dot: true }), n('G5', 1, 'eighth'), n('F5', 2, 'quarter'), n('E5', 2, 'quarter')], lh: [n('F2', 2, 'quarter'), n(['C3', 'F3'], 2, 'quarter'), n('G2', 2, 'quarter'), n(['D3', 'G3'], 2, 'quarter')] },
    { rh: [n('D5', 2, 'quarter'), n('E5', 2, 'quarter'), n('F5', 2, 'quarter'), n('D5', 2, 'quarter')], lh: [n('F2', 4, 'half'), n('G2', 4, 'half')] },
    { rh: [n('C5', 8, 'whole')], lh: [n(['C3', 'G3', 'C4'], 8, 'whole')] },
  ],
};

// 78. Fly Me to the Moon (Jazz Standard Changes in C, 4/4, div=2 -> 8/bar)
const flyMeToTheMoon: PieceTemplate = {
  id: 'jazz-fly-me-moon',
  title: 'Fly Me to the Moon (Swing Changes)',
  composer: 'Bart Howard',
  difficultyLabel: 'Jazz Standard / ii-V-I C Major',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 120,
  measures: [
    { rh: [n('C5', 2, 'quarter'), n('B4', 1, 'eighth'), n('A4', 1, 'eighth'), n('G4', 2, 'quarter'), n('F4', 2, 'quarter')], lh: [n('A2', 4, 'half'), n(['G3', 'C4', 'E4'], 4, 'half')] },
    { rh: [n('G4', 1, 'eighth'), n('A4', 1, 'eighth'), n('C5', 2, 'quarter'), n('B4', 4, 'half')], lh: [n('D3', 4, 'half'), n(['F3', 'A3', 'C4'], 4, 'half')] },
    { rh: [n('A4', 2, 'quarter'), n('G4', 1, 'eighth'), n('F4', 1, 'eighth'), n('E4', 4, 'half')], lh: [n('G2', 4, 'half'), n(['F3', 'B3', 'D4'], 4, 'half')] },
    { rh: [rest(2, 'quarter'), n('E4', 2, 'quarter'), n('G4', 2, 'quarter'), n('C5', 2, 'quarter')], lh: [n('C3', 4, 'half'), n(['E3', 'G3', 'B3'], 4, 'half')] },
    { rh: [n('A4', 2, 'quarter'), n('G4', 1, 'eighth'), n('F4', 1, 'eighth'), n('E4', 2, 'quarter'), n('D4', 2, 'quarter')], lh: [n('F2', 4, 'half'), n(['E3', 'A3', 'C4'], 4, 'half')] },
    { rh: [n('E4', 2, 'quarter'), n('F4', 2, 'quarter'), n('G4', 4, 'half')], lh: [n('D3', 4, 'half'), n(['F3', 'A3', 'B3'], 4, 'half')] },
    { rh: [n('E4', 2, 'quarter'), n('G4', 2, 'quarter'), n('F4', 2, 'quarter'), n('D4', 2, 'quarter')], lh: [n('E2', 4, 'half'), n(['G#3', 'D4'], 4, 'half')] },
    { rh: [n('C4', 8, 'whole')], lh: [n(['A2', 'E3', 'G3', 'C4'], 8, 'whole')] },
  ],
};

// 79. Autumn Leaves (G Minor Jazz Changes, 4/4, div=2 -> 8/bar)
const autumnLeaves: PieceTemplate = {
  id: 'jazz-autumn-leaves',
  title: 'Autumn Leaves (Jazz Progression)',
  composer: 'Joseph Kosma',
  difficultyLabel: 'Jazz Standard / G Minor ii-V-I',
  fifths: -2,
  mode: 'minor',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 118,
  measures: [
    { rh: [rest(2, 'quarter'), n('G4', 2, 'quarter'), n('A4', 2, 'quarter'), n('Bb4', 2, 'quarter')], lh: [n(['C3', 'Eb3', 'G3', 'Bb3'], 8, 'whole')] },
    { rh: [n('Eb5', 8, 'whole')], lh: [n(['F2', 'Eb3', 'A3', 'C4'], 8, 'whole')] },
    { rh: [rest(2, 'quarter'), n('F4', 2, 'quarter'), n('G4', 2, 'quarter'), n('A4', 2, 'quarter')], lh: [n(['Bb2', 'D3', 'F3', 'A3'], 8, 'whole')] },
    { rh: [n('D5', 8, 'whole')], lh: [n(['Eb2', 'D3', 'G3', 'Bb3'], 8, 'whole')] },
    { rh: [rest(2, 'quarter'), n('Eb4', 2, 'quarter'), n('F4', 2, 'quarter'), n('G4', 2, 'quarter')], lh: [n(['A2', 'G3', 'C4', 'Eb4'], 8, 'whole')] },
    { rh: [n('C5', 8, 'whole')], lh: [n(['D2', 'F#3', 'C4', 'Eb4'], 8, 'whole')] },
    { rh: [n('Bb4', 4, 'half'), n('A4', 4, 'half')], lh: [n(['G2', 'F3', 'Bb3', 'D4'], 8, 'whole')] },
    { rh: [n('G4', 8, 'whole')], lh: [n(['G2', 'D3', 'G3'], 8, 'whole')] },
  ],
};

// 80. 12-Bar Blues Shuffle in C (C Major / Blues, 4/4, div=2 -> 8/bar)
const bluesShuffleC: PieceTemplate = {
  id: 'blues-12bar-shuffle-c',
  title: '12-Bar Blues Shuffle in C',
  composer: 'Traditional Blues Style',
  difficultyLabel: 'Blues / 12-Bar Riff & Boogie Bass',
  fifths: 0,
  mode: 'major',
  beats: 4,
  beatType: 4,
  divisions: 2,
  nativeBpm: 112,
  measures: [
    { rh: [n('C5', 2, 'quarter'), n('Eb5', 2, 'quarter'), n('E5', 2, 'quarter'), n('G5', 2, 'quarter')], lh: [n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter'), n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter')] },
    { rh: [n('G5', 2, 'quarter'), n('Eb5', 2, 'quarter'), n('C5', 4, 'half')], lh: [n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter'), n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter')] },
    { rh: [n('C5', 2, 'quarter'), n('Eb5', 2, 'quarter'), n('F5', 2, 'quarter'), n('Gb5', 2, 'quarter')], lh: [n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter'), n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'Bb3'], 2, 'quarter')] },
    { rh: [n('G5', 4, 'half'), n('E5', 4, 'half')], lh: [n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter'), n(['C3', 'Bb3'], 2, 'quarter'), n(['C3', 'G3'], 2, 'quarter')] },
    { rh: [n('F5', 2, 'quarter'), n('Eb5', 2, 'quarter'), n('C5', 4, 'half')], lh: [n(['F2', 'C3'], 2, 'quarter'), n(['F2', 'D3'], 2, 'quarter'), n(['F2', 'C3'], 2, 'quarter'), n(['F2', 'D3'], 2, 'quarter')] },
    { rh: [n('Eb5', 2, 'quarter'), n('C5', 2, 'quarter'), n('A4', 4, 'half')], lh: [n(['F2', 'C3'], 2, 'quarter'), n(['F2', 'D3'], 2, 'quarter'), n(['F2', 'Eb3'], 2, 'quarter'), n(['F2', 'C3'], 2, 'quarter')] },
    { rh: [n('C5', 2, 'quarter'), n('E5', 2, 'quarter'), n('G5', 4, 'half')], lh: [n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter'), n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter')] },
    { rh: [n('A5', 2, 'quarter'), n('G5', 2, 'quarter'), n('E5', 4, 'half')], lh: [n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter'), n(['C3', 'G3'], 2, 'quarter'), n(['C3', 'A3'], 2, 'quarter')] },
    { rh: [n('G5', 2, 'quarter'), n('F5', 2, 'quarter'), n('D5', 4, 'half')], lh: [n(['G2', 'D3'], 2, 'quarter'), n(['G2', 'E3'], 2, 'quarter'), n(['G2', 'D3'], 2, 'quarter'), n(['G2', 'E3'], 2, 'quarter')] },
    { rh: [n('F5', 2, 'quarter'), n('Eb5', 2, 'quarter'), n('C5', 4, 'half')], lh: [n(['F2', 'C3'], 2, 'quarter'), n(['F2', 'D3'], 2, 'quarter'), n(['F2', 'C3'], 2, 'quarter'), n(['F2', 'D3'], 2, 'quarter')] },
    { rh: [n('C5', 2, 'quarter'), n('Eb5', 2, 'quarter'), n('E5', 2, 'quarter'), n('G5', 2, 'quarter')], lh: [n(['C3', 'G3'], 2, 'quarter'), n(['A2', 'E3'], 2, 'quarter'), n(['D3', 'F3'], 2, 'quarter'), n(['G2', 'D3'], 2, 'quarter')] },
    { rh: [n(['C5', 'E5', 'Bb5'], 8, 'whole')], lh: [n(['C3', 'G3', 'Bb3'], 8, 'whole')] },
  ],
};

export const POP_AND_GAME_TEMPLATES: PieceTemplate[] = [
  marioOverworld,
  marioUnderground,
  zeldaMain,
  songOfStorms,
  zeldasLullaby,
  lostWoods,
  tetrisTheme,
  minecraftSweden,
  minecraftWetHands,
  megalovania,
  fallenDown,
  greenHillZone,
  palletTown,
  ffPrelude,
  hedwigsTheme,
  imperialMarch,
  jurassicPark,
  hesAPirate,
  oneSummersDay,
  merryGoRoundOfLife,
  interstellarTheme,
  marriedLife,
  riverFlows,
  comptineAmelie,
  theEntertainer,
  mapleLeafRag,
  heartAndSoul,
  flyMeToTheMoon,
  autumnLeaves,
  bluesShuffleC,
];
