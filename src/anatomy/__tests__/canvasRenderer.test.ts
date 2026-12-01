import { describe, expect, it } from 'vitest';
import {
  drawPosePrimitives,
  drawRealisticBodyMap,
  drawSchematicBodyMap,
  hitTestAnatomyPoint,
  parseSvgPath,
  type Canvas2DContextLike,
} from '../canvasRenderer';
import { ANATOMY_REGIONS } from '../svgPaths';
import { REALISTIC_ANATOMY_REGIONS } from '../realisticSvgPaths';
import { buildPoseFrame, getExercisePoseConfig } from '../exercisePoses';
import { EXERCISES } from '../../core/exerciseData';
import { getExerciseHeatmap } from '../../core/engine';

function createMockCtx() {
  const calls: string[] = [];
  const ctx: Canvas2DContextLike = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    clearRect: () => calls.push('clearRect'),
    fillRect: () => calls.push('fillRect'),
    beginPath: () => calls.push('beginPath'),
    closePath: () => calls.push('closePath'),
    moveTo: () => calls.push('moveTo'),
    lineTo: () => calls.push('lineTo'),
    bezierCurveTo: () => calls.push('bezierCurveTo'),
    quadraticCurveTo: () => calls.push('quadraticCurveTo'),
    arc: () => calls.push('arc'),
    fill: () => calls.push('fill'),
    stroke: () => calls.push('stroke'),
    setLineDash: () => calls.push('setLineDash'),
    createLinearGradient: () => {
      calls.push('createLinearGradient');
      return { addColorStop: () => {} };
    },
    drawImage: () => calls.push('drawImage'),
  };
  return { ctx, calls };
}

describe('Cross-Platform Canvas 2D Anatomy & Pose Renderer', () => {
  it('parses closed cubic and quadratic SVG paths cleanly without NaN coordinates', () => {
    for (const map of [ANATOMY_REGIONS, REALISTIC_ANATOMY_REGIONS]) {
      for (const r of [...map.front, ...map.back]) {
        const cmds = parseSvgPath(r.d);
        expect(cmds.length, `Too few commands for ${r.id}`).toBeGreaterThan(2);
        expect(cmds[0].type).toBe('M');
        expect(cmds[cmds.length - 1].type).toBe('Z');
        for (const c of cmds) {
          if (c.type === 'M' || c.type === 'L') {
            expect(Number.isFinite(c.x) && Number.isFinite(c.y)).toBe(true);
          } else if (c.type === 'C') {
            expect([c.x1, c.y1, c.x2, c.y2, c.x, c.y].every(Number.isFinite)).toBe(true);
          } else if (c.type === 'Q') {
            expect([c.x1, c.y1, c.x, c.y].every(Number.isFinite)).toBe(true);
          }
        }
      }
    }
  });

  it('hit-tests every region anchor accurately across front/back and schematic/realistic modes', () => {
    for (const style of ['schematic', 'realistic'] as const) {
      const regionMap = style === 'realistic' ? REALISTIC_ANATOMY_REGIONS : ANATOMY_REGIONS;
      for (const view of ['front', 'back'] as const) {
        for (const region of regionMap[view]) {
          const hit = hitTestAnatomyPoint(view, style, region.anchor.x, region.anchor.y);
          expect(hit, `Missed anchor for ${style}/${view}/${region.id}`).not.toBeNull();
          expect(hit?.muscleId, `Anchor collision on ${style}/${view}/${region.id}`).toBe(region.muscleId);
        }
      }
    }
    // Empty margin point should never hit any muscle
    expect(hitTestAnatomyPoint('front', 'realistic', 10, 10)).toBeNull();
    expect(hitTestAnatomyPoint('back', 'schematic', 350, 710)).toBeNull();
  });

  it('draws Plan C schematic body maps in simple, detailed, and heatmap modes cleanly', () => {
    const { ctx, calls } = createMockCtx();
    drawSchematicBodyMap(ctx, {
      view: 'front',
      mode: 'simple',
      theme: 'light',
      selection: { mode: 'simple', id: 'core' },
      heatmap: null,
    });
    expect(calls).toContain('createLinearGradient');
    expect(calls).toContain('bezierCurveTo');
    expect(calls.filter((c) => c === 'fill').length).toBeGreaterThan(25);

    const hm = createMockCtx();
    drawSchematicBodyMap(hm.ctx, {
      view: 'back',
      mode: 'detailed',
      theme: 'dark',
      selection: { mode: 'detailed', id: 'latissimus_dorsi' },
      heatmap: getExerciseHeatmap('pull_up'),
    });
    expect(hm.calls.filter((c) => c === 'fill').length).toBeGreaterThan(40);
  });

  it('draws pixel-masked realistic body maps (including deep erector_spinae and heatmap roles)', () => {
    const main = createMockCtx();
    const off = createMockCtx();
    drawRealisticBodyMap(main.ctx, {
      view: 'back',
      mode: 'detailed',
      theme: 'light',
      selection: { mode: 'detailed', id: 'latissimus_dorsi' },
      heatmap: getExerciseHeatmap('pull_up'),
      baseImage: { tag: 'base' },
      maskImage: { tag: 'mask' },
      offscreenCanvas: { tag: 'offscreen' },
      offscreenCtx: off.ctx,
    });
    // Must draw base + mask clips + blends without throwing
    expect(main.calls.filter((c) => c === 'drawImage').length).toBeGreaterThanOrEqual(4);
    expect(off.calls.filter((c) => c === 'drawImage').length).toBeGreaterThanOrEqual(4);
  });

  it('renders every single one of the 104 exercise poses cleanly onto Canvas 2D', () => {
    for (const ex of EXERCISES) {
      const cfg = getExercisePoseConfig(ex.id);
      const { ctx, calls } = createMockCtx();
      drawPosePrimitives(ctx, buildPoseFrame(cfg, cfg.idleT ?? 0.65), 'light');
      expect(calls.length, `No draw calls for pose ${ex.id}`).toBeGreaterThan(5);
    }
  });
});
