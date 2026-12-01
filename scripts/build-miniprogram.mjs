#!/usr/bin/env node
/**
 * Builds the WeChat Mini Program (`miniprogram/`) from the single-source-of-truth
 * pure-TypeScript core (`src/core/`) and anatomy/Canvas2D engine (`src/anatomy/`).
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as esbuild from 'esbuild';

const ROOT = process.cwd();
const MP_DIR = path.join(ROOT, 'miniprogram');
const LIB_DIR = path.join(MP_DIR, 'lib');
const ASSETS_DIR = path.join(MP_DIR, 'assets', 'anatomy');

fs.mkdirSync(LIB_DIR, { recursive: true });
fs.mkdirSync(ASSETS_DIR, { recursive: true });

// 1. Bundle pure-TS core & anatomy engines as CommonJS modules for WeChat Mini Program
await Promise.all([
  esbuild.build({
    entryPoints: [path.join(ROOT, 'src/core/engine.ts')],
    outfile: path.join(LIB_DIR, 'core.js'),
    bundle: true,
    format: 'cjs',
    platform: 'neutral',
    target: ['es2019'],
    minify: true,
    legalComments: 'none',
    mainFields: ['module', 'main'],
  }),
  esbuild.build({
    entryPoints: [path.join(ROOT, 'src/anatomy/mpBundle.ts')],
    outfile: path.join(LIB_DIR, 'anatomy.js'),
    bundle: true,
    format: 'cjs',
    platform: 'neutral',
    target: ['es2019'],
    minify: true,
    legalComments: 'none',
    mainFields: ['module', 'main'],
  }),
]);

// 2. Sync anatomy PNG assets (resize base 560x1120 -> crisp 2x Retina 420x840 PNG on macOS to save ~45% package size)
const baseImages = ['anatomy-front.png', 'anatomy-back.png'];
for (const file of baseImages) {
  const src = path.join(ROOT, 'src/assets/anatomy', file);
  const dst = path.join(ASSETS_DIR, file);
  let resized = false;
  if (process.platform === 'darwin') {
    try {
      execFileSync('sips', ['-Z', '840', src, '--out', dst], { stdio: 'ignore' });
      resized = true;
    } catch {
      resized = false;
    }
  }
  if (!resized) {
    fs.copyFileSync(src, dst);
  }
}

for (const mask of ['muscle-mask-front.png', 'muscle-mask-back.png']) {
  fs.copyFileSync(
    path.join(ROOT, 'src/assets/anatomy', mask),
    path.join(ASSETS_DIR, mask),
  );
}

// 3. Report & guard WeChat Mini Program 2 MB main package size budget
function totalBytes(dir) {
  let sum = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) sum += totalBytes(full);
    else sum += fs.statSync(full).size;
  }
  return sum;
}

const total = totalBytes(MP_DIR);
const kb = (total / 1024).toFixed(1);
const mb = (total / (1024 * 1024)).toFixed(2);
const coreKb = (fs.statSync(path.join(LIB_DIR, 'core.js')).size / 1024).toFixed(1);
const anatKb = (fs.statSync(path.join(LIB_DIR, 'anatomy.js')).size / 1024).toFixed(1);

console.log(`Built WeChat Mini Program bundles:`);
console.log(`  miniprogram/lib/core.js:    ${coreKb} KB`);
console.log(`  miniprogram/lib/anatomy.js: ${anatKb} KB`);
console.log(`  Total miniprogram/ package: ${kb} KB (${mb} MB / 2.00 MB limit)`);

if (total > 1.85 * 1024 * 1024) {
  console.error(`ERROR: Mini Program package (${mb} MB) exceeds safe 1.85 MB budget!`);
  process.exit(1);
}
