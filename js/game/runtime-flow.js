(function attachPentaRuntimeFlow(global) {
  const WELCOME_STORAGE_KEY = "penta_rift_welcome_seen";

  function getStorageSafe(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function setStorageSafe(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {}
  }

  function getEarnedResurrectionCharges() {
    return Math.floor(waveNumber / 5);
  }

  function getAvailableResurrectionCharges() {
    return Math.max(0, getEarnedResurrectionCharges() - resurrectionChargesUsed);
  }

  function getPendingResurrectionNames() {
    return fallenHeroes.map((hero) => ROLE_DATA[hero.role]?.name || hero.role);
  }

  function getActiveUnit() {
    if (window.__pentaTurnController?.getActiveUnit) {
      return window.__pentaTurnController.getActiveUnit();
    }
    return units.find((unit) => unit.id === turnOrderIds[currentTurnIndex]) || null;
  }

  function getOrdinal(id) {
    if (window.__pentaTurnController?.getOrdinal) {
      return window.__pentaTurnController.getOrdinal(id);
    }
    const index = turnOrderIds.indexOf(id);
    return index >= 0 ? (ORDINALS[index] || `${index + 1}e`) : "—";
  }

  function isMobTurn() {
    if (window.__pentaTurnController?.isMobTurn) {
      return window.__pentaTurnController.isMobTurn();
    }
    const active = getActiveUnit();
    return active && active.team === "MOB";
  }

  function canUseCombatResurrection() {
    const active = getActiveUnit();
    return !!(
      gameStarted &&
      !deploymentPhase &&
      !mobsActing &&
      !isAnimating &&
      turnOrderIds.length &&
      active &&
      !active.isMob &&
      !healScreenEl.classList.contains("visible")
    );
  }

  function updateResurrectionButton() {
    if (window.__pentaCombatController?.updateResurrectionButton) {
      return window.__pentaCombatController.updateResurrectionButton();
    }
    const enabled = canUseCombatResurrection() && getAvailableResurrectionCharges() > 0 && fallenHeroes.length > 0;
    if (!enabled && combatResOverlay.classList.contains("visible")) closeCombatResurrection();
    return enabled;
  }

  function closeCombatResurrection() {
    if (window.__pentaCombatController?.closeCombatResurrection) {
      return window.__pentaCombatController.closeCombatResurrection();
    }
    combatResOverlay.classList.remove("visible");
  }

  function renderCombatResurrectionUI() {
    if (window.__pentaCombatController?.renderCombatResurrectionUI) {
      return window.__pentaCombatController.renderCombatResurrectionUI();
    }
    const charges = getAvailableResurrectionCharges();
    combatResChoices.innerHTML = "";
    if (charges <= 0) {
      combatResDesc.textContent = "Aucune charge disponible. Vous gagnez 1 charge toutes les 5 vagues.";
      return;
    }
    if (fallenHeroes.length <= 0) {
      combatResDesc.textContent = `${charges} charge(s) en reserve. Aucun heros n'est tombe pour l'instant.`;
      return;
    }
    combatResDesc.textContent = `${charges} charge(s) disponible(s). La resurrection est instantanee et ne consomme pas d'action. Le heros revient sur sa case de mort, ou sur une case adjacente libre si elle est occupee.`;
    fallenHeroes.forEach((fallen) => {
      const btn = document.createElement("button");
      const deathInfo = Number.isInteger(fallen.deathX) && Number.isInteger(fallen.deathY)
        ? `Retour pres de ${fallen.deathX + 1},${fallen.deathY + 1}`
        : "Retour au point de secours";
      btn.className = "resurrection-btn";
      btn.type = "button";
      btn.innerHTML = `<div class="name">${ROLE_DATA[fallen.role].name}</div><div class="meta">50% PV · ${deathInfo}</div>`;
      btn.addEventListener("click", () => reviveHeroInCombat(fallen.id));
      combatResChoices.appendChild(btn);
    });
  }

  function openCombatResurrection() {
    if (window.__pentaCombatController?.openCombatResurrection) {
      return window.__pentaCombatController.openCombatResurrection();
    }
    if (!canUseCombatResurrection()) return;
    renderCombatResurrectionUI();
    if (getAvailableResurrectionCharges() <= 0 || fallenHeroes.length <= 0) return;
    combatResOverlay.classList.add("visible");
  }

  function openGuide() {
    if (window.__pentaOverlaysController?.openGuide) {
      window.__pentaOverlaysController.openGuide();
      return;
    }
    guideOverlayEl.classList.add("visible");
  }

  function closeGuide() {
    if (window.__pentaOverlaysController?.closeGuide) {
      window.__pentaOverlaysController.closeGuide();
      return;
    }
    guideOverlayEl.classList.remove("visible");
  }

  function openLobbyConfirm() {
    if (window.__pentaOverlaysController?.openLobbyConfirm) {
      window.__pentaOverlaysController.openLobbyConfirm();
      return;
    }
    lobbyConfirmOverlayEl.classList.add("visible");
  }

  function closeLobbyConfirm() {
    if (window.__pentaOverlaysController?.closeLobbyConfirm) {
      window.__pentaOverlaysController.closeLobbyConfirm();
      return;
    }
    lobbyConfirmOverlayEl.classList.remove("visible");
  }

  function startGame() {
    if (window.__pentaTurnController?.startGame) {
      try {
        return window.__pentaTurnController.startGame();
      } catch (error) {
        console.error("[PENTA] turn-system startGame failed, using legacy flow", error);
        try {
          addLog("Le demarrage modulaire a echoue, reprise via le flux legacy.", "important");
        } catch (_) {}
      }
    }
    const selectedHeroes = getSelectedHeroes();
    applyActionBoardLayout(loadActionBoardLayout(), { persist: false });
    waveNumber = 1;
    roundNumber = 1;
    waveRoundNumber = 1;
    currentTurnIndex = 0;
    currentHeroSpawnPoints = [];
    heroRunStats = new Map();
    waveConfigs.clear();
    fallenHeroes = [];
    resurrectionChargesUsed = 0;
    spawnedUniqueObjects = new Map();
    lastMobKillHeroId = null;
    wavePrepActive = false;
    pendingCombatTurnOrderIds = [];
    combatTrackIndex = 0;
    firstWaveLaunching = false;
    walls = [];
    const heroSpawns = getHeroSpawnPoints(selectedHeroes.length);
    const heroReserved = new Set();
    const heroes = selectedHeroes.map((role, index) => {
      const preferred = heroSpawns[index] || getDeploymentDefaultSpawns()[0] || { x: 0, y: 0 };
      const spawn = findBestSpawnCell(preferred, heroReserved) || preferred;
      heroReserved.add(`${spawn.x},${spawn.y}`);
      return createUnit(`H${index + 1}`, "HERO", role, spawn.x, spawn.y, "→", waveNumber);
    });
    const previewMobs = spawnMobWave(waveNumber);
    heroes.forEach((hero) => ensureHeroRunStat(hero));
    units = [...heroes, ...previewMobs];
    selectedUnitId = null;
    selectedSpellIndex = null;
    iceZones = [];
    deadMarkers = [];
    mapObjects = [];
    waveSpawnPlans = [];
    totalKills = 0;
    totalTurns = 0;
    deploymentPhase = true;
    firstWaveLaunching = false;
    gameStarted = true;
    turnOrderIds = heroes.map((hero) => hero.id);
    currentTurnIndex = 0;
    heroes.forEach((unit) => {
      unit.actionsLeft = 0;
      unit.turnStartX = unit.x;
      unit.turnStartY = unit.y;
      unit.spellUsedCount = {};
      unit.autoAttacksUsed = 0;
      unit.turnActionsUsed = 0;
      unit.spellCastsUsed = 0;
      unit.freeFacingAfterMove = false;
      unit.exploredCells = new Set([`${unit.x},${unit.y}`]);
      if (!unit.exploredCellsRun) unit.exploredCellsRun = new Set();
      unit.exploredCellsRun.add(`${unit.x},${unit.y}`);
    });
    selectedUnitId = heroes[0]?.id || null;
    createBoard();
    updateWaveBar();
    renderBoard();
    renderHeroList();
    renderSpellPanel();
    renderMobList();
    updateTopbar();
    addLog("▶ Le Rift s'ouvre — les ennemis de la Vague 1 sont deja en place.", "wave-log");
    addLog("Deploiement : placez vos heros librement dans la zone de depart, observez les mobs, puis lancez la vague.", "important");
  }

  function beginFirstWaveCombat() {
    if (window.__pentaTurnController?.beginFirstWaveCombat) {
      return window.__pentaTurnController.beginFirstWaveCombat();
    }
    if (!deploymentPhase && !firstWaveLaunching) return;
    deploymentPhase = false;
    firstWaveLaunching = false;
    selectedSpellIndex = null;
    const existingMobs = units.filter((unit) => unit.team === "MOB");
    const mobs = existingMobs.length ? existingMobs : spawnMobWave(waveNumber);
    units = [...units.filter((unit) => unit.team === "HERO"), ...mobs];
    waveSpawnPlans = [];
    setupWaveSpawnPlans();
    rollInitiative();
    rollRoundDice();
    units.forEach((unit) => {
      unit.actionsLeft = unit.actionsMax;
      unit.turnStartX = unit.x;
      unit.turnStartY = unit.y;
      unit.spellUsedCount = {};
      unit.autoAttacksUsed = 0;
      unit.turnActionsUsed = 0;
      unit.spellCastsUsed = 0;
      unit.freeFacingAfterMove = false;
      if (!unit.exploredCells) unit.exploredCells = new Set();
      unit.exploredCells.add(`${unit.x},${unit.y}`);
      if (!unit.exploredCellsRun) unit.exploredCellsRun = new Set();
      unit.exploredCellsRun.add(`${unit.x},${unit.y}`);
    });
    const first = prepareActiveTurn();
    selectedUnitId = first ? first.id : null;
    renderBoard();
    renderHeroList();
    renderSpellPanel();
    renderMobList();
    updateTopbar();
    if (first) showTurnSplash(first);
    addLog(`⚡ Vague ${waveNumber} — ${getWaveConfig(waveNumber).mobs.map((role) => ROLE_DATA[role].name).join(", ")}`, "wave-log");
    addLog(`Ordre : ${turnOrderIds.map((id) => {
      const unit = units.find((entry) => entry.id === id);
      return unit ? ROLE_DATA[unit.role].name : id;
    }).join(" › ")}`, "important");
    if (isMobTurn()) setTimeout(() => runMobTurn(), 1200);
  }

  function nextWave() {
    if (window.__pentaTurnController?.nextWave) {
      return window.__pentaTurnController.nextWave();
    }
    const carriedPlans = waveSpawnPlans
      .filter((plan) => plan.hinted && !plan.spawned)
      .map((plan) => ({ ...plan, carriedOver: true }));
    const persistentObjects = mapObjects.filter((obj) => obj.kind === "pickup").map((obj) => ({ ...obj }));
    waveNumber += 1;
    waveRoundNumber = 1;
    gameStarted = false;
    mobsActing = false;
    aiOverlay.classList.remove("show");
    units.filter((unit) => unit.team === "HERO").forEach((unit) => {
      const nextMaxHp = getScaledRoleHp(unit.role, "HERO", waveNumber);
      const gainedHp = Math.max(0, nextMaxHp - unit.maxHp);
      unit.maxHp = nextMaxHp;
      unit.hp = Math.min(unit.maxHp, unit.hp + gainedHp);
      const heal = Math.round(unit.maxHp * 0.4);
      unit.hp = Math.min(unit.maxHp, unit.hp + heal);
      unit.poisons = [];
      unit.bleedDamage = 0;
      unit.exploredCells = new Set([`${unit.x},${unit.y}`]);
      if (!unit.exploredCellsRun) unit.exploredCellsRun = new Set();
      unit.exploredCellsRun.add(`${unit.x},${unit.y}`);
    });
    const newMobs = spawnMobWave(waveNumber);
    units = [...units.filter((unit) => unit.team === "HERO"), ...newMobs];
    mapObjects = persistentObjects;
    waveSpawnPlans = [];
    setupWaveSpawnPlans();
    carriedPlans.forEach((plan) => {
      spawnWavePlanObject(plan);
      addLog("✨ Une apparition annoncee survit au changement de vague.", plan.tier === "legendary" ? "important" : "");
    });
    rollInitiative();
    roundNumber += 1;
    rollRoundDice();
    units.forEach((unit) => {
      unit.wavePrepOnly = false;
      unit.actionsLeft = unit.actionsMax;
      unit.turnStartX = unit.x;
      unit.turnStartY = unit.y;
      unit.spellUsedCount = {};
      unit.autoAttacksUsed = 0;
      unit.turnActionsUsed = 0;
      unit.spellCastsUsed = 0;
      unit.freeFacingAfterMove = false;
      if (!unit.exploredCells) unit.exploredCells = new Set();
      unit.exploredCells.add(`${unit.x},${unit.y}`);
      if (!unit.exploredCellsRun) unit.exploredCellsRun = new Set();
      unit.exploredCellsRun.add(`${unit.x},${unit.y}`);
    });
    gameStarted = true;
    const first = beginWavePrepPhase();
    selectedUnitId = first ? first.id : null;
    selectedSpellIndex = null;
    updateWaveBar();
    renderBoard();
    renderHeroList();
    renderSpellPanel();
    renderMobList();
    updateTopbar();
    if (first) showTurnSplash(first);
    addLog(`⚡ Vague ${waveNumber} — ${getWaveConfig(waveNumber).mobs.map((role) => ROLE_DATA[role].name).join(", ")}`, "wave-log");
    if (wavePrepActive) {
      addLog("🪶 Repositionnement : chaque heros joue une fois avec ses PM normaux et sans PA avant les ennemis.", "important");
    } else if (isMobTurn()) {
      setTimeout(() => runMobTurn(), 1600);
    }
  }

  function updateWaveBar() {
    if (window.__pentaTurnController?.syncWaveProgress) {
      return window.__pentaTurnController.syncWaveProgress();
    }
    const pct = Math.min(100, (waveNumber / 20) * 100);
    waveBarFill.style.width = pct + "%";
    waveBarNum.textContent = waveNumber;
    waveNumRight.textContent = waveNumber;
    badgeWave.textContent = `Vague ${waveNumber}`;
  }

  function beginWavePrepPhase() {
    if (window.__pentaTurnController?.beginWavePrepPhase) {
      return window.__pentaTurnController.beginWavePrepPhase();
    }
    pendingCombatTurnOrderIds = [...turnOrderIds];
    const prepHeroes = units.filter((unit) => unit.team === "HERO");
    prepHeroes.forEach((unit) => {
      unit.wavePrepOnly = true;
      unit.move = unit.pmRoll;
      unit.moveLeft = unit.move;
      unit.actionsLeft = 0;
      unit.autoAttacksUsed = 0;
      unit.turnActionsUsed = 0;
      unit.spellUsedCount = {};
      unit.spellCastsUsed = 0;
      unit.freeFacingAfterMove = false;
    });
    turnOrderIds = prepHeroes.map((unit) => unit.id);
    wavePrepActive = turnOrderIds.length > 0;
    currentTurnIndex = 0;
    return prepareActiveTurn();
  }

  function finishWavePrepPhase() {
    if (window.__pentaTurnController?.finishWavePrepPhase) {
      return window.__pentaTurnController.finishWavePrepPhase();
    }
    wavePrepActive = false;
    units.forEach((unit) => {
      unit.wavePrepOnly = false;
      unit.move = unit.pmRoll;
      unit.moveLeft = unit.pmRoll;
      unit.actionsLeft = unit.actionsMax;
      unit.turnStartX = unit.x;
      unit.turnStartY = unit.y;
      unit.spellUsedCount = {};
      unit.autoAttacksUsed = 0;
      unit.turnActionsUsed = 0;
      unit.spellCastsUsed = 0;
      unit.freeFacingAfterMove = false;
      if (!unit.exploredCells) unit.exploredCells = new Set();
      unit.exploredCells.add(`${unit.x},${unit.y}`);
    });
    turnOrderIds = [...pendingCombatTurnOrderIds];
    pendingCombatTurnOrderIds = [];
    currentTurnIndex = 0;
    const first = prepareActiveTurn();
    selectedUnitId = first ? first.id : null;
    selectedSpellIndex = null;
    renderBoard();
    renderHeroList();
    renderSpellPanel();
    renderMobList();
    updateTopbar();
    if (first) showTurnSplash(first);
    addLog(`⚔️ Repositionnement termine. La vague ${waveNumber} commence.`, "important");
    if (isMobTurn()) setTimeout(() => runMobTurn(), 1000);
  }

  function closeEntryNotice() {
    if (window.__pentaEntryController?.closeEntryNotice) {
      window.__pentaEntryController.closeEntryNotice();
      return;
    }
    entryNoticeEl.classList.remove("visible");
  }

  function resetLobbySelection() {
    if (window.__pentaLobbyController?.resetSelection) {
      window.__pentaLobbyController.resetSelection();
      return;
    }
    document.querySelectorAll(".hero-card").forEach((card) => card.classList.remove("selected"));
    document.getElementById("entryInfo").textContent = "Selectionnez 3 heros";
    document.getElementById("enterBtn").disabled = true;
  }

  function returnToLobby(showNoticeKind = null) {
    try {
      window.__pentaSessionController?.syncReturnToLobby?.(showNoticeKind);
    } catch (error) {
      console.error("[PENTA] session syncReturnToLobby failed", error);
    }

    gameStarted = false;
    mobsActing = false;
    isAnimating = false;
    selectedSpellIndex = null;
    deploymentPhase = false;
    firstWaveLaunching = false;
    wavePrepActive = false;
    pendingCombatTurnOrderIds = [];

    try { aiOverlay?.classList.remove("show"); } catch (_) {}
    try { stopAmbience?.(); } catch (error) { console.error("[PENTA] stopAmbience failed", error); }
    try { gameOverScreenEl?.classList.remove("visible"); } catch (_) {}
    try { healScreenEl?.classList.remove("visible"); } catch (_) {}
    try { closeCombatResurrection?.(); } catch (error) { console.error("[PENTA] closeCombatResurrection failed", error); }
    try { waveAnnounceEl?.classList.remove("show"); } catch (_) {}
    try {
      if (musicUnlocked) startMenuMusic?.(true);
    } catch (error) {
      console.error("[PENTA] startMenuMusic failed", error);
    }

    if (window.__pentaEntryController?.showLobby) {
      try {
        window.__pentaEntryController.showLobby({ noticeKind: showNoticeKind });
        return;
      } catch (error) {
        console.error("[PENTA] entry controller showLobby failed", error);
      }
    }

    try { document.getElementById("mainApp")?.classList.remove("visible"); } catch (_) {}
    try { resetLobbySelection(); } catch (error) { console.error("[PENTA] resetLobbySelection failed", error); }
    try {
      if (entryScreenEl) entryScreenEl.style.display = "flex";
      if (showNoticeKind) openEntryNotice(showNoticeKind);
      else closeEntryNotice();
    } catch (error) {
      console.error("[PENTA] legacy lobby restore failed", error);
    }
  }

  function openEntryNotice(kind = "welcome") {
    if (window.__pentaEntryController?.openEntryNotice) {
      window.__pentaEntryController.openEntryNotice(kind);
      return;
    }
    const isDefeat = kind === "defeat";
    entryNoticeTitleEl.textContent = isDefeat ? "C'etait bien, mais tu peux faire mieux !" : "Bienvenue dans PENTA-TACTIQUE";
    entryNoticeBodyEl.textContent = isDefeat
      ? "Encore merci d'essayer Penta."
      : "Essayez de vous rendre le plus loin dans le Rift !\nQuelle equipe vous permettra d'y arriver?\nMerci d'avoir essaye !";
    entryNoticeBtn.textContent = isDefeat ? "Retour au Rift" : "Commencer";
    entryNoticeEl.classList.add("visible");
    if (kind === "welcome") setStorageSafe(WELCOME_STORAGE_KEY, "1");
  }

  function maybeShowWelcomeNotice() {
    if (window.__pentaEntryController?.maybeShowWelcomeNotice) {
      window.__pentaEntryController.maybeShowWelcomeNotice();
      return;
    }
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("welcome") === "1") {
        openEntryNotice("welcome");
        if (window.history && window.history.replaceState) {
          window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.hash}`);
        }
        return;
      }
    } catch (_) {}
    if (getStorageSafe(WELCOME_STORAGE_KEY) === "1") return;
    openEntryNotice("welcome");
  }

  function showWaveAnnounce(waveNum, cb) {
    const el = document.getElementById("waveAnnounce");
    const cfg = getWaveConfig(waveNum);
    const mobNames = [...new Set(cfg.mobs.map((role) => ROLE_DATA[role].name))].join(", ");
    document.getElementById("waveAnnTitle").textContent = `VAGUE ${waveNum}`;
    document.getElementById("waveAnnSub").textContent = mobNames.toUpperCase();
    el.classList.add("show");
    setTimeout(() => {
      el.classList.remove("show");
      if (cb) cb();
    }, 2600);
  }

  Object.assign(global, {
    beginFirstWaveCombat,
    beginWavePrepPhase,
    canUseCombatResurrection,
    closeCombatResurrection,
    closeEntryNotice,
    closeGuide,
    closeLobbyConfirm,
    finishWavePrepPhase,
    getActiveUnit,
    getAvailableResurrectionCharges,
    getEarnedResurrectionCharges,
    getOrdinal,
    getPendingResurrectionNames,
    isMobTurn,
    maybeShowWelcomeNotice,
    nextWave,
    openCombatResurrection,
    openEntryNotice,
    openGuide,
    openLobbyConfirm,
    renderCombatResurrectionUI,
    resetLobbySelection,
    returnToLobby,
    showWaveAnnounce,
    startGame,
    updateResurrectionButton,
    updateWaveBar,
  });

  global.PentaRuntimeFlow = {
    beginFirstWaveCombat,
    beginWavePrepPhase,
    canUseCombatResurrection,
    closeCombatResurrection,
    closeEntryNotice,
    closeGuide,
    closeLobbyConfirm,
    finishWavePrepPhase,
    getActiveUnit,
    getAvailableResurrectionCharges,
    getEarnedResurrectionCharges,
    getOrdinal,
    getPendingResurrectionNames,
    isMobTurn,
    maybeShowWelcomeNotice,
    nextWave,
    openCombatResurrection,
    openEntryNotice,
    openGuide,
    openLobbyConfirm,
    renderCombatResurrectionUI,
    resetLobbySelection,
    returnToLobby,
    showWaveAnnounce,
    startGame,
    updateResurrectionButton,
    updateWaveBar,
  };
})(window);
