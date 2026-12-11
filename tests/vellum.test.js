import { describe, expect, it, vi, beforeEach } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { THEMES, CONTRACT, deriveTheme, themeCSS, slug, onColor, contrast, isDark, mix, readable } from '../src/themes/index.js'
import { themeFile } from '../scripts/gen-themes.mjs'
import { waveRadius, waveOpacity, outerOpacity } from '../src/js/ripple.js'
import { attachTabs, attachMenu, attachField, validateField, toast, hideToast, setProgress, attachSlider } from '../src/js/components.js'
import { icon } from '../src/js/icons.js'

describe('ripple physics (paper-ripple)', () => {
  it('grows fast then eases toward 1.1·min(diag, 300) + 5', () => {
    const w = 100, h = 40
    const R = Math.min(Math.hypot(w, h), 300) * 1.1 + 5
    expect(waveRadius(w, h, 0)).toBe(0)
    const early = waveRadius(w, h, 0.05), later = waveRadius(w, h, 0.3)
    expect(early).toBeGreaterThan(0)
    expect(later).toBeGreaterThan(early)
    expect(waveRadius(w, h, 5)).toBeCloseTo(R, 3)
  })
  it('caps the radius for large surfaces (MAX_RADIUS 300)', () => {
    expect(waveRadius(2000, 2000, 10)).toBeCloseTo(300 * 1.1 + 5, 3)
  })
  it('keeps opacity while held, decays 0.8/s after release; background follows at 0.3/s', () => {
    expect(waveOpacity(0.25, 0, false)).toBe(0.25)
    expect(waveOpacity(0.25, 0.1, true)).toBeCloseTo(0.17, 5)
    expect(waveOpacity(0.25, 1, true)).toBe(0)
    expect(outerOpacity(0.1, 0.25)).toBeCloseTo(0.03, 5)
    expect(outerOpacity(2, 0.1)).toBe(0.1) // capped by the wave
  })
})

describe('tabs', () => {
  let list
  beforeEach(() => {
    document.body.innerHTML = `<div class="v-tabs"><button class="v-tab" aria-selected="true">A</button><button class="v-tab">B</button><button class="v-tab" disabled>C</button><button class="v-tab">D</button></div>`
    list = document.querySelector('.v-tabs')
    attachTabs(list)
  })
  it('sets roles, roving tabindex and a selection bar', () => {
    expect(list.getAttribute('role')).toBe('tablist')
    const t = [...list.querySelectorAll('.v-tab')]
    expect(t.map((x) => x.tabIndex)).toEqual([0, -1, -1, -1])
    expect(list.querySelector('.v-tabs__bar')).not.toBeNull()
  })
  it('arrows skip disabled tabs, wrap around, and emit v-tab-change', () => {
    const t = [...list.querySelectorAll('.v-tab')]
    const seen = []
    list.addEventListener('v-tab-change', (e) => seen.push(e.detail.index))
    t[0].focus()
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(t[1])
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(t[3]) // C is disabled
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(t[0])
    expect(seen).toEqual([1, 3, 0])
    expect(t[0].getAttribute('aria-selected')).toBe('true')
  })
  it('is idempotent', () => {
    attachTabs(list)
    expect(list.querySelectorAll('.v-tabs__bar').length).toBe(1)
  })
})

