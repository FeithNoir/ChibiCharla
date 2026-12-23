import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Hand,
  LogOut,
  MessageSquare,
  Send,
  Shirt,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  type AnimationState,
  type BakedCharacterSheet,
  type CharacterAppearance,
  type CharacterManifest,
  CharacterSheetBaker,
  drawBakedCharacterFrame,
  getFrameForState,
  normalizeAppearance,
} from '../character-core';
import {
  type EmoteType,
  type FacingDir,
  type PlayerSnapshot,
  type ServerMessage,
  MAX_CHAT_LENGTH,
  MAX_ROOM_PLAYERS,
  computeBubbleDurationMs,
} from '../realtime/protocol';
import {
  type ConnectionState,
  WebSocketRealtimeTransport,
} from '../realtime/transport';
import {
  CAFE_ROOM_CONFIG,
  clampToWalkableArea,
  computeRoomViewport,
} from './room-config';
import { DiagOverlay, type DiagMetrics } from '../diagnostics/DiagOverlay';
import { soundFx } from '../shared/ui/sound-fx';

interface LiveBubble {
  text: string;
  shownAt: number;
  expiresAt: number;
}

interface LiveEntity {
  id: string;
  nick: string;
  look: CharacterAppearance;
  baked: BakedCharacterSheet;
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: FacingDir;
  anim: AnimationState;
  animStartedAt: number;
  bubble: LiveBubble | null;
  isSelf: boolean;
}

interface ChatLogItem {
  id: string;
  nick: string;
  text: string;
  isSelf: boolean;
  isSystem?: boolean;
  at: number;
}

interface ClickRipple {
  x: number;
  y: number;
  createdAt: number;
}

export interface ChatRoomProps {
  manifest: CharacterManifest;
  baker: CharacterSheetBaker;
  roomCode: string;
  nickname: string;
  appearance: CharacterAppearance;
  onEditOutfit: () => void;
  onSwitchRoom: (newCode: string) => void;
  onLeave: () => void;
}

