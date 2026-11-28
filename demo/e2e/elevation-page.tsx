// T76: the elevation capture page, served by the demo's Vite at /e2e/elevation.html (not part of the demo app). It
// reads only the package's public API, so the same file runs against main's app (the before) and the branch's (the
// after): elevation.sh copies it into a checkout of main. One frame per load, over a busy page (rows a shadow must
// separate a panel from):
//   ?frame=menu|popover|tooltip|modal|cards|fab|toast|contentnav  &theme=<n>  &mode=light|dark
// The frame's piece starts open. window.__ready turns true once the theme is applied and fonts are in.
// Layout is inline styles: Tailwind classes here would depend on the demo's @source list; the components bring theirs.
import '@fontsource/open-sans/400.css';
import '@fontsource/open-sans/600.css';
import '../src/styles.css';
import { setTheme, themeManager } from '@levain/tokens';
import { Button, Card, ContentNavigation, FabMenu, LevainProvider, Menu, Modal, Popover, Tooltip } from '@levain/ui-react';
import { StrictMode, type CSSProperties, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

const q = new URLSearchParams(location.search);
const frame = q.get('frame') ?? 'menu';
const mode = q.get('mode') === 'light' ? 'light' : 'dark';
setTheme(mode);

const TASKS = [
  ['T71', 'Drawer: a side panel that slides from the edge', 'eng2'],
  ['T72', 'Scheme attribute for light islands in dark pages', 'eng1'],
  ['T73', 'Stack the release notes by version', 'eng3'],
  ['T74', 'Caption text readable on the cream panel', 'eng1'],
  ['T75', 'Dark-mode shadow study', 'pm'],
];
const text = (c: string): CSSProperties => ({ color: `var(--color-text-${c})` });

function Rows({ n = 6, from = 0 }: { n?: number; from?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const t = TASKS[(i + from) % TASKS.length];
        return (
          <div key={i} style={{ padding: '10px 0', borderBottom: '1px dashed var(--color-border-subtle)' }}>
            <div className="type-caption" style={{ ...text('link'), fontWeight: 600 }}>{t[0]}</div>
            <div className="type-body-sm" style={text('default')}>{t[1]}</div>
            <span className="type-caption" style={{ ...text('muted'), background: 'var(--color-surface-section)', borderRadius: 999, padding: '0 8px' }}>{t[2]}</span>
            {i % 2 === 0 && <span className="type-caption" style={{ marginLeft: 6, background: 'var(--color-accent)', color: 'var(--color-text-on-accent)', borderRadius: 999, padding: '0 8px' }}>building</span>}
          </div>
        );
      })}
    </>
  );
}

const Box = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div style={{ position: 'relative', padding: 'min(96px, 10vw)', ...style }}>{children}</div>
);

