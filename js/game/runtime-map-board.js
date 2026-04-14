(function attachPentaRuntimeMapBoard(global) {
  function getChunkFootprintCells(x, y, footprint = "1x1") {
    const shapes = {
      "1x1": [[0, 0]],
      "2x1": [[0, 0], [1, 0]],
      "1x2": [[0, 0], [0, 1]],
      "2x2": [[0, 0], [1, 0], [0, 1], [1, 1]],
      "3x3c": [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]],
    };
    return (shapes[footprint] || shapes["1x1"]).map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
  }

  function getTerrainKindFromMat(mat) {
    return CHUNK_TERRAIN_KIND_BY_MAT[String(mat || "").toLowerCase()] || "plain";
  }

  function normalizeSpawnZoneEntries(entries, maxW, maxH) {
    const rawEntries = Array.isArray(entries) ? entries : [];
    const cells = [];
    rawEntries.forEach((entry) => {
      if (!entry || typeof entry !== "object") return;
      const x = Number(entry.x);
      const y = Number(entry.y);
      const width = Math.max(1, Number(entry.width) || 0);
      const height = Math.max(1, Number(entry.height) || 0);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(entry.width) && Number.isFinite(entry.height)) {
        for (let yy = y; yy < y + height; yy += 1) {
          for (let xx = x; xx < x + width; xx += 1) {
            if (xx >= 0 && yy >= 0 && xx < maxW && yy < maxH) cells.push({ x: xx, y: yy });
          }
        }
        return;
      }
      if (Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < maxW && y < maxH) cells.push({ x, y });
    });
    return [...new Map(cells.map((cell) => [`${cell.x},${cell.y}`, cell])).values()];
  }

  function normalizeChunkSpawnZones(spawnZones, maxW, maxH) {
    const zones = spawnZones && typeof spawnZones === "object" ? spawnZones : {};
    return {
      heroes: normalizeSpawnZoneEntries(zones.heroes || zones.hero || zones.players || zones.allies, maxW, maxH),
      mobs: normalizeSpawnZoneEntries(zones.mobs || zones.mob || zones.enemies || zones.monsters, maxW, maxH),
    };
  }

  function getLegacyTerrainTile(x, y) {
    const base = ISO_TERRAIN_JSON.defaultTile || {};
    const raw = ISO_TERRAIN_JSON.tiles[getTerrainCoordKey(x, y)] || null;
    return {
      height: Math.max(0, raw?.height ?? base.height ?? 0),
      kind: raw?.kind || base.kind || "plain",
      mat: null,
    };
  }

  function getTerrainMaxHeight() {
    return activeChunkTerrainMap ? activeChunkMaxHeight : ISO_MAX_HEIGHT;
  }

  function normalizeChunkIso(rawIso) {
    const tileW = Number(rawIso?.tileW);
    const tileH = Number(rawIso?.tileH);
    const levelZ = Number(rawIso?.levelZ);
    if (!(tileW > 0) || !(tileH > 0) || !(levelZ >= 0)) return null;
    return { tileW, tileH, levelZ };
  }

  function normalizeChunkData(data) {
    if (!data || !Array.isArray(data.blocks)) throw new Error("Chunk invalide: blocks[] manquant.");
    const nextW = Math.max(1, Number(data.grid?.I) || boardW);
    const nextH = Math.max(1, Number(data.grid?.J) || boardH);
    const iso = normalizeChunkIso(data.iso);
    const terrainMap = new Map();
    let maxHeight = 0;
    for (const block of data.blocks) {
      const x = Number(block?.i);
      const y = Number(block?.j);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const h = Math.max(0, Number(block?.h) || 0);
      const mat = typeof block?.mat === "string" ? block.mat : "terre";
      terrainMap.set(getTerrainCoordKey(x, y), {
        height: h,
        kind: getTerrainKindFromMat(mat),
        mat,
        type: block?.type || "block",
        raw: block,
      });
      if (h > maxHeight) maxHeight = h;
    }
    const props = Array.isArray(data.props)
      ? data.props
          .map((prop) => ({
            ...prop,
            x: Number(prop?.i),
            y: Number(prop?.j),
            z: Number(prop?.z) || 0,
            visualH: Math.max(1, Number(prop?.visualH) || 1),
          }))
          .filter((prop) => Number.isFinite(prop.x) && Number.isFinite(prop.y))
      : [];
    const blockedCells = new Set();
    const sightBlockedCells = new Set();
    props.forEach((prop) => {
      const cells = getChunkFootprintCells(prop.x, prop.y, prop.footprint || "1x1")
        .filter((cell) => cell.x >= 0 && cell.y >= 0 && cell.x < nextW && cell.y < nextH);
      if (prop.blocksMove) cells.forEach((cell) => blockedCells.add(`${cell.x},${cell.y}`));
      if (prop.blocksSight) cells.forEach((cell) => sightBlockedCells.add(`${cell.x},${cell.y}`));
    });
    const spawnZones = normalizeChunkSpawnZones(data.spawnZones, nextW, nextH);
    return {
      label: data.chunkName || "Chunk",
      boardW: nextW,
      boardH: nextH,
      iso,
      terrainMap,
      props,
      blockedCells,
      sightBlockedCells,
      maxHeight,
      spawnZones,
    };
  }

  function applyChunkData(data) {
    const normalized = normalizeChunkData(data);
    activeChunkData = data;
    activeChunkLabel = normalized.label;
    boardW = normalized.boardW;
    boardH = normalized.boardH;
    activeChunkTerrainMap = normalized.terrainMap;
    activeChunkProps = normalized.props;
    activeChunkBlockedCells = normalized.blockedCells;
    activeChunkSightBlockedCells = normalized.sightBlockedCells;
    activeChunkMaxHeight = normalized.maxHeight;
    activeChunkIso = normalized.iso;
    activeChunkSpawnZones = normalized.spawnZones;
    currentHeroSpawnPoints = [];
    walls = [];
    walls = walls.filter((wall) => inBounds(wall.x, wall.y));
    mapObjects = mapObjects.filter((obj) => {
      if (obj.kind === "crevasse") return (obj.cells || []).every((cell) => inBounds(cell.x, cell.y));
      return !Number.isInteger(obj.x) || !Number.isInteger(obj.y) || inBounds(obj.x, obj.y);
    });
    units.forEach((unit) => {
      unit.x = Math.max(0, Math.min(boardW - 1, unit.x));
      unit.y = Math.max(0, Math.min(boardH - 1, unit.y));
    });
    boardBg?.classList.add("chunk-loaded");
    createBoard();
    renderBoard();
    renderHeroList();
    renderMobList();
    renderSpellPanel();
    updateTopbar();
    const titleEl = document.querySelector(".topbar-title");
    if (titleEl) titleEl.textContent = "LE RIFT";
    requestAnimationFrame(() => centerBoardCamera());
    addLog(`🗺 Chunk chargé: ${activeChunkLabel} (${boardW}×${boardH})`);
  }

  async function loadJsonUrl(url) {
    const embeddedMaps = (typeof window !== "undefined" && window.__PENTA_EMBEDDED_MAPS) || null;
    if (embeddedMaps && Object.prototype.hasOwnProperty.call(embeddedMaps, url)) {
      return typeof structuredClone === "function"
        ? structuredClone(embeddedMaps[url])
        : JSON.parse(JSON.stringify(embeddedMaps[url]));
    }
    let lastErr = null;
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
    }
    return await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("GET", url, true);
      xhr.overrideMimeType?.("application/json");
      xhr.onload = () => {
        const ok = (xhr.status >= 200 && xhr.status < 300) || xhr.status === 0;
        if (!ok || !xhr.responseText) {
          reject(new Error(`XHR ${xhr.status || "blocked"}`));
          return;
        }
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (parseErr) {
          reject(parseErr);
        }
      };
      xhr.onerror = () => reject(new Error("XHR blocked"));
      try {
        xhr.send();
      } catch (sendErr) {
        reject(sendErr);
      }
    }).catch((err) => {
      throw (lastErr || err);
    });
  }

  async function loadChunkUrl(url) {
    const data = await loadJsonUrl(url);
    applyChunkData(data);
    return data;
  }

  function getPreferredMapId(manifest) {
    try {
      const saved = localStorage.getItem("penta_active_map_id");
      if (saved && manifest?.maps?.some((map) => map.id === saved)) return saved;
    } catch (err) {
      void err;
    }
    return manifest?.defaultMap || manifest?.maps?.[0]?.id || null;
  }

  function savePreferredMapId(mapId) {
    try {
      if (mapId) localStorage.setItem("penta_active_map_id", mapId);
    } catch (err) {
      void err;
    }
  }

  async function loadMapManifest(url = MAP_MANIFEST_PATH) {
    const manifest = await loadJsonUrl(url);
    if (!Array.isArray(manifest?.maps) || !manifest.maps.length) {
      throw new Error("manifest sans maps[]");
    }
    activeMapManifest = manifest;
    return manifest;
  }

  async function loadMapFromManifest(manifest, mapId = null) {
    const preferredId = mapId || getPreferredMapId(manifest);
    const entry = manifest.maps.find((map) => map.id === preferredId) || manifest.maps[0];
    if (!entry?.file) throw new Error("map manifest invalide");
    activeMapMeta = entry;
    savePreferredMapId(entry.id);
    await loadChunkUrl(entry.file);
    return entry;
  }

  async function tryAutoLoadChunk() {
    try {
      const manifest = await loadMapManifest();
      await loadMapFromManifest(manifest);
      return true;
    } catch (err) {
      void err;
    }
    for (const url of DEFAULT_CHUNK_PATHS) {
      try {
        activeMapMeta = null;
        await loadChunkUrl(url);
        return true;
      } catch (err) {
        void err;
      }
    }
    const embeddedMaps = (typeof window !== "undefined" && window.__PENTA_EMBEDDED_MAPS) || null;
    if (embeddedMaps && embeddedMaps["maps/rift_canyon_alpha.json"]) {
      activeMapMeta = { id: "rift_canyon_alpha", label: "Rift Canyon Alpha", file: "maps/rift_canyon_alpha.json" };
      applyChunkData(
        typeof structuredClone === "function"
          ? structuredClone(embeddedMaps["maps/rift_canyon_alpha.json"])
          : JSON.parse(JSON.stringify(embeddedMaps["maps/rift_canyon_alpha.json"]))
      );
      return true;
    }
    addLog("Chunk auto non charge. Si tu ouvres le HTML en local, le navigateur peut bloquer le JSON.", "important");
    return false;
  }

  function getTerrainCoordKey(x, y) {
    return `${x}:${y}`;
  }

  function getTerrainTile(x, y) {
    if (activeChunkTerrainMap) {
      const tile = activeChunkTerrainMap.get(getTerrainCoordKey(x, y));
      if (tile) return tile;
      return { height: 0, kind: "plain", mat: null };
    }
    return getLegacyTerrainTile(x, y);
  }

  function getTileHeight(x, y) {
    return getTerrainTile(x, y).height;
  }

  function getIsoMetrics(cs = getCS()) {
    const zoomScale = cs / BOARD_BASE_CS;
    const tileW = activeChunkIso ? Math.round(activeChunkIso.tileW * zoomScale) : cs;
    const tileH = activeChunkIso ? Math.round(activeChunkIso.tileH * zoomScale) : Math.max(20, Math.round(cs / 2));
    const elevStep = activeChunkIso ? Math.round(activeChunkIso.levelZ * zoomScale) : Math.max(8, Math.round(cs * 0.18));
    const logicalWidth = Math.ceil((boardW + boardH) * (tileW / 2));
    const logicalHeight = Math.ceil((boardW + boardH) * (tileH / 2));
    const basePad = Math.round(tileW * 0.9);
    const extraMargin = Math.round(tileW * 1.25);
    const pad = basePad + extraMargin;
    const width = Math.max(1160, Math.ceil((boardW + boardH) * (tileW / 2) + pad * 2));
    const height = Math.max(760, Math.ceil((boardW + boardH) * (tileH / 2) + (elevStep * 8) + pad * 2));
    const originY = Math.round(140 + elevStep * 6 + extraMargin * 0.5);
    const gridBottom = Math.round(originY + logicalHeight - tileH / 2);
    const bgBottomOffset = Math.max(0, height - gridBottom);
    return {
      tileW,
      tileH,
      elevStep,
      logicalWidth,
      logicalHeight,
      pad,
      bgBottomOffset,
      width,
      height,
      originX: Math.round(width / 2),
      originY,
    };
  }

  function getIsoCellScreenPos(x, y, metrics = getIsoMetrics()) {
    const terrain = getTerrainTile(x, y);
    const centerX = metrics.originX + ((x - y) * metrics.tileW) / 2;
    const centerY = metrics.originY + ((x + y) * metrics.tileH) / 2 - terrain.height * metrics.elevStep;
    return {
      centerX: Math.round(centerX),
      centerY: Math.round(centerY),
      left: Math.round(centerX - metrics.tileW / 2),
      top: Math.round(centerY - metrics.tileH / 2),
      heightPx: terrain.height * metrics.elevStep,
      terrain,
    };
  }

  function positionBoardCell(cell, x, y, metrics = getIsoMetrics()) {
    if (!cell) return;
    const pos = getIsoCellScreenPos(x, y, metrics);
    cell.style.left = `${pos.left}px`;
    cell.style.top = `${pos.top}px`;
    cell.style.setProperty("--tile-elev-px", `${pos.heightPx}px`);
    cell.style.setProperty("--iso-z", String(20 + ((x + y) * 20) + y + (pos.terrain.height * 4)));
    cell.dataset.terrain = pos.terrain.kind;
    cell.dataset.height = String(pos.terrain.height);
  }

  function updateBoardIsoLayout() {
    if (!boardBg || !boardEl) return;
    const metrics = getIsoMetrics();
    document.documentElement.style.setProperty("--iso-tw", `${metrics.tileW}px`);
    document.documentElement.style.setProperty("--iso-th", `${metrics.tileH}px`);
    document.documentElement.style.setProperty("--iso-elev", `${metrics.elevStep}px`);
    boardBg.style.setProperty("--bg-target-width", `${metrics.logicalWidth}px`);
    boardBg.style.setProperty("--bg-bottom-offset", `${metrics.bgBottomOffset}px`);
    boardBg.style.width = `${metrics.width}px`;
    boardBg.style.height = `${metrics.height}px`;
    boardEl.style.width = `${metrics.width}px`;
    boardEl.style.height = `${metrics.height}px`;
    boardEl.querySelectorAll(".cell").forEach((cell) => {
      positionBoardCell(cell, Number(cell.dataset.x), Number(cell.dataset.y), metrics);
    });
    renderBoardCanvas(metrics);
  }

  function getBoardPropSpriteCandidates(prop) {
    const rawSprite = String(prop?.sprite || "").trim();
    const asset = String(prop?.asset || "").trim();
    return [...new Set([
      rawSprite,
      rawSprite ? `../${rawSprite}` : "",
      asset ? `../Props/${asset}` : "",
      asset ? `Props/${asset}` : "",
      asset ? `images/${asset}` : "",
    ].filter(Boolean))];
  }

  function getBoardPropImageEntry(prop) {
    const key = String(prop?.asset || prop?.sprite || `${prop?.preset || "prop"}:${prop?.x}:${prop?.y}`);
    let entry = BOARD_PROP_IMG_CACHE.get(key);
    if (entry) return entry;
    const img = new Image();
    entry = { img, state: "idle", candidates: getBoardPropSpriteCandidates(prop), idx: -1, metrics: null };
    const tryNext = () => {
      entry.idx += 1;
      if (entry.idx >= entry.candidates.length) {
        entry.state = "error";
        renderBoardCanvas();
        return;
      }
      entry.state = "loading";
      img.src = entry.candidates[entry.idx];
    };
    img.onload = () => {
      entry.metrics = analyzeBoardPropImage(img);
      entry.state = "ready";
      renderBoardCanvas();
    };
    img.onerror = () => { tryNext(); };
    BOARD_PROP_IMG_CACHE.set(key, entry);
    tryNext();
    return entry;
  }

  function findCenterTopAnchor(data, w, h, minX, maxX, minY, maxY) {
    const centerX = (minX + maxX + 1) * 0.5;
    const probeHalfWidth = Math.max(2, Math.round((maxX - minX + 1) * 0.1));
    for (let y = minY; y <= maxY; y += 1) {
      const rowHits = [];
      const x0 = Math.max(minX, Math.round(centerX) - probeHalfWidth);
      const x1 = Math.min(maxX, Math.round(centerX) + probeHalfWidth);
      for (let x = x0; x <= x1; x += 1) {
        const alpha = data[((y * w) + x) * 4 + 3];
        if (alpha >= 24) rowHits.push(x);
      }
      if (!rowHits.length) continue;
      const anchorX = rowHits.reduce((sum, x) => sum + x, 0) / rowHits.length;
      return { anchorX, anchorY: y };
    }
    return { anchorX: centerX, anchorY: minY };
  }

  function analyzeBoardPropImage(img) {
    const w = img?.naturalWidth || 0;
    const h = img?.naturalHeight || 0;
    if (!(w > 0 && h > 0)) return null;
    try {
      const probe = document.createElement("canvas");
      probe.width = w;
      probe.height = h;
      const pctx = probe.getContext("2d", { willReadFrequently: true });
      if (!pctx) return null;
      pctx.clearRect(0, 0, w, h);
      pctx.drawImage(img, 0, 0);
      const data = pctx.getImageData(0, 0, w, h).data;
      let minX = w;
      let minY = h;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const alpha = data[((y * w) + x) * 4 + 3];
          if (alpha < 8) continue;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
      if (maxX < minX || maxY < minY) return null;
      const topCenter = findCenterTopAnchor(data, w, h, minX, maxX, minY, maxY);
      return {
        minX,
        minY,
        maxX,
        maxY,
        anchorTopCenterX: topCenter.anchorX,
        anchorTopCenterY: topCenter.anchorY,
      };
    } catch (err) {
      return null;
    }
  }

  function isWaterRockProp(prop) {
    return String(prop?.asset || "").toLowerCase() === "water_rock.png" || String(prop?.preset || "").toLowerCase() === "water_rock";
  }

  function isTreeProp(prop) {
    const asset = String(prop?.asset || "").toLowerCase();
    const sprite = String(prop?.sprite || "").toLowerCase();
    return asset.startsWith("tree ") || sprite.includes("/tree ");
  }

  function isStoneA15Prop(prop) {
    const asset = String(prop?.asset || "").toLowerCase();
    const sprite = String(prop?.sprite || "").toLowerCase();
    return asset.startsWith("stone a15") || sprite.includes("stone a15");
  }

  function traceIsoDiamond(ctx, left, top, tileW, tileH) {
    ctx.beginPath();
    ctx.moveTo(left + tileW / 2, top);
    ctx.lineTo(left + tileW, top + tileH / 2);
    ctx.lineTo(left + tileW / 2, top + tileH);
    ctx.lineTo(left, top + tileH / 2);
    ctx.closePath();
  }

  function drawBoardTerrainTile(ctx, x, y, metrics, tile) {
    if (isWall(x, y)) return;
    const centerX = Math.round(metrics.originX + ((x - y) * metrics.tileW) / 2);
    const centerY = Math.round(metrics.originY + ((x + y) * metrics.tileH) / 2 - tile.height * metrics.elevStep);
    const left = Math.round(centerX - metrics.tileW / 2);
    const top = Math.round(centerY - metrics.tileH / 2);
    const style = CHUNK_TERRAIN_STYLE[tile.kind] || CHUNK_TERRAIN_STYLE.plain;
    const outline = style.outline || "rgba(238,228,208,0.26)";
    ctx.save();
    traceIsoDiamond(ctx, left, top, metrics.tileW, metrics.tileH);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawBoardPropFallback(ctx, prop, anchorX, anchorY, size) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.beginPath();
    ctx.ellipse(anchorX, anchorY + 4, size * 0.24, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = prop.blocksSight ? "rgba(216,198,150,0.88)" : "rgba(154,154,166,0.82)";
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 1;
    if (prop.shape === "tree") {
      ctx.fillStyle = "rgba(70,126,58,0.92)";
      ctx.beginPath();
      ctx.ellipse(anchorX, anchorY - size * 0.54, size * 0.28, size * 0.20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(94,66,36,0.92)";
      ctx.fillRect(anchorX - size * 0.04, anchorY - size * 0.22, size * 0.08, size * 0.22);
    } else {
      ctx.beginPath();
      ctx.moveTo(anchorX - size * 0.26, anchorY);
      ctx.lineTo(anchorX - size * 0.16, anchorY - size * 0.34);
      ctx.lineTo(anchorX + size * 0.10, anchorY - size * 0.44);
      ctx.lineTo(anchorX + size * 0.24, anchorY - size * 0.18);
      ctx.lineTo(anchorX + size * 0.16, anchorY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSwayingTreeProp(ctx, img, left, top, drawW, drawH, prop, metrics) {
    const srcW = img.naturalWidth || 0;
    const srcH = img.naturalHeight || 0;
    if (!(srcW > 0 && srcH > 0)) {
      ctx.drawImage(img, left, top, drawW, drawH);
      return;
    }
    const splitSrcY = Math.max(1, Math.min(srcH - 1, Math.round(srcH * 0.42)));
    const splitDrawY = (splitSrcY / srcH) * drawH;
    const swayAmp = TREE_WIND_SWAY_PX_AT_BASE * (metrics.tileW / 96);
    const time = (performance.now() / 1000) * (Math.PI * 2 / TREE_WIND_CYCLE_S);
    const phase = (prop.x * 0.83) + (prop.y * 1.37);
    ctx.drawImage(
      img,
      0, splitSrcY, srcW, srcH - splitSrcY,
      left, top + splitDrawY, drawW, drawH - splitDrawY
    );
    const stripPx = Math.max(1, Math.round(srcH / 36));
    for (let sy = 0; sy < splitSrcY; sy += stripPx) {
      const sh = Math.min(stripPx, splitSrcY - sy);
      const yNorm = 1 - (sy / Math.max(1, splitSrcY));
      const weight = Math.pow(yNorm, 1.6);
      const sway =
        Math.sin(time + phase + (sy * 0.06)) * swayAmp * weight +
        Math.sin((time * 1.9) + (phase * 0.73) + (sy * 0.03)) * swayAmp * 0.35 * weight;
      const dy = top + ((sy / srcH) * drawH);
      const dh = (sh / srcH) * drawH;
      ctx.drawImage(img, 0, sy, srcW, sh, left + sway, dy, drawW, dh);
    }
  }

  function drawBoardProp(ctx, prop, metrics) {
    const pos = getIsoCellScreenPos(prop.x, prop.y, metrics);
    const anchorX = pos.left + metrics.tileW / 2;
    const anchorY = pos.top + metrics.tileH;
    const tileTopY = pos.top;
    const size = Math.max(metrics.tileH * 1.8, (prop.visualH * metrics.elevStep) + metrics.tileH * 0.8);
    const entry = getBoardPropImageEntry(prop);
    if (entry?.state === "ready" && entry.img?.naturalWidth > 0 && entry.img?.naturalHeight > 0) {
      const img = entry.img;
      const isWaterRock = isWaterRockProp(prop);
      const scaleMul = isStoneA15Prop(prop) ? 0.5 : 1;
      if (isWaterRock) {
        const opaqueW = Math.max(1, (entry.metrics?.maxX ?? (img.naturalWidth - 1)) - (entry.metrics?.minX ?? 0) + 1);
        const anchorTopX = Number.isFinite(entry.metrics?.anchorTopCenterX) ? entry.metrics.anchorTopCenterX : (img.naturalWidth / 2);
        const anchorTopY = Number.isFinite(entry.metrics?.anchorTopCenterY) ? entry.metrics.anchorTopCenterY : 0;
        const scale = (metrics.tileW / opaqueW) * scaleMul;
        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;
        ctx.drawImage(img, anchorX - anchorTopX * scale, tileTopY - anchorTopY * scale, drawW, drawH);
        return;
      }
      const drawH = size * scaleMul;
      const drawW = img.naturalWidth * (drawH / img.naturalHeight);
      const anchorYpx = img.naturalHeight;
      const anchorYOffset = anchorYpx * (drawH / img.naturalHeight);
      const extraDropPx = isTreeProp(prop) ? (TREE_PROP_EXTRA_DROP_PX * (metrics.tileH / BOARD_BASE_CS)) : 0;
      const drawLeft = anchorX - drawW / 2;
      const drawTop = anchorY - anchorYOffset + extraDropPx;
      if (isTreeProp(prop)) {
        drawSwayingTreeProp(ctx, img, drawLeft, drawTop, drawW, drawH, prop, metrics);
        return;
      }
      ctx.drawImage(img, drawLeft, drawTop, drawW, drawH);
    } else {
      drawBoardPropFallback(ctx, prop, anchorX, anchorY, size);
    }
  }

  function renderBoardCanvas(metrics = getIsoMetrics()) {
    if (!boardCanvas || !boardBg) return;
    boardCanvasLastMetrics = metrics;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    boardCanvas.width = Math.max(1, Math.round(metrics.width * dpr));
    boardCanvas.height = Math.max(1, Math.round(metrics.height * dpr));
    boardCanvas.style.width = `${metrics.width}px`;
    boardCanvas.style.height = `${metrics.height}px`;
    const ctx = boardCanvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, metrics.width, metrics.height);
    for (let y = 0; y < boardH; y += 1) {
      for (let x = 0; x < boardW; x += 1) {
        drawBoardTerrainTile(ctx, x, y, metrics, getTerrainTile(x, y));
      }
    }
    if (!showPropBlockedTiles) {
      activeChunkProps
        .slice()
        .sort((a, b) => (a.x + a.y + getTileHeight(a.x, a.y)) - (b.x + b.y + getTileHeight(b.x, b.y)) || a.y - b.y || a.x - b.x)
        .forEach((prop) => drawBoardProp(ctx, prop, metrics));
    }
    ensureTreeWindLoop();
  }

  function ensureTreeWindLoop() {
    if (treeWindRaf || !activeChunkProps.some(isTreeProp)) return;
    const tick = () => {
      if (!activeChunkProps.some(isTreeProp)) {
        treeWindRaf = 0;
        return;
      }
      renderBoardCanvas(boardCanvasLastMetrics || getIsoMetrics());
      treeWindRaf = requestAnimationFrame(tick);
    };
    treeWindRaf = requestAnimationFrame(tick);
  }

  function getUnitImgSrc(role) { return UI_CLASS_IMG[role] || UI_CLASS_IMG.warrior; }
  function getUnitImgFallback(role) { return UI_CLASS_IMG_FALLBACK[role] || UI_CLASS_IMG.warrior; }
  function getUnitBoardImgSrc(role) { return getUnitImgSrc(role); }
  function getUnitBoardImgFallback(role) { return getUnitImgFallback(role); }
  function getMapObjectImgSrc(type) { return PICKUP_IMG[type] || PICKUP_IMG.hint; }

  function getVersionedAssetSrc(src) {
    if (!src) return src;
    return src.includes("?") ? src : `${src}?v=${ASSET_VERSION}`;
  }

  function setImgSourceWithFallback(img, src, fallbackSrc = UI_CLASS_IMG.warrior) {
    if (!img) return;
    const finalFallback = getVersionedAssetSrc(fallbackSrc);
    const srcList = (Array.isArray(src) ? src : [src])
      .map((item) => getVersionedAssetSrc(item))
      .filter(Boolean);
    const candidates = [...new Set(srcList)];
    if (finalFallback && !candidates.includes(finalFallback)) candidates.push(finalFallback);
    img.dataset.fallbackSrc = finalFallback || "";
    let candidateIdx = 0;
    img.onerror = () => {
      candidateIdx += 1;
      if (candidateIdx >= candidates.length) return;
      img.src = candidates[candidateIdx];
    };
    img.dataset.fallbackApplied = "0";
    img.src = candidates[0] || "";
  }

  function applyImgFallback(img, fallbackSrc = UI_CLASS_IMG.warrior) {
    if (!img) return;
    const finalFallback = getVersionedAssetSrc(fallbackSrc);
    img.dataset.fallbackSrc = finalFallback || "";
    img.onerror = () => {
      if (!finalFallback || img.dataset.fallbackApplied === "1") return;
      img.dataset.fallbackApplied = "1";
      img.src = finalFallback;
    };
  }

  function getWaveConfig(waveNum) {
    if (waveConfigs.has(waveNum)) return waveConfigs.get(waveNum);
    const hpBonus = Math.max(0, waveNum - 1) * 5;
    const pool = ["skeleton", "orc", "volter", "shaman", "shadow_orc"];
    const mobTypes = shuffleArray(pool).slice(0, Math.min(3, pool.length));
    const cfg = { mobs: mobTypes, hpBonus };
    waveConfigs.set(waveNum, cfg);
    return cfg;
  }

  function getHeroWaveHpBonus(waveNum = waveNumber) {
    return Math.max(0, waveNum - 1) * 5;
  }

  function getScaledRoleHp(role, team, waveNum = waveNumber) {
    const baseHp = ROLE_DATA[role]?.hp || 0;
    return team === "HERO" ? baseHp + getHeroWaveHpBonus(waveNum) : baseHp;
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getDeploymentFallbackCells() {
    const cells = [];
    for (let y = DEPLOYMENT_ZONE.y; y < DEPLOYMENT_ZONE.y + DEPLOYMENT_ZONE.height; y += 1) {
      for (let x = DEPLOYMENT_ZONE.x; x < DEPLOYMENT_ZONE.x + DEPLOYMENT_ZONE.width; x += 1) {
        if (inBounds(x, y)) cells.push({ x, y });
      }
    }
    return cells;
  }

  function getMobSpawnFallbackCells() {
    return [{ x: 13, y: 1 }, { x: 12, y: 2 }, { x: 13, y: 4 }].filter((point) => inBounds(point.x, point.y));
  }

  function getHeroSpawnZoneCells() {
    return activeChunkSpawnZones.heroes.length ? activeChunkSpawnZones.heroes.slice() : getDeploymentFallbackCells();
  }

  function getMobSpawnZoneCells() {
    if (activeChunkSpawnZones.mobs.length) return activeChunkSpawnZones.mobs.slice();
    const fixedBridgeCells = [
      { x: 6, y: 13 },
      { x: 6, y: 14 },
      { x: 7, y: 13 },
      { x: 7, y: 14 },
    ].filter((cell) => inBounds(cell.x, cell.y) && !isWall(cell.x, cell.y));
    if (fixedBridgeCells.length) return fixedBridgeCells;
    const bridgeCells = getAdaptiveBridgeCells();
    if (bridgeCells.length) return bridgeCells.slice(0, 4);
    const adaptive = getAdaptiveMobSpawnCells();
    return adaptive.length ? adaptive : getMobSpawnFallbackCells();
  }

  function getGroupedHeroSpawnCells(count = 3) {
    const needed = Math.max(1, count | 0);
    const walkable = getWalkableSpawnCells(getDeploymentCells());
    if (!walkable.length) return [];
    const anchor = walkable
      .slice()
      .sort((a, b) => b.y - a.y || a.x - b.x || a.y - b.y)[0];
    return walkable
      .map((cell) => ({
        x: cell.x,
        y: cell.y,
        diag: Math.max(Math.abs(cell.x - anchor.x), Math.abs(cell.y - anchor.y)),
        dist: Math.abs(cell.x - anchor.x) + Math.abs(cell.y - anchor.y),
      }))
      .sort((a, b) => a.diag - b.diag || a.dist - b.dist || b.y - a.y || a.x - b.x)
      .slice(0, needed)
      .map((cell) => ({ x: cell.x, y: cell.y }));
  }

  function getWalkableSpawnCells(cells, { occupied = new Set() } = {}) {
    return cells.filter((cell) => inBounds(cell.x, cell.y) && !isWall(cell.x, cell.y) && !occupied.has(`${cell.x},${cell.y}`));
  }

  function getEnemyFrontierCells() {
    const frontier = [];
    const upperBand = Math.max(3, Math.floor(boardH / 3));
    for (let y = 0; y < upperBand; y += 1) {
      for (let x = 0; x < boardW; x += 1) {
        if (!isWall(x, y)) frontier.push({ x, y });
      }
    }
    return frontier.length ? frontier : getMobSpawnFallbackCells();
  }

  function getPathOccupant(unitId, x, y) {
    const occ = getUnitAt(x, y);
    if (!occ) return null;
    return occ.id === unitId ? null : occ;
  }

  function canTraversePathCell(x, y, { ignoreUnitId = null, allowOccupiedKeys = null } = {}) {
    if (!inBounds(x, y) || isWall(x, y)) return false;
    const occ = getPathOccupant(ignoreUnitId, x, y);
    if (!occ) return true;
    return !!allowOccupiedKeys?.has(`${x},${y}`);
  }

  function buildWalkDistanceMap(sourceCells, { ignoreUnitId = null, allowOccupiedKeys = null, maxCost = Infinity } = {}) {
    const dist = new Map();
    const queue = [];
    const uniqueSources = [...new Map((sourceCells || []).filter((cell) => inBounds(cell.x, cell.y)).map((cell) => [`${cell.x},${cell.y}`, cell])).values()];
    uniqueSources.forEach((cell) => {
      const key = `${cell.x},${cell.y}`;
      dist.set(key, 0);
      queue.push({ x: cell.x, y: cell.y });
    });
    while (queue.length) {
      const cur = queue.shift();
      const curKey = `${cur.x},${cur.y}`;
      const curCost = dist.get(curKey) || 0;
      for (const next of neighbors(cur.x, cur.y)) {
        const nextKey = `${next.x},${next.y}`;
        if (dist.has(nextKey)) continue;
        const ice = iceZones.some((zone) => zone.x === next.x && zone.y === next.y) ? 1 : 0;
        const nextCost = curCost + 1 + ice;
        if (nextCost > maxCost) continue;
        if (!canTraversePathCell(next.x, next.y, { ignoreUnitId, allowOccupiedKeys })) continue;
        dist.set(nextKey, nextCost);
        queue.push({ x: next.x, y: next.y });
      }
    }
    return dist;
  }

  function getChunkBridgeCandidateCells() {
    const candidates = [];
    for (let y = 0; y < boardH; y += 1) for (let x = 0; x < boardW; x += 1) {
      const tile = getTerrainTile(x, y);
      if (tile.kind === "rift" || isChunkMoveBlocked(x, y)) continue;
      const left = getTerrainTile(x - 1, y).kind === "rift";
      const right = getTerrainTile(x + 1, y).kind === "rift";
      const up = getTerrainTile(x, y - 1).kind === "rift";
      const down = getTerrainTile(x, y + 1).kind === "rift";
      const riverSides = [left, right, up, down].filter(Boolean).length;
      const bridgesRiver = (left && right) || (up && down);
      if (bridgesRiver || riverSides >= 2) candidates.push({ x, y, riverSides });
    }
    return candidates;
  }

  function getAdaptiveBridgeCells() {
    const heroSources = getHeroSpawnZoneCells();
    const enemySources = getEnemyFrontierCells();
    if (!heroSources.length || !enemySources.length) return [];
    const heroDist = buildWalkDistanceMap(heroSources);
    const enemyDist = buildWalkDistanceMap(enemySources);
    const bridgeHints = getChunkBridgeCandidateCells();
    const scanCells = bridgeHints.length
      ? bridgeHints
      : Array.from({ length: boardW * boardH }, (_, idx) => ({ x: idx % boardW, y: Math.floor(idx / boardW) }));
    const candidates = [];
    for (const cell of scanCells) {
      const x = cell.x;
      const y = cell.y;
      if (isWall(x, y)) continue;
      const key = `${x},${y}`;
      const hd = heroDist.get(key);
      const ed = enemyDist.get(key);
      if (!Number.isFinite(hd) || !Number.isFinite(ed)) continue;
      candidates.push({ x, y, heroDist: hd, enemyDist: ed, total: hd + ed, riverSides: cell.riverSides || 0 });
    }
    if (!candidates.length) return [];
    const bestTotal = Math.min(...candidates.map((cell) => cell.total));
    return candidates
      .filter((cell) => cell.total <= bestTotal + 2)
      .sort((a, b) =>
        (b.riverSides || 0) - (a.riverSides || 0) ||
        a.total - b.total ||
        Math.abs(a.heroDist - a.enemyDist) - Math.abs(b.heroDist - b.enemyDist) ||
        a.enemyDist - b.enemyDist ||
        a.y - b.y || a.x - b.x)
      .slice(0, 8)
      .map((cell) => ({ x: cell.x, y: cell.y }));
  }

  function getAdaptiveMobSpawnCells() {
    const bridgeCells = getAdaptiveBridgeCells();
    if (!bridgeCells.length) return [];
    const heroSources = getHeroSpawnZoneCells();
    const enemySources = getEnemyFrontierCells();
    const heroDist = buildWalkDistanceMap(heroSources);
    const enemyDist = buildWalkDistanceMap(enemySources);
    const cells = [];
    bridgeCells.forEach((center) => {
      for (let yy = center.y - 2; yy <= center.y + 2; yy += 1) {
        for (let xx = center.x - 2; xx <= center.x + 2; xx += 1) {
          if (!inBounds(xx, yy) || isWall(xx, yy)) continue;
          if (manhattan(center.x, center.y, xx, yy) > 2) continue;
          const key = `${xx},${yy}`;
          const hd = heroDist.get(key);
          const ed = enemyDist.get(key);
          if (!Number.isFinite(hd) || !Number.isFinite(ed)) continue;
          if (hd < 3) continue;
          if (ed > hd + 1) continue;
          cells.push({ x: xx, y: yy, heroDist: hd, enemyDist: ed });
        }
      }
    });
    return [...new Map(cells.map((cell) => [`${cell.x},${cell.y}`, cell])).values()]
      .sort((a, b) => a.enemyDist - b.enemyDist || b.heroDist - a.heroDist || a.y - b.y || a.x - b.x)
      .map((cell) => ({ x: cell.x, y: cell.y }));
  }

  function pickDistributedCells(cells, count, avoid = []) {
    const candidates = shuffleArray(cells);
    const picks = [];
    while (candidates.length && picks.length < count) {
      let bestIdx = 0;
      let bestScore = -Infinity;
      for (let i = 0; i < candidates.length; i += 1) {
        const cell = candidates[i];
        const distToPicked = picks.length ? Math.min(...picks.map((point) => manhattan(point.x, point.y, cell.x, cell.y))) : 3;
        const distToAvoid = avoid.length ? Math.min(...avoid.map((point) => manhattan(point.x, point.y, cell.x, cell.y))) : 3;
        const score = (distToPicked * 4) + distToAvoid + (Math.random() * 0.25);
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      picks.push(candidates.splice(bestIdx, 1)[0]);
    }
    return picks;
  }

  function getRandomSpawnCells(zoneCells, count, { occupied = new Set(), avoid = [] } = {}) {
    const walkable = getWalkableSpawnCells(zoneCells, { occupied });
    if (!walkable.length) return [];
    return pickDistributedCells(walkable, Math.min(count, walkable.length), avoid);
  }

  function getRandomMobSpawnCells(zoneCells, count, { occupied = new Set() } = {}) {
    const walkable = getWalkableSpawnCells(zoneCells, { occupied });
    if (!walkable.length) return [];
    return shuffleArray(walkable).slice(0, Math.min(count, walkable.length));
  }

  function getDeploymentCells() {
    return getHeroSpawnZoneCells();
  }

  function isDeploymentCell(x, y) {
    return getDeploymentCells().some((cell) => cell.x === x && cell.y === y);
  }

  function getDeploymentDefaultSpawns() {
    const fallback = [{ x: 1, y: 3 }, { x: 1, y: 5 }, { x: 1, y: 7 }].filter((point) => isDeploymentCell(point.x, point.y) && !isWall(point.x, point.y));
    return fallback.length ? fallback : getRandomSpawnCells(getDeploymentCells(), 3);
  }

  function getFocusedHero() {
    if (deploymentPhase) {
      return units.find((unit) => unit.id === selectedUnitId && unit.team === "HERO") || units.find((unit) => unit.team === "HERO") || null;
    }
    return getActiveUnit();
  }

  Object.assign(global, {
    analyzeBoardPropImage,
    applyChunkData,
    applyImgFallback,
    buildWalkDistanceMap,
    canTraversePathCell,
    drawBoardProp,
    drawBoardPropFallback,
    drawBoardTerrainTile,
    drawSwayingTreeProp,
    ensureTreeWindLoop,
    findCenterTopAnchor,
    getAdaptiveBridgeCells,
    getAdaptiveMobSpawnCells,
    getBoardPropImageEntry,
    getBoardPropSpriteCandidates,
    getChunkBridgeCandidateCells,
    getChunkFootprintCells,
    getDeploymentCells,
    getDeploymentDefaultSpawns,
    getDeploymentFallbackCells,
    getEnemyFrontierCells,
    getFocusedHero,
    getGroupedHeroSpawnCells,
    getHeroSpawnZoneCells,
    getHeroWaveHpBonus,
    getIsoCellScreenPos,
    getIsoMetrics,
    getLegacyTerrainTile,
    getMapObjectImgSrc,
    getMobSpawnFallbackCells,
    getMobSpawnZoneCells,
    getPathOccupant,
    getPreferredMapId,
    getRandomMobSpawnCells,
    getRandomSpawnCells,
    getScaledRoleHp,
    getTerrainCoordKey,
    getTerrainKindFromMat,
    getTerrainMaxHeight,
    getTerrainTile,
    getTileHeight,
    getUnitBoardImgFallback,
    getUnitBoardImgSrc,
    getUnitImgFallback,
    getUnitImgSrc,
    getVersionedAssetSrc,
    getWalkableSpawnCells,
    getWaveConfig,
    isDeploymentCell,
    isStoneA15Prop,
    isTreeProp,
    isWaterRockProp,
    loadChunkUrl,
    loadJsonUrl,
    loadMapFromManifest,
    loadMapManifest,
    normalizeChunkData,
    normalizeChunkIso,
    normalizeChunkSpawnZones,
    normalizeSpawnZoneEntries,
    pickDistributedCells,
    positionBoardCell,
    renderBoardCanvas,
    savePreferredMapId,
    setImgSourceWithFallback,
    shuffleArray,
    traceIsoDiamond,
    tryAutoLoadChunk,
    updateBoardIsoLayout,
  });

  global.PentaRuntimeMapBoard = {
    analyzeBoardPropImage,
    applyChunkData,
    applyImgFallback,
    buildWalkDistanceMap,
    canTraversePathCell,
    drawBoardProp,
    drawBoardPropFallback,
    drawBoardTerrainTile,
    drawSwayingTreeProp,
    ensureTreeWindLoop,
    findCenterTopAnchor,
    getAdaptiveBridgeCells,
    getAdaptiveMobSpawnCells,
    getBoardPropImageEntry,
    getBoardPropSpriteCandidates,
    getChunkBridgeCandidateCells,
    getChunkFootprintCells,
    getDeploymentCells,
    getDeploymentDefaultSpawns,
    getDeploymentFallbackCells,
    getEnemyFrontierCells,
    getFocusedHero,
    getGroupedHeroSpawnCells,
    getHeroSpawnZoneCells,
    getHeroWaveHpBonus,
    getIsoCellScreenPos,
    getIsoMetrics,
    getLegacyTerrainTile,
    getMapObjectImgSrc,
    getMobSpawnFallbackCells,
    getMobSpawnZoneCells,
    getPathOccupant,
    getPreferredMapId,
    getRandomMobSpawnCells,
    getRandomSpawnCells,
    getScaledRoleHp,
    getTerrainCoordKey,
    getTerrainKindFromMat,
    getTerrainMaxHeight,
    getTerrainTile,
    getTileHeight,
    getUnitBoardImgFallback,
    getUnitBoardImgSrc,
    getUnitImgFallback,
    getUnitImgSrc,
    getVersionedAssetSrc,
    getWalkableSpawnCells,
    getWaveConfig,
    isDeploymentCell,
    isStoneA15Prop,
    isTreeProp,
    isWaterRockProp,
    loadChunkUrl,
    loadJsonUrl,
    loadMapFromManifest,
    loadMapManifest,
    normalizeChunkData,
    normalizeChunkIso,
    normalizeChunkSpawnZones,
    normalizeSpawnZoneEntries,
    pickDistributedCells,
    positionBoardCell,
    renderBoardCanvas,
    savePreferredMapId,
    setImgSourceWithFallback,
    shuffleArray,
    traceIsoDiamond,
    tryAutoLoadChunk,
    updateBoardIsoLayout,
  };
})(window);
