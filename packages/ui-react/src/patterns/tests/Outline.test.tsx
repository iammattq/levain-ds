import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { Outline } from '../Outline';

const items = (onCard = () => {}) => [
  { id: 'a', label: 'First' },
  { id: 'b', label: 'Second', content: <button type="button" onClick={onCard}>A card</button> },
];

describe('Outline', () => {
  it('is a nav named by label, a list of buttons', () => {
    render(<Outline label="Topics" items={items()} onSelect={() => {}} />);
    const nav = screen.getByRole('navigation', { name: 'Topics' });
    expect(within(nav).getAllByRole('listitem')).toHaveLength(2);
    expect(within(nav).getByRole('button', { name: 'First' })).toBeInTheDocument();
  });

  it('marks only the current item, with aria-current and a bar; none when it is told none', () => {
    const { rerender } = render(<Outline label="Topics" items={items()} current="b" onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'First' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('button', { name: 'Second' }).querySelector('[data-outline-mark]')).toHaveAttribute('aria-hidden');
    expect(document.querySelectorAll('[data-outline-mark]')).toHaveLength(1);
    rerender(<Outline label="Topics" items={items()} onSelect={() => {}} />);
    expect(document.querySelector('[aria-current], [data-outline-mark]')).toBeNull();
  });

  it('calls onSelect with the id, and marks nothing by itself', async () => {
    const onSelect = jest.fn();
    render(<Outline label="Topics" items={items()} current="a" onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Second' }));
    expect(onSelect.mock.calls).toEqual([['b']]);
    expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute('aria-current', 'true');
  });

  it('puts content in the item but outside its button: a press on it selects nothing', async () => {
    const onSelect = jest.fn(), onCard = jest.fn();
    render(<Outline label="Topics" items={items(onCard)} onSelect={onSelect} />);
    const card = screen.getByRole('button', { name: 'A card' });
    expect(card.parentElement!.closest('button')).toBeNull();
    expect(card.closest('li')).toBe(screen.getByRole('button', { name: 'Second' }).closest('li'));
    await userEvent.click(card);
    expect(onCard).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
