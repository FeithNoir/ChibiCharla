# ChibiCharla — Application Architecture

## 1. Overview & Zero-Persistence Guarantee

**ChibiCharla** is an ephemeral layered chibi character creator and live 2D café hangout room built with **React 19**, **Vite**, **TypeScript**, **Tailwind CSS v4**, **Express**, **WebSockets (`ws`)**, and **Zod**.

The application enforces a **strict zero-persistence architecture**:
- No database, no filesystem writes for user data, no cookies, no `localStorage`, and no `IndexedDB`.
- All rooms, player snapshots, nicknames, and active appearances live strictly in memory inside `server.ts`.
- When the last participant leaves a room, the room entry is immediately deleted from the server's `rooms` map.
- Chat history exists only as a transient in-memory buffer on connected clients and disappears on reload or exit.
- Only compact, versioned JSON appearance IDs (never raster PNGs) cross the network.

---

## 2. Module & Directory Structure

The codebase separates portable character logic from multiplayer networking and UI screens so `character-core` and `character-creator-ui` can be reused directly inside external 2D games (such as *Woodheart Café*):

```text
/
├── server.ts                              # Express static/SPA host + /ws WebSocket relay
├── docs/
│   ├── files/
│   │   ├── architecture.md                # This document
│   │   └── design.md                      # Visual & UX design specification
│   └── screenshot/                        # Reserved for UI & sprite verification captures
├── public/assets/
│   ├── aistudio/                          # Untouched source uploads
│   ├── base-female/                       # Body base sprite sheet (1)
│   ├── underwear-top/                     # Internal safety top (1)
│   ├── underwear-bottom/                  # Internal safety bottom (1)
│   ├── female-eyes/                       # Eye sheets (3)
│   ├── mouths/                            # Mouth sheets (2)
│   ├── female-hairstyles/                 # Hair sheets (4: hair-1, hair-2, hair-3, hair-5)
│   ├── head/                              # Headwear sheets (2: head-1, head-2)
│   ├── tops/                              # Top sheets (3: top-1..3)
│   ├── one-piece/                         # Full dress sheets (1: dress-1)
│   ├── hands/                             # Hand/wrist accessory sheets (2: hands-1, hands-2)
│   ├── bottom/                            # Bottom sheets (3: bottom-1..3)
│   └── shoes/                             # Footwear sheets (2: shoes-1, shoes-2)
└── src/
    ├── App.tsx                            # Root flow orchestrator (entry -> creator -> room)
    ├── index.css                          # Tailwind v4 entry, CSS tokens, reusable .cc-* classes
    ├── main.tsx                           # React bootstrap
    ├── character-core/                    # Portable, framework-agnostic character engine
    │   ├── index.ts                       # Public barrel export
    │   ├── models/types.ts                # Layer categories, Z-order, grid specs, JSON schemas
    │   ├── manifest/manifest.ts           # Item registry (25 real RGBA sheets) + Zod validation
    │   ├── palette/color-palettes.ts      # Curated café recoloring palettes (incl. Ink Black)
    │   ├── rules/wardrobe-rules.ts        # Wardrobe rules engine (R1–R10) & conflict handling
    │   ├── animation/animation-clock.ts   # Deterministic frame stepping for 6×4 animation rows
    │   ├── assets/
    │   │   ├── real-base-anchors.ts       # Logical anchor points aligned to real PNGs
    │   │   ├── sheet-image-loader.ts      # Async image loader with in-memory canvas normalization
    │   │   └── procedural-sheets.ts       # Fallback procedural canvas generator
    │   └── compose/
    │       ├── color-recolor.ts           # Allocation-free selective HSL pixel recoloring
    │       └── sheet-baker.ts             # Layer compositing, half/full baking, LRU caching
    ├── character-creator-ui/
    │   └── CharacterCreator.tsx           # Decoupled split-view creator UI + PNG export
    ├── room-multiplayer/
    │   ├── ChatRoom.tsx                   # Canvas hangout room, bubbles, log drawer, mobile D-pad
    │   └── room-config.ts                 # Normalized walkable floor polygon & cover/fit viewport
    ├── realtime/
    │   ├── protocol.ts                    # Shared Zod schemas, protocol v1 types & constants
    │   └── transport.ts                   # WebSocket client wrapper with reconnect backoff
    ├── diagnostics/
    │   └── DiagOverlay.tsx                # Opt-in live telemetry overlay (?diag=1)
    └── shared/ui/
        └── sound-fx.ts                    # Lightweight synthesized Web Audio chimes
```

### Portability Boundary
`src/character-core/` and `src/character-creator-ui/` have zero dependency on Express, WebSockets, room configuration, or app routing. Any host application can mount `<CharacterCreator />` and invoke `bakeCharacterSheet()` with `FULL_SHEET_SPEC` (`2688×1512`) or `HALF_SHEET_SPEC` (`1344×756`).

