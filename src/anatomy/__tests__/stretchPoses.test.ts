import { describe, expect, it } from 'vitest';
import { STRETCHES } from '../../core/anatomyData';
import {
  buildSculptedStretchScene,
  buildStretchPoseFrame,
  evaluateStretchBreath,
  getMappedStretchPoseIds,
  getStretchPoseConfig,
  POSE_VIEWBOX,
} from '../stretchPoses';
import { drawSculptedStretchScene, type Canvas2DContextLike } from '../canvasRenderer';

function makeMockCtx(): Canvas2DContextLike & { ops: string[] } {
  const ops: string[] = [];
  return {
    ops,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    save() { ops.push('save'); },
    restore() { ops.push('restore'); },
    clearRect() { ops.push('clearRect'); },
    fillRect() { ops.push('fillRect'); },
    translate() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    quadraticCurveTo() {},
    arc() {},
    fill() { ops.push('fill'); },
    stroke() { ops.push('stroke'); },
    setLineDash() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    drawImage() { ops.push('drawImage'); },
  };
}

describe('stretchPoses anatomical illustration catalog', () => {
  it('maps every single one of the 31 stretches 1-to-1 with zero orphan or missing IDs', () => {
    const catalogIds = STRETCHES.map((s) => s.id).sort();
    const mappedIds = getMappedStretchPoseIds().sort();
    expect(mappedIds).toEqual(catalogIds);
    expect(mappedIds).toHaveLength(31);
  });

  it('produces unique, finite, in-bounds primitives with emerald glow and smooth motion for all 31 stretches', () => {
    const signatures = new Set<string>();

    for (const st of STRETCHES) {
      const cfg = getStretchPoseConfig(st.id);
      expect(cfg.phases[0].trim().length).toBeGreaterThan(0);
      expect(cfg.phases[1].trim().length).toBeGreaterThan(0);
      expect(cfg.idleT).toBeGreaterThanOrEqual(0);
      expect(cfg.idleT).toBeLessThanOrEqual(1);

      const startFrame = buildStretchPoseFrame(st.id, 0);
      const midFrame = buildStretchPoseFrame(st.id, 0.5);
      const endFrame = buildStretchPoseFrame(st.id, 1);

      expect(startFrame.length).toBeGreaterThanOrEqual(5);
      expect(endFrame.some((p) => p.kind === 'glow')).toBe(true);
      expect(JSON.stringify(startFrame)).not.toEqual(JSON.stringify(endFrame));

      const sig = JSON.stringify(midFrame);
      expect(signatures.has(sig), `Duplicate stretch pose signature for ${st.id}`).toBe(false);
      signatures.add(sig);

      for (const frame of [startFrame, midFrame, endFrame]) {
        for (const p of frame) {
          if (p.kind === 'limb' || p.kind === 'line') {
            for (const x of [p.x1, p.x2]) {
              expect(Number.isFinite(x) && x >= 0 && x <= POSE_VIEWBOX.width, `${st.id} x=${x}`).toBe(true);
            }
            for (const y of [p.y1, p.y2]) {
              expect(Number.isFinite(y) && y >= 0 && y <= POSE_VIEWBOX.height, `${st.id} y=${y}`).toBe(true);
            }
          } else if (p.kind === 'head' || p.kind === 'glow' || p.kind === 'circle') {
            expect(Number.isFinite(p.cx) && p.cx >= 0 && p.cx <= POSE_VIEWBOX.width, `${st.id} cx=${p.cx}`).toBe(true);
            expect(Number.isFinite(p.cy) && p.cy >= 0 && p.cy <= POSE_VIEWBOX.height, `${st.id} cy=${p.cy}`).toBe(true);
          } else if (p.kind === 'rect') {
            expect(p.x >= 0 && p.x + p.w <= POSE_VIEWBOX.width + 2, `${st.id} rect x`).toBe(true);
            expect(p.y >= 0 && p.y + p.h <= POSE_VIEWBOX.height + 2, `${st.id} rect y`).toBe(true);
          }
        }
      }
    }
  });

  it('produces a smooth 4-stage restorative breath curve with peak hold plateau', () => {
    const ready = evaluateStretchBreath(0.06);
    const lengthening = evaluateStretchBreath(0.32);
    const holdA = evaluateStretchBreath(0.54);
    const holdB = evaluateStretchBreath(0.68);
    const release = evaluateStretchBreath(0.9);

    expect(ready.stage).toBe('ready');
    expect(ready.t).toBeLessThan(0.15);
    expect(lengthening.stage).toBe('lengthen');
    expect(lengthening.t).toBeGreaterThan(ready.t);
    expect(holdA.stage).toBe('hold');
    expect(holdB.stage).toBe('hold');
    expect(holdA.t).toBeGreaterThan(0.95);
    expect(holdB.t).toBeGreaterThan(0.95);
    expect(release.stage).toBe('release');
    expect(release.t).toBeLessThan(holdB.t);
  });

  it('builds sculpted anatomical scenes and renders cleanly on Canvas 2D in light & dark mode for all 31 stretches', () => {
    for (const st of STRETCHES) {
      const breath = evaluateStretchBreath(0.58);
      const scene = buildSculptedStretchScene(st.id, breath.t, breath.ripple);
      expect(scene.torsoLimbs.length + scene.nearLimbs.length).toBeGreaterThanOrEqual(3);
      expect(scene.head).not.toBeNull();
      expect(scene.glows.length).toBeGreaterThanOrEqual(1);
      expect(scene.glows[0].fiberPaths).toHaveLength(3);

      for (const theme of ['light', 'dark'] as const) {
        const ctx = makeMockCtx();
        drawSculptedStretchScene(ctx, scene, breath.t, theme);
        expect(ctx.ops.filter((op) => op === 'fill').length).toBeGreaterThan(4);
        expect(ctx.ops.filter((op) => op === 'stroke').length).toBeGreaterThan(3);
      }
    }
  });
});
