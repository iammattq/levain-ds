'use client';

/**
 * StatusCard: a compact card that shows an item's state at a glance, and opens into its own dialog.
 *
 * The card carries a number, a kind, a title and a row of status markers (owner, age, state, attachments, anything
 * else), all optional. It is condensed by design: one tight inset, small type, markers as quiet chips.
 *
 * Opening follows morph-not-swap (assembly.json): <StatusCardDialog> shares the card's layoutId, so the card itself
 * grows into the dialog on recipe.morph and collapses back on recipe.collapse; nothing fades in over a dimmed page.
 * While open, an inert copy of the card's face holds its slot, so the list neither jumps nor shows a hole. The dialog's
 * content fades in once the shape has room (recipe.contentIn) and leaves ahead of it (recipe.contentOut).
 *
 * Below `md` the dialog is a bottom sheet instead (Sheet.tsx): it rises from the bottom edge over a scrim and the card
 * stays where it is.
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { duration, motion as motionFor } from '@levain/tokens';
import type { LucideIcon } from 'lucide-react';
import { X } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { SheetPanel, SheetScrim, useIsPhone } from './Sheet';
import { opener, opensAttr, useDialogFocus } from '../utils/useDialogFocus';

export type StatusTone = 'default' | 'accent' | 'info' | 'caution' | 'success' | 'error' | 'muted';

export interface StatusMarker {
  /** What the marker says: "eng1", "2h", "blocked", "2 images". */
  label: ReactNode;
  icon?: LucideIcon;
  tone?: StatusTone;
  /** Spelled out for assistive technology and on hover ("waiting on Matt for 2 hours"). */
  title?: string;
}

export interface StatusCardProps {
  /** Unique on the page; ties the card to its dialog. */
  id: string;
  /** The card's number, shown first ("T4"). */
  number?: ReactNode;
  /** Its kind, as a small tinted label ("Decide"), in spaced capitals; `caps: false` sets it as written. */
  kind?: { label: ReactNode; tone?: StatusTone; caps?: boolean };
  title: ReactNode;
  /** One muted line under the title, cut with an ellipsis where it runs out of room. On the card only: its dialog doesn't repeat it. */
  caption?: ReactNode;
  /** Status markers, in reading order. */
  markers?: StatusMarker[];
  /** A thin bar of colour down the leading edge for a state that needs attention. */
  accent?: StatusTone;
  /** True while its dialog is open: the card itself is in the dialog, and an inert copy of its face marks its place. */
  open?: boolean;
  onOpen?: () => void;
  /** Extra content under the markers, inside the card's open target (a press on it opens the card). */
  children?: ReactNode;
  /**
   * Buttons on the card's face (a decision's answers), in a row under the markers and `children`, outside the open
   * target: a press, a key or a pointerdown in the row never opens the card nor starts a drag from a SortableGroup.
   * The consumer passes its own Buttons; the row only places them. Out of reach while open, with the rest of the card.
   */
  actions?: ReactNode;
  /**
   * Below `md`, the actions share the row's full width evenly. A label too long for its share takes the room it needs,
   * and the row wraps when they don't all fit; keep each label shorter than the whole row, since a longer one wraps
   * inside its button. From `md` up they keep their own widths.
   */
  fillActions?: boolean;
  className?: string;
}

const TONE: Record<StatusTone, string> = {
  default: 'text-[var(--color-text-muted)]',
  accent: 'text-[var(--color-accent)]',
  info: 'text-[var(--color-info-fg,var(--color-text-muted))]',
  caution: 'text-[var(--color-caution-fg)]',
  success: 'text-[var(--color-success,var(--color-primary))]',
  error: 'text-[var(--color-error)]',
  muted: 'text-[var(--color-text-faint,var(--color-text-muted))]',
};
const BAR: Record<StatusTone, string> = {
  default: 'bg-[var(--color-border-default)]',
  accent: 'bg-[var(--color-accent)]',
  info: 'bg-[var(--color-info,var(--color-primary))]',
  caution: 'bg-[var(--color-caution)]',
  success: 'bg-[var(--color-success,var(--color-primary))]',
  error: 'bg-[var(--color-error)]',
  muted: 'bg-[var(--color-border-subtle)]',
};

/** The card's corner radius in px, read from the token, so layout animations can keep corners round as it morphs. */
export function useRadius(token = '--radius-lg') {
  const [px, setPx] = useState(8);
  useLayoutEffect(() => {
    const v = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    const n = parseFloat(v);
    if (Number.isFinite(n)) setPx(v.endsWith('rem') ? n * parseFloat(getComputedStyle(document.documentElement).fontSize) : n);
  }, [token]);
  return px;
}

export const morphId = (id: string) => 'status-card-' + id;

/** The card's keyboard focus ring: the focus colour round its rounded edge while its open target has keyboard focus. */
export const FOCUS_RING = 'has-[[data-opens]:focus-visible]:ring-2 has-[[data-opens]:focus-visible]:ring-[var(--color-border-focus)]';

