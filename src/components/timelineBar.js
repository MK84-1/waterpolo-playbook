import { getIconSvg } from '../types/constants.js';

let timelineSeq = 0;

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSafePhaseContext(state) {
  const activePlay = state?.activePlay || null;
  const phases = Array.isArray(activePlay?.phases) ? activePlay.phases : [];
  const rawIdx = Number.isInteger(state?.activePhaseIndex) ? state.activePhaseIndex : 0;
  const phaseIndex = phases.length > 0 ? Math.max(0, Math.min(rawIdx, phases.length - 1)) : 0;
  const activePhase = phases[phaseIndex] || null;
  return { activePlay, phases, phaseIndex, activePhase };
}

function ensureTimelineEvents(el) {
  if (el._timelineBound) return;
  el._timelineBound = true;

  el.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action]');
    if (!btn || !el.contains(btn) || btn.disabled) return;

    const { state, actions } = el._ctx || {};
    if (!actions) return;

    const { phases, phaseIndex, activePhase } = getSafePhaseContext(state);
    const action = btn.dataset.action;

    if (action === 'step-back') {
      actions.onStepPhase?.(-1);
    } else if (action === 'toggle-play') {
      actions.onTogglePlay?.();
    } else if (action === 'step-forward') {
      actions.onStepPhase?.(1);
    } else if (action === 'toggle-loop') {
      actions.onToggleLoop?.();
    } else if (action === 'set-speed') {
      actions.onSetSpeed?.(Number(btn.dataset.speed));
    } else if (action === 'select-phase') {
      const idx = Number(btn.dataset.index);
      if (Number.isInteger(idx)) {
        el._renamingIndex = null;
        actions.onSelectPhase?.(idx);
      }
    } else if (action === 'start-rename-phase') {
      const idx = Number(btn.dataset.index);
      if (Number.isInteger(idx) && phases[idx]) {
        el._renamingIndex = idx;
        el._renameOriginalValue = phases[idx].name || '';
        renderTimelineBar(el, state, actions);
        const input = el.querySelector('[data-role="phase-rename-input"]');
        if (input) {
          input.focus();
          input.select();
        }
      }
    } else if (action === 'finish-rename-phase') {
      el._renamingIndex = null;
      renderTimelineBar(el, state, actions);
    } else if (action === 'add-phase') {
      el._renamingIndex = null;
      actions.onAddPhase?.();
    } else if (action === 'duplicate-phase') {
      el._renamingIndex = null;
      actions.onDuplicatePhase?.();
    } else if (action === 'delete-phase') {
      if (phases.length > 1) {
        el._renamingIndex = null;
        actions.onDeletePhase?.(phaseIndex);
      }
    } else if (action === 'toggle-inspector') {
      actions.onToggleInspector?.();
    }
  });

  el.addEventListener('dblclick', (event) => {
    const target = event.target.closest('[data-dbl-rename]');
    if (!target || !el.contains(target)) return;
    const { state, actions } = el._ctx || {};
    const { phases } = getSafePhaseContext(state);
    const idx = Number(target.dataset.dblRename);
    if (!Number.isInteger(idx) || !phases[idx]) return;

    el._renamingIndex = idx;
    el._renameOriginalValue = phases[idx].name || '';
    renderTimelineBar(el, state, actions);
    const input = el.querySelector('[data-role="phase-rename-input"]');
    if (input) {
      input.focus();
      input.select();
    }
  });

  el.addEventListener('input', (event) => {
    const target = event.target;
    const { state, actions } = el._ctx || {};
    if (!actions) return;

    const { phaseIndex } = getSafePhaseContext(state);

    if (target.matches('[data-role="cues-textarea"]')) {
      actions.onUpdateCoachingCues?.(phaseIndex, target.value);
    } else if (target.matches('[data-role="phase-rename-input"]')) {
      const idx = Number(target.dataset.index);
      if (Number.isInteger(idx)) {
        actions.onRenamePhase?.(idx, target.value);
      }
    }
  });

  el.addEventListener('keydown', (event) => {
    const target = event.target;
    if (!target.matches('input, textarea')) return;

    const { state, actions } = el._ctx || {};

    if (target.matches('[data-role="phase-rename-input"]')) {
      if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        el._renamingIndex = null;
        renderTimelineBar(el, state, actions);
        el.querySelector('.phase-pill.is-active .phase-pill-btn')?.focus();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        const idx = Number(target.dataset.index);
        if (Number.isInteger(idx) && typeof el._renameOriginalValue === 'string') {
          actions?.onRenamePhase?.(idx, el._renameOriginalValue);
        }
        el._renamingIndex = null;
        renderTimelineBar(el, state, actions);
        el.querySelector('.phase-pill.is-active .phase-pill-btn')?.focus();
        return;
      }
    }

    // Prevent global presenter hotkeys (Space, arrows, C, 1-6) while typing notes or phase names
    if (event.key !== 'Escape') {
      event.stopPropagation();
    }
  });

  el.addEventListener('focusout', (event) => {
    const target = event.target;
    if (!target.matches('[data-role="phase-rename-input"]')) return;
    const nextFocused = event.relatedTarget;
    if (nextFocused && nextFocused.matches('[data-action="finish-rename-phase"]')) {
      return;
    }
    const { state, actions } = el._ctx || {};
    if (el._renamingIndex !== null && el._renamingIndex !== undefined) {
      el._renamingIndex = null;
      renderTimelineBar(el, state, actions);
    }
  });
}

