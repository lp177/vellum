# Vellum

A small, framework-agnostic UI library (CSS + vanilla JS) that reproduces the look, feel and motion of the
Material Design "paper" elements (Polymer, 2014–2016) without Polymer: 2px paper corners, real elevation, ink ripples,
and the original component timings.

- **No runtime dependency.** Plain CSS and ES modules, about 7 kB gzip for each file. TypeScript declarations in
  `dist/vellum.d.ts`.
- **Themeable.** Every color, shadow included, derives from about 30 CSS variables per theme. The package ships
  light and dark themes; `golden-goose` is an example of a custom theme.
- **Native elements first.** Checkboxes, radios, switches, sliders and selects are real `<input>`/`<select>` elements.
  Dialogs are `<dialog>`. Forms, labels, keyboard input and screen readers work without JS. JS adds the ripple and
  a few behaviors: tabs, listbox, counters and validation, toast.
- **Motion on the compositor.** Transitions animate `transform`, `opacity` and `box-shadow` only. `prefers-reduced-motion`
  shortens every duration to 1 ms, and the ripple becomes a short flash.

The demo in `demo/` replicates the Polymer "Golden Goose" showcase element by element, with a menu of 33 themes, and
`demo/builder.html` is a theme builder: pick colors, see them live on the demo page, copy the CSS block.

**The repository is the site: nothing to build.** `demo/` is plain static files whose tags load, with relative URLs,
the built library committed in `dist/` (`vellum.css`, `vellum.js`, `fonts.css`) and the theme catalog in
`src/themes/` (plain ES modules). So it works from any static host, under any path; the root `index.html` leads to it.

- **GitHub Pages**: Settings → Pages → "Deploy from a branch" → `main`, folder `/ (root)`. The site is the whole
  repository; `.nojekyll` keeps GitHub from running Jekyll on it. The demo is at `…/demo/`.
- **GitLab Pages**, **https://vellum-a48496.gitlab.io** (members of the project only while it is private):
  `.gitlab-ci.yml`, job `pages`, copies `index.html`, `demo/`, `dist/` and `src/` to `public/` on every push to `main`.

The demo shows the library as last built: after a change under `src/`, `bin/dev build` and commit `dist/`. On the dev
server (`bin/dev up`) the sources are used instead, so edits show at once (`vite.config.js`).

`dist/vellum-demo.html` is the demo as a single self-contained file (without the builder).

## Install

The package is not published to a registry. Vendor it or install it from git:

```sh
npm install git+ssh://git@gitlab.com/claude177/vellum.git#v0.2.0
```

```js
import '@claude177/vellum/vellum.css'          // tokens + light + dark themes + all components
import '@claude177/vellum/fonts.css'           // optional: local Roboto (else falls back to Noto Sans / system-ui)
import '@claude177/vellum/themes/golden-goose.css' // optional extra theme
import { init, observe, toast, openDialog } from '@claude177/vellum'

init(document)             // static page: enhance everything once
// observe(document.body)  // or: also enhance components added later (MutationObserver)
```

Without a bundler, copy `dist/` and use `<link rel="stylesheet" href="vellum.css">` and
`<script type="module">import { init } from './vellum.js'; init(document)</script>`.

Add `class="v-app"` on `<body>` (or on the app root) for the background, text color, font and focus ring.

## Themes

A theme sets base variables only. `src/css/tokens.css` computes everything else from them: elevation shadows,
hover/pressed/selected layers, focus ring, disabled colors, tracks, scrim.

| Selector | Theme |
|---|---|
| (none) | light, or dark when the OS prefers dark |
| `data-theme="light"` | light |
| `data-theme="dark"` | dark |
| `data-theme="<name>"` | any theme file you load (`themes/<name>.css`) or write |

The attribute works on `<html>` or on any element, so a single panel can use another theme. Derived tokens are declared
again on every `[data-theme]` scope, so its shadows and states follow its own colors.

```js
import { setTheme } from '@claude177/vellum'
setTheme('dark')                   // on <html>
setTheme(null)                     // follow the OS again
setTheme('dark', panelElement)     // scoped
```

