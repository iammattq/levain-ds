import React, { StrictMode, useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { SidePanel, type SidePanelProps } from '../SidePanel';
import { Popover } from '../../components/Popover';

// a window whose width can change: matchMedia answers max-width queries from it and tells its listeners
let width = 1280;
const listeners = new Set<() => void>();
const ownMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      get matches() { const m = /max-width: ([\d.]+)rem/.exec(query); return !!m && width <= +m[1] * 16; },
      media: query, onchange: null, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
      addEventListener: (_: string, f: () => void) => listeners.add(f), removeEventListener: (_: string, f: () => void) => listeners.delete(f),
    }),
  });
});
afterAll(() => { if (ownMatchMedia) Object.defineProperty(window, 'matchMedia', ownMatchMedia); else delete (window as { matchMedia?: unknown }).matchMedia; });
const resize = (to: number) => act(() => { width = to; listeners.forEach(f => f()); });
beforeEach(() => { width = 1280; });

function Demo({ onClose, children, start = false, ...props }: Partial<SidePanelProps> & { start?: boolean }) {
  const [open, setOpen] = useState(start);
  const [draft, setDraft] = useState('');
  return (
    <div style={{ display: 'flex' }}>
      <button type="button" onClick={() => setOpen(o => !o)}>Side thread</button>
      <textarea aria-label="Chat" />
      <SidePanel open={open} title="Thread" onClose={() => { onClose?.(); setOpen(false); }}
        footer={<textarea aria-label="Draft" value={draft} onChange={e => setDraft(e.target.value)} />} {...props}>
        {children ?? <p>Words</p>}
      </SidePanel>
    </div>
  );
}
const opener = () => screen.getByRole('button', { name: 'Side thread' });
const aside = () => screen.getByRole('complementary');
const dialog = () => screen.getByRole('dialog');
const locked = () => document.body.style.overflow === 'hidden';
const gone = () => waitFor(() => expect(document.querySelector('[data-side-panel]')).toBeNull());

