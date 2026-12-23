// Reduce Motion: its own file, as framer reads the system setting once per module registry.
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SelectionBar } from '../SelectionBar';

const ownMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: query.includes('prefers-reduced-motion'), media: query, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }),
  });
});
afterAll(() => { if (ownMatchMedia) Object.defineProperty(window, 'matchMedia', ownMatchMedia); else delete (window as { matchMedia?: unknown }).matchMedia; });

it('under Reduce Motion the bar is there at once, with no fade', () => {
  render(<SelectionBar open label="Selected text" actions={[]} onClose={() => {}} />);
  expect(screen.getByRole('toolbar').style.opacity).not.toBe('0');
});
