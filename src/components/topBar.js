import { getIconSvg } from '../types/constants.js';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatClockSeconds(value) {
  const n = Math.max(0, Number(value) || 0);
  if (n > 0 && n < 5 && Math.abs(n - Math.round(n)) > 0.05) {
    return `${n.toFixed(1)}s`;
  }
  return `${Math.ceil(n)}s`;
}

function getBrandLogoSvg() {
  return `<svg class="brand-logo-svg" width="28" height="28" viewBox="0 0 128 128" aria-hidden="true">
    <rect width="128" height="128" rx="28" fill="#061325"/>
    <rect x="10" y="10" width="108" height="108" rx="20" fill="#0284c7"/>
    <line x1="10" y1="34" x2="118" y2="34" stroke="#ef4444" stroke-width="5"/>
    <line x1="10" y1="62" x2="118" y2="62" stroke="#fbbf24" stroke-width="5"/>
    <circle cx="64" cy="52" r="22" fill="#fbbf24" stroke="#061325" stroke-width="5"/>
    <path d="M44 52 Q64 42 84 52 M64 30 Q54 52 64 74 M64 30 Q74 52 64 74" fill="none" stroke="#061325" stroke-width="3.5"/>
    <circle cx="38" cy="96" r="11" fill="#ffffff" stroke="#061325" stroke-width="3.5"/>
    <circle cx="90" cy="96" r="11" fill="#1d4ed8" stroke="#ffffff" stroke-width="3.5"/>
  </svg>`;
}

function ensureTopBarEvents(el) {
  if (el._topBarBound) return;
  el._topBarBound = true;

  el.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action]');
    if (!btn || !el.contains(btn)) return;

    const { state, actions } = el._ctx || {};
    if (!actions) return;

    const action = btn.dataset.action;
    if (action === 'select-play') {
      actions.onSelectPlay?.(btn.dataset.playId);
    } else if (action === 'save-play') {
      actions.onExplicitSavePlay?.();
    } else if (action === 'save-as-play') {
      actions.onOpenSaveAs?.();
    } else if (action === 'toggle-pin-active') {
      if (state?.activePlay?.id) {
        actions.onTogglePinPlay?.(state.activePlay.id);
      }
    } else if (action === 'timer') {
      actions.onTimerAction?.(btn.dataset.timer);
    } else if (action === 'set-mode') {
      actions.onSetAppMode?.(btn.dataset.mode);
    } else if (action === 'toggle-theme') {
      actions.onToggleTheme?.();
    } else if (action === 'open-library') {
      actions.onOpenDrawer?.(state?.drawerOpen === 'library' ? null : 'library');
    } else if (action === 'open-rosters') {
      actions.onOpenDrawer?.(state?.drawerOpen === 'rosters' ? null : 'rosters');
    } else if (action === 'print-play') {
      actions.onPrintPlay?.();
    }
  });

  el.addEventListener('input', (event) => {
    const target = event.target;
    if (!target.matches('[data-role="play-title-input"]')) return;
    const { actions } = el._ctx || {};
    actions?.onRenameActivePlay?.(target.value);
  });

  el.addEventListener('keydown', (event) => {
    const target = event.target;
    if (!target.matches('[data-role="play-title-input"]')) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      target.blur();
      el._ctx?.actions?.onExplicitSavePlay?.();
      return;
    }
    if (event.key !== 'Escape') {
      event.stopPropagation();
    } else {
      target.blur();
    }
  });
}

