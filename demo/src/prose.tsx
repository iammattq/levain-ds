// T49: Prose, levain's type styles for formatted text. One sample with every element it styles, in both sizes; a chat
// reply in a bubble on the section surface; levain components in the text; and, on the bench, the same reply beside the
// board's own rules (compare/BoardMarkdown.tsx). The elements are written out here: Prose parses nothing.
// ?only=prose shows only this section (for captures and checks).
import { Button, CommandBlock, Prose, StatusCard } from '@levain/ui-react';
import type { ReactNode } from 'react';
import { BENCH } from './bench';
import type { SectionComponent } from './catalogue';
import { BOARD_PARTS, BoardMarkdown } from './compare/BoardMarkdown';

type Kids = { children: ReactNode };
/** The elements the board writes its own way; the sample is the same words through either set. */
export type ProseParts = {
  H: (p: Kids & { level: 1 | 2 | 3 | 4 | 5 | 6 }) => ReactNode;
  A: (p: Kids & { href: string }) => ReactNode;
  Code: (p: Kids) => ReactNode;
  Pre: (p: Kids) => ReactNode;
  Table: (p: Kids & { label: string }) => ReactNode;
};
const PLAIN_PARTS: ProseParts = {
  H: ({ level, children }) => { const Tag = `h${level}` as const; return <Tag>{children}</Tag>; },
  A: ({ href, children }) => <a href={href}>{children}</a>,
  Code: ({ children }) => <code>{children}</code>,
  Pre: ({ children }) => <pre><code>{children}</code></pre>,
  Table: ({ label, children }) => <div role="region" aria-label={label} tabIndex={0} className="overflow-x-auto"><table>{children}</table></div>,
};

/** A loaf on a board, drawn here so the sample needs no file. */
const LOAF = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 200"><rect width="640" height="200" fill="#d9c7a8"/><rect y="150" width="640" height="50" fill="#a9855a"/><path d="M150 152c-24-70 60-112 170-112s194 42 170 112z" fill="#8a5a32"/><path d="M230 76q26 26 20 60M304 62q26 32 20 74M378 66q26 28 20 70" fill="none" stroke="#ead9ba" stroke-width="9" stroke-linecap="round"/></svg>');

const feedTable = (
  <>
    <thead><tr><th>Kitchen</th><th>Feed</th><th>Ready in</th></tr></thead>
    <tbody>
      <tr><td>Cool, 18 °C</td><td>1 : 2 : 2</td><td>10 to 12 hours</td></tr>
      <tr><td>Mild, 22 °C</td><td>1 : 3 : 3</td><td>8 hours</td></tr>
      <tr><td>Warm, 26 °C</td><td>1 : 5 : 5</td><td>6 hours</td></tr>
    </tbody>
  </>
);

/** Every element Prose styles, once or more. */
function Sample({ H, A, Code, Pre, Table }: ProseParts = PLAIN_PARTS) {
  return (
    <>
      <H level={1}>Keeping a levain</H>
      <p>A levain is flour and water kept alive by <strong>regular feeding</strong>. Leave it <em>a little hungry</em> and it turns sour; feed it on time and it lifts a loaf by itself. The long version is in <A href="#starter">the starter guide</A>.</p>
      <H level={2}>The daily feed</H>
      <p>Weigh everything. A jar marked <Code>levain-01</Code> with its empty weight on the lid saves a bowl.</p>
      <ol>
        <li>Keep 20 g of the old levain and compost the rest.</li>
        <li>Add flour and water:
          <ul>
            <li>60 g of flour, a third of it rye</li>
            <li>60 g of water at 26 °C</li>
          </ul>
        </li>
        <li>Stir until no dry flour is left, then mark the level.</li>
      </ol>
      <H level={3}>How long it takes</H>
      <p>Warmth sets the pace more than the flour does.</p>
      <Table label="Feeding times">{feedTable}</Table>
      <H level={4}>When it is ready</H>
      <ul>
        <li>It has doubled, and the top is still domed.</li>
        <li>A spoonful floats in water.</li>
      </ul>
      <blockquote><p>If you have to ask whether it is ready, give it another hour.</p></blockquote>
      <H level={5}>Working it out</H>
      <p>For a dough at 20% levain:</p>
      <Pre>{'flour  = 500\nlevain = flour * 0.20      # 100 g\nwater  = flour * 0.72 - levain / 2  # the levain brings its own water'}</Pre>
      <H level={6}>A note on flour</H>
      <p>Any strong flour works. Change it slowly, over three feeds.</p>
      <hr />
      <p><img src={LOAF} alt="A scored loaf on a wooden board" /></p>
      <p>Baked the next morning, from the levain above.</p>
    </>
  );
}

