# ChibiCharla — Design System & UX Specification

## 1. Aesthetic Direction

**ChibiCharla** embraces a **warm sunlit storybook café** aesthetic inspired by illustrated wood-paneled tea rooms and cozy hand-inked chibi art:
- Soft cream paper surfaces carry the workspace without harsh white glare.
- Deep café navy anchors navigation chrome and active controls.
- Espresso ink outlines unify every button, input, swatch, card, and sprite character into a single illustrated world.
- Rounded system typography keeps copy friendly, legible, and fast to load with zero external font CDN requests.

---

## 2. Color System (60 / 30 / 10 Balance)

All colors are defined as semantic CSS custom properties in `src/index.css`:

| Role | Share | Token | Hex | Usage |
| :--- | :--- | :--- | :--- | :--- |
| Dominant surface | 60% | `--papel` | `#FBF3E7` | Primary page & panel backgrounds |
| Surface shade | — | `--papel-sombra` | `#F4E3C8` | Idle tabs, soft secondary buttons, recessed strips |
| Surface highlight | — | `--papel-claro` | `#FFFAF2` | Wardobe cards, inputs, floating D-pad buttons |
| Secondary chrome | 30% | `--marino` | `#303551` | Top navigation bar, active category tab |
| Deep navy | — | `--marino-profundo` | `#23273E` | Subtle chrome depth & contrast |
| Soft lavender | — | `--lavanda` | `#C1C4E8` | Selected card wash, own speech bubbles, D-pad press state |
| Lavender shade | — | `--lavanda-sombra` | `#9EA3D6` | Borders & accents on lavender bubbles |
| Primary ink | — | `--contorno` | `#3A2520` | Body copy, primary outlines, active swatch ring |
| Secondary ink | — | `--contorno-suave` | `#784D46` | Supporting labels, hints, scrollbar thumb |
| Primary accent | 10% | `--mostaza` | `#E3A642` | Primary CTAs, focus-visible rings |
| Accent shadow | — | `--mostaza-sombra` | `#C4823A` | Tactile 3D button press shadow, selected card border |
| Online indicator | — | `--oliva` | `#78815A` | Quiet presence cues & earthy accents |
| Secondary accent | — | `--morado` | `#755B85` | Special actions (Randomize / Expressive triggers) |
| Warm blush | — | `--rubor` | `#F3A299` | Soft decorative warmth |

---

## 3. Typography & Focus Standards

- **Display stack (`--font-display`):** `ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", "Quicksand", "Nunito", system-ui, -apple-system, sans-serif`
- **Body stack (`--font-body`):** `ui-rounded, "SF Pro Rounded", "Nunito", "Segoe UI Rounded", system-ui, -apple-system, sans-serif`
- **Mono stack (`--font-mono`):** `ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace`
- **Input legibility rule:** All `input`, `textarea`, and `select` elements enforce `font-size: 16px` globally to eliminate automatic viewport zoom on iOS Safari.
- **Keyboard focus:** `:focus-visible` renders a crisp `3px solid var(--mostaza)` ring with `2px` offset for clear contrast on both navy and paper surfaces.

---

## 4. Layout Philosophy & Reusable CSS Layer

The interface uses a **zero-margin, `100dvh` flex/grid shell** built on reusable `@layer components` classes in `src/index.css` alongside Tailwind v4 utilities:

- `.cc-shell` — Full-viewport (`100dvh`, `overflow: hidden`) column container preventing accidental outer scrollbars.
- `.cc-topbar` — Sticky café navy header respecting top/left/right safe-area insets.
- `.cc-brand` — Compact rounded wordmark that never wraps or shrinks.
- `.cc-btn` / `.chibi-btn` — Base tactile button behavior with crisp `-1px` hover lift and `+1px` active press.
- `.cc-btn-primary` — Mustard CTA with espresso border and tactile bottom shadow (`min-height: 44px`).
- `.cc-btn-accent` / `.cc-btn-soft` / `.cc-btn-ghost` / `.cc-btn-icon` — Secondary hierarchy variants.
- `.cc-tab`, `.cc-tab-active`, `.cc-tab-idle` — Horizontally scrollable category selector pills.
- `.cc-card`, `.cc-card-selected`, `.cc-card-idle` — Wardrobe thumbnail cards with flex centering and soft borders.
- `.cc-input` — Warm cream text field (`min-height: 44px`, `16px` text).
- `.cc-swatch`, `.cc-swatch-active` — Circular chromatic color buttons with active ring & contrast checkmark.
- `.cc-dock` — Responsive bottom chat composer bar (stacked on narrow mobile, horizontal row at `>= 640px`).
- `.cc-dpad-btn` — Translucent touch movement controls shown on mobile/tablet (`lg:hidden`).
- `.cc-scroll` / `.chibi-scroll` — Slim warm-toned scrollbars with `overscroll-behavior: contain` and momentum scrolling.

---

## 5. Screen Flows & UX

