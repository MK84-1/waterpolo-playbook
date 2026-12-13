import { inferPlayNumberingLayout } from './types/constants.js';
import { DEFAULT_ROSTERS, FORMATION_PRESETS } from './data/formations.js';
import { STARTER_PLAYS } from './data/starterPlays.js';
import { createPoolCanvas } from './components/poolCanvas.js';
import { renderTopBar } from './components/topBar.js';
import { renderToolDock } from './components/toolDock.js';
import { renderTimelineBar } from './components/timelineBar.js';
import { renderMovementInspector } from './components/movementInspector.js';
import { renderPlaybookDrawer } from './components/playbookDrawer.js';
import { extractStepMovements, interpolatePhase } from './utils/geometry.js';
import {
  exportPlaybookJson,
  loadPlays,
  loadPrefs,
  loadRosters,
  openPrintablePlaySheet,
  parsePlaybookJson,
  savePlays,
  savePrefs,
  saveRosters
} from './utils/storage.js';

function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const initialPlays = loadPlays(STARTER_PLAYS);
const initialRosters = loadRosters(DEFAULT_ROSTERS);
const initialPrefs = loadPrefs();
const firstPlay = initialPlays[0] || STARTER_PLAYS[0];

const state = {
  appMode: 'poolside',
  theme: 'dark',
  plays: initialPlays,
  activePlayId: firstPlay.id,
  activePhaseIndex: 0,
  isPlaying: false,
  playbackSpeed: 1,
  loopPlayback: true,
  view: firstPlay.defaultView || 'half',
  orientation: firstPlay.defaultOrientation || 'vertical',
  labelMode: 'positional',
  numberingSystem: initialPrefs.numberingSystem || 'european',
  showGuides: true,
  showGhostTrails: true,
  activeTool: 'select',
  activeColor: '#fbbf24',
  telestratorStrokes: [],
  rosters: initialRosters,
  presets: FORMATION_PRESETS,
  timers: {
    shotClock: 30,
    shotMax: 30,
    shotRunning: false,
    exclusionClock: 20,
    exclusionRunning: false
  },
  drawerOpen: null,
  drawerSearch: '',
  drawerCategory: 'All',
  inspectorOpen: typeof window !== 'undefined' ? window.innerWidth >= 1240 : false,
  selectedMovementKey: null,
  isolateSelectedMovement: false,
  selectedDrawingId: null,
  isDirty: false,
  saveAsRequested: false,
  statusToast: null
};

let playbackProgress = 0; // 0..1 interpolation between phase i and i+1
let playbackRafId = null;
let singleStepStopPhaseIndex = null;
let lastAnimTs = 0;
let toastTimerId = null;

const dom = {
  workspaceMain: document.querySelector('.workspace-main'),
  topBar: document.getElementById('topbar-root'),
  toolDock: document.getElementById('tooldock-root'),
  poolCanvas: document.getElementById('poolcanvas-root'),
  inspector: document.getElementById('inspector-root'),
  timeline: document.getElementById('timeline-root'),
  drawer: document.getElementById('drawer-root'),
  toast: document.getElementById('toast-root'),
  hud: document.getElementById('playback-hud'),
  hudText: document.getElementById('playback-hud-text')
};

function getActivePlay() {
  let play = state.plays.find((p) => p.id === state.activePlayId);
  if (!play && state.plays.length > 0) {
    play = state.plays[0];
    state.activePlayId = play.id;
  }
  return play;
}

function getStepPair(play, activePhaseIndex) {
  const phases = Array.isArray(play?.phases) ? play.phases : [];
  if (phases.length === 0) {
    return { phases, fromIdx: 0, toIdx: 0, fromPhase: null, toPhase: null };
  }
  if (phases.length === 1) {
    return { phases, fromIdx: 0, toIdx: 0, fromPhase: phases[0], toPhase: phases[0] };
  }
  const activeIdx = Math.max(0, Math.min(activePhaseIndex ?? 0, phases.length - 1));
  const fromIdx = activeIdx === 0 ? 0 : activeIdx - 1;
  const toIdx = activeIdx === 0 ? 1 : activeIdx;
  return {
    phases,
    fromIdx,
    toIdx,
    fromPhase: phases[fromIdx],
    toPhase: phases[toIdx]
  };
}

function showToast(message) {
  state.statusToast = message;
  if (dom.toast) {
    dom.toast.textContent = message;
    dom.toast.hidden = false;
  }
  if (toastTimerId) clearTimeout(toastTimerId);
  toastTimerId = setTimeout(() => {
    state.statusToast = null;
    if (dom.toast) dom.toast.hidden = true;
  }, 3000);
}

function persistAllPlays() {
  savePlays(state.plays);
}

function syncBodyAttributes() {
  document.body.dataset.mode = state.appMode;
  document.body.dataset.theme = state.theme;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', state.theme === 'daylight' ? '#e2e8f0' : '#061325');
  }
}

function stopPlayback() {
  state.isPlaying = false;
  playbackProgress = 0;
  singleStepStopPhaseIndex = null;
  if (playbackRafId) {
    cancelAnimationFrame(playbackRafId);
    playbackRafId = null;
  }
  if (dom.hud) dom.hud.hidden = true;
}