describe('navigation tabs (.v-tabs--nav)', () => {
  it('marks the clicked link at once, keeps links as links, and follows vSelect (-1 = none)', () => {
    document.body.innerHTML = `<nav class="v-tabs v-tabs--nav"><a class="v-tab" href="#a" aria-current="page">A</a><a class="v-tab" href="#b">B</a></nav>`
    const list = document.querySelector('nav'); attachTabs(list)
    const [a, b] = [...list.querySelectorAll('.v-tab')]
    expect(list.getAttribute('role')).toBeNull()
    expect(a.hasAttribute('tabindex') || b.hasAttribute('role')).toBe(false)
    expect(a.hasAttribute('data-selected')).toBe(true)
    const seen = []
    list.addEventListener('v-tab-change', (e) => seen.push(e.detail.index))
    b.addEventListener('click', (e) => e.preventDefault()) // the app's router would take over here
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
    expect(b.hasAttribute('data-selected') && !a.hasAttribute('data-selected')).toBe(true)
    a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ctrlKey: true }))
    expect(b.hasAttribute('data-selected')).toBe(true) // ctrl+click opens elsewhere: no change here
    b.className = 'v-tab' // a framework re-rendering the link's class
    b.removeAttribute('data-selected')
    list.vSelect(1)
    expect(b.hasAttribute('data-selected')).toBe(true)
    list.vSelect(-1)
    expect(list.querySelectorAll('[data-selected]').length).toBe(0)
    expect(seen).toEqual([1, -1])
  })

  it('places the bar in pixels from the start of the tabs, also when they scroll past the visible width', () => {
    // 300 px visible, three tabs of 200 px: the bar (width 100 %) is as wide as the visible part, not as the tabs.
    document.body.innerHTML = `<nav class="v-tabs v-tabs--nav v-tabs--scrollable v-tabs--no-slide"><a class="v-tab" href="#a">A</a><a class="v-tab" href="#b">B</a><a class="v-tab" href="#c" aria-current="page">C</a><span class="v-tabs__bar"></span></nav>`
    const list = document.querySelector('nav')
    const box = (el, props) => { for (const [k, v] of Object.entries(props)) Object.defineProperty(el, k, { value: v, configurable: true }) }
    const [, , c] = [...list.querySelectorAll('.v-tab')]
    box(list, { scrollWidth: 600, clientWidth: 300 })
    list.querySelectorAll('.v-tab').forEach((t, i) => box(t, { offsetLeft: i * 200, offsetWidth: 200 }))
    box(list.querySelector('.v-tabs__bar'), { offsetWidth: 300 })
    const placed = () => {
      const [, left, scale] = list.querySelector('.v-tabs__bar').style.transform.match(/^translateX\((-?[\d.]+)px\) scaleX\(([\d.]+)\)$/) ?? []
      return [Number(left), Math.round(Number(scale) * 300)]
    }
    attachTabs(list)
    expect(placed()).toEqual([400, 200])
    list.vSelect(0)
    expect(placed()).toEqual([0, 200])
    list.vSelect(2)
    // The web fonts widen the tab: the app confirms the same tab again, and the bar follows.
    box(c, { offsetLeft: 400, offsetWidth: 230 })
    list.vSelect(2)
    expect(placed()).toEqual([400, 230])
  })
})

