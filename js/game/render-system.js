(function attachPentaRenderSystem(global) {
  function createRenderSystemController({ bridge }) {
    if (!bridge) {
      return {
        renderBoard() {},
        showHandPopups() {},
        showTurnSplash() {},
      };
    }

    function getState() {
      return bridge.getState?.() || {};
    }

    function clearBoardCells(liveUnitIds, liveDeadMarkerIds) {
      bridge.getBoardCells?.().forEach((cell) => {
        cell.classList.remove(
          "highlight",
          "move",
          "hover-move",
          "hover-facing",
          "facing-choice",
          "spell-range",
          "target",
          "dash-preview",
          "impact-preview",
          "zone-preview",
          "aoe",
          "deploy-zone",
          "deploy-target",
          "prop-blocked",
          "active-unit-cell",
          "selected-unit-cell",
          "mob-occupied",
          "mob-active-occupied",
          "fire-zone-preview",
          "ice-zone-preview",
          "overlay-cluster",
          "overlay-join-n",
          "overlay-join-s",
          "overlay-join-e",
          "overlay-join-w"
        );

        [...cell.children].forEach((child) => {
          if (child.classList.contains("wall-img")) return;
          if (child.classList.contains("unit")) {
            const unitId = child.dataset.unitId;
            if (unitId && liveUnitIds.has(unitId)) return;
          }
          if (child.classList.contains("corpse")) {
            const deadMarkerId = child.dataset.deadMarkerId;
            if (deadMarkerId && liveDeadMarkerIds.has(deadMarkerId)) return;
          }
          child.remove();
        });
      });
    }

    function applyConnectedOverlay(cells, className) {
      const uniqueCells = [...new Map((cells || []).map((cell) => [`${cell.x},${cell.y}`, cell])).values()];
      const keySet = new Set(uniqueCells.map((cell) => `${cell.x},${cell.y}`));
      uniqueCells.forEach(({ x, y }) => {
        const cell = bridge.getCell?.(x, y);
        if (!cell) return;
        cell.classList.add(className, "overlay-cluster");
        if (keySet.has(`${x},${y - 1}`)) cell.classList.add("overlay-join-n");
        if (keySet.has(`${x},${y + 1}`)) cell.classList.add("overlay-join-s");
        if (keySet.has(`${x + 1},${y}`)) cell.classList.add("overlay-join-e");
        if (keySet.has(`${x - 1},${y}`)) cell.classList.add("overlay-join-w");
      });
    }

    function applyFlatOverlay(cells, className) {
      const uniqueCells = [...new Map((cells || []).map((cell) => [`${cell.x},${cell.y}`, cell])).values()];
      uniqueCells.forEach(({ x, y }) => {
        const cell = bridge.getCell?.(x, y);
        if (!cell) return;
        cell.classList.add(className);
      });
    }

    function renderMapObjects(ctx) {
      (ctx.waveSpawnPlans || []).filter((plan) => plan.hinted && !plan.spawned).forEach((plan) => {
        const cell = bridge.getCell?.(plan.hintX, plan.hintY);
        if (!cell) return;
        const hint = document.createElement("div");
        hint.className = "map-object hint";
        hint.innerHTML = `<img src="${bridge.getMapObjectImgSrc?.("hint") || ""}" alt="">`;
        bridge.applyImgFallback?.(hint.querySelector("img"), bridge.getPickupHintSrc?.());
        cell.appendChild(hint);
      });

      (ctx.mapObjects || []).forEach((obj) => {
        const cell = bridge.getCell?.(obj.x, obj.y);
        if (!cell) return;

        if (obj.kind === "crevasse") {
          const el = document.createElement("div");
          const isHorizontal = obj.orientation === "h";
          el.className = `map-object crevasse ${isHorizontal ? "is-horizontal" : "is-vertical"}`;
          el.innerHTML = `<img src="${bridge.getMapObjectImgSrc?.("crevasse") || ""}" alt="">`;
          const img = el.querySelector("img");
          if (isHorizontal) img.style.transform = "rotate(90deg)";
          bridge.applyImgFallback?.(img, bridge.getPickupHintSrc?.());
          cell.appendChild(el);
          return;
        }

        const el = document.createElement("div");
        el.className = `map-object ${obj.type}`;
        el.innerHTML = `<img src="${bridge.getMapObjectImgSrc?.(obj.type) || ""}" alt="">`;
        bridge.applyImgFallback?.(el.querySelector("img"), bridge.getPickupHintSrc?.());
        cell.appendChild(el);
      });
    }

    function renderDeadMarkers(ctx) {
      const filteredMarkers = (ctx.deadMarkers || []).filter((marker) => marker.expiresAt > Date.now());
      bridge.setDeadMarkers?.(filteredMarkers);
      const deadMarkerEls = bridge.getDeadMarkerEls?.();

      filteredMarkers.forEach((marker) => {
        const cell = bridge.getCell?.(marker.x, marker.y);
        if (!cell) return;
        let corpse = deadMarkerEls?.get(marker.id);
        if (!corpse) {
          corpse = bridge.createDeadMarkerEl?.(marker);
          deadMarkerEls?.set(marker.id, corpse);
        }
        if (corpse) {
          if (corpse.parentNode !== cell) cell.appendChild(corpse);
        }
      });
    }

    function renderUnits(ctx, active, liveUnitIds, liveDeadMarkerIds) {
      const unitRenderEls = bridge.getUnitRenderEls?.();
      const deadMarkerEls = bridge.getDeadMarkerEls?.();

      (ctx.units || []).forEach((unit) => {
        const cell = bridge.getCell?.(unit.x, unit.y);
        if (!cell) return;
        if (unit.invisible && unit.isMob) {
          const hiddenEl = unitRenderEls?.get(unit.id);
          if (hiddenEl) hiddenEl.remove();
          return;
        }

        const existingEl = unitRenderEls?.get(unit.id) || null;
        const previousRect = existingEl && existingEl.isConnected ? existingEl.getBoundingClientRect() : null;
        const el = bridge.updateUnitRenderEl?.(unit, active);
        if (!el) return;
        if (el.parentNode !== cell) cell.appendChild(el);

        if (unit.pendingScreenPath) {
          const pathPoints = bridge.buildUnitScreenPathOffsets?.(unit.pendingScreenPath) || [];
          const pathPromise = bridge.animateUnitAlongScreenPath?.(
            el,
            pathPoints,
            unit.pendingScreenPathSpeed,
            unit.pendingScreenPathFacings || [],
            (nextFacing) => bridge.syncUnitRenderFacing?.(el, unit, nextFacing)
          );
          const resolveMotion = unit.pendingScreenPathResolve;
          unit.pendingScreenPath = null;
          unit.pendingScreenPathResolve = null;
          unit.pendingScreenPathSpeed = null;
          unit.pendingScreenPathFacings = null;
          pathPromise?.then?.((durationMs) => {
            if (resolveMotion) resolveMotion(durationMs);
          });
        } else if (previousRect && !el._unitMotionRaf) {
          bridge.animateUnitScreenMove?.(el, previousRect);
        }
      });

      unitRenderEls?.forEach((el, id) => {
        if (liveUnitIds.has(id)) return;
        el.remove();
        unitRenderEls.delete(id);
      });

      deadMarkerEls?.forEach((el, id) => {
        if (liveDeadMarkerIds.has(id)) return;
        el.remove();
        deadMarkerEls.delete(id);
      });
    }

    function renderHitEffects(ctx) {
      const now = Date.now();
      const filteredVfx = (ctx.activeHitVfx || []).filter((vfx) => vfx.expiresAt > now);
      bridge.setActiveHitVfx?.(filteredVfx);
      if (filteredVfx.length && !hitVfxRaf) {
        hitVfxRaf = requestAnimationFrame(() => {
          hitVfxRaf = 0;
          renderBoard();
        });
      }

      filteredVfx.forEach((vfx) => {
        const cell = bridge.getCell?.(vfx.x, vfx.y);
        if (!cell) return;
        const age = Math.max(0, now - (vfx.startedAt || now));
        const frameCount = Math.max(1, vfx.frameCount || 15);
        const frameDurationMs = Math.max(1, vfx.frameDurationMs || 50);
        const frame = Math.min(frameCount, Math.floor(age / frameDurationMs) + 1);
        const progress = frameCount <= 1 ? 1 : (frame - 1) / (frameCount - 1);
        const src = bridge.getHitVfxFrameSrc?.(vfx, frame);
        if (!src) return;
        const el = document.createElement("div");
        el.className = "hit-vfx";
        el.innerHTML = `<img src="${src}" alt="">`;
        const img = el.querySelector("img");
        if (img) {
          const scale = 0.55 + (progress * 0.75);
          img.style.transform = `scale(${scale})`;
        }
        cell.appendChild(el);
      });
    }

    function scheduleTileVfxRerender() {
      if (tileVfxRaf) return;
      tileVfxRaf = requestAnimationFrame(() => {
        tileVfxRaf = 0;
        renderBoard();
      });
    }

    function renderTileEffects(ctx) {
      const now = Date.now();
      const filteredVfx = (ctx.activeTileVfx || []).filter((vfx) => vfx.expiresAt > now);
      bridge.setActiveTileVfx?.(filteredVfx);
      if (filteredVfx.length) scheduleTileVfxRerender();

      filteredVfx.forEach((vfx) => {
        const cell = bridge.getCell?.(vfx.x, vfx.y);
        if (!cell) return;
        const age = Math.max(0, now - (vfx.startedAt || now));
        const frameCount = Math.max(1, vfx.frameCount || 1);
        const frameDurationMs = Math.max(1, vfx.frameDurationMs || 100);
        const animDurationMs = frameCount * frameDurationMs;
        const holdDurationMs = Math.max(0, vfx.holdDurationMs || 0);
        const flashDurationMs = Math.max(0, vfx.flashDurationMs || 0);
        const flashStartsAt = animDurationMs + holdDurationMs;
        const isFlash = age >= flashStartsAt && age < flashStartsAt + flashDurationMs;
        const frame = age >= animDurationMs
          ? frameCount
          : Math.min(frameCount, Math.floor(age / frameDurationMs) + 1);
        const src = bridge.getTileVfxFrameSrc?.(vfx, frame);
        if (!src) return;

        const el = document.createElement("div");
        el.className = `tile-vfx tile-vfx-${vfx.type || "generic"}${isFlash ? " tile-vfx-flash" : ""}`;
        el.innerHTML = `<img src="${src}" alt="">`;
        cell.appendChild(el);
      });
    }

    function renderInteractionOverlays(ctx, active) {
      if (!ctx.gameStarted || !active) return;

      const hovered = ctx.hoveredUnitId ? (ctx.units || []).find((unit) => unit.id === ctx.hoveredUnitId) : null;
      if (hovered) {
        const reachable = bridge.getReachable?.(hovered);
        const hoverCells = [];
        reachable?.forEach?.((_, key) => {
          const parts = String(key).split(",");
          hoverCells.push({ x: Number(parts[0]), y: Number(parts[1]) });
        });
        applyConnectedOverlay(hoverCells, "hover-move");
        const facingCell = bridge.getFacingCell?.(hovered);
        if (facingCell) {
          const cell = bridge.getCell?.(facingCell.x, facingCell.y);
          if (cell) cell.classList.add("hover-facing");
        }
      }

      (ctx.units || []).forEach((unit) => {
        const cell = bridge.getCell?.(unit.x, unit.y);
        if (!cell || unit.invisible) return;
        if (unit.isMob && unit.hp > 0) cell.classList.add("mob-occupied");
        if (unit.isMob && unit.hp > 0 && !ctx.deploymentPhase && active && unit.id === active.id) {
          cell.classList.add("mob-active-occupied");
        }
        if (unit.id === ctx.selectedUnitId) cell.classList.add("selected-unit-cell", "highlight");
        if (!ctx.deploymentPhase && unit.id === active.id) cell.classList.add("active-unit-cell");
      });

      if (ctx.deploymentPhase && active.team === "HERO") {
        applyConnectedOverlay((bridge.getDeploymentCells?.() || []).filter(({ x, y }) => !bridge.isOccupied?.(x, y)), "deploy-target");
        return;
      }

      if (ctx.selectedSpellIndex !== null && active.team === "HERO") {
        const spell = bridge.getSpellList?.(active)?.[ctx.selectedSpellIndex];
        if (!spell) return;

        const preview = bridge.buildSpellPreviewCells?.(active, spell) || {};
        applyConnectedOverlay(preview.launch || [], "spell-range");
        applyConnectedOverlay(preview.move || [], "dash-preview");
        applyConnectedOverlay(preview.impact || [], "impact-preview");
        if (spell.key === "ice_bolt") applyFlatOverlay(preview.zone || [], "zone-preview");
        else applyConnectedOverlay(preview.zone || [], "zone-preview");
        if (spell.key === "mob_bushfire") applyConnectedOverlay(preview.zone || [], "fire-zone-preview");
        if (spell.key === "ice_glyph") applyConnectedOverlay(preview.zone || [], "ice-zone-preview");
        (preview.impact || []).forEach(({ x, y }) => {
          const target = bridge.getUnitAt?.(x, y);
          const cell = bridge.getCell?.(x, y);
          if (!target || !cell) return;
          const previewDamage = bridge.getHoverDamagePreview?.(active, spell, target);
          if (previewDamage === null || previewDamage === undefined) return;
          const label = document.createElement("div");
          label.className = "cell-dmg-preview";
          label.textContent = `-${previewDamage}`;
          cell.appendChild(label);
        });
        if (spell.key === "circle_kick" && ctx.hoveredSpellCell) {
          const aimCell = bridge.getFacingChoiceForCell?.(active, ctx.hoveredSpellCell.x, ctx.hoveredSpellCell.y);
          if (aimCell) {
            const cell = bridge.getCell?.(aimCell.x, aimCell.y);
            if (cell) cell.classList.add("hover-facing");
          }
        }
        return;
      }

      if (active.team === "HERO") {
        const reachable = bridge.getReachable?.(active);
        const reachableCells = [];
        reachable?.forEach?.((_, key) => {
          const parts = String(key).split(",");
          reachableCells.push({ x: Number(parts[0]), y: Number(parts[1]) });
        });
        applyConnectedOverlay(reachableCells, "move");
        if (active.freeFacingAfterMove) {
          (bridge.getFacingChoiceCells?.(active) || []).forEach(({ x, y }) => {
            const cell = bridge.getCell?.(x, y);
            if (cell) cell.classList.add("facing-choice");
          });
        }
      }
    }

    function renderBoard() {
      const ctx = getState();
      const active = bridge.getFocusedHero?.();
      const liveUnitIds = new Set((ctx.units || []).map((unit) => unit.id));
      const liveDeadMarkerIds = new Set((ctx.deadMarkers || []).map((marker) => marker.id));

      bridge.renderBoardCanvas?.();
      clearBoardCells(liveUnitIds, liveDeadMarkerIds);

      if (ctx.showPropBlockedTiles) {
        (ctx.activeChunkBlockedCells || new Set()).forEach((key) => {
          const parts = String(key).split(",");
          const cell = bridge.getCell?.(Number(parts[0]), Number(parts[1]));
          if (cell) cell.classList.add("prop-blocked");
        });
      }

      if (ctx.deploymentPhase) {
        (bridge.getDeploymentCells?.() || []).forEach(({ x, y }) => {
          const cell = bridge.getCell?.(x, y);
          if (cell) cell.classList.add("deploy-zone");
        });
      }

      (ctx.iceZones || []).forEach((zone) => {
        const cell = bridge.getCell?.(zone.x, zone.y);
        if (!cell) return;
        cell.classList.add("aoe");
        if (zone.kind === "glyph") {
          cell.classList.add("zone-preview");
          if (zone.visual === "fire") cell.classList.add("fire-zone-preview");
          if (zone.visual === "ice") cell.classList.add("ice-zone-preview");
        }
      });

      renderMapObjects(ctx);
      renderDeadMarkers(ctx);
      renderUnits(ctx, active, liveUnitIds, liveDeadMarkerIds);
      renderTileEffects(ctx);
      renderHitEffects(ctx);
      renderInteractionOverlays(ctx, active);

      bridge.updateTopbar?.();
    }

    function showHandPopups() {
      const ctx = getState();
      (ctx.units || []).filter((unit) => unit.team === "HERO").forEach((unit) => {
        const cell = bridge.getCell?.(unit.x, unit.y);
        if (!cell || !unit.pokerHand || unit.pokerHand === "Rien") return;
        const banner = document.createElement("div");
        banner.className = "hand-banner";
        banner.textContent = unit.pokerHand;
        cell.appendChild(banner);
        setTimeout(() => banner.remove(), 3800);
      });
    }

    function showTurnSplash(unit) {
      if (!unit) return;
      document.querySelector(".turn-splash")?.remove();
      const cellSize = bridge.getCellSize?.();
      const size = Math.round(cellSize * 4.5);
      const splash = document.createElement("div");
      splash.className = "turn-splash";

      const hand = document.createElement("div");
      hand.className = "turn-splash-hand";
      hand.textContent = unit.pokerHand || "Rien";
      hand.style.fontSize = bridge.getPokerSplashSize?.(unit.pokerHand || "Rien");
      splash.appendChild(hand);

      const portrait = document.createElement("div");
      portrait.className = "turn-splash-portrait";
      portrait.style.width = `${size}px`;
      portrait.style.height = `${size}px`;
      const img = document.createElement("img");
      img.src = bridge.getUnitImgSrc?.(unit.role) || "";
      img.alt = unit.role;
      bridge.applyImgFallback?.(img, bridge.getUnitImgFallback?.(unit.role));
      portrait.appendChild(img);
      splash.appendChild(portrait);

      document.body.appendChild(splash);
      try {
        bridge.playAudio?.(`${bridge.getSoundBase?.()}/tour.wav`, 0.08);
      } catch (_) {}
      setTimeout(() => splash.remove(), 2000);
    }

    return {
      renderBoard,
      showHandPopups,
      showTurnSplash,
    };
  }

  global.PentaRenderSystem = {
    createRenderSystemController,
  };
})(window);
    let tileVfxRaf = 0;
    let hitVfxRaf = 0;
