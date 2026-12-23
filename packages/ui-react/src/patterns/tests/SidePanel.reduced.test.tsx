// Reduce Motion: its own file, as framer reads the system setting once per module registry.
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SidePanel } from '../SidePanel';

const ownMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');
let below = false; // whether the window is narrower than lg
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: query.includes('prefers-reduced-motion') || (below && query.includes('max-width')), media: query, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }),
  });
});
afterAll(() => { if (ownMatchMedia) Object.defineProperty(window, 'matchMedia', ownMatchMedia); else delete (window as { matchMedia?: unknown }).matchMedia; });

const panel = (open: boolean) => <SidePanel open={open} title="Thread" onClose={() => {}}><p>Words</p></SidePanel>;
// an instant change: done within a couple of frames, not after the recipe's own time
const frames = () => act(() => new Promise(r => setTimeout(r, 50)));

it('under Reduce Motion the aside has its room at once, and gives it back at once', async () => {
  below = false;
  const { rerender } = render(panel(false));
  rerender(panel(true));
  await frames();
  expect(document.querySelector<HTMLElement>('[data-side-panel-room]')!.style.width).toBe('auto');
  rerender(panel(false));
  await frames();
  expect(screen.queryByRole('complementary')).toBeNull();
});

it('under Reduce Motion the dialog appears in place, with no slide, and goes at once', async () => {
  below = true;
  const { rerender } = render(panel(false));
  rerender(panel(true));
  expect(screen.getByRole('dialog').style.transform ?? '').not.toMatch(/translateX\((?!0)/);
  rerender(panel(false));
  await frames();
  expect(screen.queryByRole('dialog')).toBeNull();
});
