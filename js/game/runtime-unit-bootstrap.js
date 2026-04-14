(function attachPentaRuntimeUnitBootstrap(global) {
  function createUnit(id, team, role, x, y, facing, waveNum = waveNumber) {
    const d = ROLE_DATA[role];
    const scaledHp = getScaledRoleHp(role, team, waveNum);
    return {
      id, team, role, x, y, hp: scaledHp, maxHp: scaledHp, move: 0, moveLeft: 0,
      race: d.race || "Humain", facing, pmRoll: 0, moveBase: FIXED_PM[role] ?? 3,
      chromas: [], chromaLocks: [false, false, false, false, false], pokerHand: "Rien", pokerBonus: "—",
      actionsMax: 2, actionsLeft: 2, shield: 0,
      turnActionBase: team === "MOB" ? 2 : 3, turnActionsUsed: 0, turnActionBonus: 0, pendingTurnActionBonus: 0,
      spellCastsUsed: 0, spellCastCapPerTurn: d.spellCastCapPerTurn ?? 99,
      forcedTargetId: null, ignoreWallsForSpell: false, tauntSourceId: null, tauntStacks: 0,
      slowNextRound: 0, turnStartX: x, turnStartY: y, dead: false,
      parryStacks: 0,
      pendingKnockdown: false, knockedDownThisTurn: false,
      pendingCollisionStun: false, stunnedThisTurn: false,
      pendingMovePenalty: 0,
      manaMarks: 0, manaMarkTurns: 0,
      spellUsedCount: {}, spellCooldownUntil: {}, unitTurnNumber: 0, autoAttacksUsed: 0, bonusAutoAttacks: 0, permanentMoveBonus: 0, freeFacingAfterMove: false,
      wavePrepOnly: false,
      initiativeBase: BASE_INIT[role] || 6, initiativeRoll: 0, initiativeTotal: 0,
      poisons: [], bleedDamage: 0, invisible: false, invisibleTurnsLeft: 0, shadowCooldown: 0, eagleAuraTurns: 0, shieldopathBuff: 0,
      exploredCells: new Set([`${x},${y}`]), exploredCellsRun: new Set([`${x},${y}`]), spellMitigationWhileInvisible: 0.5,
      spriteSheetState: null, spriteSheetStateSince: 0, renderFacing: null, moveAnimState: null,
      isMob: team === "MOB",
    };
  }

  function rollInitiative() {
    units.forEach((u) => {
      u.initiativeRoll = rollInit();
      u.initiativeTotal = u.initiativeBase + u.initiativeRoll;
    });
    const heroes = units
      .filter((u) => u.team === "HERO")
      .sort((a, b) => b.initiativeTotal - a.initiativeTotal || b.initiativeBase - a.initiativeBase || a.id.localeCompare(b.id));
    const mobs = units
      .filter((u) => u.team === "MOB")
      .sort((a, b) => b.initiativeTotal - a.initiativeTotal || b.initiativeBase - a.initiativeBase || a.id.localeCompare(b.id));
    const bestH = heroes.length ? heroes[0].initiativeTotal : -1;
    const bestM = mobs.length ? mobs[0].initiativeTotal : -1;
    const order = [];
    const hFirst = bestH >= bestM;
    const maxLen = Math.max(heroes.length, mobs.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (hFirst) {
        if (i < heroes.length) order.push(heroes[i].id);
        if (i < mobs.length) order.push(mobs[i].id);
      } else {
        if (i < mobs.length) order.push(mobs[i].id);
        if (i < heroes.length) order.push(heroes[i].id);
      }
    }
    turnOrderIds = order;
  }

  function rollRoundDice() {
    units.forEach((u) => {
      const shieldopathBonus = u.shield > 0 && u.shieldopathBuff > 0 ? 2 : 0;
      const pm = (u.moveBase || 0) + shieldopathBonus + (u.permanentMoveBonus || 0);
      const slow = u.slowNextRound || 0;
      u.pmRoll = Math.max(0, pm - slow);
      u.move = u.pmRoll;
      u.moveLeft = u.pmRoll;
      u.slowNextRound = 0;
      const previousChromas = [...(u.chromas || [])];
      const previousLocks = [...(u.chromaLocks || [false, false, false, false, false])];
      const hadLockedFive = previousLocks.some(Boolean);
      const nextChromas = [];
      let rolledNewFive = false;
      let rolledOne = false;
      for (let i = 0; i < 5; i += 1) {
        if (previousLocks[i] && previousChromas[i] === 5) {
          nextChromas[i] = 5;
        } else {
          nextChromas[i] = rollChroma();
          if (nextChromas[i] === 5) rolledNewFive = true;
          if (nextChromas[i] === 1) rolledOne = true;
        }
      }
      u.chromas = nextChromas;
      if (rolledOne) {
        u.chromaLocks = u.chromas.map(() => false);
      } else if (hadLockedFive) {
        u.chromaLocks = rolledNewFive ? u.chromas.map((v) => v === 5) : u.chromas.map(() => false);
      } else {
        u.chromaLocks = u.chromas.map((v) => v === 5);
      }
      updatePoker(u);
      if (
        u.team === "HERO"
        && u.role === "support"
      ) {
        const supportDie = getRoleDieValue(u, "support");
        const teamHeal = supportDie * 2;
        if (teamHeal > 0) {
          units
            .filter((ally) => ally.team === u.team && ally.hp > 0)
            .forEach((ally) => applyHeal(ally, teamHeal, `${ROLE_DATA[u.role].name} (passif): `));
          addLog(`💚 ${ROLE_DATA[u.role].name} soigne son équipe de ${teamHeal} PV (dé vert = ${supportDie}).`);
        }
      }
      if (
        u.team === "HERO"
        && u.role === "monk"
        && getRoleDieValue(u, "monk") === 5
      ) {
        u.pmRoll += 2;
        u.move += 2;
        u.moveLeft += 2;
        addLog(`⚡ ${ROLE_DATA[u.role].name} gagne +2 PM (dé jaune = 5).`);
      }
      if (
        u.team === "HERO"
        && u.role === "duelist"
        && (u.pokerHand === "Paire" || u.pokerHand === "Double paire")
      ) {
        u.parryStacks = Math.max(u.parryStacks || 0, 2);
        addLog(`🗡 ${ROLE_DATA[u.role].name} déclenche Parry gratuitement (${u.pokerHand}).`);
      }
      logHandRoll(u);
    });
    setTimeout(() => {
      renderBoard();
      showHandPopups();
    }, 30);
  }

  function spawnMobWave(waveNum) {
    const cfg = getWaveConfig(waveNum);
    const mobs = [];
    const reserved = new Set(units.filter((u) => u.team === "HERO" && u.hp > 0).map((u) => `${u.x},${u.y}`));
    const zoneCells = getMobSpawnZoneCells();
    const sampledSpawns = getRandomMobSpawnCells(zoneCells, cfg.mobs.length, { occupied: reserved });
    const fallbackAnchors = getMobSpawnPoints(cfg.mobs.length, reserved);
    cfg.mobs.forEach((role, i) => {
      const preferred = sampledSpawns[i] || fallbackAnchors[i % fallbackAnchors.length];
      const preferredKey = preferred ? `${preferred.x},${preferred.y}` : "";
      const canUsePreferred = !!preferred
        && !reserved.has(preferredKey)
        && !isWall(preferred.x, preferred.y)
        && !getUnitAt(preferred.x, preferred.y);
      const sp = canUsePreferred ? preferred : (findBestSpawnCell(preferred, reserved) || preferred);
      reserved.add(`${sp.x},${sp.y}`);
      const facing = getSpawnFacingTowardHeroes(sp.x, sp.y, "←");
      const u = createUnit(`M${waveNum}_${i + 1}`, "MOB", role, sp.x, sp.y, facing);
      u.hp = ROLE_DATA[role].hp + cfg.hpBonus;
      u.maxHp = u.hp;
      mobs.push(u);
    });
    return mobs;
  }

  Object.assign(global, {
    createUnit,
    rollInitiative,
    rollRoundDice,
    spawnMobWave,
  });
})(window);
