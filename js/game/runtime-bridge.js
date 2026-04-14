(function attachPentaRuntimeBridge(global) {
  function syncGameplayAppState() {
    const appState = global.__pentaAppState;
    if (!appState) return;
    if (appState.board) {
      appState.board.width = boardW;
      appState.board.height = boardH;
      appState.board.cellSizeIndex = cellSizeIdx;
      appState.board.currentHeroSpawnPoints = currentHeroSpawnPoints;
      appState.board.cameraPan = boardCameraPan;
      appState.board.suppressClickUntil = suppressBoardClickUntil;
    }
    if (appState.map) {
      appState.map.blockedCells = activeChunkBlockedCells;
    }
    if (appState.run) {
      appState.run.units = units;
      appState.run.walls = walls;
      appState.run.iceZones = iceZones;
      appState.run.deadMarkers = deadMarkers;
      appState.run.selectedUnitId = selectedUnitId;
      appState.run.currentTurnIndex = currentTurnIndex;
      appState.run.gameStarted = gameStarted;
      appState.run.roundNumber = roundNumber;
      appState.run.waveNumber = waveNumber;
      appState.run.waveRoundNumber = waveRoundNumber;
      appState.run.selectedSpellIndex = selectedSpellIndex;
      appState.run.turnOrderIds = turnOrderIds;
      appState.run.isAnimating = isAnimating;
      appState.run.mobsActing = mobsActing;
      appState.run.totalKills = totalKills;
      appState.run.totalTurns = totalTurns;
      appState.run.heroRunStats = heroRunStats;
      appState.run.lastMobKillHeroId = lastMobKillHeroId;
      appState.run.fallenHeroes = fallenHeroes;
      appState.run.resurrectionChargesUsed = resurrectionChargesUsed;
      appState.run.deploymentPhase = deploymentPhase;
      appState.run.wavePrepActive = wavePrepActive;
      appState.run.pendingCombatTurnOrderIds = pendingCombatTurnOrderIds;
      appState.run.firstWaveLaunching = firstWaveLaunching;
      appState.run.waveConfigs = waveConfigs;
      appState.run.mapObjects = mapObjects;
      appState.run.waveSpawnPlans = waveSpawnPlans;
      appState.run.spawnedUniqueObjects = spawnedUniqueObjects;
    }
    if (appState.ui) {
      appState.ui.activeHitVfx = activeHitVfx;
      appState.ui.activeTileVfx = activeTileVfx;
      appState.ui.hoveredUnitId = hoveredUnitId;
      appState.ui.hoveredTopbarUnitId = hoveredTopbarUnitId;
      appState.ui.hoveredActionBoardIndex = hoveredActionBoardIndex;
      appState.ui.hoveredSpellCell = hoveredSpellCell;
      appState.ui.showPropBlockedTiles = showPropBlockedTiles;
      appState.ui.lastTopbarFocusId = lastTopbarFocusId;
      appState.ui.unitRenderEls = unitRenderEls;
      appState.ui.deadMarkerEls = deadMarkerEls;
    }
    if (appState.audio) {
      appState.audio.combatTrackIndex = combatTrackIndex;
    }
  }

  function syncBattleUiAppState() {
    syncGameplayAppState();
  }

  const pentaTurnState = {};
  Object.defineProperties(pentaTurnState, {
    currentHeroSpawnPoints: { get() { return currentHeroSpawnPoints; }, set(value) { currentHeroSpawnPoints = value; } },
    units: { get() { return units; }, set(value) { units = value; } },
    walls: { get() { return walls; }, set(value) { walls = value; } },
    iceZones: { get() { return iceZones; }, set(value) { iceZones = value; } },
    deadMarkers: { get() { return deadMarkers; }, set(value) { deadMarkers = value; } },
    selectedUnitId: { get() { return selectedUnitId; }, set(value) { selectedUnitId = value; } },
    currentTurnIndex: { get() { return currentTurnIndex; }, set(value) { currentTurnIndex = value; } },
    gameStarted: { get() { return gameStarted; }, set(value) { gameStarted = value; } },
    roundNumber: { get() { return roundNumber; }, set(value) { roundNumber = value; } },
    waveNumber: { get() { return waveNumber; }, set(value) { waveNumber = value; } },
    waveRoundNumber: { get() { return waveRoundNumber; }, set(value) { waveRoundNumber = value; } },
    selectedSpellIndex: { get() { return selectedSpellIndex; }, set(value) { selectedSpellIndex = value; } },
    turnOrderIds: { get() { return turnOrderIds; }, set(value) { turnOrderIds = value; } },
    isAnimating: { get() { return isAnimating; }, set(value) { isAnimating = value; } },
    mobsActing: { get() { return mobsActing; }, set(value) { mobsActing = value; } },
    totalKills: { get() { return totalKills; }, set(value) { totalKills = value; } },
    totalTurns: { get() { return totalTurns; }, set(value) { totalTurns = value; } },
    heroRunStats: { get() { return heroRunStats; }, set(value) { heroRunStats = value; } },
    lastMobKillHeroId: { get() { return lastMobKillHeroId; }, set(value) { lastMobKillHeroId = value; } },
    fallenHeroes: { get() { return fallenHeroes; }, set(value) { fallenHeroes = value; } },
    resurrectionChargesUsed: { get() { return resurrectionChargesUsed; }, set(value) { resurrectionChargesUsed = value; } },
    wavePrepActive: { get() { return wavePrepActive; }, set(value) { wavePrepActive = value; } },
    pendingCombatTurnOrderIds: { get() { return pendingCombatTurnOrderIds; }, set(value) { pendingCombatTurnOrderIds = value; } },
    deploymentPhase: { get() { return deploymentPhase; }, set(value) { deploymentPhase = value; } },
    firstWaveLaunching: { get() { return firstWaveLaunching; }, set(value) { firstWaveLaunching = value; } },
    activeHitVfx: { get() { return activeHitVfx; }, set(value) { activeHitVfx = value; } },
    activeTileVfx: { get() { return activeTileVfx; }, set(value) { activeTileVfx = value; } },
    hoveredUnitId: { get() { return hoveredUnitId; }, set(value) { hoveredUnitId = value; } },
    hoveredTopbarUnitId: { get() { return hoveredTopbarUnitId; }, set(value) { hoveredTopbarUnitId = value; } },
    hoveredActionBoardIndex: { get() { return hoveredActionBoardIndex; }, set(value) { hoveredActionBoardIndex = value; } },
    hoveredSpellCell: { get() { return hoveredSpellCell; }, set(value) { hoveredSpellCell = value; } },
    showPropBlockedTiles: { get() { return showPropBlockedTiles; }, set(value) { showPropBlockedTiles = value; } },
    combatTrackIndex: { get() { return combatTrackIndex; }, set(value) { combatTrackIndex = value; } },
    mapObjects: { get() { return mapObjects; }, set(value) { mapObjects = value; } },
    waveSpawnPlans: { get() { return waveSpawnPlans; }, set(value) { waveSpawnPlans = value; } },
    spawnedUniqueObjects: { get() { return spawnedUniqueObjects; }, set(value) { spawnedUniqueObjects = value; } },
    lastTopbarFocusId: { get() { return lastTopbarFocusId; }, set(value) { lastTopbarFocusId = value; } },
    waveConfigs: { get() { return waveConfigs; } },
    activeChunkBlockedCells: { get() { return activeChunkBlockedCells; } },
  });

  global.syncGameplayAppState = syncGameplayAppState;
  global.syncBattleUiAppState = syncBattleUiAppState;
  global.__pentaTurnState = pentaTurnState;

  global.__pentaBoardBridge = {
    get state() { return pentaTurnState; },
    syncAppState() { syncGameplayAppState(); },
    getBoardSize() { return { width: boardW, height: boardH }; },
    getCellSizes() { return CELL_SIZES; },
    getCellSizeIndex() { return cellSizeIdx; },
    setCellSizeIndex(value) { cellSizeIdx = value; },
    getBoardCameraPan() { return boardCameraPan; },
    setBoardCameraPan(value) { boardCameraPan = value; },
    getSuppressBoardClickUntil() { return suppressBoardClickUntil; },
    setSuppressBoardClickUntil(value) { suppressBoardClickUntil = value; },
    applyBoardCSS() { return applyBoardCSS(); },
    updateWallSpritesSize() { return updateWallSpritesSize(); },
    renderBoard() {
      if (global.__pentaRenderController?.renderBoard) {
        return global.__pentaRenderController.renderBoard();
      }
      return renderBoard();
    },
    renderHeroList() { return renderHeroList(); },
    renderSpellPanel() { return renderSpellPanel(); },
    renderMobList() { return renderMobList(); },
    updateTopbar() {
      if (global.__pentaBattleUiController?.updateTopbar) {
        return global.__pentaBattleUiController.updateTopbar();
      }
      return updateTopbar();
    },
    inBounds(x, y) { return inBounds(x, y); },
    manhattan(x1, y1, x2, y2) { return manhattan(x1, y1, x2, y2); },
    getTileHeight(x, y) {
      return typeof getTileHeight === "function" ? getTileHeight(x, y) : 0;
    },
    isDynamicWall(x, y) { return isDynamicWall(x, y); },
    isChunkMoveBlocked(x, y) { return isChunkMoveBlocked(x, y); },
    isTerrainWalkBlocked(x, y) { return isTerrainWalkBlocked(x, y); },
    isPointInsideIsoDiamond(event, el) { return isPointInsideIsoDiamond(event, el); },
    handleCellClick(x, y) { return handleCellClick(x, y); },
    positionBoardCell(cell, x, y, metrics) { return positionBoardCell(cell, x, y, metrics); },
    getIsoMetrics() { return getIsoMetrics(); },
    getWallImageBase() { return IMG; },
    getHoveredSpellCell() { return hoveredSpellCell; },
    setHoveredSpellCell(x, y) { return setHoveredSpellCell(x, y); },
    getGroupedHeroSpawnCells(count) { return getGroupedHeroSpawnCells(count); },
    getDeploymentDefaultSpawns() { return getDeploymentDefaultSpawns(); },
    canTraversePathCell(x, y, options) { return canTraversePathCell(x, y, options); },
    applyCellEffects(unit, options) { return applyCellEffects(unit, options); },
    breakInvis(unit) { return breakInvis(unit); },
    addLog(message, kind) { return addLog(message, kind); },
    getRoleName(role) { return ROLE_DATA[role]?.name || role; },
    getScreenPathDistance(points) { return getScreenPathDistance(points); },
    buildUnitScreenPathOffsets(pathCells) { return buildUnitScreenPathOffsets(pathCells); },
    scheduleUnitFootsteps(stepCount, durationMs) { return scheduleUnitFootsteps(stepCount, durationMs); },
    getUnitMoveSpeed() { return UNIT_MOVE_SPEED_PX_PER_S; },
    facingToDir(facing) { return facingToDir(facing); },
    updatePropVisionUI() { return updatePropVisionUI(); },
  };

  global.__pentaBattleUiBridge = {
    getState() {
      syncGameplayAppState();
      return {
        units,
        selectedUnitId,
        currentTurnIndex,
        gameStarted,
        roundNumber,
        waveNumber,
        waveRoundNumber,
        selectedSpellIndex,
        turnOrderIds,
        mobsActing,
        deploymentPhase,
        wavePrepActive,
        hoveredTopbarUnitId,
        hoveredActionBoardIndex,
        lastTopbarFocusId,
        fallenHeroes,
      };
    },
    setSelectedUnitId(value) {
      selectedUnitId = value;
      syncGameplayAppState();
    },
    setSelectedSpellIndex(value) {
      selectedSpellIndex = value;
      syncGameplayAppState();
    },
    clearHoveredSpellCell() {
      hoveredSpellCell = null;
    },
    setHoveredTopbarUnitId(value) {
      hoveredTopbarUnitId = value;
      syncGameplayAppState();
    },
    setHoveredActionBoardIndex(value) {
      hoveredActionBoardIndex = value;
      syncGameplayAppState();
    },
    setLastTopbarFocusId(value) {
      lastTopbarFocusId = value;
      syncGameplayAppState();
    },
    getRoleData() { return ROLE_DATA; },
    getUnitImgSrc(role) { return getUnitImgSrc(role); },
    getUnitImgFallback(role) { return getUnitImgFallback(role); },
    applyImgFallback(img, fallbackSrc) { return applyImgFallback(img, fallbackSrc); },
    getFocusedHero() { return getFocusedHero(); },
    getSpellList(unit) { return getSpellList(unit); },
    canUseSpell(unit, spell) { return canUseSpell(unit, spell); },
    isAutoAttack(spell) { return isAutoAttack(spell); },
    getAutoAttackCap(unit) { return getAutoAttackCap(unit); },
    getSpellCooldownRemaining(unit, spell) { return getSpellCooldownRemaining(unit, spell); },
    getRemainingActions(unit) { return getRemainingActions(unit); },
    getSpellRange(unit, spell) { return getSpellRange(unit, spell); },
    getSpellMinRange(unit, spell) { return getSpellMinRange(unit, spell); },
    isOmniMeleeAutoAttack(unit, spell) { return isOmniMeleeAutoAttack(unit, spell); },
    getSpellDamageText(spell, owner) { return getSpellDamageText(spell, owner); },
    getNalfeinMarkBonus(unit) { return getNalfeinMarkBonus(unit); },
    hasNalfeinMarks(unit) { return hasNalfeinMarks(unit); },
    buildSpellPreviewCells(caster, spell) { return buildSpellPreviewCells(caster, spell); },
    getPreviewLegendItems(preview) { return getPreviewLegendItems(preview); },
    getOrdinal(id) {
      if (global.__pentaTurnController?.getOrdinal) {
        return global.__pentaTurnController.getOrdinal(id);
      }
      return getOrdinal(id);
    },
    getSpellDmg(unit, spell) { return getSpellDmg(unit, spell); },
    canUseCombatResurrection() { return canUseCombatResurrection(); },
    getEarnedResurrectionCharges() { return getEarnedResurrectionCharges(); },
    getAvailableResurrectionCharges() { return getAvailableResurrectionCharges(); },
    setHoveredUnit(id) { return setHoveredUnit(id); },
    reviveHeroInCombat(heroId) { return reviveHeroInCombat(heroId); },
    renderBoard() {
      if (global.__pentaRenderController?.renderBoard) {
        return global.__pentaRenderController.renderBoard();
      }
      return renderBoard();
    },
    updateResurrectionButton() { return updateResurrectionButton(); },
    updateActionButtons() { return updateActionButtons(); },
  };

  global.__pentaRenderBridge = {
    getState() {
      syncGameplayAppState();
      return {
        units,
        deadMarkers,
        activeHitVfx,
        activeTileVfx,
        selectedUnitId,
        gameStarted,
        deploymentPhase,
        selectedSpellIndex,
        hoveredUnitId,
        hoveredSpellCell,
        showPropBlockedTiles,
        activeChunkBlockedCells,
        iceZones,
        waveSpawnPlans,
        mapObjects,
      };
    },
    setActiveHitVfx(value) {
      activeHitVfx = value;
      syncGameplayAppState();
    },
    setActiveTileVfx(value) {
      activeTileVfx = value;
      syncGameplayAppState();
    },
    setDeadMarkers(value) {
      deadMarkers = value;
      syncGameplayAppState();
    },
    getBoardCells() { return [...document.querySelectorAll(".cell")]; },
    getCell(x, y) { return getCell(x, y); },
    getDeploymentCells() { return getDeploymentCells(); },
    isOccupied(x, y) { return isOccupied(x, y); },
    getReachable(unit) { return getReachable(unit); },
    getFacingChoiceCells(unit) { return getFacingChoiceCells(unit); },
    getFacingCell(unit) { return getFacingCell(unit); },
    getFacingChoiceForCell(unit, x, y) { return getFacingChoiceForCell(unit, x, y); },
    getFocusedHero() { return getFocusedHero(); },
    getSpellList(unit) { return getSpellList(unit); },
    buildSpellPreviewCells(caster, spell) { return buildSpellPreviewCells(caster, spell); },
    getUnitAt(x, y) { return getUnitAt(x, y); },
    getHoverDamagePreview(caster, spell, target) { return getHoverDamagePreview(caster, spell, target); },
    renderBoardCanvas() { return renderBoardCanvas(); },
    getMapObjectImgSrc(type) { return getMapObjectImgSrc(type); },
    applyImgFallback(img, fallbackSrc) { return applyImgFallback(img, fallbackSrc); },
    getPickupHintSrc() { return PICKUP_IMG.hint; },
    createDeadMarkerEl(marker) { return createDeadMarkerEl(marker); },
    updateUnitRenderEl(unit, active) { return updateUnitRenderEl(unit, active); },
    getDeadMarkerEls() { return deadMarkerEls; },
    getUnitRenderEls() { return unitRenderEls; },
    getHitVfxFrameSrc(vfx, frame) {
      const role = vfx?.role;
      const color = ROLE_SIGNATURE_VFX_COLOR?.[role];
      if (!color) return "";
      const oddFrame = Math.max(1, ((Math.max(1, frame) - 1) * 2) + 1);
      const padded = String(oddFrame).padStart(4, "0");
      return `images/VFX/${color}/${padded}.png`;
    },
    getTileVfxFrameSrc(vfx, frame) {
      if (!vfx) return "";
      if (vfx.type === "ice_glyph_cast") return `images/Players/Kerphaelle/IceAoE/${frame}.png`;
      return "";
    },
    getUnitBoardImgFallback(role) { return getUnitBoardImgFallback(role); },
    buildUnitScreenPathOffsets(pathCells) { return buildUnitScreenPathOffsets(pathCells); },
    animateUnitAlongScreenPath(el, points, speedPxPerSec, segmentFacings, onSegmentFacingChange) {
      return animateUnitAlongScreenPath(el, points, speedPxPerSec, segmentFacings, onSegmentFacingChange);
    },
    syncUnitRenderFacing(el, unit, nextFacing) { return syncUnitRenderFacing(el, unit, nextFacing); },
    animateUnitScreenMove(el, fromRect) { return animateUnitScreenMove(el, fromRect); },
    updateTopbar() {
      if (global.__pentaBattleUiController?.updateTopbar) {
        return global.__pentaBattleUiController.updateTopbar();
      }
      return updateTopbar();
    },
    getCellSize() { return getCS(); },
    getPokerSplashSize(hand) { return getPokerSplashSize(hand); },
    getUnitImgSrc(role) { return getUnitImgSrc(role); },
    getUnitImgFallback(role) { return getUnitImgFallback(role); },
    playAudio(path, vol) { return playAudio(path, vol); },
    getSoundBase() { return SND; },
  };

  global.__pentaCombatUiBridge = {
    getRoleName(role) { return ROLE_DATA[role]?.name || role; },
    getUnitImgSrc(role) { return getUnitImgSrc(role); },
    getUnitImgFallback(role) { return getUnitImgFallback(role); },
    applyImgFallback(img, fallbackSrc) { return applyImgFallback(img, fallbackSrc); },
  };

  global.__pentaTurnBridge = {
    state: pentaTurnState,
    syncAppState() { syncGameplayAppState(); },
    getSelectedHeroes() { return getSelectedHeroes(); },
    loadActionBoardLayout() { return loadActionBoardLayout(); },
    applyActionBoardLayout(layout, options) { return applyActionBoardLayout(layout, options); },
    getHeroSpawnPoints(count) { return getHeroSpawnPoints(count); },
    getDeploymentDefaultSpawns() { return getDeploymentDefaultSpawns(); },
    findBestSpawnCell(preferred, reserved) { return findBestSpawnCell(preferred, reserved); },
    createUnit(id, team, role, x, y, facing, waveNum) { return createUnit(id, team, role, x, y, facing, waveNum); },
    ensureHeroRunStat(unit) { return ensureHeroRunStat(unit); },
    spawnMobWave(waveNum) { return spawnMobWave(waveNum); },
    createBoard() { return createBoard(); },
    syncWaveProgress() {
      const pct = Math.min(100, (waveNumber / 20) * 100);
      waveBarFill.style.width = pct + "%";
      waveBarNum.textContent = waveNumber;
      waveNumRight.textContent = waveNumber;
      badgeWave.textContent = `Vague ${waveNumber}`;
    },
    renderBoard() {
      if (global.__pentaRenderController?.renderBoard) {
        return global.__pentaRenderController.renderBoard();
      }
      return renderBoard();
    },
    renderHeroList() { return renderHeroList(); },
    renderSpellPanel() { return renderSpellPanel(); },
    renderMobList() { return renderMobList(); },
    updateTopbar() {
      if (global.__pentaBattleUiController?.updateTopbar) {
        return global.__pentaBattleUiController.updateTopbar();
      }
      return updateTopbar();
    },
    addLog(message, kind) { return addLog(message, kind); },
    showWaveAnnounce(waveNum, cb) { return showWaveAnnounce(waveNum, cb); },
    showTurnSplash(unit) {
      if (global.__pentaRenderController?.showTurnSplash) {
        return global.__pentaRenderController.showTurnSplash(unit);
      }
      return showTurnSplash(unit);
    },
    setupWaveSpawnPlans() { return setupWaveSpawnPlans(); },
    rollInitiative() { return rollInitiative(); },
    rollRoundDice() { return rollRoundDice(); },
    runMobTurn() {
      if (global.__pentaCombatController?.runMobTurn) {
        return global.__pentaCombatController.runMobTurn();
      }
      return runMobTurn();
    },
    hideAiOverlay() {
      if (global.__pentaCombatUiController?.setAiOverlayVisible) {
        return global.__pentaCombatUiController.setAiOverlayVisible(false);
      }
      aiOverlay.classList.remove("show");
    },
    getScaledRoleHp(role, team, waveNum) { return getScaledRoleHp(role, team, waveNum); },
    spawnWavePlanObject(plan) { return spawnWavePlanObject(plan); },
    applyStartTurnStates(unit) { return applyStartTurnStates(unit); },
    processWaveSpawnPlans() { return processWaveSpawnPlans(); },
    getWaveConfig(waveNum) { return getWaveConfig(waveNum); },
    getRoleName(role) { return ROLE_DATA[role]?.name || role; },
    getOrdinals() { return ORDINALS; },
  };

  global.__pentaCombatBridge = {
    state: pentaTurnState,
    syncAppState() { syncGameplayAppState(); },
    canUseCombatResurrection() { return canUseCombatResurrection(); },
    getAvailableResurrectionCharges() { return getAvailableResurrectionCharges(); },
    getEarnedResurrectionCharges() { return getEarnedResurrectionCharges(); },
    getUnitAnimationDurationMs(role, stateName, fallbackMs) { return getUnitAnimationDurationMs(role, stateName, fallbackMs); },
    getUnitDieAnimFallbackMs() { return UNIT_DIE_ANIM_FALLBACK_MS; },
    getUnitDieHoldMs() { return UNIT_DIE_HOLD_MS; },
    getUnitDieFadeMs() { return UNIT_DIE_FADE_MS; },
    triggerAssassinKillStealth(unit) { return triggerAssassinKillStealth(unit); },
    addLog(message, kind) { return addLog(message, kind); },
    playAudio(path, vol) { return playAudio(path, vol); },
    stopAmbience() { return stopAmbience(); },
    getRoleDeathSound(role) { return ROLE_DEATH_SOUND[role] || ROLE_DEATH_SOUND.default; },
    getWinJinglePath() { return `${SND}/jingle_win_00.wav`; },
    getLoseJinglePath() { return `${SND}/jingle_lose_00.wav`; },
    getRoleName(role) { return ROLE_DATA[role]?.name || role; },
    dropPendingWaveLootNearUnit(unit) { return dropPendingWaveLootNearUnit(unit); },
    getSelectedHeroes() { return getSelectedHeroes(); },
    ensureHeroRunStat(idOrUnit, role) { return ensureHeroRunStat(idOrUnit, role); },
    getHeroSpawnPoints(count) { return getHeroSpawnPoints(count); },
    findBestSpawnCell(preferred, reserved) { return findBestSpawnCell(preferred, reserved); },
    isWall(x, y) { return isWall(x, y); },
    isOccupied(x, y) { return isOccupied(x, y); },
    neighbors(x, y) { return neighbors(x, y); },
    createUnit(id, team, role, x, y, facing, waveNum) { return createUnit(id, team, role, x, y, facing, waveNum); },
    renderBoard() {
      if (global.__pentaRenderController?.renderBoard) {
        return global.__pentaRenderController.renderBoard();
      }
      return renderBoard();
    },
    renderHeroList() { return renderHeroList(); },
    renderSpellPanel() { return renderSpellPanel(); },
    renderMobList() { return renderMobList(); },
    updateTopbar() {
      if (global.__pentaBattleUiController?.updateTopbar) {
        return global.__pentaBattleUiController.updateTopbar();
      }
      return updateTopbar();
    },
    sleep(ms) {
      if (typeof sleep === "function") {
        return sleep(ms);
      }
      return new Promise((resolve) => setTimeout(resolve, ms));
    },
    getActiveUnit() {
      return (pentaTurnState.units || []).find((unit) => unit.id === pentaTurnState.turnOrderIds[pentaTurnState.currentTurnIndex]) || null;
    },
    getSpellList(unit) { return getSpellList(unit); },
    mobGetTargets(unit) { return mobGetTargets(unit); },
    manhattan(x1, y1, x2, y2) { return manhattan(x1, y1, x2, y2); },
    canUseSpell(unit, spell) { return canUseSpell(unit, spell); },
    hasTurnAbilityAvailable(unit) { return hasTurnAbilityAvailable(unit); },
    mobFindBestSpell(unit) { return mobFindBestSpell(unit); },
    getRemainingActions(unit) { return getRemainingActions(unit); },
    castSpell(caster, spell, x, y) { return castSpell(caster, spell, x, y); },
    mobFindBestMove(unit) { return mobFindBestMove(unit); },
    getReachable(unit) {
      if (global.__pentaBoardController?.getReachable) {
        return global.__pentaBoardController.getReachable(unit);
      }
      return getReachable(unit);
    },
    findPath(unit, x, y) { return findPath(unit, x, y); },
    moveAlongPath(unit, path) { return moveAlongPath(unit, path); },
    endTurn() {
      if (global.__pentaTurnController?.endTurn) {
        return global.__pentaTurnController.endTurn();
      }
      return endTurn();
    },
  };
})(window);
