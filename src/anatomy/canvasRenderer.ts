/**
 * Pure TypeScript Canvas 2D Rendering & Hit-Testing Engine for Muscle Atlas.
 * Zero React / DOM / WeChat-runtime dependencies: works natively in WeChat Mini Program
 * `<canvas type="2d">`, Web HTML5 Canvas, and headless Node/Vitest unit tests.
 */

import type { BodyView, DetailMode, DetailedMuscleId, ExerciseHeatmap, MuscleRole, SelectionTarget } from '../core/types';
import type { AnatomyPathRegion } from './svgPaths';
import { ANATOMY_LANDMARKS, ANATOMY_REGIONS, ANATOMY_VIEWBOX, BODY_SILHOUETTE_PATH } from './svgPaths';
import { REALISTIC_ANATOMY_REGIONS } from './realisticSvgPaths';
import { POSE_VIEWBOX, type PosePrimitive } from './exercisePoses';
import type { SculptedLimbShape, SculptedStretchScene } from './stretchPoses';

/** Minimal Canvas 2D gradient interface compatible with Web & WeChat Canvas 2D */
export interface CanvasGradientLike {
  addColorStop(offset: number, color: string): void;
}

/** Minimal Canvas 2D rendering context interface compatible with Web & WeChat Canvas 2D */
export interface Canvas2DContextLike {
  fillStyle: string | CanvasGradientLike;
  strokeStyle: string | CanvasGradientLike;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  globalAlpha: number;
  globalCompositeOperation: string;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  save(): void;
  restore(): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  translate?(x: number, y: number): void;
  rotate?(angle: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  arc(x: number, y: number, r: number, startAngle: number, endAngle: number): void;
  fill(): void;
  stroke(): void;
  setLineDash(segments: number[]): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradientLike;
  createRadialGradient?(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradientLike;
  drawImage(image: unknown, dx: number, dy: number, dw: number, dh: number): void;
}

export type PathCommand =
  | { type: 'M'; x: number; y: number }
  | { type: 'L'; x: number; y: number }
  | { type: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { type: 'Q'; x1: number; y1: number; x: number; y: number }
  | { type: 'Z' };

const parsedPathCache = new Map<string, PathCommand[]>();
const polygonCache = new Map<string, Array<[number, number]>>();

/** Parses an absolute SVG path string (`M`, `L`, `H`, `V`, `C`, `Q`, `Z`) into Canvas commands */
export function parseSvgPath(pathD: string): PathCommand[] {
  const cached = parsedPathCache.get(pathD);
  if (cached) return cached;

  const tokens = pathD.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  const cmds: PathCommand[] = [];
  let i = 0;
  let cmd = '';
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;

  while (i < tokens.length) {
    const tok = tokens[i];
    if (/^[A-Za-z]$/.test(tok)) {
      cmd = tok.toUpperCase();
      i += 1;
      if (cmd === 'Z') {
        cmds.push({ type: 'Z' });
        curX = startX;
        curY = startY;
      }
      continue;
    }

    if (cmd === 'M') {
      const x = Number(tokens[i]);
      const y = Number(tokens[i + 1]);
      cmds.push({ type: 'M', x, y });
      curX = startX = x;
      curY = startY = y;
      cmd = 'L'; // Subsequent coordinate pairs after M are implicit L
      i += 2;
    } else if (cmd === 'L') {
      const x = Number(tokens[i]);
      const y = Number(tokens[i + 1]);
      cmds.push({ type: 'L', x, y });
      curX = x;
      curY = y;
      i += 2;
    } else if (cmd === 'H') {
      const x = Number(tokens[i]);
      cmds.push({ type: 'L', x, y: curY });
      curX = x;
      i += 1;
    } else if (cmd === 'V') {
      const y = Number(tokens[i]);
      cmds.push({ type: 'L', x: curX, y });
      curY = y;
      i += 1;
    } else if (cmd === 'C') {
      const x1 = Number(tokens[i]);
      const y1 = Number(tokens[i + 1]);
      const x2 = Number(tokens[i + 2]);
      const y2 = Number(tokens[i + 3]);
      const x = Number(tokens[i + 4]);
      const y = Number(tokens[i + 5]);
      cmds.push({ type: 'C', x1, y1, x2, y2, x, y });
      curX = x;
      curY = y;
      i += 6;
    } else if (cmd === 'Q') {
      const x1 = Number(tokens[i]);
      const y1 = Number(tokens[i + 1]);
      const x = Number(tokens[i + 2]);
      const y = Number(tokens[i + 3]);
      cmds.push({ type: 'Q', x1, y1, x, y });
      curX = x;
      curY = y;
      i += 4;
    } else if (cmd === 'A') {
      const rxRaw = Math.abs(Number(tokens[i]));
      const ryRaw = Math.abs(Number(tokens[i + 1]));
      const xAxisRot = (Number(tokens[i + 2]) * Math.PI) / 180;
      const largeArc = Number(tokens[i + 3]) !== 0;
      const sweep = Number(tokens[i + 4]) !== 0;
      const x = Number(tokens[i + 5]);
      const y = Number(tokens[i + 6]);
      i += 7;
      appendSvgArcSegments(cmds, curX, curY, rxRaw, ryRaw, xAxisRot, largeArc, sweep, x, y);
      curX = x;
      curY = y;
    } else {
      i += 1;
    }
  }

  parsedPathCache.set(pathD, cmds);
  return cmds;
}

/** Standard SVG F.6.5–F.6.6 endpoint-to-center arc sampling into smooth Canvas line segments */
function appendSvgArcSegments(
  cmds: PathCommand[],
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  phi: number,
  largeArc: boolean,
  sweep: boolean,
  x2: number,
  y2: number,
): void {
  if (rxIn === 0 || ryIn === 0 || (x1 === x2 && y1 === y2)) {
    cmds.push({ type: 'L', x: x2, y: y2 });
    return;
  }
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx2 = (x1 - x2) / 2;
  const dy2 = (y1 - y2) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  let rx = rxIn;
  let ry = ryIn;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const scale = Math.sqrt(lambda);
    rx *= scale;
    ry *= scale;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const x1p2 = x1p * x1p;
  const y1p2 = y1p * y1p;
  const num = Math.max(0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2);
  const den = rx2 * y1p2 + ry2 * x1p2;
  const coef = (largeArc === sweep ? -1 : 1) * Math.sqrt(den === 0 ? 0 : num / den);
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

  const vecAngle = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const ratio = len === 0 ? 1 : Math.max(-1, Math.min(1, dot / len));
    return (ux * vy - uy * vx < 0 ? -1 : 1) * Math.acos(ratio);
  };

  const theta1 = vecAngle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dTheta = vecAngle(
    (x1p - cxp) / rx,
    (y1p - cyp) / ry,
    (-x1p - cxp) / rx,
    (-y1p - cyp) / ry,
  );
  if (!sweep && dTheta > 0) dTheta -= Math.PI * 2;
  if (sweep && dTheta < 0) dTheta += Math.PI * 2;

  const steps = Math.max(8, Math.ceil((Math.abs(dTheta) / (Math.PI * 2)) * 36));
  for (let s = 1; s <= steps; s += 1) {
    const a = theta1 + (dTheta * s) / steps;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const px = cosPhi * rx * cosA - sinPhi * ry * sinA + cx;
    const py = sinPhi * rx * cosA + cosPhi * ry * sinA + cy;
    cmds.push({ type: 'L', x: px, y: py });
  }
}

/** Traces parsed SVG path commands onto any Canvas 2D context */
export function tracePathOnCtx(ctx: Canvas2DContextLike, pathD: string): void {
  const cmds = parseSvgPath(pathD);
  ctx.beginPath();
  for (const c of cmds) {
    if (c.type === 'M') ctx.moveTo(c.x, c.y);
    else if (c.type === 'L') ctx.lineTo(c.x, c.y);
    else if (c.type === 'C') ctx.bezierCurveTo(c.x1, c.y1, c.x2, c.y2, c.x, c.y);
    else if (c.type === 'Q') ctx.quadraticCurveTo(c.x1, c.y1, c.x, c.y);
    else if (c.type === 'Z') ctx.closePath();
  }
}

/** Samples curved SVG commands into a dense polygon for deterministic pure-JS point hit-testing */
export function flattenSvgPathToPolygon(pathD: string, stepsPerCurve = 10): Array<[number, number]> {
  const cacheKey = `${stepsPerCurve}:${pathD}`;
  const cached = polygonCache.get(cacheKey);
  if (cached) return cached;

  const cmds = parseSvgPath(pathD);
  const pts: Array<[number, number]> = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;

  for (const c of cmds) {
    if (c.type === 'M') {
      cx = sx = c.x;
      cy = sy = c.y;
      pts.push([cx, cy]);
    } else if (c.type === 'L') {
      cx = c.x;
      cy = c.y;
      pts.push([cx, cy]);
    } else if (c.type === 'C') {
      const x0 = cx;
      const y0 = cy;
      for (let s = 1; s <= stepsPerCurve; s += 1) {
        const t = s / stepsPerCurve;
        const mt = 1 - t;
        const px = mt * mt * mt * x0 + 3 * mt * mt * t * c.x1 + 3 * mt * t * t * c.x2 + t * t * t * c.x;
        const py = mt * mt * mt * y0 + 3 * mt * mt * t * c.y1 + 3 * mt * t * t * c.y2 + t * t * t * c.y;
        pts.push([px, py]);
      }
      cx = c.x;
      cy = c.y;
    } else if (c.type === 'Q') {
      const x0 = cx;
      const y0 = cy;
      for (let s = 1; s <= stepsPerCurve; s += 1) {
        const t = s / stepsPerCurve;
        const mt = 1 - t;
        const px = mt * mt * x0 + 2 * mt * t * c.x1 + t * t * c.x;
        const py = mt * mt * y0 + 2 * mt * t * c.y1 + t * t * c.y;
        pts.push([px, py]);
      }
      cx = c.x;
      cy = c.y;
    } else if (c.type === 'Z') {
      cx = sx;
      cy = sy;
    }
  }

  polygonCache.set(cacheKey, pts);
  return pts;
}

/** Ray-casting point-in-polygon test (even-odd rule) */
export function isPointInPolygon(x: number, y: number, polygon: ReadonlyArray<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersects = (yi > y) !== (yj > y)
      && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Pure-JS hit test in canonical 360x720 coordinates.
 * Iterates from topmost rendered region downward (matching SVG hit-testing priority).
 */
export function hitTestAnatomyPoint(
  view: BodyView,
  visualStyle: 'realistic' | 'schematic',
  x: number,
  y: number,
): AnatomyPathRegion | null {
  const regions = visualStyle === 'realistic' ? REALISTIC_ANATOMY_REGIONS[view] : ANATOMY_REGIONS[view];
  for (let i = regions.length - 1; i >= 0; i -= 1) {
    const region = regions[i];
    const poly = flattenSvgPathToPolygon(region.d, 10);
    if (isPointInPolygon(x, y, poly)) {
      return region;
    }
  }
  return null;
}

export interface BodyMapRenderOptions {
  view: BodyView;
  mode: DetailMode;
  theme: 'light' | 'dark';
  selection: SelectionTarget;
  heatmap: ExerciseHeatmap | null;
}

function isRegionActiveSelection(region: AnatomyPathRegion, selection: SelectionTarget): boolean {
  return selection.mode === 'simple'
    ? region.groupId === selection.id
    : region.muscleId === selection.id;
}

function getHeatmapRole(region: AnatomyPathRegion, heatmap: ExerciseHeatmap | null): MuscleRole | undefined {
  return heatmap?.muscleRoles[region.muscleId];
}

/**
 * Renders the Schematic Vector Body Map on Canvas 2D with Plan C lifted volumetric gradient & curve-hugging rim.
 * Expects context already scaled so drawing happens in canonical 360x720 space.
 */
export function drawSchematicBodyMap(ctx: Canvas2DContextLike, options: BodyMapRenderOptions): void {
  const { view, mode, theme, selection, heatmap } = options;
  const regions = ANATOMY_REGIONS[view];
  const landmarks = ANATOMY_LANDMARKS[view];
  const isDark = theme === 'dark';

  ctx.clearRect(0, 0, ANATOMY_VIEWBOX.width, ANATOMY_VIEWBOX.height);

  // 1. Base athletic human silhouette
  ctx.save();
  tracePathOnCtx(ctx, BODY_SILHOUETTE_PATH);
  ctx.fillStyle = isDark ? '#111827' : '#edeae1';
  ctx.strokeStyle = isDark ? '#475569' : '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const selectedRegions = !heatmap ? regions.filter((r) => isRegionActiveSelection(r, selection)) : [];
  const idleRegions = !heatmap ? regions.filter((r) => !isRegionActiveSelection(r, selection)) : [];

  if (!heatmap) {
    // 2. Idle muscle paths
    ctx.save();
    ctx.fillStyle = isDark ? '#334155' : '#b4ada0';
    ctx.strokeStyle = isDark ? '#0a0e16' : '#f5f4ef';
    ctx.lineWidth = mode === 'simple' ? 0.75 : 1.35;
    ctx.lineJoin = 'round';
    for (const r of idleRegions) {
      tracePathOnCtx(ctx, r.d);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 3. Plan C Pass 1: Curve-hugging lifted shadow + rose outer rim underlay
    if (selectedRegions.length > 0) {
      ctx.save();
      ctx.shadowColor = 'rgba(159, 18, 57, 0.44)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#be123c';
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 4.2;
      ctx.lineJoin = 'round';
      for (const r of selectedRegions) {
        tracePathOnCtx(ctx, r.d);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // 4. Plan C Pass 2: Volumetric crimson vertical gradient fill + delicate inner edge
      ctx.save();
      const grad = ctx.createLinearGradient(0, 110, 0, 650);
      grad.addColorStop(0, '#f43f5e');
      grad.addColorStop(0.55, '#e11d48');
      grad.addColorStop(1, '#be123c');
      ctx.fillStyle = grad;
      ctx.strokeStyle = mode === 'simple' ? 'rgba(255, 228, 230, 0.24)' : 'rgba(255, 228, 230, 0.5)';
      ctx.lineWidth = mode === 'simple' ? 0.65 : 0.85;
      ctx.lineJoin = 'round';
      for (const r of selectedRegions) {
        tracePathOnCtx(ctx, r.d);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  } else {
    // Heatmap mode: exact muscle-level role coloring
    for (const r of regions) {
      const role = getHeatmapRole(r, heatmap);
      ctx.save();
      tracePathOnCtx(ctx, r.d);
      ctx.lineJoin = 'round';
      if (role === 'primary') {
        ctx.fillStyle = isDark ? '#f43f5e' : '#e11d48';
        ctx.strokeStyle = '#fff1f2';
        ctx.lineWidth = 1.6;
      } else if (role === 'secondary') {
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 1.4;
      } else if (role === 'stabilizer') {
        ctx.fillStyle = isDark ? '#38bdf8' : '#0ea5e9';
        ctx.strokeStyle = '#f0f9ff';
        ctx.lineWidth = 1.3;
      } else {
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = isDark ? '#334155' : '#b4ada0';
        ctx.strokeStyle = isDark ? '#0a0e16' : '#f5f4ef';
        ctx.lineWidth = 1;
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 5. Subtle anatomical landmarks
  ctx.save();
  ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.32)' : 'rgba(51, 65, 85, 0.32)';
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  for (const d of landmarks) {
    tracePathOnCtx(ctx, d);
    ctx.stroke();
  }
  ctx.restore();
}

export interface RealisticBodyMapRenderOptions extends BodyMapRenderOptions {
  baseImage: unknown;
  maskImage: unknown;
  offscreenCanvas: unknown;
  offscreenCtx: Canvas2DContextLike;
}

/**
 * Renders the Realistic 3D Muscle Texture Body Map on Canvas 2D using pixel-exact muscle-fiber masking
 * and Plan C deep crimson lifted highlights — zero CSS `filter` dependency (100% iOS/Android WeChat compatible).
 */
export function drawRealisticBodyMap(ctx: Canvas2DContextLike, options: RealisticBodyMapRenderOptions): void {
  const { view, theme, selection, heatmap, baseImage, maskImage, offscreenCanvas, offscreenCtx } = options;
  const { width, height } = ANATOMY_VIEWBOX;
  const regions = REALISTIC_ANATOMY_REGIONS[view];
  const isDark = theme === 'dark';

  ctx.clearRect(0, 0, width, height);

  // 1. Draw base 3D anatomy figure onto offscreen canvas and apply deterministic cross-platform desaturation
  offscreenCtx.save();
  offscreenCtx.clearRect(0, 0, width, height);
  offscreenCtx.globalCompositeOperation = 'source-over';
  offscreenCtx.globalAlpha = 1;
  offscreenCtx.drawImage(baseImage, 0, 0, width, height);
  // Universal desaturation without relying on ctx.filter (works identically on iOS & Android WeChat)
  offscreenCtx.globalCompositeOperation = 'saturation';
  offscreenCtx.globalAlpha = heatmap ? 0.64 : 0.54;
  offscreenCtx.fillStyle = '#808080';
  offscreenCtx.fillRect(0, 0, width, height);
  // Clip desaturated layer back to original figure silhouette alpha so transparent background stays clear
  offscreenCtx.globalCompositeOperation = 'destination-in';
  offscreenCtx.globalAlpha = 1;
  offscreenCtx.drawImage(baseImage, 0, 0, width, height);
  offscreenCtx.restore();

  // Copy desaturated base figure to main canvas (clipped neatly to original silhouette)
  ctx.save();
  ctx.drawImage(offscreenCanvas, 0, 0, width, height);
  ctx.restore();

  const resolveRole = (r: AnatomyPathRegion): 'selected' | MuscleRole | null => {
    if (heatmap) return getHeatmapRole(r, heatmap) ?? null;
    return isRegionActiveSelection(r, selection) ? 'selected' : null;
  };

  const superficial = regions
    .filter((r) => r.muscleId !== 'erector_spinae')
    .map((r) => ({ region: r, role: resolveRole(r) }))
    .filter((item): item is { region: AnatomyPathRegion; role: 'selected' | MuscleRole } => Boolean(item.role));

  const deep = regions
    .filter((r) => r.muscleId === 'erector_spinae')
    .map((r) => ({ region: r, role: resolveRole(r) }))
    .filter((item): item is { region: AnatomyPathRegion; role: 'selected' | MuscleRole } => Boolean(item.role));

  // Helper: draw shapes onto offscreen buffer, clip strictly to muscle-fiber mask via destination-in, then blend onto main
  const compositeMaskedPass = (
    blendMode: string,
    drawShapes: (octx: Canvas2DContextLike) => void,
    extraAlpha = 1,
  ) => {
    offscreenCtx.save();
    offscreenCtx.clearRect(0, 0, width, height);
    offscreenCtx.globalCompositeOperation = 'source-over';
    offscreenCtx.globalAlpha = 1;
    drawShapes(offscreenCtx);
    offscreenCtx.globalCompositeOperation = 'destination-in';
    offscreenCtx.globalAlpha = 1;
    offscreenCtx.drawImage(maskImage, 0, 0, width, height);
    offscreenCtx.restore();

    ctx.save();
    ctx.globalCompositeOperation = blendMode;
    ctx.globalAlpha = extraAlpha;
    ctx.drawImage(offscreenCanvas, 0, 0, width, height);
    ctx.restore();
  };

  // 2. Superficial multiply pass (deep rich Plan C crimson + base luminance for amber/blue)
  if (superficial.length > 0) {
    compositeMaskedPass('multiply', (octx) => {
      for (const { region, role } of superficial) {
        tracePathOnCtx(octx, region.d);
        if (role === 'selected' || role === 'primary') {
          octx.fillStyle = isDark ? 'rgba(244, 24, 72, 0.94)' : 'rgba(218, 10, 52, 0.94)';
        } else if (role === 'secondary') {
          octx.fillStyle = 'rgba(245, 168, 18, 0.36)';
        } else {
          octx.fillStyle = 'rgba(24, 168, 245, 0.38)';
        }
        octx.fill();
      }
    });

    // 3. Plan C warm-rose rim lift pass (masked strictly to muscle fibers!)
    const primaryOrSelected = superficial.filter((x) => x.role === 'selected' || x.role === 'primary');
    if (primaryOrSelected.length > 0) {
      compositeMaskedPass(
        'source-over',
        (octx) => {
          octx.strokeStyle = '#fda4af';
          octx.lineWidth = 2.2;
          octx.lineJoin = 'round';
          for (const { region } of primaryOrSelected) {
            tracePathOnCtx(octx, region.d);
            octx.stroke();
          }
        },
        0.74,
      );
    }

    // 4. Heatmap secondary/stabilizer color chroma pass (vivid golden-amber & sky-blue preserving 3D fibers!)
    const chromaItems = superficial.filter((x) => x.role === 'secondary' || x.role === 'stabilizer');
    if (chromaItems.length > 0) {
      compositeMaskedPass('color', (octx) => {
        for (const { region, role } of chromaItems) {
          tracePathOnCtx(octx, region.d);
          octx.fillStyle = role === 'secondary' ? 'rgba(255, 186, 16, 0.96)' : 'rgba(28, 178, 255, 0.96)';
          octx.fill();
        }
      });
    }
  }

  // 5. Deep bilateral paraspinal columns (erector_spinae beneath white thoracolumbar fascia)
  if (deep.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.shadowColor = 'rgba(159, 18, 57, 0.35)';
    ctx.shadowBlur = 4;
    for (const { region, role } of deep) {
      tracePathOnCtx(ctx, region.d);
      if (role === 'selected' || role === 'primary') {
        ctx.fillStyle = isDark ? 'rgba(244, 63, 94, 0.66)' : 'rgba(225, 29, 72, 0.56)';
      } else if (role === 'secondary') {
        ctx.fillStyle = 'rgba(234, 148, 12, 0.58)';
      } else {
        ctx.fillStyle = 'rgba(14, 148, 226, 0.56)';
      }
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Traces a rounded rectangle path compatible with every Canvas 2D runtime */
function traceRoundedRect(ctx: Canvas2DContextLike, x: number, y: number, w: number, h: number, rIn: number): void {
  const r = Math.max(0, Math.min(rIn, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders any capsule-figure exercise pose frame (176x110 canonical space) onto Canvas 2D,
 * matching Web `ExercisePosePreview.tsx` visual semantics 1:1.
 */
export function drawPosePrimitives(
  ctx: Canvas2DContextLike,
  primitives: readonly PosePrimitive[],
  theme: 'light' | 'dark',
): void {
  const isDark = theme === 'dark';
  ctx.clearRect(0, 0, POSE_VIEWBOX.width, POSE_VIEWBOX.height);

  const colors = {
    body: isDark ? '#f8fafc' : '#0f172a',
    surface: isDark ? '#192234' : '#faf9f5',
    muted: isDark ? '#94a3b8' : '#64748b',
    accent: isDark ? '#f43f5e' : '#e11d48',
    accentSoft: isDark ? 'rgba(244, 63, 94, 0.18)' : 'rgba(225, 29, 72, 0.11)',
    secondary: isDark ? '#f59e0b' : '#9a3412',
  };

  for (const p of primitives) {
    ctx.save();
    if (p.kind === 'limb') {
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1);
      ctx.lineTo(p.x2, p.y2);
      ctx.strokeStyle =
        p.tone === 'accent' ? colors.accent : p.tone === 'muted' ? colors.muted : colors.body;
      ctx.lineWidth = p.w;
      ctx.lineCap = 'round';
      ctx.globalAlpha = p.tone === 'muted' ? 0.55 : 1;
      ctx.stroke();
    } else if (p.kind === 'head') {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
      ctx.fillStyle = colors.surface;
      ctx.strokeStyle = colors.body;
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'glow') {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
      ctx.fillStyle = colors.accent;
      ctx.globalAlpha = p.opacity;
      ctx.fill();
    } else if (p.kind === 'rect') {
      if (p.rotate && ctx.translate && ctx.rotate) {
        ctx.translate(p.rotate.cx, p.rotate.cy);
        ctx.rotate((p.rotate.deg * Math.PI) / 180);
        ctx.translate(-p.rotate.cx, -p.rotate.cy);
      }
      traceRoundedRect(ctx, p.x, p.y, p.w, p.h, p.rx ?? (p.tone === 'accent' ? 2.5 : 3));
      if (p.tone === 'accent') {
        ctx.fillStyle = colors.accent;
        ctx.fill();
      } else {
        ctx.fillStyle = colors.muted;
        ctx.globalAlpha = 0.22;
        ctx.fill();
        ctx.strokeStyle = colors.muted;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    } else if (p.kind === 'line') {
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1);
      ctx.lineTo(p.x2, p.y2);
      ctx.lineCap = 'round';
      if (p.tone === 'arrow') {
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = p.w ?? 1.5;
        ctx.globalAlpha = 0.72;
        ctx.setLineDash([3, 3]);
      } else if (p.tone === 'cable') {
        ctx.strokeStyle = colors.secondary;
        ctx.lineWidth = p.w ?? 1.8;
        ctx.globalAlpha = 0.85;
        ctx.setLineDash([4, 2]);
      } else {
        ctx.strokeStyle = colors.muted;
        ctx.lineWidth = p.w ?? 1.6;
        ctx.globalAlpha = 0.5;
      }
      ctx.stroke();
    } else if (p.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
      if (p.tone === 'plate') {
        ctx.fillStyle = colors.accentSoft;
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2.1;
        ctx.fill();
        ctx.stroke();
      } else if (p.tone === 'pivot') {
        ctx.fillStyle = colors.surface;
        ctx.strokeStyle = colors.secondary;
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = colors.accent;
        ctx.fill();
      }
    } else if (p.kind === 'path') {
      tracePathOnCtx(ctx, p.d);
      ctx.strokeStyle = p.tone === 'cable' ? colors.secondary : colors.accent;
      ctx.lineWidth = p.w ?? 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.75;
      if (p.d.includes('A ') || p.d.includes('Q ')) {
        ctx.setLineDash([3, 3]);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Renders the upgraded sculpted anatomical stretch scene on Canvas 2D (WeChat Mini Program & Web Canvas).
 * Produces studio-lit tapered limbs, biomechanical joint rings, floor contact shadow,
 * multi-layer emerald muscle-fiber stretch aura, breath ripple, and directional stretch arrows.
 */
export function drawSculptedStretchScene(
  ctx: Canvas2DContextLike,
  scene: SculptedStretchScene,
  t: number,
  theme: 'light' | 'dark',
): void {
  const isDark = theme === 'dark';
  const W = POSE_VIEWBOX.width;
  const H = POSE_VIEWBOX.height;

  ctx.clearRect(0, 0, W, H);

  const colors = {
    bodyTop: isDark ? '#f8fafc' : '#111827',
    bodyBottom: isDark ? '#cbd5e1' : '#334155',
    surface: isDark ? '#192234' : '#faf9f5',
    rim: isDark ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.42)',
    farFill: isDark ? 'rgba(148, 163, 184, 0.34)' : 'rgba(100, 116, 139, 0.34)',
    farStroke: isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(100, 116, 139, 0.22)',
    muted: isDark ? '#94a3b8' : '#64748b',
    emerald: isDark ? '#34d399' : '#10b981',
    emeraldDeep: isDark ? '#10b981' : '#059669',
    emeraldAura: isDark ? 'rgba(52, 211, 153, 0.24)' : 'rgba(16, 185, 129, 0.22)',
    strap: isDark ? '#f59e0b' : '#b45309',
  };

  // 1. Subtle Studio Stage Backdrop Gradient
  ctx.save();
  const stageGrad = ctx.createLinearGradient(0, 0, 0, H);
  stageGrad.addColorStop(0, isDark ? 'rgba(52, 211, 153, 0.08)' : 'rgba(16, 185, 129, 0.06)');
  stageGrad.addColorStop(0.68, 'rgba(0, 0, 0, 0)');
  stageGrad.addColorStop(1, isDark ? 'rgba(0, 0, 0, 0.22)' : 'rgba(15, 23, 42, 0.06)');
  ctx.fillStyle = stageGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // 2. Soft Floor Contact Shadow (rounded pill works universally without ctx.ellipse)
  if (scene.shadow) {
    ctx.save();
    traceRoundedRect(
      ctx,
      scene.shadow.cx - scene.shadow.rx,
      scene.shadow.cy - scene.shadow.ry,
      scene.shadow.rx * 2,
      scene.shadow.ry * 2,
      scene.shadow.ry,
    );
    ctx.fillStyle = isDark ? 'rgba(0, 0, 0, 0.42)' : 'rgba(15, 23, 42, 0.1)';
    ctx.fill();
    ctx.restore();
  }

  const drawPropOrOverlay = (p: PosePrimitive) => {
    ctx.save();
    if (p.kind === 'rect') {
      if (p.rotate && ctx.translate && ctx.rotate) {
        ctx.translate(p.rotate.cx, p.rotate.cy);
        ctx.rotate((p.rotate.deg * Math.PI) / 180);
        ctx.translate(-p.rotate.cx, -p.rotate.cy);
      }
      traceRoundedRect(ctx, p.x, p.y, p.w, p.h, p.rx ?? 2.5);
      ctx.fillStyle = colors.muted;
      ctx.globalAlpha = 0.18;
      ctx.fill();
      ctx.strokeStyle = colors.muted;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      if (p.w >= 14 && p.h <= 10) {
        ctx.beginPath();
        ctx.moveTo(p.x + 2, p.y + 1.2);
        ctx.lineTo(p.x + p.w - 2, p.y + 1.2);
        ctx.strokeStyle = colors.surface;
        ctx.globalAlpha = 0.48;
        ctx.lineWidth = 0.9;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    } else if (p.kind === 'line') {
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y1);
      ctx.lineTo(p.x2, p.y2);
      ctx.lineCap = 'round';
      if (p.tone === 'arrow') {
        ctx.strokeStyle = colors.emerald;
        ctx.lineWidth = p.w ?? 1.5;
        ctx.globalAlpha = 0.86;
        ctx.setLineDash([3, 2.5]);
        ctx.stroke();
      } else if (p.tone === 'cable') {
        ctx.strokeStyle = colors.strap;
        ctx.lineWidth = (p.w ?? 2) + 0.4;
        ctx.globalAlpha = 0.92;
        ctx.stroke();
        ctx.fillStyle = colors.strap;
        for (const [cx, cy] of [[p.x1, p.y1], [p.x2, p.y2]]) {
          ctx.beginPath();
          ctx.arc(cx, cy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = colors.muted;
        ctx.lineWidth = p.w ?? 1.5;
        ctx.globalAlpha = 0.42;
        ctx.stroke();
      }
    } else if (p.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2);
      if (p.tone === 'pivot') {
        ctx.fillStyle = colors.surface;
        ctx.strokeStyle = colors.muted;
        ctx.lineWidth = 1.8;
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = colors.emerald;
        ctx.fill();
      }
    } else if (p.kind === 'path') {
      tracePathOnCtx(ctx, p.d);
      ctx.strokeStyle = p.tone === 'equip' ? colors.muted : colors.emerald;
      ctx.lineWidth = p.w ?? 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = p.tone === 'equip' ? 0.24 : 0.88;
      if (p.d.includes('Q ') && p.tone === 'arrow') {
        ctx.setLineDash([3, 2.5]);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  const bodyGrad = ctx.createLinearGradient(0, 12, W, H);
  bodyGrad.addColorStop(0, colors.bodyTop);
  bodyGrad.addColorStop(1, colors.bodyBottom);

  const drawLimbShape = (shape: SculptedLimbShape) => {
    ctx.save();
    tracePathOnCtx(ctx, shape.pathD);
    if (shape.layer === 'far') {
      ctx.fillStyle = colors.farFill;
      ctx.fill();
      ctx.strokeStyle = colors.farStroke;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    } else if (shape.layer === 'accent') {
      ctx.fillStyle = colors.emeraldDeep;
      ctx.fill();
      if (shape.rimD) {
        tracePathOnCtx(ctx, shape.rimD);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.lineWidth = 0.95;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      if (shape.rimD) {
        tracePathOnCtx(ctx, shape.rimD);
        ctx.strokeStyle = colors.rim;
        ctx.lineWidth = 0.9;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // 3. Architectural Props
  for (const prop of scene.props) drawPropOrOverlay(prop);

  // 4. Far-Side Sculpted Limbs & Joints
  for (const limbShape of scene.farLimbs) drawLimbShape(limbShape);
  for (const j of scene.farJoints) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(j.x, j.y, j.r, 0, Math.PI * 2);
    ctx.fillStyle = colors.surface;
    ctx.globalAlpha = 0.42;
    ctx.fill();
    ctx.restore();
  }

  // 5. Multi-Layer Emerald Muscle-Fiber Stretch Aura & Breathing Ripple
  for (const g of scene.glows) {
    ctx.save();
    if (ctx.createRadialGradient) {
      const rg = ctx.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.r * 1.52);
      rg.addColorStop(0, colors.emerald);
      rg.addColorStop(0.5, colors.emeraldAura);
      rg.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = rg;
      ctx.globalAlpha = Math.min(1, g.opacity * 1.1);
    } else {
      ctx.fillStyle = colors.emerald;
      ctx.globalAlpha = g.opacity * 0.42;
    }
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, g.r * 1.52, 0, Math.PI * 2);
    ctx.fill();

    // Expanding breathing ripple ring
    if (g.rippleOpacity > 0.02) {
      ctx.beginPath();
      ctx.arc(g.cx, g.cy, g.rippleR, 0, Math.PI * 2);
      ctx.strokeStyle = colors.emerald;
      ctx.lineWidth = 1.15;
      ctx.globalAlpha = g.rippleOpacity;
      ctx.stroke();
    }

    // 3 axis-aligned curved muscle-fiber lengthening striations
    g.fiberPaths.forEach((d, idx) => {
      tracePathOnCtx(ctx, d);
      ctx.strokeStyle = colors.emerald;
      ctx.lineWidth = idx === 1 ? 1.5 : 1.1;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.38 + 0.52 * t;
      ctx.stroke();
    });
    ctx.restore();
  }

  // 6. Neck & Sculpted Torso
  if (scene.neckPath) {
    ctx.save();
    tracePathOnCtx(ctx, scene.neckPath);
    ctx.fillStyle = bodyGrad;
    ctx.globalAlpha = 0.9;
    ctx.fill();
    ctx.restore();
  }
  for (const torsoShape of scene.torsoLimbs) drawLimbShape(torsoShape);

  // 7. Near-Side Sculpted Limbs & Biomechanical Joint Articulation Nodes
  for (const nearShape of scene.nearLimbs) drawLimbShape(nearShape);
  for (const j of scene.nearJoints) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(j.x, j.y, j.r, 0, Math.PI * 2);
    ctx.fillStyle = colors.surface;
    ctx.globalAlpha = 0.78;
    ctx.fill();
    ctx.strokeStyle = colors.emerald;
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  // 8. Sculpted Head with Subtle Rim Specular
  if (scene.head) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(scene.head.cx, scene.head.cy, scene.head.r, 0, Math.PI * 2);
    ctx.fillStyle = colors.surface;
    ctx.strokeStyle = colors.bodyTop;
    ctx.lineWidth = 2.2;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
      scene.head.cx - scene.head.r * 0.28,
      scene.head.cy - scene.head.r * 0.28,
      scene.head.r * 0.22,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = colors.emerald;
    ctx.globalAlpha = 0.24;
    ctx.fill();
    ctx.restore();
  }

  // 9. Straps & Stretch Direction Arrows
  for (const ov of scene.overlays) drawPropOrOverlay(ov);
}

export function getRegionCountsForView(view: BodyView, visualStyle: 'realistic' | 'schematic'): number {
  return (visualStyle === 'realistic' ? REALISTIC_ANATOMY_REGIONS[view] : ANATOMY_REGIONS[view]).length;
}

export function getMuscleAnchor(
  view: BodyView,
  visualStyle: 'realistic' | 'schematic',
  muscleId: DetailedMuscleId,
): { x: number; y: number } | null {
  const list = visualStyle === 'realistic' ? REALISTIC_ANATOMY_REGIONS[view] : ANATOMY_REGIONS[view];
  const found = list.find((r) => r.muscleId === muscleId);
  return found ? found.anchor : null;
}