/** A chat reply: the shorter thing sm is for. */
function Reply({ H, A, Code, Pre, Table }: ProseParts = PLAIN_PARTS) {
  return (
    <>
      <p>Your levain is fine. It is <strong>hungry</strong>, not dead: the grey water on top is alcohol, and you can stir it in.</p>
      <H level={2}>What to do today</H>
      <ol>
        <li>Keep 20 g and feed it <Code>1 : 3 : 3</Code>.</li>
        <li>Leave it somewhere near 24 °C.</li>
        <li>Feed it again once it doubles.</li>
      </ol>
      <p>The times depend on your kitchen:</p>
      <Table label="Feeding times">{feedTable}</Table>
      <blockquote><p>It smells like nail varnish.</p></blockquote>
      <p>That goes after two feeds. To weigh the next one:</p>
      <Pre>{'flour = levain * 3\nwater = levain * 3'}</Pre>
      <p>More in <A href="#starter">the starter guide</A>.</p>
    </>
  );
}

const Label = ({ children }: Kids) => <p className="type-caption text-[var(--color-text-muted)]">{children}</p>;
const Card = ({ id, children }: Kids & { id: string }) => <div data-demo={id} className="min-w-0 rounded-[var(--radius-xl)] bg-[var(--color-surface-card)] p-md">{children}</div>;

/** levain components as they'd sit in a message; `side` keeps the two cards' ids apart. */
const Pieces = ({ side }: { side: string }) => (
  <div data-pieces={side} className="not-prose space-y-xs">
    <Button size="sm" variant="primary">Start the feed</Button>
    <StatusCard id={'prose-' + side} number="#12" title="Feed the levain before the evening bake" markers={[{ label: '2h' }]} onOpen={() => {}} />
    <CommandBlock commands={['pnpm feed --flour 60 --water 60', 'pnpm timer start']} />
  </div>
);

export function ProseDemo({ Section }: { Section: SectionComponent }) {
  return (
    <Section title="Prose: formatted text" note="Type styles for the plain HTML an app renders: md for reading, sm for a chat message. It parses nothing. A component in the text marked not-prose looks as it does on its own.">
      <div data-demo="prose" className="space-y-lg">
        <div className="grid grid-cols-1 gap-md lg:grid-cols-2">
          <div className="min-w-0 space-y-2xs"><Label>md, for reading</Label><Card id="prose-md"><Prose>{Sample()}</Prose></Card></div>
          <div className="min-w-0 space-y-2xs"><Label>sm, for a chat message</Label><Card id="prose-sm"><Prose size="sm">{Sample()}</Prose></Card></div>
        </div>

        <div className="space-y-2xs">
          <Label>sm in a chat</Label>
          <div data-demo="prose-chat" className="space-y-sm rounded-[var(--radius-xl)] bg-[var(--color-surface-section)] p-sm">
            <div className="ml-auto w-fit max-w-[85%] rounded-[var(--radius-xl)] bg-[var(--color-surface-elevated)] px-sm py-xs">
              <Prose size="sm"><p>There is grey water on my starter and it smells like nail varnish. Is it dead?</p></Prose>
            </div>
            <Prose size="sm" className="max-w-prose px-2xs">{Reply()}</Prose>
            <div data-demo="prose-bubble" className="w-fit max-w-[85%] rounded-[var(--radius-xl)] bg-[var(--color-surface-card)] px-sm py-xs">
              <Prose size="sm">{Reply()}</Prose>
            </div>
          </div>
        </div>

        {BENCH && (
          <div data-demo="prose-pair" className="grid grid-cols-1 gap-md lg:grid-cols-2">
            <div className="min-w-0 space-y-2xs"><Label>levain, sm</Label><Card id="prose-pair-levain"><Prose size="sm">{Reply()}</Prose></Card></div>
            <div className="min-w-0 space-y-2xs"><Label>the board's rules today, at the same text size (a copy)</Label><Card id="prose-pair-board"><BoardMarkdown className="type-body-sm">{Reply(BOARD_PARTS)}</BoardMarkdown></Card></div>
          </div>
        )}

        <div data-demo="prose-components" className="grid grid-cols-1 gap-md lg:grid-cols-2">
          <div className="min-w-0 space-y-2xs"><Label>Components in the text, marked not-prose</Label><Card id="prose-pieces-in"><Prose size="sm"><p>I can start it for you, or you can run it yourself:</p><Pieces side="in" /><p>Either way it takes a minute.</p></Prose></Card></div>
          <div className="min-w-0 space-y-2xs"><Label>The same components on their own</Label><Card id="prose-pieces-out"><Pieces side="out" /></Card></div>
        </div>
      </div>
    </Section>
  );
}
