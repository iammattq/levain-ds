import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '../utils/cn';

// T49: type styles for formatted text: a chat message, a document, a journal entry. Styles only: the app renders the
// elements (from Markdown, MDX, an editor) and Prose styles the plain HTML inside it. The rules are the `type-prose`
// section of tokens' shared.css.

export type ProseSize = 'sm' | 'md';

export interface ProseProps extends HTMLAttributes<HTMLDivElement> {
  /** md (default): for reading, a document or an entry. sm: for a chat message, tighter, its headings near body size. */
  size?: ProseSize;
}

/** Literal per size so each class is found by a search. */
const sizeClass: Record<ProseSize, string> = {
  md: 'type-prose',
  sm: 'type-prose type-prose-sm',
};

/**
 * Styles the plain elements inside it: paragraphs, headings, lists, links, code, quotes, tables, rules and images. Put
 * `not-prose` on an element to leave it and everything in it alone (a levain component in the text). A wide table needs
 * a scrolling wrapper, which the app renders: `<div role="region" aria-label="…" tabIndex={0} className="overflow-x-auto">`.
 */
export const Prose = forwardRef<HTMLDivElement, ProseProps>(function Prose({ size = 'md', className, ...rest }, ref) {
  return <div ref={ref} className={cn(sizeClass[size], className)} {...rest} />;
});

export default Prose;
