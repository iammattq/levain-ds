// T860: what already existed and must look the same, plus the captions that change; served by the demo's Vite at
// /e2e/options.html (not part of the demo app). Public API and props of 0.17.0 only, so the same file runs against the
// before commit and the branch: options.sh copies it into a checkout of the before.
//   ?frame=captions|existing|focus  &theme=<n>  &mode=light|dark
// Layout is inline styles: Tailwind classes here would depend on the demo's @source list.
import '@fontsource/open-sans/400.css';
import '@fontsource/open-sans/600.css';
import '../src/styles.css';
import { setTheme, themeManager } from '@levain/tokens';
import {
  Button, Card, CardTitle, ChatInput, ColorInput, ColorPickerPanel, Column, DateInput, DualSlider, GradientEditor, GradientInput,
  Heading, LevainProvider, Menu, Popover, Select, Slider, Tabs, TagInput, TextArea, TextInput, TimelineList, TokenSelect,
} from '@levain/ui-react';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

const q = new URLSearchParams(location.search);
const frame = q.get('frame') ?? 'captions';
setTheme(q.get('mode') === 'light' ? 'light' : 'dark');

const noop = () => {};
const OPTIONS = [{ value: 'a', label: 'One' }];
const STOPS = { angle: 90, stops: [{ id: 'a', position: 0, color: { hex: '#547385', alpha: 1 } }, { id: 'b', position: 100, color: { hex: '#BFA98E', alpha: 1 } }] };
const Part = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section data-part={id} style={{ padding: 16 }}>
    <p className="type-label" style={{ margin: '0 0 12px' }}>{title}</p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: 16, alignItems: 'start' }}>{children}</div>
  </section>
);

function Captions() {
  return (
    <>
      <Part id="errors" title="Small error text: these change">
        <TextInput id="e1" label="Text, 2xs" size="2xs" error="Text 2xs: too short" />
        <TextInput id="e2" label="Text, xs" size="xs" error="Text xs: too short" />
        <TextInput id="e3" label="Text, sm" size="sm" error="Text sm: too short" />
        <Select id="e4" label="Select, sm" size="sm" options={OPTIONS} error="Select: pick one" />
        <DateInput id="e5" label="Date, sm" size="sm" value="" onChange={noop} error="Date: in the past" />
        <ColorInput id="e6" label="Colour, sm" size="sm" value="#547385" onChange={noop} error="Colour: not a hex" />
        <GradientInput id="e7" label="Gradient, sm" size="sm" value={STOPS} onChange={noop} error="Gradient: two stops" />
        <TokenSelect id="e8" label="Token, sm" size="sm" value="canvas" onChange={noop} tokenCategory="surface-semantic" touched error="Token: pick one" />
        <TextArea id="e9" label="Text area, xs" size="xs" rows={2} error="Area xs: too long" />
        <TagInput id="e10" label="Tags, xs" size="xs" availableTags={[]} value={[]} onChange={noop} error="Tags xs: add one" />
        <div data-picker><ColorPickerPanel value={{ hex: '#547385', alpha: 1 }} onChange={noop} /></div>
      </Part>
      <Part id="same" title="Every other caption: these stay as they were">
        <TextInput id="s1" label="Text, md" error="Text md: 14 px error" />
        <TextInput id="s2" label="Text, disabled" disabled helperText="Text: disabled help" />
        <TextInput id="s3" label="Text, lg, disabled" size="lg" disabled helperText="Text lg: disabled help" />
        <TextInput id="s4" label="Text" helperText="Text: help" />
        <Select id="s5" label="Select, disabled" disabled options={OPTIONS} helperText="Select: disabled help" />
        <DateInput id="s6" label="Date, disabled" disabled value="" onChange={noop} helperText="Date: disabled help" />
        <ColorInput id="s7" label="Colour, disabled" disabled value="#547385" onChange={noop} helperText="Colour: disabled help" />
        <GradientInput id="s8" label="Gradient, disabled" disabled value={STOPS} onChange={noop} helperText="Gradient: disabled help" />
        <TokenSelect id="s9" label="Token, disabled" disabled value="canvas" onChange={noop} tokenCategory="surface-semantic" helperText="Token: disabled help" />
        <TextArea id="s10" label="Text area, disabled" rows={2} disabled helperText="Area: disabled help" />
        <TagInput id="s11" label="Tags, disabled" disabled availableTags={[]} value={[]} onChange={noop} helperText="Tags: disabled help" />
        <ChatInput id="s12" label="Chat, disabled" disabled value="" onChange={noop} onSubmit={noop} helperText="Chat: disabled help" />
        <Slider label="Slider, sm" size="sm" min={0} max={10} value={4} onChange={noop} showInput helperText="Slider: help" />
        <Slider label="Slider value, sm" size="sm" min={0} max={10} value={4} onChange={noop} showValue />
        <DualSlider label="Two ends" min={0} max={10} value={[2, 8]} onChange={noop} showValue minLabel="Dual: from" maxLabel="Dual: to" disabled />
        <DualSlider label="Two ends, sm" size="sm" min={0} max={10} value={[2, 8]} onChange={noop} showValue minLabel="Dual sm: from" maxLabel="Dual sm: to" disabled />
        <TimelineList entries={[{ date: 'Timeline: 2024', title: 'Designer' }, { date: 'Timeline: 2021', title: 'Baker' }]} />
        <Heading level="h4" eyebrow="Heading: eyebrow" caption="Heading: caption">Title</Heading>
        <div style={{ background: 'var(--color-surface-inverted)' }}><Heading level="h4" inverted caption="Heading: inverted caption">Inverted</Heading></div>
        <CardTitle title="Card title" subtitle="Card title: subtitle" />
        <div style={{ gridColumn: 'span 2' }}><GradientEditor value={STOPS} onChange={noop} /></div>
      </Part>
    </>
  );
}

