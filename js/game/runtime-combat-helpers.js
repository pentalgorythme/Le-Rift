(function attachPentaRuntimeCombatHelpers(global) {
  let actionResolutionDepth = 0;
  let pendingForcedMoveCount = 0;
  let pendingCombatCleanup = false;

  function getFacingCell(unit) {
    if (window.__pentaBoardController?.getFacingCell) {
      return window.__pentaBoardController.getFacingCell(unit);
    }
    if (!unit) return null;
    const dir = facingToDir(unit.facing);
    const x = unit.x + dir.dx;
    const y = unit.y + dir.dy;
    return inBounds(x, y) ? { x, y } : null;
  }

  function getBehindTargetCell(target) {
    if (!target) return null;
    const dir = facingToDir(target.facing);
    const x = target.x - dir.dx;
    const y = target.y - dir.dy;
    return inBounds(x, y) ? { x, y } : null;
  }

  function isSameCell(a, b) {
    return !!(a && b && a.x === b.x && a.y === b.y);
  }

  function canCasterStandOnCell(caster, cell) {
    if (!caster || !cell || isWall(cell.x, cell.y)) return false;
    const occupant = getUnitAt(cell.x, cell.y);
    return !occupant || occupant.id === caster.id;
  }

  function getDashingStrikeLandingCell(caster, target) {
    if (!caster || !target) return null;
    const line = [{ x: caster.x, y: caster.y }, ...getLineCells(caster.x, caster.y, target.x, target.y)];
    if (line.length < 2) return null;
    const prev = line[line.length - 2];
    const dx = target.x - prev.x;
    const dy = target.y - prev.y;
    const x = target.x + dx;
    const y = target.y + dy;
    return inBounds(x, y) ? { x, y } : null;
  }

  function getDashingStrikeMoveCell(caster, target) {
    if (!caster || !target) return null;
    const straight = getDashingStrikeLandingCell(caster, target);
    if (canCasterStandOnCell(caster, straight) && !isSameCell(straight, caster)) return straight;
    const front = getLastFreeCellBeforeTarget(caster, target);
    if (canCasterStandOnCell(caster, front) && !isSameCell(front, caster)) return front;
    return null;
  }

  function getCircleKickCells(unit, facing = unit?.facing) {
    if (!unit) return [];
    const front = facingToDir(facing || unit.facing);
    const center = { x: unit.x + front.dx, y: unit.y + front.dy };
    if (!inBounds(center.x, center.y)) return [];
    const lateral = Math.abs(front.dx) > 0 ? { dx: 0, dy: 1 } : { dx: 1, dy: 0 };
    return [
      { x: center.x - lateral.dx, y: center.y - lateral.dy },
      center,
      { x: center.x + lateral.dx, y: center.y + lateral.dy },
    ].filter((cell) => inBounds(cell.x, cell.y));
  }

  function getCrossdashVictimFromLanding(caster, x, y) {
    if (!caster) return null;
    const candidates = units.filter((unit) => isEnemy(caster, unit) && manhattan(x, y, unit.x, unit.y) <= 2);
    candidates.sort((a, b) => (a.shield || 0) - (b.shield || 0) || a.hp - b.hp || a.id.localeCompare(b.id));
    return candidates[0] || null;
  }

  function getCircleKickFacingFromCell(unit, x, y) {
    if (!unit) return null;
    return getFacingChoiceForCell(unit, x, y)?.facing || null;
  }

  function isOmniMeleeAutoAttack(caster, spell) {
    return !!(caster && isAutoAttack(spell) && OMNI_MELEE_AUTO_ROLES.has(caster.role));
  }

  function isOmniMeleeAutoTarget(caster, x, y) {
    if (!caster) return false;
    const dx = Math.abs(x - caster.x);
    const dy = Math.abs(y - caster.y);
    return Math.max(dx, dy) === 1 && (dx !== 0 || dy !== 0);
  }

  function getHoveredCircleKickFacing(unit) {
    if (!unit || !hoveredSpellCell) return null;
    return getCircleKickFacingFromCell(unit, hoveredSpellCell.x, hoveredSpellCell.y);
  }

  function isSneakAttackLandingOpen(caster, cell) {
    if (!caster || !cell || !inBounds(cell.x, cell.y) || isWall(cell.x, cell.y)) return false;
    const occupant = getUnitAt(cell.x, cell.y);
    return !occupant || occupant.id === caster.id;
  }

  function getSneakAttackLandingCandidates(caster, target) {
    if (!caster || !target) return [];
    const facing = facingToDir(target.facing);
    const back = { x: target.x - facing.dx, y: target.y - facing.dy };
    const flankA = { x: target.x + facing.dy, y: target.y - facing.dx };
    const flankB = { x: target.x - facing.dy, y: target.y + facing.dx };
    const flanks = [flankA, flankB].sort((a, b) => (
      manhattan(a.x, a.y, caster.x, caster.y) - manhattan(b.x, b.y, caster.x, caster.y)
    ));
    return [back, ...flanks];
  }

  function getSneakAttackLandingCell(caster, target) {
    if (!caster || !target) return null;
    return getSneakAttackLandingCandidates(caster, target)
      .find((cell) => isSneakAttackLandingOpen(caster, cell)) || null;
  }

  function getPreviewLegendItems(preview) {
    const items = [];
    if (preview.launch?.length) items.push({ label: "Portee", color: "#ff9c28" });
    if (preview.move?.length) items.push({ label: "Deplacement", color: "#34d6ff" });
    if (preview.impact?.length) items.push({ label: "Impact", color: "#ff4a7a" });
    if (preview.zone?.length) items.push({ label: "Zone", color: "#847eff" });
    return items;
  }

  function getFacingChoiceCells(unit) {
    if (window.__pentaBoardController?.getFacingChoiceCells) {
      return window.__pentaBoardController.getFacingChoiceCells(unit);
    }
    if (!unit) return [];
    return [
      { x: unit.x, y: unit.y - 1, facing: "↑" },
      { x: unit.x + 1, y: unit.y, facing: "→" },
      { x: unit.x, y: unit.y + 1, facing: "↓" },
      { x: unit.x - 1, y: unit.y, facing: "←" },
    ].filter((cell) => inBounds(cell.x, cell.y));
  }

  function getFacingChoiceForCell(unit, x, y) {
    if (window.__pentaBoardController?.getFacingChoiceForCell) {
      return window.__pentaBoardController.getFacingChoiceForCell(unit, x, y);
    }
    return getFacingChoiceCells(unit).find((cell) => cell.x === x && cell.y === y) || null;
  }

  function setHoveredUnit(id) {
    if (hoveredUnitId === id) return;
    hoveredUnitId = id;
    renderBoard();
  }

  function setHoveredSpellCell(x, y) {
    const next = Number.isInteger(x) && Number.isInteger(y) ? { x, y } : null;
    if ((!next && !hoveredSpellCell) || (next && hoveredSpellCell && next.x === hoveredSpellCell.x && next.y === hoveredSpellCell.y)) return;
    hoveredSpellCell = next;
    const active = getFocusedHero();
    const spell = selectedSpellIndex !== null && active && active.team === "HERO" ? getSpellList(active)[selectedSpellIndex] : null;
    if (spell) renderBoard();
  }

  function updateActionButtons() {
    const active = getFocusedHero();
    if (deploymentPhase) {
      pivotEndBtn.disabled = false;
      pivotEndBtn.title = "Commencer la vague 1";
      pivotEndBtn.innerHTML = "<span>Lancer</span><span>la vague</span>";
    } else {
      pivotEndBtn.innerHTML = "<span>Passer</span><span>le tour</span>";
    }
    const canEndTurnNow = canEndHeroTurn(active);
    if (!deploymentPhase) {
      pivotEndBtn.disabled = !canEndTurnNow;
      pivotEndBtn.title = canEndTurnNow ? "Passer le tour" : "Disponible pendant le tour d'un héros";
    }
    const canRotate = canRotateUnit(active);
    if (!gameStarted || !active) {
      pivotStatusEl.textContent = "Flèches du clavier pour l'orientation, Espace pour passer le tour.";
    } else if (deploymentPhase) {
      pivotStatusEl.textContent = "Déploiement : sélectionnez un héros, placez-le dans la zone de départ, puis lancez la vague.";
    } else if (active.isMob) {
      pivotStatusEl.textContent = "Tour des ennemis. Le raccourci Espace revient au prochain héros.";
    } else if (active.wavePrepOnly) {
      pivotStatusEl.textContent = "Repositionnement : PM normaux, aucun PA. Orientez-vous puis passez.";
    } else {
      pivotStatusEl.textContent = canRotate
        ? `Orientation actuelle : ${facingLabel(active.facing)}. Utilisez les flèches, puis Espace pour finir.`
        : "Orientation indisponible pendant les animations.";
    }
  }

  function applyStartTurnStates(unit) {
    if (!unit) return;
    unit.knockedDownThisTurn = false;
    unit.stunnedThisTurn = false;
    getTauntSource(unit);
    tickNalfeinMarks(unit);
    if (unit.pendingCollisionStun) {
      const beforeActions = unit.actionsLeft || 0;
      unit.actionsLeft = Math.max(0, beforeActions - 1);
      unit.pendingCollisionStun = false;
      unit.stunnedThisTurn = beforeActions > unit.actionsLeft;
      if (unit.stunnedThisTurn) {
        addLog(`💫 ${ROLE_DATA[unit.role].name} est sonné et perd 1 PA pour ce tour.`);
        showPaPop(unit, -1);
      }
    }
    if (unit.pendingMovePenalty > 0) {
      const beforeMove = unit.moveLeft || 0;
      unit.moveLeft = Math.max(0, beforeMove - unit.pendingMovePenalty);
      const applied = beforeMove - unit.moveLeft;
      if (applied > 0) {
        addLog(`🪶 ${ROLE_DATA[unit.role].name} subit -${applied} PM à cause de la chute.`);
        showPmPop(unit, applied);
      }
      unit.pendingMovePenalty = 0;
    }
    if (unit.pendingKnockdown) {
      unit.pendingKnockdown = false;
      unit.knockedDownThisTurn = true;
      if (typeof getAutoAttackCap === "function") {
        unit.autoAttacksUsed = getAutoAttackCap(unit);
      }
      addLog(`🫨 ${ROLE_DATA[unit.role].name} est au sol: AA indisponible ce tour.`);
    }
    const zone = iceZones.find((entry) => entry.x === unit.x && entry.y === unit.y);
    if (zone) {
      const beforeMove = unit.moveLeft;
      unit.moveLeft = Math.max(0, unit.moveLeft - 1);
      const loss = beforeMove - unit.moveLeft;
      if (loss > 0) showPmPop(unit, loss);
      addLog(`${ROLE_DATA[unit.role].name} : glace -1 PM.`);
    }
    tickPoisons(unit);
    tickBleed(unit);
    if (unit.invisible) {
      unit.invisibleTurnsLeft -= 1;
      if (unit.invisibleTurnsLeft <= 0) breakInvis(unit);
    }
    if (unit.shadowCooldown > 0) unit.shadowCooldown -= 1;
    if (unit.eagleAuraTurns > 0) unit.eagleAuraTurns -= 1;
  }

  function facingToDir(facing) {
    switch (facing) {
      case "↑": return { dx: 0, dy: -1 };
      case "↓": return { dx: 0, dy: 1 };
      case "←": return { dx: -1, dy: 0 };
      case "→": return { dx: 1, dy: 0 };
      default: return { dx: 0, dy: -1 };
    }
  }

  function getDirMod(attacker, target) {
    const dir = facingToDir(target.facing);
    const ax = attacker.x - target.x;
    const ay = attacker.y - target.y;
    const len = Math.sqrt((ax * ax) + (ay * ay));
    if (len === 0) return 1;
    const dot = dir.dx * (ax / len) + dir.dy * (ay / len);
    const threshold = Math.cos(Math.PI / 4);
    if (dot >= threshold) return 0.75;
    if (dot <= -threshold) return 1.25;
    return 1.0;
  }

  function getDirLabel(attacker, target) {
    const mod = getDirMod(attacker, target);
    if (mod < 1) return "Face";
    if (mod > 1) return "Dos";
    return "Flanc";
  }

  function applyDirDmg(base, attacker, target) {
    const mod = getDirMod(attacker, target);
    const final = Math.round(base * mod);
    if (base > 0 && attacker && target) {
      addLog(`📐 ${ROLE_DATA[attacker.role]?.name || "Source"} → ${ROLE_DATA[target.role]?.name || "Cible"} : ${getDirLabel(attacker, target)} ${Math.round(mod * 100)}% (${base}→${final})`);
    }
    return final;
  }

  function previewDirDmg(base, attacker, target) {
    if (!base || !attacker || !target) return 0;
    return Math.round(base * getDirMod(attacker, target));
  }

  function showUnitPop(unit, text, cls = "damage-pop", duration = 3000) {
    const cell = getCell(unit.x, unit.y);
    if (!cell || !boardBg) return;
    const anchor = cell.querySelector(".unit") || cell.querySelector(".corpse") || cell;
    const cellRect = anchor.getBoundingClientRect();
    const boardRect = boardBg.getBoundingClientRect();
    const popOffsets = {
      "damage-pop": { x: 0, y: -12 },
      "heal-pop": { x: 0, y: -34 },
      "pm-pop": { x: -28, y: -18 },
      "pa-pop": { x: 28, y: -18 },
      "dodge-pop": { x: 0, y: -42 },
      "collision-pop": { x: 0, y: -66 },
      "push-pop": { x: 0, y: -50 },
    };
    const offset = popOffsets[cls] || popOffsets["damage-pop"];
    const left = cellRect.left - boardRect.left + (cellRect.width / 2) + offset.x;
    const top = cellRect.top - boardRect.top + offset.y;
    const el = document.createElement("div");
    el.className = cls;
    el.textContent = text;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    boardBg.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }

  function showDmgPop(unit, amount, isHeal = false) {
    showUnitPop(unit, isHeal ? `+${amount}` : `-${amount}`, isHeal ? "heal-pop" : "damage-pop", isHeal ? 3000 : 2800);
  }

  function showCollisionPop(unit, amount) {
    if (!unit || amount <= 0) return;
    showUnitPop(unit, `-${amount}`, "collision-pop", 2800);
  }

  function showPmPop(unit, amount) {
    if (!unit || amount <= 0) return;
    showUnitPop(unit, `-${amount} PM`, "pm-pop", 2600);
  }

  function showPaPop(unit, amount) {
    if (!unit || !amount) return;
    showUnitPop(unit, `${amount > 0 ? "+" : ""}${amount} PA`, "pa-pop", 2600);
  }

  function showForceMovePop(unit, kind, amount) {
    if (!unit || amount <= 0) return;
    const label = kind === "pull" ? "Attire" : "Pousse";
    showUnitPop(unit, `${label} ${amount}`, "push-pop", 2400);
  }

  function shouldDeferCombatCleanup() {
    return actionResolutionDepth > 0 || pendingForcedMoveCount > 0;
  }

  function finalizePendingCombatCleanup() {
    if (!pendingCombatCleanup || shouldDeferCombatCleanup()) return false;
    pendingCombatCleanup = false;
    removeDeadUnits();
    checkEndConditions();
    return true;
  }

  function beginActionResolution() {
    actionResolutionDepth += 1;
  }

  function endActionResolution() {
    actionResolutionDepth = Math.max(0, actionResolutionDepth - 1);
    finalizePendingCombatCleanup();
  }

  function triggerHitVfx(attacker, target) {
    if (!attacker || !target || attacker.team !== "HERO" || attacker.isMob || target.hp <= 0) return;
    const now = Date.now();
    activeHitVfx.push({
      id: `${attacker.id}_${target.id}_${now}_${Math.random().toString(36).slice(2, 7)}`,
      role: attacker.role,
      x: target.x,
      y: target.y,
      startedAt: now,
      frameCount: 15,
      frameDurationMs: 50,
      expiresAt: now + (15 * 50),
    });
    requestAnimationFrame(() => renderBoard());
  }

  function triggerTileVfx(vfx) {
    if (!vfx) return 0;
    const now = Date.now();
    const frameCount = Number(vfx.frameCount) || 1;
    const frameDurationMs = Number(vfx.frameDurationMs) || 100;
    const holdDurationMs = Number(vfx.holdDurationMs) || 0;
    const flashDurationMs = Number(vfx.flashDurationMs) || 0;
    const totalDurationMs = frameCount * frameDurationMs + holdDurationMs + flashDurationMs;
    activeTileVfx.push({
      id: vfx.id || `tile_vfx_${now}_${Math.random().toString(36).slice(2, 7)}`,
      type: vfx.type || "generic",
      x: vfx.x,
      y: vfx.y,
      startedAt: now,
      frameCount,
      frameDurationMs,
      holdDurationMs,
      flashDurationMs,
      expiresAt: now + totalDurationMs,
    });
    requestAnimationFrame(() => renderBoard());
    return totalDurationMs;
  }

  function triggerIceGlyphCastVfx(x, y) {
    return triggerTileVfx({
      type: "ice_glyph_cast",
      x,
      y,
      frameCount: 15,
      frameDurationMs: 50,
      holdDurationMs: 500,
      flashDurationMs: 180,
    });
  }

  function canTriggerShadowMeleeEvade(target, attacker, options = {}) {
    if (!target || !attacker || target.role !== "shadow_orc" || target.hp <= 0) return false;
    if (options.allowShadowMeleeEvade === false) return false;
    if (options.breakStealth === false) return false;
    const dx = Math.abs((attacker.x ?? 99) - target.x);
    const dy = Math.abs((attacker.y ?? 99) - target.y);
    return Math.max(dx, dy) === 1;
  }

  function applyDamage(target, amount, label = "", options = {}) {
    let dealt = amount;
    const breakStealth = options.breakStealth !== false;
    const attacker = options.attacker || null;
    const meleeEvadeChance = ROLE_DATA[target?.role]?.meleeEvadeChance || 0;
    if (
      dealt > 0
      && meleeEvadeChance > 0
      && canTriggerShadowMeleeEvade(target, attacker, options)
      && Math.random() < meleeEvadeChance
    ) {
      addLog(`🌫 ${ROLE_DATA[target.role].name} esquive l'attaque au contact de ${ROLE_DATA[attacker.role].name}.`, "mob-log");
      showUnitPop(target, "Esquive", "dodge-pop", 1800);
      renderBoard();
      renderHeroList();
      renderMobList();
      return 0;
    }
    if (
      target?.parryStacks > 0
      && dealt > 0
      && attacker
      && attacker.id !== target.id
      && options.canTriggerParry !== false
    ) {
      const isFirstParry = target.parryStacks >= 2;
      target.parryStacks = Math.max(0, target.parryStacks - 1);
      if (isFirstParry) {
        addLog(`🗡 ${ROLE_DATA[target.role].name} pare totalement le coup de ${ROLE_DATA[attacker.role].name}.`);
        showUnitPop(target, "Parry", "heal-pop", 1800);
        renderBoard();
        renderHeroList();
        renderMobList();
        return 0;
      }
      dealt = Math.ceil(dealt * 0.5);
      addLog(`🗡 ${ROLE_DATA[target.role].name} amortit le coup et prépare une riposte.`);
      showUnitPop(target, "Riposte", "heal-pop", 1800);
      if (
        DUELIST_FAMILY_ROLES.has(target.role)
        && target.hp > 0
        && attacker.hp > 0
        && isOmniMeleeAutoTarget(target, attacker.x, attacker.y)
      ) {
        setTimeout(() => {
          if (!units.some((unit) => unit.id === target.id) || !units.some((unit) => unit.id === attacker.id)) return;
          triggerUnitActionAnimation(target, "attack");
          performDuelistAutoAttack(target, attacker, { label: "Riposte: " });
          renderBoard();
          renderHeroList();
          renderMobList();
        }, 140);
      }
    }
    if (target.invisible && options.isSpell && breakStealth) {
      dealt = Math.ceil(dealt * (target.spellMitigationWhileInvisible || 0.5));
    }
    const damageTakenMultiplier = Number(ROLE_DATA[target?.role]?.damageTakenMultiplier);
    if (dealt > 0 && Number.isFinite(damageTakenMultiplier) && damageTakenMultiplier > 0 && damageTakenMultiplier !== 1) {
      dealt = Math.max(1, Math.round(dealt * damageTakenMultiplier));
    }
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dealt);
      target.shield -= absorbed;
      dealt -= absorbed;
      addLog(`${ROLE_DATA[target.role].name} absorbe ${absorbed} (bouclier).`);
    }
    if (target.shield <= 0 && target.shieldopathBuff > 0) target.shieldopathBuff = 0;
    if (dealt > 0) {
      if (typeof options.onImpactAudio === "function") options.onImpactAudio();
      target.hp = Math.max(0, target.hp - dealt);
      target.lastAnimatedAction = target.hp > 0 ? "hurt" : "die";
      const animationMs = target.hp > 0
        ? getUnitAnimationDurationMs(target, "hurt", 420)
        : getUnitAnimationDurationMs(target, "die", UNIT_DIE_ANIM_FALLBACK_MS);
      setTimeout(() => {
        if (!target) return;
        if (target.hp > 0 && target.lastAnimatedAction === "hurt") target.lastAnimatedAction = null;
        renderBoard();
      }, animationMs);
      if (target.team === "HERO") {
        const targetStats = ensureHeroRunStat(target);
        if (targetStats) targetStats.damageTaken += dealt;
      }
      if (attacker) {
        target.lastDamagedBy = attacker.id;
        if (attacker.team === "HERO") {
          const attackerStats = ensureHeroRunStat(attacker);
          if (attackerStats) attackerStats.damageDealt += dealt;
        }
      }
      if (attacker && ROLE_HIT_SOUND[attacker.role]) playAudio(ROLE_HIT_SOUND[attacker.role], 0.28);
      if (options.showHitVfx !== false) triggerHitVfx(attacker, target);
      addLog(`${label}${dealt} dégâts → ${ROLE_DATA[target.role].name}.`, target.isMob ? "mob-log" : "");
      if (label.startsWith("Collision:")) showCollisionPop(target, dealt);
      else showDmgPop(target, dealt);
    }
    if (target.invisible && breakStealth) breakInvis(target);
    pendingCombatCleanup = true;
    finalizePendingCombatCleanup();
    return dealt;
  }

  function applyHeal(target, amount, label = "", options = {}) {
    if (!target || amount <= 0 || target.hp <= 0) return 0;
    const healed = Math.max(0, Math.min(target.maxHp - target.hp, amount));
    if (healed <= 0) return 0;
    target.hp = Math.min(target.maxHp, target.hp + healed);
    addLog(`${label}${healed} soin${healed > 1 ? "s" : ""} → ${ROLE_DATA[target.role].name}.`, target.isMob ? "mob-log" : "");
    if (options.showPop !== false) showDmgPop(target, healed, true);
    return healed;
  }

  function getPushDir(attacker, target) {
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    if (Math.abs(dx) >= Math.abs(dy)) return { dx: Math.sign(dx), dy: 0 };
    return { dx: 0, dy: Math.sign(dy) };
  }

  function getPushCollisionDamage(source, collateral = false) {
    const pokerBonus = getPokerDmgBonus(source || {});
    if (pokerBonus <= 0) return 0;
    return collateral ? Math.floor(pokerBonus / 2) : pokerBonus;
  }

  function getTileHeightForRules(x, y) {
    if (window.__pentaBoardBridge?.getTileHeight) return window.__pentaBoardBridge.getTileHeight(x, y) ?? 0;
    if (typeof getTileHeight === "function") return getTileHeight(x, y);
    return 0;
  }

  function queueKnockdown(target, reason = "") {
    if (!target) return false;
    if (target.pendingKnockdown) return false;
    target.pendingKnockdown = true;
    if (reason) addLog(`${reason}${ROLE_DATA[target.role].name} tombera au sol à son prochain tour.`);
    return true;
  }

  function queueCollisionStun(target, reason = "") {
    if (!target || target.pendingCollisionStun) return false;
    target.pendingCollisionStun = true;
    if (reason) addLog(`${reason}${ROLE_DATA[target.role].name} perdra 1 PA à son prochain tour.`);
    return true;
  }

  function queueMovePenalty(target, amount, reason = "") {
    if (!target || amount <= 0) return 0;
    target.pendingMovePenalty = (target.pendingMovePenalty || 0) + amount;
    if (reason) addLog(`${reason}${ROLE_DATA[target.role].name} perdra ${amount} PM à son prochain tour.`);
    return amount;
  }

  function applyCollisionImpact(movingUnit, blockingUnit = null, source = null) {
    let collisionDamage = 0;
    const mainDamage = getPushCollisionDamage(source, false);
    const collateralDamage = getPushCollisionDamage(source, true);
    if (movingUnit && mainDamage > 0) collisionDamage = applyDamage(movingUnit, mainDamage, "Collision: ", { attacker: source, isSpell: false, breakStealth: false });
    if (blockingUnit && blockingUnit.hp > 0 && collateralDamage > 0) applyDamage(blockingUnit, collateralDamage, "Collision: ", { attacker: source, isSpell: false, breakStealth: false });
    if (movingUnit) queueCollisionStun(movingUnit, "💫 Collision H2: ");
    return collisionDamage;
  }

  function queueTurnActionShift(target, delta, label = "") {
    if (!target || !delta) return 0;
    const current = target.pendingTurnActionBonus || 0;
    const minBonus = -(target.turnActionBase || 0);
    const maxBonus = 3;
    const next = Math.max(minBonus, Math.min(maxBonus, current + delta));
    const applied = next - current;
    if (!applied) return 0;
    target.pendingTurnActionBonus = next;
    addLog(`${label}${ROLE_DATA[target.role].name} ${applied > 0 ? `gagnera +${applied} PA` : `perdra ${-applied} PA`} à son prochain tour.`);
    showPaPop(target, applied);
    return applied;
  }

  function queueForcedMoveResolution(callback, delayMs = FORCED_MOVE_EFFECT_DELAY_MS) {
    pendingForcedMoveCount += 1;
    setTimeout(() => {
      try {
        if (typeof callback === "function") callback();
      } finally {
        pendingForcedMoveCount = Math.max(0, pendingForcedMoveCount - 1);
        finalizePendingCombatCleanup();
        renderBoard();
        renderHeroList();
        renderMobList();
        renderSpellPanel();
        updateTopbar();
      }
    }, delayMs);
  }

  function pushUnitDetailed(target, dx, dy, steps, noDmg = false, source = null) {
    if (target.shield > 0) return { moved: 0, collisionDamage: 0 };
    let moved = 0;
    let collisionDamage = 0;
    let blockingUnit = null;
    let collidedWithWall = false;
    const startHeight = getTileHeightForRules(target.x, target.y);
    let lowestHeightReached = startHeight;
    for (let i = 0; i < steps; i += 1) {
      const fromX = target.x;
      const fromY = target.y;
      const fromHeight = getTileHeightForRules(fromX, fromY);
      const nx = target.x + dx;
      const ny = target.y + dy;
      const destinationHeight = inBounds(nx, ny) ? getTileHeightForRules(nx, ny) : fromHeight;
      const heightDelta = destinationHeight - fromHeight;
      const blocker = inBounds(nx, ny) ? getUnitAt(nx, ny) : null;
      const blockedByHeight = inBounds(nx, ny) && heightDelta >= 3;
      if (!inBounds(nx, ny) || isWall(nx, ny) || blocker || blockedByHeight) {
        blockingUnit = blocker || null;
        collidedWithWall = !inBounds(nx, ny) || isWall(nx, ny) || blockedByHeight;
        if (!noDmg) collisionDamage = applyCollisionImpact(target, blocker, source);
        break;
      }
      target.x = nx;
      target.y = ny;
      moved += 1;
      lowestHeightReached = Math.min(lowestHeightReached, destinationHeight);
      if (Math.abs(heightDelta) >= 1) {
        queueKnockdown(target, "🫨 Dénivelé H1: ");
      }
      if (applyCellEffects(target, { forced: true, fromX, fromY })) break;
    }
    const totalDrop = Math.max(0, startHeight - lowestHeightReached);
    if (totalDrop >= 3) {
      queueMovePenalty(target, Math.max(0, totalDrop - 2), "🪶 Chute H3: ");
    }
    if (moved > 0) showForceMovePop(target, "push", moved);
    return { moved, collisionDamage, blockingUnit, collidedWithWall };
  }

  function pushUnit(target, dx, dy, steps, noDmg = false, source = null) {
    return pushUnitDetailed(target, dx, dy, steps, noDmg, source).moved;
  }

  function pushUnitBlessed(target, dx, dy, steps, source = null, label = "") {
    if (!target) return { moved: 0, healed: 0, collateralAmount: 0 };
    let moved = 0;
    let healed = 0;
    let collateralAmount = 0;
    const startHeight = getTileHeightForRules(target.x, target.y);
    let lowestHeightReached = startHeight;
    for (let i = 0; i < steps; i += 1) {
      const fromX = target.x;
      const fromY = target.y;
      const fromHeight = getTileHeightForRules(fromX, fromY);
      const nx = target.x + dx;
      const ny = target.y + dy;
      const destinationHeight = inBounds(nx, ny) ? getTileHeightForRules(nx, ny) : fromHeight;
      const heightDelta = destinationHeight - fromHeight;
      const blocker = inBounds(nx, ny) ? getUnitAt(nx, ny) : null;
      const blockedByHeight = inBounds(nx, ny) && heightDelta >= 3;
      if (!inBounds(nx, ny) || isWall(nx, ny) || blocker || blockedByHeight) {
        const mainAmount = getPushCollisionDamage(source, false);
        collateralAmount = getPushCollisionDamage(source, true);
        queueCollisionStun(target, "💫 Collision H2: ");
        if (mainAmount > 0) healed = applyHeal(target, mainAmount, label);
        if (blocker && blocker.hp > 0 && collateralAmount > 0) {
          if (blocker.team === target.team) applyHeal(blocker, collateralAmount, label);
          else applyDamage(blocker, collateralAmount, label, { attacker: source, isSpell: true, breakStealth: false });
        }
        break;
      }
      target.x = nx;
      target.y = ny;
      moved += 1;
      lowestHeightReached = Math.min(lowestHeightReached, destinationHeight);
      if (Math.abs(heightDelta) >= 1) {
        queueKnockdown(target, "🫨 Dénivelé H1: ");
      }
      if (applyCellEffects(target, { forced: true, fromX, fromY })) break;
    }
    const totalDrop = Math.max(0, startHeight - lowestHeightReached);
    if (totalDrop >= 3) {
      queueMovePenalty(target, Math.max(0, totalDrop - 2), "🪶 Chute H3: ");
    }
    if (moved > 0) showForceMovePop(target, "push", moved);
    return { moved, healed, collateralAmount };
  }

  function pullToward(attacker, target) {
    if (target.shield > 0) return;
    const dx = attacker.x === target.x ? 0 : attacker.x > target.x ? 1 : -1;
    const dy = attacker.y === target.y ? 0 : attacker.y > target.y ? 1 : -1;
    const nx = target.x + dx;
    const ny = target.y + dy;
    if (inBounds(nx, ny) && !isOccupied(nx, ny) && manhattan(nx, ny, attacker.x, attacker.y) < manhattan(target.x, target.y, attacker.x, attacker.y)) {
      const fromX = target.x;
      const fromY = target.y;
      target.x = nx;
      target.y = ny;
      applyCellEffects(target, { forced: true, fromX, fromY });
      showForceMovePop(target, "pull", 1);
    } else if (inBounds(nx, ny) && manhattan(nx, ny, attacker.x, attacker.y) < manhattan(target.x, target.y, attacker.x, attacker.y)) {
      applyCollisionImpact(target, getUnitAt(nx, ny), attacker);
    }
  }

  function getAdjEmpty(unit) {
    return neighbors(unit.x, unit.y).find((point) => !isOccupied(point.x, point.y)) || null;
  }

  function pullTowardPoint(target, tx, ty, steps = 1, source = null) {
    let moved = 0;
    for (let i = 0; i < steps; i += 1) {
      const fromX = target.x;
      const fromY = target.y;
      const dx = tx === target.x ? 0 : tx > target.x ? 1 : -1;
      const dy = ty === target.y ? 0 : ty > target.y ? 1 : -1;
      const nx = target.x + dx;
      const ny = target.y + dy;
      const getsCloser = manhattan(nx, ny, tx, ty) < manhattan(target.x, target.y, tx, ty);
      const blocker = inBounds(nx, ny) ? getUnitAt(nx, ny) : null;
      if (!inBounds(nx, ny) || isOccupied(nx, ny)) {
        if (getsCloser) applyCollisionImpact(target, blocker, source);
        break;
      }
      target.x = nx;
      target.y = ny;
      moved += 1;
      if (applyCellEffects(target, { forced: true, fromX, fromY })) break;
      if (nx === tx && ny === ty) break;
    }
    if (moved > 0) showForceMovePop(target, "pull", moved);
    return moved;
  }

  function pushAwayFromPoint(target, tx, ty, steps = 1, source = null) {
    const dx = target.x === tx ? 0 : target.x > tx ? 1 : -1;
    const dy = target.y === ty ? 0 : target.y > ty ? 1 : -1;
    if (Math.abs(target.x - tx) >= Math.abs(target.y - ty)) return pushUnit(target, dx || 1, 0, steps, false, source);
    return pushUnit(target, 0, dy || 1, steps, false, source);
  }

  function applyPoison(target, damage) {
    if (!target.poisons) target.poisons = [];
    if (target.poisons.length >= 5) return;
    target.poisons.push(Math.max(1, damage));
    addLog(`☠️ ${ROLE_DATA[target.role].name} : Poison ${damage}/tour (${target.poisons.length}/5 stacks).`);
  }

  function applyBleed(target, damage) {
    target.bleedDamage = Math.max(target.bleedDamage || 0, Math.max(1, damage));
    addLog(`🩸 ${ROLE_DATA[target.role].name} : Saignement ${target.bleedDamage}/tour jusqu'à soin.`);
  }

  function applyTaunt(target, source, stacks) {
    if (!target || !source || stacks <= 0) return;
    if (target.tauntSourceId !== source.id) target.tauntStacks = 0;
    target.tauntSourceId = source.id;
    target.tauntStacks += stacks;
    addLog(`🪝 ${ROLE_DATA[target.role].name} est provoqué par ${ROLE_DATA[source.role].name} (${target.tauntStacks} stack(s) d'action).`);
  }

  function clearTaunt(unit) {
    unit.tauntSourceId = null;
    unit.tauntStacks = 0;
  }

  function getTauntSource(unit) {
    if (!unit?.tauntSourceId) return null;
    const source = units.find((entry) => entry.id === unit.tauntSourceId && entry.hp > 0);
    if (!source) {
      clearTaunt(unit);
      return null;
    }
    return source;
  }

  function consumeTauntStack(unit, target) {
    if (!unit || unit.tauntStacks <= 0) return;
    const source = getTauntSource(unit);
    if (!source || !target || target.id !== source.id) return;
    unit.tauntStacks = Math.max(0, unit.tauntStacks - 1);
    addLog(`🪝 ${ROLE_DATA[unit.role].name} consomme une stack de Taunt sur ${ROLE_DATA[source.role].name} (${unit.tauntStacks} restante(s)).`);
    if (unit.tauntStacks === 0) clearTaunt(unit);
  }

  function tickPoisons(unit) {
    if (!unit.poisons || !unit.poisons.length) return;
    const total = unit.poisons.reduce((sum, value) => sum + value, 0);
    if (total > 0) applyDamage(unit, total, "☠️ Poison: ", { isSpell: true, breakStealth: false });
  }

  function tickBleed(unit) {
    if (!unit.bleedDamage) return;
    applyDamage(unit, unit.bleedDamage, "🩸 Saignement: ", { isSpell: true, breakStealth: false });
  }

  function breakInvis(unit) {
    if (!unit.invisible) return;
    unit.invisible = false;
    unit.invisibleTurnsLeft = 0;
    addLog(`${ROLE_DATA[unit.role].name} sort de l'ombre !`);
  }

  function triggerAssassinKillStealth(killer) {
    if (!killer || killer.team !== "HERO" || killer.role !== "assassin" || killer.hp <= 0) return;
    killer.invisible = true;
    killer.invisibleTurnsLeft = 2;
    killer.move += 2;
    killer.moveLeft += 2;
    killer.shadowCooldown = Math.max(killer.shadowCooldown || 0, 2);
    addLog("🌒 " + `${ROLE_DATA[killer.role].name} achève sa cible et récupère instantanément Furtivité (+2 PM, invisibilité 2 tours).`, "important");
  }

  function addIceZone(x, y, options = {}) {
    const existing = iceZones.find((zone) => zone.x === x && zone.y === y);
    if (existing) {
      existing.expiresAtRound = roundNumber + 1;
      if (options.centerX !== undefined) existing.centerX = options.centerX;
      if (options.centerY !== undefined) existing.centerY = options.centerY;
      if (options.damage !== undefined) existing.damage = options.damage;
      if (options.casterId !== undefined) existing.casterId = options.casterId;
      if (options.casterTeam !== undefined) existing.casterTeam = options.casterTeam;
      if (options.kind !== undefined) existing.kind = options.kind;
      if (options.groupId !== undefined) existing.groupId = options.groupId;
      if (options.chargesRemaining !== undefined) existing.chargesRemaining = options.chargesRemaining;
      if (options.visual !== undefined) existing.visual = options.visual;
    } else {
      iceZones.push({
        x,
        y,
        expiresAtRound: roundNumber + 1,
        centerX: options.centerX,
        centerY: options.centerY,
        damage: options.damage || 0,
        casterId: options.casterId || null,
        casterTeam: options.casterTeam || null,
        kind: options.kind || "ice",
        groupId: options.groupId || null,
        chargesRemaining: options.chargesRemaining ?? null,
        visual: options.visual || "ice",
      });
    }
  }

  function setIceZoneGroupCharges(groupId, nextCharges) {
    iceZones.forEach((zone) => {
      if (zone.groupId === groupId) zone.chargesRemaining = nextCharges;
    });
  }

  function removeIceZoneGroup(groupId) {
    if (!groupId) return;
    iceZones = iceZones.filter((zone) => zone.groupId !== groupId);
  }

  function triggerIceTrap(unit) {
    if (!unit || unit.hp <= 0) return false;
    const zone = iceZones.find((entry) => entry.x === unit.x && entry.y === unit.y && entry.kind === "glyph");
    if (!zone) return false;
    const fromZone = Number.isInteger(unit.lastCellX) && Number.isInteger(unit.lastCellY)
      ? iceZones.find((entry) => entry.x === unit.lastCellX && entry.y === unit.lastCellY && entry.kind === "glyph" && entry.groupId === zone.groupId)
      : null;
    if (fromZone) return false;
    const remaining = zone.chargesRemaining ?? 2;
    if (remaining <= 0) {
      removeIceZoneGroup(zone.groupId);
      return false;
    }
    addLog(`🔥 ${ROLE_DATA[unit.role].name} déclenche le Feu de brousse.`);
    const caster = zone.casterId ? units.find((entry) => entry.id === zone.casterId && entry.hp > 0) : null;
    if (zone.centerX !== undefined && zone.centerY !== undefined && (unit.x !== zone.centerX || unit.y !== zone.centerY)) {
      pullTowardPoint(unit, zone.centerX, zone.centerY, 1, caster);
    }
    const source = caster || { x: zone.centerX ?? unit.x, y: zone.centerY ?? unit.y };
    const damage = zone.damage || 0;
    if (damage > 0 && zone.casterTeam && unit.team !== zone.casterTeam) {
      applyDamage(unit, applyDirDmg(damage, source, unit), "Feu de brousse: ", { attacker: caster, isSpell: true });
    }
    const nextCharges = remaining - 1;
    if (nextCharges <= 0) {
      removeIceZoneGroup(zone.groupId);
      addLog("🔥 Le Feu de brousse se dissipe.");
    } else {
      setIceZoneGroupCharges(zone.groupId, nextCharges);
      addLog(`🔥 Charges restantes du Feu de brousse : ${nextCharges}.`);
    }
    return false;
  }

  function getCrossCells(x, y) {
    return [{ x, y }, ...neighbors(x, y)];
  }

  function getXCells(x, y) {
    return [{ x, y }, ...getDiagNeighbors(x, y)];
  }

  function getUnitsWithin(centerX, centerY, dist, filter = () => true) {
    return units.filter((unit) => manhattan(centerX, centerY, unit.x, unit.y) <= dist && filter(unit));
  }

  function getFreeAdjacentTo(tx, ty, preferX = null, preferY = null) {
    const options = neighbors(tx, ty).filter((point) => !isOccupied(point.x, point.y));
    if (preferX !== null && preferY !== null) {
      options.sort((a, b) => manhattan(a.x, a.y, preferX, preferY) - manhattan(b.x, b.y, preferX, preferY));
    }
    return options[0] || null;
  }

  function getLastFreeCellBeforeTarget(fromUnit, target) {
    if (!fromUnit || !target) return null;
    const line = getLineCells(fromUnit.x, fromUnit.y, target.x, target.y);
    if (!line.length) return null;
    const between = line.slice(0, -1);
    if (!between.length) return { x: fromUnit.x, y: fromUnit.y };
    const landing = between[between.length - 1];
    if (!landing || isWall(landing.x, landing.y) || isOccupied(landing.x, landing.y)) return null;
    return landing;
  }

  function getAdjacentEnemies(unit) {
    return neighbors(unit.x, unit.y).map((point) => getUnitAt(point.x, point.y)).filter(Boolean).filter((other) => isEnemy(unit, other));
  }

  function getAdjacentAndDiagonalEnemies(unit) {
    return [...neighbors(unit.x, unit.y), ...getDiagNeighbors(unit.x, unit.y)]
      .map((point) => getUnitAt(point.x, point.y))
      .filter(Boolean)
      .filter((other) => isEnemy(unit, other));
  }

  function getDashingDancePath(caster, x, y, maxSteps = 3) {
    if (!caster || !inBounds(x, y) || isWall(x, y) || isOccupied(x, y)) return null;
    const dx = x - caster.x;
    const dy = y - caster.y;
    if (!dx || !dy || Math.abs(dx) !== Math.abs(dy)) return null;
    const steps = Math.abs(dx);
    if (steps < 1 || steps > maxSteps) return null;
    const stepX = Math.sign(dx);
    const stepY = Math.sign(dy);
    const path = [];
    for (let i = 1; i <= steps; i += 1) {
      const cell = { x: caster.x + (stepX * i), y: caster.y + (stepY * i) };
      if (!inBounds(cell.x, cell.y) || isWall(cell.x, cell.y)) return null;
      if (i < steps) {
        path.push(cell);
        continue;
      }
      if (isOccupied(cell.x, cell.y)) return null;
      path.push(cell);
    }
    return path;
  }

  function getDashingDanceLandingCells(caster, maxSteps = 3) {
    if (!caster) return [];
    const cells = [];
    [-1, 1].forEach((dx) => {
      [-1, 1].forEach((dy) => {
        for (let step = 1; step <= maxSteps; step += 1) {
          const x = caster.x + (dx * step);
          const y = caster.y + (dy * step);
          const path = getDashingDancePath(caster, x, y, maxSteps);
          if (path) cells.push({ x, y, path });
        }
      });
    });
    return cells;
  }

  function getDashingDanceVictims(caster, x, y) {
    const path = getDashingDancePath(caster, x, y);
    if (!path) return [];
    return path
      .slice(0, -1)
      .map((cell) => getUnitAt(cell.x, cell.y))
      .filter(Boolean)
      .filter((unit) => isEnemy(caster, unit));
  }

  function triggerUnitActionAnimation(unit, state = "attack") {
    if (!unit) return;
    unit.lastAnimatedAction = state;
    const animationMs = getUnitAnimationDurationMs(unit, state, 700);
    setTimeout(() => {
      if (unit && unit.lastAnimatedAction === state) {
        unit.lastAnimatedAction = null;
        renderBoard();
      }
    }, animationMs);
  }

  function performDuelistAutoAttack(caster, target, options = {}) {
    if (!caster || !target || target.hp <= 0 || !isEnemy(caster, target)) return 0;
    const spell = AUTO_ATTACKS[caster.role] || AUTO_ATTACKS.duelist;
    const damage = applyDirDmg(getSpellDmg(caster, spell), caster, target);
    const label = options.label || `${spell.name}: `;
    let hits = 0;
    const strike = () => {
      if (!caster || !target || target.hp <= 0 || !units.some((unit) => unit.id === target.id)) return;
      applyDamage(target, damage, label, { attacker: caster, showHitVfx: options.showHitVfx !== false });
      hits += 1;
    };
    strike();
    if (getRoleDieValue(caster, caster.role) === 5) {
      addLog(`🗡 ${ROLE_DATA[caster.role].name} déclenche Double estoc.`);
      setTimeout(() => {
        strike();
        renderBoard();
        renderHeroList();
        renderMobList();
      }, 180);
    }
    return hits;
  }

  function grantWarriorShield(caster, stacks = 1, label = "🛡 Passif guerrier") {
    if (!caster || caster.role !== "warrior" || stacks <= 0) return 0;
    const amount = Math.max(0, getRoleDieValue(caster, "warrior") * stacks);
    if (amount <= 0) return 0;
    caster.shield = (caster.shield || 0) + amount;
    addLog(`${label}: ${ROLE_DATA[caster.role].name} gagne ${amount} de bouclier.`);
    return amount;
  }

  function orientTargetSideways(attacker, target) {
    if (Math.abs(attacker.x - target.x) >= Math.abs(attacker.y - target.y)) target.facing = target.y >= attacker.y ? "↓" : "↑";
    else target.facing = target.x >= attacker.x ? "→" : "←";
  }

  global.PentaRuntimeCombatHelpers = {
    addIceZone,
    applyBleed,
    applyCollisionImpact,
    applyDamage,
    applyDirDmg,
    applyHeal,
    applyPoison,
    applyStartTurnStates,
    applyTaunt,
    beginActionResolution,
    breakInvis,
    canCasterStandOnCell,
    clearTaunt,
    consumeTauntStack,
    facingToDir,
    getAdjEmpty,
    getAdjacentAndDiagonalEnemies,
    getAdjacentEnemies,
    getBehindTargetCell,
    getCircleKickCells,
    getCircleKickFacingFromCell,
    getCrossCells,
    getCrossdashVictimFromLanding,
    getDashingDanceLandingCells,
    getDashingDancePath,
    getDashingDanceVictims,
    getDashingStrikeLandingCell,
    getDashingStrikeMoveCell,
    getDirLabel,
    getDirMod,
    getFacingCell,
    getFacingChoiceCells,
    getFacingChoiceForCell,
    getFreeAdjacentTo,
    grantWarriorShield,
    getHoveredCircleKickFacing,
    getLastFreeCellBeforeTarget,
    getPreviewLegendItems,
    getPushCollisionDamage,
    getPushDir,
    getSneakAttackLandingCandidates,
    getSneakAttackLandingCell,
    getTauntSource,
    getUnitsWithin,
    getXCells,
    isOmniMeleeAutoAttack,
    isOmniMeleeAutoTarget,
    isSameCell,
    orientTargetSideways,
    performDuelistAutoAttack,
    grantWarriorShield,
    previewDirDmg,
    pullToward,
    pullTowardPoint,
    pushAwayFromPoint,
    pushUnit,
    pushUnitBlessed,
    pushUnitDetailed,
    queueForcedMoveResolution,
    queueTurnActionShift,
    refreshUiPop: showUnitPop,
    removeIceZoneGroup,
    setFacingChoiceForCell: getFacingChoiceForCell,
    setHoveredSpellCell,
    setHoveredUnit,
    setIceZoneGroupCharges,
    showDmgPop,
    endActionResolution,
    showForceMovePop,
    showPaPop,
    showPmPop,
    showUnitPop,
    tickBleed,
    tickPoisons,
    triggerAssassinKillStealth,
    triggerHitVfx,
    triggerIceGlyphCastVfx,
    triggerTileVfx,
    triggerIceTrap,
    triggerUnitActionAnimation,
    updateActionButtons,
  };

  Object.assign(global, {
    addIceZone,
    applyBleed,
    applyCollisionImpact,
    applyDamage,
    applyDirDmg,
    applyHeal,
    applyPoison,
    applyStartTurnStates,
    applyTaunt,
    beginActionResolution,
    breakInvis,
    canCasterStandOnCell,
    clearTaunt,
    consumeTauntStack,
    facingToDir,
    getAdjEmpty,
    getAdjacentAndDiagonalEnemies,
    getAdjacentEnemies,
    getBehindTargetCell,
    getCircleKickCells,
    getCircleKickFacingFromCell,
    getCrossCells,
    getCrossdashVictimFromLanding,
    getDashingDanceLandingCells,
    getDashingDancePath,
    getDashingDanceVictims,
    getDashingStrikeLandingCell,
    getDashingStrikeMoveCell,
    getDirLabel,
    getDirMod,
    getFacingCell,
    getFacingChoiceCells,
    getFacingChoiceForCell,
    getFreeAdjacentTo,
    getHoveredCircleKickFacing,
    getLastFreeCellBeforeTarget,
    getPreviewLegendItems,
    getPushCollisionDamage,
    getPushDir,
    getSneakAttackLandingCandidates,
    getSneakAttackLandingCell,
    getTauntSource,
    getUnitsWithin,
    getXCells,
    isOmniMeleeAutoAttack,
    isOmniMeleeAutoTarget,
    isSameCell,
    orientTargetSideways,
    performDuelistAutoAttack,
    previewDirDmg,
    pullToward,
    pullTowardPoint,
    pushAwayFromPoint,
    pushUnit,
    pushUnitBlessed,
    pushUnitDetailed,
    queueForcedMoveResolution,
    queueTurnActionShift,
    removeIceZoneGroup,
    setHoveredSpellCell,
    setHoveredUnit,
    setIceZoneGroupCharges,
    showDmgPop,
    endActionResolution,
    showForceMovePop,
    showPaPop,
    showPmPop,
    showUnitPop,
    tickBleed,
    tickPoisons,
    triggerAssassinKillStealth,
    triggerHitVfx,
    triggerIceGlyphCastVfx,
    triggerTileVfx,
    triggerIceTrap,
    triggerUnitActionAnimation,
    updateActionButtons,
  });
})(window);
