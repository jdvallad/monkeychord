import { analyzeScoreDifficulty, DEFAULT_WEIGHT_PARAMS } from '../core/difficultyEngine';
import { parseMusicXml } from '../core/musicxmlParser';
import {
  CoreSkillId,
  CorpusDifficultyTier,
  CorpusFolderId,
  CorpusPiece,
  ParsedScore,
} from '../core/types';

export interface CorpusFolderDefinition {
  id: CorpusFolderId;
  label: string;
  shortLabel: string;
  description: string;
}

export const CORPUS_FOLDERS: readonly CorpusFolderDefinition[] = [
  {
    id: 'method-etudes',
    label: 'Method Books & Finger Studies',
    shortLabel: 'Method & Studies',
    description:
      '5-key home-position drills, waltz studies, sonatinas, and progressive sight-reading etudes.',
  },
  {
    id: 'baroque-classical',
    label: 'Baroque & Classical Repertoire',
    shortLabel: 'Baroque & Classical',
    description:
      'Bach minuets & preludes, Handel, Pachelbel, Scarlatti, Mozart, Haydn, and Beethoven themes.',
  },
  {
    id: 'romantic-lyric',
    label: 'Romantic & Lyric Piano',
    shortLabel: 'Romantic & Lyric',
    description:
      'Chopin, Schumann, Brahms, Schubert, Grieg, Tchaikovsky, Satie, and Debussy miniatures.',
  },
  {
    id: 'video-games',
    label: 'Video Game Soundtracks',
    shortLabel: 'Video Games',
    description:
      'Nintendo classics, RPG crystal preludes, chill indie themes, and syncopated game riffs.',
  },
  {
    id: 'film-anime',
    label: 'Film, Anime & Screen',
    shortLabel: 'Film & Anime',
    description:
      'Iconic cinematic themes, Studio Ghibli waltzes, and modern screen piano arrangements.',
  },
  {
    id: 'jazz-rag-blues',
    label: 'Jazz, Ragtime, Pop & Blues',
    shortLabel: 'Jazz, Rag & Blues',
    description:
      'Syncopated ragtime stride, ii–V–I swing voicings, 12-bar blues riffs, and pop ballads.',
  },
  {
    id: 'custom',
    label: 'Imported Scores (.musicxml / .mxl)',
    shortLabel: 'Imported',
    description:
      'Your custom MusicXML and compressed MXL scores stored locally in the browser.',
  },
] as const;

export const CORPUS_FOLDER_BY_ID: Record<CorpusFolderId, CorpusFolderDefinition> =
  Object.fromEntries(CORPUS_FOLDERS.map((f) => [f.id, f])) as Record<
    CorpusFolderId,
    CorpusFolderDefinition
  >;

export interface DifficultyTierMeta {
  tier: CorpusDifficultyTier;
  name: string;
  badgeText: string;
  badgeClass: string;
}

export const DIFFICULTY_TIER_META: Record<CorpusDifficultyTier, DifficultyTierMeta> = {
  1: {
    tier: 1,
    name: 'Starter',
    badgeText: 'Lvl 1 · Starter',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  },
  2: {
    tier: 2,
    name: 'Beginner',
    badgeText: 'Lvl 2 · Beginner',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  },
  3: {
    tier: 3,
    name: 'Late Beginner',
    badgeText: 'Lvl 3 · Late Beginner',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  },
  4: {
    tier: 4,
    name: 'Intermediate',
    badgeText: 'Lvl 4 · Intermediate',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/35',
  },
  5: {
    tier: 5,
    name: 'Early Advanced',
    badgeText: 'Lvl 5 · Early Advanced',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  },
};

