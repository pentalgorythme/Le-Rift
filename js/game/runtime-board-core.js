(function attachPentaRuntimeBoardCore(global) {
  function getCS() {
    if (global.__pentaBoardController?.getCS) {
      return global.__pentaBoardController.getCS();
    }
    return CELL_SIZES[cellSizeIdx];
  }

  function updateWallSpritesSize() {
    const w = Math.round(getCS() * 0.92) + "px";
    const h = Math.round(getCS() * 1.18) + "px";
    document.querySelectorAll(".wall-img").forEach((img) => {
      img.style.width = w;
      img.style.height = h;
    });
  }

  function setBoardZoom(nextIdx, clientX = null, clientY = null) {
    if (global.__pentaBoardController?.setBoardZoom) {
      return global.__pentaBoardController.setBoardZoom(nextIdx, clientX, clientY);
    }
    const clamped = Math.max(0, Math.min(CELL_SIZES.length - 1, nextIdx));
    if (clamped === cellSizeIdx) return false;
    const prevSize = getCS();
    const rect = boardScroll.getBoundingClientRect();
    const hasPointer = clientX !== null && clientY !== null;
    const anchorX = hasPointer ? (clientX - rect.left) : rect.width / 2;
    const anchorY = hasPointer ? (clientY - rect.top) : rect.height / 2;
    const worldX = boardScroll.scrollLeft + anchorX;
    const worldY = boardScroll.scrollTop + anchorY;

    cellSizeIdx = clamped;
    applyBoardCSS();
    updateWallSpritesSize();
    renderBoard();

    const ratio = getCS() / prevSize;
    boardScroll.scrollLeft = Math.max(0, worldX * ratio - anchorX);
    boardScroll.scrollTop = Math.max(0, worldY * ratio - anchorY);
    return true;
  }

  function centerBoardCamera() {
    if (global.__pentaBoardController?.centerBoardCamera) {
      return global.__pentaBoardController.centerBoardCamera();
    }
    if (!boardScroll || !boardBg) return;
    boardScroll.scrollLeft = Math.max(0, (boardBg.offsetWidth - boardScroll.clientWidth) / 2);
    boardScroll.scrollTop = Math.max(0, (boardBg.offsetHeight - boardScroll.clientHeight) / 2);
  }

  function beginBoardCameraPan(e) {
    if (global.__pentaBoardController?.beginBoardCameraPan) {
      return global.__pentaBoardController.beginBoardCameraPan(e);
    }
    if (e.button !== 0 && e.button !== 1) return;
    const interactiveTarget = e.target?.closest?.(".cell, .unit, .topbar-btn, button, input, select, textarea, .spell, .hero-card");
    if (e.button === 0 && interactiveTarget) return;
    e.preventDefault();
    boardCameraPan = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: boardScroll.scrollLeft,
      scrollTop: boardScroll.scrollTop,
      moved: false,
    };
    boardScroll.classList.add("camera-panning");
    boardScroll.setPointerCapture?.(e.pointerId);
  }

  function updateBoardCameraPan(e) {
    if (global.__pentaBoardController?.updateBoardCameraPan) {
      return global.__pentaBoardController.updateBoardCameraPan(e);
    }
    if (!boardCameraPan || boardCameraPan.pointerId !== e.pointerId) return;
    const dx = e.clientX - boardCameraPan.startX;
    const dy = e.clientY - boardCameraPan.startY;
    if (!boardCameraPan.moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) boardCameraPan.moved = true;
    if (!boardCameraPan.moved) return;
    boardScroll.scrollLeft = boardCameraPan.scrollLeft - dx;
    boardScroll.scrollTop = boardCameraPan.scrollTop - dy;
  }

  function endBoardCameraPan(e) {
    if (global.__pentaBoardController?.endBoardCameraPan) {
      return global.__pentaBoardController.endBoardCameraPan(e);
    }
    if (!boardCameraPan || boardCameraPan.pointerId !== e.pointerId) return;
    if (boardCameraPan.moved) suppressBoardClickUntil = Date.now() + 180;
    boardScroll.classList.remove("camera-panning");
    boardScroll.releasePointerCapture?.(e.pointerId);
    boardCameraPan = null;
  }

  function applyBoardCSS() {
    const cs = getCS();
    const cg = Math.max(2, Math.floor(cs / 20));
    document.documentElement.style.setProperty("--cs", cs + "px");
    document.documentElement.style.setProperty("--cg", cg + "px");
    document.documentElement.style.setProperty("--us", (cs - 2) + "px");
    updateBoardIsoLayout();
  }

  function getHeroSpawnPoints(count = 3) {
    if (global.__pentaBoardController?.getHeroSpawnPoints) {
      return global.__pentaBoardController.getHeroSpawnPoints(count);
    }
    const needed = Math.max(1, count | 0);
    if (currentHeroSpawnPoints.length >= needed) return currentHeroSpawnPoints.slice(0, needed);
    const grouped = getGroupedHeroSpawnCells(needed);
    currentHeroSpawnPoints = grouped.length >= needed ? grouped : getDeploymentDefaultSpawns().slice(0, needed);
    return currentHeroSpawnPoints.slice(0, needed);
  }

  function getMobSpawnPoints(count = 3, occupied = new Set()) {
    const zoneCells = getMobSpawnZoneCells();
    const needed = Math.max(1, count | 0);
    const anchors = getRandomMobSpawnCells(zoneCells, needed, { occupied });
    return anchors.length ? anchors : getMobSpawnFallbackCells();
  }

  function findBestSpawnCell(preferred, reserved = new Set()) {
    if (global.__pentaBoardController?.findBestSpawnCell) {
      return global.__pentaBoardController.findBestSpawnCell(preferred, reserved);
    }
    const cells = [];
    for (let y = 0; y < boardH; y += 1) {
      for (let x = 0; x < boardW; x += 1) {
        const key = `${x},${y}`;
        if (reserved.has(key) || isWall(x, y) || getUnitAt(x, y)) continue;
        cells.push({ x, y, dist: manhattan(preferred.x, preferred.y, x, y) });
      }
    }
    cells.sort((a, b) => a.dist - b.dist || a.y - b.y || a.x - b.x);
    return cells.length ? { x: cells[0].x, y: cells[0].y } : null;
  }

  function generateRandomWalls() {
    walls = [];
  }

  function isConnected() {
    const all = [...getDeploymentCells(), ...getMobSpawnPoints()];
    if (all.some((point) => isWall(point.x, point.y))) return false;
    const start = all[0];
    const queue = [start];
    const visited = new Set([`${start.x},${start.y}`]);
    while (queue.length) {
      const current = queue.shift();
      for (const next of neighbors(current.x, current.y)) {
        const key = `${next.x},${next.y}`;
        if (!visited.has(key) && !isWall(next.x, next.y)) {
          visited.add(key);
          queue.push(next);
        }
      }
    }
    return all.every((point) => visited.has(`${point.x},${point.y}`));
  }

  function isDynamicWall(x, y) {
    return walls.some((wall) => wall.x === x && wall.y === y);
  }

  function isChunkMoveBlocked(x, y) {
    return activeChunkBlockedCells.has(`${x},${y}`);
  }

  function isTerrainWalkBlocked(x, y) {
    return getTerrainTile(x, y).kind === "rift";
  }

  function isSightBlocked(x, y) {
    return isDynamicWall(x, y) || isChunkMoveBlocked(x, y) || activeChunkSightBlockedCells.has(`${x},${y}`);
  }

  function isWall(x, y) {
    if (global.__pentaBoardController?.isWall) {
      return global.__pentaBoardController.isWall(x, y);
    }
    return isDynamicWall(x, y) || isChunkMoveBlocked(x, y) || isTerrainWalkBlocked(x, y);
  }

  function updatePropVisionUI() {
    if (!propVisionBtn) return;
    propVisionBtn.classList.toggle("active", showPropBlockedTiles);
    propVisionBtn.title = showPropBlockedTiles ? "Props bloques visibles" : "Afficher les cases bloquees par les props";
    propVisionBtn.setAttribute("aria-label", showPropBlockedTiles ? "Props ON" : "Props");
  }

  function togglePropBlockedVision(force = null) {
    if (global.__pentaBoardController?.togglePropBlockedVision) {
      return global.__pentaBoardController.togglePropBlockedVision(force);
    }
    showPropBlockedTiles = force === null ? !showPropBlockedTiles : !!force;
    updatePropVisionUI();
    renderBoard();
  }

  function getCell(x, y) {
    if (global.__pentaBoardController?.getCell) {
      return global.__pentaBoardController.getCell(x, y);
    }
    return boardEl.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
  }

  function getUnitAt(x, y) {
    if (global.__pentaBoardController?.getUnitAt) {
      return global.__pentaBoardController.getUnitAt(x, y);
    }
    return units.find((unit) => unit.x === x && unit.y === y);
  }

  function isOccupied(x, y) {
    if (global.__pentaBoardController?.isOccupied) {
      return global.__pentaBoardController.isOccupied(x, y);
    }
    return !!getUnitAt(x, y) || isWall(x, y);
  }

  function neighbors(x, y) {
    if (global.__pentaBoardController?.neighbors) {
      return global.__pentaBoardController.neighbors(x, y);
    }
    return [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }].filter((point) => inBounds(point.x, point.y));
  }

  function getDiagNeighbors(x, y) {
    return [{ x: x + 1, y: y + 1 }, { x: x - 1, y: y + 1 }, { x: x + 1, y: y - 1 }, { x: x - 1, y: y - 1 }].filter((point) => inBounds(point.x, point.y));
  }

  function isPointInsideIsoDiamond(e, el) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    return Math.abs(nx) + Math.abs(ny) <= 1;
  }

  function getBoardPointerCell(clientX, clientY) {
    if (!boardEl) return null;
    const hits = document.elementsFromPoint(clientX, clientY);
    for (const hit of hits) {
      if (!(hit instanceof HTMLElement)) continue;
      const cell = hit.closest?.(".cell");
      if (!cell || !boardEl.contains(cell)) continue;
      const rect = cell.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
      if (Math.abs(nx) + Math.abs(ny) > 1) continue;
      return {
        cell,
        x: Number(cell.dataset.x),
        y: Number(cell.dataset.y),
      };
    }
    return null;
  }

  function createBoard() {
    if (global.__pentaBoardController?.createBoard) {
      return global.__pentaBoardController.createBoard();
    }
    boardEl.innerHTML = "";
    boardEl.classList.add("has-canvas-terrain");
    const metrics = getIsoMetrics();
    for (let y = 0; y < boardH; y += 1) {
      for (let x = 0; x < boardW; x += 1) {
        const cell = document.createElement("div");
        cell.className = "cell";
        if (isDynamicWall(x, y)) cell.classList.add("wall-cell");
        cell.dataset.x = x;
        cell.dataset.y = y;
        cell.addEventListener("mousemove", (e) => {
          if (isPointInsideIsoDiamond(e, cell)) setHoveredSpellCell(x, y);
          else if (hoveredSpellCell && hoveredSpellCell.x === x && hoveredSpellCell.y === y) setHoveredSpellCell(null, null);
        });
        cell.addEventListener("mouseleave", () => {
          if (hoveredSpellCell && hoveredSpellCell.x === x && hoveredSpellCell.y === y) setHoveredSpellCell(null, null);
        });
        cell.addEventListener("click", (e) => {
          if (Date.now() < suppressBoardClickUntil) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          if (!isPointInsideIsoDiamond(e, cell)) return;
          handleCellClick(x, y);
        });
        if (isDynamicWall(x, y)) {
          const ri = Math.floor(Math.random() * 7);
          const wi = document.createElement("img");
          wi.className = "wall-img";
          wi.src = `${IMG}/rock_0${ri}.png`;
          wi.alt = "";
          cell.appendChild(wi);
        }
        positionBoardCell(cell, x, y, metrics);
        boardEl.appendChild(cell);
      }
    }
    applyBoardCSS();
  }

  Object.assign(global, {
    applyBoardCSS,
    beginBoardCameraPan,
    centerBoardCamera,
    createBoard,
    endBoardCameraPan,
    findBestSpawnCell,
    generateRandomWalls,
    getBoardPointerCell,
    getCS,
    getCell,
    getDiagNeighbors,
    getHeroSpawnPoints,
    getMobSpawnPoints,
    getUnitAt,
    isConnected,
    isDynamicWall,
    isOccupied,
    isPointInsideIsoDiamond,
    isSightBlocked,
    isTerrainWalkBlocked,
    isChunkMoveBlocked,
    isWall,
    neighbors,
    setBoardZoom,
    togglePropBlockedVision,
    updateBoardCameraPan,
    updatePropVisionUI,
    updateWallSpritesSize,
  });
})(window);
