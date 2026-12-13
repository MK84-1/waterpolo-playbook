import { getIconSvg } from '../types/constants.js';
import { extractStepMovements } from '../utils/geometry.js';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStepPair(state) {
  const play = state?.activePlay || null;
  const phases = Array.isArray(play?.phases) ? play.phases : [];
  if (phases.length === 0) {
    return { phases, fromIdx: 0, toIdx: 0, fromPhase: null, toPhase: null };
  }
  if (phases.length === 1) {
    return { phases, fromIdx: 0, toIdx: 0, fromPhase: phases[0], toPhase: phases[0] };
  }
  const activeIdx = Math.max(0, Math.min(state?.activePhaseIndex ?? 0, phases.length - 1));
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

function renderCapBadgeHtml(item) {
  if (item.kind === 'ball') {
    return `<span class="mi-badge mi-badge-ball" title="Ball Movement">⚽</span>`;
  }
  const teamCls = item.isGoalie
    ? 'mi-badge-gk'
    : item.team === 'blue'
      ? 'mi-badge-blue'
      : 'mi-badge-white';
  const sub = item.subscriptLabel ? `<sub>${escapeHtml(item.subscriptLabel)}</sub>` : '';
  return `<span class="mi-badge ${teamCls}">${escapeHtml(item.primaryLabel)}${sub}</span>`;
}

function getTimingPresetName(startPct, endPct) {
  if (startPct === 0 && endPct === 100) return 'full';
  if (startPct === 0 && endPct <= 60) return 'early';
  if (startPct >= 20 && startPct <= 30 && endPct >= 70 && endPct <= 80) return 'mid';
  if (startPct >= 40 && endPct === 100) return 'late';
  return 'custom';
}

function ensureInspectorEvents(el) {
  if (el._inspectorBound) return;
  el._inspectorBound = true;

  el.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action]');
    if (!btn || !el.contains(btn) || btn.disabled) return;

    const { actions } = el._ctx || {};
    if (!actions) return;

    const action = btn.dataset.action;
    if (action === 'close-inspector') {
      actions.onToggleInspector?.(false);
    } else if (action === 'toggle-isolate') {
      actions.onToggleIsolateMovement?.();
    } else if (action === 'preview-step') {
      actions.onPreviewSingleStep?.();
    } else if (action === 'step-duration') {
      actions.onUpdateStepDuration?.(Number(btn.dataset.delta || 0));
    } else if (action === 'select-movement') {
      actions.onSelectMovement?.(btn.dataset.key || null);
    } else if (action === 'set-timing-preset') {
      const key = btn.dataset.key;
      const startPct = Number(btn.dataset.start);
      const endPct = Number(btn.dataset.end);
      actions.onUpdateMovementTiming?.(key, startPct, endPct);
    } else if (action === 'move-movement') {
      actions.onMoveMovementToStep?.(btn.dataset.key, Number(btn.dataset.dir));
    } else if (action === 'split-movement') {
      actions.onSplitMovementToNewStep?.(btn.dataset.key);
    } else if (action === 'revert-movement') {
      actions.onRevertMovement?.(btn.dataset.key);
    } else if (action === 'select-drawing') {
      actions.onSelectDrawing?.(btn.dataset.drawingId || null);
    } else if (action === 'move-drawing') {
      actions.onMoveDrawingToStep?.(btn.dataset.drawingId, Number(btn.dataset.dir));
    } else if (action === 'delete-drawing') {
      actions.onRemovePhaseDrawing?.(btn.dataset.drawingId);
    } else if (action === 'add-phase-from-inspector') {
      actions.onAddPhase?.();
    }
  });

  el.addEventListener('input', (event) => {
    const target = event.target;
    if (!target.matches('[data-timing-input]')) return;
    const { state, actions } = el._ctx || {};
    const key = target.dataset.key;
    const edge = target.dataset.edge;
    const { toPhase } = getStepPair(state);
    const existing = toPhase?.movementTimings?.[key] || { startPct: 0, endPct: 100 };
    const val = Number(target.value);
    if (!Number.isFinite(val)) return;

    let startPct = Number(existing.startPct ?? 0);
    let endPct = Number(existing.endPct ?? 100);
    if (edge === 'start') {
      startPct = Math.max(0, Math.min(95, Math.round(val)));
      if (endPct < startPct + 5) endPct = Math.min(100, startPct + 5);
    } else {
      endPct = Math.max(5, Math.min(100, Math.round(val)));
      if (startPct > endPct - 5) startPct = Math.max(0, endPct - 5);
    }
    actions?.onUpdateMovementTiming?.(key, startPct, endPct);
  });

  el.addEventListener('keydown', (event) => {
    if (event.target.matches('input')) {
      event.stopPropagation();
    }
  });
}

