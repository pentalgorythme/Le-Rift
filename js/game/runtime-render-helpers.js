(function attachPentaRuntimeRenderHelpers(global) {
  function getRenderedFacing(unit) {
    return unit?.renderFacing || unit?.facing || "→";
  }

  function getFacingRotation(facing) {
    switch (facing) {
      case "→": return 0;
      case "↓": return 90;
      case "←": return 180;
      case "↑": return 270;
      default: return 0;
    }
  }

  function getUnitFacingRotation(unit) {
    const base = getFacingRotation(getRenderedFacing(unit));
    return unit && unit.isMob ? (base + 180) % 360 : base;
  }

  function getUnitById(id) {
    return units.find((unit) => unit.id === id) || null;
  }

  function getUnitSpriteSheetConfig(role) {
    return UNIT_SPRITESHEET_CONFIG[role] || null;
  }

  function getUnitAnimationDurationMs(unitOrRole, state, fallbackMs = 700) {
    const role = typeof unitOrRole === "string" ? unitOrRole : unitOrRole?.role;
    const cfg = getUnitSpriteSheetConfig(role);
    const seconds =
      cfg?.durations?.[state]
      ?? (state === "cast" ? cfg?.durations?.attack : undefined)
      ?? (state === "run" ? cfg?.durations?.walk : undefined);
    return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : fallbackMs;
  }

  function getUnitSpriteSheetRow(facing, cfg = null) {
    const rows = cfg?.facingRows || null;
    if (rows) {
      switch (facing) {
        case "→": return rows.right ?? 0;
        case "↓": return rows.down ?? 0;
        case "←": return rows.left ?? 0;
        case "↑": return rows.up ?? 0;
        default: return rows.right ?? 0;
      }
    }
    switch (facing) {
      case "→": return 0;
      case "↓": return 3;
      case "←": return 1;
      case "↑": return 2;
      default: return 0;
    }
  }

  function getUnitSpriteSheetState(unit) {
    if (unit.hp <= 0) return "die";
    if (unit.lastAnimatedAction === "attack") return "attack";
    if (unit.lastAnimatedAction === "cast") return "cast";
    if (unit.lastAnimatedAction === "hurt") return "hurt";
    if (unit.isMovingAnim) return unit.moveAnimState === "run" ? "run" : "walk";
    return "idle";
  }

  function getUnitSpriteSheetPlayback(state) {
    if (state === "idle" || state === "walk" || state === "run") return { iterations: "infinite", fillMode: "none" };
    return { iterations: "1", fillMode: "forwards" };
  }

  function getSpriteSheetVisualData(role, facing, state, options = {}) {
    const cfg = getUnitSpriteSheetConfig(role);
    if (!cfg) return null;
    const file =
      cfg[state]
      || (state === "run" ? cfg.walk : null)
      || (state === "cast" ? cfg.attack : null)
      || cfg.idle;
    const srcCandidates = [];
    if (file) {
      srcCandidates.push(`${cfg.base}/${file}`);
      if (/_extracted\.png$/i.test(file)) {
        srcCandidates.push(`${cfg.base}/${file.replace(/_extracted\.png$/i, ".png")}`);
      }
    }
    const rowIndex = Math.max(0, Math.min((cfg.rows || 4) - 1, getUnitSpriteSheetRow(facing, cfg)));
    const durationMs = Number.isFinite(options.durationMs) && options.durationMs > 0
      ? Math.round(options.durationMs)
      : getUnitAnimationDurationMs(role, state, 1200);
    const duration = `${durationMs / 1000}s`;
    const cols = cfg.cols || 15;
    const rows = cfg.rows || 4;
    const playback = getUnitSpriteSheetPlayback(state);
    const delayMs = Number.isFinite(options.delayMs) ? Math.round(options.delayMs) : 0;
    const delay = `${delayMs / 1000}s`;
    const steps = Math.max(1, cols - 1);
    return {
      state,
      rowIndex,
      durationMs,
      iterations: options.iterations ?? playback.iterations,
      fillMode: options.fillMode ?? playback.fillMode,
      steps,
      src: srcCandidates[0] || `${cfg.base}/${file}`,
      srcCandidates,
      style: [
        `--sprite-cols:${cols}`,
        `--sprite-rows:${rows}`,
        "--sprite-start-x:0%",
        `--sprite-row-offset:${-100 * rowIndex}%`,
        `--sprite-end-x:${-100 * Math.max(0, cols - 1)}%`,
        `--sprite-steps:${steps}`,
        `--sprite-duration:${duration}`,
        `--sprite-delay:${delay}`,
        `--sprite-iterations:${options.iterations ?? playback.iterations}`,
        `--sprite-fill-mode:${options.fillMode ?? playback.fillMode}`,
      ].join(";"),
    };
  }

  function getUnitSpriteSheetDelayMs(unit, state, durationMs) {
    const now = Date.now();
    if (unit.spriteSheetState !== state) {
      unit.spriteSheetState = state;
      unit.spriteSheetStateSince = now;
    } else if (!unit.spriteSheetStateSince) {
      unit.spriteSheetStateSince = now;
    }
    const elapsed = Math.max(0, now - unit.spriteSheetStateSince);
    if (state === "idle" || state === "walk" || state === "run") {
      return -(elapsed % durationMs);
    }
    return -Math.min(elapsed, durationMs);
  }

  function getUnitSpriteSheetData(unit) {
    const state = getUnitSpriteSheetState(unit);
    const durationMs = getUnitAnimationDurationMs(unit, state, 1200);
    return getSpriteSheetVisualData(unit?.role, getRenderedFacing(unit), state, {
      durationMs,
      delayMs: getUnitSpriteSheetDelayMs(unit, state, durationMs),
    });
  }

  function getUnitDisplayDamage(unit) {
    if (!unit) return 0;
    return getHandDamage(unit) + getAutoAttackPokerBonus(unit) + (unit.isMob ? getMobWaveDamageBonus() : 0);
  }

  function animateUnitScreenMove(el, fromRect, durationMs = 170) {
    if (!el || !fromRect) return;
    const toRect = el.getBoundingClientRect();
    const dx = fromRect.left - toRect.left;
    const dy = fromRect.top - toRect.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    if (el._unitMotionRaf) {
      cancelAnimationFrame(el._unitMotionRaf);
      el._unitMotionRaf = 0;
    }
    el.style.setProperty("--unit-motion-duration", "0ms");
    el.style.setProperty("--unit-motion-x", `${dx}px`);
    el.style.setProperty("--unit-motion-y", `${dy}px`);
    void el.offsetWidth;
    el._unitMotionRaf = requestAnimationFrame(() => {
      el.style.setProperty("--unit-motion-duration", `${durationMs}ms`);
      el.style.setProperty("--unit-motion-x", "0px");
      el.style.setProperty("--unit-motion-y", "0px");
      el._unitMotionRaf = 0;
    });
  }

  function getScreenPathDistance(points) {
    let total = 0;
    for (let i = 1; i < points.length; i += 1) {
      total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    return total;
  }

  function buildUnitScreenPathOffsets(pathCells) {
    if (!pathCells || pathCells.length < 2) return [];
    const cellRects = pathCells.map((cell) => getCell(cell.x, cell.y)?.getBoundingClientRect() || null);
    if (cellRects.some((rect) => !rect)) return [];
    const finalRect = cellRects[cellRects.length - 1];
    return cellRects.map((rect) => ({
      x: rect.left - finalRect.left,
      y: rect.top - finalRect.top,
    }));
  }

  function scheduleUnitFootsteps(stepCount, durationMs) {
    if (stepCount <= 0 || durationMs <= 0) return;
    for (let i = 0; i < stepCount; i += 1) {
      const delay = Math.round((durationMs * i) / Math.max(1, stepCount));
      setTimeout(() => {
        try { playAudio(rand(FOOTSTEP_SOUNDS), 0.2); } catch (_) {}
      }, delay);
    }
  }

  function animateUnitAlongScreenPath(el, points, speedPxPerSec = UNIT_MOVE_SPEED_PX_PER_S, segmentFacings = [], onSegmentFacingChange = null) {
    if (!el || !points || points.length < 2) return Promise.resolve(0);
    const totalDistance = getScreenPathDistance(points);
    if (totalDistance <= 0.5) {
      el.style.setProperty("--unit-motion-duration", "0ms");
      el.style.setProperty("--unit-motion-x", "0px");
      el.style.setProperty("--unit-motion-y", "0px");
      return Promise.resolve(0);
    }
    const durationMs = Math.max(1, Math.round((totalDistance / speedPxPerSec) * 1000));
    if (el._unitMotionRaf) {
      cancelAnimationFrame(el._unitMotionRaf);
      el._unitMotionRaf = 0;
    }
    el.style.setProperty("--unit-motion-duration", "0ms");
    const segments = [];
    let cumulative = 0;
    for (let i = 1; i < points.length; i += 1) {
      const start = points[i - 1];
      const end = points[i];
      const length = Math.hypot(end.x - start.x, end.y - start.y);
      segments.push({ start, end, length, startDistance: cumulative, endDistance: cumulative + length });
      cumulative += length;
    }
    let activeSegmentIndex = -1;
    const startTime = performance.now();
    const firstFacing = segmentFacings[0] || null;
    if (firstFacing && typeof onSegmentFacingChange === "function") {
      activeSegmentIndex = 0;
      onSegmentFacingChange(firstFacing);
    }
    return new Promise((resolve) => {
      const tick = (now) => {
        const elapsed = Math.max(0, now - startTime);
        const traveled = Math.min(totalDistance, (elapsed / 1000) * speedPxPerSec);
        let currentPoint = points[points.length - 1];
        let currentSegmentIndex = Math.max(0, segments.length - 1);
        for (let idx = 0; idx < segments.length; idx += 1) {
          const segment = segments[idx];
          if (traveled <= segment.endDistance) {
            const localDistance = Math.max(0, traveled - segment.startDistance);
            const ratio = segment.length > 0 ? localDistance / segment.length : 1;
            currentSegmentIndex = idx;
            currentPoint = {
              x: segment.start.x + ((segment.end.x - segment.start.x) * ratio),
              y: segment.start.y + ((segment.end.y - segment.start.y) * ratio),
            };
            break;
          }
        }
        if (currentSegmentIndex !== activeSegmentIndex) {
          activeSegmentIndex = currentSegmentIndex;
          const nextFacing = segmentFacings[activeSegmentIndex] || null;
          if (nextFacing && typeof onSegmentFacingChange === "function") onSegmentFacingChange(nextFacing);
        }
        el.style.setProperty("--unit-motion-x", `${currentPoint.x}px`);
        el.style.setProperty("--unit-motion-y", `${currentPoint.y}px`);
        if (traveled >= totalDistance) {
          el.style.setProperty("--unit-motion-x", "0px");
          el.style.setProperty("--unit-motion-y", "0px");
          el._unitMotionRaf = 0;
          resolve(durationMs);
          return;
        }
        el._unitMotionRaf = requestAnimationFrame(tick);
      };
      el._unitMotionRaf = requestAnimationFrame(tick);
    });
  }

  function createUnitRenderEl(unitId) {
    const el = document.createElement("div");
    el.innerHTML = '<div class="unit-actor"></div><div class="unit-name-tag"><div class="unit-name-tag-content"><span class="unit-name-label"></span></div></div><div class="unit-hp-tag"><div class="unit-hp-track"><div class="unit-hp-fill"></div></div><span class="unit-hp-inline"></span></div><div class="unit-statuses"></div><div class="unit-bars"></div>';
    el.addEventListener("mouseenter", () => setHoveredUnit(unitId));
    el.addEventListener("mouseleave", () => setHoveredUnit(null));
    el.addEventListener("click", (e) => {
      const unit = getUnitById(unitId);
      if (!unit) return;
      e.stopPropagation();
      const active = getFocusedHero();
      if (selectedSpellIndex !== null && active && active.team === "HERO") { handleCellClick(unit.x, unit.y); return; }
      selectedUnitId = unit.id;
      renderSpellPanel();
      renderBoard();
      updateTopbar();
    });
    return el;
  }

  function getOrCreateUnitRenderEl(unit) {
    let el = unitRenderEls.get(unit.id);
    if (!el) {
      el = createUnitRenderEl(unit.id);
      unitRenderEls.set(unit.id, el);
    }
    return el;
  }

  function applyBoardScaleToEl(el, boardScale) {
    if (boardScale) {
      el.style.setProperty("--unit-w", String(boardScale.unitW ?? 1.06));
      el.style.setProperty("--unit-h", String(boardScale.unitH ?? 1.72));
      el.style.setProperty("--unit-actor-bottom", String(boardScale.actorBottom ?? 0.22));
      el.style.setProperty("--unit-actor-w", String(boardScale.actorW ?? 1.18));
      el.style.setProperty("--unit-actor-h", String(boardScale.actorH ?? 1.58));
      return;
    }
    el.style.removeProperty("--unit-w");
    el.style.removeProperty("--unit-h");
    el.style.removeProperty("--unit-actor-bottom");
    el.style.removeProperty("--unit-actor-w");
    el.style.removeProperty("--unit-actor-h");
  }

  function createDeadMarkerEl(marker) {
    const el = document.createElement("div");
    el.className = "corpse";
    el.dataset.deadMarkerId = marker.id;
    const spriteCfg = getUnitSpriteSheetConfig(marker.role);
    applyBoardScaleToEl(el, spriteCfg?.boardScale || null);
    const dieAnimMs = marker.dieAnimMs || getUnitAnimationDurationMs(marker.role, "die", UNIT_DIE_ANIM_FALLBACK_MS);
    const holdMs = marker.holdMs ?? UNIT_DIE_HOLD_MS;
    const fadeMs = marker.fadeMs ?? UNIT_DIE_FADE_MS;
    el.style.setProperty("--corpse-fade-ms", `${fadeMs}ms`);
    el.style.setProperty("--corpse-fade-delay", `${dieAnimMs + holdMs}ms`);
    if (spriteCfg?.die) {
      const spriteData = getSpriteSheetVisualData(marker.role, marker.facing, "die", {
        durationMs: dieAnimMs,
        delayMs: 0,
        iterations: "1",
        fillMode: "forwards",
      });
      el.innerHTML = `<div class="unit-actor"><div class="unit-sprite-sheet" style="${spriteData.style}"><img class="unit-sprite-sheet-img" alt=""></div></div>`;
      const img = el.querySelector(".unit-sprite-sheet-img");
      img.alt = ROLE_DATA[marker.role]?.name || "";
      setImgSourceWithFallback(img, spriteData.srcCandidates || spriteData.src, getUnitBoardImgFallback(marker.role));
    } else {
      el.innerHTML = '<div class="unit-actor"><img class="corpse-fallback" alt=""></div>';
      const img = el.querySelector(".corpse-fallback");
      img.alt = ROLE_DATA[marker.role]?.name || "";
      setImgSourceWithFallback(img, UI_CLASS_IMG.dead, UI_CLASS_IMG.dead);
    }
    return el;
  }

  function getSpriteSourceSignature(src) {
    if (Array.isArray(src)) return src.join("|");
    return src || "";
  }

  function getSpriteRenderSignature(spriteSheetData) {
    if (!spriteSheetData) return "";
    return [
      spriteSheetData.state || "",
      spriteSheetData.rowIndex ?? "",
      spriteSheetData.durationMs ?? "",
      spriteSheetData.iterations || "",
      spriteSheetData.fillMode || "",
      spriteSheetData.steps ?? "",
    ].join("|");
  }

  function syncSpriteSheetNode(wrap, img, spriteSheetData, fallbackSrc) {
    if (!wrap || !img || !spriteSheetData) return;
    const styleSig = getSpriteRenderSignature(spriteSheetData);
    const srcValue = spriteSheetData.srcCandidates || spriteSheetData.src;
    const srcSig = getSpriteSourceSignature(srcValue);
    if (wrap.dataset.spriteStyleSig !== styleSig) {
      wrap.setAttribute("style", spriteSheetData.style || "");
      wrap.dataset.spriteStyleSig = styleSig;
    }
    if (img.dataset.spriteSrcSig !== srcSig) {
      setImgSourceWithFallback(img, srcValue, fallbackSrc);
      img.dataset.spriteSrcSig = srcSig;
    }
  }

  function syncUnitRenderFacing(el, unit, nextFacing = null) {
    if (!el || !unit) return;
    if (nextFacing) unit.renderFacing = nextFacing;
    el.dataset.facing = getRenderedFacing(unit);
    const actorEl = el.querySelector(".unit-actor");
    if (!actorEl) return;
    const spriteSheetData = getUnitSpriteSheetData(unit);
    if (spriteSheetData) {
      const wrap = actorEl.querySelector(".unit-sprite-sheet");
      const img = actorEl.querySelector(".unit-sprite-sheet-img");
      if (wrap && img) {
        syncSpriteSheetNode(wrap, img, spriteSheetData, getUnitBoardImgFallback(unit.role));
      }
      return;
    }
    const img = actorEl.querySelector(".unit-sprite");
    if (img) img.style.transform = `rotate(${getUnitFacingRotation(unit)}deg)`;
  }

  function updateUnitRenderEl(unit, active) {
    const role = ROLE_DATA[unit.role];
    const el = getOrCreateUnitRenderEl(unit);
    const spriteCfg = getUnitSpriteSheetConfig(unit.role);
    const boardScale = spriteCfg?.boardScale || null;
    const isActiveTurnUnit = !!(active && unit.id === active.id && !deploymentPhase);
    el.className = `unit${unit.isMob ? " is-mob" : ""}`;
    el.style.setProperty("--unit-accent", role.colorHex);
    applyBoardScaleToEl(el, boardScale);
    el.dataset.unitId = unit.id;
    el.dataset.facing = getRenderedFacing(unit);
    el.classList.toggle("selected", unit.id === selectedUnitId);
    el.classList.toggle("active-turn", isActiveTurnUnit);
    const baseOpacity = ROLE_DATA[unit.role]?.renderOpacity;
    if (unit.invisible) el.style.opacity = `${Math.min(baseOpacity ?? 1, 0.45)}`;
    else if (baseOpacity !== undefined) el.style.opacity = `${baseOpacity}`;
    else el.style.opacity = "";
    el.style.pointerEvents = "none";

    const actorEl = el.querySelector(".unit-actor");
    const spriteSheetData = getUnitSpriteSheetData(unit);
    if (spriteSheetData) {
      let wrap = actorEl.querySelector(".unit-sprite-sheet");
      let img = actorEl.querySelector(".unit-sprite-sheet-img");
      if (!wrap || !img) {
        actorEl.innerHTML = `<div class="unit-sprite-sheet"><img class="unit-sprite-sheet-img" alt="${role.name}"></div>`;
        wrap = actorEl.querySelector(".unit-sprite-sheet");
        img = actorEl.querySelector(".unit-sprite-sheet-img");
      }
      img.alt = role.name;
      syncSpriteSheetNode(wrap, img, spriteSheetData, getUnitBoardImgFallback(unit.role));
    } else {
      let img = actorEl.querySelector(".unit-sprite");
      if (!img) {
        actorEl.innerHTML = `<img class="unit-sprite" alt="${role.name}">`;
        img = actorEl.querySelector(".unit-sprite");
      }
      img.alt = role.name;
      img.style.transform = `rotate(${getUnitFacingRotation(unit)}deg)`;
      setImgSourceWithFallback(img, getUnitBoardImgSrc(unit.role), getUnitBoardImgFallback(unit.role));
    }

    const statusesEl = el.querySelector(".unit-statuses");
    statusesEl.innerHTML = getStatusChips(unit).map((chip) => `<span class="unit-status-chip">${chip}</span>`).join("");

    const nameEl = el.querySelector(".unit-name-tag");
    nameEl.style.setProperty("--unit-hp-pct", `${Math.round((Math.max(0, unit.hp) / unit.maxHp) * 100)}%`);
    nameEl.style.setProperty("--unit-hp-bar-color", unit.isMob ? "#f0a050" : "#f06070");
    el.querySelector(".unit-name-label").textContent = role.name;
    const hpTagEl = el.querySelector(".unit-hp-tag");
    hpTagEl.style.setProperty("--unit-hp-pct", `${Math.round((Math.max(0, unit.hp) / unit.maxHp) * 100)}%`);
    hpTagEl.style.setProperty("--unit-hp-bar-color", unit.isMob ? "#f0a050" : "#f06070");
    const hpFillEl = el.querySelector(".unit-hp-fill");
    if (hpFillEl) {
      hpFillEl.style.width = `${Math.round((Math.max(0, unit.hp) / Math.max(1, unit.maxHp)) * 100)}%`;
    }
    el.querySelector(".unit-hp-inline").textContent = `${unit.hp}/${unit.maxHp}`;

    const barsEl = el.querySelector(".unit-bars");
    barsEl.innerHTML = `<div class="unit-foot-meta"><span class="unit-foot-chip poker-chip">${unit.pokerHand || "Rien"}</span></div>`;

    return el;
  }

  function getStatusChips(unit) {
    const chips = [];
    const handDamage = getHandDamage(unit);
    if (handDamage > 0) chips.push(`⚔️${handDamage}`);
    if (hasNalfeinMarks(unit)) chips.push(`🔷${unit.manaMarks}`);
    if (unit.parryStacks > 0) chips.push(`🗡${unit.parryStacks}`);
    if (unit.tauntStacks > 0) chips.push(`🪝${unit.tauntStacks}`);
    if (unit.pendingKnockdown || unit.knockedDownThisTurn) chips.push("🫨");
    if (unit.pendingCollisionStun || unit.stunnedThisTurn) chips.push("💫");
    if (unit.slowNextRound > 0) chips.push("❄️");
    if (unit.shield > 0) chips.push(`🛡${unit.shield}`);
    if (unit.invisible) chips.push("👁");
    if (unit.eagleAuraTurns > 0) chips.push(`🦅${unit.eagleAuraTurns}`);
    if (unit.bleedDamage > 0) chips.push(`🩸${unit.bleedDamage}`);
    if (unit.poisons && unit.poisons.length) chips.push(`☠${unit.poisons.reduce((sum, value) => sum + value, 0)}`);
    return chips;
  }

  global.PentaRuntimeRenderHelpers = {
    animateUnitAlongScreenPath,
    animateUnitScreenMove,
    applyBoardScaleToEl,
    buildUnitScreenPathOffsets,
    createDeadMarkerEl,
    createUnitRenderEl,
    getFacingRotation,
    getOrCreateUnitRenderEl,
    getRenderedFacing,
    getScreenPathDistance,
    getSpriteSheetVisualData,
    getStatusChips,
    getUnitAnimationDurationMs,
    getUnitById,
    getUnitDisplayDamage,
    getUnitFacingRotation,
    getUnitSpriteSheetConfig,
    getUnitSpriteSheetData,
    getUnitSpriteSheetDelayMs,
    getUnitSpriteSheetPlayback,
    getUnitSpriteSheetRow,
    getUnitSpriteSheetState,
    scheduleUnitFootsteps,
    syncUnitRenderFacing,
    updateUnitRenderEl,
  };

  Object.assign(global, {
    animateUnitAlongScreenPath,
    animateUnitScreenMove,
    applyBoardScaleToEl,
    buildUnitScreenPathOffsets,
    createDeadMarkerEl,
    createUnitRenderEl,
    getFacingRotation,
    getOrCreateUnitRenderEl,
    getRenderedFacing,
    getScreenPathDistance,
    getSpriteSheetVisualData,
    getStatusChips,
    getUnitAnimationDurationMs,
    getUnitById,
    getUnitDisplayDamage,
    getUnitFacingRotation,
    getUnitSpriteSheetConfig,
    getUnitSpriteSheetData,
    getUnitSpriteSheetDelayMs,
    getUnitSpriteSheetPlayback,
    getUnitSpriteSheetRow,
    getUnitSpriteSheetState,
    scheduleUnitFootsteps,
    syncUnitRenderFacing,
    updateUnitRenderEl,
  });
})(window);
