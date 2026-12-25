import { z } from 'zod';
import {
  type CharacterAppearance,
  PROTOCOL_CHARACTER_VERSION,
} from '../character-core/models/types';
import { CharacterAppearanceSchema } from '../character-core/manifest/manifest';

export const REALTIME_PROTOCOL_VERSION = 1 as const;
export const MAX_ROOM_PLAYERS = 30;
export const MAX_CHAT_LENGTH = 120;
export const MAX_NICK_LENGTH = 20;

export const EmoteSchema = z.enum(['wave', 'celebrate', 'sit', 'stand']);
export type EmoteType = z.infer<typeof EmoteSchema>;

export const FacingSchema = z.enum(['left', 'right']);
export type FacingDir = z.infer<typeof FacingSchema>;

export const CafeDrinkIdSchema = z
  .enum(['matcha', 'boba', 'strawberry', 'espresso', 'cream-soda', 'taro'])
  .nullable();

export const RoomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,16}$/);

export const NicknameSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_NICK_LENGTH)
  .transform((s) => s.replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim())
  .refine((s) => s.length >= 1, 'Nickname required');

export const ChatTextSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_CHAT_LENGTH)
  .transform((s) => s.replace(/[\u0000-\u001F\u007F]/g, '').trim())
  .refine((s) => s.length >= 1, 'Empty chat');

export const NormalizedCoordSchema = z
  .number()
  .finite()
  .min(0)
  .max(1)
  .transform((n) => Math.round(n * 1000) / 1000);

export interface PlayerSnapshot {
  id: string;
  nick: string;
  look: CharacterAppearance;
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: FacingDir;
  emote: EmoteType | null;
  drink?: z.infer<typeof CafeDrinkIdSchema>;
  joinedAt: number;
}

export const PlayerSnapshotSchema = z.object({
  id: z.string().min(1).max(64),
  nick: z.string().min(1).max(32),
  look: CharacterAppearanceSchema,
  x: NormalizedCoordSchema,
  y: NormalizedCoordSchema,
  tx: NormalizedCoordSchema,
  ty: NormalizedCoordSchema,
  facing: FacingSchema,
  emote: EmoteSchema.nullable(),
  drink: CafeDrinkIdSchema.optional(),
  joinedAt: z.number().finite(),
});

/* ---------------- Client -> Server Messages ---------------- */

export const ClientMessageSchema = z.discriminatedUnion('type', [
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('join'),
    room: RoomCodeSchema,
    nick: NicknameSchema,
    look: CharacterAppearanceSchema,
    x: NormalizedCoordSchema,
    y: NormalizedCoordSchema,
    facing: FacingSchema.optional(),
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('move'),
    x: NormalizedCoordSchema,
    y: NormalizedCoordSchema,
    tx: NormalizedCoordSchema,
    ty: NormalizedCoordSchema,
    facing: FacingSchema,
    sentAt: z.number().finite().optional(),
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('chat'),
    text: ChatTextSchema,
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('emote'),
    emote: EmoteSchema,
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('look'),
    look: CharacterAppearanceSchema,
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('drink'),
    drink: CafeDrinkIdSchema,
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('ping'),
    t: z.number().finite(),
  }),
]);

export type ClientMessage = z.infer<typeof ClientMessageSchema>;

/* ---------------- Server -> Client Messages ---------------- */

export const ServerMessageSchema = z.discriminatedUnion('type', [
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('welcome'),
    selfId: z.string(),
    selfNick: z.string(),
    room: z.string(),
    players: z.array(PlayerSnapshotSchema),
    serverTime: z.number(),
    capacity: z.number(),
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('room_full'),
    room: z.string(),
    suggestedRoom: z.string(),
    capacity: z.number(),
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('presence_join'),
    player: PlayerSnapshotSchema,
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('presence_leave'),
    id: z.string(),
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('move'),
    from: z.string(),
    x: NormalizedCoordSchema,
    y: NormalizedCoordSchema,
    tx: NormalizedCoordSchema,
    ty: NormalizedCoordSchema,
    facing: FacingSchema,
    sentAt: z.number().optional(),
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('chat'),
    from: z.string(),
    nick: z.string(),
    text: z.string().max(MAX_CHAT_LENGTH),
    at: z.number(),
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('emote'),
    from: z.string(),
    emote: EmoteSchema,
    at: z.number(),
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('look'),
    from: z.string(),
    look: CharacterAppearanceSchema,
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('drink'),
    from: z.string(),
    drink: CafeDrinkIdSchema,
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('rate_limited'),
    action: z.enum(['chat', 'move', 'look', 'emote']),
    retryAfterMs: z.number(),
  }),
  z.object({
    v: z.literal(REALTIME_PROTOCOL_VERSION),
    type: z.literal('pong'),
    t: z.number(),
    serverTime: z.number(),
  }),
]);

export type ServerMessage = z.infer<typeof ServerMessageSchema>;

export function roundCoord(val: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 0.5));
  return Math.round(clamped * 1000) / 1000;
}

export function normalizeRoomCode(input: string): string {
  const cleaned = input.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);
  return cleaned.length >= 3 ? cleaned : 'CAFE-1';
}

export function defaultAppearancePayload(): CharacterAppearance {
  return {
    v: PROTOCOL_CHARACTER_VERSION,
    eyes: 'eyes-1',
    mouth: 'mouth-1',
    hair: 'hair-1',
    top: 'top-1',
    bottom: 'bottom-1',
    shoes: 'shoes-1',
  };
}

/**
 * Duration formula from spec: 5 s + 40 ms/char, capped at 12 s.
 */
export function computeBubbleDurationMs(text: string): number {
  return Math.min(12000, 5000 + text.length * 40);
}
