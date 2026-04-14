(function attachPentaRuntimePreview(global) {
  function buildSpellPreviewCells(caster, spell) {
    const launch = [];
    const move = [];
    const impact = [];
    const zone = [];
    const add = (arr, cell) => { if (cell && inBounds(cell.x, cell.y)) arr.push({ x: cell.x, y: cell.y }); };
    const addMany = (arr, cells) => cells.forEach((cell) => add(arr, cell));
    const unique = (arr) => [...new Map(arr.map((cell) => [`${cell.x},${cell.y}`, cell])).values()];
    const hoveredKey = hoveredSpellCell ? `${hoveredSpellCell.x},${hoveredSpellCell.y}` : null;
    const isFocusedCell = (x, y) => hoveredKey && hoveredKey === `${x},${y}`;

    if (isOmniMeleeAutoAttack(caster, spell)) {
      const cells = [...neighbors(caster.x, caster.y), ...getDiagNeighbors(caster.x, caster.y)];
      addMany(launch, cells);
      cells
        .map((cell) => getUnitAt(cell.x, cell.y))
        .filter((unit) => unit && isEnemy(caster, unit))
        .forEach((unit) => add(impact, unit));
      const preview = { launch: unique(launch), move: unique(move), impact: unique(impact), zone: unique(zone) };
      preview.aff = [...preview.impact, ...preview.zone];
      preview.dash = [...preview.move];
      return preview;
    }

    if (spell.key === "circle_kick") {
      addMany(launch, getFacingChoiceCells(caster));
      const aimedFacing = getHoveredCircleKickFacing(caster);
      if (aimedFacing) {
        const kickCells = getCircleKickCells(caster, aimedFacing);
        addMany(zone, kickCells);
        kickCells
          .map((cell) => getUnitAt(cell.x, cell.y))
          .filter((unit) => unit && isEnemy(caster, unit))
          .forEach((unit) => add(impact, unit));
      }
      const preview = { launch: unique(launch), move: unique(move), impact: unique(impact), zone: unique(zone) };
      preview.aff = [...preview.impact, ...preview.zone];
      preview.dash = [...preview.move];
      return preview;
    }

    if (spell.key === "mana_spark") {
      [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }].forEach((dir) => {
        for (let step = 1; step <= getSpellRange(caster, spell); step += 1) {
          add(launch, { x: caster.x + (dir.dx * step), y: caster.y + (dir.dy * step) });
        }
      });
      if (hoveredSpellCell) {
        const lineCells = getManaSparkCells(caster, hoveredSpellCell.x, hoveredSpellCell.y, getSpellRange(caster, spell), 3);
        if (lineCells) {
          addMany(zone, lineCells);
          lineCells
            .map((cell) => getUnitAt(cell.x, cell.y))
            .filter((unit) => unit && isEnemy(caster, unit))
            .forEach((unit) => add(impact, unit));
        }
      }
      const preview = { launch: unique(launch), move: unique(move), impact: unique(impact), zone: unique(zone) };
      preview.aff = [...preview.impact, ...preview.zone];
      preview.dash = [...preview.move];
      return preview;
    }

    if (spell.key === "dashing_dance") {
      getDashingDanceLandingCells(caster, spell.range || 3).forEach(({ x, y }) => {
        add(launch, { x, y });
        add(move, { x, y });
        getDashingDanceVictims(caster, x, y).forEach((unit) => add(impact, unit));
      });
      const preview = { launch: unique(launch), move: unique(move), impact: unique(impact), zone: unique(zone) };
      preview.aff = [...preview.impact, ...preview.zone];
      preview.dash = [...preview.move];
      return preview;
    }

    if (spell.key === "ice_bolt") {
      const sr = getSpellRange(caster, spell);
      [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
      ].forEach((dir) => {
        for (let step = 1; step <= sr; step += 1) {
          const x = caster.x + (dir.dx * step);
          const y = caster.y + (dir.dy * step);
          if (!inBounds(x, y) || isWall(x, y)) break;
          if (!hasLOS(caster, x, y, caster.ignoreWallsForSpell || spellIgnoresLos(spell))) break;
          add(launch, { x, y });
        }
      });

      if (hoveredSpellCell) {
        if (
          (caster.x === hoveredSpellCell.x || caster.y === hoveredSpellCell.y)
          && manhattan(caster.x, caster.y, hoveredSpellCell.x, hoveredSpellCell.y) <= sr
        ) {
          const impactCells = getIceBoltImpactCells(caster, hoveredSpellCell.x, hoveredSpellCell.y);
          addMany(zone, impactCells);
          impactCells
            .map((cell) => getUnitAt(cell.x, cell.y))
            .filter((unit) => unit && isEnemy(caster, unit))
            .forEach((unit) => add(impact, unit));
        }
      }

      const preview = { launch: unique(launch), move: unique(move), impact: unique(impact), zone: unique(zone) };
      preview.aff = [...preview.impact, ...preview.zone];
      preview.dash = [...preview.move];
      return preview;
    }

    for (let y = 0; y < boardH; y += 1) for (let x = 0; x < boardW; x += 1) {
      const dist = manhattan(caster.x, caster.y, x, y);
      const sr = getSpellRange(caster, spell);
      if (spell.target === "diagonal-dash") {
        if (!getDiagNeighbors(caster.x, caster.y).some((cell) => cell.x === x && cell.y === y)) continue;
      } else if (spell.key === "dashing_dance") {
        continue;
      } else if (dist > sr || dist < getSpellMinRange(caster, spell)) continue;
      const target = getUnitAt(x, y);
      if (spell.target === "unit") {
        if (!target) continue;
        if ((spell.key === "god_fear" || spell.key === "god_whisper") && target.id === caster.id) continue;
      }
      if (spell.target === "self" && (x !== caster.x || y !== caster.y)) continue;
      if (spell.target === "explored-cell" && !caster.exploredCellsRun?.has(`${x},${y}`)) continue;
      if (spell.target === "self-or-ally" && !(x === caster.x && y === caster.y)) {
        if (!target || target.team !== caster.team) continue;
      }
      if (spell.target === "diagonal-dash") {
        if (isOccupied(x, y)) continue;
      } else if (spell.target !== "self") {
        if (x === caster.x && y === caster.y && spell.target !== "self-or-ally" && !(spell.target === "unit" && spell.key === "curation_touch")) continue;
        if (isWall(x, y)) continue;
      }
      if (spell.key === "wave" && caster.x !== x && caster.y !== y) continue;
      if (spell.key === "sneak_attack" && (!target || !isEnemy(caster, target) || !getSneakAttackLandingCell(caster, target))) continue;
      if (spell.target !== "self" && spell.target !== "explored-cell" && !hasLOS(caster, x, y, caster.ignoreWallsForSpell || spell.target === "self" || spellIgnoresLos(spell))) continue;
      add(launch, { x, y });
      const showEffectHere =
        spell.target === "self" || spell.target === "self-adjacent-allies"
          ? (x === caster.x && y === caster.y)
          : isFocusedCell(x, y);
      if (!showEffectHere) continue;

      switch (spell.key) {
        case "ice":
          addMany(zone, [...Array.from({ length: 3 }, (_, iy) => iy + y - 1).flatMap((yy) => Array.from({ length: 3 }, (_, ix) => ({ x: ix + x - 1, y: yy })))]);
          break;
        case "ice_glyph":
        case "mob_bushfire":
          addMany(zone, getCrossCells(x, y));
          break;
        case "mob_fire_bolt":
          if (target && isEnemy(caster, target)) add(impact, target);
          break;
        case "violet_fire":
          addMany(zone, getXCells(x, y));
          break;
        case "propagation":
          if (target && isEnemy(caster, target)) {
            add(impact, { x, y });
            for (let yy = 0; yy < boardH; yy += 1) for (let xx = 0; xx < boardW; xx += 1) if (manhattan(x, y, xx, yy) <= 3) add(zone, { x: xx, y: yy });
          }
          break;
        case "fire_burst":
          units.filter((unit) => isEnemy(caster, unit) && unit.poisons?.length).forEach((unit) => add(impact, unit));
          break;
        case "shieldopath":
          add(zone, caster);
          addMany(zone, neighbors(caster.x, caster.y));
          break;
        case "shield_bash":
          if (target && target.id !== caster.id && (isEnemy(caster, target) || target.team === caster.team)) {
            if (isEnemy(caster, target)) add(impact, target);
            else add(zone, target);
            const landing = getShieldSwapLandingCell(caster, target);
            if (landing) add(zone, landing);
            else add(zone, target);
          }
          break;
        case "eagle_eye":
          for (let yy = 0; yy < boardH; yy += 1) for (let xx = 0; xx < boardW; xx += 1) if (manhattan(caster.x, caster.y, xx, yy) <= 3) add(zone, { x: xx, y: yy });
          break;
        case "perilous_jump": {
          const landing = target && isEnemy(caster, target) ? getFreeAdjacentTo(target.x, target.y, caster.x, caster.y) : { x, y };
          if (landing) {
            add(move, landing);
            add(zone, landing);
            addMany(zone, neighbors(landing.x, landing.y));
            if (target && isEnemy(caster, target)) add(impact, target);
          }
          break;
        }
        case "cleave":
          if (target && isEnemy(caster, target)) {
            add(impact, target);
            addMany(zone, neighbors(target.x, target.y));
          }
          break;
        case "crossdash": {
          add(move, { x, y });
          const victim = getCrossdashVictimFromLanding(caster, x, y);
          if (victim) add(impact, victim);
          break;
        }
        case "whirlwind":
          getAdjacentAndDiagonalEnemies(caster).forEach((unit) => add(impact, unit));
          addMany(zone, [...neighbors(caster.x, caster.y), ...getDiagNeighbors(caster.x, caster.y)]);
          break;
        case "sneak_attack":
          if (target && isEnemy(caster, target)) {
            add(impact, target);
            add(move, getSneakAttackLandingCell(caster, target));
          }
          break;
        case "dashing_strike":
          if (target && isEnemy(caster, target)) {
            add(impact, target);
            const landing = getDashingStrikeMoveCell(caster, target);
            if (landing) add(move, landing);
          }
          break;
        case "bouncing_mana":
          if (target && isEnemy(caster, target)) {
            add(impact, target);
            getNalfeinBounceRecipients(caster, target)
              .filter((unit) => unit.id !== target.id)
              .forEach((unit) => add(zone, unit));
          }
          break;
        case "manalgorithm":
          if (target && isEnemy(caster, target)) add(impact, target);
          break;
        case "curation_touch":
          if (target) {
            if (target.team === caster.team) add(zone, target);
            else if (isEnemy(caster, target)) add(impact, target);
          }
          break;
        case "god_fear":
          if (target) {
            if (target.team === caster.team) add(zone, target);
            else if (isEnemy(caster, target)) add(impact, target);
          }
          break;
        case "god_whisper":
          if (target) {
            if (target.team === caster.team) add(zone, target);
            else if (isEnemy(caster, target)) add(impact, target);
          }
          break;
        default:
          if (spell.target === "enemy" && target && isEnemy(caster, target)) add(impact, target);
          else if (spell.target === "cell") add(zone, { x, y });
          else if (spell.target === "self" || spell.target === "explored-cell" || spell.target === "self-or-ally") add(zone, { x, y });
          break;
      }
    }
    const preview = { launch: unique(launch), move: unique(move), impact: unique(impact), zone: unique(zone) };
    preview.aff = [...preview.impact, ...preview.zone];
    preview.dash = [...preview.move];
    return preview;
  }

  function canPreviewDamageOnUnit(caster, spell, target) {
    if (!caster || !spell || !target) return false;
    if (target.id === caster.id && spell.key !== "fire_burst") return false;
    if (spell.key === "auto_scholar") return false;
    if (spell.key === "fire_burst") return isEnemy(caster, target) && !!target.poisons?.length;
    if (spell.key === "propagation") return isEnemy(caster, target);
    if (spell.key === "bouncing_mana") {
      if (!hoveredSpellCell) return false;
      const hoveredTarget = getUnitAt(hoveredSpellCell.x, hoveredSpellCell.y);
      return !!(hoveredTarget && hoveredTarget.id === target.id && isEnemy(caster, target));
    }
    if (spell.key === "mana_spark") {
      if (!hoveredSpellCell) return false;
      const lineCells = getManaSparkCells(caster, hoveredSpellCell.x, hoveredSpellCell.y, getSpellRange(caster, spell), 3);
      return !!(lineCells && isEnemy(caster, target) && lineCells.some((cell) => cell.x === target.x && cell.y === target.y));
    }
    if (spell.key === "dashing_dance") {
      return getDashingDanceLandingCells(caster, spell.range || 3)
        .some(({ x, y }) => getDashingDanceVictims(caster, x, y).some((victim) => victim.id === target.id));
    }
    if (spell.key === "curation_touch") return isEnemy(caster, target) || target.team === caster.team;
    if (spell.key === "god_fear") return true;
    if (spell.key === "god_whisper") return false;
    if (spell.key === "circle_kick") {
      const aimedFacing = getHoveredCircleKickFacing(caster);
      if (!aimedFacing) return false;
      return isEnemy(caster, target) && getCircleKickCells(caster, aimedFacing).some((cell) => cell.x === target.x && cell.y === target.y);
    }
    if (spell.key === "whirlwind") {
      return isEnemy(caster, target) && isOmniMeleeAutoTarget(caster, target.x, target.y);
    }
    if (isOmniMeleeAutoAttack(caster, spell)) {
      return isEnemy(caster, target) && isOmniMeleeAutoTarget(caster, target.x, target.y);
    }
    const dist = manhattan(caster.x, caster.y, target.x, target.y);
    if (dist > getSpellRange(caster, spell) || dist < getSpellMinRange(caster, spell)) return false;
    if (spell.target === "diagonal-dash") return false;
    if (spell.target !== "self" && spell.target !== "explored-cell" && !hasLOS(caster, target.x, target.y, caster.ignoreWallsForSpell || spell.target === "self" || spellIgnoresLos(spell))) return false;
    if (spell.target === "enemy" && spell.key !== "stiletto" && spell.key !== "wave" && spell.key !== "perilous_jump" && spell.key !== "ice_bolt") {
      if (!isEnemy(caster, target)) return false;
    }
    if (spell.key === "ice_bolt") {
      if (hoveredSpellCell) {
        if (!(caster.x === hoveredSpellCell.x || caster.y === hoveredSpellCell.y)) return false;
        return getIceBoltImpactCells(caster, hoveredSpellCell.x, hoveredSpellCell.y).some((cell) => cell.x === target.x && cell.y === target.y);
      }
      return isEnemy(caster, target) && (caster.x === target.x || caster.y === target.y);
    }
    if (spell.key === "shield_bash") {
      return target.id !== caster.id && (isEnemy(caster, target) || target.team === caster.team);
    }
    if (spell.target === "jump" && target && !isEnemy(caster, target) && target.id !== caster.id) return false;
    if (spell.key === "ice_bolt" && target.id === caster.id) return false;
    const tauntSource = getTauntSource(caster);
    if (!isAutoAttack(spell) && tauntSource && spell.target === "enemy" && spell.key !== "ice_bolt" && target.id !== tauntSource.id) return false;
    return true;
  }

  function getHoverDamagePreview(caster, spell, target) {
    if (!canPreviewDamageOnUnit(caster, spell, target)) return null;
    let damage = 0;
    const base = getSpellDmg(caster, spell);
    switch (spell.key) {
      case "shield_bash":
        if (!isEnemy(caster, target)) return null;
      case "shieldwind":
      case "stiletto":
      case "dashing_strike":
      case "insta_kick":
      case "cleave":
      case "achille":
      case "precise_shot":
      case "raillerie":
      case "curation_touch":
      case "god_fear":
      case "ice_bolt":
      case "auto_tank":
      case "auto_warrior":
      case "auto_archer":
      case "auto_mage":
      case "auto_assassin":
      case "auto_monk":
      case "auto_support":
      case "auto_skeleton":
      case "auto_orc":
      case "auto_volter":
        if (!isEnemy(caster, target) && spell.key === "ice_bolt") return null;
        if ((spell.key === "curation_touch" || spell.key === "god_fear") && target.team === caster.team) return null;
        if (!isEnemy(caster, target) && spell.target === "enemy") return null;
        damage = previewDirDmg(base, caster, target);
        break;
      case "perilous_jump":
      case "ice_glyph":
      case "bouncing_mana":
      case "mana_spark":
      case "manalgorithm":
      case "dashing_dance":
      case "violet_fire":
      case "propagation":
        if (!isEnemy(caster, target)) return null;
        damage = previewDirDmg(base, caster, target);
        break;
      case "fire_burst":
        if (!isEnemy(caster, target) || !target.poisons?.length) return null;
        damage = target.poisons.reduce((sum, value) => sum + value, 0) * Math.max(1, getRoleDieValue(caster, "pixelle"));
        break;
      case "sneak_attack":
        if (!isEnemy(caster, target)) return null;
        {
          const landing = getSneakAttackLandingCell(caster, target);
          if (!landing) return null;
          const landingAttacker = { ...caster, x: landing.x, y: landing.y };
          damage = previewDirDmg(base, landingAttacker, target);
          if (getDirMod(landingAttacker, target) > 1 && target.poisons?.length) damage += target.poisons.reduce((sum, value) => sum + value, 0);
        }
        break;
      case "circle_kick": {
        const aimedFacing = getHoveredCircleKickFacing(caster);
        if (!isEnemy(caster, target) || !aimedFacing || !getCircleKickCells(caster, aimedFacing).some((cell) => cell.x === target.x && cell.y === target.y)) return null;
        damage = previewDirDmg(base, caster, target);
        break;
      }
      case "whirlwind":
        if (!isEnemy(caster, target) || !isOmniMeleeAutoTarget(caster, target.x, target.y)) return null;
        damage = previewDirDmg(base, caster, target);
        break;
      case "auto_duelist":
      case "auto_shadow_orc":
        if (!isEnemy(caster, target) || !isOmniMeleeAutoTarget(caster, target.x, target.y)) return null;
        damage = previewDirDmg(base, caster, target);
        if (getRoleDieValue(caster, caster.role) === 5) damage *= 2;
        break;
      default:
        return null;
    }
    if (damage <= 0) return null;
    if (target.invisible && !isAutoAttack(spell)) damage = Math.ceil(damage * (target.spellMitigationWhileInvisible || 0.5));
    damage = Math.max(0, damage - (target.shield || 0));
    return damage;
  }

  global.PentaRuntimePreview = {
    buildSpellPreviewCells,
    canPreviewDamageOnUnit,
    getHoverDamagePreview,
  };

  Object.assign(global, {
    buildSpellPreviewCells,
    canPreviewDamageOnUnit,
    getHoverDamagePreview,
  });
})(window);
