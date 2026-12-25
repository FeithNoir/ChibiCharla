<div align="center">

# ChibiCharla

**Ephemeral layered chibi creator and live 2D café hangout**

[![License: MIT](https://img.shields.io/badge/License-MIT-E3A642.svg)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-38BDF8.svg)](https://react.dev/)
[![Vite 8](https://img.shields.io/badge/Vite-8-646CFF.svg)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg)](https://www.typescriptlang.org/)
[![Author](https://img.shields.io/badge/Author-FeithNoir-303551.svg)](https://github.com/FeithNoir)

Assemble a chibi from real sprite sheets, walk into a café room, and chat with overhead speech bubbles.  
Nothing is saved. When you leave, the character and the conversation disappear.

[Live demo](https://chibi-charla.vercel.app/) · [Features](#features) · [Quick start](#quick-start) · [Architecture](#architecture) · [Screenshots](#screenshots)

</div>

---

## Overview

ChibiCharla is a browser toy and a portable character pipeline. The creator stacks 31 RGBA sprite sheets, recolors selected regions without flattening the ink outlines, and can export a `2688 × 1512` sheet for *Woodheart Café*. The café room is a small realtime hangout: up to 30 players, speech bubbles, emotes, pixel drinks, loyalty stamps, and a photo booth.

The runtime is intentionally forgetful:

- no accounts, cookies, or `localStorage`
- rooms live in server memory only
- chat exists only while someone is still in the room

> Built and maintained by [FeithNoir](https://github.com/FeithNoir).

![ChibiCharla café entry screen](docs/screenshots/entry.png)

---

## Features

| Area | What you get |
| :--- | :--- |
| **Creator** | Layered chibi from real sheets: skin, hair, headwear, eyes, mouth, dress, top, hands, bottom, tights, shoes |
| **Wardrobe rules** | A one-piece dress replaces top and bottom; removing it restores the previous separates |
| **Recolor** | Curated café palettes, including Ink Black, with protected outlines, sclera, and maid whites |
| **Export** | Full sprite sheet PNG at `2688 × 1512` |
| **Photo booth** | Polaroid, postcard, sticker, or clean frames with optional pixel drink |
| **Café room** | Walk, chat, emote, hold a drink, collect ephemeral stamps, play a lo-fi café synth |
| **Realtime** | WebSocket protocol v1 with Zod validation, reconnect backoff, and a 30-player room cap |
| **Devices** | Desktop split layout, tablet stack, phone D-pad, orientation toggle, safe-area padding |
| **Privacy** | Zero persistence: no accounts, cookies, localStorage, or saved chat history |

---

## Quick start

**Requirements:** Node.js 20+ and npm.

```bash
git clone https://github.com/FeithNoir/ChibiCharla.git
cd ChibiCharla
npm install
npm run dev
```

`package-lock.json` is the verified lockfile. `bun.lock` remains in the repo for Bun users; refresh it with `bun install` after dependency changes.

Open [http://localhost:3000](http://localhost:3000). Create a character, enter a room code, then open the same room in a second window to see both chibis.

| Script | Purpose |
| :--- | :--- |
| `npm run dev` | Start Express + Vite + `/ws` on port 3000 |
| `npm run build` | Build the client and bundle `server.ts` into `dist/` |
| `npm start` | Serve the production build and realtime relay |
| `npm run preview` | Preview the Vite client bundle |
| `npm run lint` | Typecheck with `tsc --noEmit` |

### Split hosting

The café room needs a Node process that can keep WebSockets open.

- Same host: leave `VITE_WS_URL` unset. The client connects to `/ws` on the current origin.
- Static frontend + separate Node relay: set `VITE_WS_URL=wss://your-node-host/ws` at **build** time.
- Vercel: `vercel.json` rewrites `/ws` and `/api/health` to `api/realtime.ts`. Rooms stay in memory on that function instance, so a dedicated Node host remains the most reliable multiplayer setup.

See [`.env.example`](.env.example).

---

## Screenshots

### Character creator

Layer a dress, recolor hair, hold a pixel drink, then export or open the photo booth.

![Character creator with recolored hair and a sundress](docs/screenshots/creator.png)

### Live café room

Two players in `CAFE-1`, with a speech bubble and a held drink.

![Café room with two chibis and a speech bubble](docs/screenshots/room.png)

### Photo booth

![Photo booth polaroid preview](docs/screenshots/photo-booth.png)

### Phone layouts

| Entry | Creator | Room |
| :---: | :---: | :---: |
| ![Phone entry screen](docs/screenshots/mobile-entry.png) | ![Phone character creator](docs/screenshots/mobile-creator.png) | ![Phone café room](docs/screenshots/mobile-room.png) |

---

## Architecture

```mermaid
flowchart LR
  UI[React screens] --> Core[character-core baker]
  UI --> Room[Café canvas]
  Room --> WS[WebSocket client]
  WS --> Relay[Express + ws relay]
  Core --> Sheets[31 RGBA sprite sheets]
  Relay --> Memory[In-memory rooms]
```

| Path | Role |
| :--- | :--- |
| `src/App.tsx` | Entry → creator → room flow |
| `src/character-core/` | Manifest, wardrobe rules, recolor, bake cache |
| `src/character-creator-ui/` | Creator studio and photo booth |
| `src/room-multiplayer/` | Café room, drinks, stamps, mobile controls |
| `src/realtime/` | Protocol v1 schemas and reconnecting transport |
| `server.ts` | Static host, health check, in-memory WebSocket relay |
| `docs/files/architecture.md` | Runtime contracts and change checklist |
| `docs/files/design.md` | Café tokens, layout, and device floor |

The character engine stays portable: it does not import Express, WebSockets, or room routing.

---

## Design system

ChibiCharla uses a warm storybook café palette.

| Role | Token | Hex |
| :--- | :--- | :--- |
| Paper | `--papel` | `#FBF3E7` |
| Navy chrome | `--marino` | `#303551` |
| Espresso ink | `--contorno` | `#3A2520` |
| Mustard CTA | `--mostaza` | `#E3A642` |

Layout spacing uses flex/grid `gap` and padding. The shell stays locked to `100dvh`.

---

## License

Released under the [MIT License](LICENSE).  
Copyright © 2026 [FeithNoir](https://github.com/FeithNoir).
