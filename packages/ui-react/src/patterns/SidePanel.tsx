'use client';

/**
 * SidePanel (T862): a second conversation, or an item's details, at the side of the page it belongs to.
 *
 * From `lg` (1024 px) up it is part of the page: a labelled <aside> at the end of the caller's flex row, 20rem wide and
 * as tall as the row, pushing its neighbour narrower (which needs min-w-0). Nothing is trapped or dimmed, and opening it
 * leaves focus where it was. Escape closes it only from inside, once anything inside that answers Escape has declined.
 *
 * Below `lg` a panel beside the page would squeeze it or hide its controls, so it is a modal dialog: portalled to the
 * body (a fixed box breaks inside a transformed parent, such as ColumnStrip's rail), with Drawer's scroll lock and
 * useDialogFocus's trap and Escape. CSS alone shapes it: full screen below `md`, and from `md` a 20rem panel at the
 * right edge over the scrim, whose press closes it.
 *
 * Closing gives focus back to what had it at opening, if focus was in the panel or in a Menu or Modal opened from it. Crossing `lg` while open remounts the
 * contents, so the caller holds anything typed in them (a draft reply); focus stays in the panel if it was there.
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { motion as motionFor } from '@levain/tokens';
import { X } from 'lucide-react';
import { useEffect, useId, useInsertionEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useScrollLock } from './Drawer';
import { SCROLLED_EDGE, SheetScrim } from './Sheet';
import { cn } from '../utils/cn';
import { useDialogFocus } from '../utils/useDialogFocus';

export interface SidePanelProps {
  open: boolean;
  /** ✕, Escape, or (as a dialog) a press on the scrim. */
  onClose: () => void;
  /** The heading, beside the ✕. It names the panel unless `label` does. */
  title: ReactNode;
  /** The accessible name, where the title's own text isn't enough. */
  label?: string;
  /** The contents: they scroll between the title and the footer. */
  children: ReactNode;
  /** Stays put under the contents: a reply box. */
  footer?: ReactNode;
  /** Classes for the aside (from `lg` up), e.g. a fixed width: "w-96". The dialog keeps its own shape. */
  className?: string;
}

/** Below Tailwind's `lg` (64rem): a dialog. False on the server and where matchMedia is missing. */
const DIALOG_QUERY = '(max-width: 63.99rem)';
const query = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(DIALOG_QUERY) : null);
const subscribe = (change: () => void) => {
  const mq = query();
  mq?.addEventListener?.('change', change);
  return () => mq?.removeEventListener?.('change', change);
};
const useIsDialog = () => useSyncExternalStore(subscribe, () => !!query()?.matches, () => false);

const returnFocus = (to: HTMLElement | null) => { if (to?.isConnected) to.focus(); };

