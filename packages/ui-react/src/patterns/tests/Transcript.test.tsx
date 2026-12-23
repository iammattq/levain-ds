import { act, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Transcript, TranscriptItem, TranscriptMessage } from '../Transcript';
import { StatusCard } from '../StatusCard';
import { RelativeTime } from '../../components/RelativeTime';

/**
 * What a screen reader would say as the log changes, by the ARIA rules NVDA follows (nvdaHelper's ia2LiveRegions.cpp and
 * textFromIAccessible.cpp): the nearest aria-live or live role decides whether a change is said, aria-relevant which
 * changes are, and a part marked aria-live="off" is left out of an addition round it.
 */
function listen(log: HTMLElement) {
  const said: string[] = [];
  const text = (n: Node): string => {
    if (!(n instanceof Element)) return n.textContent ?? '';
    return n.getAttribute('aria-live') === 'off' ? '' : [...n.childNodes].map(text).join(' ');
  };
  const region = (n: Element) => n.closest('[aria-live], [role="log"]');
  const live = (n: Element) => { const r = region(n); return !!r && r.getAttribute('aria-live') !== 'off'; };
  const watch = new MutationObserver(records => {
    for (const r of records) {
      const at = r.target instanceof Element ? r.target : r.target.parentElement!;
      if (!live(at)) continue;
      const relevant = (region(at)!.getAttribute('aria-relevant') ?? 'additions text').split(' ');
      if (r.type === 'characterData' && relevant.includes('text')) said.push(at.textContent!);
      for (const n of r.addedNodes) if (relevant.includes(n instanceof Element ? 'additions' : 'text')) said.push(text(n));
    }
  });
  watch.observe(log, { subtree: true, childList: true, characterData: true });
  return () => said.splice(0).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}
/** Lets the observer's callback run, then ms of the clock. */
const pass = async (ms = 0) => { await act(async () => {}); act(() => { jest.advanceTimersByTime(ms); }); };

const chat = (more?: ReactNode) => (
  <Transcript label="Chat about the levain">
    <TranscriptMessage id="m1" speaker="You" own time="9:40"><p>Is it dead?</p></TranscriptMessage>
    <TranscriptMessage id="m2" speaker="Baker" time="9:41"><h3>No</h3><p>It is hungry.</p></TranscriptMessage>
    {more}
  </Transcript>
);

