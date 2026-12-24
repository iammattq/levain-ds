# Changelog

Every release is a git tag; install one as the README shows. Both packages, `@levain/tokens` and `@levain/ui-react`,
carry the same version. Newest first.

## Unreleased

## v0.20.0 (2026-12-24)

Nothing in the packages changed: no component, token or type differs from v0.19.0, so an app gains nothing by updating.

Docs
- The gaps list (`docs/GAPS.md`) has twelve more notes from Ringmaster's board, among them a real fault: ColumnStrip
  doesn't make sure a slide arrives.
- The knowledge folder follows the standard layout, with an index at its top.

## v0.19.0 (2026-12-22)

Added
- Transcript, with TranscriptMessage and TranscriptItem: a conversation as plain text, each message under a line saying
  who said it and when, its body set in Prose, with cards or options between them. It is marked up so that a screen reader
  says a new message once, with the words it arrives with, and not again after its first second as a reply streams in;
  that has not been heard in a real one yet.
- Outline: a nav of jumps through a long page or conversation, the current one marked with `aria-current` and a bar.
  Cards or links can sit under an item. It marks what it is told and watches no scrolling.
- SelectionBar: a toolbar of actions for selected text on a touch screen, in the reply box's place. It takes no focus on
  opening or on a press, and a press keeps the selection.
- SidePanel: a panel at the side of the page. From 1024 px an aside that pushes its neighbour (which needs `min-w-0`);
  below that a modal dialog, 20rem at the right edge, or full screen under 768 px. Crossing 1024 px while open remounts
  its contents, so hold a draft in your own state.
- StatusCard `caption`: one truncated line under the title, on the card only.
- StatusCard `fillActions`: on a phone the action buttons share the row's width.
- StatusCard and StatusCardDialog `kind.caps`: `false` shows the kind as written, without capitals or letter spacing. The
  default is unchanged.

Changed
- While a StatusCard's dialog is open on desktop, an inert copy of its face fills its slot, which stays at least as tall
  as the card was. Its `children` and `actions` mount a second time while it is open, so a test's `getByText` can find
  two matches.
- StatusCardDialog, and the front dialog of a StatusCardDialogStack, have a 1 px `--color-border-default` edge in light mode
  on desktop. The dialogs behind and the phone sheet are unchanged.
- The overlays of StatusCardDialog and StatusCardDialogStack have `overscroll-contain`, so the wheel at the end of a tall
  dialog no longer scrolls the page behind.

Fixed
- A StatusCardDialog or stack taller than a desktop window opens at its top, and all of it can be scrolled to.

## v0.18.0 (2026-12-22)

Added
- Prose: type styles for formatted text such as rendered Markdown (headings, lists, quotes, tables, code, links), in two
  sizes, `md` (default) and `sm`. `not-prose` on an element inside leaves it and everything in it alone. Without React,
  the classes are `type-prose` and `type-prose type-prose-sm`. The app wraps a wide table in its own scrolling box.
- Column `density="compact"`: 8 px between cards, and the title in line with a StatusCard's words.
- Tabs `variant="text"`: words alone, the selected one underlined. The default is unchanged.
- Tabs icon-only tabs: `{ value, icon, label, iconOnly: true }` (`IconTabItem`). The label is the accessible name and the
  tooltip, on hover and on keyboard focus.
- Popover and Menu `anchor`: open beside a point, an element or a Range, with no trigger (`PopoverAnchorProps`,
  `MenuAnchorProps`). `returnFocus` says where focus goes on close.
- Button `variant="subtle"`: a thin neutral edge and no shadow.
- `--color-highlight`: the theme's primary at 16 %, behind default or muted text.

Changed
- `.type-caption` and `.type-caption-compact` are in `@layer components`, so a utility on the same element wins. So does
  an app's own CSS outside a layer.
- Caption-sized error text under inputs is `--color-error-fg`; it showed in muted grey.
- A `ring-*` class passed to a Button with a shadow now shows; the shadow used to hide it.

Fixed
- Button's focus ring shows on the variants with a shadow, at rest and hovered.

## v0.17.0 (2026-12-22)

Added
- ChatInput `submitDisabled`: greys only the send arrow, and Enter sends nothing, while the text stays editable and keeps
  its focus and cursor. For a send that has to wait, such as an upload in progress.

## v0.16.1 (2026-11-28)

