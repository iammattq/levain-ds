// T862: SidePanel beside a chat with its list, as on the board: from lg the panel is the row's last item and the chat
// gives it room (min-w-0); below lg it is a dialog, 20rem at the right edge from md, full screen on a phone. The demo
// holds the panel's draft, so crossing lg while it's open loses nothing. ?only=side-panel shows only this section;
// &open=panel opens it on load (for captures); &inside=1 adds a Menu and a Modal that close it and a reply box that
// takes focus as it opens (for reading-capture.mjs's focus checks).
import { Button, ChatInput, Menu, Modal, SidePanel } from '@levain/ui-react';
import { useState, type ReactNode } from 'react';

const IDEAS = ['Ideas in two panels', 'A chat you can read', 'Keep a line from the chat', 'Park or drop by asking'];
const CHAT = ['Where should a side thread open?', 'At the side of the chat, so the line it came from stays in view.', 'And on a phone?', 'It covers the chat until you close it. Your place and your half-written reply are both still there.'];
const THREAD = ['“At the side of the chat, so the line it came from stays in view.”', 'What about a narrow laptop window?', 'Below 1024 px there isn’t room for three columns, so it opens over the page and dims it.', 'So the send arrow is never hidden behind it?', 'Right. The page under it can’t be reached until it closes.', 'Then the reply box here has to stay put while this scrolls.', 'It does: it sits under the thread, not in it.'];

/** Both leave the panel to close under them: the Modal is still open as the panel starts to go. */
function Inside({ close }: { close: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="flex gap-2xs">
      <Menu label="More" trigger={p => <Button size="sm" variant="outline" {...p}>More</Button>} items={[{ value: 'park', label: 'Park' }]} onSelect={close} />
      <Button size="sm" variant="outline" onClick={() => setAsking(true)}>Drop</Button>
      <Modal isOpen={asking} onClose={() => setAsking(false)} title="Drop this thread?">{() => <Button onClick={close}>Drop it</Button>}</Modal>
    </div>
  );
}

export function SidePanelDemo({ Section }: { Section: (p: { title: string; note: string; children: ReactNode }) => ReactNode }) {
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get('open') === 'panel');
  const [reply, setReply] = useState('');
  const [draft, setDraft] = useState('');
  const inside = new URLSearchParams(location.search).has('inside');
  return (
    <Section title="A panel at the side of the page" note="SidePanel: from 1024 px an aside that pushes the chat narrower, with nothing trapped or dimmed; Escape closes it from inside. Below that a dialog: at the right edge over a scrim, or full screen on a phone. Closing gives focus back to the button that opened it.">
      <div className="flex h-[28rem] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)]" data-demo="side-panel">
        <ul className="hidden w-64 shrink-0 flex-col gap-3xs border-r border-[var(--color-border-subtle)] p-sm md:flex" data-demo="side-panel-list">
          {IDEAS.map(i => <li key={i} className="type-body-sm py-3xs">{i}</li>)}
        </ul>
        <div className="flex min-w-0 flex-1 flex-col gap-sm p-sm" data-demo="side-panel-chat">
          <div className="flex items-center justify-between gap-xs">
            <h4 className="type-label min-w-0 truncate">Ideas in two panels</h4>
            <Button size="sm" variant="outline" className="shrink-0" aria-expanded={open} data-demo="side-panel-open" onClick={() => setOpen(o => !o)}>Side thread</Button>
          </div>
          <div className="scrollbar-thin min-h-0 flex-1 space-y-xs overflow-y-auto">
            {CHAT.map(m => <p key={m} className="type-body-sm">{m}</p>)}
          </div>
          <ChatInput aria-label="Reply" placeholder="Reply" value={reply} onChange={e => setReply(e.target.value)} onSubmit={() => setReply('')} />
        </div>
        <SidePanel
          open={open}
          onClose={() => setOpen(false)}
          title="Side thread"
          footer={<ChatInput autoFocus={inside} aria-label="Reply in the side thread" placeholder="Reply in the side thread" value={draft} onChange={e => setDraft(e.target.value)} onSubmit={() => setDraft('')} />}
        >
          {inside && <Inside close={() => setOpen(false)} />}
          {THREAD.map(m => <p key={m} className="type-body-sm">{m}</p>)}
        </SidePanel>
      </div>
    </Section>
  );
}
