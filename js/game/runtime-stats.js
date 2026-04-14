(function attachPentaRuntimeStats(global) {
  function counts(vals) {
    const map = new Map();
    for (const value of vals) {
      map.set(value, (map.get(value) || 0) + 1);
    }
    return [...map.values()].sort((a, b) => b - a);
  }

  function isStraight(values) {
    return [...values].sort((a, b) => a - b).join(",") === "1,2,3,4,5";
  }

  function getPokerHand(values) {
    const frequencies = counts(values);
    if (values.length === 5 && frequencies[0] === 5) return "PENTA";
    if (frequencies[0] === 4) return "Carré";
    if (frequencies[0] === 3 && frequencies[1] === 2) return "Full House";
    if (isStraight(values)) return "Suite";
    if (frequencies[0] === 3) return "Brelan";
    if (frequencies[0] === 2 && frequencies[1] === 2) return "Double paire";
    if (frequencies[0] === 2) return "Paire";
    return "Rien";
  }

  function updatePoker(unit) {
    unit.pokerHand = getPokerHand(unit.chromas);
    unit.pokerBonus = POKER_BONUS[unit.pokerHand] || "—";
  }

  function getPokerDmgBonus(unit) {
    return POKER_DMG[unit.pokerHand] || 0;
  }

  function getAutoAttackPokerBonus(unit) {
    return Math.round(getPokerDmgBonus(unit) * 0.5);
  }

  function getHandDamage(unit) {
    return (unit?.chromas || []).reduce((sum, value) => sum + value, 0);
  }

  function getTurnActionCap(unit) {
    return unit?.wavePrepOnly ? 0 : (unit?.turnActionBase || 0) + (unit?.bonusAutoAttacks || 0) + (unit?.turnActionBonus || 0);
  }

  function getAutoAttackCap(unit) {
    return unit?.wavePrepOnly ? 0 : 1 + (unit?.bonusAutoAttacks || 0);
  }

  function getRoleDieValue(unit, role = unit.role) {
    const idx = CHROMA_ROLE_INDEX[role] ?? 0;
    return unit?.chromas?.[idx] ?? 1;
  }

  function hasNalfeinMarks(unit) {
    return !!(unit && (unit.manaMarks || 0) > 0 && (unit.manaMarkTurns || 0) > 0);
  }

  function getNalfeinMarkBonus(caster) {
    if (!caster || caster.role !== "scholar") return 0;
    return units.reduce((sum, unit) => (
      sum + (isEnemy(caster, unit) && hasNalfeinMarks(unit) ? (unit.manaMarks || 0) : 0)
    ), 0);
  }

  function refreshNalfeinMarks(unit, turns = NALFEIN_MARK_DURATION_TURNS) {
    if (!hasNalfeinMarks(unit)) return false;
    unit.manaMarkTurns = Math.max(unit.manaMarkTurns || 0, turns);
    return true;
  }

  function applyNalfeinMarks(caster, target, amount = getRoleDieValue(caster, "scholar"), turns = NALFEIN_MARK_DURATION_TURNS) {
    if (!caster || !target || !isEnemy(caster, target) || amount <= 0) return 0;
    target.manaMarks = Math.max(0, (target.manaMarks || 0) + amount);
    target.manaMarkTurns = Math.max(target.manaMarkTurns || 0, turns);
    addLog(
      `🔷 ${ROLE_DATA[target.role].name} reçoit ${amount} marque(s) de ${ROLE_DATA[caster.role].name} (${target.manaMarks} · ${target.manaMarkTurns} tours).`,
      target.isMob ? "mob-log" : ""
    );
    return amount;
  }

  function tickNalfeinMarks(unit) {
    if (!hasNalfeinMarks(unit)) return;
    unit.manaMarkTurns = Math.max(0, (unit.manaMarkTurns || 0) - 1);
    if (unit.manaMarkTurns <= 0) {
      unit.manaMarks = 0;
      addLog(`🔹 Les marques de ${ROLE_DATA[unit.role].name} se dissipent.`, unit.isMob ? "mob-log" : "");
    }
  }

  function getNalfeinBounceNetwork(caster, origin, maxRelays = 2, relayRange = 2) {
    if (!caster || !origin) return [];
    const visited = new Set([origin.id]);
    const network = [origin];
    let frontier = [origin];

    for (let hop = 0; hop < maxRelays; hop += 1) {
      const next = [];
      frontier.forEach((node) => {
        units.forEach((other) => {
          if (other.hp <= 0 || other.id === caster.id || visited.has(other.id)) return;
          if (manhattan(node.x, node.y, other.x, other.y) > relayRange) return;
          visited.add(other.id);
          next.push(other);
          network.push(other);
        });
      });
      if (!next.length) break;
      frontier = next;
    }

    return network;
  }

  function getNalfeinBounceRecipients(caster, target) {
    return getNalfeinBounceNetwork(caster, target).filter((unit) => unit.team !== caster.team);
  }

  function getManaSparkCells(caster, x, y, maxRange = 8, length = 3) {
    if (!caster) return null;
    const dx = x - caster.x;
    const dy = y - caster.y;
    const straight = (dx === 0) !== (dy === 0);
    if (!straight) return null;
    const steps = Math.abs(dx || dy);
    if (steps < 1 || steps > maxRange) return null;
    const stepX = Math.sign(dx);
    const stepY = Math.sign(dy);
    const cells = [];

    for (let i = 0; i < length; i += 1) {
      const cell = { x: x + (stepX * i), y: y + (stepY * i) };
      if (inBounds(cell.x, cell.y)) cells.push(cell);
    }

    return cells;
  }

  function getAuraRangeBonus(unit) {
    return units.some((other) => (
      other.team === unit.team
      && other.role === "archer"
      && other.eagleAuraTurns > 0
      && manhattan(other.x, other.y, unit.x, unit.y) <= 3
    )) ? 2 : 0;
  }

  function getSpellRange(unit, spell) {
    if (isOmniMeleeAutoAttack(unit, spell)) return 1;
    if (spell?.key === "raillerie") return 4;
    const pokerRangeBonus = unit.pokerHand === "Full House" || unit.pokerHand === "PENTA" ? 1 : 0;
    const mageBlueBonus = unit?.role === "mage" && getRoleDieValue(unit, "mage") === 5 ? 2 : 0;
    return (spell.range || 0) + pokerRangeBonus + getAuraRangeBonus(unit) + mageBlueBonus;
  }

  function getSpellMinRange(unit, spell) {
    return spell.minRange || 0;
  }

  function getSpellCooldownRemaining(unit, spell) {
    if (!unit || !spell?.cooldownTurns) return 0;
    const readyTurn = unit.spellCooldownUntil?.[spell.key] || 0;
    return Math.max(0, readyTurn - (unit.unitTurnNumber || 0));
  }

  function getMobWaveDamageBonus(waveNum = waveNumber) {
    return (waveNum - 2) * 5;
  }

  function getSpellDmg(unit, spell) {
    if (!spell || (spell.damage || 0) <= 0) return 0;
    const waveBonus = unit && unit.isMob ? getMobWaveDamageBonus() : 0;
    const nalfeinMarkBonus = !isAutoAttack(spell) ? getNalfeinMarkBonus(unit) : 0;
    if (isAutoAttack(spell)) {
      return getHandDamage(unit) + getAutoAttackPokerBonus(unit) + waveBonus;
    }
    return 5 + getHandDamage(unit) + getPokerDmgBonus(unit) + waveBonus + nalfeinMarkBonus;
  }

  function getSpellDamageText(spell, owner = null) {
    const hasRolledState = !!(owner && Array.isArray(owner.chromas) && owner.chromas.length);
    if (spell.key === "auto_scholar") {
      if (hasRolledState) {
        const die = getRoleDieValue(owner, "scholar");
        return die === 5
          ? `Marque ${die} · 5 tours + ${getSpellDmg(owner, spell)} dmg`
          : `Marque ${die} · 5 tours`;
      }
      return "Marque = dé bleu · 5 tours; si dé bleu = 5, inflige aussi les dégâts AA";
    }
    if (spell.key === "fire_burst") return "Poison x dé mauve";
    if (spell.key === "curation_touch") {
      if (hasRolledState) return `${getSpellDmg(owner, spell)} dmg/soin`;
      return "5 + somme des 5 dés + bonus poker";
    }
    if ((spell.damage || 0) <= 0) return "0";
    if (hasRolledState) {
      if (owner?.role === "scholar" && !isAutoAttack(spell)) {
        const markBonus = getNalfeinMarkBonus(owner);
        return markBonus > 0 ? `${getSpellDmg(owner, spell)} dmg (+${markBonus} marques)` : `${getSpellDmg(owner, spell)} dmg`;
      }
      return `${getSpellDmg(owner, spell)} dmg`;
    }
    return isAutoAttack(spell)
      ? "Somme des 5 dés + 1/2 bonus poker"
      : "5 + somme des 5 dés + bonus poker";
  }

  global.PentaRuntimeStats = {
    applyNalfeinMarks,
    counts,
    getAuraRangeBonus,
    getAutoAttackCap,
    getHandDamage,
    getManaSparkCells,
    getMobWaveDamageBonus,
    getNalfeinBounceNetwork,
    getNalfeinBounceRecipients,
    getNalfeinMarkBonus,
    getAutoAttackPokerBonus,
    getPokerDmgBonus,
    getPokerHand,
    getRoleDieValue,
    getSpellCooldownRemaining,
    getSpellDamageText,
    getSpellDmg,
    getSpellMinRange,
    getSpellRange,
    getTurnActionCap,
    hasNalfeinMarks,
    isStraight,
    refreshNalfeinMarks,
    tickNalfeinMarks,
    updatePoker,
  };

  Object.assign(global, {
    applyNalfeinMarks,
    counts,
    getAuraRangeBonus,
    getAutoAttackCap,
    getHandDamage,
    getManaSparkCells,
    getMobWaveDamageBonus,
    getNalfeinBounceNetwork,
    getNalfeinBounceRecipients,
    getNalfeinMarkBonus,
    getAutoAttackPokerBonus,
    getPokerDmgBonus,
    getPokerHand,
    getRoleDieValue,
    getSpellCooldownRemaining,
    getSpellDamageText,
    getSpellDmg,
    getSpellMinRange,
    getSpellRange,
    getTurnActionCap,
    hasNalfeinMarks,
    isStraight,
    refreshNalfeinMarks,
    tickNalfeinMarks,
    updatePoker,
  });
})(window);