function getRenderStateSnapshot() {
  const activePlay = getActivePlay();
  const phases = activePlay?.phases || [];
  const safeIdx = Math.max(0, Math.min(state.activePhaseIndex, Math.max(0, phases.length - 1)));
  state.activePhaseIndex = safeIdx;
  const currentPhase = phases[safeIdx] || null;
  const prevPhase = safeIdx > 0 ? phases[safeIdx - 1] : null;
  const nextPhase = safeIdx < phases.length - 1 ? phases[safeIdx + 1] : (state.loopPlayback ? phases[0] : null);
  const { fromPhase: movementFromPhase, toPhase: movementToPhase } = getStepPair(activePlay, safeIdx);
  const numberingLayout = inferPlayNumberingLayout(activePlay);

  let stepMovementCount = 0;
  if (phases.length > 1 && movementFromPhase && movementToPhase) {
    const extracted = extractStepMovements(
      movementFromPhase,
      movementToPhase,
      state.rosters,
      state.labelMode,
      state.numberingSystem,
      numberingLayout
    );
    stepMovementCount = extracted.tokenMovements.length + (extracted.ballMovement ? 1 : 0);
  }

  let interpolatedTokens = currentPhase?.tokens || [];
  let interpolatedBall = currentPhase?.ball || { x: 50, y: 25, holderTokenId: null };

  if (state.isPlaying && currentPhase && nextPhase) {
    const interp = interpolatePhase(currentPhase, nextPhase, playbackProgress);
    interpolatedTokens = interp.tokens;
    interpolatedBall = interp.ball;
  }

  return {
    ...state,
    activePlay,
    phase: currentPhase,
    prevPhase,
    movementFromPhase,
    movementToPhase,
    stepMovementCount,
    numberingLayout,
    interpolatedTokens,
    interpolatedBall
  };
}

let poolCanvasController = null;

function renderCanvasOnly(snapshot = getRenderStateSnapshot()) {
  if (!poolCanvasController) return;
  poolCanvasController.render(snapshot);
  if (dom.hud && dom.hudText) {
    if (snapshot.isPlaying && snapshot.phase) {
      dom.hud.hidden = false;
      dom.hudText.textContent = `Playing · ${snapshot.phase.name}`;
    } else {
      dom.hud.hidden = true;
    }
  }
}

function renderAll() {
  syncBodyAttributes();
  const snapshot = getRenderStateSnapshot();
  if (dom.workspaceMain) {
    dom.workspaceMain.classList.toggle('has-inspector', Boolean(snapshot.inspectorOpen));
  }
  renderTopBar(dom.topBar, snapshot, actions);
  renderToolDock(dom.toolDock, snapshot, actions);
  renderCanvasOnly(snapshot);
  renderMovementInspector(dom.inspector, snapshot, actions);
  renderTimelineBar(dom.timeline, snapshot, actions);
  renderPlaybookDrawer(dom.drawer, snapshot, actions);
}

function startPlaybackLoop() {
  const play = getActivePlay();
  if (!play || play.phases.length <= 1) {
    showToast('Add at least 2 phases to animate a play.');
    return;
  }

  if (singleStepStopPhaseIndex === null && state.activePhaseIndex >= play.phases.length - 1 && !state.loopPlayback) {
    state.activePhaseIndex = 0;
  }

  state.isPlaying = true;
  playbackProgress = 0;
  lastAnimTs = performance.now();
  renderAll();

  const stepFrame = (now) => {
    if (!state.isPlaying) return;
    const activePlay = getActivePlay();
    const phases = activePlay?.phases || [];
    if (phases.length <= 1) {
      stopPlayback();
      renderAll();
      return;
    }

    const dt = Math.min(100, now - lastAnimTs);
    lastAnimTs = now;

    const currentPhase = phases[state.activePhaseIndex];
    const nextPhase =
      state.activePhaseIndex < phases.length - 1
        ? phases[state.activePhaseIndex + 1]
        : (state.loopPlayback ? phases[0] : null);
    const phaseDuration = Math.max(600, Number(nextPhase?.durationMs || currentPhase?.durationMs || 2200));
    playbackProgress += (dt * state.playbackSpeed) / phaseDuration;

    if (playbackProgress >= 1) {
      if (singleStepStopPhaseIndex !== null) {
        state.activePhaseIndex = Math.max(0, Math.min(singleStepStopPhaseIndex, phases.length - 1));
        stopPlayback();
        renderAll();
        return;
      }
      if (state.activePhaseIndex < phases.length - 1) {
        state.activePhaseIndex += 1;
        playbackProgress = 0;
        if (state.activePhaseIndex === phases.length - 1 && !state.loopPlayback) {
          stopPlayback();
          renderAll();
          return;
        }
        renderAll();
      } else if (state.loopPlayback) {
        state.activePhaseIndex = 0;
        playbackProgress = 0;
        renderAll();
      } else {
        stopPlayback();
        renderAll();
        return;
      }
    } else {
      renderCanvasOnly();
    }

    playbackRafId = requestAnimationFrame(stepFrame);
  };

  playbackRafId = requestAnimationFrame(stepFrame);
}

