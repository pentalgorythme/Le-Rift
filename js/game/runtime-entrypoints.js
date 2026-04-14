(function attachPentaRuntimeEntrypoints(global) {
  function getRenderController() {
    return global.__pentaRenderController || null;
  }

  function getBattleUiController() {
    return global.__pentaBattleUiController || null;
  }

  function getTurnController() {
    return global.__pentaTurnController || null;
  }

  function getCombatController() {
    return global.__pentaCombatController || null;
  }

  function renderBoard() {
    return getRenderController()?.renderBoard?.();
  }

  function showHandPopups() {
    return getRenderController()?.showHandPopups?.();
  }

  function showTurnSplash(unit) {
    return getRenderController()?.showTurnSplash?.(unit);
  }

  function updateTopbar() {
    return getBattleUiController()?.updateTopbar?.();
  }

  function renderHeroList() {
    return getBattleUiController()?.renderHeroList?.();
  }

  function renderMobList() {
    return getBattleUiController()?.renderMobList?.();
  }

  function renderSpellPanel() {
    return getBattleUiController()?.renderSpellPanel?.();
  }

  function removeDeadUnits() {
    return getCombatController()?.removeDeadUnits?.();
  }

  function checkEndConditions() {
    return getCombatController()?.checkEndConditions?.();
  }

  function triggerGameOver() {
    return getCombatController()?.triggerGameOver?.();
  }

  function showHealScreen() {
    return getCombatController()?.showHealScreen?.();
  }

  function reviveHeroInCombat(heroId) {
    return getCombatController()?.reviveHeroInCombat?.(heroId);
  }

  function runMobTurn() {
    return getCombatController()?.runMobTurn?.();
  }

  function prepareActiveTurn() {
    return getTurnController()?.prepareActiveTurn?.() ?? null;
  }

  function endTurn() {
    return getTurnController()?.endTurn?.();
  }

  Object.assign(global, {
    checkEndConditions,
    endTurn,
    prepareActiveTurn,
    removeDeadUnits,
    renderBoard,
    renderHeroList,
    renderMobList,
    renderSpellPanel,
    reviveHeroInCombat,
    runMobTurn,
    showHandPopups,
    showHealScreen,
    showTurnSplash,
    triggerGameOver,
    updateTopbar,
  });
})(window);
