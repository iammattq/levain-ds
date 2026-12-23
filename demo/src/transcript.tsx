// T875: Transcript, a chat about a levain as plain text: every kind of block a reply has, a Button and a StatusCard in a
// message, options between two messages, a button that unfolds older ones, and a long reply that streams in. The page owns the
// scroller and follows a growing reply only while you are at its end. The elements are written out here, as an app's
// Markdown would make them. ?only=transcript shows only this section; &stream=1 starts the reply on load.
import { Button, RelativeTime, StatusCard, Transcript, TranscriptItem, TranscriptMessage } from '@levain/ui-react';
import { Check } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { SectionComponent } from './catalogue';

const MIN = 60_000;
const opened = Date.now();
const ago = (minutes: number) => <><RelativeTime at={opened - minutes * MIN} /> ago</>;

/** Components as they'd sit in a message; `side` keeps the two cards' ids apart. */
const Pieces = ({ side }: { side: string }) => (
  <div data-pieces={side} className="not-prose space-y-xs">
    <StatusCard id={'transcript-' + side} number="#12" title="Feed the levain before the evening bake" markers={[{ label: '2h' }]} onOpen={() => {}} />
    <Button size="sm" variant="primary">Start the feed</Button>
  </div>
);

/** The long reply, block by block; each block is a tag and its words. */
const REPLY: [tag: 'p' | 'h3' | 'li' | 'pre', text: string][] = [
  ['p', 'Bake tomorrow morning, and let the cold do the waiting. Your kitchen is warm, so an evening dough left out overnight would be over by six.'],
  ['h3', 'Tonight'],
  ['li', 'Feed the levain at five, 1:3:3, and leave it by the oven.'],
  ['li', 'Mix the dough when a spoonful floats, about nine.'],
  ['li', 'Fold it three times, half an hour apart, then shape it and put it in the fridge.'],
  ['h3', 'In the morning'],
  ['p', 'Heat the oven with the pot inside for forty minutes. Turn the loaf out cold, score it, and bake it straight away: a cold dough holds its cut better.'],
  ['pre', 'lid on   20 min at 250 °C\nlid off  22 min at 230 °C'],
  ['p', 'Leave it an hour before you cut it. The crumb is still setting, and it sounds hollow when it is done.'],
];
const WORDS = REPLY.map(([, text]) => text.split(/(?<=\s)/));
/** The reply arrives with its first sentence: those are the words a screen reader says. */
const ARRIVES = WORDS[0].findIndex(w => /\.\s$/.test(w)) + 1;
const TOTAL = WORDS.reduce((n, w) => n + w.length, 0);

/** The first `count` words of the reply. */
function Streamed({ count }: { count: number }) {
  const blocks: ReactNode[] = [];
  let left = count, items: ReactNode[] = [], first = 0;
  // keyed by its first item, so the list stays the same element as it grows and as the next block comes
  const endList = () => { if (items.length) blocks.push(<ol key={'list' + first}>{items}</ol>); items = []; };
  REPLY.forEach(([tag], i) => {
    if (left <= 0) return;
    const text = WORDS[i].slice(0, left).join('');
    left -= WORDS[i].length;
    if (tag === 'li') { if (!items.length) first = i; items.push(<li key={i}>{text}</li>); return; }
    endList();
    blocks.push(tag === 'pre' ? <pre key={i} tabIndex={0}><code>{text}</code></pre> : tag === 'h3' ? <h3 key={i}>{text}</h3> : <p key={i}>{text}</p>);
  });
  endList();
  return <>{blocks}</>;
}