function renderMovementRow(item, isSelected, fromIdx, toIdx, totalPhases) {
  const preset = getTimingPresetName(item.startPct, item.endPct);
  const widthPct = Math.max(5, item.endPct - item.startPct);
  const subtitle = item.kind === 'ball'
    ? `${item.startPct}% – ${item.endPct}%`
    : `${item.actionLabel} · ${item.startPct}% – ${item.endPct}%`;

  const expandedHtml = !isSelected
    ? ''
    : `
      <div class="mi-row-controls">
        <div class="mi-timing-presets" role="group" aria-label="Timing Presets">
          <button type="button" class="mi-chip ${preset === 'full' ? 'is-active' : ''}" data-action="set-timing-preset" data-key="${escapeHtml(item.key)}" data-start="0" data-end="100">Full</button>
          <button type="button" class="mi-chip ${preset === 'early' ? 'is-active' : ''}" data-action="set-timing-preset" data-key="${escapeHtml(item.key)}" data-start="0" data-end="55">Early</button>
          <button type="button" class="mi-chip ${preset === 'mid' ? 'is-active' : ''}" data-action="set-timing-preset" data-key="${escapeHtml(item.key)}" data-start="25" data-end="75">Mid</button>
          <button type="button" class="mi-chip ${preset === 'late' ? 'is-active' : ''}" data-action="set-timing-preset" data-key="${escapeHtml(item.key)}" data-start="45" data-end="100">Late</button>
        </div>

        <div class="mi-sliders-grid">
          <label class="mi-slider-label">
            <span>Start <strong>${item.startPct}%</strong></span>
            <input type="range" min="0" max="95" step="5" value="${item.startPct}" data-timing-input="1" data-key="${escapeHtml(item.key)}" data-edge="start" aria-label="Movement start percentage"/>
          </label>
          <label class="mi-slider-label">
            <span>End <strong>${item.endPct}%</strong></span>
            <input type="range" min="5" max="100" step="5" value="${item.endPct}" data-timing-input="1" data-key="${escapeHtml(item.key)}" data-edge="end" aria-label="Movement end percentage"/>
          </label>
        </div>

        <div class="mi-row-actions">
          <button type="button" class="mi-act-btn" data-action="move-movement" data-key="${escapeHtml(item.key)}" data-dir="-1" ${fromIdx <= 0 ? 'disabled' : ''} title="Move this movement into previous step">
            ${getIconSvg('arrowLeft', 12)}
            <span>Prev Step</span>
          </button>
          <button type="button" class="mi-act-btn" data-action="move-movement" data-key="${escapeHtml(item.key)}" data-dir="1" title="${toIdx >= totalPhases - 1 ? 'Create next step with this movement' : 'Move this movement into next step'}">
            <span>Next Step</span>
            ${getIconSvg('arrowRight', 12)}
          </button>
          <button type="button" class="mi-act-btn" data-action="split-movement" data-key="${escapeHtml(item.key)}" title="Split into its own new step">
            ${getIconSvg('scissors', 12)}
            <span>Split</span>
          </button>
          <button type="button" class="mi-act-btn mi-act-danger" data-action="revert-movement" data-key="${escapeHtml(item.key)}" title="Delete / revert this single movement">
            ${getIconSvg('trash', 12)}
            <span>Revert</span>
          </button>
        </div>
      </div>
    `;

  return `
    <div class="mi-row ${isSelected ? 'is-selected' : ''}" data-movement-key="${escapeHtml(item.key)}">
      <button type="button" class="mi-row-head" data-action="select-movement" data-key="${escapeHtml(item.key)}" aria-expanded="${isSelected}">
        ${renderCapBadgeHtml(item)}
        <div class="mi-row-meta">
          <div class="mi-row-title">${escapeHtml(item.label)}</div>
          <div class="mi-row-sub">${escapeHtml(subtitle)}</div>
          <div class="mi-gantt-track" aria-hidden="true">
            <div class="mi-gantt-fill ${item.kind === 'ball' ? 'is-ball' : ''}" style="left:${item.startPct}%;width:${widthPct}%;"></div>
          </div>
        </div>
      </button>
      ${expandedHtml}
    </div>
  `;
}