export const BUILTIN_FOLDER_BY_ID: Record<string, CorpusFolderId> = {
  // Method Books & Finger Studies (21)
  'beyer-op101-1': 'method-etudes',
  'beyer-op101-08': 'method-etudes',
  'beyer-op101-12': 'method-etudes',
  'beyer-op101-17': 'method-etudes',
  'beyer-op101-25': 'method-etudes',
  'beyer-melody-g': 'method-etudes',
  'gurlitt-dance-c': 'method-etudes',
  'czerny-op599-11': 'method-etudes',
  'czerny-op599-19': 'method-etudes',
  'czerny-op139-1': 'method-etudes',
  'czerny-op821-01': 'method-etudes',
  'diabelli-op125-1': 'method-etudes',
  'gurlitt-op117-1': 'method-etudes',
  'bartok-mikro-style': 'method-etudes',
  'bartok-allegretto': 'method-etudes',
  'kabalevsky-op39-1': 'method-etudes',
  'clementi-op36-1': 'method-etudes',
  'kuhlau-sonatina-c': 'method-etudes',
  'burgmuller-innocence': 'method-etudes',
  'burgmuller-arabesque': 'method-etudes',
  'burgmuller-ballade': 'method-etudes',

  // Baroque & Classical Repertoire (28)
  'petzold-minuet-g': 'baroque-classical',
  'petzold-minuet-gm': 'baroque-classical',
  'bach-prelude-c': 'baroque-classical',
  'bach-musette-d': 'baroque-classical',
  'bach-invention-1': 'baroque-classical',
  'bach-prelude-cm': 'baroque-classical',
  'bach-march-d': 'baroque-classical',
  'bach-polonaise-gm': 'baroque-classical',
  'bach-prelude-dm': 'baroque-classical',
  'bach-air-g': 'baroque-classical',
  'handel-sarabande-dm': 'baroque-classical',
  'handel-gavotte-g': 'baroque-classical',
  'pachelbel-canon-d': 'baroque-classical',
  'clarke-prince-denmark': 'baroque-classical',
  'vivaldi-spring': 'baroque-classical',
  'scarlatti-k32': 'baroque-classical',
  'haydn-surprise': 'baroque-classical',
  'haydn-scherzando-f': 'baroque-classical',
  'mozart-k265': 'baroque-classical',
  'mozart-k545': 'baroque-classical',
  'mozart-alla-turca': 'baroque-classical',
  'mozart-eine-kleine': 'baroque-classical',
  'beethoven-ode-joy': 'baroque-classical',
  'beethoven-ecossaise-g': 'baroque-classical',
  'beethoven-sonatina-g': 'baroque-classical',
  'beethoven-pathetique-2': 'baroque-classical',
  'beethoven-fur-elise': 'baroque-classical',
  'beethoven-moonlight-1': 'baroque-classical',

  // Romantic & Lyric Piano (19)
  'schubert-waltz-bm': 'romantic-lyric',
  'schumann-melodie': 'romantic-lyric',
  'schumann-happy-farmer': 'romantic-lyric',
  'chopin-em-prelude': 'romantic-lyric',
  'chopin-prelude-a': 'romantic-lyric',
  'chopin-prelude-cm': 'romantic-lyric',
  'chopin-nocturne-9-2': 'romantic-lyric',
  'chopin-waltz-am': 'romantic-lyric',
  'chopin-minute-waltz': 'romantic-lyric',
  'brahms-lullaby': 'romantic-lyric',
  'tchaikovsky-old-french': 'romantic-lyric',
  'tchaikovsky-morning-prayer': 'romantic-lyric',
  'grieg-morning': 'romantic-lyric',
  'grieg-arietta-12': 'romantic-lyric',
  'liszt-liebestraum-3': 'romantic-lyric',
  'satie-gymnopedie-1': 'romantic-lyric',
  'satie-gnossienne-1': 'romantic-lyric',
  'debussy-arabesque-1': 'romantic-lyric',
  'debussy-clair-de-lune': 'romantic-lyric',

  // Video Game Soundtracks (24)
  'game-mario-overworld': 'video-games',
  'game-mario-underground': 'video-games',
  'game-zelda-main': 'video-games',
  'game-zelda-storms': 'video-games',
  'game-zeldas-lullaby': 'video-games',
  'game-lost-woods': 'video-games',
  'game-tetris-korobeiniki': 'video-games',
  'game-minecraft-sweden': 'video-games',
  'game-minecraft-wet-hands': 'video-games',
  'game-undertale-megalovania': 'video-games',
  'game-undertale-fallen-down': 'video-games',
  'game-sonic-green-hill': 'video-games',
  'game-pokemon-pallet': 'video-games',
  'game-pokemon-center': 'video-games',
  'game-ff-prelude': 'video-games',
  'game-ff7-tifa': 'video-games',
  'game-ff7-main': 'video-games',
  'game-ff7-aerith': 'video-games',
  'game-ff7-cosmo': 'video-games',
  'game-ff7-gold-saucer': 'video-games',
  'game-ff7-one-winged': 'video-games',
  'game-nier-weight': 'video-games',
  'game-exp33-alicia': 'video-games',
  'game-exp33-verso': 'video-games',
  'game-rush-e': 'video-games',

  // Film, Anime & Screen (10)
  'film-hedwigs-theme': 'film-anime',
  'film-imperial-march': 'film-anime',
  'film-jurassic-park': 'film-anime',
  'film-pirates-theme': 'film-anime',
  'anime-spirited-away-summer': 'film-anime',
  'anime-howls-merry-go-round': 'film-anime',
  'film-interstellar-theme': 'film-anime',
  'film-up-married-life': 'film-anime',
  'film-amelie-comptine': 'film-anime',
  'film-rocky-final-bell': 'film-anime',

  // Jazz, Ragtime, Pop & Blues (12)
  'joplin-entertainer': 'jazz-rag-blues',
  'rag-joplin-entertainer': 'jazz-rag-blues',
  'rag-joplin-maple-leaf': 'jazz-rag-blues',
  'pop-heart-and-soul': 'jazz-rag-blues',
  'jazz-fly-me-moon': 'jazz-rag-blues',
  'jazz-autumn-leaves': 'jazz-rag-blues',
  'jazz-my-funny-valentine': 'jazz-rag-blues',
  'blues-12bar-shuffle-c': 'jazz-rag-blues',
  'pop-river-flows-in-you': 'jazz-rag-blues',
  'pop-hey-jude': 'jazz-rag-blues',
  'pop-flower-dance': 'jazz-rag-blues',
  'pop-luv-letter': 'jazz-rag-blues',
};

