import React, { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { SelectionBar } from '../SelectionBar';
import { Modal } from '../../components/Modal';

const note = jest.fn(), thread = jest.fn(), onClose = jest.fn();
beforeEach(() => { jest.clearAllMocks(); document.getSelection()?.removeAllRanges(); });

function Demo({ start = false, modal = false }: { start?: boolean; modal?: boolean }) {
  const [open, setOpen] = useState(start);
  return (
    <>
      <p>Some words to select</p>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      <SelectionBar open={open} label="Selected text" onClose={() => { onClose(); setOpen(false); }}
        actions={[{ label: 'Note', onClick: note }, { label: 'Side thread', onClick: thread }]} />
      <div hidden={open}><textarea aria-label="Reply" /></div>
      <Modal isOpen={modal} onClose={() => {}} title="On top">{() => <p>Body</p>}</Modal>
    </>
  );
}
const select = () => {
  const range = document.createRange();
  range.selectNodeContents(screen.getByText('Some words to select'));
  document.getSelection()!.removeAllRanges();
  document.getSelection()!.addRange(range);
};

describe('SelectionBar', () => {
  it('is a toolbar named by label, there only while open', async () => {
    render(<Demo />);
    expect(screen.queryByRole('toolbar')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('toolbar', { name: 'Selected text' })).toBeInTheDocument();
  });

  it('takes no focus as it opens, nor from a press on it, and the press still acts', async () => {
    render(<Demo />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await userEvent.click(opener);
    expect(opener).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Note' }));
    expect(note).toHaveBeenCalledTimes(1);
    expect(opener).toHaveFocus();
    expect(screen.getByRole('toolbar')).toBeInTheDocument();
  });

  it('a press on it keeps the selected text: mousedown is prevented on its buttons and its own edge', async () => {
    render(<Demo start />);
    select();
    expect(fireEvent.mouseDown(screen.getByRole('toolbar'))).toBe(false);
    expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Side thread' }))).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Side thread' }));
    expect(thread).toHaveBeenCalledTimes(1);
    expect(String(document.getSelection())).toBe('Some words to select');
  });

  it('a press outside does not close it; ✕ and Escape do', async () => {
    const { unmount } = render(<Demo start />);
    await userEvent.click(screen.getByText('Some words to select'));
    fireEvent.pointerDown(document.body);
    fireEvent.touchStart(document.body);
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('toolbar')).toBeNull();
    unmount();
    render(<Demo start />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('leaves Escape to a dialog on top of it', async () => {
    render(<Demo start modal />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('is one Tab stop, moved through with the arrows, Home and End', async () => {
    render(<Demo start />);
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Note' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Side thread' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Note' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{Home}');
    expect(screen.getByRole('button', { name: 'Note' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  it('the hidden reply box keeps its draft', async () => {
    render(<Demo />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Reply' }), 'half a reply');
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('textbox', { name: 'Reply' })).toHaveValue('half a reply');
  });

  it('leaves Escape to a search field with something in it, and takes it once that is empty', async () => {
    render(<><input type="search" aria-label="Search" defaultValue="ideas" /><Demo start /></>);
    const search = screen.getByRole('searchbox') as HTMLInputElement;
    search.focus();
    expect(fireEvent.keyDown(search, { key: 'Escape' })).toBe(true); // not prevented: the browser clears the field
    expect(onClose).not.toHaveBeenCalled();
    search.value = '';
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('hears Escape after every listener on the document, even one added since it opened', () => {
    render(<Demo start />);
    const later = (e: KeyboardEvent) => e.preventDefault();
    document.addEventListener('keydown', later);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    document.removeEventListener('keydown', later);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('leaves the browser its own arrows: Alt+Left goes back', async () => {
    render(<Demo start />);
    act(() => screen.getByRole('button', { name: 'Side thread' }).focus());
    expect(fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft', altKey: true })).toBe(true);
    expect(screen.getByRole('button', { name: 'Side thread' })).toHaveFocus();
  });
});
