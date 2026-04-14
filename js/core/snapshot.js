(function attachPentaSnapshot(global) {
  function clonePlain(value) {
    if (value instanceof Map) {
      return {
        __type: "Map",
        entries: [...value.entries()].map(([key, entryValue]) => [key, clonePlain(entryValue)]),
      };
    }

    if (value instanceof Set) {
      return {
        __type: "Set",
        values: [...value.values()].map(clonePlain),
      };
    }

    if (Array.isArray(value)) {
      return value.map(clonePlain);
    }

    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, entryValue]) => [key, clonePlain(entryValue)])
      );
    }

    return value;
  }

  function createReplicableSnapshot(appState) {
    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      session: clonePlain(appState.session),
      lobby: clonePlain(appState.lobby),
      board: clonePlain({
        width: appState.board.width,
        height: appState.board.height,
        cellSizeIndex: appState.board.cellSizeIndex,
        currentHeroSpawnPoints: appState.board.currentHeroSpawnPoints,
      }),
      map: clonePlain({
        label: appState.map.label,
        meta: appState.map.meta,
        spawnZones: appState.map.spawnZones,
        props: appState.map.props,
        blockedCells: appState.map.blockedCells,
        sightBlockedCells: appState.map.sightBlockedCells,
        maxHeight: appState.map.maxHeight,
      }),
      run: clonePlain({
        units: appState.run.units,
        walls: appState.run.walls,
        iceZones: appState.run.iceZones,
        deadMarkers: appState.run.deadMarkers,
        selectedUnitId: appState.run.selectedUnitId,
        currentTurnIndex: appState.run.currentTurnIndex,
        gameStarted: appState.run.gameStarted,
        roundNumber: appState.run.roundNumber,
        waveNumber: appState.run.waveNumber,
        waveRoundNumber: appState.run.waveRoundNumber,
        selectedSpellIndex: appState.run.selectedSpellIndex,
        turnOrderIds: appState.run.turnOrderIds,
        isAnimating: appState.run.isAnimating,
        mobsActing: appState.run.mobsActing,
        totalKills: appState.run.totalKills,
        totalTurns: appState.run.totalTurns,
        heroRunStats: appState.run.heroRunStats,
        lastMobKillHeroId: appState.run.lastMobKillHeroId,
        fallenHeroes: appState.run.fallenHeroes,
        resurrectionChargesUsed: appState.run.resurrectionChargesUsed,
        wavePrepActive: appState.run.wavePrepActive,
        pendingCombatTurnOrderIds: appState.run.pendingCombatTurnOrderIds,
        deploymentPhase: appState.run.deploymentPhase,
        firstWaveLaunching: appState.run.firstWaveLaunching,
        waveConfigs: appState.run.waveConfigs,
        mapObjects: appState.run.mapObjects,
        waveSpawnPlans: appState.run.waveSpawnPlans,
        spawnedUniqueObjects: appState.run.spawnedUniqueObjects,
      }),
    };
  }

  global.PentaSnapshot = {
    createReplicableSnapshot,
  };
})(window);
