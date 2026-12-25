# ChibiCharla — Architecture Guidelines

**Document Version:** 1.1.0  
**Status:** Active  
**Author:** [FeithNoir](https://github.com/FeithNoir)

These guidelines describe how ChibiCharla is structured, how data moves through the application, and which constraints every change must respect.

## 1. Product Shape

ChibiCharla is an ephemeral layered chibi character creator and live 2D café hangout. The shipping runtime is a React 19 client plus a Node.js HTTP/WebSocket server.

The application enforces a **strict zero-persistence architecture**:

- No database, no filesystem writes for user data, no cookies, no `localStorage`, and no `IndexedDB`.
- Rooms, player snapshots, nicknames, and appearances live in memory inside the realtime server.
- When the last participant leaves a room, that room is deleted from the in-memory map.
- Chat history exists only as a transient client buffer and disappears on reload or exit.
- Only compact, versioned JSON appearance IDs cross the network. Raster PNGs stay on the client.

## 2. Runtime Layers

| Layer | Responsibility | Primary modules |
| :--- | :--- | :--- |
| Shell | Entry, creator, and room routing | `src/App.tsx` |
| Character engine | Manifest, wardrobe rules, recolor, bake, animation | `src/character-core/` |
| Creator UI | Split-view wardrobe, PNG export, photo booth | `src/character-creator-ui/` |
| Café room | Canvas hangout, bubbles, drinks, stamps, mobile D-pad | `src/room-multiplayer/` |
| Realtime | Zod protocol v1 and reconnecting WebSocket client | `src/realtime/` |
| Server | Express static/SPA host, `/api/health`, `/ws` relay | `server.ts`, `api/realtime.ts` |

`src/character-core/` and `src/character-creator-ui/` have zero dependency on Express, WebSockets, room configuration, or app routing. A host such as *Woodheart Café* can mount `<CharacterCreator />` and call `bakeCharacterSheet()`.

## 3. Directory Contract

```text
/
├── server.ts                         # Local/Node host: static files + /ws
├── api/realtime.ts                   # Vercel Function export of the same runtime
├── vercel.json                       # Static Vite build + /ws rewrite
├── docs/
│   ├── files/architecture.md         # This document
│   ├── files/design.md               # Visual and UX guidelines
│   └── screenshots/                  # README captures
├── public/
│   ├── assets/                       # 31 layered RGBA sprite sheets + café background
│   ├── favicon.ico                   # Application icon
│   └── og-image.jpg                  # Social preview
└── src/
    ├── App.tsx
    ├── character-core/
    ├── character-creator-ui/
    ├── room-multiplayer/
    ├── realtime/
    ├── diagnostics/DiagOverlay.tsx   # Opt-in overlay via ?diag=1
    └── shared/ui/
```

## 4. Asset and Sheet Contract

All character sheets share a **6 columns × 4 rows** RGBA PNG grid.

| Spec | Sheet Size | Frame Size | Foot Baseline | Primary Use |
| :--- | :--- | :--- | :--- | :--- |
| `FULL_SHEET_SPEC` | `2688 × 1512` | `448 × 378` | `364` | Creator export |
| `HALF_SHEET_SPEC` | `1344 × 756` | `224 × 189` | `182` | Live café room and mobile memory |

The live inventory is **31 real sheets**:

- Internal: body, safety top, safety shorts, sheer tights
- Hair (5), headwear/glasses (3), eyes (3), mouths (2)
- Tops (4), one-piece dress (1), hands (2), bottoms (4), shoes (3)

Rules for assets:

1. Serve sheets from `/public/assets/**`. Do not ship duplicate source uploads.
2. If a PNG fails to load, `sheet-image-loader.ts` falls back to procedural sheets.
3. Optional `frameTransform` fits oversized sheets in memory without mutating source files.
4. The baker loads the current appearance first, then idle-loads the remaining wardrobe.

## 5. Layering, Wardrobe Rules, and Recolor

Z-order uses spaced indices so accessories can insert cleanly:

```text
body (0) → underwearBottom (10) → underwearTop (20) → bottom (30) → shoes (40)
  → onepiece (45) → top (50) → hands (55) → eyes (60) → mouth (70) → hair (80) → head (90)
```

Wardrobe rules R1–R10 live in `wardrobe-rules.ts`:

- Body, eyes, and mouth are always present.
- A one-piece dress suppresses top and bottom rendering while keeping the previous IDs in memory.
- Client and server both run `normalizeAppearance()` so unknown IDs fall back to defaults.

Selective HSL recoloring runs on an in-memory copy of each sheet. Outlines, sclera, maid whites, and the sun-hat ribbon stay protected. `Ink Black` (`#2B2B30`) is a charcoal dye, not pure black, so line art remains readable.

## 6. Real-Time Protocol

Protocol v1 messages carry `v: 1` and pass through Zod unions in `src/realtime/protocol.ts`.

- Client → server: `join`, `move`, `chat`, `emote`, `look`, `drink`, `ping`
- Server → client: `welcome`, `room_full`, `presence_join`, `presence_leave`, `move`, `chat`, `emote`, `look`, `drink`, `rate_limited`, `pong`

| Constraint | Value | Behavior |
| :--- | :--- | :--- |
| Room capacity | `30` | Returns `room_full` with a sibling code |
| Nickname | `20` chars | Control characters stripped; duplicates suffixed |
| Chat | `120` chars | Bubble duration scales with length, max 12 s |
| Move / chat / emote / look | Rate limited | Excess packets dropped or answered with `rate_limited` |
| Payload ceiling | `16 KB` | Hard WebSocket `maxPayload` |

Local development and a dedicated Node host serve `/ws` from `server.ts`. On Vercel, `vercel.json` rewrites `/ws` and `/api/health` to `api/realtime.ts`. Split hosting can still set `VITE_WS_URL` at build time.

Rooms are in-memory. A single Node process keeps every player in a room on the same relay. Multi-instance hosts need sticky routing or an external pub/sub layer before they can promise that two visitors share a room.

## 7. Performance Floor

- Adaptive LRU caches keep baked sheets and recolors bounded on mobile and desktop.
- Recolor and decode canvases use `willReadFrequently`.
- Animation pauses when `document.hidden` is true.
- Mobile rendering caps near 30 fps; desktop may use the full refresh rate.
- `prefers-reduced-motion` reduces decorative idle motion.
- Duplicate `aistudio` uploads stay out of `public/` so clones and deploys do not ship a second 145 MB copy of the wardrobe.

## 8. Change Checklist

1. Keep zero persistence intact. Do not add accounts, cookies, or browser storage for session data.
2. Keep `character-core` portable. Do not import room or server modules into it.
3. Validate every network payload with the shared Zod schemas.
4. Update this document and `docs/files/design.md` when the inventory, protocol, or hosting path changes.
5. Run `npm run lint` and `npm run build` before considering a change finished.