function buildTimelineShell(el) {
  timelineSeq += 1;
  const textareaId = `aquatactics-cues-${timelineSeq}`;

  el.innerHTML = `
    <div class="timeline-inner">
      <div class="timeline-top-row">
        <div class="playback-controls" role="group" aria-label="Playback Controls" data-role="playback-controls">
          <button type="button" class="tl-btn" data-action="step-back" data-role="step-back" title="Previous Phase (←)" aria-label="Previous Phase">
            ${getIconSvg('skipBack', 17)}
          </button>
          <button type="button" class="tl-play-btn" data-action="toggle-play" data-role="toggle-play" title="Play / Pause Animation (Space)">
            <span class="tl-play-icon" data-role="play-icon">${getIconSvg('play', 18)}</span>
            <span data-role="play-label">Play</span>
          </button>
          <button type="button" class="tl-btn" data-action="step-forward" data-role="step-forward" title="Next Phase (→)" aria-label="Next Phase">
            ${getIconSvg('skipForward', 17)}
          </button>
          <button type="button" class="tl-btn tl-loop-btn" data-action="toggle-loop" data-role="toggle-loop" title="Toggle Loop Playback">
            ${getIconSvg('loop', 15)}
            <span>Loop</span>
          </button>
          <div class="speed-selector segmented-control" role="group" aria-label="Playback Speed">
            <button type="button" class="seg-btn" data-action="set-speed" data-speed="0.5">0.5x</button>
            <button type="button" class="seg-btn" data-action="set-speed" data-speed="1">1x</button>
            <button type="button" class="seg-btn" data-action="set-speed" data-speed="2">2x</button>
          </div>
        </div>

        <div class="phase-strip-wrap" role="region" aria-label="Phase Sequence">
          <div class="phase-pills" data-role="phase-pills"></div>
          <div class="phase-crud-actions" data-role="phase-actions">
            <button type="button" class="tl-btn" data-action="add-phase" title="Add New Phase After Current">
              ${getIconSvg('plus', 14)}
              <span>+ Phase</span>
            </button>
            <button type="button" class="tl-btn" data-action="duplicate-phase" title="Clone Current Phase">
              ${getIconSvg('copy', 14)}
              <span>Clone</span>
            </button>
            <button type="button" class="tl-btn tl-btn-danger" data-action="delete-phase" data-role="delete-phase" title="Delete Current Phase">
              ${getIconSvg('trash', 14)}
              <span>Delete</span>
            </button>
            <button type="button" class="tl-btn tl-inspector-btn" data-action="toggle-inspector" data-role="toggle-inspector" title="Inspect, isolate &amp; time individual movements in this step">
              ${getIconSvg('sliders', 14)}
              <span>Movements</span>
              <span class="tl-count-badge" data-role="inspector-count">0</span>
            </button>
          </div>
        </div>
      </div>

      <div class="timeline-notes-row">
        <div class="coaching-cues-panel">
          <div class="cues-header">
            <label class="cues-label" for="${textareaId}">Coaching Cues &amp; Tactical Notes</label>
            <span class="cues-phase-badge" data-role="cues-phase-badge"></span>
          </div>
          <textarea
            id="${textareaId}"
            class="cues-textarea"
            data-role="cues-textarea"
            rows="2"
            placeholder="Write key reads, timing cues, or halftime notes for this phase..."
          ></textarea>
        </div>

        <div class="classroom-shortcuts-legend" data-role="shortcuts-legend" hidden>
          <span class="legend-heading">${getIconSvg('keyboard', 14)}<span>Presenter Keys:</span></span>
          <span class="shortcut-chip"><kbd>Space</kbd> Play/Pause</span>
          <span class="shortcut-chip"><kbd>←</kbd>/<kbd>→</kbd> Phases</span>
          <span class="shortcut-chip"><kbd>C</kbd> Clear Telestrator</span>
          <span class="shortcut-chip"><kbd>1</kbd>-<kbd>6</kbd> Presets</span>
        </div>
      </div>
    </div>
  `;

  el._phasePillsSig = null;
}