const stop = (e: SyntheticEvent) => e.stopPropagation();
/** Only the keys the open target and SortableGroup act on (Enter, Space): every other key, Escape included, still
 *  reaches the page's own shortcuts. */
const stopPress = (e: ReactKeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); };

export function StatusMarkers({ markers }: { markers: StatusMarker[] }) {
  return (
    <ul className="type-caption flex flex-wrap items-center gap-x-xs gap-y-3xs">
      {markers.map((m, i) => (
        <li key={i} className={'inline-flex items-center gap-3xs ' + TONE[m.tone ?? 'default']} title={m.title}>
          {m.icon && <m.icon aria-hidden size={12} strokeWidth={2} />}
          <span>{m.label}</span>
          {m.title && <span className="sr-only">{m.title}</span>}
        </li>
      ))}
    </ul>
  );
}

const isEmpty = (node: ReactNode) => node == null || typeof node === 'boolean' || node === '';

export function Face({ number, kind, title, caption, markers }: Pick<StatusCardProps, 'number' | 'kind' | 'title' | 'caption' | 'markers'>) {
  return (
    <>
      {(number !== undefined || kind) && (
        <p className="type-caption flex items-center gap-2xs">
          {number !== undefined && <span className="text-[var(--color-text-faint,var(--color-text-muted))] tabular-nums">{number}</span>}
          {kind && <span className={'font-semibold ' + (kind.caps === false ? '' : 'uppercase tracking-wide ') + TONE[kind.tone ?? 'default']}>{kind.label}</span>}
        </p>
      )}
      <p className="type-body-sm text-[var(--color-text-default)]">{title}</p>
      {!isEmpty(caption) && <div className="type-caption truncate text-[var(--color-text-muted)]">{caption}</div>}
      {markers && markers.length > 0 && <StatusMarkers markers={markers} />}
    </>
  );
}

const CARD = 'relative overflow-hidden bg-[var(--color-surface-card)] text-left ';
const CARD_FACE = 'flex flex-col gap-3xs px-xs py-2xs outline-none ';
const CARD_ACTIONS = 'flex flex-wrap items-center gap-2xs px-xs pb-2xs';
/** The row's children share it; a Button sits in an inline-flex span of its own, so it grows inside its share too. */
const FILL = ' max-md:[&>*]:flex-1 max-md:[&>*]:min-w-fit max-md:[&>span>*]:grow';

/** Out of reach for a press, focus and assistive technology (set on the node: React 18 has no boolean `inert` prop). */
const setInert = (el: HTMLElement | null) => { el?.toggleAttribute('inert', true); };

export function StatusCard({ id, number, kind, title, caption, markers, accent, open = false, onOpen, children, actions, fillActions = false, className = '' }: StatusCardProps) {
  const reduce = useReducedMotion();
  const radius = useRadius();
  const phone = useIsPhone();
  // on a phone the dialog rises from the bottom as a sheet, so the card stays where it is
  const bar = accent && <span aria-hidden className={'absolute inset-y-0 left-0 w-[3px] ' + BAR[accent]} />;
  const face = <><Face number={number} kind={kind} title={title} caption={caption} markers={markers} />{children}</>;
  const hasActions = actions != null && actions !== false;
  const actionsClass = CARD_ACTIONS + (fillActions ? FILL : '');
  // The card's height as it opens, the least its place keeps: the copy mounts its children afresh, so one that was
  // expanded, resized or loaded would come back smaller. Read then, not on mount, when the fonts may not be in yet; the
  // computed height, since offsetHeight rounds and a transform doesn't touch either.
  const card = useRef<HTMLDivElement>(null);
  const [wasOpen, setWasOpen] = useState(open);
  const [least, setLeast] = useState<string>();
  if (open !== wasOpen) { setWasOpen(open); setLeast(open && !phone && card.current ? getComputedStyle(card.current).height : undefined); }
  // Its place while the dialog has the card: a plain copy, never a second element with the card's layoutId (framer hides
  // all but one of those) nor its open target (focus would come back to the copy).
  if (open && !phone) return (
    <div ref={setInert} aria-hidden data-status-card-slot style={{ borderRadius: radius, minHeight: least }} className={CARD + className}>
      {bar}
      <div className={CARD_FACE}>{face}</div>
      {hasActions && <div className={actionsClass}>{actions}</div>}
    </div>
  );
  return (
    <motion.div
      ref={card}
      layoutId={morphId(id)}
      transition={motionFor('collapse', reduce)}
      style={{ borderRadius: radius }}
      // the focus ring is the card's (its whole rounded edge), drawn while the open target has keyboard focus
      className={CARD + FOCUS_RING + ' ' + className}
    >
      {bar}
      <div
        role={onOpen ? 'button' : undefined}
        tabIndex={onOpen ? 0 : undefined}
        {...(onOpen ? { [opensAttr]: morphId(id) } : {})}
        onClick={onOpen}
        // Enter or Space opens it, as a button; stopped here so a SortableGroup around the card doesn't pick it up too
        onKeyDown={onOpen ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onOpen(); } } : undefined}
        className={CARD_FACE + (onOpen ? 'cursor-pointer' : '')}
      >
        {face}
      </div>
      {hasActions && (
        // the row's own presses: never the card's open, never a drag's start (SortableGroup listens on the item for
        // pointerdown, touchstart and Space), never a click on a consumer's wrapper; other keys pass
        <div data-status-card-actions onClick={stop} onKeyDown={stopPress} onPointerDown={stop} onTouchStart={stop}
          className={actionsClass}>
          {actions}
        </div>
      )}
    </motion.div>
  );
}