function syncTokensToRosters(play, rosters) {
  const lookup = (team, posNum) =>
    rosters[team]?.find((p) => p.positionNumber === posNum);

  for (const phase of play.phases) {
    for (const tok of phase.tokens) {
      const entry = lookup(tok.team, tok.positionNumber);
      if (entry) {
        tok.capNumber = entry.capNumber;
        tok.name = entry.name;
        tok.isLeftHanded = Boolean(entry.isLeftHanded);
      }
    }
  }
}

const actions = {
  onSetAppMode(mode) {
    state.appMode = mode === 'classroom' ? 'classroom' : 'poolside';
    if (state.appMode === 'classroom' && state.theme === 'daylight') {
      state.theme = 'dark';
    }
    renderAll();
  },

  onToggleTheme() {
    state.theme = state.theme === 'dark' ? 'daylight' : 'dark';
    renderAll();
  },

  onSelectPlay(playId) {
    const found = state.plays.find((p) => p.id === playId);
    if (!found) return;
    stopPlayback();
    state.activePlayId = found.id;
    state.activePhaseIndex = 0;
    state.view = found.defaultView || 'half';
    state.orientation = found.defaultOrientation || 'vertical';
    state.telestratorStrokes = [];
    state.selectedMovementKey = null;
    state.isolateSelectedMovement = false;
    state.selectedDrawingId = null;
    state.isDirty = false;
    renderAll();
  },

  onTogglePinPlay(playId) {
    const found = state.plays.find((p) => p.id === playId);
    if (!found) return;
    found.pinnedToQuickDeck = !found.pinnedToQuickDeck;
    found.updatedAt = new Date().toISOString();
    persistAllPlays();
    renderAll();
  },

  onOpenDrawer(which) {
    state.drawerOpen = which || null;
    renderAll();
  },

  onPrintPlay() {
    const play = getActivePlay();
    if (!play) return;
    const res = openPrintablePlaySheet(
      play,
      state.rosters,
      state.numberingSystem,
      inferPlayNumberingLayout(play)
    );
    if (res && !res.ok) {
      showToast(res.message || 'Pop-up blocked: allow popups to print the play sheet.');
    }
  },

  onSaveNewPlay(title, category, situation) {
    const current = getActivePlay();
    const clonedPhases = current ? cloneData(current.phases) : [FORMATION_PRESETS[0].createPhase(state.rosters)];
    const inheritedLayout = current
      ? inferPlayNumberingLayout(current)
      : (category === '6v5 Man-Up' || category === '5v6 Man-Down' ? '6v5' : '6v6');
    const newPlay = {
      id: uid('play'),
      title: title.trim(),
      category: category || '6v6 Offense',
      situation: situation || category || '6v6',
      numberingLayout: inheritedLayout,
      defaultView: state.view,
      defaultOrientation: state.orientation,
      pinnedToQuickDeck: true,
      tags: [category.toLowerCase().replace(/\s+/g, '-')],
      summary: clonedPhases[0]?.coachingCues || 'Custom coach tactical play.',
      phases: clonedPhases,
      updatedAt: new Date().toISOString()
    };
    state.plays.unshift(newPlay);
    state.activePlayId = newPlay.id;
    state.activePhaseIndex = 0;
    state.selectedMovementKey = null;
    state.isolateSelectedMovement = false;
    state.selectedDrawingId = null;
    state.isDirty = false;
    state.saveAsRequested = false;
    persistAllPlays();
    showToast(`Saved "${newPlay.title}" & pinned to Quick-Deck.`);
    renderAll();
  },

  onDuplicatePlay(playId) {
    const orig = state.plays.find((p) => p.id === playId);
    if (!orig) return;
    const copy = cloneData(orig);
    copy.id = uid('play');
    copy.title = `${orig.title} (Copy)`;
    copy.pinnedToQuickDeck = false;
    copy.updatedAt = new Date().toISOString();
    state.plays.unshift(copy);
    state.activePlayId = copy.id;
    state.activePhaseIndex = 0;
    state.selectedMovementKey = null;
    state.isolateSelectedMovement = false;
    state.selectedDrawingId = null;
    state.isDirty = false;
    persistAllPlays();
    showToast(`Duplicated "${orig.title}".`);
    renderAll();
  },

  onDeletePlay(playId) {
    if (state.plays.length <= 1) return;
    const idx = state.plays.findIndex((p) => p.id === playId);
    if (idx === -1) return;
    const [removed] = state.plays.splice(idx, 1);
    if (state.activePlayId === removed.id) {
      state.activePlayId = state.plays[0].id;
      state.activePhaseIndex = 0;
      state.selectedMovementKey = null;
      state.isolateSelectedMovement = false;
      state.selectedDrawingId = null;
      state.isDirty = false;
    }
    persistAllPlays();
    showToast(`Deleted "${removed.title}".`);
    renderAll();
  },

  onExportJson() {
    const json = exportPlaybookJson(state.plays, state.rosters);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquatactics-playbook-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported playbook & rosters to JSON.');
  },

  onImportJson(jsonStr) {
    const res = parsePlaybookJson(jsonStr);
    if (!res.ok) {
      showToast(res.error || 'Failed to import JSON playbook.');
      return;
    }
    const existingIds = new Set(state.plays.map((p) => p.id));
    const importedPlays = res.plays.map((p) =>
      existingIds.has(p.id) ? { ...p, id: uid('play') } : p
    );
    state.plays = [...importedPlays, ...state.plays];
    if (res.rosters) {
      state.rosters = res.rosters;
      saveRosters(state.rosters);
    }
    state.activePlayId = importedPlays[0].id;
    state.activePhaseIndex = 0;
    state.selectedMovementKey = null;
    state.isolateSelectedMovement = false;
    state.selectedDrawingId = null;
    state.isDirty = false;
    persistAllPlays();
    showToast(`Imported ${importedPlays.length} play(s).`);
    renderAll();
  },

  onSetDrawerSearch(str) {
    state.drawerSearch = str;
    renderPlaybookDrawer(dom.drawer, getRenderStateSnapshot(), actions);
  },

  onSetDrawerCategory(cat) {
    state.drawerCategory = cat;
    renderPlaybookDrawer(dom.drawer, getRenderStateSnapshot(), actions);
  },

  onUpdateRosters(nextRosters) {
    state.rosters = nextRosters;
    saveRosters(nextRosters);
    for (const play of state.plays) {
      syncTokensToRosters(play, nextRosters);
    }
    persistAllPlays();
    showToast('Updated team rosters and cap numbers.');
    renderAll();
  },

  onSelectTool(tool) {
    state.activeTool = tool;
    renderAll();
  },

  onSelectColor(hex) {
    state.activeColor = hex;
    if (state.activeTool === 'select' || state.activeTool === 'eraser' || state.activeTool === 'laser') {
      state.activeTool = 'swim';
    }
    renderAll();
  },

  onUndoDrawing() {
    if (state.telestratorStrokes.length > 0) {
      state.telestratorStrokes.pop();
      renderAll();
      return;
    }
    const play = getActivePlay();
    const phase = play?.phases?.[state.activePhaseIndex];
    if (phase && phase.drawings.length > 0) {
      const removed = phase.drawings.pop();
      if (removed && state.selectedDrawingId === removed.id) {
        state.selectedDrawingId = null;
      }
      play.updatedAt = new Date().toISOString();
      state.isDirty = true;
      persistAllPlays();
      renderAll();
    }
  },

  onClearTelestrator() {
    if (state.telestratorStrokes.length === 0) return;
    state.telestratorStrokes = [];
    renderAll();
  },

  onSetView(view) {
    state.view = view === 'full' ? 'full' : 'half';
    const play = getActivePlay();
    if (play) {
      play.defaultView = state.view;
      state.isDirty = true;
      persistAllPlays();
    }
    renderAll();
  },

  onToggleOrientation() {
    state.orientation = state.orientation === 'horizontal' ? 'vertical' : 'horizontal';
    const play = getActivePlay();
    if (play) {
      play.defaultOrientation = state.orientation;
      state.isDirty = true;
      persistAllPlays();
    }
    renderAll();
  },

  onToggleGuides() {
    state.showGuides = !state.showGuides;
    renderAll();
  },

  onToggleGhostTrails() {
    state.showGhostTrails = !state.showGhostTrails;
    renderAll();
  },

  onCycleLabelMode() {
    const order = ['positional', 'cap_roster', 'ox'];
    const nextIdx = (order.indexOf(state.labelMode) + 1) % order.length;
    state.labelMode = order[nextIdx];
    renderAll();
  },

  onSetNumberingSystem(system) {
    state.numberingSystem = system === 'american' ? 'american' : 'european';
    savePrefs({ numberingSystem: state.numberingSystem });
    showToast(
      `Numbering set to ${state.numberingSystem === 'american' ? 'American (1–6 L→R)' : 'European (1–6 R→L)'}.`
    );
    renderAll();
  },

  onSetNumberingLayout(layout) {
    const play = getActivePlay();
    if (!play) return;
    const nextLayout = layout === '6v5' ? '6v5' : '6v6';
    play.numberingLayout = nextLayout;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    showToast(
      nextLayout === '6v5'
        ? 'Numbering layout set to 6v5 Man-Up (1–4 front, 5–6 outside).'
        : 'Numbering layout set to 6v6 Umbrella (1–5 perimeter, 6 center).'
    );
    renderAll();
  },

  onRenameActivePlay(title) {
    const play = getActivePlay();
    if (!play) return;
    const cleaned = String(title ?? '').trim();
    if (!cleaned) return;
    if (play.title !== cleaned) {
      play.title = cleaned;
      play.updatedAt = new Date().toISOString();
      state.isDirty = true;
      persistAllPlays();
      renderTopBar(dom.topBar, getRenderStateSnapshot(), actions);
      if (state.drawerOpen === 'library') {
        renderPlaybookDrawer(dom.drawer, getRenderStateSnapshot(), actions);
      }
    }
  },

  onExplicitSavePlay() {
    const play = getActivePlay();
    if (!play) return;
    const titleInput = dom.topBar?.querySelector('[data-role="play-title-input"]');
    const typedTitle = titleInput?.value?.trim();
    if (typedTitle) {
      play.title = typedTitle;
    } else if (!play.title || !play.title.trim()) {
      play.title = 'Untitled Play';
    }
    play.updatedAt = new Date().toISOString();
    persistAllPlays();
    state.isDirty = false;
    showToast(`Saved "${play.title}".`);
    renderAll();
  },

  onOpenSaveAs() {
    state.saveAsRequested = true;
    state.drawerOpen = 'library';
    renderAll();
  },

  onClearSaveAsFlag() {
    state.saveAsRequested = false;
  },

  onApplyPreset(presetId) {
    const preset = FORMATION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    stopPlayback();
    const freshPhase = preset.createPhase(state.rosters);
    const customPlay = {
      id: uid('play'),
      title: preset.name,
      category: preset.situation.includes('6v5')
        ? '6v5 Man-Up'
        : preset.situation.includes('5v6')
          ? '5v6 Man-Down'
          : preset.situation.includes('Counter')
            ? 'Counter-Attack'
            : preset.situation.includes('Drill')
              ? 'Drills'
              : '6v6 Offense',
      situation: preset.situation,
      numberingLayout: preset.numberingLayout || '6v6',
      defaultView: preset.recommendedView || 'half',
      defaultOrientation: state.orientation,
      pinnedToQuickDeck: false,
      tags: [preset.id],
      summary: preset.description,
      phases: [{ ...freshPhase, id: uid('phase'), name: '1. Setup', movementTimings: {} }],
      updatedAt: new Date().toISOString()
    };
    state.plays.unshift(customPlay);
    state.activePlayId = customPlay.id;
    state.activePhaseIndex = 0;
    state.view = preset.recommendedView || 'half';
    state.telestratorStrokes = [];
    state.selectedMovementKey = null;
    state.isolateSelectedMovement = false;
    state.selectedDrawingId = null;
    state.isDirty = false;
    persistAllPlays();
    showToast(`Loaded "${preset.shortLabel}" preset — drag caps & click + Phase to animate.`);
    renderAll();
  },

  onTogglePlay() {
    if (state.isPlaying) {
      stopPlayback();
      renderAll();
    } else {
      singleStepStopPhaseIndex = null;
      startPlaybackLoop();
    }
  },

  onPreviewSingleStep() {
    const play = getActivePlay();
    const phases = play?.phases || [];
    const { fromIdx, toIdx } = getStepPair(play, state.activePhaseIndex);
    if (phases.length <= 1 || fromIdx === toIdx) {
      showToast('Add at least 2 phases to preview a step.');
      return;
    }
    stopPlayback();
    state.activePhaseIndex = fromIdx;
    singleStepStopPhaseIndex = toIdx;
    startPlaybackLoop();
  },

  onSelectPhase(index) {
    const play = getActivePlay();
    if (!play) return;
    stopPlayback();
    state.activePhaseIndex = Math.max(0, Math.min(index, play.phases.length - 1));
    state.selectedMovementKey = null;
    state.selectedDrawingId = null;
    renderAll();
  },

  onStepPhase(delta) {
    const play = getActivePlay();
    if (!play || play.phases.length === 0) return;
    stopPlayback();
    const len = play.phases.length;
    let next = state.activePhaseIndex + delta;
    if (state.loopPlayback) {
      next = (next + len) % len;
    } else {
      next = Math.max(0, Math.min(len - 1, next));
    }
    state.activePhaseIndex = next;
    state.selectedMovementKey = null;
    state.selectedDrawingId = null;
    renderAll();
  },

  onAddPhase() {
    const play = getActivePlay();
    if (!play) return;
    stopPlayback();
    const curr = play.phases[state.activePhaseIndex] || play.phases[0];
    const cloned = cloneData(curr);
    cloned.id = uid('phase');
    cloned.name = `${play.phases.length + 1}. Next Step`;
    cloned.drawings = [];
    cloned.movementTimings = {};
    cloned.coachingCues = 'Drag caps/ball to their next positions and add arrows for this phase.';
    play.phases.splice(state.activePhaseIndex + 1, 0, cloned);
    state.activePhaseIndex += 1;
    state.selectedMovementKey = null;
    state.selectedDrawingId = null;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderAll();
  },

  onDuplicatePhase() {
    const play = getActivePlay();
    if (!play) return;
    stopPlayback();
    const curr = play.phases[state.activePhaseIndex] || play.phases[0];
    const cloned = cloneData(curr);
    cloned.id = uid('phase');
    cloned.name = `${curr.name} (Copy)`;
    play.phases.splice(state.activePhaseIndex + 1, 0, cloned);
    state.activePhaseIndex += 1;
    state.selectedMovementKey = null;
    state.selectedDrawingId = null;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderAll();
  },

  onDeletePhase(index) {
    const play = getActivePlay();
    if (!play || play.phases.length <= 1) return;
    stopPlayback();
    play.phases.splice(index, 1);
    state.activePhaseIndex = Math.max(0, Math.min(state.activePhaseIndex, play.phases.length - 1));
    state.selectedMovementKey = null;
    state.selectedDrawingId = null;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderAll();
  },

  onRenamePhase(index, name) {
    const play = getActivePlay();
    if (!play || !play.phases[index]) return;
    play.phases[index].name = name;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderTopBar(dom.topBar, getRenderStateSnapshot(), actions);
    renderMovementInspector(dom.inspector, getRenderStateSnapshot(), actions);
  },

  onUpdateCoachingCues(index, text) {
    const play = getActivePlay();
    if (!play || !play.phases[index]) return;
    play.phases[index].coachingCues = text;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderTopBar(dom.topBar, getRenderStateSnapshot(), actions);
  },

  onToggleInspector(forceBool) {
    state.inspectorOpen = typeof forceBool === 'boolean' ? forceBool : !state.inspectorOpen;
    renderAll();
  },

  onSelectMovement(key) {
    state.selectedMovementKey = state.selectedMovementKey === key ? null : (key || null);
    renderAll();
  },

  onToggleIsolateMovement() {
    state.isolateSelectedMovement = !state.isolateSelectedMovement;
    renderAll();
  },

  onUpdateStepDuration(deltaMs) {
    const play = getActivePlay();
    const { phases, toPhase } = getStepPair(play, state.activePhaseIndex);
    if (!play || !toPhase || phases.length <= 1) return;
    const curr = Number(toPhase.durationMs || 2200);
    toPhase.durationMs = Math.max(600, Math.min(8000, curr + Number(deltaMs || 0)));
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderAll();
  },

  onUpdateMovementTiming(key, startPct, endPct) {
    const play = getActivePlay();
    const { toPhase } = getStepPair(play, state.activePhaseIndex);
    if (!play || !toPhase || !key) return;
    const s = Math.max(0, Math.min(95, Math.round(Number(startPct ?? 0))));
    const e = Math.max(s + 5, Math.min(100, Math.round(Number(endPct ?? 100))));
    if (!toPhase.movementTimings || typeof toPhase.movementTimings !== 'object') {
      toPhase.movementTimings = {};
    }
    if (s === 0 && e === 100) {
      delete toPhase.movementTimings[key];
    } else {
      toPhase.movementTimings[key] = { startPct: s, endPct: e };
    }
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();

    const activeEl = document.activeElement;
    const draggingSlider =
      dom.inspector &&
      activeEl &&
      dom.inspector.contains(activeEl) &&
      activeEl.matches('[data-timing-input]');

    if (draggingSlider) {
      const row = activeEl.closest('.mi-row');
      if (row) {
        const fill = row.querySelector('.mi-gantt-fill');
        if (fill) {
          fill.style.left = `${s}%`;
          fill.style.width = `${Math.max(5, e - s)}%`;
        }
        const labels = row.querySelectorAll('.mi-slider-label strong');
        if (labels[0]) labels[0].textContent = `${s}%`;
        if (labels[1]) labels[1].textContent = `${e}%`;
        const sub = row.querySelector('.mi-row-sub');
        if (sub) {
          sub.textContent = sub.textContent.replace(/\d+%\s*–\s*\d+%/, `${s}% – ${e}%`);
        }
      }
      renderTopBar(dom.topBar, getRenderStateSnapshot(), actions);
    } else {
      renderAll();
    }
  },

  onRevertMovement(key) {
    const play = getActivePlay();
    const { phases, fromIdx, toIdx, fromPhase, toPhase } = getStepPair(play, state.activePhaseIndex);
    if (!play || phases.length <= 1 || !fromPhase || !toPhase || fromIdx === toIdx || !key) return;

    if (key === 'ball') {
      toPhase.ball = cloneData(fromPhase.ball);
    } else {
      const srcTok = fromPhase.tokens?.find((t) => t.id === key);
      const dstTok = toPhase.tokens?.find((t) => t.id === key);
      if (!srcTok || !dstTok) return;
      dstTok.x = srcTok.x;
      dstTok.y = srcTok.y;
      dstTok.isExcluded = Boolean(srcTok.isExcluded);
      if (toPhase.ball?.holderTokenId === key) {
        toPhase.ball.x = dstTok.x;
        toPhase.ball.y = dstTok.y;
      }
    }

    if (toPhase.movementTimings) {
      delete toPhase.movementTimings[key];
    }
    state.selectedMovementKey = null;
    state.isolateSelectedMovement = false;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    showToast('Reverted movement in this step.');
    renderAll();
  },

  onMoveMovementToStep(key, dir) {
    const play = getActivePlay();
    const { phases, fromIdx, toIdx, fromPhase, toPhase } = getStepPair(play, state.activePhaseIndex);
    if (!play || phases.length <= 1 || !fromPhase || !toPhase || fromIdx === toIdx || !key) return;

    const timingCopy = toPhase.movementTimings?.[key] ? { ...toPhase.movementTimings[key] } : null;

    if (dir < 0) {
      if (fromIdx <= 0) return;
      if (key === 'ball') {
        fromPhase.ball = cloneData(toPhase.ball);
      } else {
        const srcTok = fromPhase.tokens?.find((t) => t.id === key);
        const dstTok = toPhase.tokens?.find((t) => t.id === key);
        if (!srcTok || !dstTok) return;
        srcTok.x = dstTok.x;
        srcTok.y = dstTok.y;
        srcTok.isExcluded = Boolean(dstTok.isExcluded);
        if (fromPhase.ball?.holderTokenId === key) {
          fromPhase.ball.x = srcTok.x;
          fromPhase.ball.y = srcTok.y;
        }
      }
      if (timingCopy) {
        fromPhase.movementTimings = fromPhase.movementTimings || {};
        fromPhase.movementTimings[key] = timingCopy;
      }
      if (toPhase.movementTimings) {
        delete toPhase.movementTimings[key];
      }
      state.activePhaseIndex = fromIdx;
      state.selectedMovementKey = key;
      play.updatedAt = new Date().toISOString();
      state.isDirty = true;
      persistAllPlays();
      showToast('Moved movement into previous step.');
      renderAll();
      return;
    }

    // Move into next step (creating a new trailing phase if needed)
    let targetIdx = toIdx + 1;
    if (toIdx >= phases.length - 1) {
      const appended = cloneData(toPhase);
      appended.id = uid('phase');
      appended.name = `${phases.length + 1}. Next Step`;
      appended.drawings = [];
      appended.movementTimings = {};
      phases.splice(toIdx + 1, 0, appended);
      targetIdx = toIdx + 1;
    }

    if (key === 'ball') {
      toPhase.ball = cloneData(fromPhase.ball);
    } else {
      const srcTok = fromPhase.tokens?.find((t) => t.id === key);
      const dstTok = toPhase.tokens?.find((t) => t.id === key);
      if (!srcTok || !dstTok) return;
      dstTok.x = srcTok.x;
      dstTok.y = srcTok.y;
      dstTok.isExcluded = Boolean(srcTok.isExcluded);
      if (toPhase.ball?.holderTokenId === key) {
        toPhase.ball.x = dstTok.x;
        toPhase.ball.y = dstTok.y;
      }
    }

    if (timingCopy) {
      phases[targetIdx].movementTimings = phases[targetIdx].movementTimings || {};
      phases[targetIdx].movementTimings[key] = timingCopy;
    }
    if (toPhase.movementTimings) {
      delete toPhase.movementTimings[key];
    }

    state.activePhaseIndex = targetIdx;
    state.selectedMovementKey = key;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    showToast('Moved movement into next step.');
    renderAll();
  },

  onSplitMovementToNewStep(key) {
    const play = getActivePlay();
    const { phases, fromIdx, toIdx, fromPhase, toPhase } = getStepPair(play, state.activePhaseIndex);
    if (!play || phases.length <= 1 || !fromPhase || !toPhase || fromIdx === toIdx || !key) return;

    const splitPhase = cloneData(toPhase);
    splitPhase.id = uid('phase');
    splitPhase.name = `${toIdx + 1}b. Split Step`;
    splitPhase.drawings = [];

    if (key === 'ball') {
      splitPhase.ball = cloneData(fromPhase.ball);
    } else {
      const srcTok = fromPhase.tokens?.find((t) => t.id === key);
      const splitTok = splitPhase.tokens?.find((t) => t.id === key);
      if (!srcTok || !splitTok) return;
      splitTok.x = srcTok.x;
      splitTok.y = srcTok.y;
      splitTok.isExcluded = Boolean(srcTok.isExcluded);
      if (splitPhase.ball?.holderTokenId === key) {
        splitPhase.ball.x = splitTok.x;
        splitPhase.ball.y = splitTok.y;
      }
    }

    const timingCopy = toPhase.movementTimings?.[key] ? { ...toPhase.movementTimings[key] } : null;
    if (splitPhase.movementTimings) {
      delete splitPhase.movementTimings[key];
    }
    toPhase.movementTimings = timingCopy ? { [key]: timingCopy } : {};

    phases.splice(toIdx, 0, splitPhase);
    state.activePhaseIndex = toIdx + 1;
    state.selectedMovementKey = key;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    showToast('Split movement into its own new step.');
    renderAll();
  },

  onSelectDrawing(drawingId) {
    state.selectedDrawingId = state.selectedDrawingId === drawingId ? null : (drawingId || null);
    renderAll();
  },

  onRemovePhaseDrawing(drawingId) {
    const play = getActivePlay();
    const phase = play?.phases?.[state.activePhaseIndex];
    if (!play || !phase) return;
    phase.drawings = (phase.drawings || []).filter((d) => d.id !== drawingId);
    if (state.selectedDrawingId === drawingId) {
      state.selectedDrawingId = null;
    }
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderAll();
  },

  onMoveDrawingToStep(drawingId, dir) {
    const play = getActivePlay();
    const phases = play?.phases || [];
    const fromIdx = state.activePhaseIndex;
    const toIdx = fromIdx + (dir < 0 ? -1 : 1);
    if (!play || toIdx < 0 || toIdx >= phases.length) return;
    const srcDrawings = phases[fromIdx]?.drawings || [];
    const dIdx = srcDrawings.findIndex((d) => d.id === drawingId);
    if (dIdx === -1) return;
    const [drawing] = srcDrawings.splice(dIdx, 1);
    phases[toIdx].drawings = phases[toIdx].drawings || [];
    phases[toIdx].drawings.push(drawing);
    state.activePhaseIndex = toIdx;
    state.selectedDrawingId = drawing.id;
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    showToast(`Moved tactical arrow to Phase ${toIdx + 1}.`);
    renderAll();
  },

  onSetSpeed(speed) {
    if ([0.5, 1, 2].includes(speed)) {
      state.playbackSpeed = speed;
      renderTimelineBar(dom.timeline, getRenderStateSnapshot(), actions);
    }
  },

  onToggleLoop() {
    state.loopPlayback = !state.loopPlayback;
    renderTimelineBar(dom.timeline, getRenderStateSnapshot(), actions);
  },

  onTimerAction(kind) {
    const t = state.timers;
    if (kind === 'shot-toggle') {
      if (t.shotClock <= 0) t.shotClock = t.shotMax;
      t.shotRunning = !t.shotRunning;
    } else if (kind === 'shot-30') {
      t.shotMax = 30;
      t.shotClock = 30;
    } else if (kind === 'shot-20') {
      t.shotMax = 20;
      t.shotClock = 20;
    } else if (kind === 'excl-toggle') {
      if (t.exclusionClock <= 0) t.exclusionClock = 20;
      t.exclusionRunning = !t.exclusionRunning;
    } else if (kind === 'excl-reset') {
      t.exclusionClock = 20;
      t.exclusionRunning = false;
    }
    renderTopBar(dom.topBar, getRenderStateSnapshot(), actions);
  }
};