export function TranscriptDemo({ Section }: { Section: SectionComponent }) {
  const [older, setOlder] = useState(false);
  const [doubled, setDoubled] = useState<boolean>();
  const [asked, setAsked] = useState(() => new URLSearchParams(location.search).get('stream') === '1');
  const [count, setCount] = useState(ARRIVES);
  const scroller = useRef<HTMLDivElement>(null);
  const atEnd = useRef(false);
  const top = useRef(0);

  useEffect(() => {
    if (!asked) return;
    const timer = setInterval(() => setCount(n => { if (n + 1 >= TOTAL) clearInterval(timer); return Math.min(n + 1, TOTAL); }), 40);
    return () => clearInterval(timer);
  }, [asked]);
  // follow the reply while the reader is at the end; scrolling up stops it
  useLayoutEffect(() => { if (atEnd.current) scroller.current!.scrollTop = scroller.current!.scrollHeight; }, [asked, count]);
  // the button goes as the older message comes, so focus moves to that message
  const unfold = () => { flushSync(() => setOlder(true)); document.getElementById('chat-0')!.focus(); };
  const ask = () => { atEnd.current = true; setCount(ARRIVES); setAsked(true); };

  return (
    <Section title="A chat transcript" note="Transcript: a conversation as plain text, each message set in Prose under who said it and when. A screen reader says a new message once, and not again as a reply streams in. The page owns the scrolling.">
      <div data-demo="transcript" className="space-y-md">
        <div className="space-y-sm rounded-[var(--radius-xl)] border border-[var(--color-border-default)] py-md">
          <div
            ref={scroller} tabIndex={0} role="region" aria-label="The chat, scrolls" data-demo="transcript-scroller"
            onScroll={e => {
              const b = e.currentTarget;
              // only going up leaves the end: the reply may have grown since the scroll this event is for
              if (b.scrollHeight - b.scrollTop - b.clientHeight < 24) atEnd.current = true;
              else if (b.scrollTop < top.current) atEnd.current = false;
              top.current = b.scrollTop;
            }}
            className="scrollbar-thin max-h-[44rem] overflow-y-auto px-md py-2xs"
          >
            <div className="max-w-prose">
              <Transcript label="Chat about the levain">
                {/* what unfolds is old: off, so it isn't read out as if it had just been said */}
                <div aria-live="off" className={'flex flex-col gap-lg' + (older ? '' : ' items-start')}>
                  {older
                    ? <TranscriptMessage id="chat-0" speaker="You" own time={ago(190)}><p>I left my starter at the back of the fridge for three weeks.</p></TranscriptMessage>
                    : <Button size="sm" variant="ghost" onClick={unfold}>Show 1 older message</Button>}
                </div>
                <TranscriptMessage id="chat-1" speaker="You" own time={ago(47)}>
                  <p>There is grey water on my starter and it smells like nail varnish. Is it dead?</p>
                </TranscriptMessage>
                <TranscriptMessage id="chat-2" speaker="Baker" time={ago(46)}>
                  <p>Your levain is fine. It is <strong>hungry</strong>, not dead: the grey water on top is alcohol, and you can stir it in.</p>
                  <h3>What to do today</h3>
                  <ol>
                    <li>Keep 20 g and feed it <code>1:3:3</code>.</li>
                    <li>Leave it somewhere near 24 °C.</li>
                    <li>Feed it again once it doubles.</li>
                  </ol>
                  <h3>How long it takes</h3>
                  <p>The times depend on your kitchen:</p>
                  <div role="region" aria-label="Feeding times" tabIndex={0} className="overflow-x-auto">
                    <table>
                      <thead><tr><th>Kitchen</th><th>Feed</th><th>Ready in</th><th>Use within</th></tr></thead>
                      <tbody>
                        <tr><td>Cool, 18 °C</td><td>1:2:2</td><td>10 to 12 hours</td><td>4 hours</td></tr>
                        <tr><td>Mild, 22 °C</td><td>1:3:3</td><td>8 hours</td><td>3 hours</td></tr>
                        <tr><td>Warm, 26 °C</td><td>1:5:5</td><td>6 hours</td><td>1 hour</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <p>To weigh the next one:</p>
                  <pre tabIndex={0}><code>{'flour = levain * 3\nwater = levain * 3  # the same again, at 26 °C if the kitchen is cold'}</code></pre>
                </TranscriptMessage>
                <TranscriptItem>
                  <div role="group" aria-label="Has it doubled?" className="flex flex-wrap gap-2xs">
                    {[true, false].map(yes => (
                      <Button key={String(yes)} size="sm" aria-pressed={doubled === yes} Icon={doubled === yes ? Check : undefined} onClick={() => setDoubled(yes)}>
                        {yes ? 'It doubled' : 'Not yet'}
                      </Button>
                    ))}
                  </div>
                </TranscriptItem>
                <TranscriptMessage id="chat-3" speaker="You" own time={ago(12)}>
                  <p>It doubled. Can you remind me about the next feed?</p>
                </TranscriptMessage>
                <TranscriptMessage id="chat-4" speaker="Baker" time={ago(11)}>
                  <p>It is due before the evening bake:</p>
                  <Pieces side="in" />
                </TranscriptMessage>
                {asked && (
                  <>
                    <TranscriptMessage id="chat-5" speaker="You" own time="now"><p>When should I bake?</p></TranscriptMessage>
                    <TranscriptMessage id="chat-6" speaker="Baker" time="now"><Streamed count={count} /></TranscriptMessage>
                  </>
                )}
              </Transcript>
            </div>
          </div>
          <div className="px-md"><Button size="sm" variant="secondary" disabled={asked} onClick={ask}>Ask when to bake</Button></div>
        </div>
        <div className="space-y-2xs">
          <p className="type-caption text-[var(--color-text-muted)]">The card and the button on their own</p>
          <div className="rounded-[var(--radius-xl)] border border-[var(--color-border-default)] p-md"><div className="max-w-prose"><Pieces side="out" /></div></div>
        </div>
      </div>
    </Section>
  );
}
