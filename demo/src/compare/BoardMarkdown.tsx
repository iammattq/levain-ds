// A copy of how the Ringmaster board styles Markdown (board/src/ly1/board.css lines 297, 561-572 and 660-664, as of
// 2026-12-22, and the elements board/src/markdown.tsx renders), for the demo's side-by-side only: levain's Prose against
// the board's own rules with the same words. The parser isn't copied: the demo hands over elements. Not exported, not
// part of levain. The CSS is verbatim but for .ref's scope: the board's body has .rmb, here .md stands in for it, so .ref
// still outweighs `.md a` and a link keeps the text's colour.
import type { ReactNode } from 'react';
import type { ProseParts } from '../prose';

const BOARD_MD_CSS = `
.md .ref { color: inherit; text-decoration: underline; text-decoration-color: var(--color-border-emphasis); text-underline-offset: 0.2em; }
.md > * + * { margin-top: 0.75rem; }
.md { overflow-wrap: anywhere; }
.md ul, .md ol { padding-left: 1.25rem; }
.md ul { list-style: disc; }
.md ol { list-style: decimal; }
.md li + li { margin-top: 0.25rem; }
.md .md-h { font-weight: 600; }
.md blockquote { padding-left: 0.75rem; border-left: 2px solid var(--color-border-subtle); color: var(--color-text-secondary); }
.md hr { border: 0; border-top: 1px solid var(--color-border-subtle); }
.md .md-code { font-family: var(--font-mono, ui-monospace, monospace); font-size: 0.875em; padding: 0.05em 0.3em; border-radius: var(--radius-sm, 4px); background: var(--color-surface-section); }
.md .md-pre { overflow-x: auto; padding: 0.5rem 0.75rem; border-radius: var(--radius-md); background: var(--color-surface-section); font-family: var(--font-mono, ui-monospace, monospace); font-size: 0.75rem; line-height: 1.5; }
.md a { color: var(--color-text-link); }
.md .md-table { overflow-x: auto; }
.md table { border-collapse: collapse; font-size: 0.875em; min-width: 100%; }
.md th, .md td { padding: 0.375rem 0.75rem 0.375rem 0; text-align: left; vertical-align: top; border-bottom: 1px solid var(--color-border-subtle); overflow-wrap: normal; min-width: 8rem; }
.md th { font-weight: 600; color: var(--color-text-secondary); }
.md tr:last-child td { border-bottom: 0; }
`;

/** The elements markdown.tsx renders where they differ from the plain ones. */
export const BOARD_PARTS: ProseParts = {
  H: ({ level, children }) => <p className="md-h" role="heading" aria-level={Math.min(6, level + 2)}>{children}</p>,
  A: ({ href, children }) => <a href={href} className="ref">{children}</a>,
  Code: ({ children }) => <code className="md-code">{children}</code>,
  Pre: ({ children }) => <pre className="md-pre"><code>{children}</code></pre>,
  Table: ({ label, children }) => <div className="md-table" role="region" aria-label={label} tabIndex={0}><table>{children}</table></div>,
};

/** `className` sets the type, as the board's Markdown does: type-body for an answer, type-body-sm for a note. */
export function BoardMarkdown({ className = 'type-body', children }: { className?: string; children: ReactNode }) {
  return (
    <>
      <style>{BOARD_MD_CSS}</style>
      <div className={'md ' + className}>{children}</div>
    </>
  );
}
