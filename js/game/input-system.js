(function attachPentaInputSystem(global) {
  function createInputController({ dom }) {
    const board = dom?.board || document.getElementById("board");
    const boardScrollRef = dom?.boardScroll || document.getElementById("boardScroll");
    const heroListRef = dom?.heroList || document.getElementById("heroList");
    const mobListRef = dom?.mobList || document.getElementById("mobList");
    const topbarOrderRef = dom?.topbarOrder || document.getElementById("topbarOrder");
    const actionBoardRef = dom?.actionBoard || document.getElementById("actionBoard");
    const pivotEndBtnRef = dom?.pivotEndBtn || document.getElementById("pivotEndBtn");
    const propVisionBtnRef = dom?.propVisionBtn || document.getElementById("propVisionBtn");
    const legendControlRef = dom?.legendControl || document.getElementById("legendControl");
    const legendBtnRef = dom?.legendBtn || document.getElementById("legendBtn");
    const legendPanelRef = dom?.legendPanel || document.getElementById("legendPanel");
    const zoomControlRef = document.getElementById("zoomControl");
    const zoomPanelBtnRef = document.getElementById("zoomPanelBtn");
    const zoomOutBtnRef = dom?.zoomOutBtn || document.getElementById("zoomOutBtn");
    const zoomInBtnRef = dom?.zoomInBtn || document.getElementById("zoomInBtn");
    const zoomLevelLabelRef = dom?.zoomLevelLabel || document.getElementById("zoomLevelLabel");
    const combatResCloseRef = dom?.combatResClose || document.getElementById("combatResClose");
    const combatResOverlayRef = dom?.combatResOverlay || document.getElementById("combatResOverlay");
    const actionBoardResizeCorners = [...document.querySelectorAll(".action-board-resize-corner")];
    let initialized = false;

    function updateZoomControls() {
      const total = Array.isArray(CELL_SIZES) ? CELL_SIZES.length : 0;
      const current = Math.max(0, Math.min(total - 1, Number(cellSizeIdx) || 0));
      if (zoomLevelLabelRef) {
        zoomLevelLabelRef.textContent = total ? `Zoom ${current + 1}/${total}` : "Zoom";
      }
      if (zoomPanelBtnRef) {
        zoomPanelBtnRef.title = total ? `Zoom ${current + 1}/${total}` : "Zoom";
        zoomPanelBtnRef.setAttribute("aria-label", total ? `Zoom ${current + 1}/${total}` : "Zoom");
      }
      if (zoomOutBtnRef) zoomOutBtnRef.disabled = current <= 0;
      if (zoomInBtnRef) zoomInBtnRef.disabled = total ? current >= total - 1 : true;
    }

    function adjustBoardZoom(dir, clientX = null, clientY = null) {
      const nextIdx = (Number(cellSizeIdx) || 0) + dir;
      const changed = setBoardZoom(nextIdx, clientX, clientY);
      updateZoomControls();
      return changed;
    }

    function primeRuntimeShell() {
      if (global.__pentaRuntimeShellBootPromise) {
        return global.__pentaRuntimeShellBootPromise;
      }

      applyHeroCardSpellTooltips();
      updatePropVisionUI();
      applyActionBoardLayout(loadActionBoardLayout(), { persist: false });
      applyBoardCSS();
      createBoard();

      global.__pentaRuntimeShellBootPromise = Promise.resolve()
        .then(() => tryAutoLoadChunk())
        .catch((error) => {
          console.error("[PENTA] Runtime shell preload failed", error);
          return false;
        });

      return global.__pentaRuntimeShellBootPromise;
    }

    async function handleCellClick(x, y) {
      if (!gameStarted || isAnimating || mobsActing) return;
      if (deploymentPhase) {
        const clicked = getUnitAt(x, y);
        if (clicked) {
          selectedUnitId = clicked.id;
          renderSpellPanel();
          renderBoard();
          renderHeroList();
          updateTopbar();
          return;
        }
        const selectedHero = units.find((unit) => unit.id === selectedUnitId && unit.team === "HERO");
        if (!selectedHero || !isDeploymentCell(x, y) || isWall(x, y) || isOccupied(x, y)) return;
        selectedHero.x = x;
        selectedHero.y = y;
        selectedHero.turnStartX = x;
        selectedHero.turnStartY = y;
        selectedHero.exploredCells = new Set([`${x},${y}`]);
        addLog(`${ROLE_DATA[selectedHero.role].name} est placé en (${x},${y}).`);
        renderBoard();
        renderHeroList();
        renderSpellPanel();
        updateTopbar();
        return;
      }

      const active = getActiveUnit();
      if (!active || active.isMob) return;
      const clicked = getUnitAt(x, y);

      if (selectedSpellIndex !== null) {
        const spell = getSpellList(active)[selectedSpellIndex];
        if (spell) {
          if (spell.key === "fire_burst") {
            castSpell(active, spell, active.x, active.y);
            renderBoard();
            renderSpellPanel();
            renderHeroList();
            return;
          }
          const preview = buildSpellPreviewCells(active, spell);
          const isLaunchCell = (preview.launch || []).some((cell) => cell.x === x && cell.y === y);
          if (!isLaunchCell) {
            selectedSpellIndex = null;
            hoveredSpellCell = null;
            renderBoard();
            renderSpellPanel();
            renderHeroList();
            return;
          }
          castSpell(active, spell, x, y);
        }
        renderBoard();
        renderSpellPanel();
        renderHeroList();
        return;
      }

      const facingChoice = getFacingChoiceForCell(active, x, y);
      if (active.freeFacingAfterMove && facingChoice && (active.moveLeft === 0 || clicked || isWall(x, y))) {
        active.facing = facingChoice.facing;
        active.freeFacingAfterMove = false;
        selectedSpellIndex = null;
        addLog(`${ROLE_DATA[active.role].name} se tourne vers ${facingChoice.facing}.`);
        renderBoard();
        renderHeroList();
        renderSpellPanel();
        updateTopbar();
        return;
      }

      if (clicked) {
        selectedUnitId = clicked.id;
        renderSpellPanel();
        renderBoard();
        return;
      }
      if (isWall(x, y)) return;
      const reachable = getReachable(active);
      const key = `${x},${y}`;
      if (!reachable.has(key)) return;
      const path = findPath(active, x, y);
      if (!path) return;
      addLog(`${ROLE_DATA[active.role].name} → (${x},${y})`);
      await moveAlongPath(active, path);
      renderBoard();
      renderHeroList();
    }

    function bindRuntimeEvents() {
      document.addEventListener("click", () => unlockMusic(), { once: true });
      document.addEventListener("keydown", () => unlockMusic(), { once: true });

      document.getElementById("goRestartBtn")?.addEventListener("click", () => {
        returnToLobby("defeat");
      });

      combatResCloseRef?.addEventListener("click", () => closeCombatResurrection());
      combatResOverlayRef?.addEventListener("click", (event) => {
        if (event.target === combatResOverlayRef) closeCombatResurrection();
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && combatResOverlayRef?.classList.contains("visible")) {
          closeCombatResurrection();
        }
      });

      document.getElementById("healContinueBtn")?.addEventListener("click", () => {
        document.getElementById("healScreen")?.classList.remove("visible");
        showWaveAnnounce(waveNumber + 1, () => nextWave());
      });

      pivotEndBtnRef?.addEventListener("click", endTurn);
      propVisionBtnRef?.addEventListener("click", () => togglePropBlockedVision());
      legendBtnRef?.addEventListener("click", (event) => {
        event.stopPropagation();
        legendControlRef?.classList.toggle("open");
      });
      legendPanelRef?.addEventListener("click", (event) => event.stopPropagation());
      zoomPanelBtnRef?.addEventListener("click", (event) => {
        event.stopPropagation();
        zoomControlRef?.classList.toggle("open");
      });
      zoomOutBtnRef?.addEventListener("click", () => adjustBoardZoom(-1));
      zoomInBtnRef?.addEventListener("click", () => adjustBoardZoom(1));
      document.addEventListener("click", (event) => {
        if (!legendControlRef?.contains(event.target)) {
          legendControlRef?.classList.remove("open");
        }
        if (!zoomControlRef?.contains(event.target)) {
          zoomControlRef?.classList.remove("open");
        }
      });

      board?.addEventListener("mouseleave", () => {
        setHoveredUnit(null);
        setHoveredSpellCell(null, null);
      });
      board?.addEventListener("mousemove", (event) => {
        const pointed = getBoardPointerCell(event.clientX, event.clientY);
        if (pointed) {
          const hoveredUnit = getUnitAt(pointed.x, pointed.y);
          setHoveredUnit(hoveredUnit?.id || null);
          setHoveredSpellCell(pointed.x, pointed.y);
        } else {
          setHoveredUnit(null);
          setHoveredSpellCell(null, null);
        }
      });
      board?.addEventListener("click", (event) => {
        const pointed = getBoardPointerCell(event.clientX, event.clientY);
        if (!pointed) return;
        if (Date.now() < suppressBoardClickUntil) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        handleCellClick(pointed.x, pointed.y);
      }, true);

      heroListRef?.addEventListener("mouseleave", () => setHoveredUnit(null));
      mobListRef?.addEventListener("mouseleave", () => setHoveredUnit(null));
      topbarOrderRef?.addEventListener("mouseleave", () => {
        if (hoveredTopbarUnitId === null) return;
        hoveredTopbarUnitId = null;
        hoveredActionBoardIndex = null;
        renderSpellPanel();
      });

      actionBoardRef?.addEventListener("pointerdown", beginActionBoardMove);
      actionBoardRef?.addEventListener("mousedown", (event) => {
        if (event.button === 1) {
          event.preventDefault();
          event.stopPropagation();
        }
      });
      actionBoardRef?.addEventListener("auxclick", (event) => {
        if (event.button === 1) {
          event.preventDefault();
          event.stopPropagation();
        }
      });
      actionBoardResizeCorners.forEach((corner) => corner.addEventListener("pointerdown", beginActionBoardResize));
      global.addEventListener("pointermove", updateActionBoardGesture);
      global.addEventListener("pointerup", endActionBoardGesture);
      global.addEventListener("pointercancel", endActionBoardGesture);
      global.addEventListener("resize", () => {
        applyActionBoardLayout(getCurrentActionBoardLayout(), { persist: true });
      });

      boardScrollRef?.addEventListener("pointerdown", beginBoardCameraPan);
      boardScrollRef?.addEventListener("pointermove", updateBoardCameraPan);
      boardScrollRef?.addEventListener("pointerup", endBoardCameraPan);
      boardScrollRef?.addEventListener("pointercancel", endBoardCameraPan);
      boardScrollRef?.addEventListener("mousedown", (event) => {
        if (event.button === 1) event.preventDefault();
      });
      boardScrollRef?.addEventListener("auxclick", (event) => {
        if (event.button === 1) event.preventDefault();
      });
      boardScrollRef?.addEventListener("wheel", (event) => {
        if (!event.deltaY) return;
        event.preventDefault();
        const dir = event.deltaY < 0 ? 1 : -1;
        adjustBoardZoom(dir, event.clientX, event.clientY);
      }, { passive: false });

      document.addEventListener("keydown", (event) => {
        const tag = event.target?.tagName || "";
        const isFormField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
        if (!isFormField && (event.code === "Minus" || event.code === "NumpadSubtract")) {
          event.preventDefault();
          adjustBoardZoom(-1);
          return;
        }
        if (!isFormField && (event.code === "Equal" || event.code === "NumpadAdd")) {
          event.preventDefault();
          adjustBoardZoom(1);
          return;
        }
        if (event.key === "p" || event.key === "P") {
          if (!isFormField) {
            event.preventDefault();
            togglePropBlockedVision();
            return;
          }
        }
        if (!gameStarted || mobsActing) return;
        const active = getFocusedHero();
        if (!active || active.isMob) return;
        const facingByKey = { ArrowUp: "↑", ArrowRight: "→", ArrowDown: "↓", ArrowLeft: "←" };
        if (deploymentPhase) {
          if (facingByKey[event.key]) {
            event.preventDefault();
            pivotActiveHero(facingByKey[event.key]);
            return;
          }
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            endTurn();
          }
          return;
        }
        if (facingByKey[event.key]) {
          event.preventDefault();
          pivotActiveHero(facingByKey[event.key]);
          return;
        }
        const abilityIndexByCode = { KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3 };
        if (abilityIndexByCode[event.code] !== undefined) {
          const idx = abilityIndexByCode[event.code];
          const spell = getSpellList(active)[idx];
          if (!spell || !canUseSpell(active, spell)) return;
          event.preventDefault();
          hoveredSpellCell = null;
          selectedSpellIndex = selectedSpellIndex === idx ? null : idx;
          updateTopbar();
          renderBoard();
          renderSpellPanel();
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          endTurn();
        }
      });
    }

    function init() {
      if (initialized) return;
      initialized = true;
      global.handleCellClick = handleCellClick;
      global.gmKillOneMob = gmKillOneMob;
      global.__pentaInputSystemInitialized = true;
      global.__pentaPrimeRuntimeShell = primeRuntimeShell;
      bindRuntimeEvents();
      updateZoomControls();
    }

    return {
      gmKillOneMob,
      handleCellClick,
      init,
      primeRuntimeShell,
    };
  }

  global.PentaInputSystem = {
    createInputController,
  };
})(window);