const TABS = [{ value: 'all', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'done', label: 'Done', disabled: true }];

function Existing() {
  return (
    <section data-part="existing" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        {(['primary', 'accent', 'outline', 'ghost', 'danger', 'link'] as const).map(v => <Button key={v} variant={v}>{v}</Button>)}
        <Button size="xs">xs</Button><Button size="sm" variant="outline">sm</Button><Button disabled>disabled</Button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        {(['compact', 'sm', 'md'] as const).map(size => <Tabs key={size} label={size} size={size} tabs={TABS} value="all" onChange={noop} />)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        <Column title="In progress" count={2}>
          <Card className="p-sm"><span className="type-body-sm">Caption text on the cream panel</span></Card>
          <Card className="p-sm"><span className="type-body-sm">Dark-mode shadow study</span></Card>
        </Column>
        <div style={{ height: 210 }}>
          <Popover label="Workers" defaultOpen className="w-60" trigger={p => <Button size="sm" variant="outline" {...p}>Popover</Button>}>
            <span className="type-body-sm">A panel on its trigger, as before.</span>
          </Popover>
        </div>
        <div style={{ height: 210 }}>
          <Menu label="Project" value="levain" onSelect={noop} className="min-w-[10rem]" items={['ringmaster', 'levain', 'portfolio'].map(v => ({ value: v, label: v }))}
            trigger={p => <Button size="sm" variant="outline" data-menu {...p}>Menu</Button>} />
        </div>
      </div>
    </section>
  );
}

const Focus = () => (
  <section data-part="focus" style={{ padding: 32, display: 'flex', flexWrap: 'wrap', gap: 32 }}>
    {(['primary', 'accent', 'outline', 'danger', 'secondary'] as const).map(v => <span key={v} data-focus={v} style={{ padding: 12 }}><Button variant={v}>{v}</Button></span>)}
  </section>
);

const w = window as unknown as { __ready?: boolean };
themeManager.applyTheme(Math.trunc(Number(q.get('theme') ?? 0)) || 0).then(() => document.fonts.ready).then(() => { w.__ready = true; });
createRoot(document.getElementById('root')!).render(
  <StrictMode><LevainProvider>
    <div style={{ minHeight: '100vh', background: 'var(--color-surface-canvas)', color: 'var(--color-text-default)' }}>
      {frame === 'captions' ? <Captions /> : frame === 'existing' ? <Existing /> : <Focus />}
    </div>
  </LevainProvider></StrictMode>,
);
