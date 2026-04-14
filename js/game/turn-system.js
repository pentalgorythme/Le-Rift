(function attachPentaTurnSystem(global) {
  function createTurnSystemController({ bridge }) {
    const state = bridge?.state;
    let mobTurnTimer = null;

    if (!bridge || !state) {
      return {
        beginFirstWaveCombat() {},
        beginWavePrepPhase() { return null; },
        endTurn() {},
        finishWavePrepPhase() {},
        getActiveUnit() { return null; },
        getOrdinal() { return "—"; },
        isMobTurn() { return false; },
        nextWave() {},
        prepareActiveTurn() { return null; },
        startGame() {},
        syncWaveProgress() {},
      };
    }

    function clearScheduledMobTurn() {
      if (mobTurnTimer) {
        clearTimeout(mobTurnTimer);
        mobTurnTimer = null;
      }
    }

    function scheduleMobTurnIfNeeded(delayMs = 1000) {
      clearScheduledMobTurn();
      const active = getActiveUnit();
      if (!active || active.team !== "MOB" || !state.gameStarted || state.mobsActing) {
        return;
      }
      mobTurnTimer = setTimeout(() => {
        mobTurnTimer = null;
        const current = getActiveUnit();
        if (!current || current.team !== "MOB" || !state.gameStarted || state.mobsActing) {
          return;
        }
        bridge.runMobTurn?.();
      }, delayMs);
    }

    function getActiveUnit() {
      return (state.units || []).find((unit) => unit.id === state.turnOrderIds[state.currentTurnIndex]) || null;
    }

    function getOrdinal(id) {
      const index = (state.turnOrderIds || []).indexOf(id);
      if (index < 0) return "—";
      const ordinals = bridge.getOrdinals?.() || [];
      return ordinals[index] || `${index + 1}e`;
    }

    function isMobTurn() {
      const active = getActiveUnit();
      return !!(active && active.team === "MOB");
    }

    function syncWaveProgress() {
      bridge.syncWaveProgress?.();
      bridge.syncAppState?.();
    }

    function refreshCombatUi() {
      bridge.renderBoard?.();
      bridge.renderHeroList?.();
      bridge.renderSpellPanel?.();
      bridge.renderMobList?.();
      bridge.updateTopbar?.();
      bridge.syncAppState?.();
    }

    function prepareActiveTurn() {
      while (state.gameStarted && state.turnOrderIds.length) {
        const active = getActiveUnit();
        if (!active) return null;

        active.unitTurnNumber = (active.unitTurnNumber || 0) + 1;
        active.turnActionBonus = active.wavePrepOnly ? 0 : (active.pendingTurnActionBonus || 0);
        active.pendingTurnActionBonus = 0;
        active.actionsLeft = active.wavePrepOnly ? 0 : Math.max(0, active.actionsMax + (active.turnActionBonus || 0));
        active.turnStartX = active.x;
        active.turnStartY = active.y;
        active.spellUsedCount = {};
        active.autoAttacksUsed = 0;
        active.turnActionsUsed = 0;
        active.spellCastsUsed = 0;
        active.freeFacingAfterMove = false;

        if (!active.wavePrepOnly) {
          bridge.applyStartTurnStates?.(active);
        }

        if (!state.gameStarted || !state.turnOrderIds.length) {
          return null;
        }

        const current = getActiveUnit();
        if (current && current.id === active.id) {
          if (current.team === "MOB") {
            scheduleMobTurnIfNeeded();
          } else {
            clearScheduledMobTurn();
          }
          bridge.syncAppState?.();
          return current;
        }
      }

      bridge.syncAppState?.();
      return null;
    }

    function beginWavePrepPhase() {
      state.pendingCombatTurnOrderIds = [...state.turnOrderIds];
      const prepHeroes = (state.units || []).filter((unit) => unit.team === "HERO");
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

      state.turnOrderIds = prepHeroes.map((unit) => unit.id);
      state.wavePrepActive = state.turnOrderIds.length > 0;
      state.currentTurnIndex = 0;
      const first = prepareActiveTurn();
      bridge.syncAppState?.();
      return first;
    }

    function finishWavePrepPhase() {
      state.wavePrepActive = false;
      (state.units || []).forEach((unit) => {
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
        if (!unit.exploredCells) {
          unit.exploredCells = new Set();
        }
        unit.exploredCells.add(`${unit.x},${unit.y}`);
        if (!unit.exploredCellsRun) {
          unit.exploredCellsRun = new Set();
        }
        unit.exploredCellsRun.add(`${unit.x},${unit.y}`);
      });

      state.turnOrderIds = [...state.pendingCombatTurnOrderIds];
      state.pendingCombatTurnOrderIds = [];
      state.currentTurnIndex = 0;

      const first = prepareActiveTurn();
      state.selectedUnitId = first ? first.id : null;
      state.selectedSpellIndex = null;
      refreshCombatUi();
      if (first) {
        bridge.showTurnSplash?.(first);
      }
      bridge.addLog?.(`⚔️ Repositionnement terminé. La vague ${state.waveNumber} commence.`, "important");
      bridge.syncAppState?.();
    }

    function startGame() {
      const selectedHeroes = bridge.getSelectedHeroes?.() || [];
      bridge.applyActionBoardLayout?.(bridge.loadActionBoardLayout?.(), { persist: false });

      state.waveNumber = 1;
      state.roundNumber = 1;
      state.waveRoundNumber = 1;
      state.currentTurnIndex = 0;
      state.currentHeroSpawnPoints = [];
      state.heroRunStats = new Map();
      state.waveConfigs?.clear?.();
      state.fallenHeroes = [];
      state.resurrectionChargesUsed = 0;
      state.spawnedUniqueObjects = new Map();
      state.lastMobKillHeroId = null;
      state.wavePrepActive = false;
      state.pendingCombatTurnOrderIds = [];
      state.combatTrackIndex = 0;
      state.firstWaveLaunching = false;
      state.walls = [];

      const heroSpawns = bridge.getHeroSpawnPoints?.(selectedHeroes.length) || [];
      const heroReserved = new Set();
      const heroes = selectedHeroes.map((role, index) => {
        const preferred = heroSpawns[index] || bridge.getDeploymentDefaultSpawns?.()[0] || { x: 0, y: 0 };
        const spawn = bridge.findBestSpawnCell?.(preferred, heroReserved) || preferred;
        heroReserved.add(`${spawn.x},${spawn.y}`);
        return bridge.createUnit?.(`H${index + 1}`, "HERO", role, spawn.x, spawn.y, "→", state.waveNumber);
      });
      const previewMobs = bridge.spawnMobWave?.(state.waveNumber) || [];

      heroes.forEach((hero) => bridge.ensureHeroRunStat?.(hero));

      state.units = [...heroes, ...previewMobs];
      state.selectedUnitId = null;
      state.selectedSpellIndex = null;
      state.iceZones = [];
      state.deadMarkers = [];
      state.mapObjects = [];
      state.waveSpawnPlans = [];
      state.totalKills = 0;
      state.totalTurns = 0;
      state.deploymentPhase = true;
      state.firstWaveLaunching = false;
      state.gameStarted = true;
      state.turnOrderIds = heroes.map((hero) => hero.id);
      state.currentTurnIndex = 0;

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

      state.selectedUnitId = heroes[0]?.id || null;
      bridge.createBoard?.();
      syncWaveProgress();
      refreshCombatUi();
      bridge.addLog?.("▶ Le Rift s'ouvre — les ennemis de la Vague 1 sont déjà en place.", "wave-log");
      bridge.addLog?.("Déploiement : placez vos héros librement dans la zone de départ, observez les mobs, puis lancez la vague.", "important");
      bridge.syncAppState?.();
    }

    function beginFirstWaveCombat() {
      if (!state.deploymentPhase && !state.firstWaveLaunching) {
        return;
      }

      state.deploymentPhase = false;
      state.firstWaveLaunching = false;
      state.selectedSpellIndex = null;

      const existingMobs = (state.units || []).filter((unit) => unit.team === "MOB");
      const mobs = existingMobs.length ? existingMobs : (bridge.spawnMobWave?.(state.waveNumber) || []);
      state.units = [...(state.units || []).filter((unit) => unit.team === "HERO"), ...mobs];
      state.waveSpawnPlans = [];
      bridge.setupWaveSpawnPlans?.();

      bridge.rollInitiative?.();
      bridge.rollRoundDice?.();

      (state.units || []).forEach((unit) => {
        unit.actionsLeft = unit.actionsMax;
        unit.turnStartX = unit.x;
        unit.turnStartY = unit.y;
        unit.spellUsedCount = {};
        unit.autoAttacksUsed = 0;
        unit.turnActionsUsed = 0;
        unit.spellCastsUsed = 0;
        unit.freeFacingAfterMove = false;
        if (!unit.exploredCells) {
          unit.exploredCells = new Set();
        }
        unit.exploredCells.add(`${unit.x},${unit.y}`);
        if (!unit.exploredCellsRun) {
          unit.exploredCellsRun = new Set();
        }
        unit.exploredCellsRun.add(`${unit.x},${unit.y}`);
      });

      const first = prepareActiveTurn();
      state.selectedUnitId = first ? first.id : null;
      refreshCombatUi();
      if (first) {
        bridge.showTurnSplash?.(first);
      }
      const waveConfig = bridge.getWaveConfig?.(state.waveNumber);
      bridge.addLog?.(`⚡ Vague ${state.waveNumber} — ${(waveConfig?.mobs || []).map((role) => bridge.getRoleName?.(role) || role).join(", ")}`, "wave-log");
      bridge.addLog?.(`Ordre : ${(state.turnOrderIds || []).map((id) => {
        const unit = (state.units || []).find((entry) => entry.id === id);
        return unit ? (bridge.getRoleName?.(unit.role) || unit.role) : id;
      }).join(" › ")}`, "important");
      bridge.syncAppState?.();
    }

    function nextWave() {
      const carriedPlans = (state.waveSpawnPlans || [])
        .filter((plan) => plan.hinted && !plan.spawned)
        .map((plan) => ({ ...plan, carriedOver: true }));
      const persistentObjects = (state.mapObjects || []).filter((obj) => obj.kind === "pickup").map((obj) => ({ ...obj }));

      state.waveNumber += 1;
      state.waveRoundNumber = 1;
      state.gameStarted = false;
      state.mobsActing = false;
      bridge.hideAiOverlay?.();

      (state.units || []).filter((unit) => unit.team === "HERO").forEach((unit) => {
        const nextMaxHp = bridge.getScaledRoleHp?.(unit.role, "HERO", state.waveNumber) || unit.maxHp;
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

      const newMobs = bridge.spawnMobWave?.(state.waveNumber) || [];
      state.units = [...(state.units || []).filter((unit) => unit.team === "HERO"), ...newMobs];
      state.mapObjects = persistentObjects;
      state.waveSpawnPlans = [];
      bridge.setupWaveSpawnPlans?.();

      carriedPlans.forEach((plan) => {
        bridge.spawnWavePlanObject?.(plan);
        bridge.addLog?.("✨ Une apparition annoncée survit au changement de vague.", plan.tier === "legendary" ? "important" : "");
      });

      bridge.rollInitiative?.();
      state.roundNumber += 1;
      bridge.rollRoundDice?.();

      (state.units || []).forEach((unit) => {
        unit.wavePrepOnly = false;
        unit.actionsLeft = unit.actionsMax;
        unit.turnStartX = unit.x;
        unit.turnStartY = unit.y;
        unit.spellUsedCount = {};
        unit.autoAttacksUsed = 0;
        unit.turnActionsUsed = 0;
        unit.spellCastsUsed = 0;
        unit.freeFacingAfterMove = false;
        if (!unit.exploredCells) {
          unit.exploredCells = new Set();
        }
        unit.exploredCells.add(`${unit.x},${unit.y}`);
        if (!unit.exploredCellsRun) {
          unit.exploredCellsRun = new Set();
        }
        unit.exploredCellsRun.add(`${unit.x},${unit.y}`);
      });

      state.gameStarted = true;
      const first = beginWavePrepPhase();
      state.selectedUnitId = first ? first.id : null;
      state.selectedSpellIndex = null;

      syncWaveProgress();
      refreshCombatUi();
      if (first) {
        bridge.showTurnSplash?.(first);
      }
      const waveConfig = bridge.getWaveConfig?.(state.waveNumber);
      bridge.addLog?.(`⚡ Vague ${state.waveNumber} — ${(waveConfig?.mobs || []).map((role) => bridge.getRoleName?.(role) || role).join(", ")}`, "wave-log");
      if (state.wavePrepActive) {
        bridge.addLog?.("🪶 Repositionnement : chaque héros joue une fois avec ses PM normaux et sans PA avant les ennemis.", "important");
      }
      bridge.syncAppState?.();
    }

    function endTurn() {
      if (!state.gameStarted || !state.turnOrderIds.length || state.isAnimating || state.mobsActing) {
        return;
      }

      if (state.deploymentPhase) {
        if (state.firstWaveLaunching) return;
        state.firstWaveLaunching = true;
        bridge.updateTopbar?.();
        bridge.showWaveAnnounce?.(1, () => beginFirstWaveCombat());
        bridge.syncAppState?.();
        return;
      }

      state.selectedSpellIndex = null;
      if (!state.wavePrepActive) {
        state.totalTurns += 1;
      }
      state.currentTurnIndex += 1;

      if (state.wavePrepActive && state.currentTurnIndex >= state.turnOrderIds.length) {
        finishWavePrepPhase();
        return;
      }

      state.currentTurnIndex = state.currentTurnIndex % state.turnOrderIds.length;

      if (state.currentTurnIndex === 0) {
        state.roundNumber += 1;
        state.waveRoundNumber += 1;
        state.iceZones = (state.iceZones || []).filter((zone) => !zone.expiresAtRound || state.roundNumber < zone.expiresAtRound);
        bridge.rollRoundDice?.();
        bridge.addLog?.(`⟳ Round ${state.roundNumber}`, "important");
        bridge.processWaveSpawnPlans?.();
      }

      const active = prepareActiveTurn();
      if (!active) return;

      state.selectedUnitId = active.id;
      refreshCombatUi();
      bridge.showTurnSplash?.(active);
      bridge.syncAppState?.();
    }

    return {
      beginFirstWaveCombat,
      beginWavePrepPhase,
      endTurn,
      finishWavePrepPhase,
      getActiveUnit,
      getOrdinal,
      isMobTurn,
      nextWave,
      prepareActiveTurn,
      startGame,
      syncWaveProgress,
    };
  }

  global.PentaTurnSystem = {
    createTurnSystemController,
  };
})(window);