const CURATED_SUMMARIES: Record<string, string> = {
  'beyer-op101-1': 'Stationary C4–G4 five-finger melody anchored by sustained bass whole & half notes.',
  'beyer-op101-12': '3/4 waltz pulse with simple G-major bass chords and five-finger treble motion.',
  'czerny-op599-11': 'Steady five-finger scale patterns pairing stepwise RH movement with light bass roots.',
  'czerny-op599-19': 'Reading 1 sharp (F#) cleanly in 3/4 time across connected treble phrases.',
  'czerny-op139-1': 'Crisp 8th-note scalar runs inside a stable five-finger classical hand frame.',
  'diabelli-op125-1': 'Classic beginner sight-reading drill focusing on stepwise intervals and steady pulse.',
  'gurlitt-op117-1': 'Lyrical 1-flat (Bb) phrasing balancing calm bass roots with singing melody.',
  'bartok-mikro-style': 'Parallel and contrary motion between hands for equal treble/bass independence.',
  'kabalevsky-op39-1': 'Natural A-minor 2/4 motif building crisp articulation and clean bass responses.',
  'clementi-op36-1': 'Classical sonatina texture blending Alberti bass patterns, broken chords, and short scales.',
  'kuhlau-sonatina-c': 'Broken-chord openings followed by classical scales and Alberti accompaniment.',
  'burgmuller-arabesque': 'Rapid 16th-note treble runs alternating against staccato off-beat bass chords.',
  'burgmuller-ballade': 'Driving 6/8 compound meter with dramatic minor chordal punctuation.',
  'petzold-minuet-g': 'Graceful 3/4 Baroque phrasing combining 8th-note melodies with independent bass movement.',
  'petzold-minuet-gm': '2-flat G minor phrasing introducing raised leading-tone accidentals (F# / E natural).',
  'bach-prelude-c': 'Iconic 16th-note broken-chord arpeggio cycle with shifting harmonic bass steps.',
  'bach-musette-d': '2/4 D-major dance pairing octave drone leaps in LH with crisp 8th-note RH figures.',
  'bach-invention-1': 'Two-voice imitative counterpoint demanding independent tracking of both clefs.',
  'bach-prelude-cm': 'Rapid broken minor/diminished arpeggio patterns across 3 flats (C minor).',
  'bach-march-d': 'Lively 2-sharp Baroque march with crisp dotted figures and two-hand imitation.',
  'bach-polonaise-gm': '3/4 minor dance featuring ornamental 8th/16th rhythms and chromatic passing tones.',
  'bach-prelude-dm': 'Perpetual broken-triad arpeggios in D minor shifting steadily across barlines.',
  'bach-air-g': 'Long cantabile treble lines supported by descending walking bass octaves.',
  'handel-sarabande-dm': 'Stately 3/4 chordal progressions in D minor emphasizing block triad reading.',
  'pachelbel-canon-d': 'Recurring descending ground bass supporting gradually busier 8th/16th treble patterns.',
  'clarke-prince-denmark': 'Bright D-major ceremonial march with crisp treble intervals and harmonic cadence.',
  'vivaldi-spring': 'Vibrant 4-sharp E-major violin motif arranged with rhythmic string-style double stops.',
  'scarlatti-k32': 'Sparse Baroque 3/4 voicing in D minor highlighting expressive wide-interval shapes.',
  'haydn-surprise': 'Clean classical 2/4 symmetry ideal for instant rhythm and triad recognition.',
  'mozart-k265': 'Clean C-major theme & variation sight-reading with balanced classical symmetry.',
  'mozart-k545': 'Alberti 8th-note LH ostinato paired with nimble 16th-note scales and register shifts.',
  'mozart-alla-turca': 'Quick A-minor 16th-note turns over steady 2/4 pulse and crisp cadence chords.',
  'mozart-eine-kleine': 'Energetic G-major classical triads and octave leaps in rhythmic string style.',
  'beethoven-ode-joy': 'Accessible five-key classical theme in C major with simple bass fifths/triads.',
  'beethoven-ecossaise-g': 'Sprightly 2/4 G-major Scottish dance with bouncy off-beat bass leaps.',
  'beethoven-sonatina-g': 'G-major scalar runs alternating with classical Alberti accompaniment.',
  'beethoven-fur-elise': 'A-minor 3/8 broken arpeggio sweeps across hands with signature D# / G# chromaticism.',
  'beethoven-moonlight-1': 'Sustained 12/8 triplet broken chords in 4 sharps (C# minor) with expressive octave bass.',
  'schubert-waltz-bm': 'Light 2-sharp B-minor 3/4 waltz jumps pairing oom-pah-pah LH with lyrical melody.',
  'schumann-melodie': 'Continuous 8th-note rolling LH accompaniment under a singing stepwise RH tune.',
  'schumann-happy-farmer': 'Melody placed directly in the bass clef (F major) while RH supplies off-beat chords.',
  'chopin-em-prelude': 'Pulsing repeated LH 4-note chord voicings slowly shifting harmonically under long RH notes.',
  'chopin-prelude-a': 'Gentle 3-sharp (A major) waltz texture practicing wide LH chord leaps and delicate RH syncopation.',
  'chopin-prelude-cm': 'Rich 4-note Romantic block chords in 3 flats requiring vertical harmonic reading.',
  'brahms-lullaby': 'Gentle 1-flat 3/4 cradle song with broken-chord waltz accompaniment.',
  'tchaikovsky-old-french': 'Expressive G-minor 2/4 lament highlighting melodic-minor accidental inflections.',
  'grieg-morning': 'Pentatonic 4-sharp E-major arpeggio swells flowing smoothly in 3/4 meter.',
  'satie-gymnopedie-1': 'Wide low-bass-to-mid-treble LH chord leaps paired with calm dotted-half melody.',
  'debussy-arabesque-1': 'Sweeping 4-sharp E-major broken arpeggios and Impressionist register shifts.',
  'game-mario-overworld': 'Fast syncopated C-major rhythms, dotted quarters, and chromatic passing tones.',
  'game-mario-underground': 'Driving unison octave riff in C minor / chromatic flat-6–flat-5 motion.',
  'game-zelda-main': 'Heroic Bb-major march mixing dotted rhythms, triplet feel, and full triad voicings.',
  'game-zelda-storms': 'Brisk 152 BPM D-minor waltz balancing rapid oom-pah-pah LH with climbing melody.',
  'game-zeldas-lullaby': 'Calm G-major 3/4 waltz with clean rolling LH arpeggios and singing upper notes.',
  'game-lost-woods': 'Bouncy syncopated C-major hook with crisp oom-pah bass accompaniment.',
  'game-tetris-korobeiniki': 'Brisk 140 BPM A-minor folk-arcade drive with harmonic-minor G# twists and 8th bass.',
  'game-minecraft-sweden': 'Warm 3-sharp A-major ambient chords shifting slowly across both staves.',
  'game-minecraft-wet-hands': 'Flowing 3-sharp broken-chord arpeggios shared smoothly across hands.',
  'game-undertale-megalovania': 'High-energy syncopated D-minor riff requiring tight rhythmic pocket and chromatic notes.',
  'game-undertale-fallen-down': 'Delicate A-major 3/4 pattern practicing broken arpeggios over gentle bass.',
  'game-sonic-green-hill': 'Upbeat 138 BPM C-major groove combining bright 8th-note syncopations and chord stabs.',
  'game-pokemon-pallet': 'Nostalgic G-major phrasing with balanced stepwise melody and calm LH counterpoint.',
  'game-ff-prelude': 'Continuous ascending & descending 4-octave broken arpeggios across the keyboard.',
  'game-rush-e': 'Full 79-bar piano reduction of Rush E building from single repeating E4 pulses into A-minor Czardas leaps, octave harmonies, and frantic 16th-note runs.',
  'film-hedwigs-theme': 'Mysterious 3/4 E-minor melody packed with chromatic sharps/naturals and waltz bass.',
  'film-imperial-march': 'Heavy 2-flat G-minor march pairing dotted rhythms and bold chromatic chords.',
  'film-jurassic-park': 'Soaring Bb-major lyrical line supported by wide arpeggiated LH accompaniment.',
  'film-pirates-theme': 'Propulsive 150 BPM D-minor 3/4 rhythm with driving accented off-beats.',
  'anime-spirited-away-summer': 'Lush C-major neo-classical ballad blending broken LH tenths with expressive chords.',
  'anime-howls-merry-go-round': 'Sweeping G-minor 3/4 Romantic waltz leaping cleanly from bass roots to upper chords.',
  'film-interstellar-theme': 'Hypnotic 3/4 ostinato drilling repetitive rhythmic consistency and steady left-hand shifts.',
  'film-up-married-life': 'Playful F-major jazz-tinged 3/4 waltz with brisk ragtime/waltz stride leaps.',
  'film-amelie-comptine': 'Steady rolling E-minor broken-chord LH pattern beneath lyrical repeating RH motifs.',
  'film-rocky-final-bell': 'Expressive Andantino intro octaves breaking into ff syncopated marcato rhythms, 16th triplets, and driving bass ostinatos.',
  'joplin-entertainer': 'Original 2/4 syncopated strain combining RH 16th runs, octave triads, and stride LH.',
  'rag-joplin-entertainer': 'Accessible 4/4 ragtime phrasing with single-note RH syncopations over stride bass.',
  'rag-joplin-maple-leaf': '4-flat (Ab major) stride leaps and syncopated 16th-like figures across both hands.',
  'pop-heart-and-soul': 'Classic I–vi–IV–V C-major swing vamp for effortless chord-pattern recognition.',
  'jazz-fly-me-moon': 'Walk-down ii–V–I chord voicings supporting syncopated swing-era phrasing.',
  'jazz-autumn-leaves': 'G-minor 2-flat jazz cycle practicing 7th-chord LH shells and lyrical RH lines.',
  'blues-12bar-shuffle-c': 'Blues-scale flat-3 / flat-5 / flat-7 riffs over a classic boogie bass pattern.',
  'pop-river-flows-in-you': 'Expressive 3-sharp A-major broken tenths in LH under crisp upper-register melody.',
};

