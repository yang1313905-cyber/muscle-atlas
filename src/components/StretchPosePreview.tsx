import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { PosePrimitive } from '../anatomy/exercisePoses';
import {
  buildSculptedStretchScene,
  evaluateStretchBreath,
  getStretchPoseConfig,
  POSE_VIEWBOX,
  type SculptedLimbShape,
} from '../anatomy/stretchPoses';

interface StretchPosePreviewProps {
  stretchId: string;
  stretchNameZh: string;
}

const BREATH_CYCLE_SEC = 4.2;

/**
 * Upgraded sculpted anatomical stretch preview with restorative auto-playing breathing rhythm.
 * Uses IntersectionObserver so only on-screen stretch cards animate (0% CPU off-screen);
 * click/tap anytime to pause or resume.
 */
export function StretchPosePreview({ stretchId, stretchNameZh }: StretchPosePreviewProps) {
  const uid = useId().replace(/:/g, '');
  const config = useMemo(() => getStretchPoseConfig(stretchId), [stretchId]);
  const btnRef = useRef<HTMLButtonElement>(null);

  const [isVisible, setIsVisible] = useState(true);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [phase01, setPhase01] = useState<number>(0.54);

  const phaseRef = useRef<number>(0.54);
  const isPlaying = isVisible && !isUserPaused;

  useEffect(() => {
    setIsUserPaused(false);
    phaseRef.current = 0.54;
    setPhase01(0.54);
  }, [stretchId]);

  // Pause automatically when scrolled outside viewport
  useEffect(() => {
    const el = btnRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isPlaying) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const timer = window.setInterval(() => {
        setPhase01((prev) => (prev > 0.4 ? 0.08 : 0.62));
      }, 1500);
      return () => window.clearInterval(timer);
    }

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.08, (ts - lastTs) / 1000);
      lastTs = ts;
      phaseRef.current = (phaseRef.current + dt / BREATH_CYCLE_SEC) % 1;
      setPhase01(phaseRef.current);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const breath = useMemo(() => evaluateStretchBreath(phase01), [phase01]);
  const scene = useMemo(
    () => buildSculptedStretchScene(stretchId, breath.t, breath.ripple),
    [stretchId, breath.t, breath.ripple],
  );
  const phaseText = config.phases[breath.phaseIndex];

  const bgGradId = `sp-bg-${uid}`;
  const bodyGradId = `sp-body-${uid}`;
  const glowGradId = `sp-glow-${uid}`;

  return (
    <button
      ref={btnRef}
      type="button"
      className={`pose-preview-box stretch-pose-box ${isPlaying ? 'is-playing' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        setIsUserPaused((prev) => !prev);
      }}
      aria-pressed={!isUserPaused}
      aria-label={`${stretchNameZh}动态拉伸示意，${isPlaying ? '正在自动播放，点击暂停' : '已暂停，点击继续播放'}`}
      title={isPlaying ? '点击暂停动态演示' : '点击播放动态拉伸演示'}
    >
      <svg
        className="pose-preview-svg"
        viewBox={`0 0 ${POSE_VIEWBOX.width} ${POSE_VIEWBOX.height}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-emerald)" stopOpacity="0.06" />
            <stop offset="68%" stopColor="var(--bg-surface)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--text-muted)" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id={bodyGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--text-primary)" stopOpacity="0.96" />
            <stop offset="100%" stopColor="var(--text-secondary)" stopOpacity="0.88" />
          </linearGradient>
          <radialGradient id={glowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--accent-emerald)" stopOpacity="0.82" />
            <stop offset="48%" stopColor="var(--accent-emerald)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--accent-emerald)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft Studio Stage Backdrop */}
        <rect x="0" y="0" width={POSE_VIEWBOX.width} height={POSE_VIEWBOX.height} fill={`url(#${bgGradId})`} />

        {/* Soft Contact Shadow */}
        {scene.shadow && (
          <ellipse
            cx={scene.shadow.cx}
            cy={scene.shadow.cy}
            rx={scene.shadow.rx}
            ry={scene.shadow.ry}
            fill="var(--text-primary)"
            opacity={0.09}
          />
        )}

        {/* Architectural Props (Wall / Bench / Mat / Chair) */}
        {scene.props.map((prim, idx) => renderPropOrOverlay(prim, `prop-${idx}`))}

        {/* Far-side Sculpted Limbs & Joints */}
        {scene.farLimbs.map((shape, idx) => renderSculptedLimb(shape, `far-${idx}`, bodyGradId))}
        {scene.farJoints.map((j, idx) => (
          <circle
            key={`fj-${idx}`}
            cx={j.x}
            cy={j.y}
            r={j.r}
            fill="var(--bg-surface)"
            fillOpacity={0.42}
          />
        ))}

        {/* Dynamic Emerald Muscle-Fiber Stretch Aura & Breathing Ripple */}
        {scene.glows.map((g, idx) => (
          <g key={`glow-${idx}`}>
            <circle
              cx={g.cx}
              cy={g.cy}
              r={g.r * 1.52}
              fill={`url(#${glowGradId})`}
              opacity={Math.min(1, g.opacity * 1.15)}
            />
            <circle
              cx={g.cx}
              cy={g.cy}
              r={g.rippleR}
              fill="none"
              stroke="var(--accent-emerald)"
              strokeWidth={1.15}
              opacity={g.rippleOpacity}
            />
            {g.fiberPaths.map((d, fIdx) => (
              <path
                key={`f-${fIdx}`}
                d={d}
                fill="none"
                stroke="var(--accent-emerald)"
                strokeWidth={fIdx === 1 ? 1.5 : 1.1}
                strokeLinecap="round"
                opacity={0.38 + 0.52 * breath.t}
              />
            ))}
          </g>
        ))}

        {/* Neck & Sculpted Torso */}
        {scene.neckPath && (
          <path d={scene.neckPath} fill={`url(#${bodyGradId})`} opacity={0.9} />
        )}
        {scene.torsoLimbs.map((shape, idx) => renderSculptedLimb(shape, `torso-${idx}`, bodyGradId))}

        {/* Near-side Sculpted Limbs & Biomechanical Joint Articulation Nodes */}
        {scene.nearLimbs.map((shape, idx) => renderSculptedLimb(shape, `near-${idx}`, bodyGradId))}
        {scene.nearJoints.map((j, idx) => (
          <circle
            key={`nj-${idx}`}
            cx={j.x}
            cy={j.y}
            r={j.r}
            fill="var(--bg-surface-elevated)"
            fillOpacity={0.76}
            stroke="var(--accent-emerald)"
            strokeOpacity={0.35}
            strokeWidth={0.8}
          />
        ))}

        {/* Sculpted Head with Subtle Rim Specular */}
        {scene.head && (
          <g>
            <circle
              cx={scene.head.cx}
              cy={scene.head.cy}
              r={scene.head.r}
              fill="var(--bg-surface-elevated)"
              stroke="var(--text-primary)"
              strokeWidth={2.2}
            />
            <circle
              cx={scene.head.cx - scene.head.r * 0.28}
              cy={scene.head.cy - scene.head.r * 0.28}
              r={scene.head.r * 0.22}
              fill="var(--accent-emerald)"
              opacity={0.22}
            />
          </g>
        )}

        {/* Straps & Animated Stretch Direction Arrows */}
        {scene.overlays.map((prim, idx) => renderPropOrOverlay(prim, `ov-${idx}`))}
      </svg>

      <span className="pose-view-tag">{config.viewTag}</span>
      <span className={`pose-status-pill stretch-status-pill ${isPlaying ? 'playing' : ''}`}>
        {isPlaying ? (
          <>
            <span className="stretch-live-dot" />
            <span>{phaseText}</span>
            <Pause size={9} />
          </>
        ) : (
          <>
            <Play size={10} />
            <span>继续演示</span>
          </>
        )}
      </span>

      {/* Subtle Restorative Breathing Progress Micro-Bar */}
      <span className="stretch-breath-track" aria-hidden="true">
        <span
          className="stretch-breath-fill"
          style={{ transform: `scaleX(${(0.08 + 0.92 * breath.t).toFixed(3)})` }}
        />
      </span>
    </button>
  );
}