/**
 * Renders playback controls, phase sequence strip, coaching cues textarea, and classroom shortcut legend.
 * Preserves focus and caret position inside the coaching cues textarea and inline phase rename input.
 * @param {HTMLElement} el
 * @param {object} state
 * @param {object} actions
 */
export function renderTimelineBar(el, state, actions) {
  if (!el) return;

  el._ctx = { state: state || {}, actions: actions || {} };
  ensureTimelineEvents(el);

  if (!el.querySelector('.timeline-inner')) {
    buildTimelineShell(el);
  }

  const { activePlay, phases, phaseIndex, activePhase } = getSafePhaseContext(state);
  const isPlaying = Boolean(state?.isPlaying);
  const loopPlayback = Boolean(state?.loopPlayback);
  const playbackSpeed = Number(state?.playbackSpeed || 1);

  // 1. Update playback buttons in-place
  const stepBackBtn = el.querySelector('[data-role="step-back"]');
  const stepForwardBtn = el.querySelector('[data-role="step-forward"]');
  const playBtn = el.querySelector('[data-role="toggle-play"]');
  const playIconEl = el.querySelector('[data-role="play-icon"]');
  const playLabelEl = el.querySelector('[data-role="play-label"]');
  const loopBtn = el.querySelector('[data-role="toggle-loop"]');

  if (stepBackBtn) {
    stepBackBtn.disabled = phases.length <= 1 || (!loopPlayback && phaseIndex <= 0);
  }
  if (stepForwardBtn) {
    stepForwardBtn.disabled = phases.length <= 1 || (!loopPlayback && phaseIndex >= phases.length - 1);
  }
  if (playBtn && playBtn.dataset.renderedPlaying !== String(isPlaying)) {
    playBtn.dataset.renderedPlaying = String(isPlaying);
    playBtn.classList.toggle('is-playing', isPlaying);
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    if (playIconEl) playIconEl.innerHTML = getIconSvg(isPlaying ? 'pause' : 'play', 18);
    if (playLabelEl) playLabelEl.textContent = isPlaying ? 'Pause' : 'Play';
  }
  if (loopBtn) {
    loopBtn.classList.toggle('is-active', loopPlayback);
    loopBtn.setAttribute('aria-pressed', String(loopPlayback));
  }

  el.querySelectorAll('[data-action="set-speed"]').forEach((btn) => {
    const spd = Number(btn.dataset.speed);
    const active = spd === playbackSpeed;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  // 2. Update phase pills (preserving inline rename input focus if active)
  const pillsContainer = el.querySelector('[data-role="phase-pills"]');
  if (el._renamingIndex !== null && el._renamingIndex !== undefined && el._renamingIndex !== phaseIndex) {
    el._renamingIndex = null;
  }

  const activeRenameInput = el.querySelector('[data-role="phase-rename-input"]');
  const isEditingPhaseName = Boolean(
    el._renamingIndex === phaseIndex &&
    activeRenameInput &&
    document.activeElement === activeRenameInput &&
    Number(activeRenameInput.dataset.index) === phaseIndex &&
    el._renderedPhaseCount === phases.length &&
    el._renderedActivePhaseIndex === phaseIndex
  );

  const pillsSig = `${el._renamingIndex ?? 'none'}::${phaseIndex}::${phases
    .map((p, idx) => `${idx}:${p?.id || ''}:${p?.name || ''}`)
    .join('|')}`;

  if (pillsContainer && !isEditingPhaseName && el._phasePillsSig !== pillsSig) {
    const prevScrollLeft = pillsContainer.scrollLeft;
    el._phasePillsSig = pillsSig;
    el._renderedPhaseCount = phases.length;
    el._renderedActivePhaseIndex = phaseIndex;

    pillsContainer.innerHTML = phases
      .map((phase, idx) => {
        const isCurrent = idx === phaseIndex;
        const labelName = phase?.name || `Phase ${idx + 1}`;
        if (isCurrent && el._renamingIndex === idx) {
          return `
            <div class="phase-pill is-active is-editing">
              <span class="phase-pill-num">${idx + 1}:</span>
              <input
                type="text"
                class="phase-rename-input"
                data-role="phase-rename-input"
                data-index="${idx}"
                value="${escapeHtml(labelName)}"
                aria-label="Rename phase ${idx + 1}"
              />
              <button type="button" class="phase-rename-done" data-action="finish-rename-phase" title="Done renaming" aria-label="Finish renaming">
                ${getIconSvg('check', 13)}
              </button>
            </div>
          `;
        }

        if (isCurrent) {
          return `
            <div class="phase-pill is-active">
              <button
                type="button"
                class="phase-pill-btn"
                data-action="select-phase"
                data-index="${idx}"
                data-dbl-rename="${idx}"
                aria-current="step"
                title="Active phase (double-click or tap pencil to rename)"
              >
                <span class="phase-pill-num">${idx + 1}:</span>
                <span class="phase-pill-name">${escapeHtml(labelName)}</span>
              </button>
              <button
                type="button"
                class="phase-rename-btn"
                data-action="start-rename-phase"
                data-index="${idx}"
                title="Rename phase"
                aria-label="Rename phase ${idx + 1}"
              >
                ${getIconSvg('telestrator', 12)}
              </button>
            </div>
          `;
        }

        return `
          <button
            type="button"
            class="phase-pill"
            data-action="select-phase"
            data-index="${idx}"
            data-dbl-rename="${idx}"
            title="Jump to phase ${idx + 1}: ${escapeHtml(labelName)}"
          >
            <span class="phase-pill-num">${idx + 1}:</span>
            <span class="phase-pill-name">${escapeHtml(labelName)}</span>
          </button>
        `;
      })
      .join('');

    pillsContainer.scrollLeft = prevScrollLeft;
  }

  const deletePhaseBtn = el.querySelector('[data-role="delete-phase"]');
  if (deletePhaseBtn) {
    deletePhaseBtn.disabled = phases.length <= 1;
  }

  // 3. Coaching Cues textarea (never reset value or caret while user is actively typing in same phase)
  const badgeEl = el.querySelector('[data-role="cues-phase-badge"]');
  const badgeText = phases.length > 0
    ? `Phase ${phaseIndex + 1}/${phases.length}: ${activePhase?.name || `Phase ${phaseIndex + 1}`}`
    : 'No phases';
  if (badgeEl && badgeEl.textContent !== badgeText) {
    badgeEl.textContent = badgeText;
  }

  const textarea = el.querySelector('[data-role="cues-textarea"]');
  if (textarea) {
    const phaseKey = `${activePlay?.id || ''}:${phaseIndex}:${activePhase?.id || ''}`;
    const nextCues = activePhase?.coachingCues ?? '';

    if (textarea.dataset.phaseKey !== phaseKey) {
      textarea.dataset.phaseKey = phaseKey;
      textarea.value = nextCues;
    } else if (document.activeElement !== textarea && textarea.value !== nextCues) {
      textarea.value = nextCues;
    }
  }

  // 4. Classroom Mode keyboard shortcut legend & Movement Inspector button state
  const legendEl = el.querySelector('[data-role="shortcuts-legend"]');
  if (legendEl) {
    legendEl.hidden = state?.appMode !== 'classroom';
  }

  const inspectorBtn = el.querySelector('[data-role="toggle-inspector"]');
  const inspectorCountEl = el.querySelector('[data-role="inspector-count"]');
  if (inspectorBtn) {
    const open = Boolean(state?.inspectorOpen);
    inspectorBtn.classList.toggle('is-active', open);
    inspectorBtn.setAttribute('aria-pressed', String(open));
  }
  if (inspectorCountEl) {
    const count = Number.isFinite(state?.stepMovementCount) ? state.stepMovementCount : 0;
    inspectorCountEl.textContent = String(count);
    inspectorCountEl.hidden = count === 0;
  }
}