function buildTopBarShell(el) {
  el.innerHTML = `
    <div class="topbar-inner">
      <div class="topbar-brand">
        ${getBrandLogoSvg()}
        <div class="brand-meta">
          <div class="brand-title-row">
            <span class="brand-name">AquaTactics</span>
            <span class="brand-situation-badge" data-role="situation-badge"></span>
          </div>
          <div class="brand-play-edit-row">
            <input
              type="text"
              class="brand-play-title-input"
              data-role="play-title-input"
              placeholder="Play title..."
              aria-label="Edit active play name"
              title="Click to rename active play"
            />
            <button type="button" class="brand-action-btn brand-save-btn" data-action="save-play" data-role="save-play-btn" title="Save play changes">
              ${getIconSvg('save', 13)}
              <span data-role="save-play-label">Saved</span>
            </button>
            <button type="button" class="brand-action-btn" data-action="save-as-play" title="Save a copy under a new name">
              <span>Save As</span>
            </button>
            <button type="button" class="brand-action-btn brand-pin-btn" data-action="toggle-pin-active" data-role="pin-active-btn" title="Pin / Unpin active play to Quick-Deck">
              ${getIconSvg('pin', 13)}
            </button>
          </div>
        </div>
      </div>

      <div class="topbar-quickdeck" role="region" aria-label="Timeout Quick-Deck">
        <span class="quickdeck-label" title="Pinned Timeout Quick-Deck Plays">
          ${getIconSvg('pin', 14)}
          <span>Quick-Deck</span>
        </span>
        <div class="quickdeck-scroll" data-role="quickdeck-scroll"></div>
      </div>

      <div class="topbar-timers" role="group" aria-label="Shot and Exclusion Timers">
        <div class="timer-widget timer-shot" data-role="shot-widget">
          <button type="button" class="timer-main-btn" data-action="timer" data-timer="shot-toggle" data-role="shot-toggle" title="Tap to start / pause Shot Clock">
            <span class="timer-icon">${getIconSvg('clock', 14)}</span>
            <span class="timer-label">SHOT</span>
            <span class="timer-value" data-role="shot-value">30s</span>
          </button>
          <div class="timer-quick-resets">
            <button type="button" class="timer-reset-btn" data-action="timer" data-timer="shot-30" data-role="shot-30" title="Reset Shot Clock to 30s">30</button>
            <button type="button" class="timer-reset-btn" data-action="timer" data-timer="shot-20" data-role="shot-20" title="Reset Shot Clock to 20s">20</button>
          </div>
        </div>

        <div class="timer-widget timer-excl" data-role="excl-widget">
          <button type="button" class="timer-main-btn" data-action="timer" data-timer="excl-toggle" data-role="excl-toggle" title="Tap to start / pause 20s Exclusion Timer">
            <span class="timer-label">EXCL</span>
            <span class="timer-value" data-role="excl-value">20s</span>
          </button>
          <button type="button" class="timer-reset-btn" data-action="timer" data-timer="excl-reset" title="Reset Exclusion Timer to 20s" aria-label="Reset Exclusion Timer">
            ${getIconSvg('rotate', 13)}
          </button>
        </div>
      </div>

      <div class="topbar-controls">
        <div class="mode-toggle segmented-control" role="group" aria-label="Workspace Mode">
          <button type="button" class="seg-btn" data-action="set-mode" data-mode="poolside" data-role="mode-poolside" title="Poolside Mode: high-contrast touch targets">
            ${getIconSvg('poolside', 15)}
            <span>Poolside</span>
          </button>
          <button type="button" class="seg-btn" data-action="set-mode" data-mode="classroom" data-role="mode-classroom" title="Classroom Presenter Mode: dark studio & notes">
            ${getIconSvg('classroom', 15)}
            <span>Classroom</span>
          </button>
        </div>

        <button type="button" class="topbar-btn" data-action="toggle-theme" data-role="theme-btn" title="Toggle Daylight / Dark theme"></button>

        <button type="button" class="topbar-btn" data-action="open-library" data-role="library-btn" title="Open Playbook Library">
          ${getIconSvg('book', 16)}
          <span>Library</span>
        </button>

        <button type="button" class="topbar-btn" data-action="open-rosters" data-role="rosters-btn" title="Edit Team Rosters">
          ${getIconSvg('users', 16)}
          <span>Rosters</span>
        </button>

        <button type="button" class="topbar-btn" data-action="print-play" data-role="print-btn" title="Print Storyboard Play Sheet">
          ${getIconSvg('printer', 16)}
          <span>Print</span>
        </button>
      </div>
    </div>
  `;
  el._quickDeckSig = null;
}

/**
 * Renders the top navigation bar, inline play rename/save controls, Timeout Quick-Deck, timers, and mode/utility controls.
 * @param {HTMLElement} el
 * @param {object} state
 * @param {object} actions
 */