const WALK_SPEED_PER_SEC = 0.25; // normalized floor width per second

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';

  for (const rawWord of words) {
    // Handle very long single unbroken tokens safely
    let word = rawWord;
    while (ctx.measureText(word).width > maxWidth && word.length > 1) {
      let cut = word.length - 1;
      while (cut > 1 && ctx.measureText(word.slice(0, cut)).width > maxWidth) {
        cut--;
      }
      if (line) {
        lines.push(line);
        line = '';
      }
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }

    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function drawRoundedBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + w / 2 + 6, y + h);
  ctx.lineTo(x + w / 2, y + h + 7);
  ctx.lineTo(x + w / 2 - 6, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function ChatRoom({
  manifest,
  baker,
  roomCode,
  nickname,
  appearance,
  onEditOutfit,
  onSwitchRoom,
  onLeave,
}: ChatRoomProps) {
  const showDiag = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('diag') === '1';
  }, []);

  const [connState, setConnState] = useState<ConnectionState>('connecting');
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [playerCount, setPlayerCount] = useState(1);
  const [roomCapacity, setRoomCapacity] = useState(MAX_ROOM_PLAYERS);
  const [roomFullSuggestion, setRoomFullSuggestion] = useState<string | null>(null);
  const [chatText, setChatText] = useState('');
  const [chatLog, setChatLog] = useState<ChatLogItem[]>([]);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [rateNotice, setRateNotice] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [muted, setMuted] = useState(soundFx.isMuted());
  const [isSitting, setIsSitting] = useState(false);
  const [diagMetrics, setDiagMetrics] = useState<DiagMetrics>({
    fps: 60,
    playerCount: 1,
    capacity: MAX_ROOM_PLAYERS,
    pingMs: null,
    sendHz: 10,
    bakeCacheEntries: 0,
    bakeCacheMax: 30,
    totalBakes: 0,
    connectionState: 'connecting',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const bgLoadedRef = useRef(false);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const transportRef = useRef<WebSocketRealtimeTransport | null>(null);

  const entitiesRef = useRef<Map<string, LiveEntity>>(new Map());
  const selfIdRef = useRef<string>('local-pending');
  const rippleRef = useRef<ClickRipple | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const lastMoveSentRef = useRef(0);
  const lastSentPosRef = useRef({ x: 0.5, y: 0.8 });
  const pingRttRef = useRef<number | null>(null);
  const connStateRef = useRef<ConnectionState>('connecting');
  connStateRef.current = connState;
  const frameCounterRef = useRef({ count: 0, lastAt: performance.now(), fps: 60 });
  const rateTimerRef = useRef<number | null>(null);

  // Load room backdrop image cleanly
  useEffect(() => {
    const img = new Image();
    img.src = CAFE_ROOM_CONFIG.backgroundUrl;
    img.onload = () => {
      bgImageRef.current = img;
      bgLoadedRef.current = true;
    };
  }, []);

  // Scroll chat log smoothly to bottom when new lines arrive
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatLog, chatDrawerOpen]);

  // Re-bake live room characters automatically when real PNG sprite sheets finish decoding
  useEffect(() => {
    return baker.onAssetsUpdated(() => {
      for (const entity of entitiesRef.current.values()) {
        entity.baked = baker.bake(entity.look);
      }
    });
  }, [baker]);

  const showNotice = (message: string, durationMs = 2200) => {
    setRateNotice(message);
    if (rateTimerRef.current !== null) window.clearTimeout(rateTimerRef.current);
    rateTimerRef.current = window.setTimeout(() => {
      setRateNotice(null);
      rateTimerRef.current = null;
    }, durationMs);
  };

  const pushChatLine = (item: ChatLogItem) => {
    setChatLog((prev) => [...prev.slice(-49), item]);
  };

  // Connect WebSocket transport & wire ephemeral room events
  useEffect(() => {
    const entities = entitiesRef.current;
    entities.clear();
    setRoomFullSuggestion(null);
    setChatLog([]);

    const spawn = CAFE_ROOM_CONFIG.spawnPoint;
    const normalizedSelfLook = normalizeAppearance(appearance, manifest);

    // Seed immediate local self entity so the room renders smoothly on frame 1
    const localSelf: LiveEntity = {
      id: 'local-pending',
      nick: nickname.trim() || 'Guest',
      look: normalizedSelfLook,
      baked: baker.bake(normalizedSelfLook),
      x: spawn.x,
      y: spawn.y,
      tx: spawn.x,
      ty: spawn.y,
      facing: 'right',
      anim: 'idle',
      animStartedAt: performance.now(),
      bubble: null,
      isSelf: true,
    };
    selfIdRef.current = 'local-pending';
    entities.set('local-pending', localSelf);
    lastSentPosRef.current = { x: spawn.x, y: spawn.y };

    const upsertRemote = (snap: PlayerSnapshot, isSelf: boolean) => {
      const look = normalizeAppearance(snap.look, manifest);
      const existing = entities.get(snap.id);
      if (existing) {
        existing.nick = snap.nick;
        existing.look = look;
        existing.baked = baker.bake(look);
        existing.isSelf = isSelf;
        if (!isSelf) {
          existing.tx = snap.tx;
          existing.ty = snap.ty;
          existing.facing = snap.facing;
        }
        return;
      }
      entities.set(snap.id, {
        id: snap.id,
        nick: snap.nick,
        look,
        baked: baker.bake(look),
        x: snap.x,
        y: snap.y,
        tx: snap.tx,
        ty: snap.ty,
        facing: snap.facing,
        anim: snap.emote === 'sit' ? 'sit' : 'idle',
        animStartedAt: performance.now(),
        bubble: null,
        isSelf,
      });
    };

    const transport = new WebSocketRealtimeTransport();
    transportRef.current = transport;

    const unsubState = transport.onStateChange((state, attempt) => {
      setConnState(state);
      setReconnectAttempt(attempt);
    });

    const unsubMsg = transport.onMessage((msg: ServerMessage) => {
      const now = performance.now();

      if (msg.type === 'room_full') {
        setRoomCapacity(msg.capacity);
        setRoomFullSuggestion(msg.suggestedRoom);
        return;
      }

      if (msg.type === 'welcome') {
        const oldSelf = entities.get(selfIdRef.current);
        entities.clear();
        selfIdRef.current = msg.selfId;
        setRoomCapacity(msg.capacity);

        // Preserve local current position across reconnects
        const keepX = oldSelf?.x ?? spawn.x;
        const keepY = oldSelf?.y ?? spawn.y;
        const keepFacing = oldSelf?.facing ?? 'right';

        entities.set(msg.selfId, {
          id: msg.selfId,
          nick: msg.selfNick,
          look: oldSelf?.look ?? normalizedSelfLook,
          baked: oldSelf?.baked ?? baker.bake(normalizedSelfLook),
          x: keepX,
          y: keepY,
          tx: oldSelf?.tx ?? keepX,
          ty: oldSelf?.ty ?? keepY,
          facing: keepFacing,
          anim: oldSelf?.anim ?? 'idle',
          animStartedAt: now,
          bubble: oldSelf?.bubble ?? null,
          isSelf: true,
        });

        for (const p of msg.players) {
          if (p.id === msg.selfId) continue;
          upsertRemote(p, false);
        }
        setPlayerCount(entities.size);
        pushChatLine({
          id: `sys-${Date.now()}`,
          nick: 'Room',
          text: `Joined ${msg.room}. Nothing is saved here.`,
          isSelf: false,
          isSystem: true,
          at: Date.now(),
        });
        return;
      }

      if (msg.type === 'presence_join') {
        if (msg.player.id === selfIdRef.current) return;
        upsertRemote(msg.player, false);
        setPlayerCount(entities.size);
        pushChatLine({
          id: `join-${msg.player.id}-${Date.now()}`,
          nick: 'Room',
          text: `${msg.player.nick} walked in`,
          isSelf: false,
          isSystem: true,
          at: Date.now(),
        });
        return;
      }

      if (msg.type === 'presence_leave') {
        const departing = entities.get(msg.id);
        if (departing) {
          entities.delete(msg.id);
          setPlayerCount(entities.size);
          pushChatLine({
            id: `leave-${msg.id}-${Date.now()}`,
            nick: 'Room',
            text: `${departing.nick} left`,
            isSelf: false,
            isSystem: true,
            at: Date.now(),
          });
        }
        return;
      }

      if (msg.type === 'move') {
        const target = entities.get(msg.from);
        if (!target || target.isSelf) return;
        target.tx = msg.tx;
        target.ty = msg.ty;
        target.facing = msg.facing;
        if (target.anim === 'sit') {
          target.anim = 'walk';
          target.animStartedAt = now;
        }
        return;
      }

      if (msg.type === 'chat') {
        const sender = entities.get(msg.from);
        if (!sender) return; // Ignore messages from IDs absent in Presence
        const duration = computeBubbleDurationMs(msg.text);
        sender.bubble = {
          text: msg.text,
          shownAt: now,
          expiresAt: now + duration,
        };
        if (!sender.isSelf) soundFx.playChime('chat');
        pushChatLine({
          id: `${msg.from}-${msg.at}`,
          nick: msg.nick,
          text: msg.text,
          isSelf: sender.isSelf,
          at: msg.at,
        });
        return;
      }

      if (msg.type === 'emote') {
        const sender = entities.get(msg.from);
        if (!sender) return;
        if (msg.emote === 'stand') {
          sender.anim = 'idle';
        } else {
          sender.anim = msg.emote;
        }
        sender.animStartedAt = now;
        if (msg.emote === 'wave') soundFx.playChime('wave');
        if (msg.emote === 'celebrate') soundFx.playChime('celebrate');
        return;
      }

      if (msg.type === 'look') {
        const sender = entities.get(msg.from);
        if (!sender) return;
        const cleanLook = normalizeAppearance(msg.look, manifest);
        sender.look = cleanLook;
        sender.baked = baker.bake(cleanLook);
        return;
      }

      if (msg.type === 'rate_limited') {
        showNotice(`Slow down a bit (${Math.ceil(msg.retryAfterMs / 1000)}s)`);
        return;
      }

      if (msg.type === 'pong') {
        pingRttRef.current = performance.now() - msg.t;
      }
    });

    transport.connect({
      room: roomCode,
      nick: nickname.trim() || 'Guest',
      look: normalizedSelfLook,
      x: spawn.x,
      y: spawn.y,
      facing: 'right',
    });

    const pingInterval = window.setInterval(() => {
      if (showDiag) transport.sendPing();
    }, 2000);

    return () => {
      window.clearInterval(pingInterval);
      if (rateTimerRef.current !== null) window.clearTimeout(rateTimerRef.current);
      unsubMsg();
      unsubState();
      transport.disconnect();
      transportRef.current = null;
    };
  }, [roomCode, nickname, appearance, manifest, baker, showDiag]);

  // Keyboard shortcuts: WASD / Arrows walk, 1 Wave, 2 Jump, 3 Sit/Stand, Enter focus chat
  useEffect(() => {
    const isTypingInInput = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingInInput(e.target)) {
        if (e.key === 'Escape') {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
        e.preventDefault();
        keysPressedRef.current.add(k);
        return;
      }

      if (k === 'enter') {
        e.preventDefault();
        chatInputRef.current?.focus();
        return;
      }
      if (k === '1') {
        triggerEmote('wave');
      } else if (k === '2') {
        triggerEmote('celebrate');
      } else if (k === '3') {
        triggerSitToggle();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      keysPressedRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  // Main 2D Canvas Simulation & Rendering Loop (Y-sorted characters + speech bubble overlay)
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let lastDiagUpdate = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      // FPS tracker
      const fc = frameCounterRef.current;
      fc.count++;
      if (now - fc.lastAt >= 500) {
        fc.fps = Math.round((fc.count * 1000) / (now - fc.lastAt));
        fc.count = 0;
        fc.lastAt = now;
      }

      const entities = entitiesRef.current;
      const self = entities.get(selfIdRef.current);
      const sendHz = entities.size > 12 ? 5 : 10;
      const sendIntervalMs = 1000 / sendHz;

      // Keyboard movement for local player
      if (self) {
        const keys = keysPressedRef.current;
        let dx = 0;
        let dy = 0;
        if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
        if (keys.has('arrowright') || keys.has('d')) dx += 1;
        if (keys.has('arrowup') || keys.has('w')) dy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) dy += 1;

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          const stepX = (dx / len) * WALK_SPEED_PER_SEC * dt;
          const stepY = (dy / len) * WALK_SPEED_PER_SEC * 0.72 * dt;
          const clamped = clampToWalkableArea(self.x + stepX, self.y + stepY);
          self.x = clamped.x;
          self.y = clamped.y;
          self.tx = clamped.x;
          self.ty = clamped.y;
          if (Math.abs(dx) > 0.01) self.facing = dx < 0 ? 'left' : 'right';
          if (self.anim !== 'walk') {
            self.anim = 'walk';
            self.animStartedAt = now;
            setIsSitting(false);
          }

          if (now - lastMoveSentRef.current >= sendIntervalMs) {
            lastMoveSentRef.current = now;
            lastSentPosRef.current = { x: self.x, y: self.y };
            transportRef.current?.sendMove(self.x, self.y, self.tx, self.ty, self.facing);
          }
        } else {
          // Click-to-walk movement toward target
          const dtx = self.tx - self.x;
          const dty = self.ty - self.y;
          const dist = Math.hypot(dtx, dty);
          if (dist > 0.004) {
            const step = Math.min(dist, WALK_SPEED_PER_SEC * dt);
            self.x += (dtx / dist) * step;
            self.y += (dty / dist) * step;
            if (Math.abs(dtx) > 0.002) self.facing = dtx < 0 ? 'left' : 'right';
            if (self.anim !== 'walk') {
              self.anim = 'walk';
              self.animStartedAt = now;
            }
          } else if (self.anim === 'walk') {
            self.x = self.tx;
            self.y = self.ty;
            self.anim = 'idle';
            self.animStartedAt = now;
            if (
              Math.hypot(
                self.x - lastSentPosRef.current.x,
                self.y - lastSentPosRef.current.y
              ) > 0.003
            ) {
              lastSentPosRef.current = { x: self.x, y: self.y };
              transportRef.current?.sendMove(self.x, self.y, self.tx, self.ty, self.facing);
            }
          }
        }
      }

      // Update remote interpolation & one-shot emote timeouts
      for (const entity of entities.values()) {
        if (!entity.isSelf) {
          const rdx = entity.tx - entity.x;
          const rdy = entity.ty - entity.y;
          const rdist = Math.hypot(rdx, rdy);
          if (rdist > 0.003) {
            const smoothFactor = 1 - Math.exp(-9.5 * dt);
            entity.x += rdx * smoothFactor;
            entity.y += rdy * smoothFactor;
            if (Math.abs(rdx) > 0.002) entity.facing = rdx < 0 ? 'left' : 'right';
            if (entity.anim !== 'walk') {
              entity.anim = 'walk';
              entity.animStartedAt = now;
            }
          } else if (entity.anim === 'walk') {
            entity.x = entity.tx;
            entity.y = entity.ty;
            entity.anim = 'idle';
            entity.animStartedAt = now;
          }
        }

        const elapsed = now - entity.animStartedAt;
        if (entity.anim === 'wave' && elapsed > 1400) {
          entity.anim = 'idle';
          entity.animStartedAt = now;
        } else if (entity.anim === 'celebrate' && elapsed > 1200) {
          entity.anim = 'idle';
          entity.animStartedAt = now;
        }

        if (entity.bubble && now >= entity.bubble.expiresAt) {
          entity.bubble = null;
        }
      }

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cw = canvas.clientWidth;
        const ch = canvas.clientHeight;
        if (cw > 0 && ch > 0) {
          if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
            canvas.width = Math.round(cw * dpr);
            canvas.height = Math.round(ch * dpr);
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.fillStyle = '#F4E3C8';
            ctx.fillRect(0, 0, cw, ch);

            const vp = computeRoomViewport(cw, ch, CAFE_ROOM_CONFIG);

            // Background cafe scene
            if (bgLoadedRef.current && bgImageRef.current) {
              ctx.drawImage(bgImageRef.current, vp.ox, vp.oy, vp.rw, vp.rh);
            } else {
              // Lightweight cozy wall/floor placeholder while image loads
              ctx.fillStyle = '#FBF3E7';
              ctx.fillRect(0, 0, cw, ch * 0.63);
              ctx.fillStyle = '#D9B17E';
              ctx.fillRect(0, ch * 0.63, cw, ch * 0.37);
            }

            // Click-to-walk subtle floor target ripple
            const ripple = rippleRef.current;
            if (ripple) {
              const age = (now - ripple.createdAt) / 520;
              if (age >= 1) {
                rippleRef.current = null;
              } else {
                const rx = vp.ox + ripple.x * vp.rw;
                const ry = vp.oy + ripple.y * vp.rh;
                ctx.save();
                ctx.globalAlpha = (1 - age) * 0.65;
                ctx.beginPath();
                ctx.ellipse(rx, ry, 10 + age * 28, 4 + age * 11, 0, 0, Math.PI * 2);
                ctx.strokeStyle = '#3A2520';
                ctx.lineWidth = 2.5;
                ctx.stroke();
                ctx.restore();
              }
            }

            // Y-Sort characters by normalized foot Y so depth layering looks natural
            const sorted = Array.from(entities.values()).sort((a, b) => a.y - b.y);
            const charPositions: Array<{
              entity: LiveEntity;
              px: number;
              py: number;
              charH: number;
            }> = [];

            for (const entity of sorted) {
              const px = vp.ox + entity.x * vp.rw;
              const py = vp.oy + entity.y * vp.rh;
              // Gentle perspective depth scaling (slightly larger near front edge)
              const depthScale = 0.88 + Math.max(0, entity.y - 0.64) * 0.65;
              const charH = Math.max(82, Math.min(185, vp.rh * 0.23 * depthScale));
              const frame = getFrameForState(entity.anim, now - entity.animStartedAt);

              // Simple soft ellipse ground shadow
              const jumpShrink = entity.anim === 'celebrate' && frame.col === 2 ? 0.7 : 1;
              ctx.beginPath();
              ctx.ellipse(
                px,
                py + 2,
                charH * 0.22 * jumpShrink,
                charH * 0.048 * jumpShrink,
                0,
                0,
                Math.PI * 2
              );
              ctx.fillStyle = entity.isSelf
                ? 'rgba(48, 53, 81, 0.28)'
                : 'rgba(58, 37, 32, 0.2)';
              ctx.fill();

              // Subtle ground ring under self so you always spot yourself in a crowded room
              if (entity.isSelf) {
                ctx.beginPath();
                ctx.ellipse(px, py + 2, charH * 0.27, charH * 0.065, 0, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(227, 166, 66, 0.88)';
                ctx.lineWidth = 2.5;
                ctx.stroke();
              }

              // 1 drawImage call per player per frame!
              drawBakedCharacterFrame(
                ctx,
                entity.baked,
                frame.row,
                frame.col,
                px,
                py,
                charH,
                entity.facing
              );

              charPositions.push({ entity, px, py, charH });
            }

            // Overlay Pass 1: Clean Nickname Labels beneath feet
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (const { entity, px, py } of charPositions) {
              ctx.font = '700 13px ui-rounded, system-ui, sans-serif';
              const textW = ctx.measureText(entity.nick).width;
              const pillW = textW + 14;
              const pillH = 21;
              const pillY = py + 11;

              ctx.fillStyle = entity.isSelf
                ? 'rgba(48, 53, 81, 0.9)'
                : 'rgba(255, 250, 242, 0.88)';
              ctx.beginPath();
              ctx.roundRect(px - pillW / 2, pillY, pillW, pillH, 10);
              ctx.fill();

              ctx.fillStyle = entity.isSelf ? '#FBF3E7' : '#3A2520';
              ctx.fillText(entity.nick, px, pillY + pillH / 2 + 0.5);
            }

            // Overlay Pass 2: Overhead Speech Bubbles (plain text strictly)
            for (const { entity, px, py, charH } of charPositions) {
              const bubble = entity.bubble;
              if (!bubble) continue;
              const remainingMs = bubble.expiresAt - now;
              const alpha = remainingMs < 400 ? Math.max(0, remainingMs / 400) : 1;

              ctx.save();
              ctx.globalAlpha = alpha;
              ctx.font = '600 14px ui-rounded, system-ui, sans-serif';
              const maxTextW = Math.min(220, cw * 0.55);
              const lines = wrapCanvasText(ctx, bubble.text, maxTextW);
              let widest = 32;
              for (const l of lines) {
                widest = Math.max(widest, ctx.measureText(l).width);
              }
              const padX = 12;
              const padY = 8;
              const lineH = 18;
              const bw = widest + padX * 2;
              const bh = lines.length * lineH + padY * 2;

              // Clamp bubble horizontally inside screen edges
              const bx = Math.max(8, Math.min(cw - bw - 8, px - bw / 2));
              const by = Math.max(8, py - charH * 0.96 - bh - 10);

              drawRoundedBubble(ctx, bx, by, bw, bh, 12);
              ctx.fillStyle = entity.isSelf ? '#C1C4E8' : '#FFFAF2';
              ctx.fill();
              ctx.strokeStyle = '#3A2520';
              ctx.lineWidth = 2;
              ctx.stroke();

              ctx.fillStyle = '#3A2520';
              ctx.textAlign = 'left';
              ctx.textBaseline = 'top';
              lines.forEach((line, idx) => {
                ctx.fillText(line, bx + padX, by + padY + idx * lineH);
              });
              ctx.restore();
            }

            ctx.restore();
          }
        }
      }

      if (showDiag && now - lastDiagUpdate >= 500) {
        lastDiagUpdate = now;
        const stats = baker.getCacheStats();
        setDiagMetrics({
          fps: fc.fps,
          playerCount: entities.size,
          capacity: roomCapacity,
          pingMs: pingRttRef.current,
          sendHz,
          bakeCacheEntries: stats.entries,
          bakeCacheMax: stats.maxEntries,
          totalBakes: stats.totalBakes,
          connectionState: connStateRef.current,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [baker, roomCapacity, showDiag]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const self = entitiesRef.current.get(selfIdRef.current);
    if (!canvas || !self) return;

    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const vp = computeRoomViewport(rect.width, rect.height, CAFE_ROOM_CONFIG);

    const rawX = (cx - vp.ox) / vp.rw;
    const rawY = (cy - vp.oy) / vp.rh;
    const clamped = clampToWalkableArea(rawX, rawY);

    self.tx = clamped.x;
    self.ty = clamped.y;
    self.facing = clamped.x < self.x ? 'left' : 'right';
    if (self.anim === 'sit') {
      self.anim = 'walk';
      self.animStartedAt = performance.now();
      setIsSitting(false);
    }

    rippleRef.current = { x: clamped.x, y: clamped.y, createdAt: performance.now() };
    lastSentPosRef.current = { x: self.x, y: self.y };
    lastMoveSentRef.current = performance.now();
    transportRef.current?.sendMove(self.x, self.y, clamped.x, clamped.y, self.facing);
  };

  const triggerEmote = (emote: EmoteType) => {
    const self = entitiesRef.current.get(selfIdRef.current);
    if (!self) return;
    const now = performance.now();
    self.anim = emote === 'stand' ? 'idle' : emote;
    self.animStartedAt = now;
    if (emote === 'sit') setIsSitting(true);
    if (emote === 'stand') setIsSitting(false);
    if (emote === 'wave') soundFx.playChime('wave');
    else if (emote === 'celebrate') soundFx.playChime('celebrate');
    else soundFx.playPop();
    transportRef.current?.sendEmote(emote);
  };

  const triggerSitToggle = () => {
    triggerEmote(isSitting ? 'stand' : 'sit');
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatText.trim().slice(0, MAX_CHAT_LENGTH);
    if (!clean) return;
    transportRef.current?.sendChat(clean);
    setChatText('');
  };

  const handleCopyInvite = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode);
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      showNotice(`Share room code: ${roomCode}`);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundFx.setMuted(next);
    setMuted(next);
  };

  const statusLabel =
    connState === 'connected'
      ? 'Live'
      : connState === 'reconnecting'
        ? `Reconnecting (${reconnectAttempt})`
        : connState === 'connecting'
          ? 'Joining'
          : 'Offline';

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[var(--papel)] text-[var(--contorno)] overflow-hidden relative">
      {showDiag && <DiagOverlay metrics={diagMetrics} />}

      {/* Slim Navy Top Bar */}
      <header className="shrink-0 h-14 px-3 sm:px-5 flex items-center justify-between gap-3 bg-[var(--marino)] text-[var(--papel)] border-b-2 border-[var(--contorno)] z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ChibiCharla
          </span>
          <span className="text-[var(--lavanda)]/50 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-xs sm:text-sm font-semibold text-[var(--lavanda)] whitespace-nowrap truncate">
            {roomCode}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-[var(--papel)]/90 whitespace-nowrap shrink-0">
          <span className="flex items-center gap-1.5 font-semibold tabular-nums">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor:
                  connState === 'connected' ? 'var(--oliva)' : 'var(--mostaza)',
              }}
              aria-hidden="true"
            />
            <span className="hidden md:inline">{statusLabel}</span>
          </span>
          <span className="flex items-center gap-1 font-semibold tabular-nums">
            <Users className="w-3.5 h-3.5 text-[var(--lavanda)]" />
            <span>
              {playerCount}/{roomCapacity}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="chibi-btn h-9 px-2.5 sm:px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-[var(--papel)] hover:bg-white/10 cursor-pointer"
            aria-label="Copy room invite link"
            title="Copy room invite link"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Invite'}</span>
          </button>
          <button
            type="button"
            onClick={onEditOutfit}
            className="chibi-btn h-9 px-2.5 sm:px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold bg-[var(--morado)] text-white hover:opacity-95 cursor-pointer"
            aria-label="Change outfit"
            title="Change outfit"
          >
            <Shirt className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Outfit</span>
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            className="chibi-btn h-9 w-9 rounded-lg flex items-center justify-center text-[var(--papel)] hover:bg-white/10 cursor-pointer"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="chibi-btn h-9 px-2.5 sm:px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-[var(--rubor)] hover:bg-white/10 cursor-pointer"
            aria-label="Leave room"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </header>

      {/* Main Live 2D Room Viewport */}
      <main className="flex-1 min-h-0 relative overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          className="w-full h-full block cursor-pointer touch-none"
          aria-label="Live cafe room. Click or tap the floor to walk, or use WASD and arrow keys."
        />

        {/* Quiet control hint tucked gently in top-right corner on desktop */}
        <div className="pointer-events-none hidden lg:flex items-center gap-2 absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[var(--papel-claro)]/85 text-[var(--contorno)] text-xs font-semibold border border-[var(--contorno)]/20">
          <span>Click floor or WASD to walk</span>
          <span aria-hidden="true">·</span>
          <span>1 Wave</span>
          <span aria-hidden="true">·</span>
          <span>2 Jump</span>
          <span aria-hidden="true">·</span>
          <span>3 Sit</span>
        </div>

        {/* Transient Rate-Limit / Notice Banner */}
        {rateNotice && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-xl bg-[var(--marino)] text-[var(--papel)] text-xs font-bold shadow-md">
            {rateNotice}
          </div>
        )}

        {/* Room Full Overflow Suggestion */}
        {roomFullSuggestion && (
          <div className="absolute inset-0 z-40 bg-[var(--marino-profundo)]/60 flex items-center justify-center p-4">
            <div className="max-w-sm w-full p-6 rounded-2xl bg-[var(--papel)] border-2 border-[var(--contorno)] flex flex-col gap-4 text-center shadow-xl">
              <h2
                className="text-xl font-extrabold text-[var(--contorno)]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Room {roomCode} is full
              </h2>
              <p className="text-sm text-[var(--contorno-suave)]">
                Each room caps at {roomCapacity} players for smooth animations. Hop into sibling room{' '}
                <strong className="text-[var(--contorno)]">{roomFullSuggestion}</strong> right next door.
              </p>
              <div className="flex items-center gap-2 justify-center">
                <button
                  type="button"
                  onClick={() => onSwitchRoom(roomFullSuggestion)}
                  className="chibi-btn h-11 px-5 rounded-xl bg-[var(--mostaza)] text-[var(--contorno)] font-extrabold border-2 border-[var(--contorno)] cursor-pointer"
                >
                  Join {roomFullSuggestion}
                </button>
                <button
                  type="button"
                  onClick={onLeave}
                  className="chibi-btn h-11 px-4 rounded-xl bg-[var(--papel-sombra)] text-[var(--contorno)] font-bold cursor-pointer"
                >
                  Exit
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Collapsible Live Chat Transcript Drawer */}
        {chatDrawerOpen && (
          <section
            aria-label="Recent chat messages"
            className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:w-80 max-h-[42dvh] rounded-2xl bg-[var(--papel-claro)]/95 border-2 border-[var(--contorno)] flex flex-col overflow-hidden shadow-lg z-20"
          >
            <div className="shrink-0 px-3.5 py-2 flex items-center justify-between bg-[var(--papel-sombra)] border-b border-[var(--contorno)]/20">
              <span className="text-xs font-extrabold text-[var(--contorno)]">
                Room Chat (ephemeral)
              </span>
              <button
                type="button"
                onClick={() => setChatDrawerOpen(false)}
                className="chibi-btn h-7 w-7 rounded-lg flex items-center justify-center hover:bg-black/5 cursor-pointer"
                aria-label="Close chat log"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              ref={chatScrollRef}
              className="flex-1 min-h-[120px] max-h-60 overflow-y-auto p-3 flex flex-col gap-1.5 text-[15px] chibi-scroll"
            >
              {chatLog.length === 0 ? (
                <p className="text-xs text-[var(--contorno-suave)]">
                  Say hello! Messages appear overhead and vanish when you leave.
                </p>
              ) : (
                chatLog.map((line) => (
                  <div
                    key={line.id}
                    className={`text-sm leading-snug break-words ${
                      line.isSystem
                        ? 'text-xs text-[var(--contorno-suave)] italic'
                        : line.isSelf
                          ? 'text-[var(--contorno)]'
                          : 'text-[var(--contorno)]'
                    }`}
                  >
                    {!line.isSystem && (
                      <span
                        className="font-extrabold mr-1.5"
                        style={{
                          color: line.isSelf ? 'var(--morado)' : 'var(--marino)',
                        }}
                      >
                        {line.nick}:
                      </span>
                    )}
                    <span>{line.text}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </main>

      {/* Paper Bottom Chat & Emote Dock (touch targets >= 44px) */}
      <footer className="shrink-0 px-3 py-2.5 sm:px-5 bg-[var(--papel)] border-t-2 border-[var(--contorno)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2 z-20">
        {/* Thumb-reachable emotes + Chat history toggle */}
        <div className="flex items-center gap-1.5 justify-between sm:justify-start shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => triggerEmote('wave')}
              className="chibi-btn min-h-[44px] px-3 rounded-xl bg-[var(--papel-sombra)] hover:bg-[var(--lavanda)]/60 border border-[var(--contorno)]/30 flex items-center gap-1.5 text-xs font-bold text-[var(--contorno)] cursor-pointer whitespace-nowrap"
              title="Wave (Shortcut: 1)"
            >
              <Hand className="w-4 h-4" />
              <span>Wave</span>
            </button>
            <button
              type="button"
              onClick={() => triggerEmote('celebrate')}
              className="chibi-btn min-h-[44px] px-3 rounded-xl bg-[var(--papel-sombra)] hover:bg-[var(--mostaza)]/45 border border-[var(--contorno)]/30 flex items-center gap-1.5 text-xs font-bold text-[var(--contorno)] cursor-pointer whitespace-nowrap"
              title="Jump (Shortcut: 2)"
            >
              <Sparkles className="w-4 h-4" />
              <span>Jump</span>
            </button>
            <button
              type="button"
              onClick={triggerSitToggle}
              className={`chibi-btn min-h-[44px] px-3 rounded-xl border flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                isSitting
                  ? 'bg-[var(--marino)] text-[var(--papel)] border-[var(--contorno)]'
                  : 'bg-[var(--papel-sombra)] text-[var(--contorno)] border-[var(--contorno)]/30 hover:bg-[var(--lavanda)]/60'
              }`}
              title="Sit or stand (Shortcut: 3)"
            >
              <span>{isSitting ? 'Stand' : 'Sit'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setChatDrawerOpen((o) => !o)}
            className={`chibi-btn min-h-[44px] px-3 rounded-xl border flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
              chatDrawerOpen
                ? 'bg-[var(--lavanda)] text-[var(--contorno)] border-[var(--contorno)]'
                : 'bg-[var(--papel-claro)] text-[var(--contorno-suave)] border-[var(--contorno)]/30'
            }`}
            aria-label="Toggle chat log"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="hidden md:inline">Log</span>
          </button>
        </div>

        {/* Chat Input Form */}
        <form onSubmit={handleSendChat} className="flex-1 min-w-0 flex items-center gap-2">
          <input
            ref={chatInputRef}
            type="text"
            value={chatText}
            maxLength={MAX_CHAT_LENGTH}
            onChange={(e) => setChatText(e.target.value)}
            placeholder="Say something in the café… (Enter to chat)"
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[var(--papel-claro)] border-2 border-[var(--contorno)]/30 text-[15px] font-medium text-[var(--contorno)] placeholder:text-[var(--contorno-suave)]/60 focus:border-[var(--marino)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!chatText.trim()}
            className="chibi-btn h-11 px-4 rounded-xl bg-[var(--mostaza)] text-[var(--contorno)] font-extrabold text-sm border-2 border-[var(--contorno)] flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-45"
            style={{ boxShadow: '0 2px 0 var(--mostaza-sombra)' }}
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </footer>
    </div>
  );
}
