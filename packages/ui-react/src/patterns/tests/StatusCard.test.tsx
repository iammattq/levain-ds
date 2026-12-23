import React, { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { FOCUS_RING, StatusCard, StatusCardDialog } from '../StatusCard';
import { SortableGroup, SortableList } from '../../components/SortableList';

// framer keeps layoutId to itself: written to the DOM here, so a test can say which elements share the card's
jest.mock('framer-motion', () => {
  const actual = jest.requireActual('framer-motion'), R = jest.requireActual('react');
  const Div = R.forwardRef((p: { layoutId?: string }, ref: unknown) => R.createElement(actual.motion.div, { 'data-layout-id': p.layoutId, ...p, ref }));
  return { ...actual, motion: new Proxy(actual.motion, { get: (m, k) => (k === 'div' ? Div : m[k]) }) };
});

function Card() {
  const [open, setOpen] = useState(false);
  const markers = [{ label: 'eng1' }, { label: '2h', title: 'waiting 2 hours' }, { label: 'blocked', tone: 'error' as const }];
  return (
    <>
      <StatusCard id="T4" number="T4" kind={{ label: 'Decide', tone: 'accent' }} title="Strip or arc" markers={markers} open={open} onOpen={() => setOpen(true)} />
      <StatusCardDialog id="T4" number="T4" title="Strip or arc" markers={markers} open={open} onClose={() => setOpen(false)}>
        <p>The full question</p>
      </StatusCardDialog>
    </>
  );
}

describe('StatusCard', () => {
  it('shows its number, kind, title and every marker, with spelled-out titles for assistive technology', () => {
    render(<Card />);
    for (const t of ['T4', 'Decide', 'Strip or arc', 'eng1', '2h', 'blocked', 'waiting 2 hours']) expect(screen.getAllByText(t)[0]).toBeInTheDocument();
  });

  it('the caution tone is amber: its text on --color-caution-fg, its bar on --color-caution (T27)', () => {
    const { container } = render(
      <StatusCard id="T5" title="Held" accent="caution" kind={{ label: 'Waiting', tone: 'caution' }} markers={[{ label: 'stale', tone: 'caution' }]} />
    );
    expect(screen.getByText('Waiting').className).toContain('text-[var(--color-caution-fg)]');
    expect(screen.getByText('stale').closest('li')!.className).toContain('text-[var(--color-caution-fg)]');
    expect(container.querySelector('span.w-\\[3px\\]')!.className).toContain('bg-[var(--color-caution)]');
  });

  it('opens into its dialog and closes back with Escape; the card itself is in the dialog while open', () => {
    render(<Card />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('The full question')).toBeInTheDocument();
    // the dialog's ✕ is the one button, and the dialog alone has the card's layoutId: with two, framer would hide the copy
    expect(screen.getAllByRole('button')).toEqual([screen.getByRole('button', { name: 'Close' })]);
    expect([...document.querySelectorAll('[data-layout-id="status-card-T4"]')]).toEqual([screen.getByRole('dialog')]);
    fireEvent.keyDown(document, { key: 'Escape' });
  });

  it('while open, an inert copy of the face marks the card\'s place: out of reach, and nothing framer or focus would take for the card', () => {
    const face = (open: boolean) => (
      <StatusCard id="T4" number="T4" kind={{ label: 'Decide' }} title="Strip or arc" caption="From Tuesday" markers={[{ label: 'eng1' }]} accent="error" className="mine"
        open={open} onOpen={() => {}} actions={<button type="button">Strip</button>}><p>More</p></StatusCard>
    );
    const { container, rerender } = render(face(false));
    const words = container.textContent;
    expect(container.querySelectorAll('[data-layout-id="status-card-T4"]')).toHaveLength(1);
    expect(container.querySelector('[data-status-card-slot]')).toBeNull();
    rerender(face(true));
    const slot = container.firstElementChild!;
    expect(container.children).toHaveLength(1);
    expect(slot).toHaveAttribute('data-status-card-slot');
    expect(slot).toHaveAttribute('inert');
    expect(slot).toHaveAttribute('aria-hidden', 'true');
    expect(slot).toHaveClass('mine');
    expect(slot.textContent).toBe(words);
    expect(slot.querySelector('span.w-\\[3px\\]')).not.toBeNull();
    expect(container.querySelector('[data-opens], [role="button"], [tabindex], [data-status-card-actions], [data-layout-id]')).toBeNull();
    // closed again: the card itself, not inert
    rerender(face(false));
    expect(container.querySelector('[inert]')).toBeNull();
    expect(container.querySelector('[data-opens]')).not.toBeNull();
  });

  it('the card\'s place keeps at least the height the card had as it opened: the copy mounts its children afresh', () => {
    const card = (open: boolean) => <StatusCard id="T4" title="Strip or arc" open={open}><details><summary>More</summary>text</details></StatusCard>;
    const { container, rerender } = render(card(false));
    const height = (px: string) => { (container.firstElementChild as HTMLElement).style.height = px; }; // jsdom lays nothing out
    height('81px');
    rerender(card(false));
    height('240.5px'); // expanded since, with no render of the card's own
    rerender(card(true));
    expect(container.firstElementChild).toHaveStyle({ minHeight: '240.5px' });
    rerender(card(false));
    height('81px');
    rerender(card(true));
    expect(container.firstElementChild).toHaveStyle({ minHeight: '81px' });
  });

  it('a caption is on the card and not in its dialog, even when the dialog is handed all of the card\'s props', () => {
    const shared = { id: 'T4', title: 'Strip or arc', caption: 'From Tuesday' };
    render(<><StatusCard {...shared} open /><StatusCardDialog {...shared} open onClose={() => {}}>text</StatusCardDialog></>);
    expect(screen.getAllByText('From Tuesday')).toHaveLength(1);
    expect(screen.getByRole('dialog')).not.toHaveTextContent('From Tuesday');
  });

  it('a caption is one muted line between the title and the markers; an empty one leaves nothing', () => {
    const card = (caption?: React.ReactNode) => <StatusCard id="T4" title="Strip or arc" caption={caption} markers={[{ label: 'eng1' }]} />;
    const { container, rerender } = render(card('From Tuesday'));
    const line = screen.getByText('From Tuesday');
    for (const c of ['type-caption', 'truncate', 'text-[var(--color-text-muted)]']) expect(line).toHaveClass(c);
    expect(line.previousElementSibling).toHaveTextContent('Strip or arc');
    expect(line.nextElementSibling!.tagName).toBe('UL');
    rerender(card());
    const without = container.innerHTML;
    for (const empty of [null, false, '']) { rerender(card(empty)); expect(container.innerHTML).toBe(without); }
    rerender(card(0));
    expect(screen.getByText('0')).toHaveClass('truncate');
  });

  it('a kind is in spaced capitals unless caps is false, on the card and in its dialog', () => {
    const both = (caps?: boolean) => (
      <>
        <StatusCard id="T4" kind={{ label: 'Decide', tone: 'accent', caps }} title="Strip or arc" />
        <StatusCardDialog id="T5" kind={{ label: 'Decide', tone: 'accent', caps }} title="Notes" open onClose={() => {}}>text</StatusCardDialog>
      </>
    );
    const { rerender } = render(both());
    const classes = () => screen.getAllByText('Decide').map(el => el.className);
    const asItComes = 'font-semibold uppercase tracking-wide text-[var(--color-accent)]';
    expect(classes()).toEqual([asItComes, asItComes]);
    rerender(both(true));
    expect(classes()).toEqual([asItComes, asItComes]);
    rerender(both(false));
    expect(classes()).toEqual(['font-semibold text-[var(--color-accent)]', 'font-semibold text-[var(--color-accent)]']);
  });

  it('the dialog is centred by its own auto margins, so one taller than the window keeps its top in reach', () => {
    render(<StatusCardDialog id="T5" title="Notes" open onClose={() => {}}>text</StatusCardDialog>);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('md:my-auto');
    expect(dialog.parentElement).toHaveClass('overflow-y-auto', 'overscroll-contain', 'items-start');
    expect(dialog.parentElement!.className).not.toContain('items-center');
  });

  it('the dialog has a line round it in light mode and the shadow alone in dark', () => {
    render(<StatusCardDialog id="T5" title="Notes" open onClose={() => {}}>text</StatusCardDialog>);
    expect(screen.getByRole('dialog')).toHaveClass('shadow-[inset_0_0_0_1px_var(--color-border-default),var(--elevation-3)]', 'dark:shadow-[var(--elevation-3)]');
  });

  it('the dialog floats on the elevated surface, a step above the cards it grows out of', () => {
    render(<Card />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('dialog').className).toContain('bg-[var(--color-surface-elevated)]');
  });

  it('keeps focus where it was put while open, even when re-rendered with a new onClose; Escape calls the latest onClose; closing returns focus', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const dialog = (open: boolean, onClose: () => void) => (
      <StatusCardDialog id="T5" number="T5" title="Notes" open={open} onClose={onClose}>
        <textarea aria-label="answer" />
      </StatusCardDialog>
    );
    const first = jest.fn();
    const { rerender } = render(dialog(true, first));
    const box = screen.getByLabelText('answer');
    box.focus();
    expect(box).toHaveFocus();
    // a live update hands the dialog a fresh inline onClose
    const latest = jest.fn();
    rerender(dialog(true, latest));
    expect(box).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(latest).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    rerender(dialog(false, latest));
    expect(opener).toHaveFocus();
    opener.remove();
  });

  describe('actions', () => {
    const answers = (onPick: (w: string) => void) => (
      <>
        <button type="button" onClick={() => onPick('Strip')}>Strip</button>
        <button type="button" onClick={() => onPick('Arc')}>Arc</button>
      </>
    );

    it('a click, Enter, Space or pointerdown on an answer never opens the card; the answer still hears its press', () => {
      const onOpen = jest.fn(), onPick = jest.fn(), wrapper = jest.fn();
      render(
        <div onClick={wrapper} onKeyDown={wrapper} onPointerDown={wrapper}>
          <StatusCard id="T4" title="Strip or arc" onOpen={onOpen} actions={answers(onPick)} />
        </div>,
      );
      const strip = screen.getByRole('button', { name: 'Strip' });
      fireEvent.pointerDown(strip);
      fireEvent.click(strip);
      fireEvent.keyDown(strip, { key: 'Enter' });
      fireEvent.keyDown(strip, { key: ' ' });
      // and the row's own gaps
      fireEvent.click(strip.parentElement!);
      expect(onOpen).not.toHaveBeenCalled();
      expect(wrapper).not.toHaveBeenCalled();
      expect(onPick).toHaveBeenCalledWith('Strip');
      // the face still opens it
      fireEvent.click(screen.getByText('Strip or arc'));
      expect(onOpen).toHaveBeenCalledTimes(1);
    });

    it('only Enter and Space stop at the row: Escape and other keys still reach window-level shortcuts', () => {
      const keys: string[] = [];
      const onKey = (e: KeyboardEvent) => keys.push(e.key);
      window.addEventListener('keydown', onKey);
      render(<StatusCard id="T4" title="Strip or arc" onOpen={() => {}} actions={answers(() => {})} />);
      const strip = screen.getByRole('button', { name: 'Strip' });
      for (const key of ['Escape', 'ArrowDown', 'k', 'Enter', ' ']) fireEvent.keyDown(strip, { key });
      window.removeEventListener('keydown', onKey);
      expect(keys).toEqual(['Escape', 'ArrowDown', 'k']);
    });

    it('sits outside the open target, under the markers and children', () => {
      render(<StatusCard id="T4" title="Strip or arc" markers={[{ label: 'eng1' }]} onOpen={() => {}} actions={answers(() => {})}><p>More</p></StatusCard>);
      const target = screen.getByText('Strip or arc').closest('[role="button"]')!;
      const row = screen.getByRole('button', { name: 'Strip' }).closest('[data-status-card-actions]')!;
      expect(target.contains(row)).toBe(false);
      expect(target.contains(screen.getByText('More'))).toBe(true);
      expect(target.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('Tab reaches the card\'s own target first (T29), then the answers', async () => {
      const user = userEvent.setup();
      render(<StatusCard id="T4" title="Strip or arc" onOpen={() => {}} actions={answers(() => {})} />);
      await user.tab();
      expect(screen.getByText('Strip or arc').closest('[role="button"]')).toHaveFocus();
      await user.tab();
      expect(screen.getByRole('button', { name: 'Strip' })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole('button', { name: 'Arc' })).toHaveFocus();
    });

    it('fillActions shares the row between the answers below md only; without it the row is as it was', () => {
      const row = () => document.querySelector('[data-status-card-actions]')!;
      const card = (fill?: boolean) => <StatusCard id="T4" title="Strip or arc" fillActions={fill} actions={answers(() => {})} />;
      const { rerender } = render(card());
      const plain = 'flex flex-wrap items-center gap-2xs px-xs pb-2xs';
      expect(row().className).toBe(plain);
      rerender(card(true));
      const added = row().className.slice(plain.length).trim().split(' ');
      expect(row().className.startsWith(plain)).toBe(true);
      // each child takes an even share but never less than its label, and the button fills the span it sits in
      expect(added).toEqual(['max-md:[&>*]:flex-1', 'max-md:[&>*]:min-w-fit', 'max-md:[&>span>*]:grow']);
    });

    it('the answers are out of reach while open (only the inert copy of the row is there)', () => {
      const { rerender } = render(<StatusCard id="T4" title="Strip or arc" onOpen={() => {}} actions={answers(() => {})} />);
      rerender(<StatusCard id="T4" title="Strip or arc" open onOpen={() => {}} actions={answers(() => {})} />);
      expect(screen.queryByRole('button', { name: 'Strip' })).toBeNull();
    });

    it('without actions the card renders exactly as before: no row', () => {
      const { container } = render(<StatusCard id="T4" title="Strip or arc" onOpen={() => {}}><p>More</p></StatusCard>);
      expect(container.querySelector('[data-status-card-actions]')).toBeNull();
      const card = container.firstElementChild!;
      expect(card.children).toHaveLength(1);
      expect(card.firstElementChild!.getAttribute('role')).toBe('button');
    });

    describe('in a SortableGroup', () => {
      let dragging: boolean[] = [];
      const onMove = jest.fn();
      beforeEach(() => { dragging = []; onMove.mockClear(); });
      const board = () => render(
        <SortableGroup onMove={onMove} onDragChange={d => dragging.push(d)}>
          <SortableList id="decide" label="Decide" items={['T4']} getKey={t => t}
            renderItem={t => <StatusCard id={t} title="Strip or arc" onOpen={() => {}} actions={answers(() => {})} />} />
        </SortableGroup>,
      );
      const item = () => screen.getByText('Strip or arc').closest('[role="listitem"]') as HTMLElement;

      // jsdom has no PointerEvent and drops a pointer's fields, so the gesture is built by hand
      const ptr = (type: string, pointerId: number, x: number) => {
        const e = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: x });
        return Object.assign(e, { pointerId, pointerType: 'mouse' });
      };
      const gesture = (from: Element, id: number) => {
        act(() => { from.dispatchEvent(ptr('pointerdown', id, 10)); });
        act(() => { window.dispatchEvent(ptr('pointermove', id, 60)); });
      };

      it('a mouse press and move from an answer starts no drag; from the face it does', () => {
        board();
        gesture(screen.getByRole('button', { name: 'Strip' }), 1);
        act(() => { window.dispatchEvent(ptr('pointerup', 1, 60)); });
        expect(dragging).not.toContain(true);
        // control: the same gesture from the face lifts it
        gesture(screen.getByText('Strip or arc'), 2);
        expect(dragging).toContain(true);
        act(() => { window.dispatchEvent(ptr('pointercancel', 2, 60)); });
      });

      it('Space on an answer presses it and picks nothing up; Space on the item still does', () => {
        board();
        fireEvent.keyDown(screen.getByRole('button', { name: 'Strip' }), { key: ' ' });
        expect(screen.queryByText(/Picked up/)).toBeNull();
        fireEvent.keyDown(item(), { key: ' ' });
        expect(screen.getByText(/Picked up/)).toBeInTheDocument();
      });

      it('Enter or Space on the card\'s target opens it and picks nothing up (T29)', () => {
        const onOpen = jest.fn();
        render(
          <SortableGroup onMove={onMove}>
            <SortableList id="decide" label="Decide" items={['T4']} getKey={t => t}
              renderItem={t => <StatusCard id={t} title="Strip or arc" onOpen={onOpen} />} />
          </SortableGroup>,
        );
        const target = screen.getByText('Strip or arc').closest('[data-opens]')!;
        fireEvent.keyDown(target, { key: ' ' });
        fireEvent.keyDown(target, { key: 'Enter' });
        expect(onOpen).toHaveBeenCalledTimes(2);
        expect(screen.queryByText(/Picked up/)).toBeNull();
      });

      it('a touch in the row (between the answers) starts no hold', () => {
        jest.useFakeTimers();
        board();
        const row = screen.getByRole('button', { name: 'Strip' }).parentElement!;
        const pt = [{ identifier: 1, clientX: 10, clientY: 10 }];
        act(() => { fireEvent.touchStart(row, { touches: pt, changedTouches: pt }); });
        act(() => { jest.advanceTimersByTime(600); });
        expect(dragging).not.toContain(true);
        jest.useRealTimers();
      });
    });
  });
});

// T29: a card opens from the keyboard, with a visible focus ring
describe('StatusCard from the keyboard', () => {
  it('its open target is a Tab stop; Enter and Space open it; focus comes back to it on close', async () => {
    const user = userEvent.setup();
    render(<Card />);
    await user.tab();
    const target = screen.getByRole('button', { name: /Strip or arc/ });
    expect(target).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog')).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('button', { name: /Strip or arc/ })).toHaveFocus());
    await user.keyboard(' ');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('draws the focus ring round the card while its target has keyboard focus', () => {
    render(<StatusCard id="T4" title="Strip or arc" onOpen={() => {}} />);
    const card = screen.getByRole('button').parentElement!;
    expect(card.className).toContain(FOCUS_RING);
    expect(FOCUS_RING).toContain('ring-[var(--color-border-focus)]');
  });

  it('without onOpen it is no button and takes no Tab stop', async () => {
    const user = userEvent.setup();
    render(<StatusCard id="T4" title="Strip or arc" />);
    expect(screen.queryByRole('button')).toBeNull();
    await user.tab();
    expect(document.body).toHaveFocus();
  });
});