function renderSculptedLimb(shape: SculptedLimbShape, key: string, bodyGradId: string) {
  if (shape.layer === 'far') {
    return (
      <path
        key={key}
        d={shape.pathD}
        fill="var(--text-muted)"
        fillOpacity={0.36}
        stroke="var(--text-muted)"
        strokeOpacity={0.22}
        strokeWidth={0.6}
      />
    );
  }
  if (shape.layer === 'accent') {
    return (
      <g key={key}>
        <path d={shape.pathD} fill="var(--accent-emerald)" />
        {shape.rimD && (
          <path
            d={shape.rimD}
            fill="none"
            stroke="#ffffff"
            strokeOpacity={0.38}
            strokeWidth={0.95}
            strokeLinecap="round"
          />
        )}
      </g>
    );
  }
  return (
    <g key={key}>
      <path d={shape.pathD} fill={`url(#${bodyGradId})`} />
      {shape.rimD && (
        <path
          d={shape.rimD}
          fill="none"
          stroke="var(--bg-surface-elevated)"
          strokeOpacity={0.34}
          strokeWidth={0.9}
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

function renderPropOrOverlay(p: PosePrimitive, key: string) {
  switch (p.kind) {
    case 'rect': {
      const transform = p.rotate
        ? `rotate(${p.rotate.deg} ${p.rotate.cx} ${p.rotate.cy})`
        : undefined;
      return (
        <g key={key} transform={transform}>
          <rect
            x={p.x}
            y={p.y}
            width={p.w}
            height={p.h}
            rx={p.rx ?? 2.5}
            fill="var(--text-muted)"
            fillOpacity={0.18}
            stroke="var(--text-muted)"
            strokeOpacity={0.42}
            strokeWidth={1.1}
          />
          {p.w >= 14 && p.h <= 10 && (
            <line
              x1={p.x + 2}
              y1={p.y + 1.2}
              x2={p.x + p.w - 2}
              y2={p.y + 1.2}
              stroke="var(--bg-surface-elevated)"
              strokeOpacity={0.5}
              strokeWidth={0.9}
              strokeLinecap="round"
            />
          )}
        </g>
      );
    }
    case 'line': {
      if (p.tone === 'arrow') {
        return (
          <line
            key={key}
            x1={p.x1}
            y1={p.y1}
            x2={p.x2}
            y2={p.y2}
            stroke="var(--accent-emerald)"
            strokeWidth={p.w ?? 1.5}
            strokeDasharray="3 2.5"
            strokeLinecap="round"
            opacity={0.86}
          />
        );
      }
      if (p.tone === 'cable') {
        return (
          <g key={key}>
            <line
              x1={p.x1}
              y1={p.y1}
              x2={p.x2}
              y2={p.y2}
              stroke="var(--accent-secondary)"
              strokeWidth={(p.w ?? 2) + 0.4}
              strokeLinecap="round"
              opacity={0.92}
            />
            <circle cx={p.x1} cy={p.y1} r={1.8} fill="var(--accent-secondary)" />
            <circle cx={p.x2} cy={p.y2} r={1.8} fill="var(--accent-secondary)" />
          </g>
        );
      }
      return (
        <line
          key={key}
          x1={p.x1}
          y1={p.y1}
          x2={p.x2}
          y2={p.y2}
          stroke="var(--text-muted)"
          strokeWidth={p.w ?? 1.5}
          strokeLinecap="round"
          opacity={0.42}
        />
      );
    }
    case 'circle': {
      if (p.tone === 'pivot') {
        return (
          <circle
            key={key}
            cx={p.cx}
            cy={p.cy}
            r={p.r}
            fill="var(--bg-surface-elevated)"
            stroke="var(--text-muted)"
            strokeWidth={1.8}
          />
        );
      }
      return <circle key={key} cx={p.cx} cy={p.cy} r={p.r} fill="var(--accent-emerald)" />;
    }
    case 'path':
      return (
        <path
          key={key}
          d={p.d}
          fill="none"
          stroke={p.tone === 'equip' ? 'var(--text-muted)' : 'var(--accent-emerald)'}
          strokeWidth={p.w ?? 1.5}
          strokeDasharray={p.d.includes('Q ') && p.tone === 'arrow' ? '3 2.5' : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={p.tone === 'equip' ? 0.24 : 0.88}
        />
      );
    default:
      return null;
  }
}
