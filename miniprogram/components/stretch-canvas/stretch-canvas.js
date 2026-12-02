const anatomy = require('../../lib/anatomy');

const CSS_WIDTH = 224;
const CSS_HEIGHT = 140;
const BREATH_CYCLE_MS = 4200;
const FRAME_INTERVAL_MS = 32; // Smooth ~30fps on mobile with zero per-frame setData overhead

Component({
  properties: {
    stretchId: { type: String, value: '' },
    theme: { type: String, value: 'light' },
  },

  data: {
    playing: true,
    viewTag: '侧视示意',
    phaseLabel: '温和保持',
  },

  observers: {
    'stretchId, theme': function () {
      this.syncConfig();
      if (this._ctx) {
        this.drawPhase(this._phase01);
        if (this.data.playing && !this._rafId && !this._timerId) {
          this.startLoop();
        }
      }
    },
  },

  lifetimes: {
    attached() {
      this._destroyed = false;
      this._phase01 = 0.54;
      this._rafId = null;
      this._timerId = null;
      this.syncConfig();
    },

    ready() {
      const sys = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      this._dpr = Math.min(sys.pixelRatio || 2, 3);
      this.createSelectorQuery()
        .select('#stretchCanvas')
        .fields({ node: true })
        .exec((res) => {
          if (this._destroyed || !res || !res[0] || !res[0].node) return;
          this._canvas = res[0].node;
          this._canvas.width = Math.round(CSS_WIDTH * this._dpr);
          this._canvas.height = Math.round(CSS_HEIGHT * this._dpr);
          this._ctx = this._canvas.getContext('2d');
          const scaleX = (CSS_WIDTH / anatomy.POSE_VIEWBOX.width) * this._dpr;
          const scaleY = (CSS_HEIGHT / anatomy.POSE_VIEWBOX.height) * this._dpr;
          this._ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
          this.drawPhase(this._phase01);
          if (this.data.playing) {
            this.startLoop();
          }
        });
    },

    detached() {
      this._destroyed = true;
      this.stopLoop(false);
    },
  },

  methods: {
    syncConfig() {
      if (!this.properties.stretchId) return;
      const cfg = anatomy.getStretchPoseConfig(this.properties.stretchId);
      if (!cfg) return;
      this._cfg = cfg;
      const b = anatomy.evaluateStretchBreath(this._phase01 || 0.54);
      const nextLabel = cfg.phases[b.phaseIndex];
      if (cfg.viewTag !== this.data.viewTag || nextLabel !== this.data.phaseLabel) {
        this.setData({
          viewTag: cfg.viewTag,
          phaseLabel: nextLabel,
        });
      }
    },

    drawPhase(phase01) {
      if (!this._ctx || !this.properties.stretchId) return;
      const breath = anatomy.evaluateStretchBreath(phase01);
      const scene = anatomy.buildSculptedStretchScene(
        this.properties.stretchId,
        breath.t,
        breath.ripple,
      );
      anatomy.drawSculptedStretchScene(this._ctx, scene, breath.t, this.properties.theme);

      // Draw crisp restorative breath progress bar directly on Canvas 2D (zero per-frame setData!)
      const ctx = this._ctx;
      const W = anatomy.POSE_VIEWBOX.width;
      const H = anatomy.POSE_VIEWBOX.height;
      const isDark = this.properties.theme === 'dark';
      ctx.save();
      ctx.fillStyle = isDark ? 'rgba(52, 211, 153, 0.16)' : 'rgba(16, 185, 129, 0.14)';
      ctx.fillRect(0, H - 2.4, W, 2.4);
      const barGrad = ctx.createLinearGradient(0, 0, W, 0);
      barGrad.addColorStop(0, isDark ? '#10b981' : '#059669');
      barGrad.addColorStop(1, '#34d399');
      ctx.fillStyle = barGrad;
      ctx.fillRect(0, H - 2.4, Math.max(8, W * (0.08 + 0.92 * breath.t)), 2.4);
      ctx.restore();

      if (this._cfg) {
        const nextLabel = this._cfg.phases[breath.phaseIndex];
        if (nextLabel !== this.data.phaseLabel) {
          this.setData({ phaseLabel: nextLabel });
        }
      }
    },

    startLoop() {
      this.stopLoop(false);
      if (this._destroyed || !this._canvas) return;
      let lastTs = Date.now();
      let lastDraw = 0;

      const advance = () => {
        if (this._destroyed || !this.data.playing) return;
        const now = Date.now();
        if (now - lastDraw >= FRAME_INTERVAL_MS) {
          const dt = Math.min(80, now - lastTs);
          lastTs = now;
          lastDraw = now;
          this._phase01 = (this._phase01 + dt / BREATH_CYCLE_MS) % 1;
          this.drawPhase(this._phase01);
        }
        if (this._canvas && this._canvas.requestAnimationFrame) {
          this._rafId = this._canvas.requestAnimationFrame(advance);
        }
      };

      if (this._canvas.requestAnimationFrame) {
        this._rafId = this._canvas.requestAnimationFrame(advance);
      } else {
        this._timerId = setInterval(() => {
          if (this._destroyed || !this.data.playing) return;
          this._phase01 = (this._phase01 + FRAME_INTERVAL_MS / BREATH_CYCLE_MS) % 1;
          this.drawPhase(this._phase01);
        }, FRAME_INTERVAL_MS);
      }
    },

    stopLoop(updateState = true) {
      if (this._rafId && this._canvas && this._canvas.cancelAnimationFrame) {
        this._canvas.cancelAnimationFrame(this._rafId);
      }
      this._rafId = null;
      if (this._timerId) {
        clearInterval(this._timerId);
        this._timerId = null;
      }
      if (updateState && this.data.playing) {
        this.setData({ playing: false });
      }
    },

    onTogglePlay() {
      if (this.data.playing) {
        this.stopLoop(true);
        return;
      }
      this.setData({ playing: true });
      this.startLoop();
    },
  },
});
