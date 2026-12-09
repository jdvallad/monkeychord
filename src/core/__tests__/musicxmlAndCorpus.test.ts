import { describe, expect, it } from 'vitest';
import { BUILT_IN_CORPUS } from '../../corpus/builtInPieces';
import { BUILTIN_FOLDER_BY_ID } from '../../corpus/corpusFolders';
import { parseMusicXml } from '../musicxmlParser';
import { sliceMusicXmlMeasures } from '../musicxmlSlicer';
import { generateProceduralTest } from '../proceduralGenerator';
import { selectQuoteForConfig } from '../quotesSelector';
import { WordsConfig } from '../types';

describe('MusicXML Parser, Slicer, Corpus & Procedural Generator', () => {
  it('parses grand staff, ties, inline accidentals, and same-hand leaps accurately', () => {
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <work><work-title>Parser Edge Case</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <key><fifths>1</fifths><mode>major</mode></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef>
      </attributes>
      <sound tempo="92"/>
      <note>
        <pitch><step>F</step><alter>1</alter><octave>4</octave></pitch>
        <duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff>
      </note>
      <note>
        <pitch><step>F</step><octave>4</octave></pitch>
        <duration>2</duration><voice>1</voice><type>quarter</type><accidental>natural</accidental><staff>1</staff>
      </note>
      <note>
        <pitch><step>F</step><octave>5</octave></pitch>
        <duration>4</duration><tie type="start"/><voice>1</voice><type>half</type><staff>1</staff>
      </note>
      <backup><duration>8</duration></backup>
      <note>
        <pitch><step>G</step><octave>3</octave></pitch>
        <duration>8</duration><voice>2</voice><type>whole</type><staff>2</staff>
      </note>
    </measure>
    <measure number="2">
      <note>
        <pitch><step>F</step><octave>5</octave></pitch>
        <duration>4</duration><tie type="stop"/><voice>1</voice><type>half</type><staff>1</staff>
      </note>
      <note>
        <pitch><step>G</step><octave>4</octave></pitch>
        <duration>4</duration><voice>1</voice><type>half</type><staff>1</staff>
      </note>
      <backup><duration>8</duration></backup>
      <note><rest measure="yes"/><duration>8</duration><voice>2</voice><staff>2</staff></note>
    </measure>
  </part>
</score-partwise>`;

    const parsed = parseMusicXml(sampleXml);
    expect(parsed.nativeBpm).toBe(92);
    expect(parsed.totalMeasures).toBe(2);
    expect(parsed.measures[0].keyName).toBe('G Major');

    // Events:
    // 0: beat 0 -> F#4 (staff 1) + G3 (staff 2) => bothHands=1, A=0 (F# is in G major!)
    // 1: beat 1 -> F4 natural (staff 1) => bothHands=0, A=1 (natural cancels key sig!), leap=1
    // 2: beat 2 -> F5 (tie start, staff 1) => leap=12 (F4 -> F5)
    // (beat 4 F5 tie stop skipped!)
    // 3: beat 6 -> G4 (staff 1) => leap=10 (F5=77 -> G4=67)
    expect(parsed.events).toHaveLength(4);
    expect(parsed.events[0].bothHands).toBe(1);
    expect(parsed.events[0].A).toBe(0);
    expect(parsed.events[1].A).toBe(1);
    expect(parsed.events[2].leap).toBe(12);
    expect(parsed.events[3].beatPos).toBe(6);
    expect(parsed.events[3].leap).toBe(10);
  });

  it('parses all 113+ built-in MusicXML pieces cleanly', () => {
    expect(BUILT_IN_CORPUS.length).toBeGreaterThanOrEqual(113);
    const fullCount = BUILT_IN_CORPUS.filter((p) => p.isFullScore).length;
    expect(fullCount).toBeGreaterThanOrEqual(69);
    for (const piece of BUILT_IN_CORPUS) {
      const parsed = parseMusicXml(piece.musicXml, piece.title);
      expect(parsed.totalMeasures).toBe(piece.measuresCount);
      expect(parsed.nativeBpm).toBe(piece.nativeBpm);
      expect(parsed.events.length).toBeGreaterThan(10);
      if (piece.isFullScore) {
        expect(piece.fullScoreUrl).toMatch(/^\/scores\/.+\.mxl$/);
        expect(piece.fullMeasuresCount).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it('slices mid-piece measures while preserving key signature, time signature, and removing dangling entry ties', () => {
    const satie = BUILT_IN_CORPUS.find((p) => p.id === 'satie-gymnopedie-1')!;
    // Bars 9-12 of Satie Gymnopédie have tied F#4 across measures 9->10->11->12!
    const sliced = sliceMusicXmlMeasures(satie.musicXml, 9, 4); // starts at measure 10 (has tie stop from bar 9!)
    expect(sliced.startMeasure).toBe(10);
    expect(sliced.endMeasure).toBe(13);
    expect(sliced.parsed.totalMeasures).toBe(4);
    expect(sliced.parsed.measures[0].keyName).toBe('D Major');
    expect(sliced.parsed.measures[0].beats).toBe(3);
    expect(sliced.parsed.measures[0].beatType).toBe(4);
    expect(sliced.parsed.nativeBpm).toBe(satie.nativeBpm);
    // Entry bar 10 F#4 had dangling tie="stop" stripped so it becomes a playable onset!
    expect(sliced.parsed.events[0].pitches).toContain(66); // F#4 = 66
  });

  it('generates valid MusicXML across all Words patterns and staves', () => {
    const patterns: WordsConfig['pattern'][] = [
      'notes',
      'intervals',
      'triads',
      'arpeggios',
      'progressions',
      'mixed',
    ];
    const staves: WordsConfig['staff'][] = ['grand', 'treble', 'bass'];

    for (const pattern of patterns) {
      for (const staff of staves) {
        const cfg: WordsConfig = {
          pattern,
          staff,
          keyPool: 'all12',
          lockedKeyFifths: 2,
          lockedMode: 'major',
          accidentals: true,
          inversions: true,
          rhythms: true,
          measures: 4,
        };
        const gen = generateProceduralTest(cfg);
        expect(gen.score.totalMeasures).toBe(4);
        expect(gen.score.events.length).toBeGreaterThan(0);
        expect(gen.score.totalBeats).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it('assigns folders, calibrated difficulty tiers (1..5), skills, and supports folder-scoped shuffling', () => {
    const tiersPresent = new Set<number>();
    const foldersPresent = new Set<string>();

    for (const piece of BUILT_IN_CORPUS) {
      expect(BUILTIN_FOLDER_BY_ID[piece.id]).toBeDefined();
      expect(piece.folder).toBe(BUILTIN_FOLDER_BY_ID[piece.id]);
      expect(piece.folder).not.toBe('custom');
      expect(piece.difficultyTier).toBeGreaterThanOrEqual(1);
      expect(piece.difficultyTier).toBeLessThanOrEqual(5);
      expect(piece.difficultyScore).toBeGreaterThanOrEqual(5);
      expect(piece.skills && piece.skills.length).toBeGreaterThan(0);
      expect(piece.focusTags && piece.focusTags.length).toBeGreaterThan(0);
      expect(piece.practiceSummary).toBeTruthy();

      tiersPresent.add(piece.difficultyTier!);
      foldersPresent.add(piece.folder!);
    }

    expect(foldersPresent.size).toBe(6);
    expect(tiersPresent.size).toBe(5);

    const beyer = BUILT_IN_CORPUS.find((p) => p.id === 'beyer-op101-1')!;
    const joplin = BUILT_IN_CORPUS.find((p) => p.id === 'joplin-entertainer')!;
    expect(beyer.difficultyTier).toBe(1);
    expect((joplin.difficultyScore ?? 0)).toBeGreaterThan(beyer.difficultyScore ?? 0);

    const folderPick = selectQuoteForConfig(
      BUILT_IN_CORPUS,
      {
        pieceId: 'folder:video-games',
        sliceMeasures: 4,
        randomSlice: true,
      },
      'grand',
      'full'
    );
    expect(folderPick.piece.folder).toBe('video-games');
  });

  it('skips print-object="no" hidden playback notes and includes Rocky Final Bell in film-anime', () => {
    const xmlWithHiddenTrill = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>8</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <note><pitch><step>G</step><octave>5</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff></note>
      <backup><duration>8</duration></backup>
      <note print-object="no"><pitch><step>G</step><octave>5</octave></pitch><duration>1</duration><voice>2</voice><staff>1</staff></note>
      <note print-object="no"><pitch><step>F</step><alter>1</alter><octave>5</octave></pitch><duration>1</duration><voice>2</voice><staff>1</staff></note>
    </measure>
  </part>
</score-partwise>`;
    const parsed = parseMusicXml(xmlWithHiddenTrill, 'hidden-trill');
    expect(parsed.events).toHaveLength(1);
    expect(parsed.events[0].pitches).toEqual([79]);

    const rocky = BUILT_IN_CORPUS.find((p) => p.id === 'film-rocky-final-bell');
    expect(rocky).toBeDefined();
    expect(rocky?.folder).toBe('film-anime');
    expect(rocky?.nativeBpm).toBe(74);
    expect(rocky?.fullMeasuresCount).toBe(13);
    const rockyParsed = parseMusicXml(rocky!.musicXml, rocky!.title);
    expect(rockyParsed.totalMeasures).toBe(13);
    expect(rockyParsed.events.length).toBeGreaterThan(40);
  });

  it('ignores transient mid-piece ritardando slowdowns when slicing and preserves curated BPM across MXL slices', () => {
    const xmlWithRit = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <direction><sound tempo="112"/></direction>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>8</duration><voice>1</voice></note>
    </measure>
    <measure number="2">
      <direction><sound tempo="24"/></direction>
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>8</duration><voice>1</voice></note>
    </measure>
    <measure number="3">
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>4</duration><voice>1</voice></note>
      <note><pitch><step>F</step><octave>5</octave></pitch><duration>4</duration><voice>1</voice></note>
    </measure>
    <measure number="4">
      <note><pitch><step>G</step><octave>5</octave></pitch><duration>8</duration><voice>1</voice></note>
    </measure>
  </part>
</score-partwise>`;
    const sliced = sliceMusicXmlMeasures(xmlWithRit, 2, 2);
    expect(sliced.parsed.nativeBpm).toBe(112);

    const k545 = BUILT_IN_CORPUS.find((p) => p.id === 'mozart-k545')!;
    const picked = selectQuoteForConfig(
      [k545],
      { pieceId: 'mozart-k545', sliceMeasures: 4, randomSlice: false },
      'bass',
      'full'
    );
    expect(picked.score.nativeBpm).toBe(k545.nativeBpm);

    const rushE = BUILT_IN_CORPUS.find((p) => p.id === 'game-rush-e');
    expect(rushE).toBeDefined();
    expect(rushE?.folder).toBe('video-games');
    expect(rushE?.fullMeasuresCount).toBe(79);
  });

  it('extracts dynamics, crescendo wedges, accents, and staccato articulations from MusicXML', () => {
    const xmlWithDynamics = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <direction><direction-type><dynamics><pp/></dynamics></direction-type></direction>
      <note>
        <pitch><step>C</step><octave>5</octave></pitch>
        <duration>1</duration><voice>1</voice>
        <notations><articulations><staccato/></articulations></notations>
      </note>
      <direction><direction-type><wedge type="crescendo"/></direction-type></direction>
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>1</duration><voice>1</voice></note>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>1</duration><voice>1</voice></note>
      <direction><direction-type><wedge type="stop"/></direction-type></direction>
      <direction><direction-type><dynamics><f/></dynamics></direction-type></direction>
      <note>
        <pitch><step>G</step><octave>5</octave></pitch>
        <duration>1</duration><voice>1</voice>
        <notations><articulations><accent/></articulations></notations>
      </note>
    </measure>
  </part>
</score-partwise>`;
    const parsed = parseMusicXml(xmlWithDynamics, 'dyn-test');
    expect(parsed.events).toHaveLength(4);
    expect(parsed.events[0].dynamicLabel).toBe('pp');
    expect(parsed.events[0].velocity).toBe(46);
    expect(parsed.events[0].isStaccato).toBe(true);
    expect(parsed.events[2].velocity!).toBeGreaterThan(parsed.events[0].velocity!);
    expect(parsed.events[3].dynamicLabel).toBe('f');
    expect(parsed.events[3].velocity).toBe(118); // f (104) + accent (+14)
    expect(parsed.events[3].isStaccato).toBeUndefined();
  });

  it('computes holdBeats accurately around rests and generates Cadence rhythm+rest drills', () => {
    const restXml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice></note>
      <note><rest/><duration>1</duration><voice>1</voice></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice></note>
    </measure>
  </part>
</score-partwise>`;
    const parsedRest = parseMusicXml(restXml, 'rest-hold');
    expect(parsedRest.events).toHaveLength(2);
    expect(parsedRest.events[0].durationBeats).toBe(2);
    expect(parsedRest.events[0].holdBeats).toBe(1);
    expect(parsedRest.events[1].holdBeats).toBe(2);

    const cadenceGen = generateProceduralTest({
      pattern: 'cadence',
      staff: 'grand',
      keyPool: 'all12',
      lockedKeyFifths: 3,
      lockedMode: 'major',
      range: '2oct',
      accidentals: true,
      inversions: false,
      rhythms: true,
      measures: 4,
    });
    expect(cadenceGen.score.isCadence).toBe(true);
    expect(cadenceGen.score.events.length).toBeGreaterThan(2);
    // Single-pitch anchor C4 across all cadence events
    expect(cadenceGen.score.events.every((e) => e.pitches.length === 1 && e.pitches[0] === 60)).toBe(true);
  });

  it('keeps exact startMeasure on trailing pages when allowPartialTail is enabled', () => {
    const measuresXml = Array.from({ length: 6 }, (_, i) => {
      const m = i + 1;
      const attr =
        m === 1
          ? '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>'
          : '';
      return `<measure number="${m}">${attr}<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note></measure>`;
    }).join('');
    const xml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${measuresXml}</part></score-partwise>`;

    // Quote slice mode (allowPartialTail = false) clamps back to fit full 4 bars (mm. 3-6)
    const fullWindow = sliceMusicXmlMeasures(xml, 4, 4);
    expect(fullWindow.startMeasure).toBe(3);
    expect(fullWindow.endMeasure).toBe(6);

    // Sheet page mode (allowPartialTail = true) preserves exact tail start measure (mm. 5-6)
    const partialTail = sliceMusicXmlMeasures(xml, 4, 4, true);
    expect(partialTail.startMeasure).toBe(5);
    expect(partialTail.endMeasure).toBe(6);
    expect(partialTail.parsed.totalMeasures).toBe(2);
  });
});