function Frame() {
  switch (frame) {
    case 'menu':
      return (
        <Box>
          <Menu label="Project" defaultOpen className="min-w-[13rem]" data-capture="panel" value="ringmaster" onSelect={() => {}}
            items={['ringmaster', 'penumbral', 'levain', 'portfolio'].map(v => ({ value: v, label: v }))}
            trigger={p => <button type="button" {...p} data-capture="near" className="type-body" style={{ ...text('default'), fontWeight: 600 }}>ringmaster ▾</button>} />
          <Rows />
        </Box>
      );
    case 'popover':
      return (
        <Box>
          <Popover label="Workers" defaultOpen data-capture="panel" className="w-60"
            trigger={p => <button type="button" {...p} data-capture="near" className="type-body-sm" style={text('muted')}>Workers ⚙</button>}>
            <span className="type-body-sm" style={{ fontWeight: 600 }}>Workers</span>
            <p className="type-caption" style={{ ...text('muted'), margin: 0 }}>eng1–eng3 take new tasks, a fresh conversation each.</p>
          </Popover>
          <Rows />
        </Box>
      );
    case 'tooltip':
      return (
        <Box>
          <Tooltip toggle content="Building, step 2 of 4: the branch builds on the PC." data-capture="panel">
            <button type="button" data-capture="near" className="type-caption" style={{ ...text('muted'), border: '1px solid var(--color-border-default)', borderRadius: 999, padding: '2px 8px' }}>Building · 2 of 4</button>
          </Tooltip>
          <Rows />
        </Box>
      );
    case 'modal':
      return (
        <Box>
          <Rows n={10} />
          <Modal isOpen onClose={() => {}} title="Delete this draft?" size="sm">
            {() => (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '0 24px 24px' }}>
                <p className="type-body-sm" style={{ ...text('muted'), margin: 0 }}>It goes for good; the published version stays.</p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><Button variant="outline">Keep</Button><Button>Delete</Button></div>
              </div>
            )}
          </Modal>
        </Box>
      );
    case 'cards':
      return (
        <Box>
          <div style={{ position: 'absolute', inset: '0 min(96px, 10vw)', overflow: 'hidden' }}><Rows n={4} /></div>
          <div data-capture="panel" style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 24, paddingTop: 24 }}>
            <Card className="p-sm"><span className="type-body-sm" style={{ fontWeight: 600 }}>Card</span><div className="type-caption" style={text('faint')}>--elevation-2</div></Card>
            {[1, 2, 3].map(l => (
              <div key={l} style={{ borderRadius: 'var(--radius-lg)', background: 'var(--color-surface-elevated)', padding: 16, boxShadow: `var(--elevation-${l})` }}>
                <span className="type-body-sm" style={{ fontWeight: 600 }}>Level {l}</span><div className="type-caption" style={text('faint')}>--elevation-{l}</div>
              </div>
            ))}
          </div>
        </Box>
      );
    case 'fab':
      return (
        <Box style={{ height: '30rem', overflow: 'hidden' }}>
          <Rows n={8} />
          <FabMenu label="Site menu" className="absolute" defaultOpen
            items={[
              { id: 'work', label: 'Work', content: <p className="type-body-sm">Levain DS · Ringmaster · Portfolio</p> },
              { id: 'journal', label: 'Journal', content: <p className="type-body-sm">Morphs that settle</p> },
              { id: 'write', label: 'Write to me', content: <p className="type-body-sm">A draft stays</p> },
            ]} />
        </Box>
      );
    case 'toast':
      // sonner's toast is styled by the app's .toast-base; this stand-in is a toast's box the way an app writes it
      return (
        <Box style={{ height: '14rem', overflow: 'hidden' }}>
          <Rows n={4} />
          <div data-capture="panel" className="type-body-sm" style={{ position: 'absolute', bottom: 24, left: '50%', transform: 'translateX(-50%)', width: 'min(22rem, calc(100% - 2rem))', display: 'flex', justifyContent: 'space-between', borderRadius: 'var(--radius-lg)', border: '1px solid var(--color-border-subtle)', background: 'var(--color-surface-elevated)', padding: '10px 16px', boxShadow: 'var(--elevation-3)' }}>
            <span>Draft saved</span><span style={text('link')}>Undo</span>
          </div>
        </Box>
      );
    case 'contentnav':
      // its round buttons are the desktop part (lg and up); the capture hovers "next" to show its label pill too
      return (
        <Box>
          <Rows n={12} />
          <ContentNavigation previous={{ title: 'Morphs that settle', slug: 'morphs' }} next={{ title: 'Shadows on a dark page', slug: 'shadows' }} basePath="/journal" delayMs={0} displayMode="desktop-only" />
        </Box>
      );
    default:
      return <p>unknown frame {frame}</p>;
  }
}

const w = window as unknown as { __ready?: boolean };
themeManager.applyTheme(Math.trunc(Number(q.get('theme') ?? 0)) || 0).then(() => document.fonts.ready).then(() => { w.__ready = true; });
createRoot(document.getElementById('root')!).render(
  <StrictMode><LevainProvider>
    <div style={{ minHeight: '100vh', background: 'var(--color-surface-canvas)', color: 'var(--color-text-default)' }}><Frame /></div>
  </LevainProvider></StrictMode>,
);
