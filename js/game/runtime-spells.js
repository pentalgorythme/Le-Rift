(function attachPentaRuntimeSpells(global) {
  function getLineCells(x1, y1, x2, y2) {
    const cells = [];
    let x = x1;
    let y = y1;
    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);
    const sx = x1 < x2 ? 1 : -1;
    const sy = y1 < y2 ? 1 : -1;
    let err = dx - dy;
    while (!(x === x2 && y === y2)) {
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
      cells.push({ x, y });
    }
    return cells;
  }

  function spellIgnoresLos(spell) {
    return !!spell && ["violet_fire", "propagation", "fire_burst", "dashing_dance"].includes(spell.key);
  }

  function hasLOS(caster, x, y, ignore = false) {
    if (ignore) return true;
    if (caster.x === x && caster.y === y) return true;
    const line = getLineCells(caster.x, caster.y, x, y);
    for (let i = 0; i < line.length - 1; i += 1) {
      const cell = line[i];
      if (isSightBlocked(cell.x, cell.y)) return false;
      if (getUnitAt(cell.x, cell.y)) return false;
    }
    return true;
  }

  function getReachable(unit) {
    if (window.__pentaBoardController?.getReachable) {
      return window.__pentaBoardController.getReachable(unit);
    }
    const getTileH = (x, y) => window.__pentaBoardBridge?.getTileHeight?.(x, y) ?? 0;
    const getIceMoveCost = (x, y) => iceZones.some((zone) => zone.x === x && zone.y === y) ? 1 : 0;
    const getPathStepMoveCost = (fromX, fromY, toX, toY) => {
      const climb = Math.max(0, getTileH(toX, toY) - getTileH(fromX, fromY));
      if (climb >= 3) return Infinity;
      return (climb >= 2 ? 2 : 1) + getIceMoveCost(toX, toY);
    };
    const reachable = new Map();
    const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
    const bestCosts = new Map([[`${unit.x},${unit.y}`, 0]]);
    while (queue.length) {
      queue.sort((a, b) => a.cost - b.cost || a.y - b.y || a.x - b.x);
      const current = queue.shift();
      for (const next of neighbors(current.x, current.y)) {
        const key = `${next.x},${next.y}`;
        const stepCost = getPathStepMoveCost(current.x, current.y, next.x, next.y);
        const nextCost = current.cost + stepCost;
        if (!Number.isFinite(stepCost) || nextCost > unit.moveLeft || !canTraversePathCell(next.x, next.y, { ignoreUnitId: unit.id }) || isOccupied(next.x, next.y)) continue;
        const bestKnown = bestCosts.get(key);
        if (bestKnown !== undefined && bestKnown <= nextCost) continue;
        bestCosts.set(key, nextCost);
        reachable.set(key, nextCost);
        queue.push({ x: next.x, y: next.y, cost: nextCost });
      }
    }
    return reachable;
  }

  function findPath(unit, tx, ty) {
    if (window.__pentaBoardController?.findPath) {
      return window.__pentaBoardController.findPath(unit, tx, ty);
    }
    const getTileH = (x, y) => window.__pentaBoardBridge?.getTileHeight?.(x, y) ?? 0;
    const getIceMoveCost = (x, y) => iceZones.some((zone) => zone.x === x && zone.y === y) ? 1 : 0;
    const getPathStepMoveCost = (fromX, fromY, toX, toY) => {
      const climb = Math.max(0, getTileH(toX, toY) - getTileH(fromX, fromY));
      if (climb >= 3) return Infinity;
      return (climb >= 2 ? 2 : 1) + getIceMoveCost(toX, toY);
    };
    const targetKey = `${tx},${ty}`;
    const allowOccupiedKeys = new Set([targetKey]);
    const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
    const parents = new Map();
    const costs = new Map([[`${unit.x},${unit.y}`, 0]]);
    while (queue.length) {
      queue.sort((a, b) => a.cost - b.cost || a.y - b.y || a.x - b.x);
      const current = queue.shift();
      if (current.x === tx && current.y === ty) break;
      for (const next of neighbors(current.x, current.y)) {
        const key = `${next.x},${next.y}`;
        const stepCost = getPathStepMoveCost(current.x, current.y, next.x, next.y);
        const nextCost = (costs.get(`${current.x},${current.y}`) || 0) + stepCost;
        if (!Number.isFinite(stepCost) || nextCost > unit.moveLeft) continue;
        if (!canTraversePathCell(next.x, next.y, { ignoreUnitId: unit.id, allowOccupiedKeys })) continue;
        if (isOccupied(next.x, next.y) && !(next.x === tx && next.y === ty)) continue;
        const bestKnown = costs.get(key);
        if (bestKnown !== undefined && bestKnown <= nextCost) continue;
        parents.set(key, { x: current.x, y: current.y });
        costs.set(key, nextCost);
        queue.push({ x: next.x, y: next.y, cost: nextCost });
      }
    }
    const endKey = `${tx},${ty}`;
    if (!parents.has(endKey) && !(unit.x === tx && unit.y === ty)) return null;
    const path = [];
    let current = { x: tx, y: ty };
    while (!(current.x === unit.x && current.y === unit.y)) {
      path.unshift({ x: current.x, y: current.y });
      current = parents.get(`${current.x},${current.y}`);
      if (!current) return null;
    }
    return path;
  }

  function getFacingToward(unit, tx, ty) {
    const dx = tx - unit.x;
    const dy = ty - unit.y;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "→" : "←";
    if (dy !== 0) return dy > 0 ? "↓" : "↑";
    return unit.facing;
  }

  function getSpawnFacingTowardHeroes(x, y, defaultFacing = "←") {
    const heroes = units.filter((unit) => unit.team === "HERO" && unit.hp > 0);
    if (!heroes.length) return defaultFacing;
    let nearest = heroes[0];
    let bestDist = Infinity;
    heroes.forEach((hero) => {
      const dist = Math.abs(hero.x - x) + Math.abs(hero.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = hero;
      }
    });
    return getFacingToward({ x, y, facing: defaultFacing }, nearest.x, nearest.y);
  }

  function getShieldSwapLandingCell(caster, target) {
    if (!caster || !target) return null;
    const dx = target.x - caster.x;
    const dy = target.y - caster.y;
    const stepX = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
    const stepY = stepX === 0 ? Math.sign(dy) : 0;
    const landingX = caster.x - stepX;
    const landingY = caster.y - stepY;
    if (!inBounds(landingX, landingY)) return null;
    if (isWall(landingX, landingY) || isOccupied(landingX, landingY)) return null;
    return { x: landingX, y: landingY };
  }

  function getIceBoltImpactCells(caster, x, y) {
    if (!caster) return [];
    const dx = x - caster.x;
    const dy = y - caster.y;
    const straight = (dx === 0) !== (dy === 0);
    if (!straight) return [];
    const cells = [{ x, y }];
    if (dx === 0) {
      cells.push({ x: x - 1, y });
      cells.push({ x: x + 1, y });
    } else {
      cells.push({ x, y: y - 1 });
      cells.push({ x, y: y + 1 });
    }
    return cells.filter((cell) => inBounds(cell.x, cell.y));
  }

  function castSpell(caster, spell, x, y) {
    if (!canUseSpell(caster, spell)) return;
    const sr = getSpellRange(caster, spell);
    const sd = getSpellDmg(caster, spell);
    const dist = manhattan(caster.x, caster.y, x, y);
    const circleKickFacing = spell.key === "circle_kick" ? getCircleKickFacingFromCell(caster, x, y) : null;
    const omniMeleeAuto = isOmniMeleeAutoAttack(caster, spell);
    if (spell.key === "circle_kick" && !circleKickFacing) return;
    if (omniMeleeAuto && !isOmniMeleeAutoTarget(caster, x, y)) return;
    if (!omniMeleeAuto && spell.key !== "circle_kick" && spell.key !== "dashing_dance" && spell.key !== "mana_spark" && spell.target !== "diagonal-dash" && dist > sr) return;
    if (dist < getSpellMinRange(caster, spell)) return;
    if (!hasLOS(caster, x, y, caster.ignoreWallsForSpell || spell.target === "self" || spell.target === "explored-cell" || spellIgnoresLos(spell))) { addLog("Ligne de vue bloquée."); return; }
    const target = getUnitAt(x, y);
    const tauntSource = getTauntSource(caster);

    if (spell.target === "enemy" && spell.key !== "stiletto" && spell.key !== "wave" && spell.key !== "perilous_jump" && spell.key !== "ice_bolt" && spell.key !== "mob_fire_bolt") {
      if (!target || !isEnemy(caster, target)) return;
    }
    if ((spell.key === "stiletto" || spell.key === "wave") && !target) return;
    if (spell.target === "self" && spell.key !== "circle_kick" && (x !== caster.x || y !== caster.y)) return;
    if (spell.target === "self-or-ally") {
      if (x === caster.x && y === caster.y) {
        // allowed
      } else if (!target || target.team !== caster.team) return;
    }
    if (spell.target === "self-adjacent-allies") {
      const isSelf = x === caster.x && y === caster.y;
      const isAdjacentAlly = target && target.team === caster.team && manhattan(caster.x, caster.y, x, y) === 1;
      if (!isSelf && !isAdjacentAlly) return;
    }
    if (spell.target === "explored-cell") {
      if (isOccupied(x, y) || !caster.exploredCellsRun?.has(`${x},${y}`)) return;
    }
    if (spell.target === "jump") {
      if (target && !isEnemy(caster, target) && target.id !== caster.id) return;
      if (x === caster.x && y === caster.y) return;
    }
    if (spell.key === "dashing_dance" && !getDashingDancePath(caster, x, y, spell.range || 3)) return;
    if (spell.key === "mana_spark" && !getManaSparkCells(caster, x, y, spell.range || 8, 3)) return;
    if (!isAutoAttack(spell) && tauntSource && spell.target === "enemy" && spell.key !== "ice_bolt" && spell.key !== "mob_fire_bolt" && target && target.id !== tauntSource.id) {
      addLog(`Provocation : ${ROLE_DATA[caster.role].name} doit viser ${ROLE_DATA[tauntSource.role].name}.`);
      return;
    }

    let actionConsumed = false;
    let actionAnimationStarted = false;
    beginActionResolution();
    try {
      if (spell.target !== "self" && spell.key !== "circle_kick" && (x !== caster.x || y !== caster.y)) caster.facing = getFacingToward(caster, x, y);
      caster.freeFacingAfterMove = false;
      const shouldDelaySpellAudio = !isAutoAttack(spell) && ![
        "shieldopath",
        "parry",
        "god_whisper",
        "stealth",
        "eagle_eye",
        "ice_glitch",
        "mob_bushstep",
      ].includes(spell.key);
      let spellAudioPlayed = false;
      const playSpellAudioNow = () => {
        if (spellAudioPlayed) return false;
        spellAudioPlayed = true;
        try { playAudio(getAbilitySoundPath(caster, spell), getAbilitySoundVolume(spell)); } catch (_) {}
        return true;
      };
      const dealSpellDamage = (victim, amount, label, extra = {}) => applyDamage(victim, amount, label, {
        ...extra,
        attacker: extra.attacker || caster,
        onImpactAudio: shouldDelaySpellAudio ? playSpellAudioNow : extra.onImpactAudio,
      });
      const startActionAnimation = () => {
        if (actionAnimationStarted || !caster) return;
        actionAnimationStarted = true;
        caster.lastAnimatedAction = isAutoAttack(spell) ? "attack" : "cast";
        const animationMs = getUnitAnimationDurationMs(caster, isAutoAttack(spell) ? "attack" : "cast", 700);
        setTimeout(() => {
          if (caster && caster.lastAnimatedAction === (isAutoAttack(spell) ? "attack" : "cast")) {
            caster.lastAnimatedAction = null;
          }
          renderBoard();
        }, animationMs);
      };
      const resolveAction = () => {
        startActionAnimation();
        if (!shouldDelaySpellAudio && spell.key !== "ice_glyph") {
          playSpellAudioNow();
        }
        consumeAction(caster, spell);
        actionConsumed = true;
      };

      if (isAutoAttack(spell)) {
        if (!target || !isEnemy(caster, target)) return;
        if (caster.invisible) breakInvis(caster);
        if (DUELIST_FAMILY_ROLES.has(caster.role)) {
          triggerUnitActionAnimation(caster, "attack");
          performDuelistAutoAttack(caster, target, { label: `${spell.name}: ` });
        } else if (caster.role === "scholar") {
          applyNalfeinMarks(caster, target, getRoleDieValue(caster, "scholar"));
          if (getRoleDieValue(caster, "scholar") === 5) {
            applyDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { attacker: caster });
          }
        } else {
          applyDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { attacker: caster });
        }
        if (caster.role === "warrior") {
          const warriorShield = Math.max(0, getRoleDieValue(caster, "warrior"));
          if (warriorShield > 0) {
            caster.shield = (caster.shield || 0) + warriorShield;
            addLog(`🛡 Dé rouge: ${ROLE_DATA[caster.role].name} gagne ${warriorShield} de bouclier.`);
          }
        }
        if (caster.role === "pixelle" && target.hp > 0) {
          const poisonValue = getRoleDieValue(caster, "pixelle");
          applyPoison(target, poisonValue);
        }
        if (caster.role === "archer" && target.hp > 0) {
          applyBleed(target, getRoleDieValue(caster, "archer"));
        }
        resolveAction();
        return;
      }

      switch (spell.key) {
      case "shield_bash": {
        if (!target || target.id === caster.id) return;
        const landing = getShieldSwapLandingCell(caster, target);
        if (target.team === caster.team) {
          target.shield += getPokerDmgBonus(caster);
          addLog(`🛡 ${spell.name}: ${ROLE_DATA[target.role].name} gagne ${getPokerDmgBonus(caster)} de bouclier.`);
        } else if (isEnemy(caster, target)) {
          dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `);
          applyTaunt(target, caster, 2);
        } else {
          return;
        }
        if (landing) {
          target.x = landing.x;
          target.y = landing.y;
          target.facing = getFacingToward(caster, target.x, target.y);
          applyCellEffects(target, { forced: true });
        } else {
          target.pendingKnockdown = true;
          addLog(`🫨 ${spell.name}: atterrissage bloqué, ${ROLE_DATA[target.role].name} reste sur place et tombera au sol.`);
        }
        resolveAction();
        break;
      }
      case "shieldwind":
        if (!target || !isEnemy(caster, target)) return;
        pullTowardPoint(target, caster.x, caster.y, 2, caster);
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `);
        applyTaunt(target, caster, 1);
        resolveAction();
        break;
      case "dashing_strike": {
        if (!target || !isEnemy(caster, target)) return;
        const landing = getDashingStrikeMoveCell(caster, target);
        const damage = applyDirDmg(sd, caster, target);
        if (landing) {
          caster.x = landing.x; caster.y = landing.y;
          caster.facing = getFacingToward(caster, target.x, target.y);
        } else {
          addLog(`🌀 ${spell.name} : aucune case de dash n'est libre autour de ${ROLE_DATA[target.role].name}, le déplacement est annulé.`);
        }
        dealSpellDamage(target, damage, `${spell.name}: `);
        if (caster.hp > 0) applyCellEffects(caster, { forced: false });
        resolveAction();
        break;
      }
      case "shieldopath":
        [caster, ...neighbors(caster.x, caster.y).map((point) => getUnitAt(point.x, point.y)).filter((unit) => unit && unit.team === caster.team)].forEach((unit) => {
          unit.shield += 16;
          unit.shieldopathBuff = 1;
          unit.move += 2;
          unit.moveLeft += 2;
        });
        addLog(`🛡 ${spell.name} : bouclier +16 et +2 PM tant que le bouclier tient.`);
        resolveAction();
        break;
      case "perilous_jump": {
        const primary = target && isEnemy(caster, target) ? target : null;
        if (primary) {
          const landing = getFreeAdjacentTo(primary.x, primary.y, caster.x, caster.y);
          if (!landing) return;
          caster.x = landing.x; caster.y = landing.y;
        } else {
          if (isOccupied(x, y)) return;
          caster.x = x; caster.y = y;
        }
        applyCellEffects(caster, { forced: false });
        const around = getAdjacentEnemies(caster);
        around.forEach((enemy) => {
          const dealt = enemy.id === primary?.id ? sd : Math.round(sd * 0.5);
          dealSpellDamage(enemy, applyDirDmg(dealt, caster, enemy), `${spell.name}: `);
          orientTargetSideways(caster, enemy);
        });
        const focusTarget = primary || [...around].sort((a, b) => ((a.shield || 0) - (b.shield || 0)) || (a.hp - b.hp) || a.id.localeCompare(b.id))[0] || null;
        if (focusTarget) {
          caster.facing = getFacingToward(caster, focusTarget.x, focusTarget.y);
        }
        resolveAction();
        break;
      }
      case "cleave":
        if (!target || !isEnemy(caster, target)) return;
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `);
        {
          const adj = neighbors(target.x, target.y).map((point) => getUnitAt(point.x, point.y)).filter((unit) => unit && unit.id !== target.id && isEnemy(caster, unit));
          const splash = target.hp <= 0 ? sd : Math.round(sd * 0.5);
          adj.forEach((enemy) => dealSpellDamage(enemy, applyDirDmg(splash, caster, enemy), `${spell.name}: `));
          if (adj.length > 0) grantWarriorShield(caster, adj.length, "🛡 Cleave");
        }
        resolveAction();
        break;
      case "insta_kick":
        if (!target || !isEnemy(caster, target)) return;
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `);
        if (units.some((unit) => unit.id === target.id)) {
          const dir = getPushDir(caster, target);
          queueForcedMoveResolution(() => {
            if (units.some((unit) => unit.id === target.id)) pushUnit(target, dir.dx, dir.dy, 3, false, caster);
          });
        }
        resolveAction();
        break;
      case "circle_kick": {
        const victims = getCircleKickCells(caster, circleKickFacing)
          .map((cell) => getUnitAt(cell.x, cell.y))
          .filter((unit) => unit && isEnemy(caster, unit));
        if (!victims.length) return;
        victims.forEach((victim) => dealSpellDamage(victim, applyDirDmg(sd, caster, victim), `${spell.name}: `));
        resolveAction();
        break;
      }
      case "dashing_dance": {
        const victims = getDashingDanceVictims(caster, x, y);
        const path = getDashingDancePath(caster, x, y, spell.range || 3);
        if (!path) return;
        caster.x = x;
        caster.y = y;
        applyCellEffects(caster, { forced: false });
        victims.forEach((victim) => dealSpellDamage(victim, applyDirDmg(sd, caster, victim), `${spell.name}: `));
        resolveAction();
        break;
      }
      case "bouncing_mana":
        if (!target || !isEnemy(caster, target)) return;
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        getNalfeinBounceRecipients(caster, target).forEach((unit) => {
          applyNalfeinMarks(caster, unit, getRoleDieValue(caster, "scholar"));
        });
        resolveAction();
        break;
      case "mana_spark": {
        const lineCells = getManaSparkCells(caster, x, y, spell.range || 8, 3);
        if (!lineCells) return;
        lineCells.forEach((cell) => {
          const victim = getUnitAt(cell.x, cell.y);
          if (!victim || !isEnemy(caster, victim)) return;
          dealSpellDamage(victim, applyDirDmg(sd, caster, victim), `${spell.name}: `, { isSpell: true });
          refreshNalfeinMarks(victim, NALFEIN_MARK_DURATION_TURNS);
        });
        resolveAction();
        break;
      }
      case "manalgorithm": {
        if (!target || !isEnemy(caster, target)) return;
        const targetHadMarks = hasNalfeinMarks(target);
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        if (targetHadMarks && target.hp <= 0) {
          const pokerSplash = getPokerDmgBonus(caster);
          if (pokerSplash > 0) {
            units
              .filter((unit) => unit.hp > 0 && unit.id !== target.id && isEnemy(caster, unit) && hasNalfeinMarks(unit))
              .forEach((unit) => dealSpellDamage(unit, pokerSplash, `${spell.name} (réseau): `, { isSpell: true }));
          }
        }
        resolveAction();
        break;
      }
      case "parry":
        caster.parryStacks = 2;
        addLog(`🗡 ${ROLE_DATA[caster.role].name} adopte Parry (2 stacks).`);
        resolveAction();
        break;
      case "whirlwind": {
        const victims = getAdjacentAndDiagonalEnemies(caster);
        if (!victims.length) return;
        victims.forEach((victim) => dealSpellDamage(victim, applyDirDmg(sd, caster, victim), `${spell.name}: `));
        resolveAction();
        break;
      }
      case "curation_touch":
        if (!target) return;
        if (target.team === caster.team) applyHeal(target, sd, `${spell.name}: `);
        else if (isEnemy(caster, target)) dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        else return;
        resolveAction();
        break;
      case "god_fear":
        if (!target || target.id === caster.id) return;
        {
          const dir = getPushDir(caster, target);
          if (target.team === caster.team) {
            queueForcedMoveResolution(() => {
              if (units.some((unit) => unit.id === target.id)) pushUnitBlessed(target, dir.dx, dir.dy, 5, caster, `${spell.name}: `);
            });
          } else if (isEnemy(caster, target)) {
            dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
            if (units.some((unit) => unit.id === target.id)) {
              queueForcedMoveResolution(() => {
                if (units.some((unit) => unit.id === target.id)) pushUnit(target, dir.dx, dir.dy, 5, false, caster);
              });
            }
          } else return;
        }
        resolveAction();
        break;
      case "god_whisper":
        if (!target || target.id === caster.id) return;
        if (target.team === caster.team) queueTurnActionShift(target, 1, `${spell.name}: `);
        else if (isEnemy(caster, target)) queueTurnActionShift(target, -1, `${spell.name}: `);
        else return;
        resolveAction();
        break;
      case "ice_bolt":
        if (!(caster.x === x || caster.y === y)) return;
        {
          const impactTargets = getIceBoltImpactCells(caster, x, y)
            .map((cell) => getUnitAt(cell.x, cell.y))
            .filter((unit, index, arr) => unit && arr.indexOf(unit) === index && isEnemy(caster, unit));
          impactTargets.forEach((unit) => {
            dealSpellDamage(unit, applyDirDmg(sd, caster, unit), `${spell.name}: `, { isSpell: true });
          });
          if (impactTargets.length) {
            const dir = getPushDir(caster, { x, y });
            const pushedIds = impactTargets.map((unit) => unit.id);
            queueForcedMoveResolution(() => {
              pushedIds.forEach((unitId) => {
                const impactedUnit = units.find((unit) => unit.id === unitId);
                if (!impactedUnit) return;
                pushUnit(impactedUnit, dir.dx, dir.dy, 3, false, caster);
              });
            });
          }
        }
        resolveAction();
        break;
      case "mob_fire_bolt":
        if (!target || target.id === caster.id) return;
        if (isEnemy(caster, target)) {
          dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        }
        if (caster.x === target.x || caster.y === target.y) {
          const dir = getPushDir(caster, target);
          queueForcedMoveResolution(() => {
            if (units.some((unit) => unit.id === target.id)) pushUnit(target, dir.dx, dir.dy, 3, false, caster);
          });
        } else if (isEnemy(caster, target)) {
          const beforeMove = target.moveLeft;
          target.moveLeft = Math.max(0, target.moveLeft - 1);
          const loss = beforeMove - target.moveLeft;
          if (loss > 0) showPmPop(target, loss);
        }
        resolveAction();
        break;
      case "ice_glyph":
      case "mob_bushfire": {
        const cells = getCrossCells(x, y);
        const glyphGroupId = `glyph_${caster.id}_${roundNumber}_${x}_${y}`;
        const glyphVisual = spell.key === "mob_bushfire" ? "fire" : "ice";
        const finalizeGlyphCast = () => {
          beginActionResolution();
          try {
            const affectedUnits = cells.map((point) => getUnitAt(point.x, point.y)).filter(Boolean);
            affectedUnits.forEach((unit) => {
              if (spell.key === "ice_glyph" && !(unit.x === x && unit.y === y)) {
                pullTowardPoint(unit, x, y, 1, caster);
              }
              if (isEnemy(caster, unit)) {
                dealSpellDamage(unit, applyDirDmg(sd, caster, unit), `${spell.name}: `, {
                  isSpell: true,
                  showHitVfx: spell.key !== "ice_glyph",
                });
              }
            });
            cells.forEach((cell) => addIceZone(cell.x, cell.y, { kind: "glyph", centerX: x, centerY: y, damage: sd, casterId: caster.id, casterTeam: caster.team, groupId: glyphGroupId, chargesRemaining: 2, visual: glyphVisual }));
            if (spell.key === "ice_glyph") {
              try { playAudio(getAbilitySoundPath(caster, spell), getAbilitySoundVolume(spell)); } catch (_) {}
            }
            addLog(`${glyphVisual === "fire" ? "🔥" : "❄️"} ${spell.name} : zone en croix posée, piège actif 2 charges.`);
          } finally {
            endActionResolution();
            isAnimating = false;
            renderBoard(); renderHeroList(); renderMobList(); renderSpellPanel(); updateTopbar();
          }
        };
        resolveAction();
        if (spell.key === "ice_glyph") {
          isAnimating = true;
          const vfxDurationMs = triggerIceGlyphCastVfx(x, y);
          setTimeout(finalizeGlyphCast, Math.max(0, vfxDurationMs));
        } else {
          finalizeGlyphCast();
        }
        break;
      }
      case "ice_glitch":
      case "mob_bushstep":
        if (isOccupied(x, y) || !caster.exploredCellsRun?.has(`${x},${y}`)) return;
        caster.x = x; caster.y = y; caster.freeFacingAfterMove = true;
        if (!caster.exploredCells) caster.exploredCells = new Set();
        if (!caster.exploredCellsRun) caster.exploredCellsRun = new Set();
        caster.exploredCells.add(`${x},${y}`);
        caster.exploredCellsRun.add(`${x},${y}`);
        applyCellEffects(caster, { forced: false }); addLog(`🔥 ${ROLE_DATA[caster.role].name} traverse les braises et réapparaît plus loin.`); resolveAction(); break;
      case "violet_fire": {
        const poisonValue = getRoleDieValue(caster, "pixelle");
        let hits = 0;
        getXCells(x, y).forEach((cell) => {
          const victim = getUnitAt(cell.x, cell.y);
          if (!victim || !isEnemy(caster, victim)) return;
          dealSpellDamage(victim, applyDirDmg(sd, caster, victim), `${spell.name}: `, { isSpell: true });
          applyPoison(victim, poisonValue);
          hits += 1;
        });
        if (hits === 0) return;
        addLog(`💜 ${spell.name} : Poison ${poisonValue}/tour dans la croix en X.`);
        resolveAction();
        break;
      }
      case "propagation": {
        if (!target || !isEnemy(caster, target)) return;
        const poisonValue = getRoleDieValue(caster, "pixelle");
        const victims = getUnitsWithin(target.x, target.y, 3, (unit) => isEnemy(caster, unit));
        if (!victims.length) return;
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        victims.forEach((victim) => applyPoison(victim, poisonValue));
        addLog(`💜 ${spell.name} : ${victims.length} cible(s) reçoivent un Poison ${poisonValue}/tour.`);
        resolveAction();
        break;
      }
      case "fire_burst": {
        const multiplier = Math.max(1, getRoleDieValue(caster, "pixelle"));
        const victims = units.filter((unit) => isEnemy(caster, unit) && unit.poisons?.length);
        if (!victims.length) return;
        victims.forEach((victim) => {
          const poisonTotal = victim.poisons.reduce((sum, value) => sum + value, 0);
          const burstDamage = poisonTotal * multiplier;
          if (burstDamage > 0) dealSpellDamage(victim, burstDamage, `${spell.name}: `, { isSpell: true });
          victim.poisons = [];
        });
        addLog(`💥 ${spell.name} : tous les Poisons explosent x${multiplier}, puis sont consumés.`);
        resolveAction();
        break;
      }
      case "stiletto": {
        const ally = target && target.team === caster.team;
        if (target && !ally) {
          dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `);
        }
        if (target && units.some((unit) => unit.id === target.id)) {
          const dir = getPushDir(caster, target);
          queueForcedMoveResolution(() => {
            if (!units.some((unit) => unit.id === target.id)) return;
            const steps = caster.isMob ? 2 : 2;
            const blockerX = target.x + (dir.dx * steps);
            const blockerY = target.y + (dir.dy * steps);
            const predictedBlocker = inBounds(blockerX, blockerY) ? getUnitAt(blockerX, blockerY) : null;
            const shieldsAlliedCollision = !caster.isMob && !ally && predictedBlocker && predictedBlocker.team === caster.team;
            const pushed = pushUnitDetailed(target, dir.dx, dir.dy, steps, ally || shieldsAlliedCollision, caster);
            if (!caster.isMob && pushed.collisionDamage > 0) caster.shield += pushed.collisionDamage;
            if (shieldsAlliedCollision && (pushed.blockingUnit || pushed.collidedWithWall)) {
              const enemyCollision = getPushCollisionDamage(caster, false);
              if (enemyCollision > 0) {
                applyDamage(target, enemyCollision, `${spell.name} (collision): `, {
                  attacker: caster,
                  isSpell: false,
                  breakStealth: false,
                });
              }
              const allyShield = getPokerDmgBonus(caster);
              if (allyShield > 0 && pushed.blockingUnit && pushed.blockingUnit.team === caster.team) {
                pushed.blockingUnit.shield += allyShield;
                addLog(`🛡 ${spell.name}: ${ROLE_DATA[pushed.blockingUnit.role].name} gagne ${allyShield} de bouclier de collision.`);
              }
            }
            if (ally && (pushed.blockingUnit || pushed.collidedWithWall)) {
              const mainShield = getPokerDmgBonus(caster);
              if (mainShield > 0) {
                target.shield += mainShield;
                addLog(`🛡 ${spell.name}: ${ROLE_DATA[target.role].name} gagne ${mainShield} de bouclier de collision.`);
              }
              if (pushed.blockingUnit && pushed.blockingUnit.team === caster.team) {
                const collateralShield = Math.floor(getPokerDmgBonus(caster) / 2);
                if (collateralShield > 0) {
                  pushed.blockingUnit.shield += collateralShield;
                  addLog(`🛡 ${spell.name}: ${ROLE_DATA[pushed.blockingUnit.role].name} gagne ${collateralShield} de bouclier de collision.`);
                }
              }
            }
          });
        }
        resolveAction(); break;
      }
      case "jump": {
        const jumpTarget = getUnitAt(x, y);
        if (jumpTarget) {
          const spot = getAdjEmpty(jumpTarget); if (!spot) { addLog("Aucune case libre."); return; }
          caster.x = spot.x; caster.y = spot.y;
          applyCellEffects(caster, { forced: false });
          if (isEnemy(caster, jumpTarget)) dealSpellDamage(jumpTarget, applyDirDmg(sd, caster, jumpTarget), `${spell.name}: `);
        } else {
          if (isOccupied(x, y)) return;
          caster.x = x; caster.y = y;
          applyCellEffects(caster, { forced: false });
          neighbors(x, y).map((point) => getUnitAt(point.x, point.y)).filter((unit) => unit && isEnemy(caster, unit)).forEach((enemy) => dealSpellDamage(enemy, applyDirDmg(sd, caster, enemy), `${spell.name}: `));
        }
        resolveAction(); break;
      }
      case "quake":
        if (!target) return;
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `);
        neighbors(target.x, target.y).forEach((point) => { const splash = getUnitAt(point.x, point.y); if (splash && splash.id !== target.id && isEnemy(caster, splash)) dealSpellDamage(splash, 8, "Éclaboussure: "); });
        resolveAction(); break;
      case "shot":
        if (caster.invisible) breakInvis(caster);
        if (target) dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        resolveAction(); break;
      case "crossdash": {
        const diagonalOk = getDiagNeighbors(caster.x, caster.y).some((cell) => cell.x === x && cell.y === y);
        if (!diagonalOk || isOccupied(x, y)) return;
        caster.x = x; caster.y = y;
        applyCellEffects(caster, { forced: false });
        if (caster.invisible) breakInvis(caster);
        {
          const candidates = units.filter((unit) => isEnemy(caster, unit) && manhattan(caster.x, caster.y, unit.x, unit.y) <= 2);
          candidates.sort((a, b) => (a.shield || 0) - (b.shield || 0) || a.hp - b.hp);
          const victim = candidates[0];
          if (victim) {
            dealSpellDamage(victim, applyDirDmg(sd, caster, victim), `${spell.name}: `);
            applyPoison(victim, getRoleDieValue(caster, "assassin"));
          }
        }
        resolveAction(); break;
      }
      case "sneak_attack": {
        if (!target || !isEnemy(caster, target)) return;
        const landing = getSneakAttackLandingCell(caster, target);
        if (!landing) return;
        if (caster.x !== landing.x || caster.y !== landing.y) {
          caster.x = landing.x; caster.y = landing.y;
          applyCellEffects(caster, { forced: false });
        }
        if (caster.invisible) breakInvis(caster);
        let total = applyDirDmg(sd, caster, target);
        if (getDirMod(caster, target) > 1 && target.poisons?.length) total += target.poisons.reduce((sum, value) => sum + value, 0);
        dealSpellDamage(target, total, `${spell.name}: `);
        resolveAction(); break;
      }
      case "stealth":
        if (caster.shadowCooldown > 0) return;
        caster.invisible = true; caster.invisibleTurnsLeft = 2; caster.moveLeft += 2; caster.move += 2; caster.shadowCooldown = 2; resolveAction(); addLog(`${ROLE_DATA[caster.role].name} disparaît dans l'ombre : invisibilité 2 tours, +2 PM.`); break;
      case "execute": {
        if (!target || !isEnemy(caster, target)) return;
        if (caster.invisible) breakInvis(caster);
        let poisonBonus = 0;
        if (target.poisons && target.poisons.length) { poisonBonus = target.poisons.reduce((sum, poison) => sum + poison.damage * poison.turnsLeft, 0); target.poisons = []; addLog(`☠️ Poisons consommés: +${poisonBonus}`); }
        dealSpellDamage(target, applyDirDmg(sd, caster, target) + poisonBonus, `${spell.name}: `);
        resolveAction(); break;
      }
      case "achille":
        if (!target) return;
        if (caster.invisible) breakInvis(caster);
        if (!caster.isMob) {
          const loss = (Math.abs(target.x - caster.x) === Math.abs(target.y - caster.y)) ? 2 : 1;
          const beforeMove = target.moveLeft;
          target.moveLeft = Math.max(0, target.moveLeft - loss);
          const actualLoss = beforeMove - target.moveLeft;
          if (actualLoss > 0) showPmPop(target, actualLoss);
        }
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        resolveAction(); break;
      case "precise_shot":
        if (!target || !isEnemy(caster, target)) return;
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        applyBleed(target, getRoleDieValue(caster, "archer") * 2);
        resolveAction(); break;
      case "eagle_eye":
        caster.eagleAuraTurns = 3;
        queueForcedMoveResolution(() => {
          getUnitsWithin(caster.x, caster.y, 3, (unit) => isEnemy(caster, unit)).forEach((enemy) => pushAwayFromPoint(enemy, caster.x, caster.y, 1, caster));
        });
        addLog(`🦅 ${spell.name} : aura 3 tours, alliés +2 PO dans 3 cases, ennemis proches repoussés.`);
        resolveAction(); break;
      case "ice":
        for (let yy = y - 1; yy <= y + 1; yy += 1) for (let xx = x - 1; xx <= x + 1; xx += 1) {
          if (!inBounds(xx, yy)) continue; addIceZone(xx, yy); const hit = getUnitAt(xx, yy); if (hit && isEnemy(caster, hit)) dealSpellDamage(hit, applyDirDmg(sd, caster, hit), `${spell.name}: `, { isSpell: true });
        }
        resolveAction(); break;
      case "wave": {
        const ally = target && target.team === caster.team;
        if (target && !ally) dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        if (target && units.some((unit) => unit.id === target.id)) {
          const dir = getPushDir(caster, target);
          queueForcedMoveResolution(() => {
            if (units.some((unit) => unit.id === target.id)) pushUnit(target, dir.dx, dir.dy, 3, ally, caster);
          });
        }
        resolveAction(); break;
      }
      case "reconfig":
        caster.x = caster.turnStartX; caster.y = caster.turnStartY; applyCellEffects(caster, { forced: false }); resolveAction(); break;
      case "raillerie":
        if (!target || !isEnemy(caster, target)) return;
        pullTowardPoint(target, caster.x, caster.y, 2, caster);
        dealSpellDamage(target, applyDirDmg(sd, caster, target), `${spell.name}: `, { isSpell: true });
        applyTaunt(target, caster, 1);
        resolveAction();
        break;
      }
    } finally {
      endActionResolution();
      if (!actionConsumed) return;
      if (!isAutoAttack(spell) && caster.forcedTargetId && spell.target === "enemy" && target && target.id === caster.forcedTargetId) caster.forcedTargetId = null;
      if (!isAutoAttack(spell) && target && spell.target === "enemy") consumeTauntStack(caster, target);
      selectedSpellIndex = null;
      renderBoard();
      renderHeroList();
      renderMobList();
    }
  }

  function updateFacing(unit, ox, oy, nx, ny) {
    const dx = nx - ox;
    const dy = ny - oy;
    if (Math.abs(dx) > Math.abs(dy)) unit.facing = dx > 0 ? "→" : "←";
    else if (dy !== 0) unit.facing = dy > 0 ? "↓" : "↑";
  }

  function rotateFacingClockwise(facing) {
    return facing === "↑" ? "→" : facing === "→" ? "↓" : facing === "↓" ? "←" : "↑";
  }

  function pivotActiveHero(nextFacing = null) {
    const active = getFocusedHero();
    if (!canRotateUnit(active)) return false;
    const targetFacing = nextFacing || rotateFacingClockwise(active.facing);
    if (!targetFacing || targetFacing === active.facing) return false;
    active.facing = targetFacing;
    active.freeFacingAfterMove = false;
    selectedSpellIndex = null;
    addLog(`${ROLE_DATA[active.role].name} pivote vers ${targetFacing}.`);
    renderBoard(); renderHeroList(); renderSpellPanel(); updateTopbar();
    return true;
  }

  async function moveAlongPath(unit, path) {
    if (window.__pentaBoardController?.moveAlongPath) {
      return window.__pentaBoardController.moveAlongPath(unit, path);
    }
    if (!path || !path.length) return;
    const getTileH = (x, y) => window.__pentaBoardBridge?.getTileHeight?.(x, y) ?? 0;
    const getIceMoveCost = (x, y) => iceZones.some((zone) => zone.x === x && zone.y === y) ? 1 : 0;
    const getPathStepMoveCost = (fromX, fromY, toX, toY) => {
      const climb = Math.max(0, getTileH(toX, toY) - getTileH(fromX, fromY));
      if (climb >= 3) return Infinity;
      return (climb >= 2 ? 2 : 1) + getIceMoveCost(toX, toY);
    };
    const moveAnimThreshold = typeof UNIT_RUN_ANIM_THRESHOLD === "number" ? UNIT_RUN_ANIM_THRESHOLD : 3;
    const moveSpeed = path.length >= moveAnimThreshold
      ? (typeof UNIT_RUN_SPEED_PX_PER_S === "number" ? UNIT_RUN_SPEED_PX_PER_S : 275)
      : (typeof UNIT_MOVE_SPEED_PX_PER_S === "number" ? UNIT_MOVE_SPEED_PX_PER_S : 200);
    isAnimating = true; selectedUnitId = unit.id; unit.isMovingAnim = true; unit.moveAnimState = path.length >= moveAnimThreshold ? "run" : "walk";
    const traversedCells = [{ x: unit.x, y: unit.y }];
    const traversedFacings = [];
    for (const step of path) {
      const ox = unit.x; const oy = unit.y; const stepCost = getPathStepMoveCost(ox, oy, step.x, step.y); unit.x = step.x; unit.y = step.y; unit.moveLeft = Math.max(0, unit.moveLeft - (Number.isFinite(stepCost) ? stepCost : 1));
      if (!unit.exploredCells) unit.exploredCells = new Set();
      unit.exploredCells.add(`${unit.x},${unit.y}`);
      updateFacing(unit, ox, oy, step.x, step.y);
      traversedCells.push({ x: unit.x, y: unit.y });
      traversedFacings.push(unit.facing);
      if (unit.invisible) {
        const revealed = neighbors(unit.x, unit.y).some((point) => {
          const other = getUnitAt(point.x, point.y);
          return other && other.team !== unit.team;
        });
        if (revealed) { breakInvis(unit); addLog(`${ROLE_DATA[unit.role].name} révélé !`); }
      }
      neighbors(unit.x, unit.y).map((point) => getUnitAt(point.x, point.y)).filter(Boolean).forEach((other) => {
        if (unit.team === "HERO" && other.invisible && other.team !== unit.team) breakInvis(other);
      });
      if (applyCellEffects(unit, { forced: false, fromX: ox, fromY: oy })) {
        if (unit.x !== traversedCells[traversedCells.length - 1].x || unit.y !== traversedCells[traversedCells.length - 1].y) {
          traversedCells.push({ x: unit.x, y: unit.y });
          traversedFacings.push(unit.facing);
        }
        break;
      }
    }
    let motionDurationMs = 0;
    if (traversedCells.length > 1) {
      const motionPromise = new Promise((resolve) => {
        unit.pendingScreenPath = traversedCells;
        unit.pendingScreenPathResolve = resolve;
        unit.pendingScreenPathSpeed = moveSpeed;
        unit.pendingScreenPathFacings = traversedFacings;
      });
      unit.renderFacing = traversedFacings[0] || unit.facing;
      renderBoard(); renderHeroList(); renderMobList(); renderSpellPanel(); updateTopbar();
      const motionPreviewDistance = getScreenPathDistance(buildUnitScreenPathOffsets(traversedCells));
      motionDurationMs = Math.max(1, Math.round((motionPreviewDistance / moveSpeed) * 1000));
      scheduleUnitFootsteps(traversedCells.length - 1, motionDurationMs);
      await motionPromise;
    } else {
      renderBoard(); renderHeroList(); renderMobList(); renderSpellPanel(); updateTopbar();
    }
    unit.isMovingAnim = false;
    unit.moveAnimState = null;
    unit.renderFacing = null;
    if (!unit.isMob) unit.freeFacingAfterMove = true;
    isAnimating = false;
    renderBoard(); renderHeroList(); renderMobList(); renderSpellPanel(); updateTopbar();
  }

  function mobGetTargets(mob) { return units.filter((unit) => unit.team === "HERO" && !unit.dead && !unit.invisible); }
  function mobNearestHero(mob) { const targets = mobGetTargets(mob); if (!targets.length) return null; let best = null; let bestDistance = Infinity; for (const target of targets) { const dist = manhattan(mob.x, mob.y, target.x, target.y); if (dist < bestDistance) { bestDistance = dist; best = target; } } return best; }

  function mobFindBestSpell(mob) {
    const spells = getSpellList(mob);
    const targets = mobGetTargets(mob);
    let bestScore = -1;
    let bestSpell = null;
    let bestTarget = null;
    const tauntSource = getTauntSource(mob);
    for (const spell of spells) {
      if (!canUseSpell(mob, spell)) continue;
      if (spell.key === "crossdash") {
        const landings = getDiagNeighbors(mob.x, mob.y)
          .filter((cell) => !isOccupied(cell.x, cell.y) && !isWall(cell.x, cell.y));
        for (const landing of landings) {
          const victim = getCrossdashVictimFromLanding(mob, landing.x, landing.y);
          if (!victim) continue;
          let score = getSpellDmg(mob, spell);
          if (victim.hp <= score) score += 120;
          score += Math.round((1 - (victim.hp / victim.maxHp)) * 20);
          score += 18;
          if (score > bestScore) {
            bestScore = score;
            bestSpell = spell;
            bestTarget = { x: landing.x, y: landing.y };
          }
        }
        continue;
      }
      const sr = getSpellRange(mob, spell);
      const sd = getSpellDmg(mob, spell);
      for (const target of targets) {
        const dist = manhattan(mob.x, mob.y, target.x, target.y);
        if (dist > sr || dist < getSpellMinRange(mob, spell)) continue;
        if (spell.key === "sneak_attack" && !getSneakAttackLandingCell(mob, target)) continue;
        if (spell.key === "wave" && mob.x !== target.x && mob.y !== target.y) continue;
        if (!hasLOS(mob, target.x, target.y, false)) continue;
        if (tauntSource && target.id !== tauntSource.id) continue;
        let score = sd;
        if (target.hp <= sd) score += 120;
        score += Math.round((1 - (target.hp / target.maxHp)) * 20);
        if (spell.key === "shield_bash") score += 30;
        if (spell.key === "ice_glyph" || spell.key === "mob_bushfire") score += 18;
        if ((spell.key === "ice_bolt" || spell.key === "mob_fire_bolt") && (mob.x === target.x || mob.y === target.y)) score += 12;
        if (spell.key === "sneak_attack") {
          const landing = getSneakAttackLandingCell(mob, target);
          if (landing && getDirMod({ ...mob, x: landing.x, y: landing.y }, target) > 1) score += 25;
        }
        if (spell.key === "stiletto") { const dir = getPushDir(mob, target); const nx2 = target.x + (dir.dx * 2); const ny2 = target.y + (dir.dy * 2); if (!inBounds(nx2, ny2) || isWall(nx2, ny2) || getUnitAt(nx2, ny2)) score += 15; }
        if (score > bestScore) { bestScore = score; bestSpell = spell; bestTarget = { x: target.x, y: target.y }; }
      }
    }
    return bestSpell ? { spell: bestSpell, target: bestTarget } : null;
  }

  function hasTurnAbilityAvailable(unit) {
    return getSpellList(unit).some((spell) => canUseSpell(unit, spell));
  }

  function mobFindBestMove(mob) {
    const reachable = getReachable(mob); if (!reachable.size) return null;
    const tauntSource = getTauntSource(mob);
    const targets = tauntSource ? [tauntSource] : mobGetTargets(mob); if (!targets.length) return null;
    const role = mob.role;
    const targetKeys = new Set(targets.map((target) => `${target.x},${target.y}`));
    const targetPathDist = buildWalkDistanceMap(targets.map((target) => ({ x: target.x, y: target.y })), {
      ignoreUnitId: mob.id,
      allowOccupiedKeys: targetKeys,
    });
    const bridgeCells = getAdaptiveBridgeCells();
    const bridgePathDist = bridgeCells.length ? buildWalkDistanceMap(bridgeCells, { ignoreUnitId: mob.id }) : null;
    let best = null;
    let bestScore = -Infinity;
    reachable.forEach((cost, key) => {
      const [cx, cy] = key.split(",").map(Number); let score = 0;
      const pathDist = targetPathDist.get(key);
      const bridgeDist = bridgePathDist?.get(key);
      for (const target of targets) {
        const dist = manhattan(cx, cy, target.x, target.y);
        if (role === "volter" || role === "shaman") {
          score -= Math.abs((Number.isFinite(pathDist) ? pathDist : dist) - 5) * 8;
          if (dist >= 3 && hasLOS({ x: cx, y: cy }, target.x, target.y, false)) score += 20;
          if (dist <= 2) score -= 40;
        } else if (role === "orc") {
          score -= ((Number.isFinite(pathDist) ? pathDist : dist)) * 8; if (dist === 1) score += 25;
        } else {
          score -= ((Number.isFinite(pathDist) ? pathDist : dist)) * 10; if (dist === 1) score += 35;
        }
      }
      if (Number.isFinite(pathDist)) score -= pathDist * 3;
      else score -= 120;
      if (Number.isFinite(bridgeDist) && Number.isFinite(pathDist) && pathDist > 4) {
        score -= bridgeDist * 5;
        if (bridgeDist === 0) score += 26;
      }
      const pickup = getPickupAt(cx, cy);
      if (pickup) {
        if (pickup.type === "boots_speed" || pickup.type === "chroma_ring") score += 120;
        else if (pickup.type === "orb_green") score += 75;
        else if (pickup.type === "bandage") score += Math.max(20, Math.round((1 - mob.hp / mob.maxHp) * 90));
      }
      mapObjects.filter((obj) => obj.kind === "pickup").forEach((obj) => {
        const dist = manhattan(cx, cy, obj.x, obj.y);
        score += Math.max(0, 24 - (dist * 6));
      });
      waveSpawnPlans.filter((plan) => plan.hinted && !plan.spawned).forEach((plan) => {
        const dist = manhattan(cx, cy, plan.hintX, plan.hintY);
        score += Math.max(0, 18 - (dist * 4));
      });
      if (waveSpawnPlans.some((plan) => plan.hinted && !plan.spawned && plan.hintX === cx && plan.hintY === cy)) score += 32;
      const crevasse = getCrevasseAt(cx, cy);
      if (crevasse) score += `${cx},${cy}` === crevasse.dangerousKey ? -60 : -14;
      score -= cost; if (iceZones.some((zone) => zone.x === cx && zone.y === cy)) score -= 15;
      if (score > bestScore) { bestScore = score; best = { x: cx, y: cy }; }
    });
    return best;
  }

  global.PentaRuntimeSpells = {
    castSpell,
    findPath,
    getFacingToward,
    getLineCells,
    getReachable,
    getShieldSwapLandingCell,
    getIceBoltImpactCells,
    getSpawnFacingTowardHeroes,
    hasLOS,
    hasTurnAbilityAvailable,
    mobFindBestMove,
    mobFindBestSpell,
    mobGetTargets,
    mobNearestHero,
    moveAlongPath,
    pivotActiveHero,
    rotateFacingClockwise,
    spellIgnoresLos,
    updateFacing,
  };

  Object.assign(global, {
    castSpell,
    findPath,
    getFacingToward,
    getIceBoltImpactCells,
    getLineCells,
    getReachable,
    getShieldSwapLandingCell,
    getSpawnFacingTowardHeroes,
    hasLOS,
    hasTurnAbilityAvailable,
    mobFindBestMove,
    mobFindBestSpell,
    mobGetTargets,
    mobNearestHero,
    moveAlongPath,
    pivotActiveHero,
    rotateFacingClockwise,
    spellIgnoresLos,
    updateFacing,
  });
})(window);
