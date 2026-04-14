(function attachPentaCombatSystem(global) {
  function createCombatSystemController({ bridge, ui }) {
    const state = bridge?.state;

    if (!bridge || !state) {
      return {
        checkEndConditions() {},
        closeCombatResurrection() {},
        openCombatResurrection() {},
        removeDeadUnits() {},
        renderCombatResurrectionUI() {},
        reviveHeroInCombat() {},
        runMobTurn() {},
        showHealScreen() {},
        triggerGameOver() {},
        updateResurrectionButton() { return false; },
      };
    }

    function refreshCombatUi() {
      bridge.renderBoard?.();
      bridge.renderHeroList?.();
      bridge.renderSpellPanel?.();
      bridge.renderMobList?.();
      bridge.updateTopbar?.();
      bridge.syncAppState?.();
    }

    function closeCombatResurrection() {
      ui?.setCombatResurrectionOverlayVisible?.(false);
    }

    function updateResurrectionButton() {
      const enabled = bridge.canUseCombatResurrection?.()
        && bridge.getAvailableResurrectionCharges?.() > 0
        && (state.fallenHeroes || []).length > 0;
      if (!enabled && ui?.isCombatResurrectionOpen?.()) {
        closeCombatResurrection();
      }
      return enabled;
    }

    function renderCombatResurrectionUI() {
      ui?.renderCombatResurrectionOverlay?.({
        charges: bridge.getAvailableResurrectionCharges?.() || 0,
        fallenHeroes: state.fallenHeroes || [],
        onRevive: (heroId) => reviveHeroInCombat(heroId),
      });
    }

    function openCombatResurrection() {
      if (!bridge.canUseCombatResurrection?.()) return;
      renderCombatResurrectionUI();
      if ((bridge.getAvailableResurrectionCharges?.() || 0) <= 0 || !(state.fallenHeroes || []).length) return;
      ui?.setCombatResurrectionOverlayVisible?.(true);
    }

    function capturePersistentHeroLoot(unit) {
      return {
        permanentMoveBonus: unit?.permanentMoveBonus || 0,
        bonusAutoAttacks: unit?.bonusAutoAttacks || 0,
      };
    }

    function restorePersistentHeroLoot(hero, fallen) {
      if (!hero || !fallen) return;
      hero.permanentMoveBonus = fallen.permanentMoveBonus || 0;
      hero.bonusAutoAttacks = fallen.bonusAutoAttacks || 0;
    }

    function removeDeadUnits() {
      const dead = (state.units || []).filter((unit) => unit.hp <= 0 && !unit.dead);
      dead.forEach((unit) => {
        const dieAnimMs = bridge.getUnitAnimationDurationMs?.(unit.role, "die", bridge.getUnitDieAnimFallbackMs?.()) || 0;
        const corpseVisibleMs = dieAnimMs + (bridge.getUnitDieHoldMs?.() || 0) + (bridge.getUnitDieFadeMs?.() || 0);
        unit.dead = true;

        if (unit.isMob) {
          state.totalKills += 1;
          const killerStats = unit.lastDamagedBy ? state.heroRunStats?.get?.(unit.lastDamagedBy) : null;
          if (killerStats) killerStats.kills += 1;
          if (unit.lastDamagedBy && state.heroRunStats?.has?.(unit.lastDamagedBy)) {
            state.lastMobKillHeroId = unit.lastDamagedBy;
            const killer = (state.units || []).find((entry) => entry.id === unit.lastDamagedBy && entry.hp > 0);
            bridge.triggerAssassinKillStealth?.(killer);
          }
        } else if (!(state.fallenHeroes || []).some((fallen) => fallen.id === unit.id)) {
          state.fallenHeroes.push({
            id: unit.id,
            role: unit.role,
            deathX: unit.x,
            deathY: unit.y,
            ...capturePersistentHeroLoot(unit),
          });
        }

        state.deadMarkers.push({
          id: `dead_${unit.id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          x: unit.x,
          y: unit.y,
          role: unit.role,
          facing: unit.facing,
          dieAnimMs,
          holdMs: bridge.getUnitDieHoldMs?.(),
          fadeMs: bridge.getUnitDieFadeMs?.(),
          expiresAt: Date.now() + corpseVisibleMs,
        });

        setTimeout(() => bridge.renderBoard?.(), corpseVisibleMs + 50);
        bridge.addLog?.(`💀 ${bridge.getRoleName?.(unit.role) || unit.role} éliminé.`, unit.isMob ? "mob-log" : "important");
        bridge.playAudio?.(bridge.getRoleDeathSound?.(unit.role), 0.4);
      });

      if (!dead.length) return;

      const activeId = state.turnOrderIds[state.currentTurnIndex];
      const deadIds = new Set(dead.map((unit) => unit.id));
      state.turnOrderIds = state.turnOrderIds.filter((id) => !deadIds.has(id));
      state.units = state.units.filter((unit) => unit.hp > 0);
      requestAnimationFrame(() => bridge.renderBoard?.());

      if (!state.turnOrderIds.length) {
        state.currentTurnIndex = 0;
        bridge.syncAppState?.();
        return;
      }

      const position = state.turnOrderIds.indexOf(activeId);
      state.currentTurnIndex = position >= 0 ? position : 0;
      bridge.syncAppState?.();
    }

    function buildGameOverRows() {
      const selectedHeroes = bridge.getSelectedHeroes?.() || [];
      return selectedHeroes.map((role, index) => {
        const id = `H${index + 1}`;
        return bridge.ensureHeroRunStat?.(id, role) || { id, role, damageDealt: 0, damageTaken: 0, kills: 0 };
      });
    }

    function triggerGameOver() {
      state.gameStarted = false;
      bridge.stopAmbience?.();
      ui?.setAiOverlayVisible?.(false);
      ui?.showGameOverScreen?.({
        waveNumber: state.waveNumber,
        totalTurns: state.totalTurns,
        totalKills: state.totalKills,
        rows: buildGameOverRows(),
      });
      bridge.playAudio?.(bridge.getLoseJinglePath?.(), 0.4);
      bridge.syncAppState?.();
    }

    function checkEndConditions() {
      if (!state.gameStarted) return;
      const heroes = (state.units || []).filter((unit) => unit.team === "HERO");
      const mobs = (state.units || []).filter((unit) => unit.team === "MOB");

      if (!heroes.length) {
        triggerGameOver();
        return;
      }

      if (!mobs.length) {
        const killer = (state.units || []).find((unit) => unit.id === state.lastMobKillHeroId && unit.team === "HERO") || heroes[0] || null;
        const dropped = bridge.dropPendingWaveLootNearUnit?.(killer) || 0;
        if (dropped > 0 && killer) {
          bridge.addLog?.(`🎁 Le butin de vague tombe près de ${bridge.getRoleName?.(killer.role) || killer.role}.`, "important");
        }
        bridge.addLog?.(`✦ Vague ${state.waveNumber} terrassée !`, "wave-log");
        bridge.playAudio?.(bridge.getWinJinglePath?.(), 0.4);
        state.gameStarted = false;
        ui?.setAiOverlayVisible?.(false);
        setTimeout(() => showHealScreen(), 800);
        bridge.syncAppState?.();
      }
    }

    function showHealScreen() {
      const heroes = (state.units || []).filter((unit) => unit.team === "HERO");
      closeCombatResurrection();
      ui?.showHealScreen?.({
        heroes,
        earnedCharges: bridge.getEarnedResurrectionCharges?.() || 0,
        availableCharges: bridge.getAvailableResurrectionCharges?.() || 0,
      });
      updateResurrectionButton();
      bridge.syncAppState?.();
    }

    function getReviveSpawnCell(fallen) {
      const heroSpawns = bridge.getHeroSpawnPoints?.() || [];
      const spawnIndex = Math.max(0, Math.min(heroSpawns.length - 1, Number((fallen.id || "H1").slice(1)) - 1));
      const preferred = heroSpawns[spawnIndex] || heroSpawns[0];

      if (Number.isInteger(fallen.deathX) && Number.isInteger(fallen.deathY)) {
        if (!bridge.isWall?.(fallen.deathX, fallen.deathY) && !bridge.isOccupied?.(fallen.deathX, fallen.deathY)) {
          return { x: fallen.deathX, y: fallen.deathY, usedDeathCell: true };
        }
        const adjacent = (bridge.neighbors?.(fallen.deathX, fallen.deathY) || []).find((point) => !bridge.isWall?.(point.x, point.y) && !bridge.isOccupied?.(point.x, point.y));
        if (adjacent) return { ...adjacent, usedDeathCell: false };
      }

      const fallback = bridge.findBestSpawnCell?.(preferred) || preferred;
      return { ...fallback, usedDeathCell: false };
    }

    function reviveHeroInCombat(heroId) {
      if (!bridge.canUseCombatResurrection?.()) return;
      if ((bridge.getAvailableResurrectionCharges?.() || 0) <= 0) return;

      const index = (state.fallenHeroes || []).findIndex((fallen) => fallen.id === heroId);
      if (index < 0) return;

      const fallen = state.fallenHeroes[index];
      const spawn = getReviveSpawnCell(fallen);
      const hero = bridge.createUnit?.(fallen.id, "HERO", fallen.role, spawn.x, spawn.y, "→", state.waveNumber);
      if (!hero) return;

      restorePersistentHeroLoot(hero, fallen);
      hero.hp = Math.max(1, Math.round(hero.maxHp * 0.5));
      hero.pmRoll = Math.max(0, (hero.moveBase || 0) + (hero.permanentMoveBonus || 0));
      hero.wavePrepOnly = state.wavePrepActive;
      hero.move = hero.pmRoll;
      hero.moveLeft = hero.move;
      hero.turnStartX = hero.x;
      hero.turnStartY = hero.y;
      hero.actionsLeft = state.wavePrepActive ? 0 : hero.actionsMax;
      hero.spellUsedCount = {};
      hero.autoAttacksUsed = 0;
      hero.turnActionsUsed = 0;
      hero.spellCastsUsed = 0;
      hero.exploredCells = new Set([`${hero.x},${hero.y}`]);

      state.units.push(hero);
      state.turnOrderIds.splice(Math.min(state.turnOrderIds.length, state.currentTurnIndex + 1), 0, hero.id);
      state.fallenHeroes.splice(index, 1);
      state.resurrectionChargesUsed += 1;

      if (Number.isInteger(fallen.deathX) && Number.isInteger(fallen.deathY)) {
        bridge.addLog?.(`✚ ${bridge.getRoleName?.(fallen.role) || fallen.role} revient près de son point de chute (${fallen.deathX + 1},${fallen.deathY + 1}).`, "important");
      }
      bridge.addLog?.(`✚ ${bridge.getRoleName?.(fallen.role) || fallen.role} revient dans le combat et jouera juste après.`, "important");

      closeCombatResurrection();
      refreshCombatUi();
    }

    async function runMobTurn() {
      if (!state.gameStarted || state.mobsActing) return;

      const wait = typeof bridge.sleep === "function"
        ? (ms) => bridge.sleep(ms)
        : (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const getActiveMob = () => bridge.getActiveUnit?.()
        || (state.units || []).find((unit) => unit.id === state.turnOrderIds[state.currentTurnIndex])
        || null;
      const getSpellList = (unit) => bridge.getSpellList?.(unit) || global.getSpellList?.(unit) || [];
      const getTargets = (unit) => bridge.mobGetTargets?.(unit) || global.mobGetTargets?.(unit) || [];
      const distance = (x1, y1, x2, y2) => bridge.manhattan?.(x1, y1, x2, y2) ?? global.manhattan?.(x1, y1, x2, y2) ?? 0;
      const canUseSpell = (unit, spell) => bridge.canUseSpell?.(unit, spell) ?? global.canUseSpell?.(unit, spell);
      const hasTurnAbilityAvailable = (unit) => bridge.hasTurnAbilityAvailable?.(unit) ?? global.hasTurnAbilityAvailable?.(unit);
      const getRemainingActions = (unit) => bridge.getRemainingActions?.(unit) ?? global.getRemainingActions?.(unit) ?? 0;
      const castSpell = (unit, spell, x, y) => bridge.castSpell?.(unit, spell, x, y) ?? global.castSpell?.(unit, spell, x, y);
      const findBestSpell = (unit) => bridge.mobFindBestSpell?.(unit) ?? global.mobFindBestSpell?.(unit) ?? null;
      const findBestMove = (unit) => bridge.mobFindBestMove?.(unit) ?? global.mobFindBestMove?.(unit) ?? null;
      const getReachable = (unit) => bridge.getReachable?.(unit) ?? global.getReachable?.(unit) ?? new Map();
      const findPath = (unit, x, y) => bridge.findPath?.(unit, x, y) ?? global.findPath?.(unit, x, y) ?? null;
      const moveAlongPath = (unit, path) => bridge.moveAlongPath?.(unit, path) ?? global.moveAlongPath?.(unit, path);

      function findFallbackMove(unit) {
        const reachable = getReachable(unit);
        if (!reachable?.size) return null;
        const targets = getTargets(unit);
        if (!targets.length) return null;
        const primary = targets
          .slice()
          .sort((a, b) => distance(unit.x, unit.y, a.x, a.y) - distance(unit.x, unit.y, b.x, b.y))[0];
        if (!primary) return null;

        let best = null;
        let bestScore = Infinity;
        reachable.forEach((cost, key) => {
          const [x, y] = String(key).split(",").map(Number);
          const score = (distance(x, y, primary.x, primary.y) * 10) + cost;
          if (score < bestScore) {
            bestScore = score;
            best = { x, y };
          }
        });
        return best;
      }

      function clearStuckMotion(unit) {
        if (!unit) return;
        if (typeof unit.pendingScreenPathResolve === "function") {
          try {
            unit.pendingScreenPathResolve(0);
          } catch (_) {}
        }
        unit.pendingScreenPath = null;
        unit.pendingScreenPathResolve = null;
        unit.pendingScreenPathSpeed = null;
        unit.pendingScreenPathFacings = null;
        unit.isMovingAnim = false;
        unit.moveAnimState = null;
        unit.renderFacing = null;
        state.isAnimating = false;
        bridge.renderBoard?.();
        bridge.renderHeroList?.();
        bridge.renderMobList?.();
        bridge.renderSpellPanel?.();
        bridge.updateTopbar?.();
        bridge.syncAppState?.();
      }

      state.mobsActing = true;
      ui?.setAiOverlayVisible?.(true);
      bridge.syncAppState?.();

      let startedMobId = null;
      let shouldAdvanceTurn = false;

      try {
        const initialMob = getActiveMob();
        if (!initialMob || initialMob.team !== "MOB") {
          return;
        }
        startedMobId = initialMob.id;

        await wait(800);

        let mob = getActiveMob() || initialMob;
        if (!mob || mob.team !== "MOB") {
          return;
        }

        mob = getActiveMob() || mob;
        if (!mob || mob.team !== "MOB" || !state.gameStarted) {
          return;
        }

        if (hasTurnAbilityAvailable(mob)) {
          const pick = findBestSpell(mob);
          if (pick) {
            const beforeActions = getRemainingActions(mob);
            state.selectedSpellIndex = null;
            bridge.renderBoard?.();
            await wait(600);
            castSpell(mob, pick.spell, pick.target.x, pick.target.y);
            const afterActions = getRemainingActions(mob);
            await wait(600);
            if (afterActions === beforeActions) {
              shouldAdvanceTurn = true;
              return;
            }
          }
        }

        mob = getActiveMob() || mob;
        if (!mob || mob.team !== "MOB" || !state.gameStarted) {
          return;
        }

        if (mob.moveLeft > 0) {
          const destination = findBestMove(mob) || findFallbackMove(mob);
          if (destination) {
            const path = findPath(mob, destination.x, destination.y);
            if (path && path.length) {
              const result = await Promise.race([
                Promise.resolve(moveAlongPath(mob, path)),
                wait(2400).then(() => "__move_timeout__"),
              ]);
              if (result === "__move_timeout__" && state.isAnimating) {
                clearStuckMotion(mob);
              }
              await wait(400);
            }
          }
        }

        mob = getActiveMob() || mob;
        if (!mob || mob.team !== "MOB" || !state.gameStarted) {
          return;
        }

        let attempts = 0;
        while (hasTurnAbilityAvailable(mob) && attempts < 5) {
          attempts += 1;
          const pick = findBestSpell(mob);
          if (!pick) break;
          const beforeActions = getRemainingActions(mob);
          state.selectedSpellIndex = null;
          bridge.renderBoard?.();
          await wait(600);
          castSpell(mob, pick.spell, pick.target.x, pick.target.y);
          const afterActions = getRemainingActions(mob);
          await wait(600);
          if (afterActions === beforeActions) break;
          if (!state.gameStarted) {
            return;
          }
          mob = getActiveMob() || mob;
          if (!mob || mob.team !== "MOB") {
            return;
          }
        }

        await wait(600);
        shouldAdvanceTurn = true;
      } catch (error) {
        console.error("[PENTA] Mob turn failed", error);
        bridge.addLog?.("⚠ Un tour de mob a échoué. Le jeu passe au tour suivant pour éviter le blocage.", "important");
        shouldAdvanceTurn = true;
      } finally {
        if (state.isAnimating) {
          clearStuckMotion(getActiveMob() || (startedMobId ? (state.units || []).find((unit) => unit.id === startedMobId) : null));
        }
        state.mobsActing = false;
        ui?.setAiOverlayVisible?.(false);
        bridge.syncAppState?.();

        const active = getActiveMob();
        if (shouldAdvanceTurn && state.gameStarted && active && active.id === startedMobId) {
          bridge.endTurn?.();
          bridge.syncAppState?.();
        }
      }
    }

    return {
      checkEndConditions,
      closeCombatResurrection,
      openCombatResurrection,
      removeDeadUnits,
      renderCombatResurrectionUI,
      reviveHeroInCombat,
      runMobTurn,
      showHealScreen,
      triggerGameOver,
      updateResurrectionButton,
    };
  }

  global.PentaCombatSystem = {
    createCombatSystemController,
  };
})(window);
