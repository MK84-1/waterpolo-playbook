import { TOOL_META, DRAWING_COLORS, getIconSvg } from '../types/constants.js';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLabelModeText(mode) {
  if (mode === 'cap_roster') return 'Cap & Name';
  if (mode === 'ox') return 'O₁ / X₁';
  return '1-6 Pos';
}

function ensureToolDockEvents(el) {
  if (el._toolDockBound) return;
  el._toolDockBound = true;

  el.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action]');
    if (!btn || !el.contains(btn)) return;

    const { actions } = el._ctx || {};
    if (!actions) return;

    const action = btn.dataset.action;
    if (action === 'select-tool') {
      actions.onSelectTool?.(btn.dataset.tool);
    } else if (action === 'select-color') {
      actions.onSelectColor?.(btn.dataset.color);
    } else if (action === 'undo-drawing') {
      actions.onUndoDrawing?.();
    } else if (action === 'clear-telestrator') {
      actions.onClearTelestrator?.();
    } else if (action === 'set-view') {
      actions.onSetView?.(btn.dataset.view);
    } else if (action === 'set-numbering') {
      actions.onSetNumberingSystem?.(btn.dataset.system);
    } else if (action === 'set-numbering-layout') {
      actions.onSetNumberingLayout?.(btn.dataset.layout);
    } else if (action === 'toggle-orientation') {
      actions.onToggleOrientation?.();
    } else if (action === 'toggle-guides') {
      actions.onToggleGuides?.();
    } else if (action === 'toggle-ghosts') {
      actions.onToggleGhostTrails?.();
    } else if (action === 'cycle-label-mode') {
      actions.onCycleLabelMode?.();
    } else if (action === 'apply-preset') {
      actions.onApplyPreset?.(btn.dataset.presetId);
    }
  });
}

/**
 * Renders the tactical drawing tools, ink colors, pool view toggles, numbering system, and formation presets.
 * @param {HTMLElement} el
 * @param {object} state
 * @param {object} actions
 */
