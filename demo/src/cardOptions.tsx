// T861: StatusCard's options: a caption under the title, actions that share a phone's row, a kind set as written, and a
// dialog taller than the window, single and stacked. While one of these dialogs is open its card's place shows an inert
// copy of the face. ?only=card-options shows only this section (for captures).
import { Button, StatusCard, StatusCardDialog, StatusCardDialogStack, type StatusCardProps } from '@levain/ui-react';
import { Check, Clock, User } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { plain, sample } from './bench';

type Option = Pick<StatusCardProps, 'id' | 'number' | 'kind' | 'title' | 'caption' | 'markers' | 'accent'> & { answers?: string[]; tall?: boolean };
const option = (o: Option): Option => ({ ...sample(o), number: plain(String(o.number)) });

const CAPTIONS = [
  option({ id: 'opt-caption', number: 'B31', title: 'A quieter header on the phone', caption: 'From the walk-through on Tuesday', markers: [{ icon: User, label: 'Matt' }, { icon: Clock, label: '2h', title: 'added 2 hours ago' }] }),
  option({ id: 'opt-caption-long', number: 'B32', title: 'One search for notes and cards', caption: 'Typing in the header should find a note, a card or a decision without choosing first which of the three it is', markers: [{ icon: User, label: 'Matt' }] }),
];
const FILLS = [
  option({ id: 'fill-two', number: 'D31', title: 'Keep the note as an idea?', answers: ['Keep', 'Let go'] }),
  option({ id: 'fill-three', number: 'D32', title: 'Where the search box sits', answers: ['Header', 'Side', 'Both'] }),
  option({ id: 'fill-long', number: 'D33', title: 'When the summary is written', answers: ['Now', 'Later', 'When the last card is done'] }),
];
const KINDS = [
  option({ id: 'opt-caps', number: 'L31', kind: { label: 'Needs a look', tone: 'accent' }, title: 'The kind in spaced capitals, as it comes', accent: 'accent' }),
  option({ id: 'opt-no-caps', number: 'L32', kind: { label: 'Needs a look', tone: 'accent', caps: false }, title: 'The kind as written', accent: 'accent' }),
];
const TALL = option({ id: 'opt-tall', number: 'B33', title: 'A note longer than the window', tall: true });
const PAIR = [
  { ...option({ id: 'opt-tall-front', number: 'B34', title: 'A long note over its decision' }), tall: true },
  { ...option({ id: 'opt-tall-behind', number: 'D34', title: 'Keep the long note?' }), tall: false },
];

const SHORT = 'A short note: all of it is in view as the dialog opens.';
const PARAGRAPH = 'The dialog opens at its top, with its number, its title and the close button in view. Scroll, and the rest of it comes up; the page behind stays where it is.';
const Body = ({ tall }: { tall?: boolean }) => (
  <div className="space-y-sm">
    {Array.from({ length: tall ? 22 : 1 }, (_, i) => <p key={i} className="type-body-sm text-[var(--color-text-muted)]">{tall ? `${i + 1}. ${PARAGRAPH}` : SHORT}</p>)}
  </div>
);

export function CardOptionsDemo({ Section }: { Section: (p: { title: string; note: string; children: ReactNode }) => ReactNode }) {
  const [openId, setOpenId] = useState<string>();
  const [front, setFront] = useState(0);
  const [read, setRead] = useState(false); // the long note answered: only its decision is left
  const card = ({ answers, tall: _, ...c }: Option) => (
    <div key={c.id} data-demo={c.id}>
      <StatusCard {...c} open={openId === c.id} onOpen={() => setOpenId(c.id)} fillActions={!!answers}
        actions={answers?.map((a, i) => <Button key={a} size="sm" variant={i === 0 ? 'primary' : 'outline'} Icon={a === 'Keep' ? Check : undefined}>{a}</Button>)} />
    </div>
  );
  const group = (heading: string, cards: ReactNode) => (
    <div className="space-y-2xs">
      <p className="type-label text-[var(--color-text-muted)]">{heading}</p>
      <div className="grid grid-cols-1 items-start gap-xs md:grid-cols-3">{cards}</div>
    </div>
  );
  const singles = [...CAPTIONS, ...FILLS, ...KINDS, TALL];
  const pairOpen = openId === 'opt-pair';
  return (
    <Section title="A card's options" note="A caption under the title; answers that share the row on a phone; a kind set as written. Open one and an inert copy of the card marks its place. A dialog taller than the window opens at its top.">
      <div data-demo="card-options" className="space-y-md">
        {group('Caption', CAPTIONS.map(card))}
        {group('Answers that share the row on a phone', FILLS.map(card))}
        {group('The kind, in capitals and as written', KINDS.map(card))}
        {group('Taller than the window', <>
          {card(TALL)}
          <div data-demo="opt-pair">
            <StatusCard id="opt-pair" number={PAIR[0].number} title={PAIR[0].title} open={pairOpen} onOpen={() => { setFront(0); setRead(false); setOpenId('opt-pair'); }} />
          </div>
        </>)}
      </div>
      {singles.map(({ id, number, kind, title, markers, tall }) => (
        <StatusCardDialog key={id} id={id} number={number} kind={kind} title={title} markers={markers} open={openId === id} onClose={() => setOpenId(undefined)}>
          <Body tall={tall} />
        </StatusCardDialog>
      ))}
      <StatusCardDialogStack cardId="opt-pair" onClose={() => setOpenId(undefined)}
        dialogs={pairOpen ? (read ? [PAIR[1]] : [PAIR[front], PAIR[1 - front]]).map(({ id, number, title, tall }) => ({ id, number, title, children: (
          <div className="space-y-sm">
            <Body tall={tall} />
            {!read && (
              <div className="flex gap-2xs">
                <Button size="sm" variant="outline" onClick={() => setFront(f => 1 - f)}>{tall ? 'Next' : 'Back'}</Button>
                {tall && <Button size="sm" variant="outline" onClick={() => setRead(true)}>Done reading</Button>}
              </div>
            )}
          </div>
        ) })) : []} />
    </Section>
  );
}