// Initialize Pool Canvas
poolCanvasController = createPoolCanvas(dom.poolCanvas, {
  onMoveToken(tokenId, x, y) {
    const play = getActivePlay();
    const phase = play?.phases?.[state.activePhaseIndex];
    if (!phase) return;
    const tok = phase.tokens.find((t) => t.id === tokenId);
    if (!tok) return;
    tok.x = x;
    tok.y = y;
    if (phase.ball?.holderTokenId === tokenId) {
      phase.ball.x = x;
      phase.ball.y = y;
    }
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    const snapshot = getRenderStateSnapshot();
    renderTopBar(dom.topBar, snapshot, actions);
    renderTimelineBar(dom.timeline, snapshot, actions);
    renderMovementInspector(dom.inspector, snapshot, actions);
  },

  onMoveBall(x, y, holderTokenId) {
    const play = getActivePlay();
    const phase = play?.phases?.[state.activePhaseIndex];
    if (!phase) return;
    phase.ball = { x, y, holderTokenId: holderTokenId || null };
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    const snapshot = getRenderStateSnapshot();
    renderTopBar(dom.topBar, snapshot, actions);
    renderTimelineBar(dom.timeline, snapshot, actions);
    renderMovementInspector(dom.inspector, snapshot, actions);
  },

  onAddDrawing(drawing) {
    const play = getActivePlay();
    const phase = play?.phases?.[state.activePhaseIndex];
    if (!phase) return;
    phase.drawings.push(drawing);
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderAll();
  },

  onAddTelestrator(drawing) {
    state.telestratorStrokes.push(drawing);
    renderAll();
  },

  onRemoveDrawing(drawingId, isTelestrator) {
    if (isTelestrator) {
      state.telestratorStrokes = state.telestratorStrokes.filter((d) => d.id !== drawingId);
      renderAll();
      return;
    }
    const play = getActivePlay();
    const phase = play?.phases?.[state.activePhaseIndex];
    if (!phase) return;
    phase.drawings = phase.drawings.filter((d) => d.id !== drawingId);
    if (state.selectedDrawingId === drawingId) {
      state.selectedDrawingId = null;
    }
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderAll();
  },

  onToggleExcluded(tokenId) {
    const play = getActivePlay();
    const phase = play?.phases?.[state.activePhaseIndex];
    if (!phase) return;
    const tok = phase.tokens.find((t) => t.id === tokenId);
    if (!tok || tok.isGoalie) return;
    tok.isExcluded = !tok.isExcluded;
    if (tok.isExcluded) {
      tok.x = tok.team === 'blue' ? 4 : 96;
      tok.y = tok.team === 'blue' ? 4 : 96;
      if (phase.ball?.holderTokenId === tok.id) {
        phase.ball.holderTokenId = null;
      }
      showToast(`Cap #${tok.capNumber} moved to exclusion box.`);
    } else {
      tok.x = 50;
      tok.y = 22;
      showToast(`Cap #${tok.capNumber} re-entered the pool.`);
    }
    play.updatedAt = new Date().toISOString();
    state.isDirty = true;
    persistAllPlays();
    renderAll();
  }
});

