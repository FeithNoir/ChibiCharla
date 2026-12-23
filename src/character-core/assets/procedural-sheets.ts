import {
  type SpriteGridSpec,
  HALF_SHEET_SPEC,
} from '../models/types';
import { REAL_BASE_ANCHORS } from './real-base-anchors';

/**
 * Shared warm storybook ink and palette matching ChibiCharla & Woodheart Cafe.
 */
const INK = '#3A2520';
const SKIN = '#FADFC9';
const SKIN_SHADE = '#ECC1A6';
const BLUSH = 'rgba(243, 162, 153, 0.72)';

export type ProceduralAlignMode = 'fallback' | 'aligned-to-real-base';

interface Pose {
  /** Center X in logical 448×378 frame coordinates */
  cx: number;
  /** Vertical body offset (negative moves upward, e.g., jump) */
  bodyY: number;
  /** Subtle breathing / squash-stretch */
  headBobY: number;
  headTilt: number;
  /** Horizontal lean for walk */
  facingProfile: number; // 0 = front, 1 = slightly turned right, -1 = slightly left
  /** Arm angles in radians relative to straight down */
  leftArmAngle: number;
  rightArmAngle: number;
  /** Raise right hand wave offset */
  waveAngle: number;
  /** Leg swing offsets (in logical px) */
  leftLegX: number;
  leftLegY: number;
  rightLegX: number;
  rightLegY: number;
  /** Eye blink factor (0 = open, 1 = closed) */
  blink: number;
  /** Expression modifier for mouth/hair sway */
  happy: boolean;
  sitting: boolean;
  hairSway: number;
}

/**
 * Compute deterministic frame pose in logical 448×378 space
 * for the standalone procedural fallback character mannequin.
 */
function computePose(row: number, col: number): Pose {
  const base: Pose = {
    cx: 224,
    bodyY: 0,
    headBobY: 0,
    headTilt: 0,
    facingProfile: 0,
    leftArmAngle: 0.22,
    rightArmAngle: -0.22,
    waveAngle: 0,
    leftLegX: -20,
    leftLegY: 0,
    rightLegX: 20,
    rightLegY: 0,
    blink: 0,
    happy: false,
    sitting: false,
    hairSway: 0,
  };

  if (row === 0) {
    const phase = (col / 6) * Math.PI * 2;
    const breath = Math.sin(phase);
    base.headBobY = breath * 4;
    base.bodyY = breath * 2;
    base.leftArmAngle = 0.22 + breath * 0.04;
    base.rightArmAngle = -0.22 - breath * 0.04;
    base.blink = col === 4 ? 1 : col === 3 ? 0.2 : 0;
    base.hairSway = Math.sin(phase + 0.5) * 4;
    return base;
  }

  if (row === 1) {
    const phase = (col / 6) * Math.PI * 2;
    const stride = Math.sin(phase);
    const bounce = Math.abs(Math.sin(phase));
    base.facingProfile = 0.85;
    base.bodyY = -bounce * 10;
    base.headBobY = -bounce * 6 + 2;
    base.headTilt = stride * 0.035;
    base.leftLegX = -16 + stride * 24;
    base.rightLegX = 16 - stride * 24;
    base.leftLegY = Math.max(0, stride) * -14;
    base.rightLegY = Math.max(0, -stride) * -14;
    base.leftArmAngle = 0.25 - stride * 0.52;
    base.rightArmAngle = -0.25 + stride * 0.52;
    base.hairSway = -8 + stride * 10;
    return base;
  }

  if (row === 2) {
    const swing = Math.sin((col / 5) * Math.PI * 2);
    base.headTilt = -0.07 + swing * 0.03;
    base.headBobY = Math.sin((col / 5) * Math.PI) * -4;
    base.leftArmAngle = 0.3;
    base.rightArmAngle = -2.55;
    base.waveAngle = swing * 0.35;
    base.happy = true;
    base.hairSway = swing * 5;
    return base;
  }

  if (col <= 3) {
    const jumpOffsets = [4, -18, -56, -10];
    const armAngles = [0.65, 2.35, 2.68, 2.1];
    base.bodyY = jumpOffsets[col];
    base.headBobY = col === 2 ? -6 : col === 0 ? 5 : 0;
    base.leftArmAngle = armAngles[col];
    base.rightArmAngle = -armAngles[col];
    base.leftLegY = col === 2 ? -10 : 0;
    base.rightLegY = col === 2 ? -16 : 0;
    base.leftLegX = col === 2 ? -28 : -20;
    base.rightLegX = col === 2 ? 28 : 20;
    base.happy = true;
    base.hairSway = col === 2 ? 12 : -4;
    return base;
  }

  if (col === 4) {
    base.sitting = true;
    base.bodyY = 42;
    base.headBobY = 2;
    base.leftArmAngle = 0.38;
    base.rightArmAngle = -0.38;
    base.leftLegX = -26;
    base.rightLegX = 26;
    base.hairSway = 2;
    return base;
  }

  base.bodyY = 2;
  base.happy = true;
  return base;
}

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  radius: number,
  fill: string,
  lineWidth = 7
) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = radius * 2 + lineWidth * 1.4;
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = radius * 2;
  ctx.stroke();
}