describe('menu / listbox', () => {
  it('single select: click selects one; keyboard moves focus; typeahead', () => {
    document.body.innerHTML = `<div class="v-menu" role="listbox"><div class="v-item">Inbox</div><div class="v-item">Starred</div><div class="v-item" aria-disabled="true">Sent</div><div class="v-item">Drafts</div></div>`
    const m = document.querySelector('.v-menu'); attachMenu(m)
    const it = [...m.querySelectorAll('.v-item')]
    it[1].click()
    expect(it.map((x) => x.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false'])
    it[1].focus()
    m.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(document.activeElement).toBe(it[3]) // skips the disabled one
    m.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', bubbles: true }))
    expect(document.activeElement).toBe(it[0])
  })
  it('multi select toggles independently', () => {
    document.body.innerHTML = `<div class="v-menu" role="listbox" aria-multiselectable="true"><div class="v-item">Bold</div><div class="v-item">Italic</div></div>`
    const m = document.querySelector('.v-menu'); attachMenu(m)
    const it = [...m.querySelectorAll('.v-item')]
    it[0].click(); it[1].click(); it[0].click()
    expect(it.map((x) => x.getAttribute('aria-selected'))).toEqual(['false', 'true'])
  })
})

describe('text field', () => {
  it('counts characters against maxlength and validates with native constraints', () => {
    document.body.innerHTML = `<label class="v-field" data-v-auto-validate><input class="v-field__input" placeholder=" " maxlength="10" pattern="[a-z]*"><span class="v-field__label">x</span><span class="v-field__line"></span><span class="v-field__meta"><span class="v-field__error"></span><span class="v-field__counter"></span></span></label>`
    const f = document.querySelector('.v-field'), input = f.querySelector('input')
    attachField(f)
    expect(f.querySelector('.v-field__counter').textContent).toBe('0/10')
    input.value = 'abc'; input.dispatchEvent(new Event('input'))
    expect(f.querySelector('.v-field__counter').textContent).toBe('3/10')
    expect(f.classList.contains('is-invalid')).toBe(false)
    input.value = 'ab1'; input.dispatchEvent(new Event('input'))
    expect(f.classList.contains('is-invalid')).toBe(true)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    input.value = 'ok'; expect(validateField(f)).toBe(true)
  })
  it("titles a select with its label and full choice, kept current, never over the author's own title", () => {
    document.body.innerHTML = `<div class="v-field v-field--select"><select class="v-field__input" id="l"><option>Auto (the answer's language)</option><option value="en">English</option></select><label class="v-field__label" for="l">Mail and
      notification in</label><span class="v-field__line"></span></div>
      <div class="v-field v-field--select v-field--no-float"><select class="v-field__input" aria-label="Sort"><option>Newest</option></select><span class="v-field__line"></span></div>
      <label class="v-field v-field--select"><select class="v-field__input" title="Mine"><option>A</option></select><span class="v-field__label">B</span></label>`
    const [f, g, h] = document.querySelectorAll('.v-field'), s = f.querySelector('select')
    const detach = attachField(f); attachField(g); attachField(h)
    expect(s.title).toBe("Mail and notification in: Auto (the answer's language)")
    s.value = 'en'; s.dispatchEvent(new Event('pointerover')) // set by a framework: no change event
    expect(s.title).toBe('Mail and notification in: English')
    s.options[1].textContent = 'Anglais'; s.dispatchEvent(new Event('change'))
    expect(s.title).toBe('Mail and notification in: Anglais')
    expect(g.querySelector('select').title).toBe('Sort: Newest')
    expect(h.querySelector('select').title).toBe('Mine')
    detach()
    expect(s.hasAttribute('title')).toBe(false)
  })
})

describe('slider', () => {
  it('exposes the fill percentage and the ring state at the minimum', () => {
    document.body.innerHTML = `<div class="v-slider"><input type="range" class="v-slider__input" min="0" max="200" value="50"></div>`
    const w = document.querySelector('.v-slider'); attachSlider(w)
    expect(w.style.getPropertyValue('--v-pct')).toBe('25.000%')
    const input = w.querySelector('input'); input.value = '0'; input.dispatchEvent(new Event('input'))
    expect(w.classList.contains('is-min')).toBe(true)
  })
})

describe('toast and progress', () => {
  it('opens, then hides after its duration; one live region is reused', () => {
    vi.useFakeTimers()
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0 })
    toast('Saved', { duration: 1000 })
    toast('Saved again', { duration: 1000 })
    const els = document.querySelectorAll('.v-toast')
    expect(els.length).toBe(1)
    expect(els[0].getAttribute('aria-live')).toBe('polite')
    expect(els[0].classList.contains('is-open')).toBe(true)
    expect(els[0].textContent).toBe('Saved again')
    vi.advanceTimersByTime(1100)
    expect(els[0].classList.contains('is-open')).toBe(false)
    raf.mockRestore(); vi.useRealTimers(); hideToast()
  })
  it('copy: the text and a copy icon copy the message, the toast stays open', async () => {
    const write = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true })
    toast('Key FAILED: 403', { duration: 0, copy: 'Key FAILED: 403 full body' })
    const el = document.querySelector('.v-toast'), b = el.querySelector('.v-toast__copy')
    expect(b.getAttribute('aria-label')).toBe('Copy')
    el.querySelector('.v-toast__text').click(); await Promise.resolve(); await Promise.resolve()
    expect(write).toHaveBeenCalledWith('Key FAILED: 403 full body')
    expect(b.getAttribute('aria-label')).toBe('Copied')
    toast('Plain')
    expect(document.querySelector('.v-toast__copy')).toBe(null)
    hideToast()
  })
  it('clamps progress values and keeps aria-valuenow', () => {
    const el = document.createElement('div')
    setProgress(el, 1.4, -1)
    expect(el.style.getPropertyValue('--v-value')).toBe('1')
    expect(el.style.getPropertyValue('--v-secondary-value')).toBe('0')
    expect(el.getAttribute('aria-valuenow')).toBe('100')
  })
})