export function renderTopBar(el, state, actions) {
  if (!el) return;

  el._ctx = { state: state || {}, actions: actions || {} };
  ensureTopBarEvents(el);

  if (!el.querySelector('.topbar-inner')) {
    buildTopBarShell(el);
  }

  const plays = Array.isArray(state?.plays) ? state.plays : [];
  const activePlay = state?.activePlay || plays[0] || null;
  const activePlayId = activePlay?.id || '';

  // 1. Brand active play title input, Save state, Pin toggle & situation badge
  const titleInput = el.querySelector('[data-role="play-title-input"]');
  const sitEl = el.querySelector('[data-role="situation-badge"]');
  const playTitle = activePlay?.title || '';
  const playSituation = activePlay?.situation || activePlay?.category || '';

  if (titleInput) {
    if (titleInput.dataset.playId !== activePlayId) {
      titleInput.dataset.playId = activePlayId;
      titleInput.value = playTitle;
    } else if (document.activeElement !== titleInput && titleInput.value !== playTitle) {
      titleInput.value = playTitle;
    }
  }
  if (sitEl) {
    if (sitEl.textContent !== playSituation) {
      sitEl.textContent = playSituation;
    }
    sitEl.hidden = !playSituation;
  }

  const saveBtn = el.querySelector('[data-role="save-play-btn"]');
  const saveLabelEl = el.querySelector('[data-role="save-play-label"]');
  const isDirty = Boolean(state?.isDirty);
  if (saveBtn) {
    saveBtn.classList.toggle('is-dirty', isDirty);
    saveBtn.classList.toggle('is-saved', !isDirty);
  }
  if (saveLabelEl) {
    saveLabelEl.textContent = isDirty ? 'Save' : 'Saved ✓';
  }

  const pinActiveBtn = el.querySelector('[data-role="pin-active-btn"]');
  if (pinActiveBtn) {
    const isPinned = Boolean(activePlay?.pinnedToQuickDeck);
    pinActiveBtn.classList.toggle('is-pinned', isPinned);
    pinActiveBtn.setAttribute('aria-pressed', String(isPinned));
    pinActiveBtn.title = isPinned ? 'Pinned to Quick-Deck (tap to unpin)' : 'Pin to Quick-Deck';
  }

  // 2. Timeout Quick-Deck strip (preserve horizontal scroll across updates)
  const pinnedPlays = plays.filter((p) => p && p.pinnedToQuickDeck === true);
  const quickDeckSig = `${activePlayId}::${pinnedPlays
    .map((p) => `${p.id}|${p.title}|${p.situation || ''}`)
    .join(';')}`;

  const scrollEl = el.querySelector('[data-role="quickdeck-scroll"]');
  if (scrollEl && el._quickDeckSig !== quickDeckSig) {
    el._quickDeckSig = quickDeckSig;
    const prevScrollLeft = scrollEl.scrollLeft;

    if (pinnedPlays.length === 0) {
      scrollEl.innerHTML = `
        <button type="button" class="quickdeck-empty-pill" data-action="open-library">
          ${getIconSvg('plus', 13)}
          <span>Pin plays in Library for 1-tap timeout recall</span>
        </button>
      `;
    } else {
      scrollEl.innerHTML = pinnedPlays
        .map((play) => {
          const isCurrent = play.id === activePlayId;
          const badge = play.situation ? `<span class="qd-pill-sit">${escapeHtml(play.situation)}</span>` : '';
          return `
            <button
              type="button"
              class="quickdeck-pill ${isCurrent ? 'is-active' : ''}"
              data-action="select-play"
              data-play-id="${escapeHtml(play.id)}"
              aria-pressed="${isCurrent}"
              title="${escapeHtml(play.title + (play.situation ? ' (' + play.situation + ')' : ''))}"
            >
              ${badge}
              <span class="qd-pill-title">${escapeHtml(play.title)}</span>
            </button>
          `;
        })
        .join('');
    }

    scrollEl.scrollLeft = prevScrollLeft;
  }

  // 3. Shot Clock & Exclusion Timer (updated in-place so active clicks are never dropped)
  const timers = state?.timers || {
    shotClock: 30,
    shotMax: 30,
    shotRunning: false,
    exclusionClock: 20,
    exclusionRunning: false
  };

  const shotWidget = el.querySelector('[data-role="shot-widget"]');
  const shotValueEl = el.querySelector('[data-role="shot-value"]');
  const shotToggleBtn = el.querySelector('[data-role="shot-toggle"]');
  const shot30Btn = el.querySelector('[data-role="shot-30"]');
  const shot20Btn = el.querySelector('[data-role="shot-20"]');

  const shotText = formatClockSeconds(timers.shotClock);
  if (shotValueEl && shotValueEl.textContent !== shotText) {
    shotValueEl.textContent = shotText;
  }
  if (shotWidget) {
    shotWidget.classList.toggle('is-running', Boolean(timers.shotRunning));
    shotWidget.classList.toggle('is-urgent', timers.shotClock > 0 && timers.shotClock <= 5);
    shotWidget.classList.toggle('is-expired', timers.shotClock <= 0);
  }
  if (shotToggleBtn) {
    shotToggleBtn.setAttribute('aria-pressed', String(Boolean(timers.shotRunning)));
  }
  if (shot30Btn) {
    shot30Btn.classList.toggle('is-active', timers.shotMax === 30);
  }
  if (shot20Btn) {
    shot20Btn.classList.toggle('is-active', timers.shotMax === 20);
  }

  const exclWidget = el.querySelector('[data-role="excl-widget"]');
  const exclValueEl = el.querySelector('[data-role="excl-value"]');
  const exclToggleBtn = el.querySelector('[data-role="excl-toggle"]');
  const exclText = formatClockSeconds(timers.exclusionClock);

  if (exclValueEl && exclValueEl.textContent !== exclText) {
    exclValueEl.textContent = exclText;
  }
  if (exclWidget) {
    exclWidget.classList.toggle('is-running', Boolean(timers.exclusionRunning));
    exclWidget.classList.toggle('is-urgent', timers.exclusionClock > 0 && timers.exclusionClock <= 5);
    exclWidget.classList.toggle('is-expired', timers.exclusionClock <= 0);
  }
  if (exclToggleBtn) {
    exclToggleBtn.setAttribute('aria-pressed', String(Boolean(timers.exclusionRunning)));
  }

  // 4. Mode & Utility Controls
  const appMode = state?.appMode === 'classroom' ? 'classroom' : 'poolside';
  const poolsideBtn = el.querySelector('[data-role="mode-poolside"]');
  const classroomBtn = el.querySelector('[data-role="mode-classroom"]');

  if (poolsideBtn) {
    const active = appMode === 'poolside';
    poolsideBtn.classList.toggle('is-active', active);
    poolsideBtn.setAttribute('aria-pressed', String(active));
  }
  if (classroomBtn) {
    const active = appMode === 'classroom';
    classroomBtn.classList.toggle('is-active', active);
    classroomBtn.setAttribute('aria-pressed', String(active));
  }

  const theme = state?.theme === 'daylight' ? 'daylight' : 'dark';
  const themeBtn = el.querySelector('[data-role="theme-btn"]');
  if (themeBtn && themeBtn.dataset.renderedTheme !== theme) {
    themeBtn.dataset.renderedTheme = theme;
    const isDark = theme === 'dark';
    themeBtn.innerHTML = `${getIconSvg(isDark ? 'sun' : 'moon', 16)}<span>${isDark ? 'Daylight' : 'Dark'}</span>`;
    themeBtn.title = isDark ? 'Switch to High-Contrast Daylight Theme' : 'Switch to Dark Studio Theme';
  }

  const libraryBtn = el.querySelector('[data-role="library-btn"]');
  if (libraryBtn) {
    const active = state?.drawerOpen === 'library';
    libraryBtn.classList.toggle('is-active', active);
    libraryBtn.setAttribute('aria-pressed', String(active));
  }

  const rostersBtn = el.querySelector('[data-role="rosters-btn"]');
  if (rostersBtn) {
    const active = state?.drawerOpen === 'rosters';
    rostersBtn.classList.toggle('is-active', active);
    rostersBtn.setAttribute('aria-pressed', String(active));
  }
}
