/**
 * T76: dark elevation is C from the T75 study (black contact + wide soft black shadow, 1 px light top line), the same in
 * every theme, from the generator (so the generated CSS and the runtime theme manager) and from shared.css's `.dark`
 * fallbacks. Light elevation stays exactly what main made before T76.
 */
import * as fs from 'fs';
import * as path from 'path';
import { themeGeneratorV2 } from '../generator';
import { DARK_ELEVATION_STYLES } from '../defaults';
import { baseThemesV2 } from '../../data/baseThemesV2';
import { themeVars } from '../../core/themeCss';

const C = {
  level1: 'inset 0 1px 0 0 rgba(255,255,255,0.05), 0 1px 2px 0 rgba(0,0,0,0.5), 0 4px 12px 0 rgba(0,0,0,0.3)',
  level2: 'inset 0 1px 0 0 rgba(255,255,255,0.06), 0 1px 3px 0 rgba(0,0,0,0.6), 0 8px 24px 0 rgba(0,0,0,0.4)',
  level3: 'inset 0 1px 0 0 rgba(255,255,255,0.08), 0 2px 4px 0 rgba(0,0,0,0.6), 0 16px 48px 0 rgba(0,0,0,0.5)',
};

// Every base theme's light --elevation-1..3 as main made them before T76 (generated/themesV2.json at 0cd33c7).
const MAIN_LIGHT: Record<string, { level1: string; level2: string; level3: string }> = {
  "Sage": {level1: "0px 2px 8px rgba(170, 160, 152, 0.050)", level2: "0px 6px 16px rgba(170, 160, 152, 0.100)", level3: "0px 10px 30px rgba(170, 160, 152, 0.150)"},
  "Harbor": {level1: "0px 2px 8px rgba(154, 113, 85, 0.050)", level2: "0px 6px 16px rgba(154, 113, 85, 0.100)", level3: "0px 10px 30px rgba(154, 113, 85, 0.150)"},
  "Mulberry": {level1: "0px 2px 8px rgba(136, 119, 76, 0.050)", level2: "0px 6px 16px rgba(136, 119, 76, 0.100)", level3: "0px 10px 30px rgba(136, 119, 76, 0.150)"},
  "Slate": {level1: "0px 2px 8px rgba(139, 111, 88, 0.050)", level2: "0px 6px 16px rgba(139, 111, 88, 0.100)", level3: "0px 10px 30px rgba(139, 111, 88, 0.150)"},
  "Linen": {level1: "0px 2px 8px rgba(126, 140, 142, 0.050)", level2: "0px 6px 16px rgba(126, 140, 142, 0.100)", level3: "0px 10px 30px rgba(126, 140, 142, 0.150)"},
  "Atrium": {level1: "0px 2px 8px rgba(140, 123, 90, 0.050)", level2: "0px 6px 16px rgba(140, 123, 90, 0.100)", level3: "0px 10px 30px rgba(140, 123, 90, 0.150)"},
  "Heather": {level1: "0px 2px 8px rgba(136, 149, 125, 0.050)", level2: "0px 6px 16px rgba(136, 149, 125, 0.100)", level3: "0px 10px 30px rgba(136, 149, 125, 0.150)"},
  "Cobalt Mono": {level1: "0px 2px 8px rgba(94, 94, 94, 0.040)", level2: "0px 6px 16px rgba(94, 94, 94, 0.080)", level3: "0px 10px 30px rgba(94, 94, 94, 0.120)"},
  "Cobalt Warm": {level1: "0px 2px 8px rgba(234, 234, 234, 0.040)", level2: "0px 6px 16px rgba(234, 234, 234, 0.080)", level3: "0px 10px 30px rgba(234, 234, 234, 0.120)"},
};

const levels = ['level1', 'level2', 'level3'] as const;

describe('dark elevation is C (T76)', () => {
  it('DARK_ELEVATION_STYLES holds C', () => {
    expect(DARK_ELEVATION_STYLES).toEqual(C);
  });

  it.each(baseThemesV2.map((t) => [t.name, t] as const))('%s: dark --elevation-1..3 are C', (_name, input) => {
    expect(themeGeneratorV2.generate(input).dark.elevationStyles).toEqual(C);
  });

  it('a theme\'s elevation colour config does not reach dark shadows', () => {
    const a = themeGeneratorV2.generate({ name: 'A', primary: '#3b82f6', accent: '#ff0000', elevation: { source: 'accent', chroma: 100, darkOpacity: 40 } });
    const b = themeGeneratorV2.generate({ name: 'B', primary: '#3b82f6', accent: '#00ff00', elevation: { source: 'primary', chroma: 0, darkOpacity: 10 } });
    expect(a.dark.elevationStyles).toEqual(C);
    expect(b.dark.elevationStyles).toEqual(C);
  });

  it('no dark shadow carries colour: only black, and white only in the inset top line', () => {
    for (const level of levels) {
      const layers = C[level].split(/,\s(?=inset|\d)/);
      expect(layers).toHaveLength(3);
      expect(layers[0]).toMatch(/^inset 0 1px 0 0 rgba\(255,255,255,0\.\d+\)$/);
      for (const outer of layers.slice(1)) expect(outer).toMatch(/^0 \d+px \d+px 0 rgba\(0,0,0,0\.\d+\)$/);
    }
  });

  it('the theme CSS (file and runtime) writes C in dark', () => {
    const dark = Object.fromEntries(themeVars(themeGeneratorV2.generate(baseThemesV2[0]).dark));
    expect(dark['--elevation-1']).toBe(C.level1);
    expect(dark['--elevation-2']).toBe(C.level2);
    expect(dark['--elevation-3']).toBe(C.level3);
  });
});

describe('light elevation unchanged (T76)', () => {
  it('covers every base theme', () => {
    expect(baseThemesV2.map((t) => t.name).sort()).toEqual(Object.keys(MAIN_LIGHT).sort());
  });

  it.each(baseThemesV2.map((t) => [t.name, t] as const))('%s: light --elevation-1..3 are main\'s', (name, input) => {
    expect(themeGeneratorV2.generate(input).light.elevationStyles).toEqual(MAIN_LIGHT[name]);
  });
});

describe('shared.css elevation fallbacks (T76)', () => {
  const css = fs.readFileSync(path.join(__dirname, '../../styles/shared.css'), 'utf8');
  const block = (selector: string) => {
    const m = css.match(new RegExp(`^${selector.replace('.', '\\.')} \\{([^}]*)\\}`, 'm'));
    return m ? m[1] : '';
  };
  const value = (body: string, name: string) => body.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();

  it('.dark holds C, the same strings the generator writes', () => {
    const dark = block('.dark');
    expect(value(dark, '--elevation-1')).toBe(C.level1);
    expect(value(dark, '--elevation-2')).toBe(C.level2);
    expect(value(dark, '--elevation-3')).toBe(C.level3);
  });

  it(':root light fallbacks are unchanged', () => {
    const root = block(':root');
    expect(value(root, '--elevation-1')).toBe('0px 2px 8px 0px rgba(0, 0, 0, 0.06)');
    expect(value(root, '--elevation-2')).toBe('0px 6px 16px 0px rgba(0, 0, 0, 0.08)');
    expect(value(root, '--elevation-3')).toBe('0px 10px 30px 0px rgba(0, 0, 0, 0.1)');
  });

  it('--shadow-2xl and the glow fallbacks are gone', () => {
    expect(css).not.toMatch(/--shadow-2xl/);
    expect(css).not.toMatch(/--color-elevation-/);
  });
});