---

## 3. Asset Organization & Fallback Strategy

### Sprite Sheet Grid Contract
All 25 character sprite sheets share a uniform **6 columns × 4 rows** RGBA PNG grid:

| Spec | Sheet Size | Frame Size | Foot Baseline (`footOffsetY`) | Primary Use |
| :--- | :--- | :--- | :--- | :--- |
| `FULL_SHEET_SPEC` | `2688 × 1512` | `448 × 378` | `364` | Creator export contract (*Woodheart Café*) |
| `HALF_SHEET_SPEC` | `1344 × 756` | `224 × 189` | `182` | Live café room & mobile memory savings |

### Current Asset Inventory (25 Real RGBA Sprite Sheets)
- **Internal fixed layers (3):** `base-female/base-sprite-sheet.png`, `underwear-top/underwear-top-1-sprite-sheet.png`, `underwear-bottom/underwear-bottom-1-sprite-sheet.png`
- **Hair (4):** `hair-1` (Honey Blonde), `hair-2` (Silver Bob), `hair-3` (Violet Ponytail), `hair-5` (Long Waves)
- **Headwear (2):** `head-1` (Maid Headband), `head-2` (Summer Sun Hat)
- **Eyes (3):** `eyes-1` (Warm Amber), `eyes-2` (Rose Brown), `eyes-3` (Starlight Violet)
- **Mouths (2):** `mouth-1` (Warm Smile), `mouth-2` (Sharp Grin — fitted via `frameTransform: { scale: 0.44, offsetY: 8 }`)
- **One-Piece Dresses (1):** `dress-1` (Halter Sundress — occupies both `top` and `bottom` visually)
- **Tops (3):** `top-1` (Lavender Blouse), `top-2` (Mustard Hoodie), `top-3` (Café Maid Top)
- **Hands (2):** `hands-1` (Ruffled Cuffs), `hands-2` (Long Gloves)
- **Bottoms (3):** `bottom-1` (Pleated Skirt), `bottom-2` (Cargo Pants), `bottom-3` (Café Maid Skirt)
- **Shoes (2):** `shoes-1` (Navy Sneakers), `shoes-2` (Chestnut Boots)

### Asset Serving & Graceful Fallback
1. `server.ts` mounts `express.static(publicDir, { maxAge: '1h' })` before the Vite/SPA fallback so `/assets/**` always serves genuine `image/png` binaries.
2. Original uploads inside `/public/assets/aistudio/` remain untouched.
3. If any external PNG fails to load, `sheet-image-loader.ts` transparently falls back to `procedural-sheets.ts`, guaranteeing zero blank characters or broken frames.
4. Optional per-item `frameTransform` (`scale`, `offsetX`, `offsetY`) lets oversized sheets (such as `mouth-2`) fit cleanly inside logical `448×378` frame coordinates strictly in memory without mutating source PNGs.

---

## 4. Layering, Wardrobe Rules & Selective Recoloring

### Z-Order (`LAYER_ORDER`)
Z-indices are spaced by increments of `10` (with intermediates at `45` and `55`) so future accessories insert cleanly without renumbering:

```text
body (0) → underwearBottom (10) → underwearTop (20) → bottom (30) → shoes (40)
  → onepiece (45) → top (50) → hands (55) → eyes (60) → mouth (70) → hair (80) → head (90)
```

### Wardrobe Rules Engine (`wardrobe-rules.ts`, R1–R10)
- **R1–R2:** `body`, `eyes`, and `mouth` are always present.
- **R3–R4:** `top` and `bottom` remain populated as required fallback IDs in the appearance payload.
- **R5:** `underwearBottom` and `underwearTop` always composite beneath outer clothing layers.
- **R6–R7:** `hair`, `head`, `onepiece`, `hands`, and `shoes` are optional (`allowNone: true`).
- **R8–R9:** Equipping a `onepiece` item (`dress-1`) suppresses rendering of `top` and `bottom` in `sheet-baker.ts` while preserving the player's previous `top`/`bottom` IDs in memory. Removing the dress or selecting any `top`/`bottom` cleanly switches back to separates. `appearanceKey()` encodes `op:<id>` when active so baked caches never collide.
- **R10:** Both client and server execute `normalizeAppearance(raw, CHIBI_CHARLA_MANIFEST)` using Zod validation so malformed payloads, unknown item IDs, or unrecognized color IDs safely fall back to defaults.

