(function attachPentaRuntimeUi(global) {
  const uiRuntimeCache = {
    roleTooltips: new Map(),
    spellTooltips: new Map(),
    pokerTooltip: {
      value: "",
      createdAt: 0,
      lastUsedAt: 0,
      useCount: 0,
    },
    heroCardTooltipPasses: 0,
    lastHeroCardTooltipAt: 0,
  };

  function markUiCacheUsage(entry) {
    if (!entry) return entry;
    entry.lastUsedAt = Date.now();
    entry.useCount = (entry.useCount || 0) + 1;
    return entry;
  }

  function getUiCacheSnapshot() {
    return {
      roleTooltips: [...uiRuntimeCache.roleTooltips.entries()].map(([key, entry]) => ({
        key,
        createdAt: entry.createdAt || 0,
        lastUsedAt: entry.lastUsedAt || 0,
        useCount: entry.useCount || 0,
      })),
      spellTooltips: [...uiRuntimeCache.spellTooltips.entries()].map(([key, entry]) => ({
        key,
        createdAt: entry.createdAt || 0,
        lastUsedAt: entry.lastUsedAt || 0,
        useCount: entry.useCount || 0,
      })),
      pokerTooltip: {
        createdAt: uiRuntimeCache.pokerTooltip.createdAt || 0,
        lastUsedAt: uiRuntimeCache.pokerTooltip.lastUsedAt || 0,
        useCount: uiRuntimeCache.pokerTooltip.useCount || 0,
      },
      heroCardTooltipPasses: uiRuntimeCache.heroCardTooltipPasses,
      lastHeroCardTooltipAt: uiRuntimeCache.lastHeroCardTooltipAt,
    };
  }

  function getStorageSafe(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function setStorageSafe(key, value) {
    try {
      global.localStorage.setItem(key, value);
    } catch (_) {
      // Ignore storage failures in local-file mode.
    }
  }

  function formatSpellTooltip(spell, owner = null) {
    const cacheKey = owner
      ? null
      : `${spell?.key || "unknown"}|${spell?.name || ""}|${spell?.range || 0}|${spell?.minRange || 0}|${spell?.damage || 0}|${spell?.usesPerTurn || 0}|${spell?.cooldownTurns || 0}|${spell?.desc || ""}`;
    if (cacheKey && uiRuntimeCache.spellTooltips.has(cacheKey)) {
      return markUiCacheUsage(uiRuntimeCache.spellTooltips.get(cacheKey)).value;
    }
    const range = owner ? getSpellRange(owner, spell) : spell.range;
    const minRange = owner ? getSpellMinRange(owner, spell) : (spell.minRange || 0);
    const damage = getSpellDamageText(spell, owner);
    const cooldown = spell.cooldownTurns ? `\nCooldown: ${spell.cooldownTurns} tours` : "";
    const uses = isAutoAttack(spell)
      ? "\nUtilisations: 1/tour (action auto)"
      : spell.usesPerTurn > 1
      ? `\nUtilisations: ${spell.usesPerTurn}/tour`
      : "";
    const rangeLabel = owner && isOmniMeleeAutoAttack(owner, spell)
      ? "1 (cac + diagonales)"
      : minRange > 0
      ? `${minRange}-${range}`
      : `${range}`;
    const value = `${spell.name}\nPortee: ${rangeLabel} · Dmg: ${damage}${uses}${cooldown}\n${spell.desc}`;
    if (cacheKey) {
      uiRuntimeCache.spellTooltips.set(cacheKey, markUiCacheUsage({
        value,
        createdAt: Date.now(),
        lastUsedAt: 0,
        useCount: 0,
      }));
    }
    return value;
  }

  function formatRoleTooltip(role) {
    const roleSpells = buildAbilityListForRole(role, false);
    const roleCacheKey = `${role}|${(ROLE_DATA[role]?.name || role)}|${roleSpells.map((spell) => `${spell.key}:${spell.name}:${spell.range || 0}:${spell.minRange || 0}:${spell.damage || 0}:${spell.usesPerTurn || 0}:${spell.cooldownTurns || 0}:${spell.desc || ""}`).join("||")}`;
    const cached = uiRuntimeCache.roleTooltips.get(roleCacheKey);
    if (cached) return markUiCacheUsage(cached).value;
    const tooltipOwner = { role, team: "HERO", pokerHand: "Rien", x: -99, y: -99 };
    const spells = roleSpells
      .map((spell) => formatSpellTooltip(spell, tooltipOwner))
      .join("\n\n");
    const value = `${ROLE_DATA[role].name}\n${spells}`;
    uiRuntimeCache.roleTooltips.set(roleCacheKey, markUiCacheUsage({
      value,
      createdAt: Date.now(),
      lastUsedAt: 0,
      useCount: 0,
    }));
    return value;
  }

  function buildPokerTooltip() {
    if (uiRuntimeCache.pokerTooltip.value) {
      return markUiCacheUsage(uiRuntimeCache.pokerTooltip).value;
    }
    const order = [
      { hand: "Rien", icon: "·" },
      { hand: "Paire", icon: "🂡" },
      { hand: "Double paire", icon: "🂱" },
      { hand: "Brelan", icon: "🎯" },
      { hand: "Suite", icon: "📈" },
      { hand: "Full House", icon: "🏠" },
      { hand: "Carré", icon: "💥" },
      { hand: "PENTA", icon: "👑" },
    ];
    uiRuntimeCache.pokerTooltip.value = [
      "🎲 DES CHROMA",
      "Base : somme des 5 dés = dégâts de base",
      "Faces : 1 · 2 · 3 · 4 · 5 · 5",
      "",
      "⚡ CHARGE DE 5",
      "Un 5 se fige.",
      "Un nouveau 5 prolonge les 5 figés.",
      "Un 1 annule tous les 5 figés.",
      "",
      "🃏 MAINS POKER",
      ...order.map(({ hand, icon }) => `${icon} ${hand} : ${POKER_BONUS[hand] || "—"}`),
    ].join("\n");
    uiRuntimeCache.pokerTooltip.createdAt = Date.now();
    return markUiCacheUsage(uiRuntimeCache.pokerTooltip).value;
  }

  function applyHeroCardSpellTooltips() {
    uiRuntimeCache.heroCardTooltipPasses += 1;
    uiRuntimeCache.lastHeroCardTooltipAt = Date.now();
    document.querySelectorAll(".hero-card").forEach((card) => {
      const role = card.dataset.role;
      if (!role || !HERO_SPELLS[role]) return;
      card.dataset.tooltip = formatRoleTooltip(role);
    });
  }

  function getActionBoardViewportRect() {
    return actionBoardEl?.parentElement?.getBoundingClientRect() || {
      width: global.innerWidth,
      height: global.innerHeight,
    };
  }

  function getDefaultActionBoardLayout() {
    const rect = getActionBoardViewportRect();
    const width = Math.max(
      ACTION_BOARD_MIN_WIDTH,
      Math.min(760, ACTION_BOARD_MAX_WIDTH, rect.width - (ACTION_BOARD_MARGIN * 2)),
    );
    const height = width / ACTION_BOARD_ASPECT;
    return {
      left: Math.max(ACTION_BOARD_MARGIN, 16),
      top: Math.max(ACTION_BOARD_MARGIN, rect.height - height - 16),
      width,
    };
  }

  function normalizeActionBoardLayout(layout) {
    const rect = getActionBoardViewportRect();
    const maxWidth = Math.max(
      ACTION_BOARD_MIN_WIDTH,
      Math.min(ACTION_BOARD_MAX_WIDTH, rect.width - (ACTION_BOARD_MARGIN * 2)),
    );
    const width = Math.max(
      ACTION_BOARD_MIN_WIDTH,
      Math.min(Number(layout?.width) || ACTION_BOARD_MIN_WIDTH, maxWidth),
    );
    const height = width / ACTION_BOARD_ASPECT;
    const maxLeft = Math.max(ACTION_BOARD_MARGIN, rect.width - width - ACTION_BOARD_MARGIN);
    const maxTop = Math.max(ACTION_BOARD_MARGIN, rect.height - height - ACTION_BOARD_MARGIN);
    const left = Math.max(
      ACTION_BOARD_MARGIN,
      Math.min(Number(layout?.left) || ACTION_BOARD_MARGIN, maxLeft),
    );
    const top = Math.max(
      ACTION_BOARD_MARGIN,
      Math.min(Number(layout?.top) || ACTION_BOARD_MARGIN, maxTop),
    );
    return { left, top, width, height };
  }

  function saveActionBoardLayout(layout) {
    setStorageSafe(ACTION_BOARD_LAYOUT_KEY, JSON.stringify({
      left: Math.round(layout.left),
      top: Math.round(layout.top),
      width: Math.round(layout.width),
    }));
  }

  function loadActionBoardLayout() {
    const raw = getStorageSafe(ACTION_BOARD_LAYOUT_KEY);
    if (!raw) return getDefaultActionBoardLayout();
    try {
      return normalizeActionBoardLayout(JSON.parse(raw));
    } catch (_) {
      return getDefaultActionBoardLayout();
    }
  }

  function getCurrentActionBoardLayout() {
    if (!actionBoardEl) return getDefaultActionBoardLayout();
    const width = actionBoardEl.offsetWidth || 0;
    const left = parseFloat(actionBoardEl.style.left || "0");
    const top = parseFloat(actionBoardEl.style.top || "0");
    return normalizeActionBoardLayout({ left, top, width });
  }

  function applyActionBoardLayout(layout, { persist = true } = {}) {
    if (!actionBoardEl) return;
    const next = normalizeActionBoardLayout(layout);
    const textScale = Math.max(0.68, Math.min(1.6, next.width / 760));
    actionBoardEl.style.left = `${next.left}px`;
    actionBoardEl.style.top = `${next.top}px`;
    actionBoardEl.style.bottom = "auto";
    actionBoardEl.style.width = `${next.width}px`;
    actionBoardEl.style.setProperty("--ui-text-scale", `${textScale}`);
    if (persist) saveActionBoardLayout(next);
  }

  function beginActionBoardMove(event) {
    if (!actionBoardEl || event.button !== 1) return;
    if (event.target?.closest?.(".action-board-resize-corner")) return;
    event.preventDefault();
    event.stopPropagation();
    const layout = getCurrentActionBoardLayout();
    actionBoardGesture = {
      type: "move",
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      layout,
    };
    actionBoardEl.classList.add("dragging-ui");
    actionBoardEl.setPointerCapture?.(event.pointerId);
    suppressBoardClickUntil = Date.now() + 250;
  }

  function beginActionBoardResize(event) {
    if (!actionBoardEl || event.button !== 0) return;
    const cornerEl = event.target?.closest?.(".action-board-resize-corner");
    const corner = cornerEl?.dataset?.corner;
    if (!corner) return;
    event.preventDefault();
    event.stopPropagation();
    const layout = getCurrentActionBoardLayout();
    actionBoardGesture = {
      type: "resize",
      corner,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      layout,
    };
    actionBoardEl.classList.add("resizing-ui");
    cornerEl?.setPointerCapture?.(event.pointerId);
    suppressBoardClickUntil = Date.now() + 250;
  }

  function updateActionBoardGesture(event) {
    if (!actionBoardGesture || event.pointerId !== actionBoardGesture.pointerId) return;
    if (actionBoardGesture.type === "move") {
      const dx = event.clientX - actionBoardGesture.startX;
      const dy = event.clientY - actionBoardGesture.startY;
      applyActionBoardLayout({
        left: actionBoardGesture.layout.left + dx,
        top: actionBoardGesture.layout.top + dy,
        width: actionBoardGesture.layout.width,
      }, { persist: false });
      return;
    }
    if (actionBoardGesture.type === "resize") {
      const dx = event.clientX - actionBoardGesture.startX;
      const dy = event.clientY - actionBoardGesture.startY;
      const startWidth = actionBoardGesture.layout.width;
      const startHeight = startWidth / ACTION_BOARD_ASPECT;
      const corner = actionBoardGesture.corner || "se";
      let widthDelta = dx;
      if (corner === "se") widthDelta = Math.abs(dx) >= Math.abs(dy * ACTION_BOARD_ASPECT) ? dx : dy * ACTION_BOARD_ASPECT;
      else if (corner === "sw") widthDelta = Math.abs(dx) >= Math.abs(dy * ACTION_BOARD_ASPECT) ? -dx : dy * ACTION_BOARD_ASPECT;
      else if (corner === "ne") widthDelta = Math.abs(dx) >= Math.abs(dy * ACTION_BOARD_ASPECT) ? dx : -dy * ACTION_BOARD_ASPECT;
      else if (corner === "nw") widthDelta = Math.abs(dx) >= Math.abs(dy * ACTION_BOARD_ASPECT) ? -dx : -dy * ACTION_BOARD_ASPECT;
      const nextWidth = startWidth + widthDelta;
      const nextHeight = nextWidth / ACTION_BOARD_ASPECT;
      let nextLeft = actionBoardGesture.layout.left;
      let nextTop = actionBoardGesture.layout.top;
      if (corner === "sw" || corner === "nw") {
        nextLeft = actionBoardGesture.layout.left + (startWidth - nextWidth);
      }
      if (corner === "ne" || corner === "nw") {
        nextTop = actionBoardGesture.layout.top + (startHeight - nextHeight);
      }
      applyActionBoardLayout({
        left: nextLeft,
        top: nextTop,
        width: nextWidth,
      }, { persist: false });
    }
  }

  function endActionBoardGesture(event) {
    if (!actionBoardGesture || event.pointerId !== actionBoardGesture.pointerId) return;
    actionBoardEl?.classList.remove("dragging-ui", "resizing-ui");
    applyActionBoardLayout(getCurrentActionBoardLayout(), { persist: true });
    actionBoardGesture = null;
  }

  global.PentaRuntimeUi = {
    applyActionBoardLayout,
    applyHeroCardSpellTooltips,
    beginActionBoardMove,
    beginActionBoardResize,
    buildPokerTooltip,
    endActionBoardGesture,
    formatRoleTooltip,
    formatSpellTooltip,
    getCurrentActionBoardLayout,
    getDefaultActionBoardLayout,
    getStorageSafe,
    getUiCacheSnapshot,
    loadActionBoardLayout,
    normalizeActionBoardLayout,
    saveActionBoardLayout,
    setStorageSafe,
    updateActionBoardGesture,
  };

  global.applyActionBoardLayout = applyActionBoardLayout;
  global.applyHeroCardSpellTooltips = applyHeroCardSpellTooltips;
  global.beginActionBoardMove = beginActionBoardMove;
  global.beginActionBoardResize = beginActionBoardResize;
  global.buildPokerTooltip = buildPokerTooltip;
  global.endActionBoardGesture = endActionBoardGesture;
  global.formatRoleTooltip = formatRoleTooltip;
  global.formatSpellTooltip = formatSpellTooltip;
  global.getCurrentActionBoardLayout = getCurrentActionBoardLayout;
  global.getDefaultActionBoardLayout = getDefaultActionBoardLayout;
  global.getStorageSafe = getStorageSafe;
  global.getUiCacheSnapshot = getUiCacheSnapshot;
  global.loadActionBoardLayout = loadActionBoardLayout;
  global.normalizeActionBoardLayout = normalizeActionBoardLayout;
  global.saveActionBoardLayout = saveActionBoardLayout;
  global.setStorageSafe = setStorageSafe;
  global.updateActionBoardGesture = updateActionBoardGesture;
})(window);