describe('SidePanel from lg: an aside', () => {
  it('is a labelled aside in the row, not modal, and opening it leaves focus and scrolling alone', async () => {
    const { container } = render(<Demo />);
    expect(document.querySelector('[data-side-panel]')).toBeNull();
    await userEvent.click(opener());
    expect(aside()).toHaveAccessibleName('Thread');
    expect(container).toContainElement(aside());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Thread' })).toBeInTheDocument();
    expect(opener()).toHaveFocus();
    expect(locked()).toBe(false);
  });

  it('is named by label over the title; className reaches it and replaces its width', () => {
    render(<Demo start title={<em>Thread</em>} label="A side thread" className="w-96" />);
    expect(aside()).toHaveAccessibleName('A side thread');
    expect(aside()).toHaveClass('w-96');
    expect(aside()).not.toHaveClass('w-80');
  });

  it('traps nothing: Tab leaves it', async () => {
    render(<><Demo start /><button type="button">After</button></>);
    screen.getByRole('textbox', { name: 'Draft' }).focus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('Escape closes it only from inside, and gives focus back to the opener', async () => {
    const onClose = jest.fn();
    render(<Demo onClose={onClose} />);
    await userEvent.click(opener());
    await userEvent.click(screen.getByRole('textbox', { name: 'Chat' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('textbox', { name: 'Draft' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(opener()).toHaveFocus();
    await gone();
  });

  it('leaves Escape to a popover inside it', async () => {
    const onClose = jest.fn();
    render(<Demo start onClose={onClose}><Popover label="More" portal={false} trigger={p => <button type="button" {...p}>More</button>}><button type="button">Rename</button></Popover></Demo>);
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Rename' })).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('✕ closes it, focus back to the opener; closed from outside, focus stays outside', async () => {
    render(<Demo />);
    await userEvent.click(opener());
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(opener()).toHaveFocus();
    await gone();
    screen.getByRole('textbox', { name: 'Chat' }).focus();
    act(() => { opener().click(); }); // opened with focus in the chat
    act(() => { opener().click(); });
    expect(screen.getByRole('textbox', { name: 'Chat' })).toHaveFocus();
  });

  it('unmounted while open, it still gives focus back', () => {
    function Host({ on }: { on: boolean }) { return <><button type="button">Opener</button>{on && <SidePanel open title="Thread" onClose={() => {}}><p>Words</p></SidePanel>}</>; }
    const { rerender } = render(<Host on={false} />);
    screen.getByRole('button', { name: 'Opener' }).focus();
    rerender(<Host on />);
    aside().focus();
    rerender(<Host on={false} />);
    expect(screen.getByRole('button', { name: 'Opener' })).toHaveFocus();
  });
});

describe('SidePanel below lg: a dialog', () => {
  beforeEach(() => { width = 768; });

  it('is a modal dialog portalled to the body, focus in and kept in, the page locked', async () => {
    const { container } = render(<Demo />);
    await userEvent.click(opener());
    expect(dialog()).toHaveAccessibleName('Thread');
    expect(dialog()).toHaveAttribute('aria-modal', 'true');
    expect(container).not.toContainElement(dialog());
    expect(dialog()).toHaveFocus();
    expect(locked()).toBe(true);
    // its contents keep clear of the phone's insets, which the aside has no use for
    expect(dialog().querySelector('[data-side-panel-head]')).toHaveClass('pt-safe-2xs', 'px-safe-sm');
    expect(dialog().querySelector('[data-side-panel-footer]')).toHaveClass('pb-safe-sm', 'px-safe-sm');
    for (let i = 0; i < 4; i++) { await userEvent.tab(); expect(dialog()).toContainElement(document.activeElement as HTMLElement); }
  });

  it.each([
    ['Escape', () => userEvent.keyboard('{Escape}')],
    ['✕', () => userEvent.click(screen.getByRole('button', { name: 'Close' }))],
    ['the scrim', () => userEvent.click(document.querySelector('[data-side-panel-scrim]')!)],
  ])('%s closes it: focus back to the opener, the page unlocked', async (_, close) => {
    const onClose = jest.fn();
    render(<Demo onClose={onClose} />);
    await userEvent.click(opener());
    await close();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(opener()).toHaveFocus();
    expect(locked()).toBe(false);
    await gone();
  });

  it('a press inside, or a drag that ends on the scrim, does not close it', async () => {
    const onClose = jest.fn();
    render(<Demo start onClose={onClose} />);
    await userEvent.click(screen.getByText('Words'));
    // a press in the panel released over the scrim is a click on the box around both
    await userEvent.click(document.querySelector('[data-side-panel-overlay]')!);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('is the same dialog across md: nothing remounts', async () => {
    render(<Demo start />);
    const before = dialog();
    await resize(390);
    expect(dialog()).toBe(before);
  });
});

// StrictMode too: its second effect run must not move focus
describe.each([['', React.Fragment], [' (StrictMode)', StrictMode]])('SidePanel crossing lg while open%s', (_, Wrap) => {
  it('aside to dialog, focus inside: focus lands in the dialog, the draft survives, closing goes to the opener', async () => {
    render(<Wrap><Demo /></Wrap>);
    await userEvent.click(opener());
    await userEvent.type(screen.getByRole('textbox', { name: 'Draft' }), 'half');
    await resize(1023);
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(dialog()).toContainElement(document.activeElement as HTMLElement);
    expect(locked()).toBe(true);
    expect(screen.getByRole('textbox', { name: 'Draft' })).toHaveValue('half');
    await userEvent.keyboard('{Escape}');
    expect(opener()).toHaveFocus();
  });

  it('dialog to aside: focus lands in the aside, the trap and the lock are gone, closing goes to the opener', async () => {
    width = 1023;
    render(<Wrap><Demo /><button type="button">After</button></Wrap>);
    await userEvent.click(opener());
    await userEvent.type(screen.getByRole('textbox', { name: 'Draft' }), 'half');
    await resize(1024);
    expect(screen.getByRole('textbox', { name: 'Draft' })).toHaveValue('half');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(aside()).toContainElement(document.activeElement as HTMLElement);
    expect(locked()).toBe(false);
    screen.getByRole('textbox', { name: 'Draft' }).focus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    aside().focus();
    await userEvent.keyboard('{Escape}');
    expect(opener()).toHaveFocus();
  });

  it('focus on the page: it moves into the dialog, and goes back where it was on close', async () => {
    render(<Wrap><Demo /></Wrap>);
    await userEvent.click(opener());
    await userEvent.click(screen.getByRole('textbox', { name: 'Chat' }));
    await resize(1023);
    expect(dialog()).toContainElement(document.activeElement as HTMLElement);
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('textbox', { name: 'Chat' })).toHaveFocus();
  });
});