### Selective HSL Chromatic Recoloring (`color-recolor.ts`)
Recoloring operates strictly on an offscreen in-memory copy of each loaded sheet:
- **Allocation-free pixel loop:** Reads `Uint8ClampedArray` directly with integer min/max early-outs and zero per-pixel array allocations to avoid GC pauses across ~1M pixels per half-size sheet.
- **Protected regions:**
  - Dark ink outlines are preserved via category-calibrated luminance/channel thresholds (`minMaxC` of `28` for `top-3`/`bottom-3`, `36` for `head`/`hands`/`onepiece`, `52` otherwise; hair outline cut at `0.19` for `hair-3` and `0.22` for others).
  - Eyes preserve white sclera, dark lashes, and specular highlights by targeting only mid-luminance saturated iris pixels (`0.25 ≤ l ≤ 0.78`, `s ≥ 0.22`).
  - `top-3` and `bottom-3` preserve the crisp white maid blouse, cuffs, and apron trim while tinting dark corset/skirt panels.
  - `head-2` preserves its warm coral-red ribbon (`s > 0.38`, `r > g + 40 && r > b + 40`) while tinting the hat brim/crown.
  - Hair gloss (`l > 0.87 && s < 0.2`) shifts gently so dark dyes (including `Ink Black` `#2B2B30`) keep natural shine without flattening outlines.
- **Curated color slots:** `skin`, `hair`, `head`, `eyes`, `onepiece`, `top`, `hands`, `bottom`, and `shoes` — including `Ink Black` (`#2B2B30`) in both `HAIR_PALETTES` (`targetLightness: 0.22, saturation: 0.08`) and `CLOTHING_PALETTES` (`targetLightness: 0.21, saturation: 0.08`).

---

## 5. Real-Time Server & WebSocket Protocol

`server.ts` runs an HTTP server hosting Express static assets alongside a `ws` `WebSocketServer` mounted at `/ws` with a strict **16 KB `maxPayload`** ceiling.

### Protocol v1 (`src/realtime/protocol.ts`)
All messages carry `v: 1` and are validated against discriminated Zod unions (`ClientMessageSchema`, `ServerMessageSchema`).

- **Client → Server:** `join`, `move`, `chat`, `emote`, `look`, `ping`
- **Server → Client:** `welcome`, `room_full`, `presence_join`, `presence_leave`, `move`, `chat`, `emote`, `look`, `rate_limited`, `pong`

### Key Limits & Safety Controls
| Constraint | Value | Behavior |
| :--- | :--- | :--- |
| Room capacity (`MAX_ROOM_PLAYERS`) | `30` | Returns `room_full` with a suggested sibling code (e.g., `CAFE-2`) |
| Nickname (`MAX_NICK_LENGTH`) | `20` chars | Control/HTML chars stripped; duplicates suffixed (`Name (2)`) |
| Chat message (`MAX_CHAT_LENGTH`) | `120` chars | Control chars stripped; bubble duration = `min(12000, 5000 + len * 40)` ms |
| Move rate limit | `12` / `1000 ms` | Excess move packets silently dropped |
| Chat rate limit | `1` / `800 ms`, `6` / `10 s` | Replies with `rate_limited` + `retryAfterMs` |
| Emote rate limit | `1` / `450 ms` | Replies with `rate_limited` + `retryAfterMs` |
| Appearance swap (`look`) | `1` / `2000 ms` | Server re-normalizes via R10 before broadcasting |
| Coordinates (`x, y, tx, ty`) | `[0, 1]` | Rounded to 3 decimal places; clamped to walkable floor polygon on client |

### Spatial Projection
`room-config.ts` defines the café's walkable floor polygon in normalized `0..1` coordinates (`CAFE_ROOM_CONFIG`). `computeRoomViewport()` applies a cover-biased `16:9` mapping anchored slightly toward the bottom so the floor remains fully accessible across desktop and portrait mobile screens.

---

## 6. Performance & Diagnostics

- **Adaptive LRU caches (`sheet-baker.ts`):** Separate thumbnail cache (`thumbDataCache`, capped at `120` entries) and recolored-sheet cache (`maxRecolorEntries = 20` on mobile/coarse devices, `48` on desktop) prevent unbounded GPU/RAM growth.
- **Canvas readback hints:** `getContext('2d', { willReadFrequently: true })` is set on image decoding and recoloring canvases to avoid repeated GPU-to-CPU stalls.
- **Frame scheduling (`ChatRoom.tsx` & `App.tsx`):**
  - Pauses animation updates automatically when `document.hidden` is true.
  - Caps rendering at ~30 fps on mobile/coarse-pointer devices while allowing full refresh rate on desktop.
  - Respects `prefers-reduced-motion` by minimizing decorative idle motion.
  - Performs horizontal off-screen culling before drawing remote player sprites.
- **Diagnostics overlay (`?diag=1`):** `DiagOverlay.tsx` exposes live FPS, cache counts, RTT ping, and connection status strictly when requested via query parameter — keeping the default UI completely clean of telemetry.
