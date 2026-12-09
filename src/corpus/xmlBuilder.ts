import { keyAlterForStep } from '../core/musicxmlParser';

export interface NoteSpec {
  pitches: string[]; // e.g. ['C4', 'E4', 'G4'] or [] for rest
  dur: number; // in divisions
  type: 'whole' | 'half' | 'quarter' | 'eighth' | '16th';
  dot?: boolean;
  tieStart?: boolean;
  tieStop?: boolean;
  beam?: 'begin' | 'continue' | 'end';
}

export interface MeasureSpec {
  rh: NoteSpec[];
  lh: NoteSpec[];
}

export interface PieceTemplate {
  id: string;
  title: string;
  composer: string;
  difficultyLabel: string;
  fifths: number;
  mode: 'major' | 'minor';
  beats: number;
  beatType: number;
  divisions: number;
  nativeBpm: number;
  measures: MeasureSpec[];
}

function parsePitchToken(token: string): {
  step: string;
  alter: number;
  octave: number;
} {
  const m = /^([A-Ga-g])(##|bb|#|b)?(\d)$/.exec(token.trim());
  if (!m) {
    throw new Error(`Invalid pitch token: ${token}`);
  }
  const step = m[1].toUpperCase();
  const acc = m[2] ?? '';
  const octave = Number(m[3]);
  const alter =
    acc === '#' ? 1 : acc === '##' ? 2 : acc === 'b' ? -1 : acc === 'bb' ? -2 : 0;
  return { step, alter, octave };
}

function alterToAccName(alter: number): string {
  if (alter === 1) return 'sharp';
  if (alter === 2) return 'double-sharp';
  if (alter === -1) return 'flat';
  if (alter === -2) return 'flat-flat';
  return 'natural';
}

export function buildGrandStaffMusicXml(tpl: PieceTemplate): string {
  const measureTotalDivs = (tpl.divisions * tpl.beats * 4) / tpl.beatType;
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtd/partwise.dtd">',
    '<score-partwise version="3.1">',
    '  <work>',
    `    <work-title>${escapeXml(tpl.title)}</work-title>`,
    '  </work>',
    '  <identification>',
    `    <creator type="composer">${escapeXml(tpl.composer)}</creator>`,
    '  </identification>',
    '  <part-list>',
    '    <score-part id="P1">',
    '      <part-name>Piano</part-name>',
    '    </score-part>',
    '  </part-list>',
    '  <part id="P1">',
  ];

  tpl.measures.forEach((m, idx) => {
    const mNum = idx + 1;
    lines.push(`    <measure number="${mNum}">`);
    if (idx === 0) {
      lines.push('      <attributes>');
      lines.push(`        <divisions>${tpl.divisions}</divisions>`);
      lines.push('        <key>');
      lines.push(`          <fifths>${tpl.fifths}</fifths>`);
      lines.push(`          <mode>${tpl.mode}</mode>`);
      lines.push('        </key>');
      lines.push('        <time>');
      lines.push(`          <beats>${tpl.beats}</beats>`);
      lines.push(`          <beat-type>${tpl.beatType}</beat-type>`);
      lines.push('        </time>');
      lines.push('        <staves>2</staves>');
      lines.push('        <clef number="1"><sign>G</sign><line>2</line></clef>');
      lines.push('        <clef number="2"><sign>F</sign><line>4</line></clef>');
      lines.push('      </attributes>');
      lines.push('      <direction placement="above">');
      lines.push('        <direction-type>');
      lines.push('          <metronome>');
      lines.push('            <beat-unit>quarter</beat-unit>');
      lines.push(`            <per-minute>${tpl.nativeBpm}</per-minute>`);
      lines.push('          </metronome>');
      lines.push('        </direction-type>');
      lines.push(`        <sound tempo="${tpl.nativeBpm}"/>`);
      lines.push('      </direction>');
    }

    const emitStaff = (notes: NoteSpec[], staff: 1 | 2, voice: string) => {
      const accState = new Map<string, number>();
      let sumDivs = 0;

      for (const spec of notes) {
        sumDivs += spec.dur;
        if (spec.pitches.length === 0) {
          lines.push('      <note>');
          lines.push(
            spec.dur === measureTotalDivs ? '        <rest measure="yes"/>' : '        <rest/>'
          );
          lines.push(`        <duration>${spec.dur}</duration>`);
          lines.push(`        <voice>${voice}</voice>`);
          lines.push(`        <type>${spec.type}</type>`);
          if (spec.dot) lines.push('        <dot/>');
          lines.push(`        <staff>${staff}</staff>`);
          lines.push('      </note>');
          continue;
        }

        spec.pitches.forEach((tok, pIdx) => {
          const { step, alter, octave } = parsePitchToken(tok);
          const keyExpected = keyAlterForStep(step, tpl.fifths);
          const stKey = `${step}:${octave}`;
          const prev = accState.get(stKey) ?? keyExpected;
          const showAcc = alter !== prev;
          accState.set(stKey, alter);

          lines.push('      <note>');
          if (pIdx > 0) lines.push('        <chord/>');
          lines.push('        <pitch>');
          lines.push(`          <step>${step}</step>`);
          if (alter !== 0) lines.push(`          <alter>${alter}</alter>`);
          lines.push(`          <octave>${octave}</octave>`);
          lines.push('        </pitch>');
          lines.push(`        <duration>${spec.dur}</duration>`);
          if (spec.tieStop) lines.push('        <tie type="stop"/>');
          if (spec.tieStart) lines.push('        <tie type="start"/>');
          lines.push(`        <voice>${voice}</voice>`);
          lines.push(`        <type>${spec.type}</type>`);
          if (spec.dot) lines.push('        <dot/>');
          if (showAcc) {
            lines.push(`        <accidental>${alterToAccName(alter)}</accidental>`);
          }
          lines.push(`        <staff>${staff}</staff>`);
          if (spec.tieStop || spec.tieStart) {
            lines.push('        <notations>');
            if (spec.tieStop) lines.push('          <tied type="stop"/>');
            if (spec.tieStart) lines.push('          <tied type="start"/>');
            lines.push('        </notations>');
          }
          lines.push('      </note>');
        });
      }

      if (Math.abs(sumDivs - measureTotalDivs) > 0.001) {
        throw new Error(
          `Measure ${mNum} staff ${staff} in "${tpl.id}" sums to ${sumDivs} divs, expected ${measureTotalDivs}`
        );
      }
    };

    emitStaff(m.rh, 1, '1');
    lines.push(`      <backup><duration>${measureTotalDivs}</duration></backup>`);
    emitStaff(m.lh, 2, '2');
    lines.push('    </measure>');
  });

  lines.push('  </part>');
  lines.push('</score-partwise>');
  return lines.join('\n');
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