// Shared with StatusCardDialogStack: the panel's surface and edge, its body, the content's entrance and the head.
/** The elevated surface: one step above the cards it grew out of. */
export const DIALOG_SURFACE = 'w-full overflow-hidden bg-[var(--color-surface-elevated)] outline-none ';
/** Floating, so the floating shadow; in light mode over a 1 px line, since white on near-white barely shows with the shadow alone. */
export const DIALOG_EDGE = 'shadow-[inset_0_0_0_1px_var(--color-border-default),var(--elevation-3)] dark:shadow-[var(--elevation-3)]';
export const DIALOG_PANEL = DIALOG_SURFACE + DIALOG_EDGE;
/** Focus moving into a dialog taller than the window scrolls to its top edge; this keeps the overlay's room (p-lg) above it. */
export const SCROLL_ROOM = 'md:scroll-my-lg';
export const DIALOG_BODY = 'flex flex-col gap-sm p-md';
/** The content fading in once the shape has room: after the old content's exit. */
export const contentIn = (reduce: boolean | null | undefined) => ({ ...motionFor('contentIn', reduce), delay: reduce ? 0 : duration.contentOut / 1000 });

export function DialogHead({ number, kind, title, markers, onClose }: Pick<StatusCardProps, 'number' | 'kind' | 'title' | 'markers'> & { onClose: () => void }) {
  return (
    <div className="flex items-start gap-sm">
      <div className="flex min-w-0 flex-1 flex-col gap-3xs"><Face number={number} kind={kind} title={title} markers={markers} /></div>
      <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-3xs text-[var(--color-text-muted)] hover:bg-[var(--color-surface-section)]">
        <X size={16} />
      </button>
    </div>
  );
}

export interface StatusCardDialogProps extends Pick<StatusCardProps, 'id' | 'number' | 'kind' | 'title' | 'markers'> {
  open: boolean;
  onClose: () => void;
  /** The dialog's body: the full item, its actions. */
  children: ReactNode;
  /** Max width, as a CSS length. */
  width?: string;
}

export function StatusCardDialog({ id, open, onClose, number, kind, title, markers, children, width = '40rem' }: StatusCardDialogProps) {
  const reduce = useReducedMotion();
  const phone = useIsPhone();
  const radius = useRadius('--radius-2xl');
  const panel = useRef<HTMLDivElement>(null);
  // focus moved in, held (Tab wraps) and given back on close; Escape closes it when it's the top dialog
  // (back to the card, when it was the opener: it left the page as it morphed into the dialog)
  useDialogFocus(open, panel, onClose, () => opener(morphId(id)));
  if (typeof document === 'undefined') return null;
  if (phone) return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" onClick={onClose} data-sheet-overlay>
          <SheetScrim reduce={reduce} />
          <SheetPanel panelRef={panel} reduce={reduce} onDragClose={onClose} label={typeof title === 'string' ? title : undefined}
            head={<DialogHead number={number} kind={kind} title={title} markers={markers} onClose={onClose} />}>
            {children}
          </SheetPanel>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
  return createPortal(
    <AnimatePresence>
      {open && (
        // No dimmed page: the card grows into the dialog, and a click outside it closes it.
        // Centred by the panel's auto margins, not items-center: one taller than the window then starts at its top, in
        // reach of the scroll, where centring would push its head above it.
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain p-sm md:p-lg" onClick={onClose}>
          <motion.div
            ref={panel}
            layoutId={morphId(id)}
            transition={motionFor('morph', reduce)}
            style={{ borderRadius: radius, maxWidth: width }}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            tabIndex={-1}
            onClick={e => e.stopPropagation()}
            className={'relative md:my-auto ' + SCROLL_ROOM + ' ' + DIALOG_PANEL}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: contentIn(reduce) }}
              exit={{ opacity: 0, transition: motionFor('contentOut', reduce) }}
              className={DIALOG_BODY}
            >
              <DialogHead number={number} kind={kind} title={title} markers={markers} onClose={onClose} />
              {children}
            </motion.div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
