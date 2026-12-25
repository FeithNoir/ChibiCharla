import { type CharacterAppearance } from '../character-core';
import {
  type EmoteType,
  type FacingDir,
  type ServerMessage,
  REALTIME_PROTOCOL_VERSION,
  ServerMessageSchema,
  roundCoord,
} from './protocol';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'closed';

export interface RealtimeConnectOptions {
  room: string;
  nick: string;
  look: CharacterAppearance;
  x: number;
  y: number;
  facing: FacingDir;
}

export interface RealtimeTransport {
  connect(opts: RealtimeConnectOptions): void;
  updateSessionLook(look: CharacterAppearance): void;
  updateSessionPosition(x: number, y: number, facing: FacingDir): void;
  sendMove(x: number, y: number, tx: number, ty: number, facing: FacingDir): void;
  sendChat(text: string): void;
  sendEmote(emote: EmoteType): void;
  sendDrink(drink: string | null): void;
  sendLook(look: CharacterAppearance): void;
  sendPing(): void;
  disconnect(): void;
  onMessage(handler: (msg: ServerMessage) => void): () => void;
  onStateChange(handler: (state: ConnectionState, attempt: number) => void): () => void;
}

const BACKOFF_MS = [1000, 2000, 4000, 8000, 15000];

/**
 * Real WebSocket transport connecting directly to the ephemeral Express ws server.
 * Handles exponential-backoff reconnection (1s, 2s, 4s, 8s, max 15s) and re-joins cleanly.
 */
export class WebSocketRealtimeTransport implements RealtimeTransport {
  private ws: WebSocket | null = null;
  private opts: RealtimeConnectOptions | null = null;
  private manualClose = false;
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private state: ConnectionState = 'closed';
  private messageListeners = new Set<(msg: ServerMessage) => void>();
  private stateListeners = new Set<(state: ConnectionState, attempt: number) => void>();

  private setState(next: ConnectionState) {
    this.state = next;
    for (const listener of this.stateListeners) {
      listener(next, this.reconnectAttempt);
    }
  }

  private getWsUrl(): string {
    const raw = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
    if (raw) {
      try {
        const normalized = raw
          .replace(/^https:\/\//i, 'wss://')
          .replace(/^http:\/\//i, 'ws://');
        const url = new URL(normalized);
        if (url.pathname === '' || url.pathname === '/') {
          url.pathname = '/ws';
        }
        return url.toString();
      } catch {
        // Fallback to same-origin default if VITE_WS_URL is malformed
      }
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  connect(opts: RealtimeConnectOptions): void {
    this.opts = { ...opts };
    this.manualClose = false;
    this.reconnectAttempt = 0;
    this.clearReconnectTimer();
    this.openSocket();
  }

  updateSessionLook(look: CharacterAppearance): void {
    if (this.opts) {
      this.opts.look = look;
    }
  }

  updateSessionPosition(x: number, y: number, facing: FacingDir): void {
    if (this.opts) {
      this.opts.x = x;
      this.opts.y = y;
      this.opts.facing = facing;
    }
  }

  private openSocket(): void {
    if (this.manualClose || !this.opts) return;
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }

    this.setState(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

    let socket: WebSocket;
    try {
      socket = new WebSocket(this.getWsUrl());
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket || !this.opts) return;
      this.reconnectAttempt = 0;
      this.setState('connected');
      this.sendRaw({
        v: REALTIME_PROTOCOL_VERSION,
        type: 'join',
        room: this.opts.room,
        nick: this.opts.nick,
        look: this.opts.look,
        x: roundCoord(this.opts.x),
        y: roundCoord(this.opts.y),
        facing: this.opts.facing,
      });
    };

    socket.onmessage = (event) => {
      if (this.ws !== socket || typeof event.data !== 'string') return;
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(event.data);
      } catch {
        return;
      }
      const validated = ServerMessageSchema.safeParse(parsedJson);
      if (!validated.success) return;
      for (const listener of this.messageListeners) {
        listener(validated.data);
      }
    };

    socket.onclose = () => {
      if (this.ws !== socket) return;
      this.ws = null;
      if (this.manualClose) {
        this.setState('closed');
      } else {
        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      // onclose handles backoff reconnection cleanly
    };
  }

  private scheduleReconnect(): void {
    if (this.manualClose || this.reconnectTimer !== null) return;
    const delay = BACKOFF_MS[Math.min(this.reconnectAttempt, BACKOFF_MS.length - 1)];
    this.reconnectAttempt++;
    this.setState('reconnecting');
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private sendRaw(payload: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(payload));
  }

  sendMove(x: number, y: number, tx: number, ty: number, facing: FacingDir): void {
    this.updateSessionPosition(tx, ty, facing);
    this.sendRaw({
      v: REALTIME_PROTOCOL_VERSION,
      type: 'move',
      x: roundCoord(x),
      y: roundCoord(y),
      tx: roundCoord(tx),
      ty: roundCoord(ty),
      facing,
      sentAt: Date.now(),
    });
  }

  sendChat(text: string): void {
    this.sendRaw({
      v: REALTIME_PROTOCOL_VERSION,
      type: 'chat',
      text,
    });
  }

  sendEmote(emote: EmoteType): void {
    this.sendRaw({
      v: REALTIME_PROTOCOL_VERSION,
      type: 'emote',
      emote,
    });
  }

  sendDrink(drink: string | null): void {
    this.sendRaw({
      v: REALTIME_PROTOCOL_VERSION,
      type: 'drink',
      drink,
    });
  }

  sendLook(look: CharacterAppearance): void {
    this.updateSessionLook(look);
    this.sendRaw({
      v: REALTIME_PROTOCOL_VERSION,
      type: 'look',
      look,
    });
  }

  sendPing(): void {
    this.sendRaw({
      v: REALTIME_PROTOCOL_VERSION,
      type: 'ping',
      t: performance.now(),
    });
  }

  disconnect(): void {
    this.manualClose = true;
    this.clearReconnectTimer();
    if (this.ws) {
      try {
        this.ws.close(1000, 'user_left');
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.setState('closed');
  }

  onMessage(handler: (msg: ServerMessage) => void): () => void {
    this.messageListeners.add(handler);
    return () => this.messageListeners.delete(handler);
  }

  onStateChange(handler: (state: ConnectionState, attempt: number) => void): () => void {
    this.stateListeners.add(handler);
    handler(this.state, this.reconnectAttempt);
    return () => this.stateListeners.delete(handler);
  }
}
