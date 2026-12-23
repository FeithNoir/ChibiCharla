export interface RealFrameAnchor {
  headTopY: number;
  headCX: number;
  headWidth: number;
  baseBotY: number;
  utop: [number, number, number, number]; // minx, miny, maxx, maxy
  ubot: [number, number, number, number]; // minx, miny, maxx, maxy
  footMinX: number;
  footMaxX: number;
  /** -1 faces left slightly (idle/wave/celebrate), 1 faces right (walk row) */
  faceDir: -1 | 0 | 1;
  sitting: boolean;
  happy: boolean;
}

/**
 * Exact measured pixel landmarks from public/assets/base-female/base-sprite-sheet.png
 * (2688×1512, 6×4, 448×378 frames) plus matching underwear-top / underwear-bottom bounds.
 * Used strictly when the real base sprite sheet is loaded so overlay layers fit snugly.
 */
export const REAL_BASE_ANCHORS: RealFrameAnchor[][] = [
  // Row 0: Idle (6 frames)
  [
    { headTopY: 67, headCX: 224, headWidth: 124, baseBotY: 363, utop: [191, 205, 251, 266], ubot: [189, 256, 253, 290], footMinX: 195, footMaxX: 252, faceDir: -1, sitting: false, happy: false },
    { headTopY: 67, headCX: 223, headWidth: 125, baseBotY: 363, utop: [191, 205, 250, 266], ubot: [189, 257, 253, 290], footMinX: 194, footMaxX: 251, faceDir: -1, sitting: false, happy: false },
    { headTopY: 67, headCX: 223, headWidth: 124, baseBotY: 363, utop: [190, 205, 250, 266], ubot: [188, 257, 252, 290], footMinX: 194, footMaxX: 251, faceDir: -1, sitting: false, happy: false },
    { headTopY: 67, headCX: 222, headWidth: 124, baseBotY: 363, utop: [190, 205, 250, 266], ubot: [188, 257, 252, 290], footMinX: 194, footMaxX: 251, faceDir: -1, sitting: false, happy: false },
    { headTopY: 67, headCX: 222, headWidth: 124, baseBotY: 363, utop: [190, 205, 250, 266], ubot: [188, 257, 252, 290], footMinX: 194, footMaxX: 251, faceDir: -1, sitting: false, happy: false },
    { headTopY: 67, headCX: 222, headWidth: 125, baseBotY: 364, utop: [190, 205, 250, 266], ubot: [188, 257, 252, 290], footMinX: 194, footMaxX: 251, faceDir: -1, sitting: false, happy: false },
  ],
  // Row 1: Walk (6 frames facing right)
  [
    { headTopY: 65, headCX: 229, headWidth: 124, baseBotY: 361, utop: [204, 204, 263, 265], ubot: [200, 257, 264, 289], footMinX: 189, footMaxX: 260, faceDir: 1, sitting: false, happy: false },
    { headTopY: 65, headCX: 228, headWidth: 124, baseBotY: 362, utop: [203, 204, 263, 265], ubot: [200, 257, 263, 290], footMinX: 200, footMaxX: 241, faceDir: 1, sitting: false, happy: false },
    { headTopY: 65, headCX: 228, headWidth: 124, baseBotY: 361, utop: [202, 204, 264, 265], ubot: [200, 253, 264, 287], footMinX: 166, footMaxX: 287, faceDir: 1, sitting: false, happy: false },
    { headTopY: 65, headCX: 227, headWidth: 124, baseBotY: 362, utop: [203, 204, 262, 265], ubot: [199, 256, 263, 289], footMinX: 199, footMaxX: 235, faceDir: 1, sitting: false, happy: false },
    { headTopY: 65, headCX: 227, headWidth: 124, baseBotY: 361, utop: [203, 204, 263, 265], ubot: [199, 257, 263, 290], footMinX: 189, footMaxX: 259, faceDir: 1, sitting: false, happy: false },
    { headTopY: 65, headCX: 227, headWidth: 124, baseBotY: 361, utop: [200, 204, 263, 265], ubot: [199, 254, 263, 287], footMinX: 166, footMaxX: 287, faceDir: 1, sitting: false, happy: false },
  ],
  // Row 2: Wave (6 frames)
  [
    { headTopY: 65, headCX: 223, headWidth: 125, baseBotY: 364, utop: [186, 204, 246, 265], ubot: [185, 257, 248, 291], footMinX: 191, footMaxX: 259, faceDir: -1, sitting: false, happy: true },
    { headTopY: 65, headCX: 223, headWidth: 125, baseBotY: 364, utop: [185, 204, 245, 265], ubot: [184, 257, 248, 291], footMinX: 190, footMaxX: 257, faceDir: -1, sitting: false, happy: true },
    { headTopY: 65, headCX: 222, headWidth: 125, baseBotY: 364, utop: [185, 204, 245, 265], ubot: [184, 257, 248, 291], footMinX: 188, footMaxX: 256, faceDir: -1, sitting: false, happy: true },
    { headTopY: 65, headCX: 221, headWidth: 125, baseBotY: 364, utop: [185, 204, 245, 265], ubot: [183, 257, 247, 291], footMinX: 187, footMaxX: 255, faceDir: -1, sitting: false, happy: true },
    { headTopY: 65, headCX: 221, headWidth: 125, baseBotY: 364, utop: [182, 204, 244, 264], ubot: [183, 257, 247, 291], footMinX: 187, footMaxX: 255, faceDir: -1, sitting: false, happy: true },
    { headTopY: 65, headCX: 222, headWidth: 126, baseBotY: 365, utop: [184, 204, 244, 265], ubot: [183, 257, 247, 291], footMinX: 188, footMaxX: 257, faceDir: -1, sitting: false, happy: true },
  ],
  // Row 3: Celebrate (0–3 jump/cheer, 4 sit, 5 settle)
  [
    { headTopY: 88, headCX: 221, headWidth: 124, baseBotY: 366, utop: [193, 228, 254, 289], ubot: [192, 276, 257, 311], footMinX: 189, footMaxX: 256, faceDir: -1, sitting: false, happy: true },
    { headTopY: 66, headCX: 225, headWidth: 125, baseBotY: 366, utop: [189, 204, 252, 265], ubot: [191, 256, 255, 289], footMinX: 190, footMaxX: 253, faceDir: -1, sitting: false, happy: true },
    { headTopY: 39, headCX: 220, headWidth: 123, baseBotY: 325, utop: [206, 172, 271, 233], ubot: [204, 226, 269, 259], footMinX: 186, footMaxX: 248, faceDir: 0, sitting: false, happy: true },
    { headTopY: 54, headCX: 224, headWidth: 125, baseBotY: 354, utop: [189, 191, 252, 251], ubot: [191, 245, 255, 277], footMinX: 193, footMaxX: 254, faceDir: -1, sitting: false, happy: true },
    { headTopY: 103, headCX: 221, headWidth: 125, baseBotY: 364, utop: [189, 242, 252, 302], ubot: [190, 293, 254, 327], footMinX: 176, footMaxX: 270, faceDir: -1, sitting: true, happy: false },
    { headTopY: 67, headCX: 223, headWidth: 125, baseBotY: 366, utop: [191, 205, 251, 267], ubot: [190, 258, 254, 291], footMinX: 195, footMaxX: 252, faceDir: -1, sitting: false, happy: true },
  ],
];
