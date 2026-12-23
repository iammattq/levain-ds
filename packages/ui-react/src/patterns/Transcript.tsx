'use client';

/**
 * Transcript (T875): a conversation as plain text, each message under a line saying who and when.
 *
 * <Transcript label> holds <TranscriptMessage>s, and anything else the app puts between them (a card, a button that
 * unfolds older messages), each in a <TranscriptItem> if it changes. A message's children are the elements the app renders from its Markdown, set in
 * <Prose size="sm">; a levain component among them goes in an element marked `not-prose`.
 *
 * It is a role="log", so a screen reader says each new message as it is added, once. A reply that streams in is said as
 * it stands when it arrives and stays quiet as it grows:
 * - aria-relevant="additions": words added to a paragraph, or a time that ticks, are not news. A new element is.
 * - so a second after a message arrives it takes aria-live="off", which covers the paragraphs that come later. It can't
 *   start with it: a screen reader leaves a part marked off out of what it says about the new message.
 * - TranscriptItem does the same for what sits between messages, so a chosen mark or a new row isn't said as news.
 *
 * It doesn't scroll: the app owns the scroller round it, and whether to follow a growing reply.
 */
import { useEffect, useId, useState, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Prose } from '../components/Prose';

/** Long enough for the browser to hand a new message to the screen reader before the message goes quiet. */
const SAID_AFTER_MS = 1000;

export interface TranscriptProps {
  /** The log's accessible name: "Chat about the levain". */
  label: string;
  /** TranscriptMessages in order, and anything between them. */
  children?: ReactNode;
}

export interface TranscriptItemProps {
  /** What sits between two messages: a card, options to pick from. */
  children?: ReactNode;
}

export interface TranscriptMessageProps {
  /** The message's id in the page, for links and jumps. The message takes focus from script (tabIndex={-1}). */
  id: string;
  /** Who said it. Also the message's accessible name. */
  speaker: ReactNode;
  /** When: a RelativeTime, a date. */
  time?: ReactNode;
  /** The reader's own message: its speaker is in the full text colour, the others' are muted. */
  own?: boolean;
  /** The message, as elements: the app parses its own Markdown. */
  children?: ReactNode;
}

/** aria-live for something added to the log: live as it arrives, so it is said, and off from then on. */
function useSaidOnce(): 'off' | undefined {
  const [said, setSaid] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSaid(true), SAID_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return said ? 'off' : undefined;
}

export function Transcript({ label, children }: TranscriptProps) {
  return (
    <div role="log" aria-label={label} aria-relevant="additions" className="flex min-w-0 flex-col gap-lg">
      {children}
    </div>
  );
}

export function TranscriptItem({ children }: TranscriptItemProps) {
  return <div aria-live={useSaidOnce()} className="min-w-0">{children}</div>;
}

export function TranscriptMessage({ id, speaker, time, own = false, children }: TranscriptMessageProps) {
  const speakerId = useId();
  const live = useSaidOnce();
  return (
    <article
      id={id}
      tabIndex={-1}
      aria-labelledby={speakerId}
      aria-live={live}
      data-own={own || undefined}
      className="flex min-w-0 flex-col gap-3xs rounded-[var(--radius-xs)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
    >
      <div className="type-caption">
        <span id={speakerId} className={cn('font-semibold', own ? 'text-[var(--color-text-default)]' : 'text-[var(--color-text-muted)]')}>{speaker}</span>
        {time != null && <span className="text-[var(--color-text-muted)]"> · {time}</span>}
      </div>
      <Prose size="sm">{children}</Prose>
    </article>
  );
}