### Theme catalog

33 themes ship in `dist/themes/<id>.css` (each only sets the contract below; import the ones you offer):

| Group | Themes |
|---|---|
| Vellum | `light` (default), `dark` (default when the OS prefers dark) |
| PolymerThemes | `candy`, `citric-flames`, `classical`, `dark-side`, `denim`, `everest`, `gelati`, `golden-goose`, `ice`, `la-resistance`, `melon`, `seven-seas`, `sky`, `technology`, `the-times` |
| Classics | `solarized-light`, `solarized-dark`, `nord`, `nord-light`, `dracula`, `gruvbox-dark`, `gruvbox-light`, `monokai`, `one-dark`, `tokyo-night`, `catppuccin-latte`, `catppuccin-mocha`, `github-light`, `github-dark`, `sepia`, `high-contrast` |

The catalog itself is plain JS, for theme pickers and tooling:

```js
import { THEMES, themeCSS, deriveTheme, contrast } from '@claude177/vellum/themes/index.js'
THEMES.map((t) => [t.id, t.name, t.group, t.vars.primary])          // every theme with its full colors
deriveTheme({ bg: '#fafafa', text: '#222', primary: '#00796b', secondary: '#ff7043',
              success: '#43a047', info: '#0288d1', warning: '#ef6c00', error: '#d32f2f' })  // → the 38 contract values
themeCSS({ id: 'teal', vars })                                       // → '[data-theme="teal"] { --v-bg: …; … }'
```

`deriveTheme()` completes whatever a spec leaves out, as for the built-in themes: text on accents by contrast (white,
else a dark tint of the color), secondary text and neutral dividers mixed from text and paper, raised paper, toast,
focus ring, shadow strength by scheme. The accents as text (`*-fg`), the toast's action and derived secondary text are
moved toward the text color just enough to read at 4.5:1 (WCAG AA) where they land (`readable()`). The source of truth is `src/themes/` (`polymer.js` is generated by
`scripts/import-polymerthemes.mjs`, `classics.js` is written by hand); `scripts/gen-themes.mjs` writes the CSS files
(the build runs it, a test checks they are current).

The **theme builder** (`demo/builder.html`, on the Pages site) edits a spec with color pickers, shows each value as
fixed or *auto* (derived), the WCAG contrast of every text/background pair, previews the result on the whole demo
page, and gives the `[data-theme="…"] { … }` block to paste after `vellum.css`.

### Theme contract

To write a theme, copy `src/css/themes/light.css` under a new selector (`[data-theme="ocean"] { … }`) and change the values.
A test checks that every theme in `src/css/themes/` defines all of them.

| Variable | Role |
|---|---|
| `--v-color-scheme` | `light` or `dark` (native controls, scrollbars) |
| `--v-bg`, `--v-surface`, `--v-surface-raised` | page, cards, menus/raised buttons |
| `--v-text`, `--v-heading`, `--v-text-2` | body text, headings, secondary text |
| `--v-divider` | lines; also the neutral that disabled colors and tracks derive from |
| `--v-primary` / `--v-on-primary` | accent, and text on it |
| `--v-secondary`, `--v-success`, `--v-info`, `--v-warning`, `--v-error` (+ `--v-on-*`) | color variants |
| `--v-primary-fg`, `--v-secondary-fg`, `--v-success-fg`, `--v-info-fg`, `--v-warning-fg`, `--v-error-fg` | an accent used as text (links, flat buttons, labels, chips): readable at 4.5:1 on the page, paper, raised paper, a selection (hovered too) and its chip tint |
| `--v-toolbar` / `--v-on-toolbar` | app bar and `--primary` tabs |
| `--v-inverse` / `--v-on-inverse` / `--v-inverse-secondary` | toast, and its action |
| `--v-focus` | keyboard focus ring |
| `--v-shadow-rgb` | shadow color as `r g b` (e.g. `0 0 0`, or a tinted `20 10 40`) |
| `--v-shadow-key-alpha`, `--v-shadow-ambient-alpha`, `--v-shadow-umbra-alpha` | shadow strength (dark themes need more) |
| `--v-scrim-alpha` | dialog backdrop |
| `--v-ripple-alpha` | initial ink opacity (0.25 in paper-ripple) |

