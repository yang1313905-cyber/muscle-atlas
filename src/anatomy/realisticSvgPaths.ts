/**
 * Dedicated Organic Muscle Contours for Realistic Anatomical Visualization Mode (`真实肌理`).
 * Aligned pixel-for-pixel to the extracted muscle-tissue boundaries of
 * `src/assets/anatomy/anatomy-front.png` & `anatomy-back.png` (360x720 canonical space).
 * Visual highlighting is further clipped by the pixel-accurate muscle-fiber tissue mask
 * (`muscle-mask-front.png` / `muscle-mask-back.png`) so tendons, fascia, kneecaps,
 * Achilles tendons, ab intersections, and background pixels stay 100% crisp and untouched.
 */

import type { BodyView, DetailedMuscleId, SimpleGroupId } from '../core/types';
import { ANATOMY_VIEWBOX, mirrorSvgPathX, type AnatomyPathRegion } from './svgPaths';

interface RealisticHalfSpec {
  muscleId: DetailedMuscleId;
  groupId: SimpleGroupId;
  view: BodyView;
  leftD: string;
  anchorLeft: { x: number; y: number };
}

function expandSymmetric(specs: RealisticHalfSpec[]): AnatomyPathRegion[] {
  const result: AnatomyPathRegion[] = [];
  for (const s of specs) {
    result.push({
      id: `real_${s.view}_${s.muscleId}_L`,
      muscleId: s.muscleId,
      groupId: s.groupId,
      view: s.view,
      side: 'left',
      d: s.leftD,
      anchor: s.anchorLeft,
    });
    result.push({
      id: `real_${s.view}_${s.muscleId}_R`,
      muscleId: s.muscleId,
      groupId: s.groupId,
      view: s.view,
      side: 'right',
      d: mirrorSvgPathX(s.leftD, ANATOMY_VIEWBOX.centerX),
      anchor: {
        x: 2 * ANATOMY_VIEWBOX.centerX - s.anchorLeft.x,
        y: s.anchorLeft.y,
      },
    });
  }
  return result;
}

