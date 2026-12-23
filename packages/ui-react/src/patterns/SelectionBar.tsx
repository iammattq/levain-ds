'use client';

/**
 * SelectionBar (T862): the actions for selected text on a touch screen, in the place of the reply box.
 *
 * A phone puts its own Copy menu beside the selection, so a menu there fights it. This bar sits in the page's flow where
 * the caller renders it (the reply box's place, at the bottom), clear of that menu. The caller hides the reply box while
 * the bar is open but keeps it mounted (the `hidden` attribute), so a half-written reply survives.
 *
 * It leaves the selection alone. It doesn't take focus as it opens, and a press on it neither moves focus nor clears the
 * selected text (mousedown's default is what does both). A press outside doesn't close it: dragging a selection handle
 * is one. It closes when the caller says so: on ✕ or Escape (`onClose`), after an action, or when the selection empties.
 *
 * Still reachable by keyboard: one Tab stop, then the arrow keys, Home and End, as role="toolbar" promises. Escape is
 * heard anywhere on the page (focus is elsewhere), after any open dialog or widget has had it (see useDialogFocus).
 *
 * It fades in, and leaves at once: the reply box comes back in the same place, so the two would push each other about.
 */
import { motion, useReducedMotion } from 'framer-motion';
import { motion as motionFor } from '@levain/tokens';
import { X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ElementType, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { LucideProps } from 'lucide-react';
import { Button } from '../components/Button';

export interface SelectionBarAction {
  label: string;
  /** The action's left icon (e.g. from lucide-react). */
  icon?: ElementType<LucideProps>;
  onClick: () => void;
}

export interface SelectionBarProps {
  open: boolean;
  actions: SelectionBarAction[];
  /** ✕ or Escape. A press outside never calls it. */
  onClose: () => void;
  /** The toolbar's accessible name. */
  label: string;
}

export function SelectionBar({ open, ...bar }: SelectionBarProps) {
  return open ? <Bar {...bar} /> : null;
}

function Bar({ actions, onClose, label }: Omit<SelectionBarProps, 'open'>) {
  const reduce = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [stop, setStop] = useState(0);
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // a search field with something in it: the browser clears it on Escape
      if (e.target instanceof HTMLInputElement && e.target.type === 'search' && e.target.value) return;
      e.preventDefault();
      close.current();
    };
    // on the window: after every dialog, and a SidePanel around the bar, whichever of them opened first
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  // the ✕ is the last stop; fewer actions than before never leave the bar without one
  const last = actions.length;
  const at = Math.min(stop, last);
  const move = (e: ReactKeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return; // the browser's own: Alt+Left goes back
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    root.current?.querySelectorAll('button')[to]?.focus();
  };
  const item = (i: number) => ({ tabIndex: i === at ? 0 : -1, onFocus: () => setStop(i) });
  return (
    <motion.div
      ref={root}
      role="toolbar"
      aria-label={label}
      data-selection-bar
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1, transition: motionFor('contentIn', reduce) }}
      onMouseDown={e => e.preventDefault()}
      onKeyDown={move}
      className="flex touch-manipulation items-center gap-3xs rounded-[var(--radius-lg)] border border-[var(--color-border-default)] bg-[var(--color-surface-elevated)] p-3xs select-none"
    >
      <div className="flex min-w-0 flex-1 flex-wrap gap-3xs">
        {actions.map((a, i) => (
          <Button key={a.label} variant="ghost" Icon={a.icon} onClick={a.onClick} className="min-h-11" {...item(i)}>{a.label}</Button>
        ))}
      </div>
      <Button variant="ghost" iconOnly Icon={X} onClick={onClose} className="h-11 w-11 shrink-0" {...item(last)}>Close</Button>
    </motion.div>
  );
}