function renderDrawingRow(drawing, idx, isSelected, activeIdx, totalPhases) {
  const typeNames = {
    swim: 'Swim Arrow',
    pass: 'Pass Arrow',
    drive: 'Drive Wavy',
    screen: 'Screen T-Bar',
    shot: 'Shot Arrow',
    zone: 'Zone Shade'
  };
  const title = typeNames[drawing.type] || drawing.type;

  return `
    <div class="mi-drawing-row ${isSelected ? 'is-selected' : ''}">
      <button type="button" class="mi-drawing-main" data-action="select-drawing" data-drawing-id="${escapeHtml(drawing.id)}">
        <span class="mi-color-dot" style="background:${escapeHtml(drawing.color || '#fbbf24')};"></span>
        <span class="mi-drawing-title">${idx + 1}. ${escapeHtml(title)}</span>
      </button>
      <div class="mi-drawing-btns">
        <button type="button" class="mi-icon-btn" data-action="move-drawing" data-drawing-id="${escapeHtml(drawing.id)}" data-dir="-1" ${activeIdx <= 0 ? 'disabled' : ''} title="Move arrow to previous phase">
          ${getIconSvg('arrowLeft', 12)}
        </button>
        <button type="button" class="mi-icon-btn" data-action="move-drawing" data-drawing-id="${escapeHtml(drawing.id)}" data-dir="1" ${activeIdx >= totalPhases - 1 ? 'disabled' : ''} title="Move arrow to next phase">
          ${getIconSvg('arrowRight', 12)}
        </button>
        <button type="button" class="mi-icon-btn mi-act-danger" data-action="delete-drawing" data-drawing-id="${escapeHtml(drawing.id)}" title="Delete arrow">
          ${getIconSvg('trash', 12)}
        </button>
      </div>
    </div>
  `;
}

/**
 * Renders the collapsible Step Movement & Timing Inspector panel.
 * Isolates individual player/ball movements and tactical arrows within each step.
 * @param {HTMLElement} el
 * @param {object} state
 * @param {object} actions
 */