function drawRoundedRect(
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
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getLandmarks(pose: Pose) {
  const footY = 364 + pose.bodyY;
  const hipY = footY - (pose.sitting ? 34 : 62);
  const shoulderY = hipY - 76;
  const headCenterY = shoulderY - 82 + pose.headBobY;
  const headRx = 79;
  const headRy = 72;
  const faceShiftX = pose.facingProfile * 11;

  const leftShoulder = { x: pose.cx - 32, y: shoulderY + 12 };
  const rightShoulder = { x: pose.cx + 32, y: shoulderY + 12 };
  const armLen = 58;
  const leftHand = {
    x: leftShoulder.x - Math.sin(pose.leftArmAngle) * armLen,
    y: leftShoulder.y + Math.cos(pose.leftArmAngle) * armLen,
  };
  const rightEffAngle = pose.rightArmAngle + pose.waveAngle;
  const rightHand = {
    x: rightShoulder.x - Math.sin(rightEffAngle) * armLen,
    y: rightShoulder.y + Math.cos(rightEffAngle) * armLen,
  };

  const leftFoot = pose.sitting
    ? { x: pose.cx - 34, y: 356 }
    : { x: pose.cx + pose.leftLegX, y: footY + pose.leftLegY - 14 };
  const rightFoot = pose.sitting
    ? { x: pose.cx + 34, y: 356 }
    : { x: pose.cx + pose.rightLegX, y: footY + pose.rightLegY - 14 };

  return {
    footY,
    hipY,
    shoulderY,
    headCenterY,
    headRx,
    headRy,
    faceShiftX,
    leftShoulder,
    rightShoulder,
    leftHand,
    rightHand,
    leftFoot,
    rightFoot,
  };
}

/* ============================================================
 * ORIGINAL PROCEDURAL FALLBACK LAYERS (kept intact as fallback)
 * ============================================================ */

function drawBodyLayer(ctx: CanvasRenderingContext2D, pose: Pose) {
  const lm = getLandmarks(pose);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (pose.sitting) {
    drawCapsule(ctx, pose.cx - 24, lm.hipY + 8, lm.leftFoot.x, lm.leftFoot.y, 17, SKIN, 6);
    drawCapsule(ctx, pose.cx + 24, lm.hipY + 8, lm.rightFoot.x, lm.rightFoot.y, 17, SKIN, 6);
    for (const f of [lm.leftFoot, lm.rightFoot]) {
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 4, 21, 14, 0, 0, Math.PI * 2);
      ctx.fillStyle = SKIN;
      ctx.fill();
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  } else {
    drawCapsule(ctx, pose.cx - 20, lm.hipY + 8, lm.leftFoot.x, lm.leftFoot.y, 16, SKIN, 6);
    drawCapsule(ctx, pose.cx + 20, lm.hipY + 8, lm.rightFoot.x, lm.rightFoot.y, 16, SKIN, 6);
    for (const [idx, f] of [lm.leftFoot, lm.rightFoot].entries()) {
      const sideShift = pose.facingProfile * 8 + (idx === 0 ? -2 : 2);
      ctx.beginPath();
      ctx.ellipse(f.x + sideShift, f.y + 6, 19, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = SKIN;
      ctx.fill();
      ctx.lineWidth = 6.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  drawCapsule(ctx, lm.leftShoulder.x, lm.leftShoulder.y, lm.leftHand.x, lm.leftHand.y, 13.5, SKIN, 6);
  drawCapsule(ctx, lm.rightShoulder.x, lm.rightShoulder.y, lm.rightHand.x, lm.rightHand.y, 13.5, SKIN, 6);

  for (const h of [lm.leftHand, lm.rightHand]) {
    ctx.beginPath();
    ctx.arc(h.x, h.y, 14, 0, Math.PI * 2);
    ctx.fillStyle = SKIN;
    ctx.fill();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(pose.cx - 34, lm.shoulderY + 6);
  ctx.quadraticCurveTo(pose.cx, lm.shoulderY - 2, pose.cx + 34, lm.shoulderY + 6);
  ctx.lineTo(pose.cx + 42, lm.hipY + 12);
  ctx.quadraticCurveTo(pose.cx, lm.hipY + 26, pose.cx - 42, lm.hipY + 12);
  ctx.closePath();
  ctx.fillStyle = SKIN;
  ctx.fill();
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.fillStyle = SKIN_SHADE;
  ctx.fillRect(pose.cx - 12, lm.shoulderY - 14, 24, 18);

  ctx.save();
  ctx.translate(pose.cx, lm.headCenterY);
  ctx.rotate(pose.headTilt);

  for (const dir of [-1, 1]) {
    const earX = dir * (lm.headRx - 4) + lm.faceShiftX * 0.2;
    ctx.beginPath();
    ctx.ellipse(earX, 8, 13, 16, dir * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = SKIN;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(earX - dir * 2, 9, 5.5, 8, dir * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = SKIN_SHADE;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(0, -lm.headRy);
  ctx.bezierCurveTo(lm.headRx * 1.05, -lm.headRy, lm.headRx * 1.08, lm.headRy * 0.72, 0, lm.headRy);
  ctx.bezierCurveTo(-lm.headRx * 1.08, lm.headRy * 0.72, -lm.headRx * 1.05, -lm.headRy, 0, -lm.headRy);
  ctx.closePath();
  ctx.fillStyle = SKIN;
  ctx.fill();

  const grad = ctx.createRadialGradient(
    lm.faceShiftX * 0.5,
    18,
    10,
    lm.faceShiftX * 0.5,
    24,
    84
  );
  grad.addColorStop(0, 'rgba(255, 250, 242, 0.25)');
  grad.addColorStop(1, 'rgba(236, 193, 166, 0.28)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 6.8;
  ctx.strokeStyle = INK;
  ctx.stroke();

  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(lm.faceShiftX + dir * 39, 25, 13.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = BLUSH;
    ctx.fill();
  }

  ctx.restore();
}

function drawUnderwearBottom(ctx: CanvasRenderingContext2D, pose: Pose) {
  const lm = getLandmarks(pose);
  ctx.beginPath();
  ctx.moveTo(pose.cx - 42, lm.hipY - 4);
  ctx.lineTo(pose.cx + 42, lm.hipY - 4);
  ctx.lineTo(pose.cx + 44, lm.hipY + 24);
  ctx.quadraticCurveTo(pose.cx + 22, lm.hipY + 30, pose.cx, lm.hipY + 22);
  ctx.quadraticCurveTo(pose.cx - 22, lm.hipY + 30, pose.cx - 44, lm.hipY + 24);
  ctx.closePath();
  ctx.fillStyle = '#F7EFE3';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawUnderwearTop(ctx: CanvasRenderingContext2D, pose: Pose) {
  const lm = getLandmarks(pose);
  ctx.beginPath();
  ctx.moveTo(pose.cx - 32, lm.shoulderY + 6);
  ctx.lineTo(pose.cx + 32, lm.shoulderY + 6);
  ctx.lineTo(pose.cx + 38, lm.hipY - 2);
  ctx.quadraticCurveTo(pose.cx, lm.hipY + 6, pose.cx - 38, lm.hipY - 2);
  ctx.closePath();
  ctx.fillStyle = '#F7EFE3';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawBottomLayer(ctx: CanvasRenderingContext2D, pose: Pose, assetKey: string) {
  const lm = getLandmarks(pose);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (assetKey.includes('skirt')) {
    const topY = lm.hipY - 12;
    const hemY = pose.sitting ? lm.hipY + 34 : lm.hipY + 42;
    ctx.beginPath();
    ctx.moveTo(pose.cx - 40, topY);
    ctx.lineTo(pose.cx + 40, topY);
    ctx.lineTo(pose.cx + 62, hemY);
    ctx.quadraticCurveTo(pose.cx, hemY + 14, pose.cx - 62, hemY);
    ctx.closePath();
    ctx.fillStyle = '#363C5B';
    ctx.fill();
    ctx.lineWidth = 6.2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    ctx.strokeStyle = '#252940';
    ctx.lineWidth = 4;
    for (const offset of [-32, -16, 0, 16, 32]) {
      ctx.beginPath();
      ctx.moveTo(pose.cx + offset * 0.72, topY + 6);
      ctx.lineTo(pose.cx + offset * 1.16, hemY + 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#C1C4E8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(pose.cx - 56, hemY - 7);
    ctx.quadraticCurveTo(pose.cx, hemY + 6, pose.cx + 56, hemY - 7);
    ctx.stroke();
  } else {
    const legColor = '#78815A';
    const shade = '#5D6545';
    if (pose.sitting) {
      drawCapsule(ctx, pose.cx - 24, lm.hipY + 4, lm.leftFoot.x, lm.leftFoot.y - 6, 21, legColor, 6.2);
      drawCapsule(ctx, pose.cx + 24, lm.hipY + 4, lm.rightFoot.x, lm.rightFoot.y - 6, 21, legColor, 6.2);
    } else {
      drawCapsule(ctx, pose.cx - 22, lm.hipY + 2, lm.leftFoot.x, lm.leftFoot.y - 8, 20, legColor, 6.2);
      drawCapsule(ctx, pose.cx + 22, lm.hipY + 2, lm.rightFoot.x, lm.rightFoot.y - 8, 20, legColor, 6.2);
    }
    drawRoundedRect(ctx, pose.cx - 43, lm.hipY - 12, 86, 28, 12);
    ctx.fillStyle = legColor;
    ctx.fill();
    ctx.lineWidth = 6.2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    for (const dir of [-1, 1]) {
      drawRoundedRect(ctx, pose.cx + dir * 24 - 11, lm.hipY + 12, 22, 20, 5);
      ctx.fillStyle = shade;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
}

function drawShoesLayer(ctx: CanvasRenderingContext2D, pose: Pose, assetKey: string) {
  const lm = getLandmarks(pose);
  const isBoots = assetKey.includes('boots');
  const feet = [lm.leftFoot, lm.rightFoot];

  for (const [idx, f] of feet.entries()) {
    const dirShift = pose.facingProfile * 9 + (idx === 0 ? -3 : 3);
    const fx = f.x + dirShift;
    const fy = f.y + (pose.sitting ? 6 : 5);

    if (isBoots) {
      drawRoundedRect(ctx, fx - 18, fy - 24, 36, 26, 8);
      ctx.fillStyle = '#784D46';
      ctx.fill();
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(fx + pose.facingProfile * 4, fy + 2, 24, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#784D46';
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(fx - 21, fy + 7);
      ctx.quadraticCurveTo(fx + pose.facingProfile * 4, fy + 16, fx + 23, fy + 7);
      ctx.strokeStyle = '#3A2520';
      ctx.lineWidth = 6.5;
      ctx.stroke();

      ctx.fillStyle = '#E3A642';
      ctx.fillRect(fx + 5, fy - 14, 8, 6);
    } else {
      ctx.beginPath();
      ctx.ellipse(fx + pose.facingProfile * 4, fy + 1, 24, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF7EA';
      ctx.fill();
      ctx.lineWidth = 5.8;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(fx - 13, fy + 1);
      ctx.quadraticCurveTo(fx + pose.facingProfile * 4, fy - 5, fx + 17, fy + 1);
      ctx.strokeStyle = '#E3A642';
      ctx.lineWidth = 5.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(fx + (pose.facingProfile > 0 ? 15 : 0), fy + 2, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#E8D8C3';
      ctx.fill();
    }
  }
}

function drawTopLayer(ctx: CanvasRenderingContext2D, pose: Pose, assetKey: string) {
  const lm = getLandmarks(pose);
  const isHoodie = assetKey.includes('hoodie');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const baseColor = isHoodie ? '#E3A642' : '#C1C4E8';
  const shadeColor = isHoodie ? '#C4823A' : '#9AA0D4';

  const leftElbow = {
    x: lm.leftShoulder.x + (lm.leftHand.x - lm.leftShoulder.x) * 0.68,
    y: lm.leftShoulder.y + (lm.leftHand.y - lm.leftShoulder.y) * 0.68,
  };
  const rightElbow = {
    x: lm.rightShoulder.x + (lm.rightHand.x - lm.rightShoulder.x) * 0.68,
    y: lm.rightShoulder.y + (lm.rightHand.y - lm.rightShoulder.y) * 0.68,
  };
  drawCapsule(ctx, lm.leftShoulder.x, lm.leftShoulder.y, leftElbow.x, leftElbow.y, 17, baseColor, 6);
  drawCapsule(ctx, lm.rightShoulder.x, lm.rightShoulder.y, rightElbow.x, rightElbow.y, 17, baseColor, 6);

  ctx.beginPath();
  ctx.moveTo(pose.cx - 39, lm.shoulderY + 3);
  ctx.quadraticCurveTo(pose.cx, lm.shoulderY - 8, pose.cx + 39, lm.shoulderY + 3);
  ctx.lineTo(pose.cx + 46, lm.hipY + (isHoodie ? 4 : -1));
  ctx.quadraticCurveTo(pose.cx, lm.hipY + (isHoodie ? 14 : 8), pose.cx - 46, lm.hipY + (isHoodie ? 4 : -1));
  ctx.closePath();
  ctx.fillStyle = baseColor;
  ctx.fill();
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  if (isHoodie) {
    ctx.beginPath();
    ctx.ellipse(pose.cx, lm.shoulderY + 2, 34, 15, 0, 0, Math.PI * 2);
    ctx.fillStyle = shadeColor;
    ctx.fill();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    drawRoundedRect(ctx, pose.cx - 24, lm.hipY - 28, 48, 22, 8);
    ctx.fillStyle = shadeColor;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    ctx.strokeStyle = '#FBF3E7';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(pose.cx - 10, lm.shoulderY + 12);
    ctx.lineTo(pose.cx - 12, lm.shoulderY + 36);
    ctx.moveTo(pose.cx + 10, lm.shoulderY + 12);
    ctx.lineTo(pose.cx + 12, lm.shoulderY + 36);
    ctx.stroke();
  } else {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(pose.cx, lm.shoulderY + 6);
      ctx.lineTo(pose.cx + dir * 24, lm.shoulderY - 2);
      ctx.lineTo(pose.cx + dir * 16, lm.shoulderY + 20);
      ctx.closePath();
      ctx.fillStyle = '#FBF3E7';
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.strokeStyle = shadeColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pose.cx, lm.shoulderY + 16);
    ctx.lineTo(pose.cx, lm.hipY - 4);
    ctx.stroke();
    for (const by of [lm.shoulderY + 28, lm.shoulderY + 46, lm.shoulderY + 64]) {
      ctx.beginPath();
      ctx.arc(pose.cx, by, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = '#FBF3E7';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }
}

function drawEyesLayer(ctx: CanvasRenderingContext2D, pose: Pose, assetKey: string) {
  const lm = getLandmarks(pose);
  ctx.save();
  ctx.translate(pose.cx, lm.headCenterY);
  ctx.rotate(pose.headTilt);

  const isSleepy = assetKey.includes('sleepy');
  const isViolet = assetKey.includes('violet');
  const irisColor = isSleepy ? '#8C6239' : isViolet ? '#6D5482' : '#4C3028';
  const irisGlow = isSleepy ? '#D9A760' : isViolet ? '#BFA7DB' : '#96634C';

  for (const dir of [-1, 1]) {
    const ex = lm.faceShiftX + dir * 27;
    const ey = 6;

    if (pose.blink > 0.65 || (pose.happy && isSleepy)) {
      ctx.beginPath();
      ctx.arc(ex, ey + 2, 13, Math.PI * 0.12, Math.PI * 0.88);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.stroke();
      continue;
    }

    ctx.beginPath();
    ctx.ellipse(ex, ey, 14, isSleepy ? 12 : 17.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(ex + pose.facingProfile * 2.5, ey + 1, 11.8, isSleepy ? 10 : 15, 0, 0, Math.PI * 2);
    ctx.fillStyle = irisColor;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(ex + pose.facingProfile * 2.5, ey + 7, 7.5, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = irisGlow;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(ex + pose.facingProfile * 2.5, ey + 0.5, 5.5, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#241714';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ex - 4 + pose.facingProfile * 2, ey - 5.5, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    if (isViolet) {
      ctx.beginPath();
      ctx.arc(ex + 5 + pose.facingProfile * 2, ey + 5.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.beginPath();
    if (isSleepy) {
      ctx.rect(ex - 16, ey - 16, 32, 13);
      ctx.fillStyle = SKIN;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(ex - 15, ey - 3);
      ctx.quadraticCurveTo(ex, ey - 9, ex + 15, ey - 3);
    } else {
      ctx.moveTo(ex - 14.5, ey - 5);
      ctx.quadraticCurveTo(ex, ey - 20, ex + 14.5, ey - 5);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ex - 10, ey - 25);
    ctx.quadraticCurveTo(ex, ey - (pose.happy ? 30 : 28), ex + 10, ey - 24);
    ctx.strokeStyle = '#5C3C33';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  ctx.restore();
}

function drawMouthLayer(ctx: CanvasRenderingContext2D, pose: Pose, assetKey: string) {
  const lm = getLandmarks(pose);
  ctx.save();
  ctx.translate(pose.cx + lm.faceShiftX, lm.headCenterY + 32);
  ctx.rotate(pose.headTilt);

  const isKitty = assetKey.includes('kitty');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (pose.happy && !isKitty) {
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.quadraticCurveTo(0, 18, 12, -2);
    ctx.closePath();
    ctx.fillStyle = '#D96D68';
    ctx.fill();
    ctx.stroke();
  } else if (isKitty) {
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(-6, 9, 0, 1);
    ctx.quadraticCurveTo(6, 9, 12, 0);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(0, 9.5, 10, 0);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHairLayer(ctx: CanvasRenderingContext2D, pose: Pose, assetKey: string) {
  const lm = getLandmarks(pose);
  ctx.save();
  ctx.translate(pose.cx, lm.headCenterY);
  ctx.rotate(pose.headTilt);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const isSilver = assetKey.includes('silver');
  const isPurple = assetKey.includes('purple');

  const fill = isSilver ? '#C9CDD9' : isPurple ? '#755B85' : '#E8B85B';
  const highlight = isSilver ? '#EAEDF5' : isPurple ? '#9C82AD' : '#F8DA92';
  const shade = isSilver ? '#9AA0B3' : isPurple ? '#523D60' : '#C48D35';

  if (isPurple) {
    ctx.save();
    ctx.translate(64 + pose.hairSway * 0.4, -22);
    ctx.rotate(-0.2 + pose.hairSway * 0.015);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(38, 10, 48, 72, 16, 98);
    ctx.bezierCurveTo(2, 74, -4, 34, 0, 0);
    ctx.closePath();
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.lineWidth = 6.2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(3, 5, 11, 14, 0.25, 0, Math.PI * 2);
    ctx.fillStyle = '#E3A642';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 66, -18);
    const lockBottom = isSilver ? 68 : isPurple ? 54 : 62;
    ctx.quadraticCurveTo(
      dir * (84 + (isSilver ? 2 : 0)) + pose.hairSway * 0.25,
      24,
      dir * (isSilver ? 60 : 72) + pose.hairSway * 0.4,
      lockBottom
    );
    ctx.quadraticCurveTo(dir * 52, 22, dir * 56, -8);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 6.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(-82, -4);
  ctx.bezierCurveTo(-86, -88, 86, -88, 82, -4);
  const fx = lm.faceShiftX * 0.6;
  ctx.quadraticCurveTo(56, -18, 42 + fx * 0.3, -10);
  ctx.quadraticCurveTo(28, -32, 16 + fx * 0.4, -12);
  ctx.quadraticCurveTo(0, -36, -14 + fx * 0.4, -11);
  ctx.quadraticCurveTo(-28, -30, -44 + fx * 0.3, -10);
  ctx.quadraticCurveTo(-60, -20, -82, -4);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, -26, 48, Math.PI * 1.18, Math.PI * 1.82);
  ctx.strokeStyle = highlight;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-82, -4);
  ctx.bezierCurveTo(-86, -88, 86, -88, 82, -4);
  ctx.quadraticCurveTo(56, -18, 42 + fx * 0.3, -10);
  ctx.quadraticCurveTo(28, -32, 16 + fx * 0.4, -12);
  ctx.quadraticCurveTo(0, -36, -14 + fx * 0.4, -11);
  ctx.quadraticCurveTo(-28, -30, -44 + fx * 0.3, -10);
  ctx.quadraticCurveTo(-60, -20, -82, -4);
  ctx.closePath();
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  if (!isSilver && !isPurple) {
    ctx.beginPath();
    ctx.moveTo(-4, -74);
    ctx.quadraticCurveTo(8, -102, 26, -88);
    ctx.quadraticCurveTo(10, -84, 6, -72);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  ctx.restore();
}

/* ============================================================
 * REAL BASE-FEMALE ALIGNED OVERLAY LAYERS
 * Calibrated directly to public/assets/base-female/base-sprite-sheet.png
 * ============================================================ */

function drawAlignedLayerFrame(
  ctx: CanvasRenderingContext2D,
  category: string,
  assetKey: string,
  row: number,
  col: number
) {
  const a = REAL_BASE_ANCHORS[row]?.[col] ?? REAL_BASE_ANCHORS[0][0];
  const headCenterY = a.headTopY + 69;
  const faceShift = a.faceDir * 9;
  const utopCX = (a.utop[0] + a.utop[2]) / 2;
  const utopTop = a.utop[1];
  const utopBot = a.utop[3];
  const utopW = a.utop[2] - a.utop[0];
  const ubotCX = (a.ubot[0] + a.ubot[2]) / 2;
  const ubotTop = a.ubot[1];
  const ubotBot = a.ubot[3];
  const ubotW = a.ubot[2] - a.ubot[0];
  const blink = row === 0 && col === 4;
  const hairSway = row === 1 ? Math.sin((col / 6) * Math.PI * 2) * 5 - 4 : row === 2 ? Math.sin((col / 5) * Math.PI * 2) * 4 : 0;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (category === 'bottom') {
    if (assetKey.includes('skirt')) {
      const topY = ubotTop - 6;
      const hemY = a.sitting ? ubotBot + 26 : ubotBot + 36;
      ctx.beginPath();
      ctx.moveTo(ubotCX - ubotW * 0.56, topY);
      ctx.lineTo(ubotCX + ubotW * 0.56, topY);
      ctx.lineTo(ubotCX + ubotW * 0.86, hemY);
      ctx.quadraticCurveTo(ubotCX, hemY + 12, ubotCX - ubotW * 0.86, hemY);
      ctx.closePath();
      ctx.fillStyle = '#363C5B';
      ctx.fill();
      ctx.lineWidth = 4.6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.strokeStyle = '#242840';
      ctx.lineWidth = 2.6;
      for (const frac of [-0.45, -0.22, 0, 0.22, 0.45]) {
        ctx.beginPath();
        ctx.moveTo(ubotCX + frac * ubotW * 0.9, topY + 4);
        ctx.lineTo(ubotCX + frac * ubotW * 1.4, hemY + 3);
        ctx.stroke();
      }
      ctx.strokeStyle = '#C1C4E8';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(ubotCX - ubotW * 0.78, hemY - 6);
      ctx.quadraticCurveTo(ubotCX, hemY + 5, ubotCX + ubotW * 0.78, hemY - 6);
      ctx.stroke();
    } else {
      // Olive cargo pants aligned to hip box & legs down toward ankles
      const pantColor = '#78815A';
      const shade = '#5B6443';
      const footY = a.sitting ? a.baseBotY - 12 : a.baseBotY - 14;
      const leftKneeX = ubotCX - (row === 1 ? (col % 3 === 2 ? 22 : 12) : 16);
      const rightKneeX = ubotCX + (row === 1 ? (col % 3 === 2 ? 22 : 12) : 16);
      drawCapsule(ctx, ubotCX - 16, ubotTop + 14, leftKneeX, footY, 15.5, pantColor, 4);
      drawCapsule(ctx, ubotCX + 16, ubotTop + 14, rightKneeX, footY, 15.5, pantColor, 4);
      drawRoundedRect(ctx, ubotCX - ubotW * 0.56, ubotTop - 5, ubotW * 1.12, ubotBot - ubotTop + 6, 10);
      ctx.fillStyle = pantColor;
      ctx.fill();
      ctx.lineWidth = 4.6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      for (const dir of [-1, 1]) {
        drawRoundedRect(ctx, ubotCX + dir * 20 - 8, ubotTop + 16, 16, 16, 4);
        ctx.fillStyle = shade;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }
    return;
  }

  if (category === 'shoes') {
    const isBoots = assetKey.includes('boots');
    const fxLeft = a.footMinX + 16;
    const fxRight = a.footMaxX - 16;
    const drawPair = Math.abs(fxRight - fxLeft) > 14;
    const spots = drawPair ? [fxLeft, fxRight] : [(a.footMinX + a.footMaxX) / 2];
    const fy = a.baseBotY - 8;

    for (const fx of spots) {
      if (isBoots) {
        drawRoundedRect(ctx, fx - 14, fy - 18, 28, 22, 6);
        ctx.fillStyle = '#784D46';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(fx + a.faceDir * 3, fy + 2, 18, 9.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#784D46';
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#E3A642';
        ctx.fillRect(fx + 3, fy - 10, 6, 4.5);
      } else {
        ctx.beginPath();
        ctx.ellipse(fx + a.faceDir * 3, fy + 1, 18, 9.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FFF7EA';
        ctx.fill();
        ctx.lineWidth = 4.2;
        ctx.strokeStyle = INK;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(fx - 10, fy + 1);
        ctx.quadraticCurveTo(fx + a.faceDir * 3, fy - 4, fx + 12, fy + 1);
        ctx.strokeStyle = '#E3A642';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }
    return;
  }

  if (category === 'top') {
    const isHoodie = assetKey.includes('hoodie');
    const baseColor = isHoodie ? '#E3A642' : '#C1C4E8';
    const shadeColor = isHoodie ? '#C4823A' : '#9AA0D4';

    // Fit snugly over the measured real underwear-top torso bounds
    ctx.beginPath();
    ctx.moveTo(utopCX - utopW * 0.54, utopTop - 2);
    ctx.quadraticCurveTo(utopCX, utopTop - 9, utopCX + utopW * 0.54, utopTop - 2);
    ctx.lineTo(utopCX + utopW * 0.66, utopBot + (isHoodie ? 4 : 0));
    ctx.quadraticCurveTo(utopCX, utopBot + (isHoodie ? 12 : 6), utopCX - utopW * 0.66, utopBot + (isHoodie ? 4 : 0));
    ctx.closePath();
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.lineWidth = 4.8;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Short cute shoulder caps so waving/raised arms stay completely visible & natural
    for (const dir of [-1, 1]) {
      const sy = utopTop + 10;
      const sx = utopCX + dir * (utopW * 0.52);
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, 13, 14, dir * -0.35, 0, Math.PI * 2);
      ctx.fillStyle = baseColor;
      ctx.fill();
      ctx.lineWidth = 4.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    if (isHoodie) {
      ctx.beginPath();
      ctx.ellipse(utopCX, utopTop - 1, utopW * 0.48, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      drawRoundedRect(ctx, utopCX - 18, utopBot - 22, 36, 17, 6);
      ctx.fillStyle = shadeColor;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.strokeStyle = '#FBF3E7';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(utopCX - 7, utopTop + 7);
      ctx.lineTo(utopCX - 8, utopTop + 26);
      ctx.moveTo(utopCX + 7, utopTop + 7);
      ctx.lineTo(utopCX + 8, utopTop + 26);
      ctx.stroke();
    } else {
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(utopCX, utopTop + 2);
        ctx.lineTo(utopCX + dir * 18, utopTop - 4);
        ctx.lineTo(utopCX + dir * 12, utopTop + 13);
        ctx.closePath();
        ctx.fillStyle = '#FBF3E7';
        ctx.fill();
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      ctx.strokeStyle = shadeColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(utopCX, utopTop + 10);
      ctx.lineTo(utopCX, utopBot);
      ctx.stroke();
      for (const by of [utopTop + 22, utopTop + 37, utopTop + 51]) {
        ctx.beginPath();
        ctx.arc(utopCX, by, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#FBF3E7';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }
    return;
  }

  if (category === 'eyes') {
    const isSleepy = assetKey.includes('sleepy');
    const isViolet = assetKey.includes('violet');
    const irisColor = isSleepy ? '#8C6239' : isViolet ? '#6D5482' : '#4C3028';
    const irisGlow = isSleepy ? '#D9A760' : isViolet ? '#BFA7DB' : '#96634C';
    const eyeY = headCenterY + 13;

    // Gentle cheek blush right underneath eyes on the real base face
    for (const dir of [-1, 1]) {
      const bx = a.headCX + faceShift + dir * 32;
      ctx.beginPath();
      ctx.ellipse(bx, eyeY + 18, 10, 5.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = BLUSH;
      ctx.fill();
    }

    for (const dir of [-1, 1]) {
      const ex = a.headCX + faceShift + dir * 22;
      if (blink || (a.happy && isSleepy)) {
        ctx.beginPath();
        ctx.arc(ex, eyeY + 2, 10.5, Math.PI * 0.14, Math.PI * 0.86);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.6;
        ctx.stroke();
        continue;
      }

      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 11.5, isSleepy ? 9.5 : 14.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(ex + a.faceDir * 2, eyeY + 1, 9.6, isSleepy ? 8 : 12.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = irisColor;
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(ex + a.faceDir * 2, eyeY + 5.5, 6, 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = irisGlow;
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(ex + a.faceDir * 2, eyeY + 0.5, 4.4, 5.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#241714';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ex - 3 + a.faceDir * 1.5, eyeY - 4.5, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      if (isViolet) {
        ctx.beginPath();
        ctx.arc(ex + 3.8 + a.faceDir * 1.5, eyeY + 4.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      if (isSleepy) {
        ctx.rect(ex - 13, eyeY - 12, 26, 10);
        ctx.fillStyle = '#FCE8D5';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ex - 12, eyeY - 2);
        ctx.quadraticCurveTo(ex, eyeY - 7, ex + 12, eyeY - 2);
      } else {
        ctx.moveTo(ex - 12, eyeY - 4);
        ctx.quadraticCurveTo(ex, eyeY - 16, ex + 12, eyeY - 4);
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ex - 8, eyeY - 20);
      ctx.quadraticCurveTo(ex, eyeY - (a.happy ? 24 : 22), ex + 8, eyeY - 19);
      ctx.strokeStyle = '#5C3C33';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    return;
  }

  if (category === 'mouth') {
    const isKitty = assetKey.includes('kitty');
    const mx = a.headCX + faceShift;
    const my = headCenterY + 38;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;

    if (a.happy && !isKitty) {
      ctx.beginPath();
      ctx.moveTo(mx - 9.5, my - 1.5);
      ctx.quadraticCurveTo(mx, my + 14, mx + 9.5, my - 1.5);
      ctx.closePath();
      ctx.fillStyle = '#D96D68';
      ctx.fill();
      ctx.stroke();
    } else if (isKitty) {
      ctx.beginPath();
      ctx.moveTo(mx - 9.5, my);
      ctx.quadraticCurveTo(mx - 4.8, my + 7.5, mx, my + 1);
      ctx.quadraticCurveTo(mx + 4.8, my + 7.5, mx + 9.5, my);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(mx - 8, my);
      ctx.quadraticCurveTo(mx, my + 7.5, mx + 8, my);
      ctx.stroke();
    }
    return;
  }

  if (category === 'hair') {
    const isSilver = assetKey.includes('silver');
    const isPurple = assetKey.includes('purple');
    const fill = isSilver ? '#C9CDD9' : isPurple ? '#755B85' : '#E8B85B';
    const highlight = isSilver ? '#EAEDF5' : isPurple ? '#9C82AD' : '#F8DA92';
    const shade = isSilver ? '#9AA0B3' : isPurple ? '#523D60' : '#C48D35';

    ctx.save();
    ctx.translate(a.headCX, headCenterY);

    if (isPurple) {
      const side = a.faceDir >= 0 ? -1 : 1;
      ctx.save();
      ctx.translate(side * 54 + hairSway * 0.4, -18);
      ctx.rotate(side * (-0.18 + hairSway * 0.015));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(side * 34, 8, side * 42, 64, side * 14, 84);
      ctx.bezierCurveTo(side * 2, 64, -side * 4, 30, 0, 0);
      ctx.closePath();
      ctx.fillStyle = shade;
      ctx.fill();
      ctx.lineWidth = 4.8;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(side * 3, 4, 9, 12, side * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = '#E3A642';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Side locks framing the real base cheeks cleanly
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 54, -16);
      const lockBottom = isSilver ? 62 : isPurple ? 48 : 56;
      ctx.quadraticCurveTo(
        dir * 71 + hairSway * 0.2,
        20,
        dir * (isSilver ? 50 : 61) + hairSway * 0.35,
        lockBottom
      );
      ctx.quadraticCurveTo(dir * 44, 18, dir * 48, -6);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 4.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    // Top crown & fluffy bangs sitting cleanly over the real forehead
    const fx = faceShift * 0.55;
    ctx.beginPath();
    ctx.moveTo(-66, -4);
    ctx.bezierCurveTo(-72, -82, 72, -82, 66, -4);
    ctx.quadraticCurveTo(46, -15, 34 + fx * 0.3, -4);
    ctx.quadraticCurveTo(22, -26, 12 + fx * 0.4, -6);
    ctx.quadraticCurveTo(0, -30, -12 + fx * 0.4, -5);
    ctx.quadraticCurveTo(-24, -24, -36 + fx * 0.3, -4);
    ctx.quadraticCurveTo(-48, -16, -66, -4);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, -26, 38, Math.PI * 1.18, Math.PI * 1.82);
    ctx.strokeStyle = highlight;
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-66, -4);
    ctx.bezierCurveTo(-72, -82, 72, -82, 66, -4);
    ctx.quadraticCurveTo(46, -15, 34 + fx * 0.3, -4);
    ctx.quadraticCurveTo(22, -26, 12 + fx * 0.4, -6);
    ctx.quadraticCurveTo(0, -30, -12 + fx * 0.4, -5);
    ctx.quadraticCurveTo(-24, -24, -36 + fx * 0.3, -4);
    ctx.quadraticCurveTo(-48, -16, -66, -4);
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    if (!isSilver && !isPurple) {
      ctx.beginPath();
      ctx.moveTo(-3, -64);
      ctx.quadraticCurveTo(8, -88, 22, -76);
      ctx.quadraticCurveTo(9, -73, 5, -62);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 4.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawLayerFrame(
  ctx: CanvasRenderingContext2D,
  category: string,
  assetKey: string,
  pose: Pose
) {
  switch (category) {
    case 'body':
      drawBodyLayer(ctx, pose);
      break;
    case 'underwearBottom':
      drawUnderwearBottom(ctx, pose);
      break;
    case 'underwearTop':
      drawUnderwearTop(ctx, pose);
      break;
    case 'bottom':
      drawBottomLayer(ctx, pose, assetKey);
      break;
    case 'shoes':
      drawShoesLayer(ctx, pose, assetKey);
      break;
    case 'top':
      drawTopLayer(ctx, pose, assetKey);
      break;
    case 'eyes':
      drawEyesLayer(ctx, pose, assetKey);
      break;
    case 'mouth':
      drawMouthLayer(ctx, pose, assetKey);
      break;
    case 'hair':
      drawHairLayer(ctx, pose, assetKey);
      break;
  }
}

/**
 * Strip faint stray alpha specks (alpha <= 8) on generated/copied sheets.
 */
export function stripStrayAlpha(canvas: HTMLCanvasElement, threshold = 8): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) {
    if (d[i] <= threshold) {
      d[i] = 0;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Crop frame (0, 0) from any sheet canvas as a clean thumbnail data URL.
 */
export function extractThumbnailDataUrl(
  sheet: HTMLCanvasElement,
  spec: SpriteGridSpec,
  size = 112
): string {
  const thumb = document.createElement('canvas');
  thumb.width = size;
  thumb.height = size;
  const ctx = thumb.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(sheet, 0, 0, spec.frameWidth, spec.frameHeight, -size * 0.08, 0, size * 1.16, size);
  return thumb.toDataURL('image/png');
}

/**
 * In-memory procedural sprite sheet provider.
 * Serves both as the fallback if real PNG assets fail to load AND
 * as the aligned overlay provider for layers without uploaded PNG sheets yet.
 */
export class ProceduralSheetProvider {
  private readonly sheetCache = new Map<string, HTMLCanvasElement>();
  private readonly thumbCache = new Map<string, string>();

  constructor(private readonly spec: SpriteGridSpec = HALF_SHEET_SPEC) {}

  getSpec(): SpriteGridSpec {
    return this.spec;
  }

  getSheet(
    category: string,
    assetKey: string,
    overrideSpec?: SpriteGridSpec,
    mode: ProceduralAlignMode = 'fallback'
  ): HTMLCanvasElement {
    const targetSpec = overrideSpec ?? this.spec;
    const key = `${mode}:${targetSpec.width}x${targetSpec.height}:${category}:${assetKey}`;
    const existing = this.sheetCache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = targetSpec.width;
    canvas.height = targetSpec.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const scale = targetSpec.frameWidth / 448;
      for (let row = 0; row < targetSpec.rows; row++) {
        for (let col = 0; col < targetSpec.cols; col++) {
          ctx.save();
          ctx.translate(col * targetSpec.frameWidth, row * targetSpec.frameHeight);
          ctx.beginPath();
          ctx.rect(0, 0, targetSpec.frameWidth, targetSpec.frameHeight);
          ctx.clip();
          ctx.scale(scale, scale);
          if (
            mode === 'aligned-to-real-base' &&
            category !== 'body' &&
            category !== 'underwearTop' &&
            category !== 'underwearBottom'
          ) {
            drawAlignedLayerFrame(ctx, category, assetKey, row, col);
          } else {
            const pose = computePose(row, col);
            drawLayerFrame(ctx, category, assetKey, pose);
          }
          ctx.restore();
        }
      }
    }

    if (!overrideSpec) {
      this.sheetCache.set(key, canvas);
    }
    return canvas;
  }

  getItemThumbnail(
    category: string,
    assetKey: string,
    mode: ProceduralAlignMode = 'fallback',
    baseMannequinSheet?: HTMLCanvasElement | null
  ): string {
    const cacheKey = `${mode}:${baseMannequinSheet ? 'real' : 'proc'}:${category}:${assetKey}`;
    const existing = this.thumbCache.get(cacheKey);
    if (existing) return existing;

    const thumb = document.createElement('canvas');
    thumb.width = 112;
    thumb.height = 112;
    const ctx = thumb.getContext('2d');
    if (ctx) {
      const sheet = this.getSheet(category, assetKey, undefined, mode);
      if (category !== 'body') {
        ctx.save();
        ctx.globalAlpha = 0.28;
        const base =
          baseMannequinSheet ?? this.getSheet('body', 'base-sprite-sheet.png', undefined, 'fallback');
        ctx.drawImage(base, 0, 0, this.spec.frameWidth, this.spec.frameHeight, -4, 2, 120, 104);
        ctx.restore();
      }
      const focusY =
        category === 'eyes' || category === 'mouth'
          ? mode === 'aligned-to-real-base'
            ? 36
            : 24
          : category === 'hair'
            ? mode === 'aligned-to-real-base'
              ? 18
              : -4
            : category === 'shoes'
              ? 88
              : category === 'bottom'
                ? 56
                : 32;
      const focusH =
        category === 'eyes' || category === 'mouth'
          ? 100
          : category === 'shoes'
            ? 100
            : category === 'hair'
              ? 125
              : 120;
      const focusX = 36;
      const focusW = 152;
      ctx.drawImage(sheet, focusX, Math.max(0, focusY), focusW, focusH, 6, 6, 100, 100);
    }

    const url = thumb.toDataURL('image/png');
    this.thumbCache.set(cacheKey, url);
    return url;
  }

  clear(): void {
    this.sheetCache.clear();
    this.thumbCache.clear();
  }
}
