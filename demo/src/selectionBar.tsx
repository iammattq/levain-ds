// T862: SelectionBar in the reply box's place while text is selected, as in an idea's chat on a phone. The demo owns
// what the bar leaves to its caller: when it's open (the document's selection, inside this text), hiding the reply box
// without unmounting it (its draft survives), and clearing the selection on close. ?only=selection shows only this.
import { ChatInput, SelectionBar } from '@levain/ui-react';
import { MessageSquare, StickyNote } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

export function SelectionBarDemo({ Section }: { Section: (p: { title: string; note: string; children: ReactNode }) => ReactNode }) {
  const text = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [did, setDid] = useState('');
  useEffect(() => {
    const change = () => {
      const s = document.getSelection();
      setOpen(!!s && !s.isCollapsed && !!text.current?.contains(s.anchorNode));
    };
    document.addEventListener('selectionchange', change);
    return () => document.removeEventListener('selectionchange', change);
  }, []);
  const reply = useRef<HTMLTextAreaElement>(null);
  const close = () => {
    // reached by keyboard, focus is in the bar: hand it to the reply box, once that shows. A press never put it there
    const inBar = document.activeElement?.closest('[data-selection-bar]');
    document.getSelection()?.removeAllRanges();
    flushSync(() => setOpen(false));
    if (inBar) reply.current?.focus();
  };
  const act = (what: string) => () => { setDid(`${what}: “${document.getSelection()}”`); close(); };
  return (
    <Section title="Actions for selected text, on a touch screen" note="SelectionBar: select some of the text and the bar takes the reply box's place, clear of the phone's own Copy menu. A press on it keeps the selection and the focus; a press outside doesn't close it. The reply box stays mounted, so a draft survives.">
      <div className="flex max-w-md flex-col gap-sm rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] p-sm" data-demo="selection">
        <div ref={text} className="space-y-xs" data-demo="selection-text">
          <p className="type-body-sm">The list keeps each idea where you left it, with the last thing said under its title.</p>
          <p className="type-body-sm">Select a sentence to keep it as a note, or to talk about it on its own without losing your place here.</p>
        </div>
        <p className="type-caption text-[var(--color-text-muted)]" role="status" data-demo="selection-did">{did || 'Nothing kept yet'}</p>
        <SelectionBar open={open} label="Selected text" onClose={close} actions={[
          { label: 'Note', icon: StickyNote, onClick: act('Note') },
          { label: 'Side thread', icon: MessageSquare, onClick: act('Side thread') },
        ]} />
        <div hidden={open} data-demo="selection-reply">
          <ChatInput ref={reply} aria-label="Reply" placeholder="Reply" value={draft} onChange={e => setDraft(e.target.value)} onSubmit={() => setDraft('')} />
        </div>
      </div>
    </Section>
  );
}