export function SidePanel({ open, onClose, title, label, children, footer, className }: SidePanelProps) {
  const reduce = useReducedMotion();
  const dialog = useIsDialog();
  const aside = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; });

  // what had focus as the panel opened: read before React focuses a field with autoFocus inside it (an insertion effect
  // runs ahead of that, a layout effect behind it)
  const opener = useRef<HTMLElement | null>(null);
  // whether focus is in the panel, or in a Menu or Modal opened from it: React's focus events reach the panel from
  // their portals too. A focused element that is removed sends no blur, so this stays true as focus falls to the body
  const within = useRef(false);
  const track = { onFocus: () => { within.current = true; }, onBlur: () => { within.current = false; } };
  useInsertionEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    within.current = false;
  }, [open]);
  // opened from a Menu's row, which goes as the panel opens: by now the Menu has given focus to its trigger, so that is
  // the opener. Ahead of useDialogFocus, which moves focus in. Not when focus is already within: a field with autoFocus,
  // or a Popover that was open as the panel opened, whose box is outside the panel
  useEffect(() => {
    const at = document.activeElement as HTMLElement | null;
    if (open && !within.current && at !== document.body && ![aside.current, panel.current].some(el => el?.contains(at))) opener.current = at;
  }, [open]);
  useDialogFocus(open && dialog, panel, onClose, () => opener.current);
  useScrollLock(open && dialog);

  // closed: give focus back. An effect, so every Menu and dialog inside has let go of it first (to its own trigger, in
  // the leaving panel); run again once the panel has left, for a Modal that stayed open until then. Focus that is on the
  // page is where the user put it
  const [exits, setExits] = useState(0);
  const left = () => setExits(n => n + 1);
  useEffect(() => {
    if (open) return;
    const at = document.activeElement;
    const leaving = [aside.current, panel.current].some(el => el?.contains(at));
    if (leaving || (within.current && at === document.body)) returnFocus(opener.current);
    if (!aside.current && !panel.current) within.current = false;
  }, [open, dialog, exits]);
  // unmounted while open, there is no such run
  useEffect(() => () => { if (within.current && document.activeElement === document.body) returnFocus(opener.current); }, []);

  // a dialog that became the aside: its focus trap has just handed focus back to the page, so take it into the aside
  const was = useRef<'dialog' | 'aside' | null>(null);
  useEffect(() => {
    if (open && !dialog && was.current === 'dialog') aside.current?.focus({ preventScroll: true });
    was.current = !open ? null : dialog ? 'dialog' : 'aside';
  }, [open, dialog]);

  // Escape from inside the aside. On the document, as useDialogFocus's is: a popover or widget inside claims it first
  useEffect(() => {
    if (!open || dialog) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !aside.current?.contains(e.target as Node)) return;
      e.preventDefault();
      close.current();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [open, dialog]);

  const name = label ? { 'aria-label': label } : { 'aria-labelledby': titleId };
  const contents = <Contents dialog={dialog} title={title} titleId={titleId} onClose={onClose} footer={footer}>{children}</Contents>;

  if (dialog) return createPortal(
    <AnimatePresence initial={false} onExitComplete={left}>
      {open && (
        // min-h-lvh, and max-h-dvh on the contents: as Drawer, for iOS's shorter fixed box (T51)
        <div className="fixed inset-0 z-50 min-h-lvh" data-side-panel-overlay>
          {/* the scrim takes the press itself: text dragged from the panel out over it ends in a click on the overlay */}
          <div className="absolute inset-0" onClick={onClose} data-side-panel-scrim><SheetScrim reduce={reduce} /></div>
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            {...name}
            {...track}
            tabIndex={-1}
            data-side-panel="dialog"
            initial={reduce ? false : { x: '100%' }}
            animate={{ x: 0, transition: motionFor('sheetIn', reduce) }}
            exit={{ x: reduce ? 0 : '100%', transition: motionFor('sheetOut', reduce) }}
            className="absolute inset-y-0 right-0 flex w-full flex-col overflow-hidden bg-[var(--color-surface-elevated)] shadow-[var(--elevation-3)] outline-none md:w-80 md:rounded-l-[var(--radius-2xl)]"
          >
            {contents}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
  return (
    <AnimatePresence initial={false} onExitComplete={left}>
      {open && (
        // the row makes room: the box opens to the aside's own width, which a class on the aside can change
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: 'auto', transition: motionFor('shift', reduce) }}
          exit={{ width: 0, transition: motionFor('shift', reduce) }}
          className="flex min-h-0 shrink-0 overflow-hidden"
          data-side-panel-room
        >
          <aside
            ref={aside}
            {...name}
            {...track}
            tabIndex={-1}
            data-side-panel="aside"
            className={cn('flex min-h-0 w-80 shrink-0 flex-col border-l bg-[var(--color-surface-elevated)] outline-none', SCROLLED_EDGE, className)}
          >
            {contents}
          </aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Title and ✕, the scrolling body, the footer: the same in both forms, the dialog's clear of the safe areas. */
function Contents({ dialog, title, titleId, onClose, footer, children }: Pick<SidePanelProps, 'title' | 'onClose' | 'footer' | 'children'> & { dialog: boolean; titleId: string }) {
  const [scrolled, setScrolled] = useState(false);
  // from md the dialog is at the right edge only: the screen's left inset isn't its own
  const sides = dialog ? 'px-safe-sm md:pl-sm' : 'px-sm';
  const bottom = dialog ? 'pb-safe-sm' : 'pb-sm';
  return (
    <div className="flex min-h-0 max-h-dvh flex-1 flex-col">
      <div data-side-panel-head className={cn('flex shrink-0 items-center gap-xs border-b pb-2xs', sides, dialog ? 'pt-safe-2xs' : 'pt-2xs', scrolled ? SCROLLED_EDGE : 'border-transparent')}>
        <h2 id={titleId} className="type-label min-w-0 flex-1">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-2xs flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--color-text-muted)] hover:bg-[var(--color-state-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-border-focus)] lg:h-8 lg:w-8"
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      <div data-side-panel-body onScroll={e => setScrolled(e.currentTarget.scrollTop > 0)}
        className={cn('flex min-h-0 flex-1 flex-col gap-sm scrollbar-thin overflow-y-auto overscroll-contain pt-2xs', sides, footer == null ? bottom : 'pb-sm')}>
        {children}
      </div>
      {footer != null && <div data-side-panel-footer className={cn('shrink-0 border-t pt-sm', SCROLLED_EDGE, sides, bottom)}>{footer}</div>}
    </div>
  );
}
