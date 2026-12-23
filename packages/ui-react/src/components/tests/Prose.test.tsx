import { readFileSync } from 'fs';
import { join } from 'path';
import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { Prose } from '../Prose';

describe('Prose', () => {
  it('renders the elements it is given', () => {
    render(<Prose><h2>Rust on the frame</h2><p>Sand it <strong>dry</strong>.</p></Prose>);
    expect(screen.getByRole('heading', { level: 2, name: 'Rust on the frame' })).toBeInTheDocument();
    expect(screen.getByText('dry').tagName).toBe('STRONG');
  });

  it('is md by default: the root class alone', () => {
    const { container, rerender } = render(<Prose>a</Prose>);
    expect(container.firstElementChild).toHaveAttribute('class', 'type-prose');
    rerender(<Prose size="md">a</Prose>);
    expect(container.firstElementChild).toHaveAttribute('class', 'type-prose');
  });

  it('sm adds its own class to the root class', () => {
    const { container } = render(<Prose size="sm">a</Prose>);
    expect(container.firstElementChild).toHaveAttribute('class', 'type-prose type-prose-sm');
  });

  it('passes className, a ref and other div props through', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Prose ref={ref} size="sm" className="max-w-prose mt-sm" id="reply" lang="fr" data-testid="prose" aria-label="Reply">a</Prose>);
    const el = screen.getByTestId('prose');
    expect(el).toHaveClass('type-prose', 'type-prose-sm', 'max-w-prose', 'mt-sm');
    expect(el).toHaveAttribute('id', 'reply');
    expect(el).toHaveAttribute('lang', 'fr');
    expect(el).toHaveAttribute('aria-label', 'Reply');
    expect(ref.current).toBe(el);
  });
});

/** The stylesheet's promises, which jsdom can't show: a utility class wins over any rule, and `not-prose` is left alone. */
describe('the type-prose rules in shared.css', () => {
  const css = readFileSync(join(__dirname, '../../../../tokens/src/styles/shared.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  /** From an opening bracket, the index just past the one that closes it. */
  const close = (s: string, at: number, [open, shut]: [string, string]) => {
    let depth = 0;
    for (let i = at; i < s.length; i++) {
      if (s[i] === open) depth++;
      else if (s[i] === shut && --depth === 0) return i + 1;
    }
    throw new Error('unclosed ' + open);
  };
  const layers = [...css.matchAll(/@layer components\s*\{/g)].map(m => {
    const at = m.index! + m[0].length - 1;
    return [m.index!, close(css, at, ['{', '}'])] as const;
  });
  const inLayer = layers.map(([a, b]) => css.slice(a, b)).join('\n');
  const outside = layers.reduceRight((s, [a, b]) => s.slice(0, a) + s.slice(b), css);
  const selectors = [...inLayer.replace(/@layer components\s*\{/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)].map(m => m[1].trim().replace(/\s+/g, ' '));
  const rules = selectors.filter(s => s.includes('.type-prose'));
  const elementRules = rules.filter(s => s !== '.type-prose' && s !== '.type-prose-sm');

  /** A selector with each :where(…), which weighs nothing, taken out, and the :not() that leaves empty. */
  const weighed = (s: string) => {
    for (let at = s.indexOf(':where('); at >= 0; at = s.indexOf(':where(')) s = s.slice(0, at) + s.slice(close(s, at + 6, ['(', ')']));
    return s.replace(/:not\(\)/g, '').trim();
  };

  it('finds them', () => {
    expect(rules).toEqual(expect.arrayContaining(['.type-prose', '.type-prose-sm']));
    expect(elementRules.length).toBeGreaterThan(20);
  });

  it('are all in @layer components', () => {
    expect(outside).not.toContain('type-prose');
    expect(outside).not.toContain('not-prose');
  });

  it('each leaves not-prose alone; only the reset names the not-prose element itself', () => {
    const exclusion = ':not(:where(.not-prose, .not-prose *))';
    const bare = elementRules.filter(s => !s.endsWith(exclusion));
    expect(bare.length).toBeGreaterThan(0);
    for (const s of bare) expect(s).toMatch(/\.not-prose\):not\(:where\(\.not-prose \*\)\)$/);
  });

  it('each weighs the root class alone', () => {
    for (const s of rules) expect(['.type-prose', '.type-prose-sm']).toContain(weighed(s));
  });

  it('none makes a table a block, or uses the link colour or the section surface', () => {
    expect(inLayer).not.toMatch(/display:\s*block/);
    expect(inLayer).not.toContain('--color-text-link');
    expect(inLayer).not.toContain('--color-surface-section');
  });
});