Fixed
- Calendar (and DateInput's calendar): the selected day is a circle, not a narrow pill. Each day is a 32 px circle
  centred in its column, so the selected fill, today's ring, hover and the focus ring are all round.

## v0.16.0 (2026-11-28)

Added
- Modal `size="6xl"` (72rem, 1152 px): between `3xl` (768 px) and `full`, for wide content such as a terminal
  screen, with a gutter kept on a 1280 px window.

Changed
- Dark-mode elevation (`--elevation-1..3`) is a black shadow with a 1 px light line along the top edge, not a
  coloured glow; the same in every theme. Light mode is unchanged.
- A theme's dark elevation fields (`elevation.source`, `elevation.chroma`, `elevation.darkOpacity`) now only set the
  dark `--color-elevation-*` colours, not the dark shadow.
- Modal's panel and ContentNavigation's round buttons use `--elevation-3`, so they follow the theme and dark mode. In
  light mode their shadow is a little smaller and softer than before.

Removed
- The `--shadow-2xl` CSS variable (shared.css's override of Tailwind's `shadow-2xl`). Use `var(--elevation-3)`
  instead, e.g. `shadow-[var(--elevation-3)]`. Tailwind's own `shadow-2xl` utility still works, untouched by themes.

## v0.15.0 (2026-11-27)

Fixed
- The type styles (`.type-*`) follow `data-levain-scheme`, so caption and other styled text inside a scheme scope
  (such as FabMenu's open fill) take that scope's colours and stay readable.

## v0.14.0 (2026-11-27)

Added
- FabMenu `openFill` (`true` reuses `fill`/`fillText`, or a colour or `{ light, dark }` pair, with `openFillText`) and
  `openScheme`, so the open panel can keep the closed button's fill with readable contents.
- `data-levain-scheme="light"|"dark"`: any element can carry it to use that mode's colours of the current theme.

Fixed
- FabMenu reopens on its list, with any draft kept.

## v0.13.0 (2026-11-27)

Added
- `FabMenu`: a floating button that opens into a menu.
- Cobalt Warm, the ninth built-in theme: Cobalt Mono's warm sibling. White with a touch of warmth and a slightly warm
  black in light; a warm near-black with cream text in dark; links and focus a warmer blue.

Changed
- `SimpleAnimatedName`'s `name` is required. It had a default name; an app now passes its own.
- `AsciiHeader`'s `text`, and `asciiTitle` on `PageTemplate` and `AdminPageTemplate`, take any text (letters, digits
  and spaces are drawn). They used to accept only a fixed list of titles, which all still draw as before.
- The theme toggles, ImageUploader and the theme manager no longer print to the console in normal use. Warnings and
  errors stay.
- The docs' code examples import from `@levain/ui-react`, so they work when copied.

## v0.12.0 (2026-11-25)

Added
- `Notice`: a quiet, persistent one-line message in a container, under a header ("Offline, reconnecting…"). Not a
  toast and not a page banner: no timer, an optional action and Dismiss.

Fixed
- The image viewer sits on a fully opaque backdrop (Modal's new `scrim="solid"`), so nothing of the page shows behind
  the image.
- GAPS.md brought up to date.

## v0.11.0 (2026-11-25)

Added
- `ImageViewer`: one image, or a before/after pair, full screen. Pinch, wheel, double tap and keys zoom the image
  while the page stays put.

## v0.10.1 (2026-11-24)

Fixed
- The phone column strip snaps to a whole column on the iPhone.

## v0.10.0 (2026-11-24)

Changed
- The sixteen form inputs follow one convention for labels, sizes, errors, refs and class names, in four parts, with
  three rules the inputs had missed added to `assembly.json`.
- A migration guide for apps moving to the new inputs (`packages/ui-react/docs/migrations/forms.md`).

Fixed
- The column strip grows to fill a taller page, so a swipe below a short column still moves it.
- A failing CI test.

## v0.9.0 (2026-11-24)

Added
- `EmptyState`: what isn't here yet, with an optional action.
- `Skeleton` and `SkeletonGroup`: placeholders that pulse while a list loads.

Changed
- `Drawer`: a darker panel option, and the right height on the iPhone.

## v0.8.0 (2026-11-24)

Added
- `Popover`: a small panel anchored to a trigger, growing out of it.
- `Menu`: a list of choices that opens from a button, with arrow keys, Home and End.
- `Tooltip`: a short hint for one control, on hover after a delay and at once on keyboard focus.
- A before/after slider for `ImageCompare`.

Changed
- A darker backdrop behind dialogs in dark mode.

## v0.7.0 (2026-11-24)

Added
- `Drawer`: a side panel from the left edge for phone menus, with swipe to close.
- A test that every exported piece has a doc.

Changed
- Theme colours are plain CSS (`generated/themes.css`), so a page can have its colours before JavaScript runs.
- Dialogs are ready for the keyboard: focus moves in, stays in, and returns on close.
- One version everywhere: the root and both packages, checked in CI.

Fixed
- Colour names that no theme defined.
- Seven small bugs found in a review.

## v0.6.0 (2026-11-23)

Added
- `Column` (a titled column of cards), and the layout primitives `Stack` and `Cluster`.

## v0.5.0 (2026-11-23)

Added
- `ColumnStrip`: on a phone, columns a screen wide in a swiped strip, with pills that follow and jump. Holding a card
  at an edge pages to the next column.
- `ImageCompare`: two images side by side, stacked on phones, each opening full size.
- `BottomSheet` for any app, and dialogs that open as bottom sheets on phones (a handle, swipe down to close).
- `CommandBlock`: shell commands with a copy button each, and `CommandBlockCopyAll`.
- `CardStack`: a set of cards as a stack, a scrolling row on desktop and a swiped pile on phones.
- `TimelineList`: a general dated timeline (date, title, an optional body); `Timeline` is built on it.
- Safe-area padding: `--safe-*` variables and `pb-safe`, `pb-safe-md` and friends clear the notch and home bar.

## v0.4.0 (2026-11-23)

Added
- `CountBadge`: the number beside a column heading or on a tab, plain or a filled pill.
- `RelativeTime`: a live "how long ago" in a short format, turning to the caution colour past a threshold.
- `ProgressRing` and `ProgressBar`, in sizes and status tones, contrast-tested.
- `StatusCardDialogStack`: several card dialogs drawn as a pile.
- Cards can carry answer buttons; pressing one answers without opening or dragging the card.

Changed
- `applyTheme` and `applyUserTheme` set up dark mode on `<html>` themselves, so call order no longer matters.
- ui-react no longer needs `@types/node`.

Fixed
- Cobalt Mono's dark status colours pass contrast on every surface; its caution is a true amber, apart from error.
- The dialog behind in a stack sits 10 px below the front again, and a card grows into its dialog and back.

## v0.3.2 (2026-11-23)

Fixed
- `StatusCardDialog` no longer steals focus when it is given a new `onClose` on each render.

## v0.3.1 (2026-11-22)

Fixed
- A dragged card leans with its speed (6° at 600 px/s); before, it never tilted under framer-motion 12 and React 19.

## v0.3.0 (2026-11-22)

Added
- Cobalt Mono, a black-and-white theme with cobalt only on links and focus.
- `textOn`: a theme can name the text on its own fills per mode.

## v0.2.6 (2026-11-22)

Added
- `SortableGroup`'s `onDragMove`: where the finger is while a card is in the hand.

## v0.2.5 (2026-11-22)

Fixed
- A touch drag keeps hearing its moves after the card lifts out of the page.

## v0.2.4 (2026-11-22)

Added
- A touch hold anywhere on a SortableList item lifts it; `onDragChange`; the page scrolls at the edges while dragging;
  items fly between lists.

Fixed
- No text selection or callout during a touch drag; one touch listener per group, for iOS.

## v0.2.3 (2026-11-22)

Fixed
- On touch screens a SortableList item drags from a grip that claims the gesture.

## v0.2.2 (2026-11-22)

Fixed
- Items that leave a SortableList collapse while their neighbours close the gap.

## v0.2.1 (2026-11-22)

Fixed
- SortableList reads no token at load; StatusCardDialog floats on the elevated surface.

Added
- `TextInput`'s `hideLabel`.

## v0.2.0 (2026-11-22)

Added
- Motion tokens: durations, easings and springs, in CSS and as framer-motion recipes, with reduced motion; the
  checkable motion rules tested over every component.
- Density: `data-density="condensed"` moves the spacing, radius and body type scales one step tighter.
- `SortableList`: drag within and across lists by mouse, touch and keyboard.
- `StatusCard`, which morphs into its own dialog.
- A demo page for motion, density and drag, built in CI with the smoke app.

## v0.1.0 (2026-11-22)

The first release: the tokens and components taken out of mattquinn.ca into their own repository, as
`@levain/tokens` and `@levain/ui-react`. Next.js removed: `LevainProvider` supplies the link, image, current path and
theme state. MIT, with the DotMatrix5x7 glyphs (LGPL-3.0) in their own file and the Pagga letters (WTFPL) credited.
