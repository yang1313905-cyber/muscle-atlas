const anatomy = require('../../lib/anatomy');

Component({
  properties: {
    exerciseId: { type: String, value: '' },
    theme: { type: String, value: 'light' },
  },

  data: {
    playing: false,
    viewTag: '侧视示意',
    phaseLabel: '',
  },

  observers: {
    'exerciseId, theme': function () {
      this.stopLoop();
      this.syncConfig();
      this.drawAt(this._idleT);
    },
  },

  lifetimes: {
    attached() {
      this._idleT = 0.65;
      this.syncConfig();
    },
    ready() {
      const sys = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      this._dpr = Math.min(sys.pixelRatio || 2, 3);
      this.createSelectorQuery()
        .select('#poseCanvas')
        .fields({ node: true })
        .exec((res) => {
          if (this._destroyed || !res || !res[0] || !res[0].node) return;
          this._canvas = res[0].node;
          this._canvas.width = Math.round(176 * this._dpr);
          this._canvas.height = Math.round(110 * this._dpr);
          this._ctx = this._canvas.getContext('2d');
          this._ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
          this.drawAt(this._idleT);
        });
    },
    detached() {
      this._destroyed = true;
      this.stopLoop();
    },
  },

  methods: {
    syncConfig() {
      if (!this.properties.exerciseId) return;
      const cfg = anatomy.getExercisePoseConfig(this.properties.exerciseId);
      if (!cfg) return;
      this._cfg = cfg;
      this._idleT = typeof cfg.idleT === 'number' ? cfg.idleT : 0.65;
      this.setData({
        viewTag: cfg.viewTag,
        phaseLabel: cfg.phases[this._idleT >= 0.5 ? 1 : 0],
      });
    },

    drawAt(t) {
      if (!this._ctx || !this._cfg) return;
      const primitives = anatomy.buildPoseFrame(this._cfg, t);
      anatomy.drawPosePrimitives(this._ctx, primitives, this.properties.theme);
    },

    stopLoop() {
      if (this._rafId && this._canvas && this._canvas.cancelAnimationFrame) {
        this._canvas.cancelAnimationFrame(this._rafId);
      }
      this._rafId = null;
      if (this.data.playing) {
        this.setData({ playing: false });
      }
    },

    onTogglePlay() {
      if (this.data.playing) {
        this.stopLoop();
        this.drawAt(this._idleT);
        this.setData({ phaseLabel: this._cfg.phases[this._idleT >= 0.5 ? 1 : 0] });
        return;
      }
      if (!this._canvas || !this._canvas.requestAnimationFrame) return;

      this.setData({ playing: true });
      const start = Date.now();
      const CYCLE_MS = 2200;
      const MAX_CYCLES = 2;

      const step = () => {
        if (this._destroyed || !this.data.playing) return;
        const elapsed = Date.now() - start;
        if (elapsed >= CYCLE_MS * MAX_CYCLES) {
          this.stopLoop();
          this.drawAt(this._idleT);
          this.setData({ phaseLabel: this._cfg.phases[this._idleT >= 0.5 ? 1 : 0] });
          return;
        }
        const phase = (elapsed % CYCLE_MS) / CYCLE_MS;
        const t = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
        this.drawAt(t);
        const nextLabel = this._cfg.phases[t >= 0.5 ? 1 : 0];
        if (nextLabel !== this.data.phaseLabel) {
          this.setData({ phaseLabel: nextLabel });
        }
        this._rafId = this._canvas.requestAnimationFrame(step);
      };
      this._rafId = this._canvas.requestAnimationFrame(step);
    },
  },
});