Useful derived tokens for your own CSS: `--v-elevation-0` … `--v-elevation-6` (2, 4, 6, 8, 16, 24 dp), `--v-hover`,
`--v-pressed`, `--v-selected`, `--v-focus-ring`, `--v-disabled-fg`, `--v-disabled-bg`, `--v-primary-soft`,
`--v-primary-strong`, and the motion tokens `--v-ease-*` and `--v-dur-*`.

## Components

Each CSS file in `src/css/components/` starts with its markup. Short version:

```html
<!-- buttons: flat by default; --raised; colors --primary --secondary --success --info --warning --error --link -->
<button class="v-button v-button--raised v-button--primary">Save</button>
<button class="v-button" aria-pressed="false" data-v-toggle>Bold</button>
<button class="v-fab" aria-label="Add"><svg class="v-icon" data-v-icon="edit"></svg></button>
<button class="v-icon-button" aria-label="Menu"><svg class="v-icon" data-v-icon="menu"></svg></button>

<!-- text field: placeholder=" " is required (CSS uses :placeholder-shown to float the label) -->
<label class="v-field">
  <input class="v-field__input" placeholder=" "><span class="v-field__label">Name</span><span class="v-field__line"></span>
</label>
<!-- with helper / error / counter: <div> + <label for>, so the helper text stays out of the accessible name -->
<div class="v-field">
  <input class="v-field__input" id="name" placeholder=" " maxlength="40" aria-describedby="name-meta">
  <label class="v-field__label" for="name">Name</label>
  <span class="v-field__line"></span>
  <span class="v-field__meta" id="name-meta"><span class="v-field__help">Helper</span>
    <span class="v-field__error">Required</span><span class="v-field__counter"></span></span>
</div>
<!-- also: <textarea class="v-field__input"> (autogrow), .v-field--no-float,
     data-v-auto-validate (validate while typing), validateField(el) -->

<!-- dropdown: a real <select>. Where the browser supports customizable <select> (appearance: base-select;
     Chromium 135+, Safari 27) its options open as a paper menu over the field, with the paper-menu-button motion;
     elsewhere (Firefox) the platform popup stays. .v-field--native opts out. The choice stays on one line, a
     longer one ending with an ellipsis; attachField gives the select a title with it in full ("Language: English"),
     unless it has its own. -->
<div class="v-field v-field--select">
  <select class="v-field__input" id="lang"><option>English</option><option>Français</option></select>
  <label class="v-field__label" for="lang">Language</label><span class="v-field__line"></span>
</div>

<label class="v-checkbox"><input type="checkbox" class="v-checkbox__input">
  <span class="v-checkbox__box"><span class="v-checkbox__ink"></span></span><span class="v-checkbox__label">Oxygen</span></label>
<label class="v-radio"><input type="radio" name="g" class="v-radio__input">
  <span class="v-radio__ring"><span class="v-radio__ink"></span></span><span class="v-radio__label">Argon</span></label>
<label class="v-switch"><input type="checkbox" role="switch" class="v-switch__input">
  <span class="v-switch__track"><span class="v-switch__thumb"><span class="v-switch__ink"></span></span></span>
  <span class="v-switch__label">Wi-Fi</span></label>

<div class="v-slider v-slider--pin"><input type="range" class="v-slider__input" aria-label="Volume">
  <span class="v-slider__pin"></span></div>

<div class="v-tabs" role="tablist"><button class="v-tab" aria-selected="true">One</button><button class="v-tab">Two</button></div>
<!-- navigation: links stay links; the clicked one is selected at once, before the page has loaded;
     the app confirms or corrects with nav.vSelect(index), -1 = none -->
<nav class="v-tabs v-tabs--nav"><a class="v-tab" href="/" aria-current="page">Home</a><a class="v-tab" href="/settings">Settings</a></nav>
<div class="v-menu v-menu--raised" role="listbox"><div class="v-item">Inbox</div><div class="v-item">Starred</div></div>

<header class="v-toolbar v-toolbar--raised"><span class="v-toolbar__title">Title</span></header>
<div class="v-card"><div class="v-card__header">Title</div><div class="v-card__content">…</div>
  <div class="v-card__actions"><button class="v-button">Share</button></div></div>
<span class="v-chip v-chip--primary">Live</span>
<div class="v-notice v-notice--warning">Budget not armed.</div>
<div class="v-table-wrap"><table class="v-table">…</table></div>

<div class="v-progress" style="--v-value:.4"></div>
<div class="v-progress v-progress--indeterminate" role="progressbar" aria-label="Loading"></div>
<span class="v-spinner is-active" aria-label="Loading"></span>

<dialog class="v-dialog" id="d"><h2 class="v-dialog__title">Delete?</h2><div class="v-dialog__content">…</div>
  <div class="v-dialog__buttons"><button class="v-button" data-v-dialog-close>Cancel</button>
    <button class="v-button v-button--primary" data-v-dialog-close="ok">Delete</button></div></dialog>
```

