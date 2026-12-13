import {
  PLAY_CATEGORIES,
  getIconSvg,
  getPositionRoleShort,
  mapPositionNumber
} from '../types/constants.js';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cloneRosters(rosters) {
  const src = rosters || {};
  return {
    whiteName: src.whiteName || 'Home (White)',
    blueName: src.blueName || 'Opponent (Blue)',
    white: Array.isArray(src.white) ? src.white.map((p) => ({ ...p })) : [],
    blue: Array.isArray(src.blue) ? src.blue.map((p) => ({ ...p })) : []
  };
}

function normalizeRostersDraft(draft) {
  const cleanTeam = (list) =>
    (Array.isArray(list) ? list : []).map((p) => {
      const parsedCap = parseInt(String(p.capNumber ?? '').trim(), 10);
      const fallbackCap = p.isGoalie || p.positionNumber === 0 ? 1 : (Number(p.positionNumber) || 0) + 1;
      return {
        ...p,
        capNumber: Number.isFinite(parsedCap) && parsedCap > 0 ? parsedCap : fallbackCap,
        name: String(p.name ?? '').trim() || (p.isGoalie || p.positionNumber === 0 ? 'GK' : `Player ${p.positionNumber ?? ''}`).trim(),
        isLeftHanded: Boolean(p.isLeftHanded)
      };
    });

  return {
    whiteName: String(draft?.whiteName ?? '').trim() || 'Home (White)',
    blueName: String(draft?.blueName ?? '').trim() || 'Opponent (Blue)',
    white: cleanTeam(draft?.white),
    blue: cleanTeam(draft?.blue)
  };
}