describe('icons & themes', () => {
  it('renders known icons, nothing for unknown ones', () => {
    expect(icon('menu')).toContain('<path d="M3 18h18')
    expect(icon('nope')).toBe('')
  })
  it('light theme defaults have zero specificity so any [data-theme] wins', () => {
    const css = readFileSync('src/css/themes/light.css', 'utf8')
    expect(css).toMatch(/:where\(:root\), \[data-theme="light"\]/)
    const dark = readFileSync('src/css/themes/dark.css', 'utf8')
    expect(dark).toMatch(/:root:not\(\[data-theme\]\)/)
  })
  it('selects get a paper menu only where customizable <select> exists, with an opt-out', () => {
    const css = readFileSync('src/css/components/field.css', 'utf8')
    expect(css).toMatch(/@supports \(appearance: base-select\)/)
    expect(css).toMatch(/\.v-field--select:not\(\.v-field--native\) \.v-field__input::picker\(select\)/)
  })
  it('every theme defines the full base contract', () => {
    const contract = [...readFileSync('src/css/themes/light.css', 'utf8').matchAll(/(--v-[a-z0-9-]+):/g)].map((m) => m[1])
    expect(contract.length).toBe(CONTRACT.length)
    for (const file of readdirSync('src/css/themes')) {
      const css = readFileSync(`src/css/themes/${file}`, 'utf8')
      for (const v of contract) expect(css, `${file} misses ${v}`).toContain(v + ':')
    }
  })
  it('theme CSS files are generated from the catalog and up to date', () => {
    for (const t of THEMES) expect(readFileSync(`src/css/themes/${t.id}.css`, 'utf8'), `${t.id}: run scripts/gen-themes.mjs`).toBe(themeFile(t))
    expect(readdirSync('src/css/themes').length).toBe(THEMES.length)
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length)
  })
})

describe('theme derivation', () => {
  it('completes a partial spec and keeps explicit values', () => {
    const t = deriveTheme({ bg: '#fafafa', text: '#222', primary: '#3f51b5', secondary: '#ff4081', success: '#43a047',
      info: '#0288d1', warning: '#ef6c00', error: '#d32f2f', 'on-error': '#000' })
    expect(Object.keys(t)).toEqual(CONTRACT)
    expect(t['color-scheme']).toBe('light')
    expect(t['on-error']).toBe('#000000')
    expect(t.toolbar).toBe('#3f51b5')
    expect(() => deriveTheme({ bg: '#000' })).toThrow(/text/)
  })
  it('picks readable on-colors and flags dark backgrounds', () => {
    expect(onColor('#3f51b5')).toBe('#ffffff')
    expect(contrast(onColor('#ffeb3b'), '#ffeb3b')).toBeGreaterThan(4.5)
    expect(isDark('#2b2b2b')).toBe(true)
    expect(isDark('#fbe995')).toBe(false)
    expect(contrast('#000', '#fff')).toBeCloseTo(21, 5)
  })
  it('moves a color toward another just enough to read', () => {
    const c = readable('#7986cb', '#ffffff', ['#424242', '#4a4a4a'])
    expect(contrast(c, '#4a4a4a')).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c, '#4a4a4a')).toBeLessThan(4.7)                                    // no further than needed
    expect(readable('#3f51b5', '#212121', ['#ffffff'])).toBe('#3f51b5')                 // already readable: unchanged
    expect(contrast(readable('#cccccc', '#dddddd', ['#ffffff']), '#ffffff')).toBeGreaterThanOrEqual(4.5)   // past it, to black
  })
  it('makes accents as text, the toast action and secondary text read at 4.5:1 wherever the palette allows', () => {
    const worst = (c, gs) => Math.min(...gs.map((g) => contrast(c, g)))
    const accents = ['primary', 'secondary', 'success', 'info', 'warning', 'error']
    for (const { id, spec, vars: v } of THEMES) {
      const paper = [v.bg, v.surface, v['surface-raised']]
      const grounds = [...paper, mix(v.primary, v.surface, 0.12), mix(v.primary, v.bg, 0.12), mix(v.text, mix(v.primary, v.surface, 0.12), 0.06)]
      // a palette whose own text is faint on its grounds (gelati) has grounds no accent can read on either
      const textReads = worst(v.text, grounds) >= 4.5
      for (const a of accents) {
        if (textReads) expect(worst(v[`${a}-fg`], [...grounds, mix(v[a], v.surface, 0.12)]), `${id} ${a}-fg`).toBeGreaterThanOrEqual(4.5)
      }
      if (textReads && !('text-2' in spec)) expect(worst(v['text-2'], paper), `${id} text-2`).toBeGreaterThanOrEqual(4.5)
      if (contrast(v['on-inverse'], v.inverse) >= 4.5) expect(contrast(v['inverse-secondary'], v.inverse), `${id} toast action`).toBeGreaterThanOrEqual(4.5)
    }
    for (const id of ['light', 'dark']) {
      const v = THEMES.find((t) => t.id === id).vars
      expect(worst(v['text-2'], [v.bg, v.surface, v['surface-raised']]), `${id} text-2`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('turns a name into a theme id', () => {
    expect(slug('Ångström Blue 2')).toBe('angstrom-blue-2')
    expect(themeCSS({ id: 'x', vars: THEMES[0].vars })).toMatch(/^\[data-theme="x"\] \{\n  --v-color-scheme: light;/)
  })
})
