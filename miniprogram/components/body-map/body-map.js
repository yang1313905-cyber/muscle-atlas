const anatomy = require('../../lib/anatomy');

const ZOOM_STEPS = [1, 1.35, 1.7];
const BASE_W = 224;
const BASE_H = 448;

const ROLE_SHORT = {
  primary: '主攻',
  secondary: '协同',
  stabilizer: '稳定',
};

Component({
  properties: {
    mode: { type: String, value: 'simple' },
    view: { type: String, value: 'front' },
    theme: { type: String, value: 'light' },
    selection: { type: Object, value: { mode: 'simple', id: 'chest' } },
    heatmap: { type: Object, value: null },
    simpleGroups: { type: Array, value: [] },
    detailedMuscles: { type: Array, value: [] },
  },

  data: {
    visualStyle: 'realistic',
    zoomIdx: 0,
    zoomLabel: '1x',
    canvasW: BASE_W,
    canvasH: BASE_H,
    stageMinH: BASE_H + 16,
    pickerOpen: false,
    pickerItems: [],
    selectedLabel: '胸肌',
    hmPrimary: '',
    hmSecondary: '',
    hmStabilizer: '',
  },

  observers: {
    'mode, view, theme, selection, heatmap, simpleGroups, detailedMuscles, visualStyle, zoomIdx': function () {
      this.syncDerivedState();
      this.scheduleDraw();
    },
  },

  lifetimes: {
    ready() {
      this.initCanvas();
    },
    detached() {
      this._destroyed = true;
    },
  },

  methods: {
    initCanvas() {
      const sys = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      this._dpr = Math.min(sys.pixelRatio || 2, 3);
      this._images = {};

      const query = this.createSelectorQuery();
      query
        .select('#bodyCanvas')
        .fields({ node: true, size: true })
        .exec((res) => {
          if (this._destroyed || !res || !res[0] || !res[0].node) return;
          this._canvas = res[0].node;
          this._ctx = this._canvas.getContext('2d');
          if (wx.createOffscreenCanvas) {
            this._offscreen = wx.createOffscreenCanvas({
              type: '2d',
              width: Math.round(360 * this._dpr),
              height: Math.round(720 * this._dpr),
            });
            this._offCtx = this._offscreen.getContext('2d');
            this._offCtx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
          }
          this.preloadImages();
          this.syncDerivedState();
          this.drawCanvas();
        });
    },

    preloadImages() {
      const imgHost =
        this._offscreen && typeof this._offscreen.createImage === 'function'
          ? this._offscreen
          : this._canvas;
      if (!imgHost || typeof imgHost.createImage !== 'function') return;

      const entries = [
        ['front', '/assets/anatomy/anatomy-front.png'],
        ['back', '/assets/anatomy/anatomy-back.png'],
        ['mask_front', '/assets/anatomy/muscle-mask-front.png'],
        ['mask_back', '/assets/anatomy/muscle-mask-back.png'],
      ];

      const mountImage = (key, resolvedSrc, fallbackSrc) => {
        if (this._destroyed) return;
        const img = imgHost.createImage();
        img.onload = () => {
          if (this._destroyed) return;
          this._images[key] = img;
          this.scheduleDraw();
        };
        img.onerror = () => {
          if (this._destroyed) return;
          if (fallbackSrc && fallbackSrc !== resolvedSrc) {
            mountImage(key, fallbackSrc, null);
          }
        };
        img.src = resolvedSrc;
      };

      entries.forEach(([key, src]) => {
        if (typeof wx.getImageInfo === 'function') {
          wx.getImageInfo({
            src,
            success: (info) => mountImage(key, (info && info.path) || src, src),
            fail: () => mountImage(key, src, null),
          });
        } else {
          mountImage(key, src, null);
        }
      });
    },

    syncDerivedState() {
      const { mode, selection, heatmap, simpleGroups, detailedMuscles } = this.properties;
      const zoom = ZOOM_STEPS[this.data.zoomIdx] || 1;
      const canvasW = Math.round(BASE_W * zoom);
      const canvasH = Math.round(BASE_H * zoom);

      const muscleNameById = {};
      (detailedMuscles || []).forEach((m) => {
        muscleNameById[m.id] = m.shortLabelZh || m.nameZh;
      });

      let selectedLabel = '';
      if (selection && selection.mode === 'simple') {
        const g = (simpleGroups || []).find((item) => item.id === selection.id);
        selectedLabel = g ? g.nameZh : selection.id;
      } else if (selection) {
        const m = (detailedMuscles || []).find((item) => item.id === selection.id);
        selectedLabel = m ? m.nameZh : selection.id;
      }

      let hmPrimary = '';
      let hmSecondary = '';
      let hmStabilizer = '';
      if (heatmap && heatmap.exercise) {
        const p = [];
        const s = [];
        const st = [];
        heatmap.exercise.muscles.forEach((link) => {
          const lbl = muscleNameById[link.muscleId] || link.muscleId;
          if (link.role === 'primary') p.push(lbl);
          else if (link.role === 'secondary') s.push(lbl);
          else st.push(lbl);
        });
        hmPrimary = p.join('、');
        hmSecondary = s.join('、');
        hmStabilizer = st.join('、');
      }

      const pickerItems =
        mode === 'simple'
          ? (simpleGroups || []).map((g) => {
              const role = heatmap && heatmap.groupRoles ? heatmap.groupRoles[g.id] : null;
              const isSelected = !heatmap && selection && selection.mode === 'simple' && selection.id === g.id;
              return {
                id: g.id,
                label: g.nameZh,
                roleLabel: role ? ROLE_SHORT[role] : '',
                chipClass: role ? `hm-${role}` : isSelected ? 'active' : '',
              };
            })
          : (detailedMuscles || []).map((m) => {
              const role = heatmap && heatmap.muscleRoles ? heatmap.muscleRoles[m.id] : null;
              const isSelected = !heatmap && selection && selection.mode === 'detailed' && selection.id === m.id;
              return {
                id: m.id,
                label: m.shortLabelZh,
                roleLabel: role ? ROLE_SHORT[role] : '',
                chipClass: role ? `hm-${role}` : isSelected ? 'active' : '',
              };
            });

      this.setData({
        canvasW,
        canvasH,
        stageMinH: Math.max(468, canvasH + 16),
        zoomLabel: `${zoom}x`,
        selectedLabel,
        hmPrimary,
        hmSecondary,
        hmStabilizer,
        pickerItems,
      });
    },

    scheduleDraw() {
      if (this._drawScheduled) return;
      this._drawScheduled = true;
      setTimeout(() => {
        this._drawScheduled = false;
        if (!this._destroyed) this.drawCanvas();
      }, 16);
    },

    drawCanvas() {
      if (!this._canvas || !this._ctx) return;
      const dpr = this._dpr || 2;
      const { canvasW, canvasH, visualStyle } = this.data;
      const { view, mode, theme, selection, heatmap } = this.properties;

      const targetW = Math.round(canvasW * dpr);
      const targetH = Math.round(canvasH * dpr);
      if (this._canvas.width !== targetW || this._canvas.height !== targetH) {
        this._canvas.width = targetW;
        this._canvas.height = targetH;
      }

      const ctx = this._ctx;
      ctx.setTransform(dpr * (canvasW / 360), 0, 0, dpr * (canvasH / 720), 0, 0);

      const baseImg = this._images && this._images[view];
      const maskImg = this._images && this._images[`mask_${view}`];

      if (visualStyle === 'realistic' && baseImg && maskImg && this._offscreen && this._offCtx) {
        try {
          anatomy.drawRealisticBodyMap(ctx, {
            view,
            mode,
            theme,
            selection,
            heatmap,
            baseImage: baseImg,
            maskImage: maskImg,
            offscreenCanvas: this._offscreen,
            offscreenCtx: this._offCtx,
          });
          this._lastRenderedStyle = 'realistic';
          return;
        } catch {
          // Graceful fallback to schematic rendering if offscreen drawImage fails on legacy clients
        }
      }
      this._lastRenderedStyle = 'schematic';
      anatomy.drawSchematicBodyMap(ctx, {
        view,
        mode,
        theme,
        selection,
        heatmap,
      });
    },

    onCanvasTap(e) {
      const touch =
        (e.changedTouches && e.changedTouches[0]) ||
        (e.touches && e.touches[0]) ||
        null;
      const hasClient =
        touch && typeof touch.clientX === 'number' && typeof touch.clientY === 'number';
      const detailX = e.detail && typeof e.detail.x === 'number' ? e.detail.x : null;
      const detailY = e.detail && typeof e.detail.y === 'number' ? e.detail.y : null;
      if (!hasClient && (detailX === null || detailY === null)) return;

      const query = this.createSelectorQuery();
      query.select('#bodyCanvas').boundingClientRect();
      query.selectViewport().scrollOffset();
      query.exec((res) => {
        const rect = res && res[0];
        const viewport = res && res[1];
        if (!rect || rect.width <= 0 || rect.height <= 0) return;

        const relX = hasClient
          ? touch.clientX - rect.left
          : detailX - (rect.left + ((viewport && viewport.scrollLeft) || 0));
        const relY = hasClient
          ? touch.clientY - rect.top
          : detailY - (rect.top + ((viewport && viewport.scrollTop) || 0));

        const vx = (relX / rect.width) * 360;
        const vy = (relY / rect.height) * 720;
        const activeStyle = this._lastRenderedStyle || this.data.visualStyle;
        const hit = anatomy.hitTestAnatomyPoint(this.properties.view, activeStyle, vx, vy);
        if (!hit) return;

        try {
          wx.vibrateShort({ type: 'light' });
        } catch {}

        if (this.properties.heatmap) {
          this.triggerEvent('clearheatmap');
        }
        if (this.properties.mode === 'simple') {
          this.triggerEvent('selectsimple', { id: hit.groupId });
        } else {
          this.triggerEvent('selectdetailed', { id: hit.muscleId });
        }
      });
    },

    onSetView(e) {
      const next = e.currentTarget.dataset.view;
      if (next && next !== this.properties.view) {
        this.triggerEvent('viewchange', { view: next });
      }
    },

    onFlipView() {
      const next = this.properties.view === 'front' ? 'back' : 'front';
      this.triggerEvent('viewchange', { view: next });
    },

    onSetStyle(e) {
      const next = e.currentTarget.dataset.style;
      if (next && next !== this.data.visualStyle) {
        this.setData({ visualStyle: next });
      }
    },

    onZoomIn() {
      if (this.data.zoomIdx < ZOOM_STEPS.length - 1) {
        this.setData({ zoomIdx: this.data.zoomIdx + 1 });
      }
    },

    onZoomOut() {
      if (this.data.zoomIdx > 0) {
        this.setData({ zoomIdx: this.data.zoomIdx - 1 });
      }
    },

    onClearHeatmap() {
      this.triggerEvent('clearheatmap');
    },

    onJumpDetail() {
      this.triggerEvent('jumpdetail');
    },

    onTogglePicker() {
      this.setData({ pickerOpen: !this.data.pickerOpen });
    },

    onPickChip(e) {
      const id = e.currentTarget.dataset.id;
      if (!id) return;
      if (this.data.pickerOpen) {
        this.setData({ pickerOpen: false });
      }
      if (this.properties.heatmap) {
        this.triggerEvent('clearheatmap');
      }
      if (this.properties.mode === 'simple') {
        this.triggerEvent('selectsimple', { id });
      } else {
        this.triggerEvent('selectdetailed', { id });
      }
    },
  },
});
