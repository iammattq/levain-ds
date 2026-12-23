'use client';

import React, { useId, useRef, useMemo, KeyboardEvent } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../utils/cn';
import { Tooltip } from './Tooltip';

// Container variants
const tabsContainerVariants = cva('inline-flex items-center rounded-lg p-1', {
  variants: {
    size: {
      compact: 'gap-0.5',
      sm: 'gap-1',
      md: 'gap-1',
    },
    surface: {
      canvas: 'bg-[var(--color-surface-subtle)]',
      section: 'bg-[var(--color-surface-canvas)]',
      card: 'bg-[var(--color-surface-canvas)]',
    },
  },
  defaultVariants: {
    size: 'md',
    surface: 'canvas',
  },
});

// Individual tab variants
const tabVariants = cva(
  'inline-flex items-center justify-center rounded-md cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:ring-offset-1',
  {
    variants: {
      size: {
        compact: 'type-label-compact h-6 px-2',
        sm: 'type-label-sm h-7 px-3',
        md: 'type-label h-8 px-4',
      },
      active: {
        true: 'bg-[var(--color-primary)] text-[var(--color-text-on-primary)]',
        false:
          'text-[var(--color-text-default)] hover:bg-[var(--color-state-hover)]',
      },
      disabled: {
        true: 'opacity-50 cursor-not-allowed pointer-events-none',
        false: '',
      },
    },
    defaultVariants: {
      size: 'md',
      active: false,
      disabled: false,
    },
  }
);

// The text variant (T860): no bar and no fill. The selected tab is the default text colour over a 2 px line in the same
// colour; the others are muted over a transparent one, so choosing a tab moves nothing. The matching line at the top
// keeps the words centred. Kept apart from the exported variants above, whose output doesn't change.
const textContainerVariants = cva('inline-flex items-center', {
  variants: { size: { compact: 'gap-3xs', sm: 'gap-2xs', md: 'gap-2xs' } },
});

const textTabVariants = cva(
  'inline-flex items-center justify-center cursor-pointer border-y-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--color-surface-canvas)]',
  {
    variants: {
      size: {
        compact: 'type-label-compact h-6 px-3xs',
        sm: 'type-label-sm h-7 px-2xs',
        md: 'type-label h-8 px-2xs',
      },
      active: {
        true: 'border-b-[var(--color-text-default)] text-[var(--color-text-default)]',
        false: 'text-[var(--color-text-muted)] hover:text-[var(--color-text-default)]',
      },
      disabled: {
        true: 'opacity-50 cursor-not-allowed pointer-events-none',
        false: '',
      },
    },
  }
);

/** An icon-only tab: as wide as it is tall (`px-0!` over the size's own padding, whichever scale that's from). */
const iconTabWidth = { compact: 'w-6 px-0!', sm: 'w-7 px-0!', md: 'w-8 px-0!' };

export type TabItem = {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
  iconOnly?: false;
};

/** A tab that shows only a glyph. Its own type, so it can't go without a name. */
export type IconTabItem = {
  value: string;
  /** The tab's accessible name, and its tooltip on hover and keyboard focus. */
  label: string;
  disabled?: boolean;
  /** The glyph. */
  icon: React.ReactNode;
  /** Show only `icon`. `boolean`, not `true`, so a plain array of tabs needs no `as const`. */
  iconOnly: boolean;
};

export interface TabsProps {
  /** Array of tab items */
  tabs: (TabItem | IconTabItem)[];
  /** Currently selected tab value */
  value: string;
  /** Callback when tab selection changes */
  onChange: (value: string) => void;
  /** Size variant */
  size?: 'compact' | 'sm' | 'md';
  /** `bar` (default): a filled bar, the selected tab in the primary colour. `text`: words alone, the selected one underlined. */
  variant?: 'bar' | 'text';
  /** The surface this component is placed on. Affects background color for proper contrast. Nothing to do in `text`. */
  surface?: 'canvas' | 'section' | 'card';
  /** When true, tabs fill container width evenly */
  fill?: boolean;
  /** Disable all tabs */
  disabled?: boolean;
  /** Additional classes for the container */
  className?: string;
  /** Accessible label for the tablist (sr-only) */
  label?: string;
}

export function Tabs({
  tabs,
  value,
  onChange,
  size = 'md',
  variant = 'bar',
  surface = 'canvas',
  fill = false,
  disabled = false,
  className,
  label,
}: TabsProps) {
  const internalId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Memoize enabled tab indices for keyboard navigation
  const enabledIndices = useMemo(
    () =>
      tabs
        .map((tab, index) => (!tab.disabled && !disabled ? index : -1))
        .filter((index) => index !== -1),
    [tabs, disabled]
  );

  function getTargetIndex(
    key: string,
    currentEnabledIndex: number
  ): number | undefined {
    switch (key) {
      case 'ArrowRight':
      case 'ArrowDown':
        return enabledIndices[
          (currentEnabledIndex + 1) % enabledIndices.length
        ];
      case 'ArrowLeft':
      case 'ArrowUp':
        return enabledIndices[
          (currentEnabledIndex - 1 + enabledIndices.length) %
            enabledIndices.length
        ];
      case 'Home':
        return enabledIndices[0];
      case 'End':
        return enabledIndices[enabledIndices.length - 1];
      default:
        return undefined;
    }
  }

  function handleKeyDown(
    e: KeyboardEvent<HTMLButtonElement>,
    index: number
  ): void {
    const currentEnabledIndex = enabledIndices.indexOf(index);
    if (currentEnabledIndex === -1) return;

    const targetIndex = getTargetIndex(e.key, currentEnabledIndex);
    if (targetIndex === undefined) return;

    e.preventDefault();
    tabRefs.current[targetIndex]?.focus();
    onChange(tabs[targetIndex].value);
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        variant === 'text' ? textContainerVariants({ size }) : tabsContainerVariants({ size, surface }),
        fill && 'w-full',
        className
      )}
    >
      {tabs.map((tab, index) => {
        const isActive = tab.value === value;
        const isDisabled = tab.disabled || disabled;
        const tabClasses = variant === 'text' ? textTabVariants : tabVariants;

        const button = (
          <button
            key={tab.value}
            type="button"
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            role="tab"
            id={`${internalId}-tab-${index}`}
            aria-selected={isActive}
            aria-disabled={isDisabled}
            aria-label={tab.iconOnly ? tab.label : undefined}
            tabIndex={isActive ? 0 : -1}
            className={cn(
              tabClasses({
                size,
                active: isActive,
                disabled: isDisabled,
              }),
              tab.iconOnly && iconTabWidth[size],
              fill && 'flex-1'
            )}
            onClick={() => {
              if (!isDisabled) {
                onChange(tab.value);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, index)}
            disabled={isDisabled}
          >
            {tab.iconOnly ? <span aria-hidden="true" className="inline-flex">{tab.icon}</span> : tab.label}
          </button>
        );
        return tab.iconOnly ? (
          <Tooltip key={tab.value} content={tab.label} align="center">
            {button}
          </Tooltip>
        ) : (
          button
        );
      })}
    </div>
  );
}

Tabs.displayName = 'Tabs';

export { tabsContainerVariants, tabVariants };
