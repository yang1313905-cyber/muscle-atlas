/**
 * Pure TypeScript Capsule-Figure Kinematic Stretch Pose Engine (viewBox 176x110).
 * Dedicated 1-to-1 anatomical illustration for every single one of the 31 post-workout stretches.
 * Zero React/DOM dependencies — renders in Web SVG now and is directly portable to WeChat Mini Program Canvas 2D.
 */

import { POSE_VIEWBOX, type PosePrimitive } from './exercisePoses';

export type StretchViewTag = '侧视示意' | '正视示意' | '背视示意' | '俯视示意';

export interface StretchPoseConfig {
  stretchId: string;
  viewTag: StretchViewTag;
  phases: [readyLabel: string, holdLabel: string];
  /** Static preview progress in [0..1], biased toward peak stretch clarity */
  idleT: number;
}

export { POSE_VIEWBOX };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const r1 = (n: number) => Math.round(n * 10) / 10;

const limb = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w: number,
  tone: 'body' | 'muted' | 'accent' = 'body',
): PosePrimitive => ({ kind: 'limb', x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2), w, tone });

const head = (cx: number, cy: number, r = 7.2): PosePrimitive => ({
  kind: 'head',
  cx: r1(cx),
  cy: r1(cy),
  r,
});

const glow = (cx: number, cy: number, r: number, t: number): PosePrimitive => ({
  kind: 'glow',
  cx: r1(cx),
  cy: r1(cy),
  r: r1(r * (0.92 + 0.14 * t)),
  opacity: r1(0.28 + 0.44 * t),
});

const equipRect = (
  x: number,
  y: number,
  w: number,
  h: number,
  rx = 3,
  rotate?: { deg: number; cx: number; cy: number },
): PosePrimitive => ({
  kind: 'rect',
  x: r1(x),
  y: r1(y),
  w: r1(w),
  h: r1(h),
  rx,
  tone: 'equip',
  rotate,
});

const equipLine = (x1: number, y1: number, x2: number, y2: number, w = 1.6): PosePrimitive => ({
  kind: 'line',
  x1: r1(x1),
  y1: r1(y1),
  x2: r1(x2),
  y2: r1(y2),
  w,
  tone: 'equip',
});

const strapLine = (x1: number, y1: number, x2: number, y2: number, w = 2.1): PosePrimitive => ({
  kind: 'line',
  x1: r1(x1),
  y1: r1(y1),
  x2: r1(x2),
  y2: r1(y2),
  w,
  tone: 'cable',
});

const floor = (y = 97): PosePrimitive => equipLine(14, y, 162, y, 1.5);

const mat = (x1 = 22, x2 = 154, y = 95): PosePrimitive => equipRect(x1, y, x2 - x1, 4.5, 2.2);

/** Clean stretch direction arrow with small arrowhead chevrons */
function stretchArrow(x1: number, y1: number, x2: number, y2: number): PosePrimitive[] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const headLen = 5.2;
  const px = -uy;
  const py = ux;
  const a1x = x2 - ux * headLen + px * 2.8;
  const a1y = y2 - uy * headLen + py * 2.8;
  const a2x = x2 - ux * headLen - px * 2.8;
  const a2y = y2 - uy * headLen - py * 2.8;
  return [
    { kind: 'line', x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2), w: 1.5, tone: 'arrow' },
    {
      kind: 'path',
      d: `M ${r1(a1x)} ${r1(a1y)} L ${r1(x2)} ${r1(y2)} L ${r1(a2x)} ${r1(a2y)}`,
      w: 1.6,
      tone: 'arrow',
    },
  ];
}

/** Curved arc arrow showing gentle rotational or arching stretch */
function arcArrow(
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
): PosePrimitive[] {
  const dx = x2 - cx;
  const dy = y2 - cy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const headLen = 5;
  const a1x = x2 - ux * headLen + px * 2.6;
  const a1y = y2 - uy * headLen + py * 2.6;
  const a2x = x2 - ux * headLen - px * 2.6;
  const a2y = y2 - uy * headLen - py * 2.6;
  return [
    {
      kind: 'path',
      d: `M ${r1(x1)} ${r1(y1)} Q ${r1(cx)} ${r1(cy)} ${r1(x2)} ${r1(y2)}`,
      w: 1.5,
      tone: 'arrow',
    },
    {
      kind: 'path',
      d: `M ${r1(a1x)} ${r1(a1y)} L ${r1(x2)} ${r1(y2)} L ${r1(a2x)} ${r1(a2y)}`,
      w: 1.6,
      tone: 'arrow',
    },
  ];
}

type StretchFrameBuilder = (t: number) => PosePrimitive[];

interface StretchPoseDef {
  viewTag: StretchViewTag;
  phases: [string, string];
  idleT?: number;
  build: StretchFrameBuilder;
}

