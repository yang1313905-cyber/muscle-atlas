import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, Eye, Flame, LayoutGrid, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import frontAvif from '../assets/anatomy/anatomy-front.avif';
import frontPng from '../assets/anatomy/anatomy-front.png';
import backAvif from '../assets/anatomy/anatomy-back.avif';
import backPng from '../assets/anatomy/anatomy-back.png';
import maskFrontPng from '../assets/anatomy/muscle-mask-front.png';
import maskBackPng from '../assets/anatomy/muscle-mask-back.png';
import {
  ANATOMY_LANDMARKS,
  ANATOMY_REGIONS,
  ANATOMY_VIEWBOX,
  BODY_SILHOUETTE_PATH,
  type AnatomyPathRegion,
} from '../anatomy/svgPaths';
import { REALISTIC_ANATOMY_REGIONS } from '../anatomy/realisticSvgPaths';
import type {
  BodyView,
  DetailMode,
  DetailedMuscle,
  DetailedMuscleId,
  ExerciseHeatmap,
  MuscleRole,
  SelectionTarget,
  SimpleGroupId,
  SimpleMuscleGroup,
} from '../core/types';
import { QuickPickerDrawer } from './QuickPickerDrawer';

interface BodyMapProps {
  mode: DetailMode;
  view: BodyView;
  onViewChange: (view: BodyView) => void;
  selection: SelectionTarget;
  heatmap: ExerciseHeatmap | null;
  onClearHeatmap: () => void;
  simpleGroups: SimpleMuscleGroup[];
  detailedMuscles: DetailedMuscle[];
  onSelectSimple: (id: SimpleGroupId) => void;
  onSelectDetailed: (id: DetailedMuscleId) => void;
}

const ZOOM_STEPS = [1, 1.35, 1.75] as const;

type AnatomyVisualStyle = 'realistic' | 'schematic';

