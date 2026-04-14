(function attachPentaRuntimeLegacyHelpers(global) {
  function getSelectedHeroes() {
    return window.__pentaAppState?.lobby?.selectedHeroes?.slice?.() || [];
  }

  const LEGENDARY_META_LAST_WAVE = "__legendary_last_wave";
  const LEGENDARY_GUARANTEE_WAVE = 6;
  const LEGENDARY_PITY_START_DRY_WAVES = 4;
  const LEGENDARY_PITY_STEP = 0.08;
  const LEGENDARY_PITY_MAX_CHANCE = 0.72;

  function addLog(text, cls = "") {
    const el = document.createElement("div");
    el.className = "log-entry " + (cls || "");
    el.textContent = text;
    logPanel.prepend(el);
    while (logPanel.children.length > 60) logPanel.removeChild(logPanel.lastChild);
  }

  function ensureLegendaryTrackerStore() {
    if (spawnedUniqueObjects instanceof Map) return spawnedUniqueObjects;
    if (spawnedUniqueObjects instanceof Set) {
      spawnedUniqueObjects = new Map([...spawnedUniqueObjects].map((type) => [type, 1]));
      return spawnedUniqueObjects;
    }
    const next = new Map();
    Object.entries(spawnedUniqueObjects || {}).forEach(([key, value]) => next.set(key, value));
    spawnedUniqueObjects = next;
    return spawnedUniqueObjects;
  }

  function getLegendaryMeta(key) {
    const store = ensureLegendaryTrackerStore();
    return Number(store.get(key) || 0);
  }

  function setLegendaryMeta(key, value) {
    const store = ensureLegendaryTrackerStore();
    store.set(key, value);
    return value;
  }

  function getLegendarySpawnCount(type) {
    if (!type) return 0;
    const store = ensureLegendaryTrackerStore();
    return Number(store.get(type) || 0);
  }

  function markLegendarySpawned(type) {
    if (!type) return 0;
    const store = ensureLegendaryTrackerStore();
    const next = getLegendarySpawnCount(type) + 1;
    store.set(type, next);
    setLegendaryMeta(LEGENDARY_META_LAST_WAVE, waveNumber);
    return next;
  }

  function getLegendaryDropTotal() {
    return LEGENDARY_OBJECT_TYPES.reduce((sum, type) => sum + getLegendarySpawnCount(type), 0);
  }

  function shouldForceLegendarySpawn() {
    return getLegendaryDropTotal() <= 0 && waveNumber >= LEGENDARY_GUARANTEE_WAVE;
  }

  function getLegendarySpawnChance() {
    if (shouldForceLegendarySpawn()) return 1;
    const totalDrops = getLegendaryDropTotal();
    const lastLegendaryWave = getLegendaryMeta(LEGENDARY_META_LAST_WAVE);
    const dryWaves = totalDrops > 0
      ? Math.max(0, waveNumber - lastLegendaryWave)
      : Math.max(0, waveNumber - 1);
    const pityBonus = dryWaves >= LEGENDARY_PITY_START_DRY_WAVES
      ? (dryWaves - (LEGENDARY_PITY_START_DRY_WAVES - 1)) * LEGENDARY_PITY_STEP
      : 0;
    return Math.min(LEGENDARY_PITY_MAX_CHANCE, LEGENDARY_SPAWN_CHANCE + pityBonus);
  }

  function ensureHeroRunStat(unitOrId, role = null) {
    const id = typeof unitOrId === "string" ? unitOrId : unitOrId?.id;
    const resolvedRole = role || unitOrId?.role || heroRunStats.get(id)?.role || null;
    if (!id || !resolvedRole) return null;
    if (!heroRunStats.has(id)) {
      heroRunStats.set(id, {
        id,
        role: resolvedRole,
        damageDealt: 0,
        damageTaken: 0,
        kills: 0,
      });
    }
    return heroRunStats.get(id);
  }

  function formatHandBonusText(unit) {
    const extras = [];
    if (["Full House", "PENTA"].includes(unit?.pokerHand)) extras.push("+1 PO");
    return extras.length ? ` · ${extras.join(", ")}` : "";
  }

  function logHandRoll(unit) {
    if (!unit?.chromas?.length) return;
    const hand = (unit.chromas || []).map((val, idx) => unit.chromaLocks?.[idx] ? `${val}*` : `${val}`).join("-");
    addLog(`🎲 ${ROLE_DATA[unit.role].name} : ${hand} · ${unit.pokerHand}${formatHandBonusText(unit)}`, unit.isMob ? "mob-log" : "");
  }

  function getObjectReservedKeys() {
    const reserved = new Set();
    [...getDeploymentCells(), ...getMobSpawnPoints()].forEach((p) => {
      for (let yy = p.y - 1; yy <= p.y + 1; yy += 1) {
        for (let xx = p.x - 1; xx <= p.x + 1; xx += 1) {
          if (inBounds(xx, yy)) reserved.add(`${xx},${yy}`);
        }
      }
    });
    return reserved;
  }

  function getRandomSpawnRound() {
    const rounds = [];
    for (let r = OBJECT_SPAWN_WINDOW.min; r <= OBJECT_SPAWN_WINDOW.max; r += 1) rounds.push(r);
    return rand(rounds);
  }

  function getPickupCells(excluded = new Set()) {
    const reserved = getObjectReservedKeys();
    const cells = [];
    for (let y = 0; y < boardH; y += 1) {
      for (let x = 0; x < boardW; x += 1) {
        const key = `${x},${y}`;
        if (reserved.has(key) || excluded.has(key) || isWall(x, y)) continue;
        cells.push({ x, y });
      }
    }
    return cells;
  }

  function getCrevassePlacements(excluded = new Set()) {
    const reserved = getObjectReservedKeys();
    const placements = [];
    for (let y = 0; y < boardH; y += 1) {
      for (let x = 1; x < boardW - 1; x += 1) {
        const cells = [{ x: x - 1, y }, { x, y }, { x: x + 1, y }];
        if (cells.some((c) => reserved.has(`${c.x},${c.y}`) || excluded.has(`${c.x},${c.y}`) || isWall(c.x, c.y))) continue;
        placements.push({ x, y, cells, orientation: "h" });
      }
    }
    for (let y = 1; y < boardH - 1; y += 1) {
      for (let x = 0; x < boardW; x += 1) {
        const cells = [{ x, y: y - 1 }, { x, y }, { x, y: y + 1 }];
        if (cells.some((c) => reserved.has(`${c.x},${c.y}`) || excluded.has(`${c.x},${c.y}`) || isWall(c.x, c.y))) continue;
        placements.push({ x, y, cells, orientation: "v" });
      }
    }
    return placements;
  }

  function buildWaveSpawnPlan(type, tier, excluded = new Set()) {
    const spawnRound = getRandomSpawnRound();
    if (type === "crevasse") {
      const placements = getCrevassePlacements(excluded);
      if (!placements.length) return null;
      const pick = rand(placements);
      const dangerousCell = rand(pick.cells);
      return {
        id: `plan_${waveNumber}_${tier}_${type}_${spawnRound}_${pick.x}_${pick.y}`,
        tier, type, spawnRound, hintRound: Math.max(1, spawnRound - 1), hintX: pick.x, hintY: pick.y,
        x: pick.x, y: pick.y, cells: pick.cells, orientation: pick.orientation,
        dangerousKey: `${dangerousCell.x},${dangerousCell.y}`,
        hinted: false, spawned: false,
      };
    }
    const cells = getPickupCells(excluded);
    if (!cells.length) return null;
    const pick = rand(cells);
    return {
      id: `plan_${waveNumber}_${tier}_${type}_${spawnRound}_${pick.x}_${pick.y}`,
      tier, type, spawnRound, hintRound: Math.max(1, spawnRound - 1), hintX: pick.x, hintY: pick.y,
      x: pick.x, y: pick.y,
      hinted: false, spawned: false,
    };
  }

  function getMapObjectOccupiedKeys() {
    const occupied = new Set();
    mapObjects.forEach((obj) => {
      if (obj.kind === "crevasse") {
        (obj.cells || []).forEach((cell) => occupied.add(`${cell.x},${cell.y}`));
        return;
      }
      if (Number.isInteger(obj.x) && Number.isInteger(obj.y)) occupied.add(`${obj.x},${obj.y}`);
    });
    return occupied;
  }

  function getLootSpawnCellsNear(unit, radius = 3, excluded = new Set()) {
    if (!unit) return [];
    const reserved = getObjectReservedKeys();
    const cells = [];
    for (let y = Math.max(0, unit.y - radius); y <= Math.min(boardH - 1, unit.y + radius); y += 1) {
      for (let x = Math.max(0, unit.x - radius); x <= Math.min(boardW - 1, unit.x + radius); x += 1) {
        const key = `${x},${y}`;
        if (manhattan(unit.x, unit.y, x, y) > radius) continue;
        if (reserved.has(key) || excluded.has(key) || isWall(x, y) || getUnitAt(x, y)) continue;
        cells.push({ x, y, dist: manhattan(unit.x, unit.y, x, y) });
      }
    }
    cells.sort((a, b) => a.dist - b.dist || a.y - b.y || a.x - b.x);
    return cells;
  }

  function dropPendingWaveLootNearUnit(unit) {
    if (!unit) return 0;
    let dropped = 0;
    const reserved = getMapObjectOccupiedKeys();
    waveSpawnPlans
      .filter((plan) => !plan.spawned)
      .forEach((plan) => {
        const spot = getLootSpawnCellsNear(unit, 3, reserved)[0];
        if (!spot) return;
        plan.x = spot.x;
        plan.y = spot.y;
        plan.hintX = spot.x;
        plan.hintY = spot.y;
        plan.hinted = true;
        plan.spawned = true;
        reserved.add(`${spot.x},${spot.y}`);
        spawnWavePlanObject(plan);
        dropped += 1;
      });
    return dropped;
  }

  function setupWaveSpawnPlans() {
    waveSpawnPlans = [];
    const reserved = getMapObjectOccupiedKeys();
    const commonType = rand(COMMON_OBJECT_TYPES);
    const commonPlan = buildWaveSpawnPlan(commonType, "common", reserved);
    if (commonPlan) {
      waveSpawnPlans.push(commonPlan);
      (commonPlan.cells || [{ x: commonPlan.x, y: commonPlan.y }]).forEach((c) => reserved.add(`${c.x},${c.y}`));
    }
    const availableLegendary = LEGENDARY_OBJECT_TYPES.filter((type) => getLegendarySpawnCount(type) < (LEGENDARY_OBJECT_MAX_PER_TYPE || 1));
    if (availableLegendary.length && Math.random() < getLegendarySpawnChance()) {
      const legendaryType = rand(availableLegendary);
      const legendaryPlan = buildWaveSpawnPlan(legendaryType, "legendary", reserved);
      if (legendaryPlan) waveSpawnPlans.push(legendaryPlan);
    }
  }

  function getPickupAt(x, y) {
    return mapObjects.find((obj) => obj.kind === "pickup" && obj.x === x && obj.y === y) || null;
  }

  function getCrevasseAt(x, y) {
    return mapObjects.find((obj) => obj.kind === "crevasse" && obj.cells.some((c) => c.x === x && c.y === y)) || null;
  }

  function removeMapObject(id) {
    mapObjects = mapObjects.filter((obj) => obj.id !== id);
  }

  function applyPickupToUnit(unit, obj, fromSpawn = false) {
    if (!unit || !obj) return false;
    const owner = ROLE_DATA[unit.role].name;
    if (obj.type === "bandage") {
      const heal = Math.ceil(unit.maxHp * 0.2);
      unit.hp = Math.min(unit.maxHp, unit.hp + heal);
      if (heal > 0) showDmgPop(unit, heal, true);
      addLog(`🩹 ${owner} récupère Bandage : ${heal > 0 ? `+${heal} PV` : "aucun soin"} (${fromSpawn ? "apparition directe" : "ramassé"}).`, unit.isMob ? "mob-log" : "");
    } else if (obj.type === "orb_green") {
      const gain = Math.max(1, Math.ceil(unit.maxHp * 0.2));
      unit.shield += gain;
      addLog(`🟢 ${owner} capte Orbe verte : +${gain} bouclier.`, unit.isMob ? "mob-log" : "");
    } else if (obj.type === "boots_speed") {
      unit.permanentMoveBonus = (unit.permanentMoveBonus || 0) + 1;
      unit.move += 1;
      unit.moveLeft += 1;
      addLog(`👢 ${owner} équipe Bottes de vitesse : +1 PM permanent.`, unit.isMob ? "mob-log" : "important");
    } else if (obj.type === "chroma_ring") {
      unit.bonusAutoAttacks = (unit.bonusAutoAttacks || 0) + 1;
      addLog(`💍 ${owner} obtient Bague Chroma : +1 auto-attaque par tour permanent.`, unit.isMob ? "mob-log" : "important");
    } else {
      return false;
    }
    removeMapObject(obj.id);
    renderBoard();
    renderHeroList();
    renderMobList();
    renderSpellPanel();
    updateTopbar();
    return true;
  }

  function triggerPickupOnCell(unit) {
    const pickup = getPickupAt(unit.x, unit.y);
    if (!pickup) return false;
    return applyPickupToUnit(unit, pickup);
  }

  function triggerCrevasse(unit, forced = false) {
    const crevasse = getCrevasseAt(unit.x, unit.y);
    if (!crevasse) return false;
    const key = `${unit.x},${unit.y}`;
    if (key !== crevasse.dangerousKey) return false;
    const damage = forced ? 16 : 8;
    addLog(`🕳 ${ROLE_DATA[unit.role].name} traverse la Crevasse et subit ${damage} dégâts.`, unit.isMob ? "mob-log" : "");
    applyDamage(unit, damage, "Crevasse: ", { isSpell: false, breakStealth: false });
    return true;
  }

  function applyCellEffects(unit, options = {}) {
    if (!unit || unit.hp <= 0) return false;
    unit.lastCellX = options.fromX;
    unit.lastCellY = options.fromY;
    triggerPickupOnCell(unit);
    const stopByCrevasse = triggerCrevasse(unit, !!options.forced);
    const stopByGlyph = triggerIceTrap(unit);
    unit.lastCellX = null;
    unit.lastCellY = null;
    return stopByCrevasse || stopByGlyph;
  }

  function spawnWavePlanObject(plan) {
    if (!plan) return;
    if (plan.type === "crevasse") {
      const obj = {
        id: `obj_${plan.id}`,
        kind: "crevasse",
        type: "crevasse",
        x: plan.x, y: plan.y,
        orientation: plan.orientation || "v",
        cells: plan.cells.map((c) => ({ x: c.x, y: c.y })),
        dangerousKey: plan.dangerousKey,
      };
      mapObjects.push(obj);
      addLog("🕳 Une Crevasse s'ouvre pour toute la vague.", "important");
      renderBoard();
      return;
    }
    const obj = { id: `obj_${plan.id}`, kind: "pickup", type: plan.type, x: plan.x, y: plan.y };
    if (plan.type === "boots_speed" || plan.type === "chroma_ring") markLegendarySpawned(plan.type);
    const occupant = getUnitAt(plan.x, plan.y);
    if (occupant) {
      mapObjects.push(obj);
      applyPickupToUnit(occupant, obj, true);
    } else {
      mapObjects.push(obj);
      addLog(`✦ ${plan.type === "bandage" ? "Bandage" : plan.type === "orb_green" ? "Orbe verte" : plan.type === "boots_speed" ? "Bottes de vitesse" : "Bague Chroma"} apparaît dans le Rift.`, plan.tier === "legendary" ? "important" : "");
      renderBoard();
    }
  }

  function processWaveSpawnPlans() {
    return;
  }

  Object.assign(global, {
    addLog,
    applyCellEffects,
    applyPickupToUnit,
    buildWaveSpawnPlan,
    dropPendingWaveLootNearUnit,
    ensureHeroRunStat,
    formatHandBonusText,
    getCrevasseAt,
    getCrevassePlacements,
    getLootSpawnCellsNear,
    getMapObjectOccupiedKeys,
    getObjectReservedKeys,
    getPickupAt,
    getPickupCells,
    getRandomSpawnRound,
    getSelectedHeroes,
    logHandRoll,
    processWaveSpawnPlans,
    removeMapObject,
    setupWaveSpawnPlans,
    spawnWavePlanObject,
    triggerCrevasse,
    triggerPickupOnCell,
  });
})(window);