interface AnalyzedProfile {
  difficultyTier: CorpusDifficultyTier;
  difficultyScore: number;
  wBeat: number;
  skills: CoreSkillId[];
  focusTags: string[];
  practiceSummary: string;
  rangeLabel: string;
  pitchSpanSemitones: number;
}

export function analyzePieceFromScore(parsed: ParsedScore, isBuiltIn: boolean): AnalyzedProfile {
  const analysis = analyzeScoreDifficulty(parsed, DEFAULT_WEIGHT_PARAMS, 2.5);
  const events = parsed.events;
  const totalEvents = Math.max(1, events.length);

  let trebleNotes = 0;
  let bassNotes = 0;
  let upperLedger = 0;
  let lowerLedger = 0;
  let bothHandsCount = 0;
  let sameHandChordEvents = 0;
  let accidentalEvents = 0;
  let maxLeap = 0;
  let wideLeaps = 0;
  let minMidi = Infinity;
  let maxMidi = -Infinity;
  let minRhMidi = Infinity;
  let maxRhMidi = -Infinity;
  let minLhMidi = Infinity;
  let maxLhMidi = -Infinity;
  let minPitchName = 'C4';
  let maxPitchName = 'C4';
  let shortEvents = 0;
  let veryFastEvents = 0;
  let dottedOrOffbeat = 0;

  for (const ev of events) {
    if (ev.bothHands === 1) bothHandsCount++;
    if (ev.A > 0) accidentalEvents++;
    if (ev.leap > maxLeap) maxLeap = ev.leap;
    if (ev.leap >= 8) wideLeaps++;
    if (ev.durationBeats <= 0.5 + 1e-6) shortEvents++;
    if (ev.durationBeats <= 0.25 + 1e-6) veryFastEvents++;
    const beatFrac = ev.beatPos % 1;
    if (Math.abs(beatFrac - 0.5) < 0.1 || Math.abs(beatFrac - 0.25) < 0.08 || Math.abs(beatFrac - 0.75) < 0.08) {
      if (ev.durationBeats >= 0.75) dottedOrOffbeat++;
    }

    let rhCount = 0;
    let lhCount = 0;
    for (const note of ev.notes) {
      if (note.staff === 1) {
        trebleNotes++;
        rhCount++;
        if (note.midi < minRhMidi) minRhMidi = note.midi;
        if (note.midi > maxRhMidi) maxRhMidi = note.midi;
      } else {
        bassNotes++;
        lhCount++;
        if (note.midi < minLhMidi) minLhMidi = note.midi;
        if (note.midi > maxLhMidi) maxLhMidi = note.midi;
      }
      if (note.midi >= 81) upperLedger++;
      if (note.midi <= 40) lowerLedger++;
      if (note.midi < minMidi) {
        minMidi = note.midi;
        minPitchName = note.pitchName;
      }
      if (note.midi > maxMidi) {
        maxMidi = note.midi;
        maxPitchName = note.pitchName;
      }
    }
    if (rhCount >= 2 || lhCount >= 2) {
      sameHandChordEvents++;
    }
  }

  const safeMinMidi = Number.isFinite(minMidi) ? minMidi : 60;
  const safeMaxMidi = Number.isFinite(maxMidi) ? maxMidi : 60;
  const pitchSpan = Math.max(0, safeMaxMidi - safeMinMidi);
  const rhSpan = Number.isFinite(minRhMidi) && Number.isFinite(maxRhMidi) ? maxRhMidi - minRhMidi : 0;
  const lhSpan = Number.isFinite(minLhMidi) && Number.isFinite(maxLhMidi) ? maxLhMidi - minLhMidi : 0;
  const maxSingleHandSpan = Math.max(rhSpan, lhSpan);
  const rangeLabel = `${minPitchName}–${maxPitchName}`;

  const fifthsAbs = Math.abs(parsed.measures[0]?.fifths ?? 0);
  const isMinor = parsed.measures[0]?.mode === 'minor';
  const meter = parsed.measures[0];
  const isCompound = Boolean(meter && (meter.beatType === 8 && (meter.beats === 6 || meter.beats === 9 || meter.beats === 12 || meter.beats === 3)));

  // Identify exact CoreSkillId skills exercised in this score
  const skills: CoreSkillId[] = [];
  if (trebleNotes > 0) skills.push('treble-clef');
  if (bassNotes > 0) skills.push('bass-clef');
  if (bothHandsCount >= 2 || bothHandsCount / totalEvents >= 0.12) {
    skills.push('two-hand-sync');
  }
  if (shortEvents >= 4 || veryFastEvents >= 2 || dottedOrOffbeat >= 2 || isCompound) {
    skills.push('subdivisions');
  }
  if (sameHandChordEvents >= 2) {
    skills.push('harmonic-shapes');
  }
  if (fifthsAbs >= 1 || isMinor) {
    skills.push('key-signatures');
  }
  if (accidentalEvents >= 1) {
    skills.push('accidentals');
  }
  if (wideLeaps >= 2 || maxLeap >= 10 || maxSingleHandSpan >= 17) {
    skills.push('arpeggios-leaps');
  }
  if (
    parsed.nativeBpm >= 112 ||
    (veryFastEvents >= 4 && parsed.nativeBpm >= 72) ||
    (shortEvents / totalEvents >= 0.55 && parsed.nativeBpm >= 96)
  ) {
    skills.push('rhythm-pulse');
  }
  if (!isBuiltIn) {
    skills.push('cold-repertoire');
  }

  // Build concise, informative technique tags
  const focusTags: string[] = [];
  if (maxSingleHandSpan <= 9 && sameHandChordEvents <= 2 && accidentalEvents === 0 && veryFastEvents === 0) {
    focusTags.push('5-Key / Narrow Span');
  }
  if (fifthsAbs >= 3) {
    focusTags.push(`${fifthsAbs} ${parsed.measures[0].fifths > 0 ? 'Sharps' : 'Flats'}`);
  } else if (fifthsAbs === 0 && !isMinor) {
    focusTags.push('Open C Key');
  } else if (isMinor) {
    focusTags.push('Minor Mode');
  }
  if (sameHandChordEvents / totalEvents >= 0.25) {
    focusTags.push('Chords & Voicings');
  } else if (sameHandChordEvents >= 2) {
    focusTags.push('Interval / Triad Shapes');
  }
  if (veryFastEvents >= 4) {
    focusTags.push('16th-Note Passages');
  } else if (isCompound) {
    focusTags.push(`${meter!.beats}/${meter!.beatType} Compound Feel`);
  } else if (shortEvents / totalEvents >= 0.45) {
    focusTags.push('Steady 8th Flow');
  }
  if (accidentalEvents >= 3) {
    focusTags.push(`Chromatic (${accidentalEvents} Acc)`);
  } else if (accidentalEvents >= 1) {
    focusTags.push('Inline Accidentals');
  }
  if (maxSingleHandSpan >= 17) {
    focusTags.push(`Wide Hand Span (${maxSingleHandSpan} st)`);
  } else if (wideLeaps >= 2) {
    focusTags.push('Hand Shifts & Leaps');
  }
  if (upperLedger >= 3 || lowerLedger >= 3) {
    focusTags.push('Ledger Lines');
  }
  if (focusTags.length === 0) {
    focusTags.push('Balanced Reading');
  }

  // Compute quantitative difficulty index (0..100) from real musical workload
  const totalBeats = Math.max(1, parsed.totalBeats);
  const eventsPerSec = (events.length / totalBeats) * (parsed.nativeBpm / 60);
  const chordRatio = sameHandChordEvents / totalEvents;
  const bothRatio = bothHandsCount / totalEvents;
  const accRatio = accidentalEvents / totalEvents;
  const fastRatio = veryFastEvents / totalEvents;

  const rawScore =
    Math.log1p(Math.max(0, analysis.wBeat - 0.8)) * 22 +
    eventsPerSec * 4.2 +
    fifthsAbs * 2.8 +
    (isMinor ? 1.5 : 0) +
    accRatio * 18 +
    Math.min(10, (Math.max(0, maxSingleHandSpan - 9) / 20) * 10) +
    Math.min(8, wideLeaps * 0.55) +
    chordRatio * 10 +
    bothRatio * 5 +
    fastRatio * 10 +
    (upperLedger + lowerLedger >= 4 ? 2.5 : 0);

  const difficultyScore = Math.max(5, Math.min(99, Math.round(rawScore)));

  let difficultyTier: CorpusDifficultyTier;
  if (difficultyScore < 30) difficultyTier = 1;
  else if (difficultyScore < 43) difficultyTier = 2;
  else if (difficultyScore < 56) difficultyTier = 3;
  else if (difficultyScore < 68) difficultyTier = 4;
  else difficultyTier = 5;

  const summaryParts: string[] = [];
  summaryParts.push(`${parsed.measures[0]?.keyName ?? 'C Major'} (${parsed.measures[0]?.beats ?? 4}/${parsed.measures[0]?.beatType ?? 4})`);
  summaryParts.push(`range ${rangeLabel}`);
  if (sameHandChordEvents >= 2) summaryParts.push(`${sameHandChordEvents} chord events`);
  if (accidentalEvents >= 1) summaryParts.push(`${accidentalEvents} inline accidentals`);
  if (wideLeaps >= 2) summaryParts.push(`max leap ${maxLeap} st`);
  const fallbackSummary = `Auto-analyzed score: ${summaryParts.join(' · ')}.`;

  return {
    difficultyTier,
    difficultyScore,
    wBeat: Number(analysis.wBeat.toFixed(2)),
    skills,
    focusTags: focusTags.slice(0, 4),
    practiceSummary: fallbackSummary,
    rangeLabel,
    pitchSpanSemitones: pitchSpan,
  };
}

