/**
 * Dedicated Organic Muscle Contours for Realistic Anatomical Visualization Mode (`真实肌理`).
 * Traced directly against `src/assets/anatomy/anatomy-front.png` & `anatomy-back.png`
 * in the canonical 360x720 coordinate space so highlights hug true sculpted muscle bellies
 * and tendon seams rather than schematic geometric blocks.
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

/** Organic front muscle contours traced directly from anatomy-front.png (10px coordinate grid) */
const REALISTIC_FRONT_HALF: RealisticHalfSpec[] = [
  {
    muscleId: 'trap_upper',
    groupId: 'traps',
    view: 'front',
    leftD:
      'M 156 114 C 146 121 133 127 120 133 C 131 136 144 137 155 137 C 155 128 155 121 156 114 Z',
    anchorLeft: { x: 142, y: 129 },
  },
  {
    muscleId: 'delt_lateral',
    groupId: 'shoulders',
    view: 'front',
    leftD:
      'M 115 134 C 99 139 87 151 84 169 C 83 181 85 192 89 198 C 95 190 100 174 104 157 C 108 146 112 138 115 134 Z',
    anchorLeft: { x: 95, y: 167 },
  },
  {
    muscleId: 'delt_anterior',
    groupId: 'shoulders',
    view: 'front',
    leftD:
      'M 122 136 C 118 147 113 162 106 176 C 101 186 96 192 91 196 C 97 186 102 170 106 155 C 110 144 114 138 117 135 Z',
    anchorLeft: { x: 109, y: 162 },
  },
  {
    muscleId: 'pec_upper',
    groupId: 'chest',
    view: 'front',
    leftD:
      'M 174 141 C 156 140 138 139 123 138 C 120 147 117 156 114 166 C 134 160 155 156 175 158 C 175 151 174 145 174 141 Z',
    anchorLeft: { x: 148, y: 150 },
  },
  {
    muscleId: 'pec_middle',
    groupId: 'chest',
    view: 'front',
    leftD:
      'M 175 159 C 155 157 134 161 114 167 C 114 176 115 184 118 190 C 138 189 158 187 175 182 Z',
    anchorLeft: { x: 147, y: 175 },
  },
  {
    muscleId: 'pec_lower',
    groupId: 'chest',
    view: 'front',
    leftD:
      'M 175 183 C 158 188 138 190 118 191 C 122 204 134 214 151 214 C 164 214 173 206 176 195 Z',
    anchorLeft: { x: 149, y: 201 },
  },
  {
    muscleId: 'biceps_brachii',
    groupId: 'biceps',
    view: 'front',
    leftD:
      'M 107 180 C 98 188 91 202 89 222 C 88 236 89 248 93 254 C 101 248 109 233 113 214 C 115 198 113 186 107 180 Z',
    anchorLeft: { x: 102, y: 218 },
  },
  {
    muscleId: 'brachialis',
    groupId: 'biceps',
    view: 'front',
    leftD:
      'M 90 197 C 83 208 78 224 76 242 C 76 250 79 255 86 255 C 88 245 88 232 89 219 C 90 209 91 202 90 197 Z',
    anchorLeft: { x: 83, y: 229 },
  },
  {
    muscleId: 'brachioradialis',
    groupId: 'forearms',
    view: 'front',
    leftD:
      'M 76 249 C 68 270 60 302 54 346 C 57 349 60 349 63 347 C 71 317 79 286 85 262 C 83 254 80 250 76 249 Z',
    anchorLeft: { x: 69, y: 298 },
  },
  {
    muscleId: 'forearm_flexors',
    groupId: 'forearms',
    view: 'front',
    leftD:
      'M 102 258 C 95 258 90 261 87 268 C 79 292 71 320 64 348 C 68 351 73 352 77 349 C 88 322 97 294 103 270 C 104 264 104 260 102 258 Z',
    anchorLeft: { x: 86, y: 305 },
  },
  {
    muscleId: 'serratus_anterior',
    groupId: 'core',
    view: 'front',
    leftD:
      'M 118 199 C 120 221 123 242 127 259 C 136 254 142 244 146 229 C 148 220 147 215 144 212 C 134 211 124 206 118 199 Z',
    anchorLeft: { x: 133, y: 232 },
  },
  {
    muscleId: 'rectus_abdominis',
    groupId: 'core',
    view: 'front',
    leftD:
      'M 176 206 C 166 208 156 213 151 218 C 148 242 148 274 151 305 C 154 329 164 348 176 356 Z',
    anchorLeft: { x: 164, y: 280 },
  },
  {
    muscleId: 'obliques',
    groupId: 'core',
    view: 'front',
    leftD:
      'M 146 242 C 140 253 133 260 126 263 C 125 285 123 305 120 321 C 133 335 146 344 156 348 C 151 323 148 286 147 253 Z',
    anchorLeft: { x: 137, y: 298 },
  },
  {
    muscleId: 'hip_flexors',
    groupId: 'quads',
    view: 'front',
    leftD:
      'M 120 325 C 114 342 110 362 108 383 C 117 379 126 371 134 361 C 140 355 144 351 146 348 C 136 341 127 334 120 325 Z',
    anchorLeft: { x: 123, y: 356 },
  },
  {
    muscleId: 'vastus_lateralis',
    groupId: 'quads',
    view: 'front',
    leftD:
      'M 109 385 C 107 418 111 456 122 496 C 125 502 129 503 132 499 C 130 468 128 424 128 377 C 122 380 115 384 109 385 Z',
    anchorLeft: { x: 119, y: 441 },
  },
  {
    muscleId: 'rectus_femoris',
    groupId: 'quads',
    view: 'front',
    leftD:
      'M 137 362 C 131 375 129 400 130 436 C 131 462 134 482 139 493 C 144 496 148 493 150 485 C 153 456 153 418 147 378 C 144 370 141 364 137 362 Z',
    anchorLeft: { x: 141, y: 431 },
  },
  {
    muscleId: 'vastus_medialis',
    groupId: 'quads',
    view: 'front',
    leftD:
      'M 161 431 C 154 449 151 475 151 497 C 155 507 162 507 166 498 C 170 478 171 456 168 440 C 166 435 164 432 161 431 Z',
    anchorLeft: { x: 160, y: 472 },
  },
  {
    muscleId: 'hip_adductors',
    groupId: 'adductors',
    view: 'front',
    leftD:
      'M 150 355 C 149 374 152 399 158 422 C 161 426 165 429 169 430 C 174 415 176 396 175 381 C 167 373 158 364 150 355 Z',
    anchorLeft: { x: 164, y: 396 },
  },
  {
    muscleId: 'tibialis_anterior',
    groupId: 'calves',
    view: 'front',
    leftD:
      'M 132 538 C 127 546 124 564 125 588 C 126 609 130 630 134 645 C 136 647 139 646 140 640 C 142 612 142 576 140 547 C 138 541 135 538 132 538 Z',
    anchorLeft: { x: 133, y: 592 },
  },
];