/** Organic front muscle contours aligned directly to anatomy-front.png muscle-fiber boundaries */
const REALISTIC_FRONT_HALF: RealisticHalfSpec[] = [
  {
    muscleId: 'trap_upper',
    groupId: 'traps',
    view: 'front',
    leftD:
      'M 159 112 C 148 120 133 127 118 134 C 129 138 144 139 156 139 C 157 129 158 120 159 112 Z',
    anchorLeft: { x: 143, y: 130 },
  },
  {
    muscleId: 'delt_lateral',
    groupId: 'shoulders',
    view: 'front',
    leftD:
      'M 117 132 C 98 137 85 151 82 170 C 81 183 84 195 89 200 C 95 191 101 174 105 156 C 109 144 114 136 117 132 Z',
    anchorLeft: { x: 94, y: 168 },
  },
  {
    muscleId: 'delt_anterior',
    groupId: 'shoulders',
    view: 'front',
    leftD:
      'M 125 134 C 121 146 114 163 107 177 C 102 187 96 194 90 199 C 96 188 101 171 105 156 C 109 144 114 136 117 132 Z',
    anchorLeft: { x: 109, y: 162 },
  },
  {
    muscleId: 'pec_upper',
    groupId: 'chest',
    view: 'front',
    leftD:
      'M 178 139 C 158 138 139 137 124 136 C 120 146 116 156 112 166 C 133 160 156 156 178 158 Z',
    anchorLeft: { x: 148, y: 150 },
  },
  {
    muscleId: 'pec_middle',
    groupId: 'chest',
    view: 'front',
    leftD:
      'M 178 159 C 156 157 133 161 112 167 C 112 176 114 185 117 191 C 138 190 159 188 178 183 Z',
    anchorLeft: { x: 147, y: 176 },
  },
  {
    muscleId: 'pec_lower',
    groupId: 'chest',
    view: 'front',
    leftD:
      'M 178 184 C 159 189 138 191 117 192 C 121 205 134 216 152 216 C 165 216 174 208 178 196 Z',
    anchorLeft: { x: 149, y: 202 },
  },
  {
    muscleId: 'biceps_brachii',
    groupId: 'biceps',
    view: 'front',
    leftD:
      'M 110 177 C 100 185 92 201 89 222 C 88 237 89 249 94 256 C 103 249 111 234 116 213 C 118 196 116 183 110 177 Z',
    anchorLeft: { x: 103, y: 218 },
  },
  {
    muscleId: 'brachialis',
    groupId: 'biceps',
    view: 'front',
    leftD:
      'M 90 198 C 82 208 77 224 74 243 C 74 251 78 256 86 256 C 88 246 88 232 89 219 C 90 209 91 202 90 198 Z',
    anchorLeft: { x: 82, y: 229 },
  },
  {
    muscleId: 'brachioradialis',
    groupId: 'forearms',
    view: 'front',
    leftD:
      'M 76 249 C 68 271 61 302 56 346 C 59 349 63 349 66 346 C 74 318 81 286 87 262 C 85 254 81 249 76 249 Z',
    anchorLeft: { x: 69, y: 299 },
  },
  {
    muscleId: 'forearm_flexors',
    groupId: 'forearms',
    view: 'front',
    leftD:
      'M 103 257 C 96 257 90 259 87 263 C 80 288 72 319 65 349 C 69 352 75 353 80 350 C 91 322 100 293 105 269 C 106 263 106 259 103 257 Z',
    anchorLeft: { x: 87, y: 306 },
  },
  {
    muscleId: 'serratus_anterior',
    groupId: 'core',
    view: 'front',
    leftD:
      'M 117 197 C 119 220 122 245 125 264 C 135 260 143 248 147 232 C 149 222 148 215 145 212 C 134 211 124 205 117 197 Z',
    anchorLeft: { x: 133, y: 233 },
  },
  {
    muscleId: 'rectus_abdominis',
    groupId: 'core',
    view: 'front',
    leftD:
      'M 178 205 C 167 207 156 212 150 218 C 147 242 147 276 150 309 C 154 334 164 354 178 362 Z',
    anchorLeft: { x: 164, y: 282 },
  },
  {
    muscleId: 'obliques',
    groupId: 'core',
    view: 'front',
    leftD:
      'M 147 236 C 141 249 133 259 125 264 C 124 287 121 308 118 325 C 132 339 146 348 157 352 C 151 325 148 286 147 236 Z',
    anchorLeft: { x: 137, y: 299 },
  },
  {
    muscleId: 'hip_flexors',
    groupId: 'quads',
    view: 'front',
    leftD:
      'M 120 323 C 115 340 112 360 110 382 C 119 378 129 370 138 360 C 143 355 147 352 150 350 C 139 341 128 332 120 323 Z',
    anchorLeft: { x: 124, y: 356 },
  },
  {
    muscleId: 'vastus_lateralis',
    groupId: 'quads',
    view: 'front',
    leftD:
      'M 110 384 C 109 419 113 460 121 502 C 125 507 129 507 132 502 C 130 469 128 424 129 375 C 123 379 116 383 110 384 Z',
    anchorLeft: { x: 120, y: 442 },
  },
  {
    muscleId: 'rectus_femoris',
    groupId: 'quads',
    view: 'front',
    leftD:
      'M 138 360 C 131 374 129 401 130 438 C 131 464 134 484 139 496 C 144 499 149 496 151 487 C 155 456 156 416 151 368 C 148 362 143 360 138 360 Z',
    anchorLeft: { x: 142, y: 432 },
  },
  {
    muscleId: 'vastus_medialis',
    groupId: 'quads',
    view: 'front',
    leftD:
      'M 158 419 C 153 442 150 474 150 503 C 154 514 162 515 167 506 C 172 484 173 456 170 435 C 167 427 163 422 158 419 Z',
    anchorLeft: { x: 161, y: 472 },
  },
  {
    muscleId: 'hip_adductors',
    groupId: 'adductors',
    view: 'front',
    leftD:
      'M 150 352 C 151 373 154 398 159 418 C 163 422 167 426 170 430 C 176 414 178 394 177 377 C 168 370 159 361 150 352 Z',
    anchorLeft: { x: 165, y: 392 },
  },
  {
    muscleId: 'tibialis_anterior',
    groupId: 'calves',
    view: 'front',
    leftD:
      'M 131 534 C 125 544 123 566 124 592 C 125 615 129 635 134 650 C 137 652 140 650 141 644 C 143 614 143 576 141 544 C 139 537 135 534 131 534 Z',
    anchorLeft: { x: 133, y: 592 },
  },
];