function ensureDrawerEvents(el) {
  if (el._drawerBound) return;
  el._drawerBound = true;

  el.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl || !el.contains(actionEl) || actionEl.disabled) return;

    const { state, actions } = el._ctx || {};
    if (!actions) return;

    const action = actionEl.dataset.action;
    if (action === 'close-drawer') {
      el._rosterDraft = null;
      el._rosterDirty = false;
      actions.onOpenDrawer?.(null);
    } else if (action === 'set-category') {
      actions.onSetDrawerCategory?.(actionEl.dataset.category || 'All');
    } else if (action === 'clear-search') {
      const searchInput = el.querySelector('[data-role="drawer-search"]');
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      actions.onSetDrawerSearch?.('');
    } else if (action === 'reset-filters') {
      const searchInput = el.querySelector('[data-role="drawer-search"]');
      if (searchInput) searchInput.value = '';
      actions.onSetDrawerSearch?.('');
      actions.onSetDrawerCategory?.('All');
    } else if (action === 'export-json') {
      actions.onExportJson?.();
    } else if (action === 'toggle-pin') {
      actions.onTogglePinPlay?.(actionEl.dataset.playId);
    } else if (action === 'load-play') {
      actions.onSelectPlay?.(actionEl.dataset.playId);
      actions.onOpenDrawer?.(null);
    } else if (action === 'print-play-card') {
      const playId = actionEl.dataset.playId;
      if (playId && playId !== state?.activePlay?.id) {
        actions.onSelectPlay?.(playId);
      }
      actions.onPrintPlay?.();
    } else if (action === 'duplicate-play') {
      actions.onDuplicatePlay?.(actionEl.dataset.playId);
    } else if (action === 'delete-play') {
      actions.onDeletePlay?.(actionEl.dataset.playId);
    }
  });

  el.addEventListener('input', (event) => {
    const target = event.target;
    const { actions } = el._ctx || {};

    if (target.matches('[data-role="drawer-search"]')) {
      actions?.onSetDrawerSearch?.(target.value);
      return;
    }

    if (target.matches('[data-role="new-play-title"]')) {
      const errEl = el.querySelector('[data-role="save-form-error"]');
      if (errEl) errEl.hidden = true;
      return;
    }

    if (target.matches('[data-team]') && el._rosterDraft) {
      el._rosterDirty = true;
      const team = target.dataset.team;
      const field = target.dataset.field;
      if (field === 'teamName') {
        if (team === 'white') el._rosterDraft.whiteName = target.value;
        if (team === 'blue') el._rosterDraft.blueName = target.value;
      } else {
        const idx = Number(target.dataset.index);
        const player = el._rosterDraft[team]?.[idx];
        if (player && (field === 'capNumber' || field === 'name')) {
          player[field] = target.value;
        }
      }
    }
  });

  el.addEventListener('change', (event) => {
    const target = event.target;
    const { actions } = el._ctx || {};

    if (target.matches('[data-role="import-json-input"]')) {
      const file = target.files && target.files[0];
      if (!file) return;
      if (typeof file.text === 'function') {
        file.text().then((text) => {
          if (text) actions?.onImportJson?.(text);
          target.value = '';
        });
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            actions?.onImportJson?.(reader.result);
          }
          target.value = '';
        };
        reader.readAsText(file);
      }
      return;
    }

    if (target.matches('[data-team][data-field="isLeftHanded"]') && el._rosterDraft) {
      el._rosterDirty = true;
      const team = target.dataset.team;
      const idx = Number(target.dataset.index);
      const player = el._rosterDraft[team]?.[idx];
      if (player) {
        player.isLeftHanded = Boolean(target.checked);
      }
    }
  });

  el.addEventListener('submit', (event) => {
    const form = event.target;
    const { actions } = el._ctx || {};
    if (!actions) return;

    if (form.matches('[data-role="save-play-form"]')) {
      event.preventDefault();
      const titleInput = form.querySelector('[data-role="new-play-title"]');
      const catSelect = form.querySelector('[data-role="new-play-category"]');
      const sitInput = form.querySelector('[data-role="new-play-situation"]');
      const errEl = form.querySelector('[data-role="save-form-error"]');

      const title = (titleInput?.value || '').trim();
      const category = catSelect?.value || '6v6 Offense';
      const situation = (sitInput?.value || '').trim() || category;

      if (!title) {
        if (errEl) {
          errEl.textContent = 'Enter a play title before saving.';
          errEl.hidden = false;
        }
        titleInput?.focus();
        return;
      }

      if (errEl) errEl.hidden = true;
      actions.onSaveNewPlay?.(title, category, situation);
      if (titleInput) titleInput.value = '';
    } else if (form.matches('[data-role="roster-editor-form"]')) {
      event.preventDefault();
      const nextRosters = normalizeRostersDraft(el._rosterDraft || el._ctx?.state?.rosters);
      el._rosterDraft = null;
      el._rosterDirty = false;
      actions.onUpdateRosters?.(nextRosters);
      actions.onOpenDrawer?.(null);
    }
  });

  el.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      const { actions } = el._ctx || {};
      el._rosterDraft = null;
      el._rosterDirty = false;
      actions?.onOpenDrawer?.(null);
      return;
    }

    if (event.target.matches('input, select, textarea')) {
      event.stopPropagation();
    }
  });
}

