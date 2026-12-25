# ChibiCharla — Design Guidelines

**Document Version:** 1.1.0  
**Status:** Active  
**Author:** [FeithNoir](https://github.com/FeithNoir)

ChibiCharla is an Operate surface with a warm storybook café identity. The interface should stay readable on a phone in one hand and on a desktop creator desk. Brand lives in paper surfaces, espresso outlines, navy chrome, and the illustrated sprites.

## 1. Visual Identity

- Soft cream paper surfaces carry the workspace.
- Deep café navy anchors the top bar and active controls.
- Espresso ink outlines unify buttons, inputs, swatches, cards, and characters.
- Rounded system typography keeps copy friendly and avoids a runtime font CDN.
- The application icon is the honey-blonde chibi portrait with a navy maid headband on cream paper.

## 2. 60 / 30 / 10 Color System

Tokens live as CSS custom properties in `src/index.css`.

| Role | Share | Token | Hex | Usage |
| :--- | :--- | :--- | :--- | :--- |
| Dominant surface | 60% | `--papel` | `#FBF3E7` | Page and panel backgrounds |
| Surface shade | — | `--papel-sombra` | `#F4E3C8` | Idle tabs, recessed strips |
| Surface highlight | — | `--papel-claro` | `#FFFAF2` | Cards, inputs, D-pad buttons |
| Secondary chrome | 30% | `--marino` | `#303551` | Top bar, active tabs |
| Deep navy | — | `--marino-profundo` | `#23273E` | Overlay depth |
| Soft lavender | — | `--lavanda` | `#C1C4E8` | Selected cards, own bubbles |
| Primary ink | — | `--contorno` | `#3A2520` | Body copy and outlines |
| Secondary ink | — | `--contorno-suave` | `#784D46` | Labels and hints |
| Primary accent | 10% | `--mostaza` | `#E3A642` | Primary CTAs and focus rings |
| Online indicator | — | `--oliva` | `#78815A` | Presence cues |
| Secondary accent | — | `--morado` | `#755B85` | Randomize and expressive actions |

## 3. Typography and Focus

- Display: `ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", "Quicksand", "Nunito", system-ui, sans-serif`
- Body: `ui-rounded, "SF Pro Rounded", "Nunito", "Segoe UI Rounded", system-ui, sans-serif`
- Inputs stay at `16px` to avoid iOS Safari zoom.
- `:focus-visible` uses a `3px` mustard ring with `2px` offset.

## 4. Layout Policy

The shell is a zero-margin `100dvh` flex/grid layout. Spacing comes from `gap` and padding.

| Range | Composition |
| :--- | :--- |
| **Phone `< 640px`** | Stacked entry and creator, café stage on top, wardrobe below, stacked chat dock |
| **Tablet `>= 640px`** | Wider creator controls, horizontal chat dock |
| **Desktop `>= 1024px`** | Split creator and entry layouts, room hint in the top-right, D-pad hidden |

Reusable classes include `.cc-shell`, `.cc-topbar`, `.cc-btn-*`, `.cc-tab`, `.cc-card`, `.cc-input`, `.cc-swatch`, `.cc-dock`, `.cc-dpad-btn`, and `.cc-tool-chip`.

## 5. Screen Guidelines

### Entry

- Introduce the product with the three-mascot café showcase.
- Ask only for a room code. Character creation comes next.
- Keep the zero-persistence notice visible before the first action.

### Creator

- Live preview on one side, wardrobe on the other; stack on small screens.
- Tabs: Skin, Hair, Head, Eyes, Mouth, Dress, Top, Hands, Bottom, Tights, Shoes.
- When a dress is active, Top and Bottom explain that the dress replaced separates.
- Export writes a `2688 × 1512` PNG sheet. Photo booth captures a framed portrait.

### Café Room

- Walk by clicking the floor, using WASD / arrows, or the mobile D-pad.
- Speech bubbles sit above characters and stay readable in the viewport.
- Emotes, drinks, stamps, lo-fi music, outfit edits, and photo booth stay reachable from the dock or tool chips.
- Connection status must be visible. If the relay is down, the room says so and keeps retrying.

## 6. Recolor Palettes

Every palette keeps the original outlines. **Original** is always first.

- Skin: Original, Porcelain, Warm Peach, Honey, Golden Tan, Caramel, Cocoa, Espresso
- Hair: Original, Espresso, Chestnut, Honey Gold, Strawberry, Pearl Silver, Plum Mist, Matcha Sage, Midnight Navy, Ink Black
- Eyes: Original, Amber Tea, Chestnut, Berry Rose, Iris Violet, Window Sky, Matcha, Storm Slate
- Clothing, dress, head, hands, tights, shoes: Original, Lavender, Mustard, Oat Cream, Blush Rose, Terracotta, Olive, Soft Sage, Cafe Navy, Fig Plum, Cocoa, Ink Black

## 7. Touch, Motion, and Devices

- Design from `320px` phones through wide desktops with `100dvh`, `min-width: 0`, and truncation safeguards.
- Safe-area insets pad the top bar and dock.
- Coarse pointers keep interactive targets at least `44px`.
- `touch-action: manipulation` on controls; D-pad buttons use `touch-action: none` for press-and-hold walking.
- Reduced motion disables button transitions and tones down canvas idle motion.
- Optional Web Audio cues never block interaction.

## 8. Change Checklist

1. Keep the café palette and espresso outlines. Do not introduce a second visual language.
2. Check entry, creator, room, and photo booth at `320px`, `390px`, `768px`, and `1440px`.
3. Keep copy in English and specific: buttons name the action, errors name the recovery.
4. Recapture `docs/screenshots/` after a visible UI change.
