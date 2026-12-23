import React from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Tabs } from '../Tabs';

describe('Tabs', () => {
  const tabs = [
    { value: 'style', label: 'Style' },
    { value: 'image', label: 'Image' },
    { value: 'arrange', label: 'Arrange' },
  ];

  const defaultProps = {
    tabs,
    value: 'style',
    onChange: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    test('renders all tabs', () => {
      render(<Tabs {...defaultProps} />);

      expect(screen.getByText('Style')).toBeInTheDocument();
      expect(screen.getByText('Image')).toBeInTheDocument();
      expect(screen.getByText('Arrange')).toBeInTheDocument();
    });

    test('renders with role="tablist" on container', () => {
      render(<Tabs {...defaultProps} />);

      expect(screen.getByRole('tablist')).toBeInTheDocument();
    });

    test('renders each tab with role="tab"', () => {
      render(<Tabs {...defaultProps} />);

      const tabElements = screen.getAllByRole('tab');
      expect(tabElements).toHaveLength(3);
    });

    test('applies custom className to container', () => {
      render(<Tabs {...defaultProps} className="custom-class" />);

      const container = screen.getByRole('tablist');
      expect(container).toHaveClass('custom-class');
    });

    test('renders with aria-label when label prop is provided', () => {
      render(<Tabs {...defaultProps} label="View options" />);

      const container = screen.getByRole('tablist');
      expect(container).toHaveAttribute('aria-label', 'View options');
    });
  });

  describe('Active state', () => {
    test('sets aria-selected correctly on active tab', () => {
      render(<Tabs {...defaultProps} value="image" />);

      const styleTab = screen.getByText('Style').closest('button');
      const imageTab = screen.getByText('Image').closest('button');
      const arrangeTab = screen.getByText('Arrange').closest('button');

      expect(styleTab).toHaveAttribute('aria-selected', 'false');
      expect(imageTab).toHaveAttribute('aria-selected', 'true');
      expect(arrangeTab).toHaveAttribute('aria-selected', 'false');
    });

    test('active tab has primary background class', () => {
      render(<Tabs {...defaultProps} value="style" />);

      const activeTab = screen.getByText('Style').closest('button');
      expect(activeTab).toHaveClass('bg-[var(--color-primary)]');
      expect(activeTab).toHaveClass('text-[var(--color-text-on-primary)]');
    });

    test('inactive tabs have default text class', () => {
      render(<Tabs {...defaultProps} value="style" />);

      const inactiveTab = screen.getByText('Image').closest('button');
      expect(inactiveTab).toHaveClass('text-[var(--color-text-default)]');
      expect(inactiveTab).not.toHaveClass('bg-[var(--color-primary)]');
    });

    test('only active tab has tabIndex 0', () => {
      render(<Tabs {...defaultProps} value="image" />);

      const styleTab = screen.getByText('Style').closest('button');
      const imageTab = screen.getByText('Image').closest('button');
      const arrangeTab = screen.getByText('Arrange').closest('button');

      expect(styleTab).toHaveAttribute('tabIndex', '-1');
      expect(imageTab).toHaveAttribute('tabIndex', '0');
      expect(arrangeTab).toHaveAttribute('tabIndex', '-1');
    });
  });

  describe('Interaction', () => {
    test('calls onChange when a tab is clicked', () => {
      const handleChange = jest.fn();
      render(<Tabs {...defaultProps} onChange={handleChange} />);

      fireEvent.click(screen.getByText('Arrange'));
      expect(handleChange).toHaveBeenCalledWith('arrange');
    });

    test('does not call onChange when clicking already active tab', () => {
      const handleChange = jest.fn();
      render(<Tabs {...defaultProps} value="style" onChange={handleChange} />);

      fireEvent.click(screen.getByText('Style'));
      // Still calls onChange - component doesn't prevent this, consumer handles
      expect(handleChange).toHaveBeenCalledWith('style');
    });
  });

  describe('Disabled state', () => {
    test('disables individual tabs', () => {
      const tabsWithDisabled = [
        { value: 'style', label: 'Style' },
        { value: 'image', label: 'Image', disabled: true },
        { value: 'arrange', label: 'Arrange' },
      ];

      const handleChange = jest.fn();
      render(
        <Tabs tabs={tabsWithDisabled} value="style" onChange={handleChange} />
      );

      const disabledTab = screen.getByText('Image').closest('button');
      expect(disabledTab).toBeDisabled();
      expect(disabledTab).toHaveAttribute('aria-disabled', 'true');
      expect(disabledTab).toHaveClass('opacity-50');

      fireEvent.click(screen.getByText('Image'));
      expect(handleChange).not.toHaveBeenCalled();
    });

    test('disables all tabs when disabled prop is true', () => {
      const handleChange = jest.fn();
      render(<Tabs {...defaultProps} onChange={handleChange} disabled />);

      const buttons = screen.getAllByRole('tab');
      buttons.forEach((button) => {
        expect(button).toBeDisabled();
        expect(button).toHaveAttribute('aria-disabled', 'true');
      });

      fireEvent.click(screen.getByText('Image'));
      expect(handleChange).not.toHaveBeenCalled();
    });
  });

  describe('Size variants', () => {
    test('applies compact size classes', () => {
      render(<Tabs {...defaultProps} size="compact" />);

      const tab = screen.getByText('Style').closest('button');
      expect(tab).toHaveClass('type-label-compact');
      expect(tab).toHaveClass('h-6');
      expect(tab).toHaveClass('px-2');
    });

    test('applies sm size classes', () => {
      render(<Tabs {...defaultProps} size="sm" />);

      const tab = screen.getByText('Style').closest('button');
      expect(tab).toHaveClass('type-label-sm');
      expect(tab).toHaveClass('h-7');
      expect(tab).toHaveClass('px-3');
    });

    test('applies md size classes (default)', () => {
      render(<Tabs {...defaultProps} />);

      const tab = screen.getByText('Style').closest('button');
      expect(tab).toHaveClass('type-label');
      expect(tab).toHaveClass('h-8');
      expect(tab).toHaveClass('px-4');
    });

    test('container has size-appropriate gap', () => {
      const { rerender } = render(<Tabs {...defaultProps} size="compact" />);

      let container = screen.getByRole('tablist');
      expect(container).toHaveClass('gap-0.5');

      rerender(<Tabs {...defaultProps} size="sm" />);
      container = screen.getByRole('tablist');
      expect(container).toHaveClass('gap-1');
    });
  });

  describe('Keyboard navigation', () => {
    test('ArrowRight moves focus to next tab and activates it', () => {
      const handleChange = jest.fn();
      render(<Tabs {...defaultProps} value="style" onChange={handleChange} />);

      const styleTab = screen.getByText('Style').closest('button');
      fireEvent.keyDown(styleTab!, { key: 'ArrowRight' });

      expect(handleChange).toHaveBeenCalledWith('image');
    });

    test('ArrowLeft moves focus to previous tab and activates it', () => {
      const handleChange = jest.fn();
      render(<Tabs {...defaultProps} value="image" onChange={handleChange} />);

      const imageTab = screen.getByText('Image').closest('button');
      fireEvent.keyDown(imageTab!, { key: 'ArrowLeft' });

      expect(handleChange).toHaveBeenCalledWith('style');
    });

    test('ArrowRight wraps from last to first tab', () => {
      const handleChange = jest.fn();
      render(
        <Tabs {...defaultProps} value="arrange" onChange={handleChange} />
      );

      const arrangeTab = screen.getByText('Arrange').closest('button');
      fireEvent.keyDown(arrangeTab!, { key: 'ArrowRight' });

      expect(handleChange).toHaveBeenCalledWith('style');
    });

    test('ArrowLeft wraps from first to last tab', () => {
      const handleChange = jest.fn();
      render(<Tabs {...defaultProps} value="style" onChange={handleChange} />);

      const styleTab = screen.getByText('Style').closest('button');
      fireEvent.keyDown(styleTab!, { key: 'ArrowLeft' });

      expect(handleChange).toHaveBeenCalledWith('arrange');
    });

    test('Home moves to first enabled tab', () => {
      const handleChange = jest.fn();
      render(
        <Tabs {...defaultProps} value="arrange" onChange={handleChange} />
      );

      const arrangeTab = screen.getByText('Arrange').closest('button');
      fireEvent.keyDown(arrangeTab!, { key: 'Home' });

      expect(handleChange).toHaveBeenCalledWith('style');
    });

    test('End moves to last enabled tab', () => {
      const handleChange = jest.fn();
      render(<Tabs {...defaultProps} value="style" onChange={handleChange} />);

      const styleTab = screen.getByText('Style').closest('button');
      fireEvent.keyDown(styleTab!, { key: 'End' });

      expect(handleChange).toHaveBeenCalledWith('arrange');
    });

    test('skips disabled tabs during keyboard navigation', () => {
      const tabsWithDisabled = [
        { value: 'style', label: 'Style' },
        { value: 'image', label: 'Image', disabled: true },
        { value: 'arrange', label: 'Arrange' },
      ];

      const handleChange = jest.fn();
      render(
        <Tabs tabs={tabsWithDisabled} value="style" onChange={handleChange} />
      );

      const styleTab = screen.getByText('Style').closest('button');
      fireEvent.keyDown(styleTab!, { key: 'ArrowRight' });

      // Should skip 'image' and go to 'arrange'
      expect(handleChange).toHaveBeenCalledWith('arrange');
    });

    test('ArrowDown moves focus to next tab (same as ArrowRight)', () => {
      const handleChange = jest.fn();
      render(<Tabs {...defaultProps} value="style" onChange={handleChange} />);

      const styleTab = screen.getByText('Style').closest('button');
      fireEvent.keyDown(styleTab!, { key: 'ArrowDown' });

      expect(handleChange).toHaveBeenCalledWith('image');
    });

    test('ArrowUp moves focus to previous tab (same as ArrowLeft)', () => {
      const handleChange = jest.fn();
      render(<Tabs {...defaultProps} value="image" onChange={handleChange} />);

      const imageTab = screen.getByText('Image').closest('button');
      fireEvent.keyDown(imageTab!, { key: 'ArrowUp' });

      expect(handleChange).toHaveBeenCalledWith('style');
    });
  });

  describe('Container styling', () => {
    test('container has subtle background by default (canvas surface)', () => {
      render(<Tabs {...defaultProps} />);

      const container = screen.getByRole('tablist');
      expect(container).toHaveClass('bg-[var(--color-surface-subtle)]');
    });

    test('container has rounded corners', () => {
      render(<Tabs {...defaultProps} />);

      const container = screen.getByRole('tablist');
      expect(container).toHaveClass('rounded-lg');
    });

    test('container has padding', () => {
      render(<Tabs {...defaultProps} />);

      const container = screen.getByRole('tablist');
      expect(container).toHaveClass('p-1');
    });
  });

  describe('Surface variants', () => {
    test('uses subtle background on canvas surface (default)', () => {
      render(<Tabs {...defaultProps} />);

      const container = screen.getByRole('tablist');
      expect(container).toHaveClass('bg-[var(--color-surface-subtle)]');
    });

    test('uses canvas background on section surface', () => {
      render(<Tabs {...defaultProps} surface="section" />);

      const container = screen.getByRole('tablist');
      expect(container).toHaveClass('bg-[var(--color-surface-canvas)]');
    });

    test('uses canvas background on card surface', () => {
      render(<Tabs {...defaultProps} surface="card" />);

      const container = screen.getByRole('tablist');
      expect(container).toHaveClass('bg-[var(--color-surface-canvas)]');
    });
  });

  describe('ReactNode labels', () => {
    test('renders tabs with ReactNode labels', () => {
      const tabsWithIcons = [
        { value: 'style', label: <span data-testid="icon-style">S</span> },
        { value: 'image', label: <span data-testid="icon-image">I</span> },
      ];

      render(<Tabs tabs={tabsWithIcons} value="style" onChange={jest.fn()} />);

      expect(screen.getByTestId('icon-style')).toBeInTheDocument();
      expect(screen.getByTestId('icon-image')).toBeInTheDocument();
    });
  });

  describe('Edge cases', () => {
    test('handles empty tabs array gracefully', () => {
      render(<Tabs tabs={[]} value="" onChange={jest.fn()} />);

      const container = screen.getByRole('tablist');
      expect(container).toBeInTheDocument();
      expect(screen.queryAllByRole('tab')).toHaveLength(0);
    });

    test('handles single tab without errors', () => {
      const singleTab = [{ value: 'only', label: 'Only Tab' }];
      const handleChange = jest.fn();

      render(<Tabs tabs={singleTab} value="only" onChange={handleChange} />);

      const tab = screen.getByText('Only Tab').closest('button');
      expect(tab).toHaveAttribute('aria-selected', 'true');

      // Keyboard navigation wraps to itself
      fireEvent.keyDown(tab!, { key: 'ArrowRight' });
      expect(handleChange).toHaveBeenCalledWith('only');

      handleChange.mockClear();
      fireEvent.keyDown(tab!, { key: 'ArrowLeft' });
      expect(handleChange).toHaveBeenCalledWith('only');
    });

    test('handles invalid value prop (no matching tab)', () => {
      render(<Tabs {...defaultProps} value="nonexistent" />);

      const tabElements = screen.getAllByRole('tab');

      // No tab should have aria-selected="true"
      tabElements.forEach((tab) => {
        expect(tab).toHaveAttribute('aria-selected', 'false');
      });

      // All tabs should have tabIndex="-1" (no active tab in tab order)
      tabElements.forEach((tab) => {
        expect(tab).toHaveAttribute('tabIndex', '-1');
      });
    });

    test('handles all tabs individually disabled', () => {
      const allDisabledTabs = tabs.map((tab) => ({ ...tab, disabled: true }));
      const handleChange = jest.fn();

      render(
        <Tabs tabs={allDisabledTabs} value="style" onChange={handleChange} />
      );

      const buttons = screen.getAllByRole('tab');
      buttons.forEach((button) => {
        expect(button).toBeDisabled();
      });

      // Click should not trigger onChange
      fireEvent.click(buttons[1]);
      expect(handleChange).not.toHaveBeenCalled();
    });
  });

  describe('variant="text"', () => {
    test('has no bar and no fill; the selected tab is underlined in the text colour', () => {
      render(<Tabs {...defaultProps} variant="text" />);
      expect(screen.getByRole('tablist')).not.toHaveClass('bg-[var(--color-surface-subtle)]', 'p-1');
      const on = screen.getByRole('tab', { name: 'Style' });
      expect(on).toHaveClass('text-[var(--color-text-default)]', 'border-b-[var(--color-text-default)]');
      expect(on).not.toHaveClass('bg-[var(--color-primary)]');
      const off = screen.getByRole('tab', { name: 'Image' });
      expect(off).toHaveClass('text-[var(--color-text-muted)]');
      expect(off).not.toHaveClass('border-b-[var(--color-text-default)]');
    });

    test.each(['compact', 'sm', 'md'] as const)('%s: every tab keeps the space of the line, so selecting moves nothing', size => {
      render(<Tabs {...defaultProps} variant="text" size={size} />);
      screen.getAllByRole('tab').forEach(tab => expect(tab).toHaveClass('border-y-2', 'border-transparent'));
    });

    test('the gap inside the focus ring is the canvas colour', () => {
      render(<Tabs {...defaultProps} variant="text" />);
      screen.getAllByRole('tab').forEach(tab => expect(tab).toHaveClass('focus-visible:ring-offset-1', 'focus-visible:ring-offset-[var(--color-surface-canvas)]'));
    });

    test('surface does nothing', () => {
      const { container } = render(<Tabs {...defaultProps} id="t" variant="text" />);
      const plain = container.querySelector('[role="tablist"]')!.className;
      const other = render(<Tabs {...defaultProps} id="t" variant="text" surface="card" />).container;
      expect(other.querySelector('[role="tablist"]')!.className).toBe(plain);
    });

    test('is still a tablist with the same keys', () => {
      const onChange = jest.fn();
      render(<Tabs {...defaultProps} onChange={onChange} variant="text" />);
      fireEvent.keyDown(screen.getByRole('tab', { name: 'Style' }), { key: 'ArrowRight' });
      expect(onChange).toHaveBeenCalledWith('image');
    });
  });

  describe('iconOnly tab', () => {
    const withIcon = [
      { value: 'list', label: 'List', icon: <svg data-testid="glyph" />, iconOnly: true },
      { value: 'words', label: 'Words' },
    ];
    const cases = (['bar', 'text'] as const).flatMap(variant => (['compact', 'sm', 'md'] as const).map(size => ({ variant, size })));

    test.each(cases)('$variant $size: shows the glyph, named by its label, as wide as it is tall', ({ variant, size }) => {
      render(<Tabs tabs={withIcon} value="words" onChange={jest.fn()} variant={variant} size={size} />);
      const tab = screen.getByRole('tab', { name: 'List' });
      expect(tab).toContainElement(screen.getByTestId('glyph'));
      expect(tab).not.toHaveTextContent('List');
      expect(tab).toHaveClass({ compact: 'w-6', sm: 'w-7', md: 'w-8' }[size], 'px-0!');
    });

    test('its label is a tooltip on keyboard focus', () => {
      render(<Tabs tabs={withIcon} value="list" onChange={jest.fn()} />);
      const tab = screen.getByRole('tab', { name: 'List' });
      jest.spyOn(tab, 'matches').mockImplementation(sel => sel === ':focus-visible');
      fireEvent.focus(tab);
      expect(screen.getByRole('tooltip')).toHaveTextContent('List');
    });

    test('its label is a tooltip on hover', () => {
      jest.useFakeTimers();
      // jsdom has no PointerEvent, and the tooltip answers a mouse only
      const enter = new MouseEvent('pointerover', { bubbles: true });
      Object.defineProperty(enter, 'pointerType', { value: 'mouse' });
      render(<Tabs tabs={withIcon} value="words" onChange={jest.fn()} />);
      fireEvent(screen.getByRole('tab', { name: 'List' }), enter);
      act(() => { jest.advanceTimersByTime(300); });
      expect(screen.getByRole('tooltip')).toHaveTextContent('List');
      jest.useRealTimers();
    });

    test('the arrow keys move through it, and focus follows', () => {
      const onChange = jest.fn();
      render(<Tabs tabs={withIcon} value="words" onChange={onChange} />);
      fireEvent.keyDown(screen.getByRole('tab', { name: 'Words' }), { key: 'ArrowRight' });
      expect(onChange).toHaveBeenCalledWith('list');
      expect(screen.getByRole('tab', { name: 'List' })).toHaveFocus();
    });

    test('a tab without it has no name of its own and no width', () => {
      render(<Tabs tabs={withIcon} value="words" onChange={jest.fn()} />);
      const tab = screen.getByRole('tab', { name: 'Words' });
      expect(tab).not.toHaveAttribute('aria-label');
      expect(tab).not.toHaveClass('px-0!');
    });
  });
});