function buildLibraryShell(el, state) {
  const saveCategories = PLAY_CATEGORIES.filter((c) => c !== 'All');
  const activePlayCat = saveCategories.includes(state?.activePlay?.category)
    ? state.activePlay.category
    : saveCategories[0] || '6v6 Offense';

  const categoryOptionsHtml = saveCategories
    .map(
      (cat) =>
        `<option value="${escapeHtml(cat)}" ${cat === activePlayCat ? 'selected' : ''}>${escapeHtml(cat)}</option>`
    )
    .join('');

  el.innerHTML = `
    <div class="drawer-backdrop" data-action="close-drawer"></div>
    <div class="drawer-panel drawer-panel-library" role="dialog" aria-modal="true" aria-labelledby="library-drawer-title">
      <header class="drawer-header">
        <div class="drawer-title-group">
          ${getIconSvg('book', 20)}
          <h2 id="library-drawer-title" class="drawer-title">Playbook Library</h2>
          <span class="drawer-count-badge" data-role="library-count"></span>
        </div>
        <button type="button" class="drawer-close-btn" data-action="close-drawer" aria-label="Close Playbook Library" title="Close">
          ${getIconSvg('x', 18)}
        </button>
      </header>

      <div class="drawer-body">
        <div class="library-toolbar">
          <div class="library-search-wrap">
            <span class="search-icon">${getIconSvg('search', 16)}</span>
            <input
              type="search"
              class="library-search-input"
              data-role="drawer-search"
              placeholder="Search plays, situations, tags..."
              aria-label="Search plays"
            />
            <button type="button" class="search-clear-btn" data-action="clear-search" data-role="clear-search" title="Clear search" aria-label="Clear search" hidden>
              ${getIconSvg('x', 14)}
            </button>
          </div>

          <div class="library-io-actions">
            <button type="button" class="drawer-btn drawer-btn-secondary" data-action="export-json" title="Export Playbook &amp; Rosters as JSON">
              ${getIconSvg('download', 15)}
              <span>Export JSON</span>
            </button>
            <label class="drawer-btn drawer-btn-secondary library-import-label" title="Import Playbook JSON file">
              ${getIconSvg('upload', 15)}
              <span>Import JSON</span>
              <input type="file" accept=".json,application/json" data-role="import-json-input" hidden />
            </label>
          </div>
        </div>

        <div class="library-categories" data-role="category-pills" role="tablist" aria-label="Play Categories"></div>

        <form class="save-play-form" data-role="save-play-form" novalidate>
          <div class="save-form-title">
            ${getIconSvg('save', 15)}
            <span>Save Current as New Play</span>
          </div>
          <div class="save-form-grid">
            <input
              type="text"
              class="drawer-input save-input-title"
              data-role="new-play-title"
              placeholder="New play title..."
              aria-label="New play title"
            />
            <select class="drawer-select" data-role="new-play-category" aria-label="Play category">
              ${categoryOptionsHtml}
            </select>
            <input
              type="text"
              class="drawer-input save-input-situation"
              data-role="new-play-situation"
              value="${escapeHtml(state?.activePlay?.situation || '')}"
              placeholder="Situation (e.g. 6v5 Man-Up)"
              aria-label="Play situation"
            />
            <button type="submit" class="drawer-btn drawer-btn-primary">
              ${getIconSvg('plus', 15)}
              <span>Save New Play</span>
            </button>
          </div>
          <p class="save-form-error" data-role="save-form-error" hidden></p>
        </form>

        <div class="play-cards-grid" data-role="play-cards-grid"></div>
      </div>
    </div>
  `;

  el._categorySig = null;
  el._cardsSig = null;
}