/** Organic back muscle contours aligned directly to anatomy-back.png muscle-fiber boundaries */
const REALISTIC_BACK_HALF: RealisticHalfSpec[] = [
  {
    muscleId: 'trap_upper',
    groupId: 'traps',
    view: 'back',
    leftD:
      'M 178 96 C 169 97 160 100 155 109 C 145 122 129 131 113 138 C 128 145 148 149 178 149 Z',
    anchorLeft: { x: 152, y: 132 },
  },
  {
    muscleId: 'trap_middle',
    groupId: 'traps',
    view: 'back',
    leftD:
      'M 178 150 C 161 150 147 151 139 153 C 143 164 148 175 153 184 C 161 186 170 185 178 183 Z',
    anchorLeft: { x: 163, y: 167 },
  },
  {
    muscleId: 'trap_lower',
    groupId: 'traps',
    view: 'back',
    leftD:
      'M 178 184 C 170 186 161 187 153 185 C 160 208 169 231 178 251 Z',
    anchorLeft: { x: 168, y: 210 },
  },
  {
    muscleId: 'rhomboids',
    groupId: 'back',
    view: 'back',
    leftD:
      'M 140 156 C 139 170 140 185 142 198 C 146 200 150 200 153 197 C 150 183 147 169 143 156 Z',
    anchorLeft: { x: 145, y: 179 },
  },
  {
    muscleId: 'delt_lateral',
    groupId: 'shoulders',
    view: 'back',
    leftD:
      'M 111 137 C 95 142 85 155 82 174 C 82 185 84 195 88 200 C 94 190 99 175 102 158 C 104 148 107 141 111 137 Z',
    anchorLeft: { x: 92, y: 169 },
  },
  {
    muscleId: 'delt_posterior',
    groupId: 'shoulders',
    view: 'back',
    leftD:
      'M 137 153 C 127 144 119 139 112 138 C 106 149 100 165 94 188 C 107 185 123 172 137 153 Z',
    anchorLeft: { x: 113, y: 163 },
  },
  {
    muscleId: 'rotator_cuff_ext',
    groupId: 'shoulders',
    view: 'back',
    leftD:
      'M 139 155 C 127 169 115 179 108 185 C 115 193 128 197 140 197 C 140 183 140 168 139 155 Z',
    anchorLeft: { x: 127, y: 182 },
  },
  {
    muscleId: 'teres_major',
    groupId: 'back',
    view: 'back',
    leftD:
      'M 112 188 C 114 199 122 207 133 209 C 142 210 149 208 152 203 C 146 198 131 195 112 188 Z',
    anchorLeft: { x: 132, y: 202 },
  },
  {
    muscleId: 'latissimus_dorsi',
    groupId: 'back',
    view: 'back',
    leftD:
      'M 118 206 C 122 238 125 272 121 315 C 129 315 137 309 143 296 C 151 280 157 262 166 244 C 163 229 157 217 151 208 C 140 212 129 211 118 206 Z',
    anchorLeft: { x: 139, y: 262 },
  },
  {
    // Deep bilateral paraspinal muscle column underlying the thoracolumbar fascia
    muscleId: 'erector_spinae',
    groupId: 'lower_back',
    view: 'back',
    leftD:
      'M 176 250 C 170 256 164 268 161 286 C 159 302 160 317 166 328 C 170 333 174 336 176 337 Z',
    anchorLeft: { x: 168, y: 294 },
  },
  {
    muscleId: 'triceps_lateral',
    groupId: 'triceps',
    view: 'back',
    leftD:
      'M 94 189 C 86 198 81 215 78 237 C 77 247 80 254 86 256 C 92 246 97 230 98 211 C 99 200 97 193 94 189 Z',
    anchorLeft: { x: 88, y: 224 },
  },
  {
    muscleId: 'triceps_long',
    groupId: 'triceps',
    view: 'back',
    leftD:
      'M 113 183 C 105 187 100 200 99 218 C 98 232 99 243 103 249 C 111 243 116 227 117 209 C 118 195 116 186 113 183 Z',
    anchorLeft: { x: 108, y: 217 },
  },
  {
    muscleId: 'triceps_medial',
    groupId: 'triceps',
    view: 'back',
    leftD:
      'M 104 249 C 97 246 86 248 80 255 C 77 265 81 276 89 278 C 97 278 104 268 106 256 Z',
    anchorLeft: { x: 92, y: 264 },
  },
  {
    muscleId: 'brachioradialis',
    groupId: 'forearms',
    view: 'back',
    leftD:
      'M 77 259 C 68 281 60 311 52 352 C 56 355 60 355 64 352 C 72 324 79 294 84 268 C 82 262 80 259 77 259 Z',
    anchorLeft: { x: 68, y: 307 },
  },
  {
    muscleId: 'forearm_extensors',
    groupId: 'forearms',
    view: 'back',
    leftD:
      'M 102 276 C 95 276 88 278 85 285 C 78 308 71 332 65 354 C 70 357 76 357 80 354 C 90 328 99 302 104 284 C 105 279 104 277 102 276 Z',
    anchorLeft: { x: 86, y: 317 },
  },
  {
    muscleId: 'gluteus_medius',
    groupId: 'glutes',
    view: 'back',
    leftD:
      'M 121 314 C 115 327 113 341 114 355 C 127 345 142 338 156 335 C 145 325 133 317 121 314 Z',
    anchorLeft: { x: 132, y: 335 },
  },
  {
    muscleId: 'gluteus_maximus',
    groupId: 'glutes',
    view: 'back',
    leftD:
      'M 178 347 C 167 340 159 336 156 336 C 140 339 126 346 115 356 C 113 375 117 394 127 404 C 139 411 159 412 175 402 C 179 395 179 372 178 347 Z',
    anchorLeft: { x: 147, y: 377 },
  },
  {
    muscleId: 'biceps_femoris',
    groupId: 'hamstrings',
    view: 'back',
    leftD:
      'M 111 405 C 107 438 112 478 122 518 C 126 525 133 526 137 519 C 142 493 144 454 145 412 C 133 412 121 409 111 405 Z',
    anchorLeft: { x: 129, y: 467 },
  },
  {
    muscleId: 'semitendinosus_membranosus',
    groupId: 'hamstrings',
    view: 'back',
    leftD:
      'M 146 412 C 145 451 144 488 143 515 C 148 526 157 526 162 518 C 167 492 169 456 165 410 C 159 412 153 412 146 412 Z',
    anchorLeft: { x: 155, y: 469 },
  },
  {
    muscleId: 'hip_adductors',
    groupId: 'adductors',
    view: 'back',
    leftD:
      'M 166 409 C 168 430 168 450 167 468 C 172 464 175 452 176 436 C 177 420 177 410 176 403 C 173 406 170 408 166 409 Z',
    anchorLeft: { x: 171, y: 436 },
  },
  {
    muscleId: 'gastrocnemius',
    groupId: 'calves',
    view: 'back',
    leftD:
      'M 143 530 C 138 521 128 524 122 542 C 117 566 119 594 129 608 C 135 609 141 603 144 596 C 148 606 154 614 161 612 C 168 595 169 567 164 542 C 160 526 150 522 143 530 Z',
    anchorLeft: { x: 144, y: 572 },
  },
  {
    muscleId: 'soleus',
    groupId: 'calves',
    view: 'back',
    leftD:
      'M 124 604 C 128 627 134 648 139 664 C 143 667 150 667 154 664 C 159 648 162 627 165 607 C 158 614 150 611 144 599 C 139 607 131 610 124 604 Z',
    anchorLeft: { x: 144, y: 636 },
  },
];

export const REALISTIC_ANATOMY_REGIONS: Record<BodyView, AnatomyPathRegion[]> = {
  front: expandSymmetric(REALISTIC_FRONT_HALF),
  back: expandSymmetric(REALISTIC_BACK_HALF),
};
