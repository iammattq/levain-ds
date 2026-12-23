// T860: the small options on existing pieces. Tabs in both looks, with icon-only tabs; the subtle Button; and Popover and
// Menu opened beside the selected text (a Range) or a point (a right-click), with no trigger. In the catalogue only.
import { Button, Menu, Popover, Tabs, TextArea, type PopoverAnchor } from '@levain/ui-react';
import { LayoutGrid, List, Rows3 } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

type SectionProps = { Section: (p: { title: string; note: string; children: ReactNode }) => ReactNode };
const caption = 'type-caption text-[var(--color-text-muted)]';

const WORDS = [{ value: 'all', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }, { value: 'old', label: 'Archived', disabled: true }];
const ICONS = [
  { value: 'list', label: 'List', icon: <List size={16} />, iconOnly: true },
  { value: 'grid', label: 'Grid', icon: <LayoutGrid size={16} />, iconOnly: true },
  { value: 'rows', label: 'Rows', icon: <Rows3 size={16} />, iconOnly: true },
];

export function TabsOptionsDemo({ Section }: SectionProps) {
  const [word, setWord] = useState('all');
  const [icon, setIcon] = useState('list');
  return (
    <Section title="" note="">
      <div className="grid grid-cols-1 gap-md md:grid-cols-2" data-demo="tabs-options">
        {(['bar', 'text'] as const).map(variant => (
          <div key={variant} className="space-y-sm" data-variant={variant}>
            <p className={caption}>{variant === 'bar' ? 'bar, the default' : 'text'}, in md, sm and compact</p>
            {(['md', 'sm', 'compact'] as const).map(size => (
              <div key={size} className="flex flex-wrap items-center gap-sm">
                <Tabs tabs={WORDS} value={word} onChange={setWord} variant={variant} size={size} label={`Show, ${variant} ${size}`} />
                <Tabs tabs={ICONS} value={icon} onChange={setIcon} variant={variant} size={size} label={`Layout, ${variant} ${size}`} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </Section>
  );
}

export function ButtonsDemo({ Section }: SectionProps) {
  return (
    <Section title="" note="">
      <div className="flex flex-wrap items-center gap-sm" data-demo="buttons">
        {(['primary', 'accent', 'outline', 'subtle', 'ghost', 'danger'] as const).map(v => <Button key={v} variant={v}>{v[0].toUpperCase() + v.slice(1)}</Button>)}
      </div>
      <p className={caption}>Subtle beside a filled button, in each size</p>
      <div className="flex flex-wrap items-center gap-sm" data-demo="buttons-subtle">
        <Button variant="primary" size="sm">Approve</Button>
        {(['xs', 'sm', 'md', 'lg'] as const).map(size => <Button key={size} variant="subtle" size={size}>Later</Button>)}
        <Button variant="subtle" disabled>Disabled</Button>
      </div>
    </Section>
  );
}

const TEXT = 'A levain is a starter kept alive from one bake to the next. Select a few of these words and the panel opens under them, then follows them as the page scrolls.';

/** The end of the selection inside `root`: the last line's box, read afresh each time, so it's followed on scroll. */
function selectionIn(root: HTMLElement | null): PopoverAnchor | null {
  const s = window.getSelection();
  if (!s || s.isCollapsed || !s.rangeCount || !root?.contains(s.anchorNode) || !root.contains(s.focusNode)) return null;
  const range = s.getRangeAt(0).cloneRange();
  return { getBoundingClientRect: () => [...range.getClientRects()].pop() ?? range.getBoundingClientRect() };
}

export function SelectionPopover() {
  const text = useRef<HTMLParagraphElement>(null);
  const [anchor, setAnchor] = useState<PopoverAnchor | null>(null);
  const [note, setNote] = useState('');
  return (
    <div className="max-w-md space-y-2xs">
      <p className={caption}>On the selected text, with no trigger</p>
      <p ref={text} tabIndex={-1} data-demo="selection-popover" className="type-body outline-none" onPointerUp={() => setAnchor(selectionIn(text.current))}>{TEXT}</p>
      <Popover label="Comment" className="w-64" data-demo-panel="selection" anchor={anchor} open={anchor !== null}
        onOpenChange={o => { if (!o) setAnchor(null); }} returnFocus={text}>
        <TextArea id="selection-note" label="Comment" size="xs" rows={2} value={note} onChange={e => setNote(e.target.value)} />
      </Popover>
    </div>
  );
}

export function ContextMenu() {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [last, setLast] = useState('');
  return (
    <div className="max-w-md space-y-2xs">
      <p className={caption}>At a point, with no trigger: right-click the box{last && `. Chosen: ${last}`}</p>
      <div data-demo="context-menu" className="type-body-sm rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-default)] p-md text-[var(--color-text-muted)]"
        onContextMenu={e => { e.preventDefault(); setAt({ x: e.clientX, y: e.clientY }); }}>
        A scroll closes this one: a point is a place in the window, not on the page.
      </div>
      <Menu label="Text" className="min-w-[10rem]" data-demo-menu="point" anchor={at} open={at !== null} onOpenChange={o => { if (!o) setAt(null); }}
        onSelect={setLast} items={[{ value: 'copy', label: 'Copy' }, { value: 'comment', label: 'Comment' }, { value: 'split', label: 'Split here', disabled: true }]} />
    </div>
  );
}
