import { beforeAll, describe, expect, it } from 'vitest';
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import { parseMusicXml, unpackMusicXmlMxlBuffer } from '../musicxmlParser';
import { sliceMusicXmlMeasures } from '../musicxmlSlicer';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => ({
    font: '',
    measureText: (txt: string) => ({
      width: txt.length * 7,
      actualBoundingBoxAscent: 8,
      actualBoundingBoxDescent: 2,
    }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    fillRect: () => {},
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

describe('Downloaded Full .mxl Scores Validation', () => {
  it('unpacks, parses, slices, and loads all downloaded public/scores/*.mxl in OSMD', async () => {
    const fsMod = 'node:fs';
    const pathMod = 'node:path';
    const fs = (await import(/* @vite-ignore */ fsMod)) as {
      readdirSync(p: string): string[];
      readFileSync(p: string): Uint8Array;
    };
    const path = (await import(/* @vite-ignore */ pathMod)) as {
      resolve(...parts: string[]): string;
      join(...parts: string[]): string;
    };
    const cwd = (globalThis as unknown as { process: { cwd(): string } }).process.cwd();

    const dir = path.resolve(cwd, 'public/scores');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mxl')).sort();
    expect(files.length).toBeGreaterThanOrEqual(69);

    const div = document.createElement('div');
    document.body.appendChild(div);
    const osmd = new OpenSheetMusicDisplay(div, {
      backend: 'svg',
      autoResize: false,
    });

    const failures: string[] = [];
    for (const f of files) {
      try {
        const buf = fs.readFileSync(path.join(dir, f));
        const xml = await unpackMusicXmlMxlBuffer(buf);
        const parsed = parseMusicXml(xml, f);
        expect(parsed.totalMeasures).toBeGreaterThanOrEqual(8);
        expect(parsed.events.length).toBeGreaterThanOrEqual(15);

        const slice = sliceMusicXmlMeasures(xml, 2, 4);
        expect(slice.slicedXml.startsWith('<?xml')).toBe(true);
        expect(slice.parsed.events.length).toBeGreaterThan(0);

        await osmd.load(slice.slicedXml);
        if (parsed.totalMeasures <= 25) {
          await osmd.load(xml);
        }
      } catch (err) {
        failures.push(`${f}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    div.remove();
    expect(failures).toEqual([]);
  }, 60000);
});