Elevation utilities: `.v-elevation-0` … `.v-elevation-6`, plus `.v-elevation-animated` to animate changes.
Typography classes: `.v-display`, `.v-headline`, `.v-title`, `.v-subhead`, `.v-body2`, `.v-body1`, `.v-caption`.

## JS API

| Function | Does |
|---|---|
| `init(root)` / `observe(root)` | enhance every component under `root`, once, or also later additions |
| `attachButton`, `attachIconButton`, `attachControl`, `attachSlider`, `attachField`, `attachTabs`, `attachMenu`, `attachSpinner` | enhance one element; idempotent; return a detach function (use them in framework `mounted`/`unmounted`) |
| `attachRipple(host, { center, circle, recenters })` | ink ripple on any element |
| `openDialog(dialog, { modal })` / `closeDialog(dialog, value)` | open, and close with the exit animation. Escape and backdrop clicks close it unless `data-v-modal` is set |
| `toast(text, { duration, action: { label, onClick }, capsule, copy })` / `hideToast()` | one reused `role=status` live region, appended to `<body>`; `copy` (true, or the string to copy) makes the text copy on click and adds a copy icon at the right |
| `copyText(text)` | clipboard write, textarea fallback outside secure contexts; resolves to `true` on success |
| `setProgress(el, value, secondary)` | 0–1 values, updates ARIA |
| `validateField(field)` / `refreshSlider(slider)` | re-check after programmatic changes |
| `icon(name)` / `fillIcon(svg)` / `ICONS` | inline Material icon paths (`<svg data-v-icon="name">`) |
| `setTheme(name, el)` | set or clear `data-theme` |

Events: `v-tab-change` (`detail.index`, -1 when nothing is selected) on `.v-tabs`, `v-select` on `.v-menu`.
`list.vSelect(i)` selects a tab from code (`-1`: none, the bar shrinks away).

## Develop

Toolchains run in containers (nothing is installed on the host):

```sh
bin/dev npm install
bin/dev up            # vite dev server on 127.0.0.1:8126 (loopback only); bin/dev down to stop
bin/dev test          # vitest (jsdom)
bin/dev build         # dist/vellum.{css,js}, dist/themes, dist/fonts.css, dist/vellum-demo.html
bin/dev npm run demo:single   # only the single-file demo (+ a page fragment in .cache/artifact/)
bin/dev npm run themes        # regenerate src/css/themes/*.css from the catalog (src/themes/)
bin/dev node scripts/import-polymerthemes.mjs   # re-import the PolymerThemes colors (network)
bin/e2e motion.mjs    # Playwright: slow-motion frame bursts of each interaction, in e2e/shots/
bin/e2e reference-motion.mjs   # the same study on the Polymer reference page (where the timings come from)
```

## Credits

The ripple physics, elevation values and component timings come from the Polymer paper elements (BSD); the
PolymerThemes colors from polymerthemes.com (BSD); the classic palettes from their authors' published definitions.
Roboto is under the SIL OFL. See `NOTICE`. Vellum is BSD-3-Clause.