export function BodyMap({
  mode,
  view,
  onViewChange,
  selection,
  heatmap,
  onClearHeatmap,
  simpleGroups,
  detailedMuscles,
  onSelectSimple,
  onSelectDetailed,
}: BodyMapProps) {
  const [visualStyle, setVisualStyle] = useState<AnatomyVisualStyle>('realistic');
  const [zoomIdx, setZoomIdx] = useState(0);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const groupMap = useMemo(
    () => new Map(simpleGroups.map((g) => [g.id, g])),
    [simpleGroups],
  );
  const muscleMap = useMemo(
    () => new Map(detailedMuscles.map((m) => [m.id, m])),
    [detailedMuscles],
  );

  const isRealistic = visualStyle === 'realistic';
  const regions = isRealistic ? REALISTIC_ANATOMY_REGIONS[view] : ANATOMY_REGIONS[view];
  const landmarks = ANATOMY_LANDMARKS[view];
  const zoom = ZOOM_STEPS[zoomIdx];
  const activeMaskUrl = view === 'front' ? maskFrontPng : maskBackPng;

  const getRegionKey = (r: AnatomyPathRegion) =>
    heatmap || mode === 'detailed' ? r.muscleId : r.groupId;

  const getRegionRoleInHeatmap = (r: AnatomyPathRegion): MuscleRole | undefined => {
    if (!heatmap) return undefined;
    // Always color by exact anatomical muscle role in heatmap mode (never smear primary onto uninvolved sibling muscles!)
    return heatmap.muscleRoles[r.muscleId];
  };

  const getRegionLabel = (r: AnatomyPathRegion) => {
    const m = muscleMap.get(r.muscleId);
    const g = groupMap.get(r.groupId);
    if (heatmap) {
      const role = heatmap.muscleRoles[r.muscleId];
      const roleText = role ? roleLabelZh(role) : '未标注参与';
      return `${m?.nameZh ?? r.muscleId}（${roleText}）`;
    }
    if (mode === 'simple') {
      return g?.nameZh ?? r.groupId;
    }
    return m ? `${m.nameZh}${g ? ` · ${g.nameZh}` : ''}` : r.muscleId;
  };

  const isRegionSelected = (r: AnatomyPathRegion) => {
    if (heatmap) return false;
    return selection.mode === 'simple'
      ? r.groupId === selection.id
      : r.muscleId === selection.id;
  };

  const handleRegionClick = (r: AnatomyPathRegion) => {
    if (heatmap) {
      onClearHeatmap();
    }
    if (mode === 'simple') {
      onSelectSimple(r.groupId);
    } else {
      onSelectDetailed(r.muscleId);
    }
  };

  const hoveredTooltip = useMemo(() => {
    if (!hoveredKey) return null;
    if (heatmap) {
      const m = muscleMap.get(hoveredKey as DetailedMuscleId);
      if (!m) return null;
      const role = heatmap.muscleRoles[m.id];
      return {
        title: m.nameZh,
        sub: role ? roleLabelZh(role) : '当前动作未标注',
      };
    }
    if (mode === 'simple') {
      const g = groupMap.get(hoveredKey as SimpleGroupId);
      if (!g) return null;
      return {
        title: g.nameZh,
        sub: `${g.childMuscles.length} 块细分肌群`,
      };
    }
    const m = muscleMap.get(hoveredKey as DetailedMuscleId);
    if (!m) return null;
    return {
      title: m.nameZh,
      sub: groupMap.get(m.groupId)?.nameZh ?? '',
    };
  }, [hoveredKey, mode, groupMap, muscleMap, heatmap]);

  const heatmapBreakdown = useMemo(() => {
    if (!heatmap) return null;
    const primary: string[] = [];
    const secondary: string[] = [];
    const stabilizer: string[] = [];
    for (const link of heatmap.exercise.muscles) {
      const label = muscleMap.get(link.muscleId)?.shortLabelZh ?? link.muscleId;
      if (link.role === 'primary') primary.push(label);
      else if (link.role === 'secondary') secondary.push(label);
      else stabilizer.push(label);
    }
    return { primary, secondary, stabilizer };
  }, [heatmap, muscleMap]);

  const baseW = isMobileViewport ? 210 : 290;
  const baseH = isMobileViewport ? 420 : 580;
  const svgWidth = Math.round(baseW * zoom);
  const svgHeight = Math.round(baseH * zoom);

  const selectedLabel =
    selection.mode === 'simple'
      ? groupMap.get(selection.id)?.nameZh ?? selection.id
      : muscleMap.get(selection.id)?.nameZh ?? selection.id;

  const scrollToDetail = () => {
    document.getElementById('muscle-detail-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section className="anatomy-card" aria-label="交互式人体肌肉结构图">
      <div className="stage-guide">
        <span className="stage-guide-bar" aria-hidden="true" />
        <div className="stage-guide-copy">
          <div className="stage-guide-kicker">
            <span className="stage-guide-dot" aria-hidden="true" />
            <span>交互式肌肉图谱</span>
          </div>
          <h2 className="stage-guide-title">
            点击人体上<span className="stage-guide-em">想训练的肌肉</span>
          </h2>
          <p className="stage-guide-sub">即刻查看精选动作 · 关节解剖 · 练后拉伸</p>
        </div>
      </div>

      <div className="stage-toolbar">
        <div className="view-tabs" role="tablist" aria-label="正背面视角切换">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'front'}
            className={`view-tab-btn ${view === 'front' ? 'active' : ''}`}
            onClick={() => onViewChange('front')}
          >
            正面视图
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'back'}
            className={`view-tab-btn ${view === 'back' ? 'active' : ''}`}
            onClick={() => onViewChange('back')}
          >
            背面视图
          </button>
        </div>

        <div className="zoom-group">
          <button
            type="button"
            className="zoom-btn"
            onClick={() => onViewChange(view === 'front' ? 'back' : 'front')}
            title="翻转正背面"
          >
            <RotateCw size={13} />
            <span>翻转</span>
          </button>
          <button
            type="button"
            className="zoom-btn"
            onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
            disabled={zoomIdx === 0}
            aria-label="缩小人体图"
            title="缩小"
          >
            <ZoomOut size={13} />
          </button>
          <button
            type="button"
            className="zoom-btn"
            onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
            disabled={zoomIdx === ZOOM_STEPS.length - 1}
            aria-label="放大人体图"
            title="放大查看细分肌肉"
          >
            <ZoomIn size={13} />
            <span>{zoom}x</span>
          </button>
        </div>
      </div>

      {/* Visual Style Switch: Realistic Anatomical Muscle Texture vs Schematic Vector Map */}
      <div className="visual-style-bar">
        <span className="visual-style-label">肌肉可视化模式</span>
        <div className="view-tabs visual-style-tabs" role="tablist" aria-label="肌肉图谱渲染风格">
          <button
            type="button"
            role="tab"
            aria-selected={isRealistic}
            className={`view-tab-btn ${isRealistic ? 'active' : ''}`}
            onClick={() => setVisualStyle('realistic')}
          >
            <Eye size={13} />
            <span>真实肌理</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isRealistic}
            className={`view-tab-btn ${!isRealistic ? 'active' : ''}`}
            onClick={() => setVisualStyle('schematic')}
          >
            <LayoutGrid size={13} />
            <span>简约图谱</span>
          </button>
        </div>
      </div>

      {heatmap && heatmapBreakdown && (
        <div className="heatmap-banner" role="region" aria-label={`热力图激活详情：${heatmap.exercise.nameZh}`}>
          <div className="heatmap-banner-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Flame size={15} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
              <span>
                精准热力图：<strong>{heatmap.exercise.nameZh}</strong>（按具体参与肌束着色，可翻转正背面）
              </span>
            </div>
            <button type="button" className="heatmap-exit-btn" onClick={onClearHeatmap}>
              退出热力图
            </button>
          </div>
          <div className="heatmap-breakdown">
            {heatmapBreakdown.primary.length > 0 && (
              <span>
                <strong className="role-text-primary">主攻：</strong>
                {heatmapBreakdown.primary.join('、')}
              </span>
            )}
            {heatmapBreakdown.secondary.length > 0 && (
              <span>
                <strong className="role-text-secondary">协同：</strong>
                {heatmapBreakdown.secondary.join('、')}
              </span>
            )}
            {heatmapBreakdown.stabilizer.length > 0 && (
              <span>
                <strong className="role-text-stabilizer">稳定：</strong>
                {heatmapBreakdown.stabilizer.join('、')}
              </span>
            )}
          </div>
        </div>
      )}

      <div className={`svg-viewport ${isRealistic ? 'is-realistic-stage' : ''}`}>
        <div
          className={`anatomy-stage-box ${isRealistic ? 'is-realistic-box' : ''}`}
          style={{ width: svgWidth, height: svgHeight }}
        >
          {isRealistic && (
            <picture
              className={`realistic-body-picture ${heatmap ? 'is-heatmap-muted' : 'is-focus-muted'}`}
            >
              <source srcSet={view === 'front' ? frontAvif : backAvif} type="image/avif" />
              <img
                src={view === 'front' ? frontPng : backPng}
                alt=""
                aria-hidden="true"
                className="realistic-body-img"
                draggable={false}
              />
            </picture>
          )}

          {/* Pixel-exact muscle-fiber highlight layers (realistic mode visual only; pointer-events: none) */}
          {isRealistic && (() => {
            const getVisualState = (region: AnatomyPathRegion): string | null => {
              const key = getRegionKey(region);
              const selected = isRegionSelected(region);
              const hovered = hoveredKey === key;
              const heatmapRole = getRegionRoleInHeatmap(region);
              if (heatmap) return heatmapRole ? `role-${heatmapRole}` : null;
              if (selected) return 'is-selected';
              if (hovered) return 'is-hovered';
              return null;
            };

            const activeSuperficial = regions
              .filter((r) => r.muscleId !== 'erector_spinae')
              .map((r) => ({ region: r, state: getVisualState(r) }))
              .filter((item): item is { region: AnatomyPathRegion; state: string } => Boolean(item.state));

            const activeDeep = regions
              .filter((r) => r.muscleId === 'erector_spinae')
              .map((r) => ({ region: r, state: getVisualState(r) }))
              .filter((item): item is { region: AnatomyPathRegion; state: string } => Boolean(item.state));

            const maskStyle = {
              WebkitMaskImage: `url(${activeMaskUrl})`,
              maskImage: `url(${activeMaskUrl})`,
            };

            return (
              <>
                <div className="realistic-visual-layer is-multiply-blend" style={maskStyle} aria-hidden="true">
                  <svg viewBox={`0 0 ${ANATOMY_VIEWBOX.width} ${ANATOMY_VIEWBOX.height}`}>
                    {activeSuperficial.map(({ region, state }) => (
                      <path
                        key={`vis_mul_${region.id}`}
                        d={region.d}
                        className={`realistic-hl-path ${state}`}
                      />
                    ))}
                  </svg>
                </div>

                {activeSuperficial.some((item) => item.state === 'is-selected' || item.state === 'role-primary') && (
                  <div className="realistic-visual-layer is-rim-lift" style={maskStyle} aria-hidden="true">
                    <svg viewBox={`0 0 ${ANATOMY_VIEWBOX.width} ${ANATOMY_VIEWBOX.height}`}>
                      {activeSuperficial
                        .filter((item) => item.state === 'is-selected' || item.state === 'role-primary')
                        .map(({ region }) => (
                          <path
                            key={`vis_rim_${region.id}`}
                            d={region.d}
                            className="realistic-hl-rim"
                          />
                        ))}
                    </svg>
                  </div>
                )}

                {heatmap && activeSuperficial.some((item) => item.state === 'role-secondary' || item.state === 'role-stabilizer') && (
                  <div className="realistic-visual-layer is-color-blend" style={maskStyle} aria-hidden="true">
                    <svg viewBox={`0 0 ${ANATOMY_VIEWBOX.width} ${ANATOMY_VIEWBOX.height}`}>
                      {activeSuperficial
                        .filter((item) => item.state === 'role-secondary' || item.state === 'role-stabilizer')
                        .map(({ region, state }) => (
                          <path
                            key={`vis_col_${region.id}`}
                            d={region.d}
                            className={`realistic-hl-chroma ${state}`}
                          />
                        ))}
                    </svg>
                  </div>
                )}

                {activeDeep.length > 0 && (
                  <div className="realistic-visual-layer is-deep-fascia" aria-hidden="true">
                    <svg viewBox={`0 0 ${ANATOMY_VIEWBOX.width} ${ANATOMY_VIEWBOX.height}`}>
                      {activeDeep.map(({ region, state }) => (
                        <path
                          key={`vis_deep_${region.id}`}
                          d={region.d}
                          className={`realistic-hl-deep ${state}`}
                        />
                      ))}
                    </svg>
                  </div>
                )}
              </>
            );
          })()}

          <svg
            className={`anatomy-svg ${isRealistic ? 'is-realistic-overlay' : ''}`}
            width={svgWidth}
            height={svgHeight}
            viewBox={`0 0 ${ANATOMY_VIEWBOX.width} ${ANATOMY_VIEWBOX.height}`}
            role="group"
            aria-label={`人体${view === 'front' ? '正面' : '背面'}${isRealistic ? '真实肌理' : '简约图谱'}肌肉解剖交互图`}
          >
            {/* Plan C volumetric gradient & curve-hugging lift shadow (schematic mode) */}
            {!isRealistic && (
              <defs>
                <linearGradient id="schematic-grad-c" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#f43f5e" />
                  <stop offset="55%" stopColor="#e11d48" />
                  <stop offset="100%" stopColor="#be123c" />
                </linearGradient>
                <filter id="schematic-lift-c" x="-25%" y="-25%" width="150%" height="150%">
                  <feDropShadow dx="0" dy="3" stdDeviation="3.4" floodColor="#9f1239" floodOpacity="0.42" />
                </filter>
              </defs>
            )}

            {/* Base human athletic silhouette (rendered in schematic mode only) */}
            {!isRealistic && (
              <g aria-hidden="true">
                <path
                  d={BODY_SILHOUETTE_PATH}
                  fill="var(--body-silhouette-fill)"
                  stroke="var(--body-silhouette-stroke)"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Plan C 2-pass curve-hugging rim & lift underlay (hugs exact selected muscle contours, zero rectangular boxes) */}
            {!isRealistic && !heatmap && (
              <g aria-hidden="true" pointerEvents="none" filter="url(#schematic-lift-c)">
                {regions
                  .filter((r) => isRegionSelected(r))
                  .map((r) => (
                    <path
                      key={`lift_${r.id}`}
                      d={r.d}
                      fill="#be123c"
                      stroke="#fda4af"
                      strokeWidth="4.2"
                      strokeLinejoin="round"
                    />
                  ))}
              </g>
            )}

            {/* Clickable muscle vector paths */}
            <g
              className={[
                !heatmap && mode === 'simple' ? 'mode-simple-group' : 'mode-detailed-group',
                isRealistic ? 'style-realistic-regions' : 'style-schematic-regions',
              ].join(' ')}
            >
              {regions.map((region) => {
                const key = getRegionKey(region);
                const selected = isRegionSelected(region);
                const hovered = hoveredKey === key;
                const heatmapRole = getRegionRoleInHeatmap(region);

                const classes = ['muscle-region'];
                if (heatmap) {
                  if (heatmapRole) {
                    classes.push(`role-${heatmapRole}`);
                  } else {
                    classes.push('is-dimmed');
                  }
                } else if (selected) {
                  classes.push('is-selected');
                }
                if (hovered && !selected) {
                  classes.push('is-hovered');
                }

                return (
                  <path
                    key={region.id}
                    d={region.d}
                    className={classes.join(' ')}
                    style={!isRealistic && selected && !heatmap ? { fill: 'url(#schematic-grad-c)' } : undefined}
                    role="button"
                    tabIndex={0}
                    aria-label={getRegionLabel(region)}
                    aria-pressed={selected}
                    data-muscle-id={region.muscleId}
                    data-group-id={region.groupId}
                    onMouseEnter={() => setHoveredKey(key)}
                    onMouseLeave={() => setHoveredKey((prev) => (prev === key ? null : prev))}
                    onFocus={() => setHoveredKey(key)}
                    onBlur={() => setHoveredKey((prev) => (prev === key ? null : prev))}
                    onClick={() => handleRegionClick(region)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleRegionClick(region);
                      }
                    }}
                  />
                );
              })}
            </g>

            {/* Anatomical reference landmarks (schematic mode only) */}
            {!isRealistic && (
              <g
                aria-hidden="true"
                fill="none"
                stroke="var(--body-landmark-stroke)"
                strokeWidth="1.15"
                strokeLinecap="round"
                pointerEvents="none"
              >
                {landmarks.map((d, idx) => (
                  <path key={idx} d={d} />
                ))}
              </g>
            )}
          </svg>
        </div>

        {hoveredTooltip && (
          <div className="svg-floating-tooltip" aria-live="polite">
            <span>{hoveredTooltip.title}</span>
            {hoveredTooltip.sub && (
              <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                {hoveredTooltip.sub}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="svg-legend">
        <div className="legend-items">
          {heatmap ? (
            <>
              <span>
                <i className="legend-dot" style={{ background: 'var(--accent-primary)' }} />
                主攻肌
              </span>
              <span>
                <i className="legend-dot" style={{ background: 'var(--accent-secondary)' }} />
                协同肌
              </span>
              <span>
                <i className="legend-dot" style={{ background: 'var(--accent-stabilizer)' }} />
                稳定肌
              </span>
            </>
          ) : (
            <>
              <span>
                <i className="legend-dot" style={{ background: 'var(--accent-primary)' }} />
                当前选中
              </span>
              <span>
                <i
                  className="legend-dot"
                  style={{ background: isRealistic ? '#c95c50' : 'var(--muscle-idle-fill)' }}
                />
                {isRealistic ? '点击真实肌肉查看动作' : '点击任意肌群查看动作'}
              </span>
            </>
          )}
        </div>
        <span>
          {isRealistic ? '真实肌理' : '简约图谱'} · {mode === 'simple' ? '小白精简' : '专业细分'}
        </span>
      </div>

      <button type="button" className="mobile-jump-btn" onClick={scrollToDetail}>
        <span>当前选中：{selectedLabel}</span>
        <span className="mobile-jump-action">
          查看推荐动作 <ArrowDown size={13} />
        </span>
      </button>

      <QuickPickerDrawer
        mode={mode}
        selection={selection}
        heatmap={heatmap}
        simpleGroups={simpleGroups}
        detailedMuscles={detailedMuscles}
        onSelectSimple={(id) => {
          if (heatmap) onClearHeatmap();
          onSelectSimple(id);
        }}
        onSelectDetailed={(id) => {
          if (heatmap) onClearHeatmap();
          onSelectDetailed(id);
        }}
      />
    </section>
  );
}

function roleLabelZh(role: MuscleRole): string {
  if (role === 'primary') return '主攻肌';
  if (role === 'secondary') return '协同肌';
  return '稳定肌';
}
