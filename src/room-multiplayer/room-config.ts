export interface Point2D {
  x: number;
  y: number;
}

export interface RoomConfig {
  id: string;
  backgroundUrl: string;
  aspectWidth: number;
  aspectHeight: number;
  /** Walkable floor polygon in normalized 0..1 coordinates. */
  walkablePolygon: Point2D[];
  spawnPoint: Point2D;
}

export const CAFE_ROOM_CONFIG: RoomConfig = {
  id: 'woodheart-cafe',
  backgroundUrl: '/src/assets/images/chibi_cafe_room_bg_1798063377381.jpg',
  aspectWidth: 16,
  aspectHeight: 9,
  // Carefully traced along the open honey-oak plank floor in chibi_cafe_room_bg
  walkablePolygon: [
    { x: 0.06, y: 0.72 }, // near left doorway threshold
    { x: 0.12, y: 0.69 }, // front-left of counter
    { x: 0.44, y: 0.69 }, // front-right of counter
    { x: 0.49, y: 0.655 }, // behind potted plant edge
    { x: 0.87, y: 0.655 }, // along back baseboard wall
    { x: 0.89, y: 0.74 }, // beside cozy armchair
    { x: 0.94, y: 0.78 }, // lower right open floor
    { x: 0.92, y: 0.955 }, // bottom right floor margin
    { x: 0.06, y: 0.955 }, // bottom left floor margin
  ],
  spawnPoint: { x: 0.5, y: 0.8 },
};

function pointInPolygon(p: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function closestPointOnSegment(p: Point2D, a: Point2D, b: Point2D): Point2D {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return a;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return { x: a.x + t * dx, y: a.y + t * dy };
}

/**
 * Clamp any click or movement position strictly inside the room's walkable polygon.
 */
export function clampToWalkableArea(x: number, y: number, config: RoomConfig = CAFE_ROOM_CONFIG): Point2D {
  const p = {
    x: Math.max(0.02, Math.min(0.98, x)),
    y: Math.max(0.02, Math.min(0.98, y)),
  };
  const poly = config.walkablePolygon;
  if (pointInPolygon(p, poly)) return p;

  let best: Point2D = poly[0];
  let bestDistSq = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const proj = closestPointOnSegment(p, a, b);
    const dSq = (proj.x - p.x) ** 2 + (proj.y - p.y) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = proj;
    }
  }
  return best;
}

/**
 * Compute uniform cover/fit viewport rectangle mapping normalized (0..1, 0..1)
 * coordinates consistently across desktop & mobile aspect ratios.
 */
export function computeRoomViewport(
  canvasW: number,
  canvasH: number,
  config: RoomConfig = CAFE_ROOM_CONFIG
): { ox: number; oy: number; rw: number; rh: number } {
  const targetRatio = config.aspectWidth / config.aspectHeight;
  const viewRatio = canvasW / Math.max(1, canvasH);

  // Use a gentle cover blend so the room fills the viewport lushly without losing the floor
  if (viewRatio > targetRatio) {
    const rw = canvasW;
    const rh = rw / targetRatio;
    // Anchor slightly toward bottom so floor stays fully visible
    const oy = canvasH - rh;
    return { ox: 0, oy: oy * 0.72, rw, rh };
  }
  const rh = canvasH;
  const rw = rh * targetRatio;
  const ox = (canvasW - rw) / 2;
  return { ox, oy: 0, rw, rh };
}