const enrichedCache = new WeakMap<CorpusPiece, CorpusPiece>();

/**
 * Ensures any built-in or user-imported CorpusPiece has folder assignment,
 * quantitative difficulty tier, exercised CoreSkillIds, focus tags, and summary.
 */
export function enrichCorpusPiece(piece: CorpusPiece): CorpusPiece {
  if (
    piece.folder &&
    piece.difficultyTier &&
    piece.skills &&
    piece.skills.length > 0 &&
    piece.practiceSummary
  ) {
    return piece;
  }

  const cached = enrichedCache.get(piece);
  if (cached) return cached;

  const folder: CorpusFolderId =
    piece.folder ??
    (piece.isBuiltIn ? BUILTIN_FOLDER_BY_ID[piece.id] ?? 'baroque-classical' : 'custom');

  try {
    const parsed = parseMusicXml(piece.musicXml, piece.title);
    const profile = analyzePieceFromScore(parsed, piece.isBuiltIn);
    const tierMeta = DIFFICULTY_TIER_META[profile.difficultyTier];
    const curatedSummary = CURATED_SUMMARIES[piece.id];

    const enriched: CorpusPiece = {
      ...piece,
      folder,
      difficultyTier: profile.difficultyTier,
      difficultyTierLabel: tierMeta.name,
      difficultyScore: profile.difficultyScore,
      wBeat: profile.wBeat,
      skills: profile.skills,
      focusTags: profile.focusTags,
      practiceSummary: curatedSummary ?? profile.practiceSummary,
      rangeLabel: profile.rangeLabel,
      pitchSpanSemitones: profile.pitchSpanSemitones,
    };
    enrichedCache.set(piece, enriched);
    return enriched;
  } catch {
    const tierMeta = DIFFICULTY_TIER_META[2];
    return {
      ...piece,
      folder,
      difficultyTier: 2,
      difficultyTierLabel: tierMeta.name,
      difficultyScore: 35,
      skills: ['treble-clef', 'bass-clef'],
      focusTags: ['Score'],
      practiceSummary: CURATED_SUMMARIES[piece.id] ?? piece.difficultyLabel,
    };
  }
}