### 5.1 Entry Screen (`src/App.tsx`)
- Warm paper canvas introducing **ChibiCharla** with a **3-mascot live showcase**:
  - **Left:** Cozy Hoodie casual outfit (`top-2` + separates)
  - **Center:** Café Maid outfit (`head-1`, `top-3`, `bottom-3`)
  - **Right:** Summer Dress outfit (`head-2`, `dress-1`, `hands-2`)
- Compact nickname and optional room code entry (defaults to `CAFE-1`) leading directly into character creation or quick room entry with zero login walls.

### 5.2 Character Creator Studio (`src/character-creator-ui/CharacterCreator.tsx`)
- **Responsive split layout:** Live animated chibi stage on one side, tabbed wardrobe & chromatic controls on the other.
- **Layer tabs:** `Skin`, `Hair`, `Head`, `Eyes`, `Mouth`, `Dress` (`onepiece`), `Top`, `Hands`, `Bottom`, `Shoes`.
- **Smart conflict feedback:** When a `Dress` (`onepiece`) is equipped, the `Top` and `Bottom` tabs display a subtle hint (`Dress active · tap to switch back`) and suppress their active card highlight so state is unambiguous.
- **Live color swatch strip:** Appears directly beneath tabs for every recolorable slot (full-card grid for `Skin`). Selected dark swatches (`#2B2B30`, `#384468`, `#373F63`, `#4A3128`, `#633C29`, `#6B493A`, `#6D5278`, `#6E4530`, `#5A6778`, `#755B94`) render a light cream (`#FBF3E7`) checkmark for clear contrast.
- **Baked sheet controls:** Randomize look, quick animation state preview (`idle`, `walk`, `wave`, `celebrate`, `sit`), live layer count badge, and **2688 × 1512 PNG export** for portable use in *Woodheart Café*.

### 5.3 Live Café Hangout Room (`src/room-multiplayer/ChatRoom.tsx`)
- Full-bleed illustrated café canvas with normalized `16:9` perspective floor anchoring.
- **Movement:** Click/tap anywhere on the honey-oak floor, keyboard (`WASD` / Arrow keys), or the compact mobile virtual D-pad (`lg:hidden`).
- **Speech bubbles:** Appear directly above characters, scaled smoothly to stay readable inside the viewport, with duration proportional to length (`5 s + 40 ms/char`, max `12 s`).
- **Emotes:** `wave`, `celebrate`, `sit`, and `stand` accessible from the compact room dock.
- **Ephemeral chat log drawer:** Collapsible history panel for catching up without cluttering the live scene.
- **Live outfit swaps:** Players can jump back into the Creator to tweak outfits or colors and broadcast updates seamlessly (subject to the 2-second look-swap cooldown).

---

## 6. Curated Recoloring Palettes

Every palette keeps the character's original hand-inked outlines intact, with **Original** always offered first to bypass recoloring entirely:

- **Skin (`SKIN_PALETTES`):** Original, Porcelain, Warm Peach, Honey, Golden Tan, Caramel, Cocoa, Espresso.
- **Hair (`HAIR_PALETTES`):** Original, Espresso, Chestnut, Honey Gold, Strawberry, Pearl Silver, Plum Mist, Matcha Sage, Midnight Navy, **Ink Black (`#2B2B30`)**.
- **Eyes (`EYE_PALETTES`):** Original, Amber Tea, Chestnut, Berry Rose, Iris Violet, Window Sky, Matcha, Storm Slate *(preserves sclera & specular dots)*.
- **Clothing / Dress / Head / Hands / Shoes (`CLOTHING_PALETTES`):** Original, Lavender, Mustard, Oat Cream, Blush Rose, Terracotta, Olive, Soft Sage, Cafe Navy, Fig Plum, Cocoa, **Ink Black (`#2B2B30`)**.

`Ink Black` uses a soft deep charcoal (`#2B2B30`, target lightness `0.21–0.22`, saturation `0.08`) rather than `#000000` so hand-drawn line art, garment folds, and hair specular highlights remain crisply legible.

---

## 7. Responsive Design, Touch & Accessibility

- **Viewport coverage:** Designed cleanly from `320px` narrow phones through tablets and wide desktops using `100dvh`, `max-width: 100vw`, `min-width: 0` flex children, and `truncate` safeguards to prevent clipping or horizontal overflow.
- **Notched device safe areas:** `--safe-top`, `--safe-bottom`, `--safe-left`, and `--safe-right` pad `.cc-topbar` and `.cc-dock` automatically using `env(safe-area-inset-*)`.
- **Touch targets (`@media (pointer: coarse)`):** Enforces `>= 44px` minimum height/width on ghost buttons, accent buttons, icon buttons, tabs, primary CTAs, D-pad buttons, and color swatches (`2.75rem`).
- **Scroll & gesture hygiene:** `touch-action: manipulation` suppresses double-tap zoom delays; `touch-action: none` on D-pad buttons enables uninterrupted press-and-hold walking; `overscroll-behavior: contain` prevents rubber-band pull-to-refresh inside wardrobe lists.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` disables button/swatch transitions in CSS and tones down decorative canvas motion.
- **Optional audio cues:** Lightweight Web Audio pops/chimes enhance selection feedback without blocking interaction or requiring media asset downloads.
