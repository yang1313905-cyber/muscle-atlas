import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { PosePrimitive } from '../anatomy/exercisePoses';
import {
  buildStretchPoseFrame,
  getStretchPoseConfig,
  POSE_VIEWBOX,
} from '../anatomy/stretchPoses';

interface StretchPosePreviewProps {
  stretchId: string;
  stretchNameZh: string;
}

/**
 * Restorative emerald-accented capsule-figure stretch illustration.
 * Idle by default (0% CPU); plays a slow breathing stretch cadence on hover or tap.
 */
export function StretchPosePreview({ stretchId, stretchNameZh }: StretchPosePreviewProps) {
  const config = useMemo(() => getStretchPoseConfig(stretchId), [stretchId]);
  const idleT = config.idleT;

  const [isHovered, setIsHovered] = useState(false);
  const [isPinnedPlaying, setIsPinnedPlaying] = useState(false);
  const [t, setT] = useState<number>(idleT);

  const isPlaying = isHovered || isPinnedPlaying;
  const phaseRef = useRef<number>(Math.acos(1 - 2 * idleT));

  useEffect(() => {
    setIsHovered(false);
    setIsPinnedPlaying(false);
    setT(idleT);
    phaseRef.current = Math.acos(1 - 2 * idleT);
  }, [stretchId, idleT]);

  useEffect(() => {
    if (!isPlaying) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const timer = window.setInterval(() => {
        setT((prev) => (prev > 0.5 ? 0.14 : 0.9));
      }, 1150);
      return () => window.clearInterval(timer);
    }

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.08, (ts - lastTs) / 1000);
      lastTs = ts;
      // Calm restorative breathing cadence (slower than strength lifts)
      phaseRef.current += dt * 1.4;
      const nextT = 0.5 - 0.5 * Math.cos(phaseRef.current);
      setT(nextT);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const primitives = useMemo(() => buildStretchPoseFrame(stretchId, t), [stretchId, t]);
  const phaseText = t >= 0.52 ? config.phases[1] : config.phases[0];

  return (
    <button
      type="button"
      className={`pose-preview-box stretch-pose-box ${isPlaying ? 'is-playing' : ''}`}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setIsHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setIsHovered(false);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (isHovered && !isPinnedPlaying) {
          setIsPinnedPlaying(true);
        } else {
          setIsPinnedPlaying((prev) => !prev);
          setIsHovered(false);
        }
      }}
      aria-pressed={isPinnedPlaying}
      aria-label={`${stretchNameZh}拉伸姿势示意，${isPlaying ? '正在演示，点击暂停' : '点击或悬停播放拉伸动态演示'}`}
      title={isPlaying ? '点击暂停拉伸演示' : '悬停或点击播放拉伸动态演示'}
    >
      <svg
        className="pose-preview-svg"
        viewBox={`0 0 ${POSE_VIEWBOX.width} ${POSE_VIEWBOX.height}`}
        aria-hidden="true"
      >
        {primitives.map((prim, idx) => renderStretchPrimitive(prim, idx))}
      </svg>

      <span className="pose-view-tag">{config.viewTag}</span>
      <span className={`pose-status-pill stretch-status-pill ${isPlaying ? 'playing' : ''}`}>
        {isPlaying ? (
          <>
            <Pause size={10} />
            <span>{phaseText}</span>
          </>
        ) : (
          <>
            <Play size={10} />
            <span>拉伸示意</span>
          </>
        )}
      </span>
    </button>
  );
}

function renderStretchPrimitive(p: PosePrimitive, key: number) {
  switch (p.kind) {
    case 'limb': {
      const stroke =
        p.tone === 'muted'
          ? 'var(--text-muted)'
          : p.tone === 'accent'
            ? 'var(--accent-emerald)'
            : 'var(--text-primary)';
      return (
        <line
          key={key}
          x1={p.x1}
          y1={p.y1}
          x2={p.x2}
          y2={p.y2}
          stroke={stroke}
          strokeWidth={p.w}
          strokeLinecap="round"
          opacity={p.tone === 'muted' ? 0.52 : 1}
        />
      );
    }
    case 'head':
      return (
        <circle
          key={key}
          cx={p.cx}
          cy={p.cy}
          r={p.r}
          fill="var(--bg-surface-elevated)"
          stroke="var(--text-primary)"
          strokeWidth={2.4}
        />
      );
    case 'glow':
      return (
        <g key={key}>
          <circle cx={p.cx} cy={p.cy} r={p.r * 1.28} fill="var(--accent-emerald)" opacity={p.opacity * 0.28} />
          <circle cx={p.cx} cy={p.cy} r={p.r * 0.78} fill="var(--accent-emerald)" opacity={p.opacity * 0.62} />
        </g>
      );
    case 'rect': {
      const transform = p.rotate
        ? `rotate(${p.rotate.deg} ${p.rotate.cx} ${p.rotate.cy})`
        : undefined;
      return (
        <rect
          key={key}
          x={p.x}
          y={p.y}
          width={p.w}
          height={p.h}
          rx={p.rx ?? 2.5}
          fill="var(--text-muted)"
          fillOpacity={0.2}
          stroke="var(--text-muted)"
          strokeOpacity={0.46}
          strokeWidth={1.2}
          transform={transform}
        />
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
            opacity={0.85}
          />
        );
      }
      if (p.tone === 'cable') {
        return (
          <line
            key={key}
            x1={p.x1}
            y1={p.y1}
            x2={p.x2}
            y2={p.y2}
            stroke="var(--accent-secondary)"
            strokeWidth={p.w ?? 2}
            strokeDasharray="4 2"
            strokeLinecap="round"
            opacity={0.9}
          />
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
          opacity={0.48}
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
          opacity={p.tone === 'equip' ? 0.28 : 0.88}
        />
      );
  }
}