export function renderToolDock(el, state, actions) {
  if (!el) return;

  el._ctx = { state: state || {}, actions: actions || {} };
  ensureToolDockEvents(el);

  const activeTool = state?.activeTool || 'select';
  const activeColor = (state?.activeColor || '#fbbf24').toLowerCase();
  const telestratorCount = Array.isArray(state?.telestratorStrokes) ? state.telestratorStrokes.length : 0;
  const activePhase = state?.activePlay?.phases?.[state?.activePhaseIndex ?? 0];
  const phaseDrawingsCount = Array.isArray(activePhase?.drawings) ? activePhase.drawings.length : 0;
  const view = state?.view === 'full' ? 'full' : 'half';
  const orientation = state?.orientation === 'vertical' ? 'vertical' : 'horizontal';
  const numberingSystem = state?.numberingSystem === 'american' ? 'american' : 'european';
  const numberingLayout = state?.numberingLayout === '6v5' ? '6v5' : '6v6';
  const showGuides = Boolean(state?.showGuides);
  const showGhostTrails = Boolean(state?.showGhostTrails);
  const labelMode = state?.labelMode || 'positional';
  const appMode = state?.appMode === 'classroom' ? 'classroom' : 'poolside';
  const presets = Array.isArray(state?.presets) ? state.presets : [];

  const sig = [
    activeTool,
    activeColor,
    telestratorCount,
    phaseDrawingsCount,
    view,
    orientation,
    numberingSystem,
    numberingLayout,
    showGuides,
    showGhostTrails,
    labelMode,
    appMode,
    presets.map((p) => `${p.id}:${p.shortLabel || p.name}`).join(',')
  ].join('|');

  if (el._dockSig === sig && el.querySelector('.tooldock-inner')) {
    return;
  }

  const prevScrollTop = el.scrollTop;
  const prevScrollLeft = el.scrollLeft;
  el._dockSig = sig;

  const toolsHtml = TOOL_META.map((tool) => {
    const isActive = tool.id === activeTool;
    return `
      <button
        type="button"
        class="tool-btn ${isActive ? 'is-active' : ''}"
        data-action="select-tool"
        data-tool="${escapeHtml(tool.id)}"
        aria-pressed="${isActive}"
        title="${escapeHtml(`${tool.label} — ${tool.hint}`)}"
      >
        <span class="tool-btn-icon">${getIconSvg(tool.icon, 18)}</span>
        <span class="tool-btn-label">${escapeHtml(tool.label)}</span>
      </button>
    `;
  }).join('');

  const colorsHtml = DRAWING_COLORS.map((color) => {
    const isActive = color.hex.toLowerCase() === activeColor;
    const isWhite = color.hex.toLowerCase() === '#ffffff';
    return `
      <button
        type="button"
        class="color-swatch ${isActive ? 'is-active' : ''} ${isWhite ? 'is-chalk' : ''}"
        data-action="select-color"
        data-color="${escapeHtml(color.hex)}"
        aria-label="${escapeHtml(color.label)}"
        aria-pressed="${isActive}"
        title="${escapeHtml(color.label)}"
        style="background-color: ${escapeHtml(color.hex)};"
      ></button>
    `;
  }).join('');

  const presetsHtml = presets.map((preset, idx) => {
    const hotkey = idx < 6 ? `<kbd class="preset-hotkey">${idx + 1}</kbd>` : '';
    const titleText = `${preset.name || preset.shortLabel}${preset.description ? ' — ' + preset.description : ''}`;
    return `
      <button
        type="button"
        class="preset-btn"
        data-action="apply-preset"
        data-preset-id="${escapeHtml(preset.id)}"
        title="${escapeHtml(titleText)}"
      >
        ${hotkey}
        <span>${escapeHtml(preset.shortLabel || preset.name)}</span>
      </button>
    `;
  }).join('');

  const totalInk = telestratorCount + phaseDrawingsCount;

  el.innerHTML = `
    <div class="tooldock-inner">
      <section class="dock-section dock-section-tools" aria-label="Drawing Tools">
        <div class="dock-section-title">Tools</div>
        <div class="dock-tools-grid">
          ${toolsHtml}
        </div>
      </section>

      <section class="dock-section dock-section-ink" aria-label="Ink Colors and Actions">
        <div class="dock-section-title">Ink &amp; Telestrator</div>
        <div class="dock-colors-row">
          ${colorsHtml}
        </div>
        <div class="dock-ink-actions">
          <button
            type="button"
            class="dock-btn ${totalInk === 0 ? 'is-muted' : ''}"
            data-action="undo-drawing"
            title="Undo last tactical drawing or telestrator stroke"
          >
            ${getIconSvg('undo', 15)}
            <span>Undo</span>
          </button>
          <button
            type="button"
            class="dock-btn ${telestratorCount > 0 ? 'is-accent' : ''}"
            data-action="clear-telestrator"
            title="Clear live telestrator ink (C)"
          >
            ${getIconSvg('trash', 15)}
            <span>Clear Ink</span>
            ${telestratorCount > 0 ? `<span class="dock-badge" data-role="telestrator-badge">${telestratorCount}</span>` : ''}
          </button>
        </div>
      </section>

      <section class="dock-section dock-section-view" aria-label="Pool View Controls">
        <div class="dock-section-title">Pool View</div>
        <div class="dock-view-grid">
          <div class="segmented-control view-segmented" role="group" aria-label="Half or Full Pool">
            <button
              type="button"
              class="seg-btn ${view === 'half' ? 'is-active' : ''}"
              data-action="set-view"
              data-view="half"
              aria-pressed="${view === 'half'}"
              title="Half Pool (Attacking 15m)"
            >
              ${getIconSvg('halfPool', 15)}
              <span>Half</span>
            </button>
            <button
              type="button"
              class="seg-btn ${view === 'full' ? 'is-active' : ''}"
              data-action="set-view"
              data-view="full"
              aria-pressed="${view === 'full'}"
              title="Full 30m Pool"
            >
              ${getIconSvg('fullPool', 15)}
              <span>Full</span>
            </button>
          </div>

          <button
            type="button"
            class="dock-btn"
            data-action="toggle-orientation"
            title="Rotate Pool Orientation (Horizontal / Vertical)"
          >
            ${getIconSvg('rotate', 15)}
            <span>${orientation === 'horizontal' ? 'Horiz' : 'Vert'}</span>
          </button>

          <button
            type="button"
            class="dock-btn ${showGuides ? 'is-active' : ''}"
            data-action="toggle-guides"
            aria-pressed="${showGuides}"
            title="Toggle 1-6 Positional Zone Guides"
          >
            ${getIconSvg('guides', 15)}
            <span>1-6 Guides</span>
          </button>

          <button
            type="button"
            class="dock-btn ${showGhostTrails ? 'is-active' : ''}"
            data-action="toggle-ghosts"
            aria-pressed="${showGhostTrails}"
            title="Toggle Previous-Phase Ghost Movement Trails"
          >
            ${getIconSvg('ghost', 15)}
            <span>Ghost Trails</span>
          </button>

          <button
            type="button"
            class="dock-btn dock-btn-wide"
            data-action="cycle-label-mode"
            title="Cycle Cap Label Mode: Positional (1-6) → Cap & Name → O₁ / X₁"
          >
            ${getIconSvg('tag', 15)}
            <span>Labels: <strong>${escapeHtml(getLabelModeText(labelMode))}</strong></span>
          </button>

          <div class="segmented-control view-segmented" role="group" aria-label="Numbering System">
            <button
              type="button"
              class="seg-btn ${numberingSystem === 'european' ? 'is-active' : ''}"
              data-action="set-numbering"
              data-system="european"
              aria-pressed="${numberingSystem === 'european'}"
              title="European Numbering: 1 on Right Wing → 5 on Left Wing"
            >
              <span>EU 1-6</span>
            </button>
            <button
              type="button"
              class="seg-btn ${numberingSystem === 'american' ? 'is-active' : ''}"
              data-action="set-numbering"
              data-system="american"
              aria-pressed="${numberingSystem === 'american'}"
              title="American Numbering: 1 on Left Wing → 5 on Right Wing"
            >
              <span>US 1-6</span>
            </button>
          </div>

          <div class="segmented-control view-segmented" role="group" aria-label="Position Layout Numbering">
            <button
              type="button"
              class="seg-btn ${numberingLayout === '6v6' ? 'is-active' : ''}"
              data-action="set-numbering-layout"
              data-layout="6v6"
              aria-pressed="${numberingLayout === '6v6'}"
              title="6v6 Umbrella Numbering: 1–5 Perimeter + 6 Center"
            >
              <span>6v6 Pos</span>
            </button>
            <button
              type="button"
              class="seg-btn ${numberingLayout === '6v5' ? 'is-active' : ''}"
              data-action="set-numbering-layout"
              data-layout="6v5"
              aria-pressed="${numberingLayout === '6v5'}"
              title="6v5 Man-Up (4-2): 1–4 Front Line (1 RW → 4 LW), 5 Outside Left, 6 Outside Right"
            >
              <span>6v5 Pos</span>
            </button>
          </div>
        </div>
      </section>

      <section class="dock-section dock-section-presets" aria-label="Formation Presets">
        <div class="dock-section-title">Formations</div>
        <div class="dock-presets-grid">
          ${presetsHtml}
        </div>
      </section>
    </div>
  `;

  el.scrollTop = prevScrollTop;
  el.scrollLeft = prevScrollLeft;
}
