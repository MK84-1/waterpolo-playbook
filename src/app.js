import { DEFAULT_ROSTERS, FORMATION_PRESETS } from './data/formations.js';
import { STARTER_PLAYS } from './data/starterPlays.js';
import { createPoolCanvas } from './components/poolCanvas.js';
import { renderTopBar } from './components/topBar.js';
import { renderToolDock } from './components/toolDock.js';
import { renderTimelineBar } from './components/timelineBar.js';
import { renderPlaybookDrawer } from './components/playbookDrawer.js';
import { interpolatePhase } from './utils/geometry.js';
import {
  exportPlaybookJson,
  loadPlays,
  loadRosters,
  openPrintablePlaySheet,
  parsePlaybookJson,
  savePlays,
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
  statusToast: null
};

let playbackProgress = 0; // 0..1 interpolation between phase i and i+1
let playbackRafId = null;
let lastAnimTs = 0;
let toastTimerId = null;

const dom = {
  topBar: document.getElementById('topbar-root'),
  toolDock: document.getElementById('tooldock-root'),
  poolCanvas: document.getElementById('poolcanvas-root'),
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
  renderTopBar(dom.topBar, snapshot, actions);
  renderToolDock(dom.toolDock, snapshot, actions);
  renderCanvasOnly(snapshot);
  renderTimelineBar(dom.timeline, snapshot, actions);
  renderPlaybookDrawer(dom.drawer, snapshot, actions);
}

function startPlaybackLoop() {
  const play = getActivePlay();
  if (!play || play.phases.length <= 1) {
    showToast('Add at least 2 phases to animate a play.');
    return;
  }

  if (state.activePhaseIndex >= play.phases.length - 1 && !state.loopPlayback) {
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
    const phaseDuration = Math.max(700, Number(currentPhase?.durationMs || 2200));
    playbackProgress += (dt * state.playbackSpeed) / phaseDuration;

    if (playbackProgress >= 1) {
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
    const res = openPrintablePlaySheet(play, state.rosters);
    if (res && !res.ok) {
      showToast(res.message || 'Pop-up blocked: allow pop-ups to print the play sheet.');
    }
  },

  onSaveNewPlay(title, category, situation) {
    const current = getActivePlay();
    const clonedPhases = current ? cloneData(current.phases) : [FORMATION_PRESETS[0].createPhase(state.rosters)];
    const newPlay = {
      id: uid('play'),
      title: title.trim(),
      category: category || '6v6 Offense',
      situation: situation || category || '6v6',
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
      phase.drawings.pop();
      play.updatedAt = new Date().toISOString();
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
      persistAllPlays();
    }
    renderAll();
  },

  onToggleOrientation() {
    state.orientation = state.orientation === 'horizontal' ? 'vertical' : 'horizontal';
    const play = getActivePlay();
    if (play) {
      play.defaultOrientation = state.orientation;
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
      defaultView: preset.recommendedView || 'half',
      defaultOrientation: state.orientation,
      pinnedToQuickDeck: false,
      tags: [preset.id],
      summary: preset.description,
      phases: [{ ...freshPhase, id: uid('phase'), name: '1. Setup' }],
      updatedAt: new Date().toISOString()
    };
    state.plays.unshift(customPlay);
    state.activePlayId = customPlay.id;
    state.activePhaseIndex = 0;
    state.view = preset.recommendedView || 'half';
    state.telestratorStrokes = [];
    persistAllPlays();
    showToast(`Loaded "${preset.shortLabel}" preset — drag caps & click + Phase to animate.`);
    renderAll();
  },

  onTogglePlay() {
    if (state.isPlaying) {
      stopPlayback();
      renderAll();
    } else {
      startPlaybackLoop();
    }
  },

  onSelectPhase(index) {
    const play = getActivePlay();
    if (!play) return;
    stopPlayback();
    state.activePhaseIndex = Math.max(0, Math.min(index, play.phases.length - 1));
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
    cloned.coachingCues = 'Drag caps/ball to their next positions and add arrows for this phase.';
    play.phases.splice(state.activePhaseIndex + 1, 0, cloned);
    state.activePhaseIndex += 1;
    play.updatedAt = new Date().toISOString();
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
    play.updatedAt = new Date().toISOString();
    persistAllPlays();
    renderAll();
  },

  onDeletePhase(index) {
    const play = getActivePlay();
    if (!play || play.phases.length <= 1) return;
    stopPlayback();
    play.phases.splice(index, 1);
    state.activePhaseIndex = Math.max(0, Math.min(state.activePhaseIndex, play.phases.length - 1));
    play.updatedAt = new Date().toISOString();
    persistAllPlays();
    renderAll();
  },

  onRenamePhase(index, name) {
    const play = getActivePlay();
    if (!play || !play.phases[index]) return;
    play.phases[index].name = name;
    play.updatedAt = new Date().toISOString();
    persistAllPlays();
  },

  onUpdateCoachingCues(index, text) {
    const play = getActivePlay();
    if (!play || !play.phases[index]) return;
    play.phases[index].coachingCues = text;
    play.updatedAt = new Date().toISOString();
    persistAllPlays();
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
    persistAllPlays();
  },

  onMoveBall(x, y, holderTokenId) {
    const play = getActivePlay();
    const phase = play?.phases?.[state.activePhaseIndex];
    if (!phase) return;
    phase.ball = { x, y, holderTokenId: holderTokenId || null };
    play.updatedAt = new Date().toISOString();
    persistAllPlays();
  },

  onAddDrawing(drawing) {
    const play = getActivePlay();
    const phase = play?.phases?.[state.activePhaseIndex];
    if (!phase) return;
    phase.drawings.push(drawing);
    play.updatedAt = new Date().toISOString();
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
    play.updatedAt = new Date().toISOString();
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