/** Organic back muscle contours traced directly from anatomy-back.png (10px coordinate grid) */
const REALISTIC_BACK_HALF: RealisticHalfSpec[] = [
  {
    muscleId: 'trap_upper',
    groupId: 'traps',
    view: 'back',
    leftD:
      'M 178 106 C 170 108 161 111 156 115 C 144 124 129 132 115 138 C 129 144 148 148 178 148 Z',
    anchorLeft: { x: 152, y: 133 },
  },
  {
    muscleId: 'trap_middle',
    groupId: 'traps',
    view: 'back',
    leftD:
      'M 178 149 C 162 149 148 150 139 152 C 143 163 148 174 153 183 C 161 185 170 184 178 182 Z',
    anchorLeft: { x: 163, y: 166 },
  },
  {
    muscleId: 'trap_lower',
    groupId: 'traps',
    view: 'back',
    leftD:
      'M 178 183 C 170 185 161 186 153 184 C 160 207 169 229 178 249 Z',
    anchorLeft: { x: 168, y: 209 },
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
      'M 110 140 C 96 144 87 156 84 174 C 84 184 86 193 89 198 C 94 189 99 175 102 159 C 104 149 107 143 110 140 Z',
    anchorLeft: { x: 93, y: 169 },
  },
  {
    muscleId: 'delt_posterior',
    groupId: 'shoulders',
    view: 'back',
    leftD:
      'M 134 154 C 125 146 118 141 111 140 C 106 150 101 165 95 186 C 106 183 121 171 134 154 Z',
    anchorLeft: { x: 113, y: 163 },
  },
  {
    muscleId: 'rotator_cuff_ext',
    groupId: 'shoulders',
    view: 'back',
    leftD:
      'M 137 158 C 127 168 118 177 112 183 C 118 192 129 197 140 197 C 140 184 139 170 137 158 Z',
    anchorLeft: { x: 127, y: 182 },
  },
  {
    muscleId: 'teres_major',
    groupId: 'back',
    view: 'back',
    leftD:
      'M 113 189 C 115 199 122 207 132 209 C 141 210 148 208 150 203 C 145 198 131 196 113 189 Z',
    anchorLeft: { x: 132, y: 202 },
  },
  {
    muscleId: 'latissimus_dorsi',
    groupId: 'back',
    view: 'back',
    leftD:
      'M 118 208 C 122 236 126 266 125 292 C 124 302 123 308 124 311 C 130 310 136 305 142 295 C 149 280 155 262 163 245 C 161 230 156 218 150 209 C 140 212 129 212 118 208 Z',
    anchorLeft: { x: 138, y: 260 },
  },
  {
    muscleId: 'erector_spinae',
    groupId: 'lower_back',
    view: 'back',
    leftD:
      'M 178 248 C 170 255 162 264 156 278 C 151 292 150 307 154 318 C 161 329 170 337 178 344 Z',
    anchorLeft: { x: 165, y: 296 },
  },
  {
    muscleId: 'triceps_lateral',
    groupId: 'triceps',
    view: 'back',
    leftD:
      'M 94 191 C 87 199 83 215 80 236 C 79 246 81 253 86 255 C 92 246 97 230 98 211 C 99 201 97 194 94 191 Z',
    anchorLeft: { x: 89, y: 224 },
  },
  {
    muscleId: 'triceps_long',
    groupId: 'triceps',
    view: 'back',
    leftD:
      'M 112 184 C 105 188 100 200 99 218 C 98 231 99 242 103 248 C 110 242 115 227 116 209 C 117 196 115 187 112 184 Z',
    anchorLeft: { x: 108, y: 217 },
  },
  {
    muscleId: 'triceps_medial',
    groupId: 'triceps',
    view: 'back',
    leftD:
      'M 103 250 C 97 247 89 249 85 256 C 84 264 87 273 93 275 C 99 274 104 266 105 256 Z',
    anchorLeft: { x: 94, y: 263 },
  },
  {
    muscleId: 'brachioradialis',
    groupId: 'forearms',
    view: 'back',
    leftD:
      'M 78 262 C 70 282 62 311 55 348 C 58 351 61 351 64 349 C 72 322 79 294 84 270 C 82 265 80 262 78 262 Z',
    anchorLeft: { x: 69, y: 306 },
  },
  {
    muscleId: 'forearm_extensors',
    groupId: 'forearms',
    view: 'back',
    leftD:
      'M 100 278 C 94 278 88 280 85 286 C 78 308 71 330 65 351 C 69 354 74 354 78 351 C 88 327 96 303 101 285 C 102 281 102 279 100 278 Z',
    anchorLeft: { x: 85, y: 317 },
  },
  {
    muscleId: 'gluteus_medius',
    groupId: 'glutes',
    view: 'back',
    leftD:
      'M 122 316 C 117 328 115 340 116 353 C 128 344 142 338 155 335 C 145 326 134 319 122 316 Z',
    anchorLeft: { x: 133, y: 335 },
  },
  {
    muscleId: 'gluteus_maximus',
    groupId: 'glutes',
    view: 'back',
    leftD:
      'M 178 348 C 167 341 159 337 156 336 C 141 339 127 345 117 355 C 115 373 118 391 127 402 C 139 409 158 410 174 401 C 178 394 178 372 178 348 Z',
    anchorLeft: { x: 147, y: 376 },
  },
  {
    muscleId: 'biceps_femoris',
    groupId: 'hamstrings',
    view: 'back',
    leftD:
      'M 119 407 C 113 438 116 476 125 514 C 128 521 133 522 137 516 C 142 491 144 453 145 412 C 135 412 126 410 119 407 Z',
    anchorLeft: { x: 131, y: 466 },
  },
  {
    muscleId: 'semitendinosus_membranosus',
    groupId: 'hamstrings',
    view: 'back',
    leftD:
      'M 146 412 C 145 451 144 488 143 513 C 148 523 156 522 161 515 C 166 490 168 456 165 411 C 159 412 153 413 146 412 Z',
    anchorLeft: { x: 155, y: 468 },
  },
  {
    muscleId: 'hip_adductors',
    groupId: 'adductors',
    view: 'back',
    leftD:
      'M 166 410 C 168 430 168 450 167 468 C 171 464 174 452 175 436 C 176 420 176 410 175 404 C 172 407 169 409 166 410 Z',
    anchorLeft: { x: 171, y: 436 },
  },
  {
    muscleId: 'gastrocnemius',
    groupId: 'calves',
    view: 'back',
    leftD:
      'M 143 534 C 138 525 129 528 124 544 C 119 566 121 592 130 606 C 136 607 141 602 144 595 C 148 604 154 612 160 610 C 166 594 167 568 162 544 C 158 530 149 526 143 534 Z',
    anchorLeft: { x: 144, y: 572 },
  },
  {
    muscleId: 'soleus',
    groupId: 'calves',
    view: 'back',
    leftD:
      'M 127 604 C 130 624 135 642 139 656 C 143 659 149 659 153 656 C 157 642 160 624 162 608 C 156 613 150 610 144 598 C 139 606 133 609 127 604 Z',
    anchorLeft: { x: 144, y: 634 },
  },
];

export const REALISTIC_ANATOMY_REGIONS: Record<BodyView, AnatomyPathRegion[]> = {
  front: expandSymmetric(REALISTIC_FRONT_HALF),
  back: expandSymmetric(REALISTIC_BACK_HALF),
};