export function renderMovementInspector(el, state, actions) {
  if (!el) return;
  el._ctx = { state: state || {}, actions: actions || {} };
  ensureInspectorEvents(el);

  const isOpen = Boolean(state?.inspectorOpen);
  if (!isOpen) {
    el.hidden = true;
    el.classList.remove('is-open');
    return;
  }

  el.hidden = false;
  el.classList.add('is-open');

  const { phases, fromIdx, toIdx, fromPhase, toPhase } = getStepPair(state);
  const labelMode = state?.labelMode || 'positional';
  const numberingSystem = state?.numberingSystem === 'american' ? 'american' : 'european';
  const numberingLayout = state?.numberingLayout === '6v5' ? '6v5' : '6v6';
  const activePhase = phases[state?.activePhaseIndex ?? 0] || toPhase;

  const { tokenMovements, ballMovement } = extractStepMovements(
    fromPhase,
    toPhase,
    state?.rosters,
    labelMode,
    numberingSystem,
    numberingLayout
  );
  const allMovements = [
    ...(ballMovement ? [ballMovement] : []),
    ...tokenMovements
  ];

  const selectedKey = state?.selectedMovementKey || null;
  const isolate = Boolean(state?.isolateSelectedMovement);
  const selectedDrawingId = state?.selectedDrawingId || null;
  const stepDrawings = Array.isArray(activePhase?.drawings) ? activePhase.drawings : [];
  const stepDurSec = ((Number(toPhase?.durationMs || 2200)) / 1000).toFixed(1);

  const sig = JSON.stringify({
    playId: state?.activePlay?.id,
    activePhaseIndex: state?.activePhaseIndex,
    phasesLen: phases.length,
    fromIdx,
    toIdx,
    labelMode,
    numberingSystem,
    numberingLayout,
    selectedKey,
    isolate,
    selectedDrawingId,
    stepDurSec,
    movements: allMovements.map((m) => [m.key, m.label, m.startPct, m.endPct, m.actionLabel]),
    drawings: stepDrawings.map((d) => [d.id, d.type, d.color]),
    rosters: labelMode === 'cap_roster' ? state?.rosters : null
  });

  if (el._inspectorSig === sig && el.querySelector('.inspector-inner')) {
    return;
  }
  const prevScrollTop = el.querySelector('.inspector-body')?.scrollTop || 0;
  el._inspectorSig = sig;

  const stepHeader = phases.length > 1
    ? `Step ${fromIdx + 1} → ${toIdx + 1}`
    : 'Phase 1 (Setup)';

  const movementsBody = phases.length <= 1
    ? `
      <div class="mi-empty-card">
        <p>Only 1 phase exists so far. Add Step 2, then drag caps/ball to create movements you can isolate and time.</p>
        <button type="button" class="mi-primary-btn" data-action="add-phase-from-inspector">
          ${getIconSvg('plus', 14)}
          <span>Add Step 2</span>
        </button>
      </div>
    `
    : allMovements.length === 0
      ? `
        <div class="mi-empty-card">
          <p>No player or ball movement recorded between Step ${fromIdx + 1} and Step ${toIdx + 1} yet. Select Step ${toIdx + 1} and drag caps or the ball.</p>
        </div>
      `
      : allMovements
          .map((item) => renderMovementRow(item, item.key === selectedKey, fromIdx, toIdx, phases.length))
          .join('');

  const drawingsBody = stepDrawings.length === 0
    ? `<p class="mi-muted-note">No tactical arrows drawn on Phase ${(state?.activePhaseIndex ?? 0) + 1}.</p>`
    : stepDrawings
        .map((d, idx) => renderDrawingRow(d, idx, d.id === selectedDrawingId, state?.activePhaseIndex ?? 0, phases.length))
        .join('');

  el.innerHTML = `
    <div class="inspector-inner">
      <header class="inspector-header">
        <div class="inspector-title-wrap">
          <div class="inspector-kicker">
            ${getIconSvg('sliders', 14)}
            <span>Step Movements</span>
            <span class="mi-count-pill">${allMovements.length}</span>
          </div>
          <div class="inspector-step-name" title="${escapeHtml(toPhase?.name || '')}">${escapeHtml(stepHeader)}${toPhase?.name ? ` · ${escapeHtml(toPhase.name)}` : ''}</div>
        </div>
        <button type="button" class="inspector-close-btn" data-action="close-inspector" title="Close Movements Inspector" aria-label="Close Movements Inspector">
          ${getIconSvg('x', 16)}
        </button>
      </header>

      <div class="inspector-toolbar">
        <div class="mi-duration-box" title="Duration for this step transition">
          <span class="mi-dur-label">Step Time</span>
          <button type="button" class="mi-step-btn" data-action="step-duration" data-delta="-300" ${phases.length <= 1 ? 'disabled' : ''}>-</button>
          <span class="mi-dur-val">${stepDurSec}s</span>
          <button type="button" class="mi-step-btn" data-action="step-duration" data-delta="300" ${phases.length <= 1 ? 'disabled' : ''}>+</button>
        </div>

        <button type="button" class="mi-tool-chip ${isolate ? 'is-active' : ''}" data-action="toggle-isolate" aria-pressed="${isolate}" title="Dim non-selected players when a movement is clicked">
          ${getIconSvg('eye', 13)}
          <span>Isolate</span>
        </button>

        <button type="button" class="mi-tool-chip" data-action="preview-step" ${phases.length <= 1 ? 'disabled' : ''} title="Preview only this step transition">
          ${getIconSvg('play', 12)}
          <span>Preview</span>
        </button>
      </div>

      <div class="inspector-body">
        <section class="mi-section">
          <div class="mi-section-head">
            <span>Player &amp; Ball Movements</span>
            <span class="mi-hint">Click to isolate &amp; time</span>
          </div>
          <div class="mi-list">
            ${movementsBody}
          </div>
        </section>

        <section class="mi-section">
          <div class="mi-section-head">
            <span>Phase ${(state?.activePhaseIndex ?? 0) + 1} Arrows (${stepDrawings.length})</span>
          </div>
          <div class="mi-drawings-list">
            ${drawingsBody}
          </div>
        </section>
      </div>
    </div>
  `;

  const bodyEl = el.querySelector('.inspector-body');
  if (bodyEl) bodyEl.scrollTop = prevScrollTop;
}
