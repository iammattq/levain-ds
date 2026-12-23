// T862: Outline beside the page it indexes, as an idea's topics beside its chat: the current topic marked, the cards kept
// from a topic under it. The outline marks only what it is told, so the demo works out the topic in view from the
// scroller, and moves focus to the heading after a jump. ?only=outline shows only this section.
import { Outline, StatusCard } from '@levain/ui-react';
import { useRef, useState, type ReactNode } from 'react';
import { plain } from './bench';

const TOPICS = [
  { id: 'where', label: 'Where ideas live', text: 'An idea starts as one line and grows into a conversation. The list keeps each one where you left it, with the last thing said under its title.' },
  { id: 'panels', label: 'Two panels, on every size', text: 'The list sits to the left of the chat. On a phone you see one at a time and swipe between them, so nothing opens on top of anything else.' },
  { id: 'keeping', label: 'Keeping a line from the chat', text: 'Select a sentence and keep it as a note. The line stays marked in the conversation, and the note sits under its topic in the outline.' },
  { id: 'deciding', label: 'What it takes to decide, park or drop an idea once the conversation has run its course', text: 'Say it in the chat. The idea moves to its group in the list with the reason beside it, and search still finds it later.' },
];

export function OutlineDemo({ Section }: { Section: (p: { title: string; note: string; children: ReactNode }) => ReactNode }) {
  const [current, setCurrent] = useState('where');
  const scroller = useRef<HTMLDivElement>(null);
  const heading = (id: string) => scroller.current!.querySelector<HTMLElement>(`#outline-${id}`)!;
  const jump = (id: string) => {
    const h = heading(id);
    scroller.current!.scrollTop = h.offsetTop - scroller.current!.offsetTop;
    h.focus({ preventScroll: true });
    setCurrent(id);
  };
  // the last heading at or above the top of the scroller
  const follow = () => {
    const box = scroller.current!;
    const above = TOPICS.filter(t => heading(t.id).offsetTop - box.offsetTop <= box.scrollTop + 8);
    setCurrent((above[above.length - 1] ?? TOPICS[0]).id);
  };
  return (
    <Section title="An outline that marks your place" note="Outline: a nav of buttons, the current one marked with a bar and the full text colour. Cards sit under an item, beside its button. It watches no scrolling: this page tells it the topic, and moves focus to the heading after a jump.">
      <div className="grid gap-md md:grid-cols-[16rem_minmax(0,1fr)]" data-demo="outline">
        <Outline
          label="Topics"
          current={current}
          onSelect={jump}
          items={TOPICS.map(({ id, label }) => ({
            id, label,
            content: id === 'keeping' ? <StatusCard id="outline-note" number={plain('Note')} title="Keep the reason beside the idea" /> : undefined,
          }))}
        />
        <div ref={scroller} onScroll={follow} tabIndex={0} role="region" aria-label="The conversation" className="scrollbar-thin h-64 space-y-lg overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] p-sm">
          {TOPICS.map(t => (
            <section key={t.id} className="space-y-2xs">
              <h4 id={`outline-${t.id}`} tabIndex={-1} className="type-label outline-none">{t.label}</h4>
              <p className="type-body-sm max-w-prose">{t.text}</p>
            </section>
          ))}
          <div aria-hidden className="h-40" />
        </div>
      </div>
    </Section>
  );
}
