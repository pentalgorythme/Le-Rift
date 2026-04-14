(function attachPentaRuntimeRules(global) {
  function isAutoAttack(spell) {
    return !!(spell && spell.actionType === "auto");
  }

  function getRemainingActions(unit) {
    return Math.max(0, getTurnActionCap(unit) - (unit?.turnActionsUsed || 0));
  }

  function buildAbilityListForRole(role, isMob = false) {
    const base = (isMob ? (MOB_SPELLS[role] || []) : (HERO_SPELLS[role] || []))
      .map((spell) => ({ ...spell, actionType: "spell" }));
    const autoAttack = AUTO_ATTACKS[role];
    return autoAttack ? [{ ...autoAttack }, ...base] : base;
  }

  function isEnemy(a, b) {
    return a && b && a.team !== "MOB"
      ? b.team === "MOB"
      : a && b && a.team === "MOB"
      ? b.team === "HERO"
      : false;
  }

  function getSpellList(unit) {
    return buildAbilityListForRole(unit.role, !!unit.isMob);
  }

  function canUseSpell(unit, spell) {
    if ((unit?.turnActionsUsed || 0) >= getTurnActionCap(unit)) return false;
    if (getSpellCooldownRemaining(unit, spell) > 0) return false;
    if (isAutoAttack(spell)) return (unit?.autoAttacksUsed || 0) < getAutoAttackCap(unit);
    if ((unit?.spellCastsUsed || 0) >= (unit?.spellCastCapPerTurn ?? 99)) return false;
    const used = unit.spellUsedCount[spell.key] || 0;
    return used < (spell.usesPerTurn || 1) && unit.actionsLeft > 0;
  }

  function consumeAction(unit, spell) {
    unit.turnActionsUsed = (unit.turnActionsUsed || 0) + 1;
    if (isAutoAttack(spell)) {
      unit.autoAttacksUsed = (unit.autoAttacksUsed || 0) + 1;
    } else {
      unit.spellCastsUsed = (unit.spellCastsUsed || 0) + 1;
      unit.actionsLeft = Math.max(0, unit.actionsLeft - 1);
      unit.spellUsedCount[spell.key] = (unit.spellUsedCount[spell.key] || 0) + 1;
      if (spell.cooldownTurns) {
        if (!unit.spellCooldownUntil) unit.spellCooldownUntil = {};
        unit.spellCooldownUntil[spell.key] = (unit.unitTurnNumber || 0) + spell.cooldownTurns;
      }
    }
    addLog(`${ROLE_DATA[unit.role].name} utilise ${spell.name}.`, unit.isMob ? "mob-log" : "");
  }

  function canRotateUnit(unit) {
    return !!(gameStarted && unit && !unit.isMob && !isAnimating && !mobsActing);
  }

  function canEndHeroTurn(unit) {
    return !!(gameStarted && unit && !unit.isMob && !isAnimating && !mobsActing && turnOrderIds.length);
  }

  function facingLabel(facing) {
    return facing === "↑" ? "haut" : facing === "→" ? "droite" : facing === "↓" ? "bas" : "gauche";
  }

  global.PentaRuntimeRules = {
    buildAbilityListForRole,
    canEndHeroTurn,
    canRotateUnit,
    canUseSpell,
    consumeAction,
    facingLabel,
    getRemainingActions,
    getSpellList,
    isAutoAttack,
    isEnemy,
  };

  global.buildAbilityListForRole = buildAbilityListForRole;
  global.canEndHeroTurn = canEndHeroTurn;
  global.canRotateUnit = canRotateUnit;
  global.canUseSpell = canUseSpell;
  global.consumeAction = consumeAction;
  global.facingLabel = facingLabel;
  global.getRemainingActions = getRemainingActions;
  global.getSpellList = getSpellList;
  global.isAutoAttack = isAutoAttack;
  global.isEnemy = isEnemy;
})(window);
