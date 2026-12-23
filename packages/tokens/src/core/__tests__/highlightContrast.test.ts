/**
 * @jest-environment node
 */
// T860: text on --color-highlight in every base theme, light and dark, over each surface it can sit on: default and
// muted text keep 4.5:1. The colour is read from what themeVars() writes, so a stronger wash or a new theme is caught.
import { baseThemesV2 } from '../../data/baseThemesV2';
import { themeGeneratorV2 } from '../../generator/generator';
import { themeVars } from '../themeCss';

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('not a hex colour: ' + hex);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
};
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

/** The highlight laid over a surface, as the browser paints it. */
const over = (highlight: string, surface: Rgb): Rgb => {
  const m = /^color-mix\(in srgb, (#[0-9a-f]{6}) (\d+)%, transparent\)$/i.exec(highlight);
  if (!m) throw new Error('unexpected --color-highlight: ' + highlight);
  const wash = rgb(m[1]!);
  const alpha = Number(m[2]) / 100;
  return wash.map((v, i) => v * alpha + surface[i]! * (1 - alpha)) as Rgb;
};

const SURFACES = ['surface-canvas', 'surface-section', 'surface-card', 'surface-elevated'];
const TEXT = ['text-default', 'text-muted'];

const rows = baseThemesV2.flatMap((input) => {
  const theme = themeGeneratorV2.generate(input);
  return (['light', 'dark'] as const).flatMap((mode) => {
    const vars = new Map(themeVars(theme[mode]));
    const of = (name: string) => vars.get('--color-' + name)!;
    // a light Column is filled with border-subtle; a dark one with surface-section
    const surfaces = mode === 'light' ? [...SURFACES, 'border-subtle'] : SURFACES;
    return surfaces.flatMap((surface) => {
      const bg = over(of('highlight'), rgb(of(surface)));
      return TEXT.map((text) => ({ key: `${input.name} ${mode} ${text} on ${surface}`, ratio: contrast(rgb(of(text)), bg) }));
    });
  });
});

describe('--color-highlight contrast (T860)', () => {
  it('reads all nine themes, light and dark', () => {
    expect(baseThemesV2).toHaveLength(9);
    expect(rows).toHaveLength(9 * (5 + 4) * TEXT.length);
  });

  it('default and muted text keep 4.5:1 on it, on every surface', () => {
    expect(rows.filter((r) => !(r.ratio >= 4.5)).map((r) => `${r.key} ${r.ratio.toFixed(2)}`)).toEqual([]);
  });
});