// Live 100ms timer tick for Shot Clock & 20s Exclusion Clock
setInterval(() => {
  const t = state.timers;
  if (!t.shotRunning && !t.exclusionRunning) return;

  if (t.shotRunning) {
    t.shotClock = Math.max(0, Math.round((t.shotClock - 0.1) * 10) / 10);
    if (t.shotClock <= 0) t.shotRunning = false;
  }
  if (t.exclusionRunning) {
    t.exclusionClock = Math.max(0, Math.round((t.exclusionClock - 0.1) * 10) / 10);
    if (t.exclusionClock <= 0) t.exclusionRunning = false;
  }
  renderTopBar(dom.topBar, getRenderStateSnapshot(), actions);
}, 100);

// Presenter Keyboard Shortcuts
window.addEventListener('keydown', (event) => {
  if (event.target && event.target.matches('input, textarea, select')) return;
  if (state.drawerOpen) return;

  if (event.code === 'Space') {
    event.preventDefault();
    actions.onTogglePlay();
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    actions.onStepPhase(-1);
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    actions.onStepPhase(1);
  } else if (event.key === 'c' || event.key === 'C') {
    actions.onClearTelestrator();
  } else if (event.key === 'v' || event.key === 'V') {
    actions.onSelectTool('select');
  } else if (/^[1-6]$/.test(event.key)) {
    const preset = FORMATION_PRESETS[Number(event.key) - 1];
    if (preset) actions.onApplyPreset(preset.id);
  }
});

// Register offline PWA Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Initial Render
renderAll();