function renderLibraryContent(el, state) {
  if (el._currentMode !== 'library' || !el.querySelector('.drawer-panel-library')) {
    el._currentMode = 'library';
    el._rosterDraft = null;
    el._rosterDirty = false;
    buildLibraryShell(el, state);
  }

  const plays = Array.isArray(state?.plays) ? state.plays : [];
  const activePlayId = state?.activePlay?.id || '';
  const activeCategory = state?.drawerCategory || 'All';
  const searchQuery = state?.drawerSearch || '';

  // Keep search input value synced only when not focused
  const searchInput = el.querySelector('[data-role="drawer-search"]');
  if (searchInput && document.activeElement !== searchInput && searchInput.value !== searchQuery) {
    searchInput.value = searchQuery;
  }
  const clearSearchBtn = el.querySelector('[data-role="clear-search"]');
  if (clearSearchBtn) {
    clearSearchBtn.hidden = searchQuery.length === 0;
  }

  if (state?.saveAsRequested) {
    const newTitleInput = el.querySelector('[data-role="new-play-title"]');
    if (newTitleInput) {
      const baseTitle = state?.activePlay?.title || 'Play';
      newTitleInput.value = `${baseTitle} (Variation)`;
      setTimeout(() => {
        newTitleInput.focus();
        newTitleInput.select();
      }, 20);
    }
    el._ctx?.actions?.onClearSaveAsFlag?.();
  }

  // Category filter pills
  const catContainer = el.querySelector('[data-role="category-pills"]');
  const catSig = `${activeCategory}::${plays.map((p) => p.category).join(',')}`;
  if (catContainer && el._categorySig !== catSig) {
    el._categorySig = catSig;
    catContainer.innerHTML = PLAY_CATEGORIES.map((cat) => {
      const isSelected = activeCategory === cat;
      const count = cat === 'All' ? plays.length : plays.filter((p) => p.category === cat).length;
      return `
        <button
          type="button"
          class="category-pill ${isSelected ? 'is-active' : ''}"
          data-action="set-category"
          data-category="${escapeHtml(cat)}"
          role="tab"
          aria-selected="${isSelected}"
        >
          <span>${escapeHtml(cat)}</span>
          <span class="cat-count">${count}</span>
        </button>
      `;
    }).join('');
  }

  // Filtered plays grid
  const q = searchQuery.trim().toLowerCase();
  const filteredPlays = plays.filter((play) => {
    if (!play) return false;
    if (activeCategory !== 'All' && play.category !== activeCategory) return false;
    if (!q) return true;
    const hay = [
      play.title,
      play.category,
      play.situation,
      play.summary,
      ...(Array.isArray(play.tags) ? play.tags : [])
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  const countBadge = el.querySelector('[data-role="library-count"]');
  if (countBadge) {
    const countLabel =
      filteredPlays.length === plays.length
        ? `${plays.length} ${plays.length === 1 ? 'play' : 'plays'}`
        : `${filteredPlays.length} of ${plays.length} plays`;
    if (countBadge.textContent !== countLabel) {
      countBadge.textContent = countLabel;
    }
  }

  const cardsGrid = el.querySelector('[data-role="play-cards-grid"]');
  const cardsSig = `${activePlayId}::${plays.length}::${filteredPlays
    .map((p) => `${p.id}|${p.title}|${p.category}|${p.situation}|${p.summary}|${p.pinnedToQuickDeck}|${p.phases?.length || 0}`)
    .join(';')}`;

  if (cardsGrid && el._cardsSig !== cardsSig) {
    el._cardsSig = cardsSig;
    if (filteredPlays.length === 0) {
      cardsGrid.innerHTML = `
        <div class="library-empty-state">
          <p>No plays match the current search or category filter.</p>
          <button type="button" class="drawer-btn drawer-btn-secondary" data-action="reset-filters">
            Reset Filters
          </button>
        </div>
      `;
    } else {
      cardsGrid.innerHTML = filteredPlays
        .map((play) => {
          const isActive = play.id === activePlayId;
          const phaseCount = Array.isArray(play.phases) ? play.phases.length : 0;
          const isPinned = Boolean(play.pinnedToQuickDeck);
          return `
            <article class="play-card ${isActive ? 'is-active' : ''}" data-play-id="${escapeHtml(play.id)}">
              <div class="play-card-top">
                <div class="play-card-badges">
                  <span class="play-badge play-badge-cat">${escapeHtml(play.category || 'Play')}</span>
                  ${play.situation && play.situation !== play.category ? `<span class="play-badge play-badge-sit">${escapeHtml(play.situation)}</span>` : ''}
                  <span class="play-badge play-badge-phases">${phaseCount} ${phaseCount === 1 ? 'phase' : 'phases'}</span>
                </div>
                <button
                  type="button"
                  class="pin-btn ${isPinned ? 'is-pinned' : ''}"
                  data-action="toggle-pin"
                  data-play-id="${escapeHtml(play.id)}"
                  aria-pressed="${isPinned}"
                  title="${isPinned ? 'Unpin from Timeout Quick-Deck' : 'Pin to Timeout Quick-Deck'}"
                >
                  ${getIconSvg('pin', 14)}
                  <span>${isPinned ? 'Pinned' : 'Pin'}</span>
                </button>
              </div>

              <h3 class="play-card-title">${escapeHtml(play.title || 'Untitled Play')}</h3>
              <p class="play-card-summary">${escapeHtml(play.summary || 'Custom tactical sequence.')}</p>

              <div class="play-card-actions">
                <button type="button" class="card-btn card-btn-primary" data-action="load-play" data-play-id="${escapeHtml(play.id)}">
                  ${getIconSvg(isActive ? 'check' : 'play', 14)}
                  <span>${isActive ? 'Loaded' : 'Load'}</span>
                </button>
                <button type="button" class="card-btn" data-action="print-play-card" data-play-id="${escapeHtml(play.id)}" title="Print Storyboard Sheet">
                  ${getIconSvg('printer', 14)}
                  <span>Print</span>
                </button>
                <button type="button" class="card-btn" data-action="duplicate-play" data-play-id="${escapeHtml(play.id)}" title="Duplicate Play">
                  ${getIconSvg('copy', 14)}
                  <span>Duplicate</span>
                </button>
                <button
                  type="button"
                  class="card-btn card-btn-danger"
                  data-action="delete-play"
                  data-play-id="${escapeHtml(play.id)}"
                  ${plays.length <= 1 ? 'disabled' : ''}
                  title="${plays.length <= 1 ? 'Cannot delete the only remaining play' : 'Delete Play'}"
                >
                  ${getIconSvg('trash', 14)}
                  <span>Delete</span>
                </button>
              </div>
            </article>
          `;
        })
        .join('');
    }
  }
}

function renderRosterTeamRows(
  players,
  teamKey,
  numberingSystem = 'european',
  numberingLayout = '6v6'
) {
  const ordered = players
    .map((player, idx) => ({ player, idx }))
    .sort((a, b) => {
      const aGoalie = Boolean(a.player.isGoalie || a.player.positionNumber === 0);
      const bGoalie = Boolean(b.player.isGoalie || b.player.positionNumber === 0);
      if (aGoalie && !bGoalie) return -1;
      if (!aGoalie && bGoalie) return 1;
      return (
        mapPositionNumber(a.player.positionNumber, numberingSystem, numberingLayout) -
        mapPositionNumber(b.player.positionNumber, numberingSystem, numberingLayout)
      );
    });

  return ordered
    .map(({ player, idx }) => {
      const isGoalie = Boolean(player.isGoalie || player.positionNumber === 0);
      const posLabel = getPositionRoleShort(player.positionNumber, numberingSystem, numberingLayout);
      return `
        <div class="roster-player-row">
          <span class="roster-pos-badge ${isGoalie ? 'is-goalie' : ''}">${escapeHtml(posLabel)}</span>
          <input
            type="number"
            min="1"
            max="99"
            class="drawer-input roster-cap-input"
            data-team="${teamKey}"
            data-index="${idx}"
            data-field="capNumber"
            value="${escapeHtml(String(player.capNumber ?? ''))}"
            aria-label="${escapeHtml(`${teamKey} ${posLabel} cap number`)}"
          />
          <input
            type="text"
            class="drawer-input roster-name-input"
            data-team="${teamKey}"
            data-index="${idx}"
            data-field="name"
            value="${escapeHtml(player.name ?? '')}"
            placeholder="Player name"
            aria-label="${escapeHtml(`${teamKey} ${posLabel} player name`)}"
          />
          <label class="roster-lh-toggle" title="Left-Handed Shooter (LH)">
            <input
              type="checkbox"
              data-team="${teamKey}"
              data-index="${idx}"
              data-field="isLeftHanded"
              ${player.isLeftHanded ? 'checked' : ''}
            />
            <span>LH</span>
          </label>
        </div>
      `;
    })
    .join('');
}

function buildRostersShell(el, draft, numberingSystem = 'european', numberingLayout = '6v6') {
  const sysPrefix = numberingSystem === 'american' ? 'US' : 'EU';
  const layoutTag = numberingLayout === '6v5' ? '6v5' : '6v6';
  const sysBadge = `${sysPrefix} ${layoutTag}`;
  el.innerHTML = `
    <div class="drawer-backdrop" data-action="close-drawer"></div>
    <div class="drawer-panel drawer-panel-rosters" role="dialog" aria-modal="true" aria-labelledby="rosters-drawer-title">
      <header class="drawer-header">
        <div class="drawer-title-group">
          ${getIconSvg('users', 20)}
          <h2 id="rosters-drawer-title" class="drawer-title">Team Rosters &amp; Cap Assignments (${sysBadge})</h2>
        </div>
        <button type="button" class="drawer-close-btn" data-action="close-drawer" aria-label="Close Roster Editor" title="Close">
          ${getIconSvg('x', 18)}
        </button>
      </header>

      <form class="roster-editor-form" data-role="roster-editor-form">
        <div class="drawer-body roster-teams-grid">
          <section class="roster-team-card roster-team-white" aria-label="White Caps Roster">
            <div class="roster-team-header">
              <span class="team-cap-swatch team-cap-white" aria-hidden="true"></span>
              <label class="roster-team-label">
                <span>White Team Name</span>
                <input
                  type="text"
                  class="drawer-input"
                  data-team="white"
                  data-field="teamName"
                  value="${escapeHtml(draft.whiteName)}"
                  placeholder="Home (White)"
                />
              </label>
            </div>
            <div class="roster-columns-head">
              <span>Pos</span>
              <span>Cap #</span>
              <span>Player Name</span>
              <span>Hand</span>
            </div>
            <div class="roster-rows">
              ${renderRosterTeamRows(draft.white, 'white', numberingSystem, numberingLayout)}
            </div>
          </section>

          <section class="roster-team-card roster-team-blue" aria-label="Blue Caps Roster">
            <div class="roster-team-header">
              <span class="team-cap-swatch team-cap-blue" aria-hidden="true"></span>
              <label class="roster-team-label">
                <span>Blue Team Name</span>
                <input
                  type="text"
                  class="drawer-input"
                  data-team="blue"
                  data-field="teamName"
                  value="${escapeHtml(draft.blueName)}"
                  placeholder="Opponent (Blue)"
                />
              </label>
            </div>
            <div class="roster-columns-head">
              <span>Pos</span>
              <span>Cap #</span>
              <span>Player Name</span>
              <span>Hand</span>
            </div>
            <div class="roster-rows">
              ${renderRosterTeamRows(draft.blue, 'blue', numberingSystem, numberingLayout)}
            </div>
          </section>
        </div>

        <footer class="drawer-footer">
          <button type="button" class="drawer-btn drawer-btn-secondary" data-action="close-drawer">
            Cancel
          </button>
          <button type="submit" class="drawer-btn drawer-btn-primary" data-role="save-rosters">
            ${getIconSvg('check', 16)}
            <span>Save &amp; Close</span>
          </button>
        </footer>
      </form>
    </div>
  `;
}

function renderRostersContent(el, state) {
  const numberingSystem = state?.numberingSystem || 'european';
  const numberingLayout = state?.numberingLayout === '6v5' ? '6v5' : '6v6';
  if (
    el._currentMode !== 'rosters' ||
    !el.querySelector('.drawer-panel-rosters') ||
    (!el._rosterDirty &&
      (el._rosterNumberingSystem !== numberingSystem ||
        el._rosterNumberingLayout !== numberingLayout))
  ) {
    el._currentMode = 'rosters';
    el._rosterNumberingSystem = numberingSystem;
    el._rosterNumberingLayout = numberingLayout;
    el._rosterDraft = cloneRosters(state?.rosters);
    el._rosterDirty = false;
    buildRostersShell(el, el._rosterDraft, numberingSystem, numberingLayout);
  }
}

/**
 * Renders the Playbook Library modal or Team Rosters editor modal, or hides when closed.
 * Preserves input focus and draft state across background timer/animation re-renders.
 * @param {HTMLElement} el
 * @param {object} state
 * @param {object} actions
 */
export function renderPlaybookDrawer(el, state, actions) {
  if (!el) return;

  el._ctx = { state: state || {}, actions: actions || {} };
  ensureDrawerEvents(el);

  const drawerOpen = state?.drawerOpen || null;

  if (!drawerOpen) {
    el._currentMode = null;
    el._rosterDraft = null;
    el._rosterDirty = false;
    el._categorySig = null;
    el._cardsSig = null;
    if (!el.hidden || el.innerHTML !== '') {
      el.innerHTML = '';
      el.hidden = true;
      el.setAttribute('aria-hidden', 'true');
      el.classList.remove('is-open', 'drawer-library', 'drawer-rosters');
    }
    return;
  }

  el.hidden = false;
  el.setAttribute('aria-hidden', 'false');
  el.classList.add('is-open');

  if (drawerOpen === 'library') {
    el.classList.add('drawer-library');
    el.classList.remove('drawer-rosters');
    renderLibraryContent(el, state);
  } else if (drawerOpen === 'rosters') {
    el.classList.add('drawer-rosters');
    el.classList.remove('drawer-library');
    renderRostersContent(el, state);
  }
}
