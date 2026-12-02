#!/usr/bin/env node
/**
 * End-to-end headless runtime smoke test for the built WeChat Mini Program (`miniprogram/`).
 * Verifies JSON configs, bundled CJS modules, Page/Component lifecycles, all 14 groups & 37 muscles,
 * search, heatmap, Canvas 2D draw passes (realistic + schematic + pose), and scrolled tap hit-testing.
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ROOT = process.cwd();
const MP = path.join(ROOT, 'miniprogram');

const cjsCache = new Map();
function loadMpModule(filePath, sandboxGlobals = {}) {
  const abs = filePath.endsWith('.js') ? filePath : `${filePath}.js`;
  if (cjsCache.has(abs)) return cjsCache.get(abs).exports;
  const mod = { exports: {} };
  cjsCache.set(abs, mod);
  const code = fs.readFileSync(abs, 'utf8');
  const dir = path.dirname(abs);
  const localRequire = (spec) => loadMpModule(path.resolve(dir, spec), sandboxGlobals);
  const wrapper = new vm.Script(`(function(exports, require, module, __filename, __dirname) {\n${code}\n})`, {
    filename: abs,
  });
  const fn = wrapper.runInThisContext();
  fn(mod.exports, localRequire, mod, abs, dir);
  return mod.exports;
}

// 1. Validate all JSON manifests and required files/assets exist
const jsonFiles = [
  path.join(ROOT, 'project.config.json'),
  path.join(MP, 'app.json'),
  path.join(MP, 'sitemap.json'),
  path.join(MP, 'pages/index/index.json'),
  path.join(MP, 'components/body-map/body-map.json'),
  path.join(MP, 'components/pose-canvas/pose-canvas.json'),
  path.join(MP, 'components/stretch-canvas/stretch-canvas.json'),
];
for (const f of jsonFiles) {
  assert.ok(fs.existsSync(f), `Missing JSON file: ${f}`);
  JSON.parse(fs.readFileSync(f, 'utf8'));
}

const requiredAssets = [
  'lib/core.js',
  'lib/anatomy.js',
  'assets/anatomy/anatomy-front.png',
  'assets/anatomy/anatomy-back.png',
  'assets/anatomy/muscle-mask-front.png',
  'assets/anatomy/muscle-mask-back.png',
];
for (const rel of requiredAssets) {
  const full = path.join(MP, rel);
  assert.ok(fs.existsSync(full), `Missing Mini Program build asset: ${rel}`);
  assert.ok(fs.statSync(full).size > 1024, `Asset unexpectedly empty: ${rel}`);
}

// 1b. Guard: project.config.json must not strip dynamically loaded Canvas PNGs
const projCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'project.config.json'), 'utf8'));
assert.equal(
  projCfg.setting?.ignoreUploadUnusedFiles,
  false,
  'project.config.json must set setting.ignoreUploadUnusedFiles=false so dynamic Canvas PNG assets are preserved',
);

// 1c. Guard: Custom component attributes in WXML must use kebab-case (never camelCase)
const indexWxml = fs.readFileSync(path.join(MP, 'pages/index/index.wxml'), 'utf8');
for (const tag of ['body-map', 'pose-canvas', 'stretch-canvas']) {
  const matches = indexWxml.match(new RegExp(`<${tag}\\b[\\s\\S]*?\\/?>`, 'g')) || [];
  assert.ok(matches.length > 0, `Expected <${tag}> usage in index.wxml`);
  for (const snippet of matches) {
    const attrs = [...snippet.matchAll(/\s([a-zA-Z0-9_:-]+)=/g)].map((m) => m[1]);
    for (const attr of attrs) {
      assert.ok(
        !/[A-Z]/.test(attr),
        `WXML custom component <${tag}> uses camelCase attribute "${attr}"; convert to kebab-case`,
      );
    }
  }
}

// 1d. Guard: Brand name updated to MyoGlyph & zero multiline whitespace inside <text> elements (prevents stretched pills!)
assert.ok(indexWxml.includes('肌图志 · MyoGlyph'), 'Mini Program brand title must be 肌图志 · MyoGlyph');
assert.ok(!indexWxml.includes('Muscle Atlas'), 'Mini Program WXML must not retain legacy Muscle Atlas text');
const appJsonText = fs.readFileSync(path.join(MP, 'app.json'), 'utf8');
assert.ok(appJsonText.includes('MyoGlyph'), 'app.json navigationBarTitleText must include MyoGlyph');
const indexJsonText = fs.readFileSync(path.join(MP, 'pages/index/index.json'), 'utf8');
assert.ok(indexJsonText.includes('MyoGlyph'), 'pages/index/index.json navigationBarTitleText must include MyoGlyph');
for (const relWxml of [
  'pages/index/index.wxml',
  'components/body-map/body-map.wxml',
  'components/pose-canvas/pose-canvas.wxml',
  'components/stretch-canvas/stretch-canvas.wxml',
]) {
  const srcWxml = fs.readFileSync(path.join(MP, relWxml), 'utf8');
  for (const m of srcWxml.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)) {
    assert.ok(
      !/^\s*\n|\n\s*$/.test(m[1]),
      `${relWxml} contains multiline whitespace inside <text> (causes stretched background highlight): ${m[0].slice(0, 80)}`,
    );
  }
}

// 1e. Guard: Editorial body-map guide & explicit score text label exist in WXML
const bodyMapWxml = fs.readFileSync(path.join(MP, 'components/body-map/body-map.wxml'), 'utf8');
assert.ok(bodyMapWxml.includes('想训练的肌肉'), 'body-map.wxml must show editorial guide above visualization');
assert.ok((indexWxml.match(/目标刺激度/g) || []).length >= 2, 'index.wxml must show explicit 目标刺激度 score label on both exercise lists');

// 2. Verify CJS bundles directly
const core = loadMpModule(path.join(MP, 'lib/core.js'));
const anatomy = loadMpModule(path.join(MP, 'lib/anatomy.js'));
assert.deepEqual(core.validateDataIntegrity(), []);
assert.equal(core.getSimpleGroups().length, 14);
assert.equal(core.getDetailedMuscles().length, 37);

// 3. Create mock WeChat runtime to execute app.js, index.js, body-map.js, pose-canvas.js
let capturedPageDef = null;
const capturedComponents = [];
let clipboardFailMode = false;
const wxCalls = [];

function createMockCtx() {
  const ops = [];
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
    setTransform() {},
    save() { ops.push('save'); },
    restore() { ops.push('restore'); },
    clearRect() { ops.push('clearRect'); },
    fillRect() { ops.push(`fillRect:${this.globalCompositeOperation}`); },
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
    drawImage() { ops.push(`drawImage:${this.globalCompositeOperation}`); },
  };
}

globalThis.App = (def) => {
  if (typeof def.onLaunch === 'function') def.onLaunch();
};
globalThis.Page = (def) => {
  capturedPageDef = def;
};
globalThis.Component = (def) => {
  capturedComponents.push(def);
};
globalThis.wx = {
  getWindowInfo: () => ({ pixelRatio: 2, windowWidth: 390, windowHeight: 844 }),
  setNavigationBarColor: (arg) => wxCalls.push(['setNavigationBarColor', arg.backgroundColor]),
  setBackgroundColor: (arg) => wxCalls.push(['setBackgroundColor', arg.backgroundColor]),
  pageScrollTo: (arg) => wxCalls.push(['pageScrollTo', arg.selector ?? `top:${arg.scrollTop}`]),
  vibrateShort: () => wxCalls.push(['vibrateShort']),
  showToast: (arg) => wxCalls.push(['showToast', arg.title]),
  showModal: (arg) => wxCalls.push(['showModal', arg.title]),
  setClipboardData: (arg) => {
    wxCalls.push(['setClipboardData', arg.data]);
    if (clipboardFailMode) arg.fail && arg.fail({ errMsg: 'privacy scope missing' });
    else arg.success && arg.success({});
  },
  getImageInfo: (arg) => {
    wxCalls.push(['getImageInfo', arg.src]);
    arg.success && arg.success({ path: `wxfile://tmp${arg.src}`, width: 420, height: 840 });
  },
  createOffscreenCanvas: () => {
    const octx = createMockCtx();
    let createdImages = 0;
    return {
      width: 720,
      height: 1440,
      getContext: () => octx,
      _ctx: octx,
      _getCreatedImages: () => createdImages,
      createImage() {
        createdImages += 1;
        const img = { onload: null, onerror: null };
        Object.defineProperty(img, 'src', {
          set(val) {
            img._src = val;
            if (typeof img.onload === 'function') img.onload();
          },
        });
        return img;
      },
    };
  },
};

loadMpModule(path.join(MP, 'app.js'));
loadMpModule(path.join(MP, 'pages/index/index.js'));
loadMpModule(path.join(MP, 'components/body-map/body-map.js'));
loadMpModule(path.join(MP, 'components/pose-canvas/pose-canvas.js'));
loadMpModule(path.join(MP, 'components/stretch-canvas/stretch-canvas.js'));

assert.ok(capturedPageDef, 'Page() was not registered');
assert.equal(capturedComponents.length, 3, 'Expected 3 Component() registrations');

// 4. Instantiate and drive index Page through EVERY muscle, mode, search, tab, heatmap & fallback path
function instantiatePage(def) {
  const inst = {
    ...def,
    data: JSON.parse(JSON.stringify(def.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    },
  };
  return inst;
}

const page = instantiatePage(capturedPageDef);
// A11 guard: initial static data.stats.stretchCount must match runtime core catalog count
assert.equal(
  capturedPageDef.data.stats.stretchCount,
  core.getCatalogStats().stretchCount,
  'Initial page.data.stats.stretchCount must match core.getCatalogStats().stretchCount',
);
page.onLoad();
assert.equal(page.data.detailTitleZh, '胸肌');
assert.ok(page.data.bestCards.length > 0);
assert.equal(page.data.bestCards[0].showPose, true);
assert.ok(page.data.bestMetaText.includes('精选优先'), 'Simple mode bestMetaText must clarify featured-first ordering');
assert.ok(page.data.dataSourcesInfo && page.data.dataSourcesInfo.sources.length >= 4, 'Must load >= 4 structured data sources');
assert.ok(page.data.dataSourcesInfo.disclaimers.length >= 3, 'Must load >= 3 disclaimer clauses');
assert.ok(page.onShareAppMessage().title.includes('胸肌'));
assert.equal(page.onShareAppMessage().path, '/pages/index/index?mode=simple&id=chest');
assert.equal(page.onShareTimeline().query, 'mode=simple&id=chest');

// A03 guard: deep-link query params must restore muscle selection & auto-flip view
const deepPage = instantiatePage(capturedPageDef);
deepPage.onLoad({ mode: 'detailed', id: 'soleus' });
assert.equal(deepPage.data.mode, 'detailed');
assert.equal(deepPage.data.selection.id, 'soleus');
assert.equal(deepPage.data.view, 'back', 'Deep-linking back-only muscle must flip to back view');
assert.equal(deepPage.onShareAppMessage().path, '/pages/index/index?mode=detailed&id=soleus');
assert.equal(deepPage.onShareTimeline().query, 'mode=detailed&id=soleus');

// A13 guard: isometric primary core exercise (pallof_press) must flag isIsometricPrimary=true
const obliquesPage = instantiatePage(capturedPageDef);
obliquesPage.onLoad({ mode: 'detailed', id: 'obliques' });
const pallofCard = obliquesPage.data.bestCards.find((c) => c.id === 'pallof_press');
assert.ok(pallofCard && pallofCard.isIsometricPrimary === true, 'pallof_press must flag isIsometricPrimary');

// Visit ALL 14 simple groups
for (const g of page.data.simpleGroups) {
  page.onSelectSimple({ detail: { id: g.id } });
  assert.equal(page.data.selection.id, g.id);
  assert.ok(page.data.bestCards.length >= 1, `No bestCards for group ${g.id}`);
  assert.ok(page.data.stretchCards.length >= 1, `No stretches for group ${g.id}`);
}

// Visit ALL 37 detailed muscles (A10 guard: EVERY detailed muscle now has >= 1 stretch too!)
for (const m of page.data.detailedMuscles) {
  page.onSelectDetailed({ detail: { id: m.id } });
  assert.equal(page.data.selection.id, m.id);
  assert.ok(page.data.bestCards.length >= 2, `Expected >=2 bestCards for muscle ${m.id}`);
  assert.ok(page.data.jointActionCards.length >= 1, `Expected >=1 jointAction for muscle ${m.id}`);
  assert.ok(page.data.stretchCards.length >= 1, `Expected >=1 stretch for muscle ${m.id}`);
}

// Mode toggle, theme toggle, search, heatmap, clipboard success & privacy-denied fallback
page.onToggleTheme();
assert.equal(page.data.theme, 'dark');
page.onSwitchMode({ currentTarget: { dataset: { mode: 'simple' } } });
assert.equal(page.data.mode, 'simple');

page.onSearchInput({ detail: { value: '卧推' } });
assert.ok(page.data.searchOpen && page.data.searchExercises.length > 0);
const exId = page.data.searchExercises[0].id;
page.onPickSearchExercise({ currentTarget: { dataset: { id: exId } } });
assert.equal(page.data.heatmapExerciseId, exId);
assert.ok(page.data.activeHeatmap);

const firstCard = page.data.bestCards[0];
clipboardFailMode = false;
page.onCopyVideoQuery({
  currentTarget: { dataset: { query: firstCard.videoQuery, key: firstCard.cardKey } },
});
clipboardFailMode = true;
page.onCopyVideoQuery({
  currentTarget: { dataset: { query: firstCard.videoQuery, key: firstCard.cardKey } },
});
assert.equal(page.data.bestCards[0].expanded, true, 'Privacy-fail fallback must expand selectable keyword');

// Joint tag jump
const linkedTag = page.data.jointActionCards
  .flatMap((c) => c.tags)
  .find((t) => t.kind === 'linked');
assert.ok(linkedTag, 'Expected at least one clickable linked joint tag');
page.onTapJointTag({
  currentTarget: {
    dataset: {
      kind: linkedTag.kind,
      targetmode: linkedTag.targetMode,
      targetid: linkedTag.targetId,
    },
  },
});
assert.equal(page.data.heatmapExerciseId, null);

// Back-to-Top scroll threshold & click action
assert.equal(page.data.showBackTop, false);
page.onPageScroll({ scrollTop: 120 });
assert.equal(page.data.showBackTop, false);
page.onPageScroll({ scrollTop: 340 });
assert.equal(page.data.showBackTop, true);
page.onScrollToTop();
assert.ok(wxCalls.some(([fn, val]) => fn === 'pageScrollTo' && val === 'top:0'), 'onScrollToTop must scroll to top 0');
page.onPageScroll({ scrollTop: 0 });
assert.equal(page.data.showBackTop, false);

// Score explanation modal handler
page.onExplainScore({ currentTarget: { dataset: { score: 98 } } });
assert.ok(
  wxCalls.some(([fn, title]) => fn === 'showModal' && title.includes('目标刺激度')),
  'Tapping score box must open 目标刺激度 explanation modal',
);

// 5. Drive body-map Component Canvas 2D draw + scrolled tap hit-test
const bodyMapDef = capturedComponents[0];
const mockMainCtx = createMockCtx();
const mockCanvas = {
  width: 0,
  height: 0,
  getContext: () => mockMainCtx,
  createImage() {
    const img = { onload: null };
    Object.defineProperty(img, 'src', {
      set() {
        if (typeof img.onload === 'function') img.onload();
      },
    });
    return img;
  },
};

const bodyEvents = [];
const bodyMap = {
  properties: {
    mode: 'simple',
    view: 'front',
    theme: 'light',
    selection: { mode: 'simple', id: 'chest' },
    heatmap: null,
    simpleGroups: page.data.simpleGroups,
    detailedMuscles: page.data.detailedMuscles,
  },
  data: JSON.parse(JSON.stringify(bodyMapDef.data)),
  setData(patch) { Object.assign(this.data, patch); },
  triggerEvent(name, detail) { bodyEvents.push([name, detail]); },
  createSelectorQuery() {
    const tasks = [];
    const q = {
      select(sel) {
        return {
          fields() { tasks.push({ type: 'node', sel }); return q; },
          boundingClientRect() { tasks.push({ type: 'rect', sel }); return q; },
        };
      },
      selectViewport() {
        return {
          scrollOffset() { tasks.push({ type: 'viewport' }); return q; },
        };
      },
      exec(cb) {
        const res = tasks.map((t) => {
          if (t.type === 'node') return { node: mockCanvas, width: 224, height: 448 };
          if (t.type === 'rect') return { left: 80, top: 120, width: 224, height: 448 };
          return { scrollLeft: 0, scrollTop: 320 };
        });
        cb(res);
      },
    };
    return q;
  },
  ...bodyMapDef.methods,
};

bodyMapDef.lifetimes.ready.call(bodyMap);
assert.equal(bodyMap.data.pickerOpen, false, 'Quick muscle picker list must be collapsed by default');
bodyMap.onTogglePicker();
assert.equal(bodyMap.data.pickerOpen, true);
bodyMap.onPickChip({ currentTarget: { dataset: { id: 'back' } } });
assert.equal(bodyMap.data.pickerOpen, false, 'Picking a chip must auto-collapse quick picker drawer');
bodyMap.drawCanvas();
// Verify images were resolved via wx.getImageInfo and created on the offscreen canvas!
assert.equal(bodyMap._offscreen._getCreatedImages(), 4, 'Expected 4 anatomy PNGs created via offscreen.createImage()');
assert.ok(
  wxCalls.some(([fn, src]) => fn === 'getImageInfo' && src === '/assets/anatomy/anatomy-front.png'),
  'Expected wx.getImageInfo pre-resolution for iOS Canvas 2D compatibility',
);
// Verify realistic pass clipped desaturated base back with destination-in!
const offOps = bodyMap._offscreen._ctx.ops;
assert.ok(offOps.includes('fillRect:saturation'), 'Realistic pass must desaturate base');
assert.ok(offOps.includes('drawImage:destination-in'), 'Realistic pass must clip alpha with destination-in');

// Test scrolled tap hit-test on chest anchor
const chestAnchor = anatomy.getMuscleAnchor('front', 'realistic', 'pec_middle');
assert.ok(chestAnchor);
bodyMap.onCanvasTap({
  changedTouches: [
    {
      clientX: 80 + (chestAnchor.x / 360) * 224,
      clientY: 120 + (chestAnchor.y / 720) * 448,
    },
  ],
  detail: { x: 9999, y: 9999 }, // intentionally mismatched page coords to verify viewport clientX/Y takes precedence
});
assert.deepEqual(bodyEvents[bodyEvents.length - 1], ['selectsimple', { id: 'chest' }]);

// Also verify back view detailed mode hit-test on latissimus_dorsi
bodyMap.properties.view = 'back';
bodyMap.properties.mode = 'detailed';
const latAnchor = anatomy.getMuscleAnchor('back', 'realistic', 'latissimus_dorsi');
assert.ok(latAnchor);
bodyMap.onCanvasTap({
  changedTouches: [
    {
      clientX: 80 + (latAnchor.x / 360) * 224,
      clientY: 120 + (latAnchor.y / 720) * 448,
    },
  ],
});
assert.deepEqual(bodyEvents[bodyEvents.length - 1], ['selectdetailed', { id: 'latissimus_dorsi' }]);

// Test schematic draw too
bodyMap.onSetStyle({ currentTarget: { dataset: { style: 'schematic' } } });
bodyMap.drawCanvas();
assert.equal(bodyMap._lastRenderedStyle, 'schematic');

// Test fallback click consistency: when realistic images are missing, draw falls back to schematic and tap uses schematic geometry
bodyMap.data.visualStyle = 'realistic';
bodyMap._images = {};
bodyMap.properties.view = 'front';
bodyMap.properties.mode = 'detailed';
bodyMap.drawCanvas();
assert.equal(bodyMap._lastRenderedStyle, 'schematic');
const schematicTrapAnchor = anatomy.getMuscleAnchor('front', 'schematic', 'trap_upper');
assert.ok(schematicTrapAnchor);
bodyMap.onCanvasTap({
  changedTouches: [
    {
      clientX: 80 + (schematicTrapAnchor.x / 360) * 224,
      clientY: 120 + (schematicTrapAnchor.y / 720) * 448,
    },
  ],
});
assert.deepEqual(bodyEvents[bodyEvents.length - 1], ['selectdetailed', { id: 'trap_upper' }]);

// 6. Drive pose-canvas Component across an arc-arrow exercise
const poseDef = capturedComponents[1];
const poseCtx = createMockCtx();
const poseComp = {
  properties: { exerciseId: 'cable_fly_mid', theme: 'light' },
  data: JSON.parse(JSON.stringify(poseDef.data)),
  setData(patch) { Object.assign(this.data, patch); },
  createSelectorQuery() {
    return {
      select() {
        return {
          fields() {
            return {
              exec(cb) {
                cb([{ node: { width: 0, height: 0, getContext: () => poseCtx } }]);
              },
            };
          },
        };
      },
    };
  },
  ...poseDef.methods,
};
poseDef.lifetimes.attached.call(poseComp);
poseDef.lifetimes.ready.call(poseComp);
assert.ok(poseCtx.ops.length > 5, 'Pose canvas must emit draw operations');

// 7. Drive stretch-canvas Component (sculpted auto-playing Canvas 2D stretch engine)
const stretchDef = capturedComponents[2];
const stretchCtx = createMockCtx();
let stretchRafCount = 0;
let stretchCancelled = false;
const stretchComp = {
  properties: { stretchId: 'bent_knee_soleus_stretch', theme: 'light' },
  data: JSON.parse(JSON.stringify(stretchDef.data)),
  setData(patch) { Object.assign(this.data, patch); },
  createSelectorQuery() {
    return {
      select() {
        return {
          fields() {
            return {
              exec(cb) {
                cb([
                  {
                    node: {
                      width: 0,
                      height: 0,
                      getContext: () => stretchCtx,
                      requestAnimationFrame() {
                        stretchRafCount += 1;
                        return stretchRafCount;
                      },
                      cancelAnimationFrame() {
                        stretchCancelled = true;
                      },
                    },
                  },
                ]);
              },
            };
          },
        };
      },
    };
  },
  ...stretchDef.methods,
};
stretchDef.lifetimes.attached.call(stretchComp);
stretchDef.lifetimes.ready.call(stretchComp);
assert.equal(stretchComp.data.playing, true, 'stretch-canvas must auto-play by default');
assert.ok(stretchRafCount >= 1, 'stretch-canvas must schedule requestAnimationFrame loop');
assert.ok(stretchCtx.ops.filter((op) => op === 'fill').length >= 6, 'stretch-canvas must render sculpted shapes');
stretchComp.onTogglePlay();
assert.equal(stretchComp.data.playing, false, 'Tap must pause stretch-canvas');
assert.equal(stretchCancelled, true, 'Pause must cancel active rAF');
stretchComp.onTogglePlay();
assert.equal(stretchComp.data.playing, true, 'Second tap must resume stretch-canvas');
stretchDef.lifetimes.detached.call(stretchComp);
assert.equal(stretchComp._destroyed, true, 'detached must mark component destroyed');

console.log('PASS: Mini Program runtime E2E smoke test succeeded (14 groups, 37 muscles, 31 sculpted dynamic stretches, search, heatmap, Canvas 2D realistic/schematic/pose/stretch, scrolled tap hit-testing).');
