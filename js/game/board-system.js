(function attachPentaBoardSystem(global) {
  function createBoardSystemController({ dom, bridge }) {
    const boardEl = dom?.board;
    const boardBg = dom?.boardBg;
    const boardScroll = dom?.boardScroll;
    const state = bridge?.state;

    if (!bridge || !state || !boardEl || !boardScroll) {
      return {
        beginBoardCameraPan() {},
        centerBoardCamera() {},
        createBoard() {},
        endBoardCameraPan() {},
        findBestSpawnCell() { return null; },
        findPath() { return null; },
        getCS() { return 48; },
        getCell() { return null; },
        getFacingCell() { return null; },
        getFacingChoiceCells() { return []; },
        getFacingChoiceForCell() { return null; },
        getHeroSpawnPoints() { return []; },
        getReachable() { return new Map(); },
        getUnitAt() { return null; },
        isOccupied() { return false; },
        isWall() { return false; },
        moveAlongPath() { return Promise.resolve(); },
        neighbors() { return []; },
        setBoardZoom() { return false; },
        togglePropBlockedVision() {},
        updateBoardCameraPan() {},
      };
    }

    function getCS() {
      const sizes = bridge.getCellSizes?.() || [];
      const idx = bridge.getCellSizeIndex?.() ?? 0;
      return sizes[idx] || sizes[0] || 48;
    }

    function getBoardSize() {
      return bridge.getBoardSize?.() || { width: 0, height: 0 };
    }

    function inBounds(x, y) {
      if (typeof bridge.inBounds === "function") {
        return bridge.inBounds(x, y);
      }
      const { width, height } = getBoardSize();
      return x >= 0 && x < width && y >= 0 && y < height;
    }

    function getCell(x, y) {
      return boardEl.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
    }

    function getUnitAt(x, y) {
      return (state.units || []).find((unit) => unit.x === x && unit.y === y) || null;
    }

    function isWall(x, y) {
      return !!(
        bridge.isDynamicWall?.(x, y)
        || bridge.isChunkMoveBlocked?.(x, y)
        || bridge.isTerrainWalkBlocked?.(x, y)
      );
    }

    function isOccupied(x, y) {
      return !!getUnitAt(x, y) || isWall(x, y);
    }

    function neighbors(x, y) {
      return [
        { x: x + 1, y },
        { x: x - 1, y },
        { x, y: y + 1 },
        { x, y: y - 1 },
      ].filter((point) => inBounds(point.x, point.y));
    }

    function getFacingCell(unit) {
      if (!unit) return null;
      const dir = bridge.facingToDir?.(unit.facing) || { dx: 0, dy: -1 };
      const x = unit.x + dir.dx;
      const y = unit.y + dir.dy;
      return inBounds(x, y) ? { x, y } : null;
    }

    function getFacingChoiceCells(unit) {
      if (!unit) return [];
      return [
        { x: unit.x, y: unit.y - 1, facing: "↑" },
        { x: unit.x + 1, y: unit.y, facing: "→" },
        { x: unit.x, y: unit.y + 1, facing: "↓" },
        { x: unit.x - 1, y: unit.y, facing: "←" },
      ].filter((cell) => inBounds(cell.x, cell.y));
    }

    function getFacingChoiceForCell(unit, x, y) {
      return getFacingChoiceCells(unit).find((cell) => cell.x === x && cell.y === y) || null;
    }

    function refreshUi() {
      bridge.renderBoard?.();
      bridge.renderHeroList?.();
      bridge.renderMobList?.();
      bridge.renderSpellPanel?.();
      bridge.updateTopbar?.();
      bridge.syncAppState?.();
    }

    function getTileHeight(x, y) {
      return bridge.getTileHeight?.(x, y) ?? 0;
    }

    function getIceMoveCost(x, y) {
      return (state.iceZones || []).some((zone) => zone.x === x && zone.y === y) ? 1 : 0;
    }

    function getPathStepMoveCost(fromX, fromY, toX, toY) {
      const fromHeight = getTileHeight(fromX, fromY);
      const toHeight = getTileHeight(toX, toY);
      const climb = Math.max(0, toHeight - fromHeight);
      if (climb >= 3) return Infinity;
      const baseCost = climb >= 2 ? 2 : 1;
      return baseCost + getIceMoveCost(toX, toY);
    }

    function getMoveAnimProfile(path) {
      const threshold = global.UNIT_RUN_ANIM_THRESHOLD || 3;
      const baseSpeed = bridge.getUnitMoveSpeed?.() || global.UNIT_MOVE_SPEED_PX_PER_S || 200;
      const runSpeed = global.UNIT_RUN_SPEED_PX_PER_S || 275;
      const isRun = Array.isArray(path) && path.length >= threshold;
      return {
        state: isRun ? "run" : "walk",
        speed: isRun ? runSpeed : baseSpeed,
      };
    }

    function setBoardZoom(nextIdx, clientX = null, clientY = null) {
      const sizes = bridge.getCellSizes?.() || [];
      const clamped = Math.max(0, Math.min(sizes.length - 1, nextIdx));
      if (clamped === (bridge.getCellSizeIndex?.() ?? 0)) return false;

      const prevSize = getCS();
      const rect = boardScroll.getBoundingClientRect();
      const hasPointer = clientX !== null && clientY !== null;
      const anchorX = hasPointer ? (clientX - rect.left) : rect.width / 2;
      const anchorY = hasPointer ? (clientY - rect.top) : rect.height / 2;
      const worldX = boardScroll.scrollLeft + anchorX;
      const worldY = boardScroll.scrollTop + anchorY;

      bridge.setCellSizeIndex?.(clamped);
      bridge.applyBoardCSS?.();
      bridge.updateWallSpritesSize?.();
      bridge.renderBoard?.();

      const ratio = getCS() / prevSize;
      boardScroll.scrollLeft = Math.max(0, worldX * ratio - anchorX);
      boardScroll.scrollTop = Math.max(0, worldY * ratio - anchorY);
      bridge.syncAppState?.();
      return true;
    }

    function centerBoardCamera() {
      if (!boardScroll || !boardBg) return;
      boardScroll.scrollLeft = Math.max(0, (boardBg.offsetWidth - boardScroll.clientWidth) / 2);
      boardScroll.scrollTop = Math.max(0, (boardBg.offsetHeight - boardScroll.clientHeight) / 2);
      bridge.syncAppState?.();
    }

    function beginBoardCameraPan(event) {
      if (event.button !== 0 && event.button !== 1) return;
      const interactiveTarget = event.target?.closest?.(".cell, .unit, .topbar-btn, button, input, select, textarea, .spell, .hero-card");
      if (event.button === 0 && interactiveTarget) return;
      event.preventDefault();
      bridge.setBoardCameraPan?.({
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        scrollLeft: boardScroll.scrollLeft,
        scrollTop: boardScroll.scrollTop,
        moved: false,
      });
      boardScroll.classList.add("camera-panning");
      boardScroll.setPointerCapture?.(event.pointerId);
      bridge.syncAppState?.();
    }

    function updateBoardCameraPan(event) {
      const cameraPan = bridge.getBoardCameraPan?.();
      if (!cameraPan || cameraPan.pointerId !== event.pointerId) return;
      const dx = event.clientX - cameraPan.startX;
      const dy = event.clientY - cameraPan.startY;
      if (!cameraPan.moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        cameraPan.moved = true;
        bridge.setBoardCameraPan?.(cameraPan);
      }
      if (!cameraPan.moved) return;
      boardScroll.scrollLeft = cameraPan.scrollLeft - dx;
      boardScroll.scrollTop = cameraPan.scrollTop - dy;
    }

    function endBoardCameraPan(event) {
      const cameraPan = bridge.getBoardCameraPan?.();
      if (!cameraPan || cameraPan.pointerId !== event.pointerId) return;
      if (cameraPan.moved) {
        bridge.setSuppressBoardClickUntil?.(Date.now() + 180);
      }
      boardScroll.classList.remove("camera-panning");
      boardScroll.releasePointerCapture?.(event.pointerId);
      bridge.setBoardCameraPan?.(null);
      bridge.syncAppState?.();
    }

    function getHeroSpawnPoints(count = 3) {
      const needed = Math.max(1, count | 0);
      const current = state.currentHeroSpawnPoints || [];
      if (current.length >= needed) {
        return current.slice(0, needed);
      }
      const grouped = bridge.getGroupedHeroSpawnCells?.(needed) || [];
      state.currentHeroSpawnPoints = grouped.length >= needed
        ? grouped
        : (bridge.getDeploymentDefaultSpawns?.() || []).slice(0, needed);
      bridge.syncAppState?.();
      return state.currentHeroSpawnPoints.slice(0, needed);
    }

    function findBestSpawnCell(preferred, reserved = new Set()) {
      if (!preferred) return null;
      const { width, height } = getBoardSize();
      const cells = [];
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const key = `${x},${y}`;
          if (reserved.has(key) || isWall(x, y) || getUnitAt(x, y)) continue;
          cells.push({
            x,
            y,
            dist: bridge.manhattan?.(preferred.x, preferred.y, x, y) ?? 0,
          });
        }
      }
      cells.sort((a, b) => a.dist - b.dist || a.y - b.y || a.x - b.x);
      return cells.length ? { x: cells[0].x, y: cells[0].y } : null;
    }

    function togglePropBlockedVision(force = null) {
      state.showPropBlockedTiles = force === null ? !state.showPropBlockedTiles : !!force;
      bridge.updatePropVisionUI?.();
      bridge.renderBoard?.();
      bridge.syncAppState?.();
    }

    function createBoard() {
      const { width, height } = getBoardSize();
      const wallImageBase = bridge.getWallImageBase?.() || "";
      const metrics = bridge.getIsoMetrics?.();

      boardEl.innerHTML = "";
      boardEl.classList.add("has-canvas-terrain");

      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const cell = document.createElement("div");
          cell.className = "cell";
          if (bridge.isDynamicWall?.(x, y)) {
            cell.classList.add("wall-cell");
          }
          cell.dataset.x = x;
          cell.dataset.y = y;
          cell.addEventListener("mousemove", (event) => {
            if (bridge.isPointInsideIsoDiamond?.(event, cell)) {
              bridge.setHoveredSpellCell?.(x, y);
            } else {
              const hovered = bridge.getHoveredSpellCell?.();
              if (hovered && hovered.x === x && hovered.y === y) {
                bridge.setHoveredSpellCell?.(null, null);
              }
            }
          });
          cell.addEventListener("mouseleave", () => {
            const hovered = bridge.getHoveredSpellCell?.();
            if (hovered && hovered.x === x && hovered.y === y) {
              bridge.setHoveredSpellCell?.(null, null);
            }
          });
          cell.addEventListener("click", (event) => {
            if (Date.now() < (bridge.getSuppressBoardClickUntil?.() || 0)) {
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            if (!bridge.isPointInsideIsoDiamond?.(event, cell)) return;
            bridge.handleCellClick?.(x, y);
          });
          if (bridge.isDynamicWall?.(x, y) && wallImageBase) {
            const rockIndex = Math.floor(Math.random() * 7);
            const wallImage = document.createElement("img");
            wallImage.className = "wall-img";
            wallImage.src = `${wallImageBase}/rock_0${rockIndex}.png`;
            wallImage.alt = "";
            cell.appendChild(wallImage);
          }
          bridge.positionBoardCell?.(cell, x, y, metrics);
          boardEl.appendChild(cell);
        }
      }

      bridge.applyBoardCSS?.();
      bridge.syncAppState?.();
    }

    function getReachable(unit) {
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
          if (!Number.isFinite(stepCost) || nextCost > unit.moveLeft) continue;
          if (!bridge.canTraversePathCell?.(next.x, next.y, { ignoreUnitId: unit.id }) || isOccupied(next.x, next.y)) continue;
          const bestKnown = bestCosts.get(key);
          if (bestKnown !== undefined && bestKnown <= nextCost) continue;
          bestCosts.set(key, nextCost);
          reachable.set(key, nextCost);
          queue.push({ x: next.x, y: next.y, cost: nextCost });
        }
      }

      return reachable;
    }

    function findPath(unit, targetX, targetY) {
      const targetKey = `${targetX},${targetY}`;
      const allowOccupiedKeys = new Set([targetKey]);
      const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
      const parents = new Map();
      const costs = new Map([[`${unit.x},${unit.y}`, 0]]);

      while (queue.length) {
        queue.sort((a, b) => a.cost - b.cost || a.y - b.y || a.x - b.x);
        const current = queue.shift();
        if (current.x === targetX && current.y === targetY) break;

        for (const next of neighbors(current.x, current.y)) {
          const key = `${next.x},${next.y}`;
          const stepCost = getPathStepMoveCost(current.x, current.y, next.x, next.y);
          const nextCost = (costs.get(`${current.x},${current.y}`) || 0) + stepCost;
          if (!Number.isFinite(stepCost) || nextCost > unit.moveLeft) continue;
          if (!bridge.canTraversePathCell?.(next.x, next.y, { ignoreUnitId: unit.id, allowOccupiedKeys })) continue;
          if (isOccupied(next.x, next.y) && !(next.x === targetX && next.y === targetY)) continue;
          const bestKnown = costs.get(key);
          if (bestKnown !== undefined && bestKnown <= nextCost) continue;
          parents.set(key, { x: current.x, y: current.y });
          costs.set(key, nextCost);
          queue.push({ x: next.x, y: next.y, cost: nextCost });
        }
      }

      if (!parents.has(targetKey) && !(unit.x === targetX && unit.y === targetY)) {
        return null;
      }

      const path = [];
      let current = { x: targetX, y: targetY };
      while (!(current.x === unit.x && current.y === unit.y)) {
        path.unshift({ x: current.x, y: current.y });
        current = parents.get(`${current.x},${current.y}`);
        if (!current) return null;
      }
      return path;
    }

    function updateFacing(unit, oldX, oldY, nextX, nextY) {
      const dx = nextX - oldX;
      const dy = nextY - oldY;
      if (Math.abs(dx) > Math.abs(dy)) {
        unit.facing = dx > 0 ? "→" : "←";
      } else if (dy !== 0) {
        unit.facing = dy > 0 ? "↓" : "↑";
      }
    }

    async function moveAlongPath(unit, path) {
      if (!path?.length) return;

      state.isAnimating = true;
      state.selectedUnitId = unit.id;
      unit.isMovingAnim = true;
      const moveAnimProfile = getMoveAnimProfile(path);
      unit.moveAnimState = moveAnimProfile.state;

      const traversedCells = [{ x: unit.x, y: unit.y }];
      const traversedFacings = [];

      for (const step of path) {
        const oldX = unit.x;
        const oldY = unit.y;
        const stepCost = getPathStepMoveCost(oldX, oldY, step.x, step.y);
        unit.x = step.x;
        unit.y = step.y;
        unit.moveLeft = Math.max(0, unit.moveLeft - (Number.isFinite(stepCost) ? stepCost : 1));
        if (!unit.exploredCells) {
          unit.exploredCells = new Set();
        }
        unit.exploredCells.add(`${unit.x},${unit.y}`);
        if (!unit.exploredCellsRun) {
          unit.exploredCellsRun = new Set();
        }
        unit.exploredCellsRun.add(`${unit.x},${unit.y}`);
        updateFacing(unit, oldX, oldY, step.x, step.y);
        traversedCells.push({ x: unit.x, y: unit.y });
        traversedFacings.push(unit.facing);

        if (unit.invisible) {
          const revealed = neighbors(unit.x, unit.y).some((point) => {
            const other = getUnitAt(point.x, point.y);
            return other && other.team !== unit.team;
          });
          if (revealed) {
            bridge.breakInvis?.(unit);
            bridge.addLog?.(`${bridge.getRoleName?.(unit.role) || unit.role} révélé !`);
          }
        }

        neighbors(unit.x, unit.y)
          .map((point) => getUnitAt(point.x, point.y))
          .filter(Boolean)
          .forEach((other) => {
            if (unit.team === "HERO" && other.invisible && other.team !== unit.team) {
              bridge.breakInvis?.(other);
            }
          });

        if (bridge.applyCellEffects?.(unit, { forced: false, fromX: oldX, fromY: oldY })) {
          const lastCell = traversedCells[traversedCells.length - 1];
          if (unit.x !== lastCell.x || unit.y !== lastCell.y) {
            traversedCells.push({ x: unit.x, y: unit.y });
            traversedFacings.push(unit.facing);
          }
          break;
        }
      }

      if (traversedCells.length > 1) {
        const motionPromise = new Promise((resolve) => {
          unit.pendingScreenPath = traversedCells;
          unit.pendingScreenPathResolve = resolve;
          unit.pendingScreenPathSpeed = moveAnimProfile.speed;
          unit.pendingScreenPathFacings = traversedFacings;
        });
        unit.renderFacing = traversedFacings[0] || unit.facing;
        refreshUi();
        const previewDistance = bridge.getScreenPathDistance?.(bridge.buildUnitScreenPathOffsets?.(traversedCells) || []) || 0;
        const durationMs = Math.max(1, Math.round((previewDistance / moveAnimProfile.speed) * 1000));
        bridge.scheduleUnitFootsteps?.(traversedCells.length - 1, durationMs);
        await motionPromise;
      } else {
        refreshUi();
      }

      unit.isMovingAnim = false;
      unit.moveAnimState = null;
      unit.renderFacing = null;
      if (!unit.isMob) {
        unit.freeFacingAfterMove = true;
      }
      state.isAnimating = false;
      refreshUi();
    }

    return {
      beginBoardCameraPan,
      centerBoardCamera,
      createBoard,
      endBoardCameraPan,
      findBestSpawnCell,
      findPath,
      getCS,
      getCell,
      getFacingCell,
      getFacingChoiceCells,
      getFacingChoiceForCell,
      getHeroSpawnPoints,
      getReachable,
      getUnitAt,
      isOccupied,
      isWall,
      moveAlongPath,
      neighbors,
      setBoardZoom,
      togglePropBlockedVision,
      updateBoardCameraPan,
    };
  }

  global.PentaBoardSystem = {
    createBoardSystemController,
  };
})(window);