describe('Transcript', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is a named log with its messages in order, each named by its speaker', () => {
    render(chat());
    const log = screen.getByRole('log', { name: 'Chat about the levain' });
    expect(within(log).getAllByRole('article').map(m => m.id)).toEqual(['m1', 'm2']);
    expect(screen.getByRole('article', { name: 'You' })).toHaveTextContent('You · 9:40Is it dead?');
    expect(screen.getByRole('article', { name: 'Baker' })).toContainElement(screen.getByRole('heading', { name: 'No' }));
  });

  it('puts the id on the page, on an element a jump can focus', () => {
    render(chat());
    const message = document.getElementById('m2')!;
    message.focus();
    expect(message).toHaveFocus();
    expect(message).toHaveAttribute('tabindex', '-1');
  });

  it('takes other things between the messages', () => {
    render(chat(<><button>Show 12 older messages</button><TranscriptMessage id="m3" speaker="You" own><p>Thanks.</p></TranscriptMessage></>));
    const log = screen.getByRole('log');
    expect([...log.children].map(e => e.id || e.tagName)).toEqual(['m1', 'm2', 'BUTTON', 'm3']);
  });

  it('own puts the speaker in the full text colour; the others are muted', () => {
    render(chat());
    expect(screen.getByText('You')).toHaveClass('text-[var(--color-text-default)]');
    expect(screen.getByText('Baker')).toHaveClass('text-[var(--color-text-muted)]');
    expect(document.getElementById('m1')).toHaveAttribute('data-own', 'true');
    expect(document.getElementById('m2')).not.toHaveAttribute('data-own');
  });

  it('takes nodes for speaker and time, and shows no dot without a time', () => {
    render(
      <Transcript label="Chat">
        <TranscriptMessage id="a" speaker={<em>Baker</em>} time={<><RelativeTime at={Date.now() - 120_000} /> ago</>}>a</TranscriptMessage>
        <TranscriptMessage id="b" speaker="You">b</TranscriptMessage>
      </Transcript>,
    );
    expect(screen.getByRole('article', { name: 'Baker' })).toHaveTextContent('Baker · 2m agoa');
    expect(document.getElementById('b')).toHaveTextContent(/^Youb$/);
  });

  it('sets the body in Prose sm, and leaves a not-prose part of it as given', () => {
    const { container } = render(
      <Transcript label="Chat">
        <TranscriptMessage id="a" speaker="Baker">
          <p>Two feeds are due:</p>
          <div className="not-prose"><StatusCard id="feed" number="#12" title="Feed the levain" /></div>
        </TranscriptMessage>
      </Transcript>,
    );
    const body = container.querySelector('.type-prose')!;
    expect(body).toHaveClass('type-prose-sm');
    const inside = body.querySelector('.not-prose')!;
    const alone = render(<div className="not-prose"><StatusCard id="feed" number="#12" title="Feed the levain" /></div>);
    expect(inside.outerHTML).toBe((alone.container.firstElementChild as HTMLElement).outerHTML);
  });

  describe('what a screen reader says', () => {
    const reply = (...paragraphs: string[]) => chat(
      <TranscriptMessage id="m3" speaker="Baker" time="now">{paragraphs.map((p, i) => <p key={i}>{p}</p>)}</TranscriptMessage>,
    );

    it('nothing for the messages already there', async () => {
      render(chat());
      const heard = listen(screen.getByRole('log'));
      await pass(5000);
      expect(heard()).toEqual([]);
    });

    it('a new message, whole, once', async () => {
      const { rerender } = render(chat());
      const heard = listen(screen.getByRole('log'));
      rerender(reply('Feed it.', 'Then wait.'));
      await pass();
      expect(heard()).toEqual(['Baker · now Feed it. Then wait.']);
      await pass(5000);
      expect(heard()).toEqual([]);
    });

    it('a streaming reply once, not again as its words and paragraphs grow', async () => {
      const { rerender } = render(chat());
      const heard = listen(screen.getByRole('log'));
      rerender(reply('Feed'));
      await pass(100);
      expect(heard()).toEqual(['Baker · now Feed']);
      for (const words of ['Feed it', 'Feed it twice', 'Feed it twice a day.']) { rerender(reply(words)); await pass(100); }
      expect(heard()).toEqual([]);
      await pass(1000);
      rerender(reply('Feed it twice a day.', 'Then'));
      await pass(100);
      rerender(reply('Feed it twice a day.', 'Then wait.', 'It will double.'));
      await pass(5000);
      expect(heard()).toEqual([]);
      expect(document.getElementById('m3')).toHaveTextContent('It will double.');
    });

    it('the next message, after a reply has gone quiet', async () => {
      // the same fragment both times, so the reply stays the element it was
      const after = (next: boolean) => chat(<>
        <TranscriptMessage id="m3" speaker="Baker" time="now"><p>Feed it.</p></TranscriptMessage>
        {next && <TranscriptMessage id="m4" speaker="You" own><p>Done.</p></TranscriptMessage>}
      </>);
      const { rerender } = render(after(false));
      const heard = listen(screen.getByRole('log'));
      await pass(1000);
      rerender(after(true));
      await pass();
      expect(heard()).toEqual(['You Done.']);
    });
  });

  it('says what sits between messages once, in a TranscriptItem, and not the mark it gains later', async () => {
    const options = (chosen: boolean) => <><button>It doubled{chosen && <span>, chosen</span>}</button><button>Not yet</button></>;
    const heardIn = async (item: (chosen: boolean) => ReactNode) => {
      const { rerender, unmount } = render(chat());
      const heard = listen(screen.getByRole('log'));
      rerender(chat(item(false)));
      await pass(1000);
      const placed = heard();
      rerender(chat(item(true)));
      await pass(5000);
      const later = heard();
      unmount();
      return { placed, later };
    };
    expect(await heardIn(chosen => <TranscriptItem>{options(chosen)}</TranscriptItem>)).toEqual({ placed: ['It doubled Not yet'], later: [] });
    // on its own it stays live
    expect(await heardIn(chosen => <div>{options(chosen)}</div>)).toEqual({ placed: ['It doubled Not yet'], later: [', chosen'] });
  });

  it('stops its timers when messages and items leave', () => {
    const { unmount } = render(chat(<TranscriptItem>A card</TranscriptItem>));
    expect(jest.getTimerCount()).toBe(3);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});
