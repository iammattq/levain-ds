'use client';

/**
 * Outline (T862): a list of jumps through a long page or conversation, with the reader's place marked.
 *
 * A <nav> named by `label` holding a list of buttons. The one whose id is `current` carries aria-current="true", the
 * default text colour and a bar at its left edge; the rest are muted, with the bar's room kept, so nothing shifts as the
 * mark moves. An item's `content` (cards, a count) sits under its button, never inside it, so its own controls work.
 *
 * It marks only what it is told: it watches no scrolling. The caller works out `current`, and in `onSelect` scrolls to
 * the place and moves focus there (a heading with tabIndex={-1}), or a keyboard user stays in the outline.
 */
import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface OutlineItem {
  id: string;
  label: string;
  /** Shown under the item's button, beside it in the DOM: cards, links. */
  content?: ReactNode;
}

export interface OutlineProps {
  items: OutlineItem[];
  /** The id of the item to mark. */
  current?: string;
  /** An item was pressed: scroll to it and move focus there. */
  onSelect: (id: string) => void;
  /** The nav's accessible name. */
  label: string;
}

export function Outline({ items, current, onSelect, label }: OutlineProps) {
  return (
    <nav aria-label={label} data-outline>
      <ul className="flex flex-col gap-3xs">
        {items.map(item => {
          const on = item.id === current;
          return (
            <li key={item.id} className="flex flex-col gap-3xs">
              <button
                type="button"
                aria-current={on ? 'true' : undefined}
                onClick={() => onSelect(item.id)}
                className={cn(
                  'type-body-sm relative min-h-11 w-full cursor-pointer rounded-[var(--radius-md)] py-2xs pr-2xs pl-xs text-left transition-colors lg:min-h-0',
                  'hover:bg-[var(--color-state-hover)] hover:text-[var(--color-text-default)]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-border-focus)]',
                  on ? 'text-[var(--color-text-default)]' : 'text-[var(--color-text-muted)]',
                )}
              >
                {on && <span aria-hidden data-outline-mark className="absolute inset-y-2xs left-0 w-0.5 rounded-full bg-[var(--color-primary)]" />}
                {item.label}
              </button>
              {item.content != null && <div data-outline-content className="pb-2xs pl-xs">{item.content}</div>}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