const STRETCH_POSES: Record<string, StretchPoseDef> = {
  // 1. 扶墙单臂转体拉胸
  wall_pec_stretch: {
    viewTag: '正视示意',
    phases: ['贴墙预备', '温和转胸'],
    idleT: 0.78,
    build: (t) => {
      const turnX = lerp(0, 7, t);
      const chestOpen = lerp(0, 5, t);
      return [
        floor(),
        // Wall post on left
        equipRect(34, 14, 12, 83, 2),
        // Staggered legs
        limb(92 + turnX * 0.4, 62, 82, 95, 5.2, 'muted'),
        limb(92 + turnX * 0.4, 62, 108, 95, 5.5, 'body'),
        // Torso slightly turning right
        limb(92 + turnX * 0.4, 62, 90 + turnX, 34, 8.2, 'body'),
        head(91 + turnX, 22, 6.8),
        // Stretch glow on left pec & anterior shoulder
        glow(79 + turnX * 0.5, 37, 11, t),
        // Planted left arm on wall (elbow at shoulder height, forearm vertical on wall)
        limb(86 + turnX, 36, 52, 38, 4.6, 'body'),
        limb(52, 38, 46, 20, 4.2, 'body'),
        // Free right arm relaxed
        limb(95 + turnX, 36, 107 + turnX + chestOpen * 0.5, 56, 4.4, 'muted'),
        // Rotation arrow
        ...arcArrow(94, 46, 108, 45, 118, 52),
      ];
    },
  },

  // 2. 站姿抱头后展拉胸
  hands_behind_head_pec_stretch: {
    viewTag: '正视示意',
    phases: ['轻托后脑', '双肘后展'],
    idleT: 0.78,
    build: (t) => {
      const elbowSpread = lerp(24, 34, t);
      const elbowY = lerp(28, 25, t);
      return [
        floor(),
        // Standing legs
        limb(82, 62, 76, 95, 5.2, 'body'),
        limb(94, 62, 100, 95, 5.2, 'body'),
        // Torso
        limb(88, 62, 88, 34, 9, 'body'),
        // Bilateral chest glow
        glow(79, 39, 9.5, t),
        glow(97, 39, 9.5, t),
        // Arms elbows flared behind head
        limb(81, 35, 88 - elbowSpread, elbowY, 4.4, 'body'),
        limb(88 - elbowSpread, elbowY, 82, 20, 4.0, 'body'),
        limb(95, 35, 88 + elbowSpread, elbowY, 4.4, 'body'),
        limb(88 + elbowSpread, elbowY, 94, 20, 4.0, 'body'),
        head(88, 21, 7),
        // Outward arrows
        ...stretchArrow(58, 33, 46, 30),
        ...stretchArrow(118, 33, 130, 30),
      ];
    },
  },

  // 3. 扶高凳前屈下沉拉背
  bench_lat_stretch: {
    viewTag: '侧视示意',
    phases: ['扶凳屈髋', '沉胸拉背'],
    idleT: 0.8,
    build: (t) => {
      const shY = lerp(42, 54, t);
      const hipX = lerp(60, 52, t);
      const hipY = lerp(52, 56, t);
      return [
        floor(),
        // Sturdy high bench on right
        equipRect(118, 44, 38, 7, 2.5),
        equipLine(124, 51, 124, 97, 2.2),
        equipLine(150, 51, 150, 97, 2.2),
        // Slightly bent knees
        limb(hipX, hipY, hipX + 4, 75, 5.2, 'muted'),
        limb(hipX + 4, 75, hipX + 2, 95, 4.8, 'muted'),
        limb(hipX - 2, hipY, hipX + 2, 76, 5.5, 'body'),
        limb(hipX + 2, 76, hipX, 95, 5.0, 'body'),
        // Torso sinking gently
        limb(hipX, hipY, 96, shY, 7.6, 'body'),
        // Glowing latissimus under axilla/back
        glow(86, shY + 3, 12, t),
        // Straight arms resting on bench
        limb(96, shY, 126, 44, 4.4, 'body'),
        head(101, shY - 5, 6.5),
        // Downward sink arrow
        ...stretchArrow(94, 30, 94, 44),
      ];
    },
  },

  // 4. 跪姿婴儿式前伸
  child_pose_lat_stretch: {
    viewTag: '侧视示意',
    phases: ['跪坐呼气', '前伸延展'],
    idleT: 0.82,
    build: (t) => {
      const reachX = lerp(128, 146, t);
      const shY = lerp(74, 81, t);
      const hipX = lerp(52, 46, t);
      return [
        mat(),
        // Shins & feet flat on mat
        limb(72, 93, 38, 93, 5.0, 'body'),
        // Folded thighs
        limb(hipX, 74, 72, 92, 5.8, 'body'),
        // Rounded relaxed torso reaching forward
        limb(hipX, 74, 96, shY, 7.8, 'body'),
        // Glow on lat/axilla
        glow(88, shY - 2, 11.5, t),
        // Arms sliding far forward on mat
        limb(96, shY, reachX, 92, 4.3, 'body'),
        head(106, shY + 3, 6.4),
        // Forward slide arrow
        ...stretchArrow(126, 80, 148, 80),
      ];
    },
  },

  // 5. 站姿胸前交叉拉肩
  cross_body_delt_stretch: {
    viewTag: '正视示意',
    phases: ['抬臂至胸', '轻带拉后束'],
    idleT: 0.8,
    build: (t) => {
      const crossX = lerp(98, 112, t);
      const elbowX = lerp(88, 98, t);
      return [
        floor(),
        // Standing legs
        limb(82, 62, 77, 95, 5.2, 'body'),
        limb(94, 62, 99, 95, 5.2, 'body'),
        // Torso
        limb(88, 62, 88, 34, 9, 'body'),
        head(88, 21, 7),
        // Glow on left rear/outer deltoid
        glow(74, 36, 10.5, t),
        // Left arm drawn horizontally across chest
        limb(77, 36, elbowX, 41, 4.5, 'body'),
        limb(elbowX, 41, crossX, 39, 4.2, 'body'),
        // Right arm hooking & gently cradling upper arm
        limb(99, 36, 102, 51, 4.2, 'muted'),
        limb(102, 51, elbowX - 3, 42, 4.0, 'body'),
        // Gentle pull arrow
        ...stretchArrow(96, 30, 114, 30),
      ];
    },
  },

  // 6. 扶固定点对侧转体拉肩
  doorframe_rear_delt_stretch: {
    viewTag: '正视示意',
    phases: ['反握门框', '身躯轻转'],
    idleT: 0.8,
    build: (t) => {
      const leanX = lerp(0, 9, t);
      return [
        floor(),
        // Vertical doorframe post on left
        equipRect(42, 12, 9, 85, 2),
        // Standing legs
        limb(96, 62, 88, 95, 5.2, 'muted'),
        limb(96, 62, 106, 95, 5.5, 'body'),
        // Torso shifting slightly away to the right
        limb(96, 62, 98 + leanX, 34, 8.2, 'body'),
        head(98 + leanX, 21, 6.8),
        // Glow on right rear shoulder
        glow(106 + leanX, 36, 10.5, t),
        // Right arm reaching across chest to grip doorframe on left
        limb(104 + leanX, 36, 74 + leanX * 0.4, 41, 4.5, 'body'),
        limb(74 + leanX * 0.4, 41, 51, 39, 4.2, 'body'),
        // Left free arm
        limb(91 + leanX, 37, 86 + leanX, 58, 4.0, 'muted'),
        // Pull-away arrow
        ...stretchArrow(112, 30, 128, 30),
      ];
    },
  },

  // 7. 侧身扶墙直臂后伸
  wall_biceps_stretch: {
    viewTag: '侧视示意',
    phases: ['直臂扶墙', '微转开胸'],
    idleT: 0.8,
    build: (t) => {
      const stepX = lerp(0, 9, t);
      return [
        floor(),
        // Wall behind on left
        equipRect(34, 14, 10, 83, 2),
        // Staggered stance stepping gently forward
        limb(88 + stepX * 0.6, 62, 78, 95, 5.0, 'muted'),
        limb(88 + stepX * 0.6, 62, 104 + stepX * 0.4, 95, 5.4, 'body'),
        // Upright torso
        limb(88 + stepX * 0.6, 62, 90 + stepX, 34, 8.0, 'body'),
        head(92 + stepX, 21, 6.8),
        // Glow on extended front upper arm (biceps)
        glow(74 + stepX * 0.5, 42, 10.5, t),
        // Straight arm extended behind pressing wall
        limb(88 + stepX, 36, 66 + stepX * 0.4, 44, 4.5, 'body'),
        limb(66 + stepX * 0.4, 44, 44, 48, 4.2, 'body'),
        // Forward shift arrow
        ...stretchArrow(104, 38, 120, 38),
      ];
    },
  },

  // 8. 背向扶杆直臂屈膝下沉
  bar_biceps_stretch: {
    viewTag: '侧视示意',
    phases: ['背握固定杆', '屈膝下沉'],
    idleT: 0.8,
    build: (t) => {
      const dropY = lerp(0, 12, t);
      const kneeX = lerp(104, 114, t);
      return [
        floor(),
        // Waist-height fixed bar rack on left
        equipLine(46, 48, 46, 97, 2.4),
        { kind: 'circle', cx: 46, cy: 48, r: 3.6, tone: 'pivot' },
        // Knees bending smoothly downward
        limb(94, 58 + dropY, kneeX, 76 + dropY * 0.4, 5.4, 'body'),
        limb(kneeX, 76 + dropY * 0.4, 102, 95, 5.0, 'body'),
        // Upright torso lowering slightly
        limb(94, 58 + dropY, 92, 32 + dropY, 8.0, 'body'),
        head(93, 19 + dropY, 6.6),
        // Glow on front upper arm
        glow(76, 42 + dropY * 0.6, 10.5, t),
        // Straight arms behind gripping bar
        limb(91, 35 + dropY, 68, 42 + dropY * 0.4, 4.4, 'body'),
        limb(68, 42 + dropY * 0.4, 47, 48, 4.1, 'body'),
        // Downward gentle arrow
        ...stretchArrow(116, 40, 116, 56),
      ];
    },
  },

  // 9. 站姿背后牛面式勾手
  cow_face_triceps_stretch: {
    viewTag: '背视示意',
    phases: ['毛巾连接', '轻拉长头'],
    idleT: 0.8,
    build: (t) => {
      const pull = lerp(0, 4.5, t);
      return [
        floor(),
        // Standing legs (back view)
        limb(82, 62, 78, 95, 5.2, 'body'),
        limb(94, 62, 98, 95, 5.2, 'body'),
        // Torso
        limb(88, 62, 88, 35, 9.2, 'body'),
        head(88, 22, 6.8),
        // Glow on right posterior upper arm (triceps long head)
        glow(103, 25, 10, t),
        // Top right arm raised high & elbow flexed behind head
        limb(95, 36, 108, 17, 4.4, 'body'),
        limb(108, 17, 92, 34 + pull, 4.1, 'body'),
        // Bottom left arm reaching up behind back
        limb(81, 36, 72, 55, 4.3, 'body'),
        limb(72, 55, 86, 48 + pull * 0.4, 4.0, 'body'),
        // Towel/strap connecting hands behind spine
        strapLine(92, 34 + pull, 86, 48 + pull * 0.4, 2.2),
        // Gentle downward pull arrow
        ...stretchArrow(119, 20, 119, 36),
      ];
    },
  },

  // 10. 面对墙壁屈肘上滑
  wall_triceps_stretch: {
    viewTag: '侧视示意',
    phases: ['前臂贴墙', '上滑沉胸'],
    idleT: 0.8,
    build: (t) => {
      const elbowY = lerp(34, 22, t);
      const leanX = lerp(0, 6, t);
      return [
        floor(),
        // Wall on right
        equipRect(128, 12, 10, 85, 2),
        // Standing legs
        limb(80, 62, 74, 95, 5.0, 'muted'),
        limb(80, 62, 88, 95, 5.4, 'body'),
        // Torso leaning gently toward wall
        limb(80, 62, 88 + leanX, 36, 8.0, 'body'),
        head(89 + leanX, 24, 6.6),
        // Glow on posterior upper arm (triceps)
        glow(106 + leanX * 0.4, elbowY + 10, 10.5, t),
        // Arm reaching up-forward, elbow on wall, forearm folded toward head
        limb(89 + leanX, 37, 124, elbowY, 4.5, 'body'),
        limb(124, elbowY, 114, elbowY - 10, 4.1, 'body'),
        // Upward slide arrow along wall
        ...stretchArrow(116, 44, 116, 28),
      ];
    },
  },

  // 11. 跪姿缓慢后仰拉股四头肌
  kneeling_quad_stretch: {
    viewTag: '侧视示意',
    phases: ['跪坐撑地', '缓慢后仰'],
    idleT: 0.8,
    build: (t) => {
      const backX = lerp(80, 56, t);
      const backY = lerp(42, 54, t);
      return [
        mat(),
        // Shins flat on mat
        limb(84, 92, 124, 92, 5.2, 'body'),
        // Thighs extending up to hips
        limb(124, 92, 86, 74, 6.0, 'body'),
        // Glow on front thighs (quadriceps)
        glow(105, 81, 12, t),
        // Torso reclining gently back
        limb(86, 74, backX, backY, 7.8, 'body'),
        head(backX - 6, backY - 10, 6.6),
        // Support arms planted behind on mat
        limb(backX + 2, backY + 3, 52, 92, 4.2, 'body'),
        // Gentle recline arc arrow
        ...arcArrow(76, 32, 62, 34, 52, 44),
      ];
    },
  },

  // 12. 扶凳站姿单腿拉股四头肌
  standing_quad_stretch: {
    viewTag: '侧视示意',
    phases: ['扶稳勾踝', '收腹后拉'],
    idleT: 0.8,
    build: (t) => {
      const heelX = lerp(64, 74, t);
      const heelY = lerp(70, 58, t);
      return [
        floor(),
        // Support bench on right
        equipRect(118, 52, 32, 6, 2),
        equipLine(122, 58, 122, 97, 2),
        equipLine(146, 58, 146, 97, 2),
        // Standing leg
        limb(88, 58, 88, 95, 5.5, 'muted'),
        // Stretched thigh vertical + shin folded up to hand
        limb(86, 58, 84, 82, 5.8, 'body'),
        limb(84, 82, heelX, heelY, 5.0, 'body'),
        // Glow on front of stretched thigh
        glow(90, 71, 11.5, t),
        // Upright torso
        limb(88, 58, 88, 30, 8.0, 'body'),
        head(89, 18, 6.6),
        // Front hand balancing on bench
        limb(90, 34, 124, 52, 4.0, 'muted'),
        // Back hand holding ankle
        limb(86, 35, 74, 52, 4.2, 'body'),
        limb(74, 52, heelX, heelY, 4.0, 'body'),
        // Upward heel-to-glute arrow
        ...arcArrow(58, 76, 56, 64, 65, 55),
      ];
    },
  },

  // 13. 站姿直腿体前屈
  standing_hamstring_stretch: {
    viewTag: '侧视示意',
    phases: ['直腿立正', '屈髋前倾'],
    idleT: 0.8,
    build: (t) => {
      const shX = lerp(96, 116, t);
      const shY = lerp(42, 58, t);
      const handY = lerp(66, 86, t);
      return [
        floor(),
        // Straight legs grounded
        limb(76, 56, 78, 95, 5.2, 'muted'),
        limb(72, 56, 74, 95, 5.6, 'body'),
        // Glow on back of thighs (hamstrings)
        glow(69, 71, 11.5, t),
        // Flat back hinging forward from hips
        limb(72, 56, shX, shY, 7.8, 'body'),
        head(shX + 9, shY - 3, 6.5),
        // Arms relaxing smoothly downward toward shins
        limb(shX - 2, shY + 3, shX - 4, handY, 4.2, 'body'),
        // Fold arrow
        ...arcArrow(102, 30, 116, 36, 122, 48),
      ];
    },
  },

  // 14. 单脚架凳前屈拉腘绳肌
  raised_leg_hamstring_stretch: {
    viewTag: '侧视示意',
    phases: ['脚跟架凳', '直背前倾'],
    idleT: 0.8,
    build: (t) => {
      const shX = lerp(74, 94, t);
      const shY = lerp(34, 46, t);
      return [
        floor(),
        // Low bench on right
        equipRect(118, 66, 34, 6, 2),
        equipLine(123, 72, 123, 97, 2),
        equipLine(147, 72, 147, 97, 2),
        // Standing back leg
        limb(68, 56, 64, 95, 5.4, 'muted'),
        // Extended straight front leg resting heel on bench
        limb(68, 56, 126, 65, 5.8, 'body'),
        // Glow on underside of raised thigh (hamstrings)
        glow(96, 66, 11.5, t),
        // Straight torso hinging gently forward
        limb(68, 56, shX, shY, 7.8, 'body'),
        head(shX + 7, shY - 9, 6.5),
        // Hands reaching comfortably along raised thigh
        limb(shX, shY + 3, 98, 58, 4.2, 'body'),
        // Hinge arrow
        ...arcArrow(84, 24, 98, 28, 106, 38),
      ];
    },
  },

  // 15. 台阶垫前脚掌直膝拉小腿
  step_gastrocnemius_stretch: {
    viewTag: '侧视示意',
    phases: ['踩稳台阶', '脚跟下沉'],
    idleT: 0.82,
    build: (t) => {
      const heelY = lerp(82, 91, t);
      const leanX = lerp(0, 6, t);
      return [
        floor(),
        // Step block + wall support on right
        equipRect(96, 80, 44, 17, 2),
        equipRect(140, 14, 10, 83, 2),
        // Back balancing leg lightly resting on step
        limb(90 + leanX, 50, 106, 80, 5.0, 'muted'),
        // Stretched straight leg: forefoot on step edge (98,80), heel dropping below
        limb(86 + leanX, 50, 96, 80, 5.6, 'body'),
        limb(98, 80, 86, heelY, 4.2, 'body'),
        // Glow on upper calf (gastrocnemius)
        glow(88, 69, 10.5, t),
        // Upright torso leaning slightly into wall
        limb(88 + leanX, 50, 98 + leanX, 26, 7.8, 'body'),
        head(101 + leanX, 15, 6.4),
        // Hands bracing wall
        limb(99 + leanX, 30, 139, 34, 4.2, 'body'),
        // Downward heel drop arrow
        ...stretchArrow(74, 76, 74, 92),
      ];
    },
  },

  // 16. 坐姿直膝拉脚尖
  seated_straight_knee_calf_stretch: {
    viewTag: '侧视示意',
    phases: ['套带直膝', '轻拉回勾'],
    idleT: 0.82,
    build: (t) => {
      const handX = lerp(94, 82, t);
      const toeX = lerp(142, 134, t);
      const toeY = lerp(80, 76, t);
      return [
        mat(),
        // Extended straight leg on mat
        limb(62, 86, 136, 90, 5.8, 'body'),
        // Foot dorsiflexing back toward shin
        limb(136, 90, toeX, toeY, 4.4, 'body'),
        // Glow on calf (gastrocnemius/soleus)
        glow(112, 92, 11, t),
        // Seated upright torso
        limb(62, 86, 66, 52, 8.0, 'body'),
        head(68, 39, 6.8),
        // Arms pulling strap gently back
        limb(67, 56, handX, 68, 4.4, 'body'),
        // Strap looped around forefoot
        strapLine(handX, 68, toeX, toeY, 2.2),
        // Pull-back arrow
        ...stretchArrow(126, 66, 110, 66),
      ];
    },
  },

  // 17. 仰卧4字臀部拉伸
  supine_figure_four_stretch: {
    viewTag: '侧视示意',
    phases: ['搭腿成4字', '轻抱近胸'],
    idleT: 0.82,
    build: (t) => {
      const pull = lerp(0, 11, t);
      const kneeX = 114 - pull;
      return [
        mat(),
        // Supine head & back resting flat on mat
        head(42, 84, 6.8),
        limb(51, 88, 92, 88, 8.2, 'body'),
        // Base leg raised & bent (hugged toward chest)
        limb(92, 88, kneeX, 62, 5.4, 'muted'),
        limb(kneeX, 62, kneeX + 24, 64, 4.8, 'muted'),
        // Crossed figure-4 leg (thigh angled out, ankle resting across base knee)
        limb(92, 88, kneeX - 10, 54, 5.8, 'body'),
        limb(kneeX - 10, 54, kneeX + 2, 62, 4.8, 'body'),
        // Glow on outer glute/hip of crossed leg
        glow(92, 79, 11.5, t),
        // Hands reaching to hug behind base thigh
        limb(62, 84, kneeX - 4, 70, 4.2, 'body'),
        // Gentle pull-toward-chest arrow
        ...stretchArrow(118, 46, 100, 46),
      ];
    },
  },

  // 18. 半跪弓箭步髂腰肌拉伸
  half_kneeling_hip_flexor_stretch: {
    viewTag: '侧视示意',
    phases: ['半跪中立', '收臀前移'],
    idleT: 0.8,
    build: (t) => {
      const shiftX = lerp(0, 11, t);
      return [
        mat(),
        // Soft knee pad under back knee
        equipRect(52, 89, 20, 6, 2.5),
        // Back kneeling shin & thigh extending diagonally forward as hips shift
        limb(34, 92, 62, 92, 4.8, 'body'),
        limb(62, 92, 82 + shiftX, 62, 5.8, 'body'),
        // Front lunging leg planted solidly
        limb(82 + shiftX, 62, 118 + shiftX * 0.4, 66, 5.6, 'body'),
        limb(118 + shiftX * 0.4, 66, 118, 93, 5.2, 'body'),
        // Glow on front hip crease (iliopsoas)
        glow(82 + shiftX, 66, 11.5, t),
        // Tall vertical torso (no lower-back arch)
        limb(82 + shiftX, 62, 82 + shiftX, 32, 8.0, 'body'),
        head(83 + shiftX, 20, 6.6),
        // Hands resting gently on front thigh/waist
        limb(84 + shiftX, 36, 98 + shiftX, 54, 4.2, 'body'),
        // Forward glide arrow
        ...stretchArrow(98, 42, 116, 42),
      ];
    },
  },

  // 19. 坐姿蝶式拉伸
  butterfly_adductor_stretch: {
    viewTag: '正视示意',
    phases: ['脚掌相对', '双膝轻展'],
    idleT: 0.82,
    build: (t) => {
      const kneeY = lerp(74, 85, t);
      const kneeSpread = lerp(34, 42, t);
      return [
        mat(),
        // Thighs fanning outward like butterfly wings
        limb(88, 76, 88 - kneeSpread, kneeY, 5.8, 'body'),
        limb(88, 76, 88 + kneeSpread, kneeY, 5.8, 'body'),
        // Shins meeting with soles pressed together in center
        limb(88 - kneeSpread, kneeY, 88, 90, 5.0, 'body'),
        limb(88 + kneeSpread, kneeY, 88, 90, 5.0, 'body'),
        // Glow on bilateral inner thighs (adductors)
        glow(74, 80, 9.5, t),
        glow(102, 80, 9.5, t),
        // Upright torso leaning very slightly forward
        limb(88, 76, 88, 42, 8.8, 'body'),
        head(88, 29, 7),
        // Hands lightly holding ankles
        limb(81, 46, 85, 86, 4.0, 'muted'),
        limb(95, 46, 91, 86, 4.0, 'muted'),
        // Gentle knee-drop arrows
        ...stretchArrow(46, 62, 46, 76),
        ...stretchArrow(130, 62, 130, 76),
      ];
    },
  },

  // 20. 低位眼镜蛇式伸展
  cobra_abdominal_stretch: {
    viewTag: '侧视示意',
    phases: ['俯卧轻撑', '胸骨延伸'],
    idleT: 0.82,
    build: (t) => {
      const chestY = lerp(78, 56, t);
      const chestX = lerp(114, 112, t);
      return [
        mat(),
        // Legs & pelvis resting flat on mat
        limb(34, 91, 82, 90, 5.6, 'body'),
        // Gently arched spine lifting chest upward
        {
          kind: 'path',
          d: `M 82 90 Q 100 ${r1(lerp(88, 82, t))} ${r1(chestX)} ${r1(chestY)}`,
          w: 7.6,
          tone: 'equip',
        },
        limb(82, 90, chestX, chestY, 7.6, 'body'),
        // Glow on anterior abdomen (rectus abdominis)
        glow(98, lerp(86, 78, t), 11.5, t),
        head(chestX + 6, chestY - 12, 6.6),
        // Forearms/hands supporting smoothly on mat
        limb(chestX, chestY + 2, 118, 91, 4.4, 'body'),
        limb(118, 91, 134, 91, 4.0, 'body'),
        // Upward chest extension arrow
        ...arcArrow(126, 74, 132, 62, 128, 48),
      ];
    },
  },

  // 21. 站姿过头侧屈拉腹斜肌
  overhead_side_bend_stretch: {
    viewTag: '正视示意',
    phases: ['单臂上举', '吐气侧屈'],
    idleT: 0.82,
    build: (t) => {
      const bendX = lerp(0, 12, t);
      const shY = lerp(40, 43, t);
      return [
        floor(),
        // Standing hip-width legs
        limb(82, 66, 78, 95, 5.3, 'body'),
        limb(94, 66, 98, 95, 5.3, 'body'),
        // Curved side-bending torso
        limb(88, 66, 88 + bendX, shY, 8.8, 'body'),
        head(88 + bendX * 1.25, shY - 11.5, 6.4),
        // Glow along stretched left flank (obliques & lat)
        glow(80 + bendX * 0.4, 54, 11.5, t),
        // Left arm arcing overhead cleanly above head
        limb(82 + bendX, shY, 79 + bendX * 1.15, 22, 4.2, 'body'),
        limb(79 + bendX * 1.15, 22, 97 + bendX * 1.35, 19 + t * 3, 4.0, 'body'),
        // Right hand resting on hip
        limb(94 + bendX, shY + 2, 102 + bendX * 0.5, 58, 4.2, 'muted'),
        limb(102 + bendX * 0.5, 58, 94, 64, 4.0, 'muted'),
        // Side-bend arc arrow above the arm
        ...arcArrow(72, 14, 90, 8, 108, 12),
      ];
    },
  },

  // 22. 仰卧抱膝下背拉伸
  supine_knees_to_chest_stretch: {
    viewTag: '侧视示意',
    phases: ['仰卧屈膝', '抱膝近胸'],
    idleT: 0.82,
    build: (t) => {
      const kneeX = lerp(114, 92, t);
      const kneeY = lerp(64, 56, t);
      return [
        mat(),
        // Head & upper back flat on mat
        head(42, 84, 6.8),
        limb(52, 88, 96, 87 - t * 3, 8.2, 'body'),
        // Glow along lower back (erector spinae)
        glow(82, 88, 12, t),
        // Both thighs tucked cleanly toward chest
        limb(96, 87 - t * 3, kneeX, kneeY, 5.8, 'body'),
        limb(kneeX, kneeY, kneeX + 20, kneeY + 14, 5.0, 'body'),
        // Arms hugging behind thighs
        limb(62, 84, kneeX - 4, kneeY + 8, 4.4, 'body'),
        // Gentle pull-in arrow
        ...arcArrow(116, 48, 104, 42, 92, 46),
      ];
    },
  },

  // 23. 坐姿侧屈拉斜方肌上束
  upper_trap_side_bend_stretch: {
    viewTag: '正视示意',
    phases: ['沉肩扶椅', '侧倾头颈'],
    idleT: 0.82,
    build: (t) => {
      const tiltX = lerp(0, 9, t);
      const tiltY = lerp(0, 2.5, t);
      return [
        floor(),
        // Chair seat
        equipRect(58, 66, 60, 6, 2.5),
        equipLine(64, 72, 64, 97, 2.2),
        equipLine(112, 72, 112, 97, 2.2),
        // Seated legs
        limb(78, 68, 76, 95, 5.2, 'muted'),
        limb(98, 68, 100, 95, 5.2, 'muted'),
        // Upright torso
        limb(88, 66, 88, 36, 9.2, 'body'),
        // Glow on left upper trapezius / side of neck
        glow(79, 32, 10.5, t),
        // Head tilting gently to the right (opening left neck/trap)
        head(88 + tiltX, 22 + tiltY, 7.2),
        // Left hand anchoring chair seat edge so left shoulder depresses
        limb(78, 38, 68, 56, 4.3, 'body'),
        limb(68, 56, 62, 67, 4.1, 'body'),
        // Right arm relaxed
        limb(98, 38, 106, 58, 4.2, 'muted'),
        // Gentle head-tilt arc arrow
        ...arcArrow(88, 11, 98, 12, 105, 19),
      ];
    },
  },

  // 24. 双手前推拱背拉上背
  forward_reach_upper_back_stretch: {
    viewTag: '侧视示意',
    phases: ['交握前伸', '轻拱上背'],
    idleT: 0.82,
    build: (t) => {
      const reachX = lerp(118, 134, t);
      const upperBackCurve = lerp(78, 68, t);
      return [
        floor(),
        // Standing legs
        limb(78, 62, 75, 95, 5.2, 'muted'),
        limb(78, 62, 82, 95, 5.5, 'body'),
        // Gently rounded upper back (thoracic protraction)
        limb(78, 62, upperBackCurve, 44, 7.8, 'body'),
        limb(upperBackCurve, 44, 84, 34, 7.6, 'body'),
        // Glow between shoulder blades (rhomboids / middle trap)
        glow(upperBackCurve - 2, 42, 11.5, t),
        head(88, 24, 6.6),
        // Clasped arms pushing straight forward
        limb(84, 36, reachX, 42, 4.5, 'body'),
        // Forward push arrow
        ...stretchArrow(120, 32, 138, 32),
      ];
    },
  },

  // 25. 直臂掌心向上拉前臂屈肌
  forearm_flexor_stretch: {
    viewTag: '侧视示意',
    phases: ['掌心朝上', '轻引伸腕'],
    idleT: 0.82,
    build: (t) => {
      const fingerDrop = lerp(4, 15, t);
      return [
        floor(),
        // Standing upper/lower body side profile
        limb(64, 62, 64, 95, 5.4, 'body'),
        limb(64, 62, 64, 34, 8.2, 'body'),
        head(66, 21, 6.8),
        // Extended straight arm forward (palm up)
        limb(66, 38, 96, 42, 4.8, 'body'),
        limb(96, 42, 124, 42, 4.5, 'body'),
        // Glow on underside/palmar side of forearm (wrist flexors)
        glow(110, 46, 10.5, t),
        // Hand extending downward (fingers pointing down)
        limb(124, 42, 129, 42 + fingerDrop, 3.6, 'accent'),
        // Opposite assisting arm gently guiding fingers back & down
        limb(68, 42, 98, 56, 4.0, 'muted'),
        limb(98, 56, 127, 44 + fingerDrop * 0.85, 3.8, 'muted'),
        // Gentle downward-back arc arrow at hand
        ...arcArrow(136, 42, 138, 54, 128, 62),
      ];
    },
  },

  // 26. 直臂掌心向下拉前臂伸肌
  forearm_extensor_stretch: {
    viewTag: '侧视示意',
    phases: ['掌心朝下', '轻引屈腕'],
    idleT: 0.82,
    build: (t) => {
      const wristFlex = lerp(5, 16, t);
      return [
        floor(),
        // Standing side profile
        limb(64, 62, 64, 95, 5.4, 'body'),
        limb(64, 62, 64, 34, 8.2, 'body'),
        head(66, 21, 6.8),
        // Extended straight arm forward (palm down)
        limb(66, 38, 96, 42, 4.8, 'body'),
        limb(96, 42, 124, 42, 4.5, 'body'),
        // Glow on top/dorsal forearm (wrist extensors)
        glow(110, 38, 10.5, t),
        // Hand flexing downward & inward toward body
        limb(124, 42, 120, 42 + wristFlex, 3.6, 'accent'),
        // Opposite hand pressing gently over back of hand
        limb(68, 42, 102, 32, 4.0, 'muted'),
        limb(102, 32, 126, 44 + wristFlex * 0.4, 3.8, 'muted'),
        // Gentle downward-inward arc arrow
        ...arcArrow(135, 38, 134, 52, 121, 60),
      ];
    },
  },

  // 27. 屈膝推墙拉比目鱼肌
  bent_knee_soleus_stretch: {
    viewTag: '侧视示意',
    phases: ['屈膝扶墙', '后膝前移'],
    idleT: 0.84,
    build: (t) => {
      const hipX = lerp(74, 80, t);
      const hipY = lerp(60, 64, t);
      const backKneeX = lerp(70, 82, t);
      const backKneeY = lerp(77, 79, t);
      return [
        floor(),
        // Wall on right
        equipRect(132, 14, 10, 83, 2),
        // Front bent leg
        limb(hipX, hipY, 106, 74, 5.2, 'muted'),
        limb(106, 74, 106, 95, 4.8, 'muted'),
        // Back leg with DISTINCTLY BENT knee driving forward while heel stays glued flat at (52,95)
        limb(hipX, hipY, backKneeX, backKneeY, 5.8, 'body'),
        limb(backKneeX, backKneeY, 54, 95, 5.2, 'body'),
        limb(54, 95, 67, 95, 4.2, 'body'),
        // Glow low on back calf (soleus)
        glow(64, 87, 10.5, t),
        // Slightly forward-leaning torso
        limb(hipX, hipY, hipX + 14, 34, 7.8, 'body'),
        head(hipX + 18, 22, 6.5),
        // Hands pressing wall
        limb(hipX + 14, 37, 131, 39, 4.3, 'body'),
        // Forward knee drive arrow directly behind back knee
        ...stretchArrow(54, 74, 72, 74),
      ];
    },
  },

  // 28. 跪坐压脚背拉胫骨前肌
  kneeling_tibialis_stretch: {
    viewTag: '侧视示意',
    phases: ['脚背贴垫', '臀落脚跟'],
    idleT: 0.82,
    build: (t) => {
      const hipY = lerp(60, 76, t);
      const hipX = lerp(82, 70, t);
      return [
        mat(),
        // Shins & flat insteps pressed gently into mat
        limb(108, 91, 64, 92, 5.2, 'body'),
        limb(64, 92, 50, 93, 4.0, 'accent'),
        // Glow on front of shin & ankle top (tibialis anterior)
        glow(82, 90, 11.5, t),
        // Thighs lowering toward heels
        limb(108, 91, hipX, hipY, 5.8, 'body'),
        // Upright torso settling back
        limb(hipX, hipY, hipX + 2, hipY - 28, 7.8, 'body'),
        head(hipX + 4, hipY - 39, 6.5),
        // Hands supporting gently beside thighs on mat
        limb(hipX + 2, hipY - 24, 92, 91, 4.2, 'muted'),
        // Downward settle arrow
        ...stretchArrow(54, 62, 54, 78),
      ];
    },
  },

  // 29. 背后交握伸展三角肌前束
  behind_back_anterior_delt_stretch: {
    viewTag: '侧视示意',
    phases: ['背后交握', '轻向后延'],
    idleT: 0.82,
    build: (t) => {
      const handX = lerp(74, 58, t);
      const handY = lerp(64, 58, t);
      return [
        floor(),
        // Standing tall
        limb(90, 62, 88, 95, 5.4, 'body'),
        limb(90, 62, 92, 33, 8.2, 'body'),
        head(93, 20, 6.8),
        // Glow on anterior deltoid / front chest-shoulder junction
        glow(96, 36, 10.5, t),
        // Arms extended straight behind back drawing away from hips
        limb(90, 36, handX, handY, 4.5, 'body'),
        // Subtle clasp indicator
        { kind: 'circle', cx: r1(handX), cy: r1(handY), r: 3.2, tone: 'handle' },
        // Backward-downward extension arrow
        ...stretchArrow(70, 56, 52, 50),
      ];
    },
  },

  // 30. 背后低位斜下拉肩中束
  behind_back_lateral_delt_stretch: {
    viewTag: '背视示意',
    phases: ['背后轻握腕', '斜向下方牵'],
    idleT: 0.82,
    build: (t) => {
      const pullX = lerp(0, 10, t);
      return [
        floor(),
        // Standing upright (back view)
        limb(82, 62, 78, 95, 5.2, 'body'),
        limb(94, 62, 98, 95, 5.2, 'body'),
        limb(88, 62, 88, 34, 9.2, 'body'),
        head(88, 21, 7),
        // Glow on left lateral deltoid (outer side of shoulder)
        glow(73, 36, 10.5, t),
        // Left arm drawn diagonally behind waist toward right
        limb(78, 36, 80 + pullX * 0.4, 54, 4.4, 'body'),
        limb(80 + pullX * 0.4, 54, 90 + pullX, 64, 4.1, 'body'),
        // Right arm reaching behind hip to hold left wrist
        limb(98, 36, 104, 53, 4.3, 'muted'),
        limb(104, 53, 91 + pullX, 64, 4.0, 'body'),
        // Diagonal down-right pull arrow
        ...stretchArrow(92, 72, 108, 78),
      ];
    },
  },

  // 31. 坐姿斜前上伸展下斜方肌
  overhead_reach_lower_trap_stretch: {
    viewTag: '侧视示意',
    phases: ['坐姿交握', '斜前上推远'],
    idleT: 0.82,
    build: (t) => {
      const reachX = lerp(112, 128, t);
      const reachY = lerp(34, 22, t);
      const backCurve = lerp(70, 64, t);
      return [
        floor(),
        // Chair/bench
        equipRect(52, 68, 42, 6, 2.5),
        equipLine(58, 74, 58, 97, 2.2),
        equipLine(88, 74, 88, 97, 2.2),
        // Seated legs
        limb(76, 70, 104, 72, 5.4, 'body'),
        limb(104, 72, 104, 95, 5.0, 'body'),
        // Seated torso slightly protracting upper-mid back
        limb(74, 68, backCurve, 49, 7.8, 'body'),
        limb(backCurve, 49, 78, 36, 7.6, 'body'),
        // Glow on lower trapezius (mid-lower back below scapula)
        glow(backCurve - 1, 50, 11.5, t),
        head(82, 24, 6.5),
        // Clasped hands reaching diagonally forward & upward (~45°)
        limb(79, 38, reachX, reachY, 4.5, 'body'),
        // Diagonal forward-upward arrow
        ...stretchArrow(110, 44, 128, 30),
      ];
    },
  },
};

export function getStretchPoseConfig(stretchId: string): StretchPoseConfig {
  const def = STRETCH_POSES[stretchId];
  if (!def) {
    return {
      stretchId,
      viewTag: '侧视示意',
      phases: ['预备姿态', '温和保持'],
      idleT: 0.78,
    };
  }
  return {
    stretchId,
    viewTag: def.viewTag,
    phases: def.phases,
    idleT: def.idleT ?? 0.8,
  };
}

export function buildStretchPoseFrame(stretchId: string, t: number): PosePrimitive[] {
  const clamped = Math.max(0, Math.min(1, t));
  const def = STRETCH_POSES[stretchId];
  if (!def) {
    return [floor(), limb(88, 62, 88, 34, 8, 'body'), head(88, 21, 7)];
  }
  return def.build(clamped);
}

export function getMappedStretchPoseIds(): string[] {
  return Object.keys(STRETCH_POSES);
}
