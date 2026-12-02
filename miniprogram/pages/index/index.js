const core = require('../../lib/core');

const EQUIPMENT_OPTIONS = [
  { value: 'all', label: '全部器械' },
  { value: 'bodyweight', label: '徒手' },
  { value: 'dumbbell', label: '哑铃' },
  { value: 'barbell', label: '杠铃' },
  { value: 'cable', label: '龙门架/绳索' },
  { value: 'machine', label: '固定器械' },
  { value: 'band_or_kettlebell', label: '弹力带/壶铃' },
];

const MECHANICS_OPTIONS = [
  { value: 'all', label: '复合+孤立' },
  { value: 'compound', label: '复合动作' },
  { value: 'isolation', label: '孤立动作' },
];

const EQUIPMENT_LABEL = {
  bodyweight: '徒手',
  dumbbell: '哑铃',
  barbell: '杠铃',
  cable: '绳索',
  machine: '固定器械',
  band_or_kettlebell: '弹力带/壶铃',
};

const DIFFICULTY_LABEL = {
  beginner: '新手友好',
  intermediate: '进阶',
  advanced: '高阶',
};

const ROLE_LABEL = {
  primary: '主攻',
  secondary: '协同',
  stabilizer: '稳定',
};

Page({
  data: {
    theme: 'light',
    mode: 'simple',
    view: 'front',
    selection: { mode: 'simple', id: 'chest' },
    activeTab: 'exercises',

    filterEquipment: 'all',
    filterMechanics: 'all',
    relatedRoleFilter: 'all',
    showAllBest: false,
    showAllRelated: false,

    equipmentOptions: EQUIPMENT_OPTIONS,
    mechanicsOptions: MECHANICS_OPTIONS,
    roleFilterOptions: [],

    heatmapExerciseId: null,
    activeHeatmap: null,

    simpleGroups: [],
    detailedMuscles: [],
    dataSourcesInfo: null,
    stats: {
      simpleGroupCount: 14,
      detailedMuscleCount: 37,
      exerciseCount: 104,
      jointActionCount: 75,
      stretchCount: 31,
    },

    // Search state
    searchQuery: '',
    searchOpen: false,
    hasSearchHits: false,
    searchGroups: [],
    searchMuscles: [],
    searchExercises: [],

    // Pre-computed detail panel data (WXML cannot call JS helpers inline)
    showBackTop: false,
    detailTitleZh: '',
    detailSubtitleEn: '',
    detailSummary: '',
    detailProTip: '',
    parentGroup: null,
    anatomicalSubparts: [],
    drillDownMuscles: [],
    bestTotalCount: 0,
    relatedTotalCount: 0,
    filteredRelatedTotal: 0,
    bestMetaText: '',
    roleCounts: { primary: 0, secondary: 0, stabilizer: 0 },
    bestCards: [],
    relatedCards: [],
    jointActionCards: [],
    stretchCards: [],
  },

  onLoad(options) {
    this._expandedMap = {};
    this._poseOpenMap = {};
    this._jointNameMap = {};
    this._jointMuscleMap = {};
    core.getAllJointActions(false).forEach((j) => {
      this._jointNameMap[j.id] = `${j.jointZh}·${j.actionZh}`;
      const mMap = {};
      (j.sourceMuscles || []).forEach((sm) => {
        (sm.mappedMuscleIds || []).forEach((mid) => {
          mMap[mid] = true;
        });
      });
      this._jointMuscleMap[j.id] = mMap;
    });

    const simpleGroups = core.getSimpleGroups();
    const detailedMuscles = core.getDetailedMuscles();
    const stats = core.getCatalogStats();
    const dataSourcesInfo = core.getDataSourcesInfo();

    let nextMode = this.data.mode;
    let nextSelection = this.data.selection;
    let nextView = this.data.view;

    const queryMode = options && options.mode;
    const queryId = options && options.id ? decodeURIComponent(String(options.id)) : '';
    if (queryMode === 'simple' && queryId) {
      const matchedGroup = simpleGroups.find((g) => g.id === queryId);
      if (matchedGroup) {
        nextMode = 'simple';
        nextSelection = { mode: 'simple', id: matchedGroup.id };
        if (matchedGroup.views && matchedGroup.views.length > 0 && !matchedGroup.views.includes(nextView)) {
          nextView = matchedGroup.views[0];
        }
      }
    } else if (queryMode === 'detailed' && queryId) {
      const matchedMuscle = detailedMuscles.find((m) => m.id === queryId);
      if (matchedMuscle) {
        nextMode = 'detailed';
        nextSelection = { mode: 'detailed', id: matchedMuscle.id };
        if (matchedMuscle.views && matchedMuscle.views.length > 0 && !matchedMuscle.views.includes(nextView)) {
          nextView = matchedMuscle.views[0];
        }
      }
    }

    this.setData({
      simpleGroups,
      detailedMuscles,
      stats,
      dataSourcesInfo,
      mode: nextMode,
      selection: nextSelection,
      view: nextView,
    });
    this.syncNavigationTheme(this.data.theme);
    this.recomputeView();
  },

  onShareAppMessage() {
    const sel = this.data.selection || { mode: 'simple', id: 'chest' };
    const title = this.data.detailTitleZh
      ? `肌图志 · MyoGlyph：查看「${this.data.detailTitleZh}」锻炼动作、解剖与拉伸`
      : '肌图志 · MyoGlyph · 交互式人体肌肉动作图谱';
    return {
      title,
      path: `/pages/index/index?mode=${sel.mode}&id=${encodeURIComponent(sel.id)}`,
    };
  },

  onShareTimeline() {
    const sel = this.data.selection || { mode: 'simple', id: 'chest' };
    const title = this.data.detailTitleZh
      ? `肌图志 · MyoGlyph：${this.data.detailTitleZh}锻炼动作与解剖拉伸`
      : '肌图志 · MyoGlyph · 人体肌肉动作图谱';
    return {
      title,
      query: `mode=${sel.mode}&id=${encodeURIComponent(sel.id)}`,
    };
  },

  onPageScroll(e) {
    const shouldShow = Boolean(e && e.scrollTop > 260);
    if (shouldShow !== this.data.showBackTop) {
      this.setData({ showBackTop: shouldShow });
    }
  },

  onScrollToTop() {
    wx.pageScrollTo({ scrollTop: 0, duration: 280 });
  },

  syncNavigationTheme(theme) {
    const isDark = theme === 'dark';
    try {
      wx.setNavigationBarColor({
        frontColor: isDark ? '#ffffff' : '#000000',
        backgroundColor: isDark ? '#0a0e16' : '#f5f4ef',
        animation: { duration: 180, timingFunc: 'easeIn' },
      });
      if (wx.setBackgroundColor) {
        wx.setBackgroundColor({
          backgroundColor: isDark ? '#0a0e16' : '#f5f4ef',
        });
      }
    } catch {}
  },

  ensureViewVisible(views) {
    if (views && views.length > 0 && !views.includes(this.data.view)) {
      this.setData({ view: views[0] });
    }
  },

  resetSelectionTransientState() {
    this._expandedMap = {};
    this._poseOpenMap = {};
    this.setData({
      relatedRoleFilter: 'all',
      showAllBest: false,
      showAllRelated: false,
    });
  },

  formatExerciseCard(item, prefix, index, isTopAutoPose) {
    const { exercise, matchedRole, matchedEffectiveness, matchedMuscleIds } = item;
    const cardKey = `${prefix}_${exercise.id}`;
    const isHeatmapActive = this.data.heatmapExerciseId === exercise.id;
    const expanded = Boolean(this._expandedMap[cardKey]);
    const showPose =
      cardKey in this._poseOpenMap ? Boolean(this._poseOpenMap[cardKey]) : Boolean(isTopAutoPose);

    const jointLabels = (exercise.jointActionIds || [])
      .map((id) => this._jointNameMap[id])
      .filter(Boolean);
    const resistedLabels = (exercise.resistedJointActionIds || [])
      .map((id) => this._jointNameMap[id])
      .filter(Boolean)
      .map((lbl) => `抗${lbl}`);

    const primaryIds = (exercise.muscles || [])
      .filter((m) => m.role === 'primary')
      .map((m) => m.muscleId);
    const primaryInDynamic = (exercise.jointActionIds || []).some((jid) => {
      const mSet = this._jointMuscleMap && this._jointMuscleMap[jid];
      return Boolean(mSet && primaryIds.some((mid) => mSet[mid]));
    });
    const isIsometricPrimary = resistedLabels.length > 0 && !primaryInDynamic;

    const submuscleLabels =
      this.data.mode === 'simple'
        ? (matchedMuscleIds || []).slice(0, 3).map((mid) => core.getDetailedMuscleById(mid).shortLabelZh)
        : [];

    return {
      cardKey,
      index,
      id: exercise.id,
      nameZh: exercise.nameZh,
      nameEn: exercise.nameEn,
      effectiveness: matchedEffectiveness,
      matchedRole,
      roleLabel: ROLE_LABEL[matchedRole] || matchedRole,
      mechanicsLabel: exercise.mechanics === 'compound' ? '复合' : '孤立',
      difficultyLabel: DIFFICULTY_LABEL[exercise.difficulty] || exercise.difficulty,
      equipmentLabels: (exercise.equipment || []).map((eq) => EQUIPMENT_LABEL[eq] || eq),
      submuscleLabels,
      whyEffective: exercise.whyEffective,
      cues: exercise.cues || [],
      pitfall: exercise.pitfall || '',
      jointLabelText: jointLabels.join(' / '),
      resistedLabelText: resistedLabels.join(' / '),
      isIsometricPrimary,
      allMuscles: (exercise.muscles || []).map((m) => ({
        muscleId: m.muscleId,
        role: m.role,
        label: `${core.getDetailedMuscleById(m.muscleId).shortLabelZh} · ${ROLE_LABEL[m.role] || m.role}`,
      })),
      videoQuery: exercise.media && exercise.media.videoSearchQuery ? exercise.media.videoSearchQuery : '',
      isHeatmapActive,
      expanded,
      showPose,
    };
  },

  recomputeView() {
    const {
      selection,
      filterEquipment,
      filterMechanics,
      relatedRoleFilter,
      showAllBest,
      showAllRelated,
      heatmapExerciseId,
    } = this.data;

    const result = core.queryMuscle(selection, {
      equipment: filterEquipment,
      mechanics: filterMechanics,
    });
    const activeHeatmap = heatmapExerciseId ? core.getExerciseHeatmap(heatmapExerciseId) : null;

    const includedIdSet = {};
    result.includedMuscles.forEach((m) => {
      includedIdSet[m.id] = true;
    });

    const parentGroup =
      selection.mode === 'detailed'
        ? core.getSimpleGroupById(core.getDetailedMuscleById(selection.id).groupId)
        : null;

    const currentDetailed = selection.mode === 'detailed' ? result.includedMuscles[0] || null : null;
    const anatomicalSubparts =
      currentDetailed && currentDetailed.anatomicalSubparts ? currentDetailed.anatomicalSubparts : [];
    const drillDownMuscles =
      selection.mode === 'simple' && result.includedMuscles.length > 1
        ? result.includedMuscles.map((m) => ({ id: m.id, shortLabelZh: m.shortLabelZh }))
        : [];

    const roleCounts = { primary: 0, secondary: 0, stabilizer: 0 };
    result.allRelatedExercises.forEach((item) => {
      roleCounts[item.matchedRole] = (roleCounts[item.matchedRole] || 0) + 1;
    });

    const roleFilterOptions = [
      { value: 'all', label: `全部 (${result.allRelatedExercises.length})` },
      { value: 'primary', label: `主攻 (${roleCounts.primary})` },
      { value: 'secondary', label: `协同 (${roleCounts.secondary})` },
      { value: 'stabilizer', label: `稳定 (${roleCounts.stabilizer})` },
    ];

    const visibleBestRaw = showAllBest ? result.bestExercises : result.bestExercises.slice(0, 8);
    const bestCards = visibleBestRaw.map((item, idx) =>
      this.formatExerciseCard(item, 'best', idx, idx === 0),
    );

    const filteredRelated =
      relatedRoleFilter === 'all'
        ? result.allRelatedExercises
        : result.allRelatedExercises.filter((item) => item.matchedRole === relatedRoleFilter);

    const visibleRelatedRaw = showAllRelated ? filteredRelated : filteredRelated.slice(0, 12);
    const relatedCards = visibleRelatedRaw.map((item, idx) =>
      this.formatExerciseCard(item, 'all', idx, false),
    );

    const isSimpleMode = selection.mode === 'simple';
    const bestMetaText =
      result.bestExercises.length > 8 && !showAllBest
        ? `显示前 8 / 共 ${result.bestExercises.length} 个${isSimpleMode ? ' · 精选优先' : ''}`
        : `共 ${result.bestExercises.length} 个 · ${isSimpleMode ? '精选优先 · 按效率排序' : '按效率排序'}`;

    const jointActionCards = result.jointActions.map((ja) => ({
      id: ja.id,
      title: `${ja.jointZh}（${ja.jointAnatomicalZh}）· ${ja.actionZh}`,
      antagonist: ja.antagonistActionZh || '',
      errataNote: ja.errataNote || '',
      tags: ja.sourceMuscles.map((sm, idx) => {
        const mappedIds = sm.mappedMuscleIds || [];
        const hitsCurrent = mappedIds.some((id) => Boolean(includedIdSet[id]));
        const label = `${sm.nameZh}${sm.qualifier ? `（${sm.qualifier}）` : ''}`;
        if (hitsCurrent) {
          return { key: `${ja.id}_${idx}`, kind: 'current', label, targetMode: '', targetId: '' };
        }
        if (mappedIds.length > 0) {
          const firstMuscle = core.getDetailedMuscleById(mappedIds[0]);
          const sameGroup = mappedIds.every(
            (id) => core.getDetailedMuscleById(id).groupId === firstMuscle.groupId,
          );
          const jumpToMacroGroup = mappedIds.length > 1 && sameGroup;
          return {
            key: `${ja.id}_${idx}`,
            kind: 'linked',
            label,
            targetMode: jumpToMacroGroup ? 'simple' : 'detailed',
            targetId: jumpToMacroGroup ? firstMuscle.groupId : firstMuscle.id,
          };
        }
        return { key: `${ja.id}_${idx}`, kind: 'reference', label, targetMode: '', targetId: '' };
      }),
    }));

    const stretchCards = result.stretches.map((st) => {
      const isPrimary = (st.targetMuscles || []).some((id) => Boolean(includedIdSet[id]));
      return {
        id: st.id,
        nameZh: st.nameZh,
        isPrimary,
        sourceLabel: st.source === 'pdf_stretching_collection' ? '原拉伸合集' : '科普补全',
        setup: st.setup,
        execution: st.execution,
        benefit: st.benefit,
        caution: st.caution,
        beginner: st.dosage.beginner,
        intermediate: st.dosage.intermediate,
        advanced: st.dosage.advanced,
      };
    });

    this.setData({
      activeHeatmap,
      detailTitleZh: result.titleZh,
      detailSubtitleEn: result.subtitleEn,
      detailSummary: result.summary,
      detailProTip: result.proTip || '',
      parentGroup: parentGroup ? { id: parentGroup.id, nameZh: parentGroup.nameZh } : null,
      anatomicalSubparts,
      drillDownMuscles,
      bestTotalCount: result.bestExercises.length,
      relatedTotalCount: result.allRelatedExercises.length,
      filteredRelatedTotal: filteredRelated.length,
      bestMetaText,
      roleCounts,
      roleFilterOptions,
      bestCards,
      relatedCards,
      jointActionCards,
      stretchCards,
    });
  },

  // Theme & Mode
  onToggleTheme() {
    const next = this.data.theme === 'dark' ? 'light' : 'dark';
    this.setData({ theme: next });
    this.syncNavigationTheme(next);
  },

  onSwitchMode(e) {
    const nextMode = e.currentTarget.dataset.mode;
    if (!nextMode || nextMode === this.data.mode) return;
    const mapped = core.mapSelectionAcrossModes(
      this.data.selection,
      nextMode,
      this.data.heatmapExerciseId || undefined,
    );
    this.setData({ mode: nextMode, selection: mapped });
    if (mapped.mode === 'simple') {
      this.ensureViewVisible(core.getSimpleGroupById(mapped.id).views);
    } else {
      this.ensureViewVisible(core.getDetailedMuscleById(mapped.id).views);
    }
    this.resetSelectionTransientState();
    this.recomputeView();
  },

  // Search
  onSearchInput(e) {
    const query = e.detail.value || '';
    const trimmed = query.trim();
    if (!trimmed) {
      this.setData({
        searchQuery: query,
        searchOpen: false,
        hasSearchHits: false,
        searchGroups: [],
        searchMuscles: [],
        searchExercises: [],
      });
      return;
    }
    const res = core.searchCatalog(trimmed);
    const searchGroups = res.groups.slice(0, 5).map((g) => ({ id: g.id, nameZh: g.nameZh, nameEn: g.nameEn }));
    const searchMuscles = res.muscles
      .slice(0, 6)
      .map((m) => ({ id: m.id, nameZh: m.nameZh, shortLabelZh: m.shortLabelZh }));
    const searchExercises = res.exercises.slice(0, 8).map((ex) => ({ id: ex.id, nameZh: ex.nameZh }));
    this.setData({
      searchQuery: query,
      searchOpen: true,
      hasSearchHits: searchGroups.length + searchMuscles.length + searchExercises.length > 0,
      searchGroups,
      searchMuscles,
      searchExercises,
    });
  },

  onSearchFocus() {
    if (this.data.searchQuery.trim()) {
      this.setData({ searchOpen: true });
    }
  },

  onClearSearch() {
    this.setData({
      searchQuery: '',
      searchOpen: false,
      hasSearchHits: false,
      searchGroups: [],
      searchMuscles: [],
      searchExercises: [],
    });
  },

  onPickSearchGroup(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    this.onClearSearch();
    this.setData({ heatmapExerciseId: null });
    this.selectSimpleById(id);
  },

  onPickSearchMuscle(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    this.onClearSearch();
    this.setData({ heatmapExerciseId: null });
    this.selectDetailedById(id);
  },

  onPickSearchExercise(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    this.onClearSearch();
    const hm = core.getExerciseHeatmap(id);
    if (!hm) return;
    const firstPrimary =
      hm.exercise.muscles.find((m) => m.role === 'primary') || hm.exercise.muscles[0];
    let nextSelection = this.data.selection;
    if (firstPrimary) {
      const m = core.getDetailedMuscleById(firstPrimary.muscleId);
      this.ensureViewVisible(m.views);
      nextSelection =
        this.data.mode === 'simple'
          ? { mode: 'simple', id: m.groupId }
          : { mode: 'detailed', id: m.id };
    }
    this.setData({ heatmapExerciseId: id, selection: nextSelection });
    this.resetSelectionTransientState();
    this.recomputeView();
    wx.pageScrollTo({ selector: '#body-map-anchor', duration: 260 });
  },

  // BodyMap Events
  onBodyViewChange(e) {
    const next = e.detail && e.detail.view;
    if (next && next !== this.data.view) {
      this.setData({ view: next });
    }
  },

  selectSimpleById(id) {
    this.setData({ mode: 'simple', selection: { mode: 'simple', id } });
    this.ensureViewVisible(core.getSimpleGroupById(id).views);
    this.resetSelectionTransientState();
    this.recomputeView();
  },

  selectDetailedById(id) {
    this.setData({ mode: 'detailed', selection: { mode: 'detailed', id } });
    this.ensureViewVisible(core.getDetailedMuscleById(id).views);
    this.resetSelectionTransientState();
    this.recomputeView();
  },

  onSelectSimple(e) {
    const id = e.detail && e.detail.id;
    if (id) this.selectSimpleById(id);
  },

  onSelectDetailed(e) {
    const id = e.detail && e.detail.id;
    if (id) this.selectDetailedById(id);
  },

  onClearHeatmap() {
    if (this.data.heatmapExerciseId !== null) {
      this.setData({ heatmapExerciseId: null });
      this.recomputeView();
    }
  },

  onJumpToDetail() {
    wx.pageScrollTo({ selector: '#detail-anchor', duration: 280 });
  },

  onJumpToSources() {
    wx.pageScrollTo({ selector: '#sources-anchor', duration: 280 });
  },

  onCopySourceUrl(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) return;
    wx.setClipboardData({
      data: url,
      success() {
        wx.showToast({
          title: '已复制参考链接',
          icon: 'success',
          duration: 1800,
        });
      },
      fail() {
        wx.showToast({
          title: '可长按上方链接复制',
          icon: 'none',
          duration: 2200,
        });
      },
    });
  },

  // Detail Hero Jumps
  onJumpToParentGroup(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    this.setData({ heatmapExerciseId: null });
    this.selectSimpleById(id);
  },

  onDrillDownMuscle(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    this.setData({ heatmapExerciseId: null });
    this.selectDetailedById(id);
  },

  // Tabs & Filters
  onSwitchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab && tab !== this.data.activeTab) {
      this.setData({ activeTab: tab });
    }
  },

  onSetEquipment(e) {
    const value = e.currentTarget.dataset.value;
    if (value && value !== this.data.filterEquipment) {
      this.setData({ filterEquipment: value, showAllBest: false, showAllRelated: false });
      this.recomputeView();
    }
  },

  onSetMechanics(e) {
    const value = e.currentTarget.dataset.value;
    if (value && value !== this.data.filterMechanics) {
      this.setData({ filterMechanics: value, showAllBest: false, showAllRelated: false });
      this.recomputeView();
    }
  },

  onSetRelatedRole(e) {
    const value = e.currentTarget.dataset.value;
    if (value && value !== this.data.relatedRoleFilter) {
      this.setData({ relatedRoleFilter: value, showAllRelated: false });
      this.recomputeView();
    }
  },

  onToggleShowAllBest() {
    this.setData({ showAllBest: !this.data.showAllBest });
    this.recomputeView();
  },

  onToggleShowAllRelated() {
    this.setData({ showAllRelated: !this.data.showAllRelated });
    this.recomputeView();
  },

  // Exercise Card Actions
  onToggleHeatmap(e) {
    const exerciseId = e.currentTarget.dataset.id;
    if (!exerciseId) return;
    if (this.data.heatmapExerciseId === exerciseId) {
      this.setData({ heatmapExerciseId: null });
      this.recomputeView();
      return;
    }
    const hm = core.getExerciseHeatmap(exerciseId);
    if (hm) {
      const primaryViews = [];
      hm.exercise.muscles.forEach((m) => {
        if (m.role === 'primary') {
          core.getDetailedMuscleById(m.muscleId).views.forEach((v) => {
            if (!primaryViews.includes(v)) primaryViews.push(v);
          });
        }
      });
      if (primaryViews.length > 0) this.ensureViewVisible(primaryViews);
    }
    this.setData({ heatmapExerciseId: exerciseId });
    this.recomputeView();
    wx.pageScrollTo({ selector: '#body-map-anchor', duration: 280 });
  },

  onTogglePose(e) {
    const key = e.currentTarget.dataset.key;
    if (!key) return;
    const isBestFirst = this.data.bestCards[0] && this.data.bestCards[0].cardKey === key;
    const currentlyOpen = key in this._poseOpenMap ? Boolean(this._poseOpenMap[key]) : Boolean(isBestFirst);
    this._poseOpenMap[key] = !currentlyOpen;
    this.recomputeView();
  },

  onToggleExpand(e) {
    const key = e.currentTarget.dataset.key;
    if (!key) return;
    this._expandedMap[key] = !this._expandedMap[key];
    this.recomputeView();
  },

  onExplainScore(e) {
    const score = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.score : '';
    const scorePrefix = score ? `当前动作评分 ${score} 分。` : '';
    if (typeof wx.showModal === 'function') {
      wx.showModal({
        title: '目标刺激度说明（0–100分）',
        content: `${scorePrefix}衡量该动作对当前选中肌群的刺激优先级与发力占比，分数越高越适合作为主攻动作；仅作通用训练科普参考。`,
        showCancel: false,
        confirmText: '知道了',
      });
    } else {
      wx.showToast({
        title: '目标刺激度：越高越适合主攻该肌群',
        icon: 'none',
        duration: 2400,
      });
    }
  },

  onCopyVideoQuery(e) {
    const query = e.currentTarget.dataset.query;
    const key = e.currentTarget.dataset.key;
    if (!query) return;
    wx.setClipboardData({
      data: query,
      success() {
        wx.showToast({
          title: '已复制B站搜索词',
          icon: 'success',
          duration: 1800,
        });
      },
      fail: () => {
        // Fallback when privacy scope is not yet declared: reveal selectable text in card
        if (key) {
          this._expandedMap[key] = true;
          this.recomputeView();
        }
        wx.showToast({
          title: '可长按下方搜索词复制',
          icon: 'none',
          duration: 2200,
        });
      },
    });
  },

  // Tab 2 Joint Action Tag Jump
  onTapJointTag(e) {
    const { kind, targetmode, targetid } = e.currentTarget.dataset;
    if (kind !== 'linked' || !targetid) return;
    this.setData({ heatmapExerciseId: null });
    if (targetmode === 'simple') {
      this.selectSimpleById(targetid);
    } else {
      this.selectDetailedById(targetid);
    }
  },
});
